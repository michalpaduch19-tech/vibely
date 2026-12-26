import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import { vpsQuery } from './vpsDatabase.ts';
import type { VpsServerConfig } from './vpsMigrationConfig.ts';

export interface VpsJwtPayload {
  sub: string;
  email: string | null;
  role: 'user' | 'moderator' | 'admin';
  iss: string;
  iat: number;
  exp: number;
}

export interface AuthenticatedVpsRequest extends Request {
  vpsUser?: VpsJwtPayload;
}

const JWT_ISSUER = 'vibely-vps';
const ACCESS_TTL_SEC = 60 * 60; // 1h
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30d

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null): boolean {
  if (!storedHash || !storedHash.startsWith('scrypt:')) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 3) return false;
  const [, salt, hexDigest] = parts;
  if (!salt || !hexDigest) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hexDigest, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function signJwt(payload: Omit<VpsJwtPayload, 'iss' | 'iat' | 'exp'>, secret: string): string {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload: VpsJwtPayload = {
    ...payload,
    iss: JWT_ISSUER,
    iat: now,
    exp: now + ACCESS_TTL_SEC,
  };
  const headerB64 = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadB64 = base64UrlEncode(JSON.stringify(fullPayload));
  const data = `${headerB64}.${payloadB64}`;
  const sig = crypto.createHmac('sha256', secret).update(data).digest();
  return `${data}.${base64UrlEncode(sig)}`;
}

