import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { createRequireVpsAuth, type AuthenticatedVpsRequest } from './vpsAuthRoutes.ts';
import { vpsQuery } from './vpsDatabase.ts';
import type { VpsServerConfig } from './vpsMigrationConfig.ts';

const ALLOWED_FOLDERS = new Set(['posts', 'clips', 'moments', 'avatars', 'messages']);

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'audio/wav': 'wav',
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
};

function resolveSafeUploadPath(uploadsDir: string, folder: string, filename: string): string | null {
  if (!ALLOWED_FOLDERS.has(folder)) return null;
  if (!/^[a-zA-Z0-9._-]+$/.test(filename)) return null;
  const root = path.resolve(uploadsDir);
  const resolved = path.resolve(root, folder, filename);
  if (!resolved.startsWith(`${root}${path.sep}`)) return null;
  return resolved;
}

export function createVpsMediaRouter(config: VpsServerConfig): express.Router {
  const router = express.Router();
  const requireAuth = createRequireVpsAuth(config);

  router.post(
    '/upload/:folder',
    requireAuth,
    express.raw({ type: '*/*', limit: config.maxUploadBytes }),
    async (req: AuthenticatedVpsRequest, res: Response) => {
      try {
        const folder = String(req.params.folder || '').toLowerCase();
        if (!ALLOWED_FOLDERS.has(folder)) {
          res.status(400).json({ error: 'Invalid upload folder' });
          return;
        }
        const mimeType = String(req.headers['content-type'] || '')
          .split(';')[0]
          .trim()
          .toLowerCase();
        const ext = MIME_TO_EXT[mimeType];
        if (!ext) {
          res.status(415).json({ error: 'Unsupported media type' });
          return;
        }
        const body = req.body;
        if (!Buffer.isBuffer(body) || body.length === 0) {
          res.status(400).json({ error: 'Empty upload body' });
          return;
        }
        if (body.length > config.maxUploadBytes) {
          res.status(413).json({ error: 'File exceeds maximum upload size' });
          return;
        }

        const filename = `${crypto.randomUUID()}.${ext}`;
        const targetPath = resolveSafeUploadPath(config.uploadsDir, folder, filename);
        if (!targetPath) {
          res.status(400).json({ error: 'Invalid destination path' });
          return;
        }

        fs.mkdirSync(path.dirname(targetPath), { recursive: true });
        await fs.promises.writeFile(targetPath, body);

        const storagePath = `${folder}/${filename}`;
        const downloadUrl = `${config.publicBaseUrl || ''}/uploads/${storagePath}`;

        await vpsQuery(
          config,
          `INSERT INTO media_files (owner_id, folder, storage_path, mime_type, size_bytes)
           VALUES ($1, $2, $3, $4, $5)`,
          [req.vpsUser!.sub, folder, storagePath, mimeType, body.length]
        );

        res.status(201).json({ downloadUrl, storagePath, mimeType, sizeBytes: body.length });
      } catch {
        res.status(500).json({ error: 'Upload failed' });
      }
    }
  );

  router.delete('/file', requireAuth, async (req: AuthenticatedVpsRequest, res: Response) => {
    try {
      const storagePath = String(req.body?.storagePath || '').trim();
      const parts = storagePath.split('/');
      if (parts.length !== 2) {
        res.status(400).json({ error: 'Invalid storagePath' });
        return;
      }
      const [folder, filename] = parts;
      const targetPath = resolveSafeUploadPath(config.uploadsDir, folder, filename);
      if (!targetPath) {
        res.status(400).json({ error: 'Invalid storagePath' });
        return;
      }

      const deleted = await vpsQuery<{ storage_path: string }>(
        config,
        `DELETE FROM media_files
         WHERE storage_path = $1 AND owner_id = $2
         RETURNING storage_path`,
        [storagePath, req.vpsUser!.sub]
      );
      if (deleted.rows.length === 0) {
        res.status(404).json({ error: 'Media file not found' });
        return;
      }
      await fs.promises.unlink(targetPath).catch(() => {});
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Failed to delete media' });
    }
  });

  return router;
}

export function createVpsUploadsStaticHandler(config: VpsServerConfig) {
  return (req: Request, res: Response) => {
    const folder = String(req.params.folder || '');
    const filename = String(req.params.filename || '');
    const targetPath = resolveSafeUploadPath(config.uploadsDir, folder, filename);
    if (!targetPath || !fs.existsSync(targetPath)) {
      res.status(404).end();
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(targetPath);
  };
}