export function verifyJwt(token: string, secret: string): VpsJwtPayload | null {
  if (!token || !secret) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  const data = `${headerB64}.${payloadB64}`;
  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', secret).update(data).digest()
  );
  const a = Buffer.from(sigB64);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(base64UrlDecode(payloadB64)) as VpsJwtPayload;
    if (
      !parsed ||
      typeof parsed.sub !== 'string' ||
      parsed.iss !== JWT_ISSUER ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function sha256Hex(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export function createRequireVpsAuth(config: VpsServerConfig) {
  return (req: AuthenticatedVpsRequest, res: Response, next: NextFunction): void => {
    if (!config.jwtSecret) {
      res.status(503).json({ error: 'VPS JWT_SECRET is not configured' });
      return;
    }
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const payload = verifyJwt(token, config.jwtSecret);
    if (!payload) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    req.vpsUser = payload;
    next();
  };
}

function sanitizeHandle(raw: string, fallbackId: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .replace(/^[^a-z0-9]+/, '')
    .slice(0, 28);
  return cleaned.length >= 2 ? cleaned : `user_${fallbackId.slice(0, 6)}`;
}

export function createVpsAuthRouter(config: VpsServerConfig): express.Router {
  const router = express.Router();
  const requireAuth = createRequireVpsAuth(config);

  router.post('/register', async (req: Request, res: Response) => {
    try {
      if (!config.jwtSecret || !config.databaseUrl) {
        res.status(503).json({ error: 'VPS backend is not configured yet' });
        return;
      }
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      const displayName = String(req.body?.displayName || '').trim().slice(0, 60);
      const rawHandle = String(req.body?.handle || email.split('@')[0] || '');

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Invalid email address' });
        return;
      }
      if (password.length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters' });
        return;
      }
      if (!displayName) {
        res.status(400).json({ error: 'Display name is required' });
        return;
      }

      const id = `u_${crypto.randomBytes(10).toString('hex')}`;
      const handle = sanitizeHandle(rawHandle, id);
      const passwordHash = hashPassword(password);

      const inserted = await vpsQuery<{
        id: string;
        email: string;
        display_name: string;
        handle: string;
        role: 'user' | 'moderator' | 'admin';
      }>(
        config,
        `INSERT INTO users (id, email, email_verified, password_hash, display_name, handle)
         VALUES ($1, $2, FALSE, $3, $4, $5)
         RETURNING id, email, display_name, handle, role`,
        [id, email, passwordHash, displayName, handle]
      );

      const user = inserted.rows[0];
      const accessToken = signJwt(
        { sub: user.id, email: user.email, role: user.role },
        config.jwtSecret
      );
      const refreshRaw = crypto.randomBytes(40).toString('base64url');
      await vpsQuery(
        config,
        `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
         VALUES ($1, $2, $3)`,
        [user.id, sha256Hex(refreshRaw), new Date(Date.now() + REFRESH_TTL_MS)]
      );

      res.status(201).json({
        accessToken,
        refreshToken: refreshRaw,
        user: {
          uid: user.id,
          email: user.email,
          displayName: user.display_name,
          handle: user.handle,
          role: user.role,
        },
      });
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === '23505') {
        res.status(409).json({ error: 'Email or handle is already registered' });
        return;
      }
      res.status(500).json({ error: 'Registration failed' });
    }
  });

  router.post('/login', async (req: Request, res: Response) => {
    try {
      if (!config.jwtSecret || !config.databaseUrl) {
        res.status(503).json({ error: 'VPS backend is not configured yet' });
        return;
      }
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required' });
        return;
      }

      const found = await vpsQuery<{
        id: string;
        email: string;
        password_hash: string | null;
        display_name: string;
        handle: string;
        role: 'user' | 'moderator' | 'admin';
        safety_status: string;
      }>(
        config,
        `SELECT id, email, password_hash, display_name, handle, role, safety_status
         FROM users WHERE lower(email) = $1 LIMIT 1`,
        [email]
      );
      const user = found.rows[0];
      if (!user || !verifyPassword(password, user.password_hash)) {
        res.status(401).json({ error: 'Invalid credentials' });
        return;
      }
      if (user.safety_status === 'banned') {
        res.status(403).json({ error: 'Account is suspended' });
        return;
      }

      const accessToken = signJwt(
        { sub: user.id, email: user.email, role: user.role },
        config.jwtSecret
      );
      const refreshRaw = crypto.randomBytes(40).toString('base64url');
      await vpsQuery(
        config,
        `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
         VALUES ($1, $2, $3)`,
        [user.id, sha256Hex(refreshRaw), new Date(Date.now() + REFRESH_TTL_MS)]
      );

      res.json({
        accessToken,
        refreshToken: refreshRaw,
        user: {
          uid: user.id,
          email: user.email,
          displayName: user.display_name,
          handle: user.handle,
          role: user.role,
        },
      });
    } catch {
      res.status(500).json({ error: 'Login failed' });
    }
  });

  router.post('/refresh', async (req: Request, res: Response) => {
    try {
      const refreshRaw = String(req.body?.refreshToken || '').trim();
      if (!refreshRaw || !config.jwtSecret) {
        res.status(401).json({ error: 'Missing refresh token' });
        return;
      }
      const tokenHash = sha256Hex(refreshRaw);
      const found = await vpsQuery<{
        id: string;
        user_id: string;
        email: string | null;
        role: 'user' | 'moderator' | 'admin';
      }>(
        config,
        `SELECT rt.id, rt.user_id, u.email, u.role
         FROM refresh_tokens rt
         JOIN users u ON u.id = rt.user_id
         WHERE rt.token_hash = $1 AND rt.revoked_at IS NULL AND rt.expires_at > NOW()
         LIMIT 1`,
        [tokenHash]
      );
      const row = found.rows[0];
      if (!row) {
        res.status(401).json({ error: 'Invalid or expired refresh token' });
        return;
      }

      const accessToken = signJwt(
        { sub: row.user_id, email: row.email, role: row.role },
        config.jwtSecret
      );
      res.json({ accessToken });
    } catch {
      res.status(500).json({ error: 'Refresh failed' });
    }
  });

  router.post('/logout', async (req: Request, res: Response) => {
    const refreshRaw = String(req.body?.refreshToken || '').trim();
    if (refreshRaw && config.databaseUrl) {
      await vpsQuery(
        config,
        `UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1`,
        [sha256Hex(refreshRaw)]
      ).catch(() => {});
    }
    res.json({ ok: true });
  });

  router.get('/me', requireAuth, async (req: AuthenticatedVpsRequest, res: Response) => {
    try {
      const uid = req.vpsUser!.sub;
      const found = await vpsQuery(
        config,
        `SELECT id, email, email_verified, display_name, handle, bio, avatar_url,
                avatar_preset, cover_variant, is_private, role, safety_status,
                posts_count, followers_count, following_count, created_at
         FROM users WHERE id = $1 LIMIT 1`,
        [uid]
      );
      if (found.rows.length === 0) {
        res.status(404).json({ error: 'User not found' });
        return;
      }
      res.json({ user: found.rows[0] });
    } catch {
      res.status(500).json({ error: 'Failed to load profile' });
    }
  });

  return router;
}
