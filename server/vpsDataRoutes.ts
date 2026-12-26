import crypto from 'node:crypto';
import express, { type Request, type Response } from 'express';
import { createRequireVpsAuth, type AuthenticatedVpsRequest } from './vpsAuthRoutes.ts';
import { checkVpsDbHealth, vpsQuery, withVpsTransaction } from './vpsDatabase.ts';
import type { VpsServerConfig } from './vpsMigrationConfig.ts';

function isSafeId(val: unknown): val is string {
  return typeof val === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(val);
}

export function createVpsDataRouter(config: VpsServerConfig): express.Router {
  const router = express.Router();
  const requireAuth = createRequireVpsAuth(config);

  router.get('/health', async (_req: Request, res: Response) => {
    const dbOk = await checkVpsDbHealth(config);
    res.status(dbOk ? 200 : 503).json({
      provider: config.provider,
      database: dbOk ? 'connected' : 'unavailable',
      timestamp: new Date().toISOString(),
    });
  });

  // Search users (used by Home search & reel @mentions)
  router.get('/users/search', requireAuth, async (req: Request, res: Response) => {
    try {
      const q = String(req.query.q || '').trim().toLowerCase().slice(0, 40);
      if (!q) {
        res.json({ users: [] });
        return;
      }
      const result = await vpsQuery(
        config,
        `SELECT id AS uid, display_name AS "displayName", handle,
                avatar_url AS "avatarUrl", avatar_preset AS "avatarPreset"
         FROM users
         WHERE lower(handle) LIKE $1 OR lower(display_name) LIKE $1
         ORDER BY CASE WHEN lower(handle) LIKE $2 THEN 0 ELSE 1 END, followers_count DESC
         LIMIT 12`,
        [`%${q}%`, `${q}%`]
      );
      res.json({ users: result.rows });
    } catch {
      res.status(500).json({ error: 'Search failed' });
    }
  });

  // List public / followed clips
  router.get('/clips', requireAuth, async (req: AuthenticatedVpsRequest, res: Response) => {
    try {
      const uid = req.vpsUser!.sub;
      const maxRows = Math.min(50, Math.max(1, Number(req.query.limit || 20) || 20));
      const result = await vpsQuery(
        config,
        `SELECT c.*, u.display_name AS author_name, u.handle AS author_handle,
                u.avatar_url AS author_avatar_url, u.avatar_preset AS author_avatar_preset
         FROM clips c
         JOIN users u ON u.id = c.author_id
         WHERE c.moderation_status <> 'hidden'
           AND (
             c.visibility = 'space'
             OR c.author_id = $1
             OR (c.visibility = 'followers' AND EXISTS (
               SELECT 1 FROM follows f WHERE f.follower_id = $1 AND f.target_user_id = c.author_id
             ))
           )
         ORDER BY c.created_at DESC
         LIMIT $2`,
        [uid, maxRows]
      );
      res.json({ clips: result.rows });
    } catch {
      res.status(500).json({ error: 'Failed to load clips' });
    }
  });

  // Create clip
  router.post('/clips', requireAuth, async (req: AuthenticatedVpsRequest, res: Response) => {
    try {
      const uid = req.vpsUser!.sub;
      const body = req.body ?? {};
      const id = `clip_${crypto.randomBytes(8).toString('hex')}`;
      const description = String(body.description || body.title || 'Vibely Clip')
        .trim()
        .slice(0, 3000);
      const visibility =
        body.visibility === 'followers' || body.visibility === 'draft'
          ? body.visibility
          : 'space';
      const durationSeconds = Math.min(
        300,
        Math.max(1, Math.round(Number(body.durationSeconds || 15)))
      );
      const hashtags = Array.isArray(body.hashtags)
        ? body.hashtags
            .filter((t: unknown): t is string => typeof t === 'string' && t.length >= 1 && t.length <= 40)
            .slice(0, 20)
        : [];

      const result = await vpsQuery(
        config,
        `INSERT INTO clips (
           id, author_id, title, description, mood, visibility, backdrop_variant,
           hashtags, captions, allow_comments, video_url, poster_url, storage_path,
           duration_seconds, aspect_ratio, original_audio_volume,
           segments_json, text_layers_json, sticker_layers_json,
           music_attribution_json, cover_overlay_json
         ) VALUES (
           $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21
         ) RETURNING *`,
        [
          id,
          uid,
          typeof body.title === 'string' ? body.title.trim().slice(0, 160) : null,
          description,
          typeof body.mood === 'string' ? body.mood.slice(0, 32) : 'Chill',
          visibility,
          typeof body.backdropVariant === 'string' ? body.backdropVariant.slice(0, 32) : 'none',
          hashtags,
          typeof body.captions === 'string' ? body.captions.slice(0, 6000) : null,
          body.allowComments !== false,
          typeof body.videoUrl === 'string' ? body.videoUrl.slice(0, 2048) : null,
          typeof body.posterUrl === 'string' ? body.posterUrl.slice(0, 580000) : null,
          typeof body.storagePath === 'string' ? body.storagePath.slice(0, 512) : null,
          durationSeconds,
          typeof body.aspectRatio === 'string' ? body.aspectRatio : '9:16',
          typeof body.originalAudioVolume === 'number'
            ? Math.min(1, Math.max(0, body.originalAudioVolume))
            : 1,
          body.segments ? JSON.stringify(body.segments) : null,
          body.textLayers ? JSON.stringify(body.textLayers) : null,
          body.stickerLayers ? JSON.stringify(body.stickerLayers) : null,
          body.musicAttribution ? JSON.stringify(body.musicAttribution) : null,
          body.coverOverlay ? JSON.stringify(body.coverOverlay) : null,
        ]
      );

      res.status(201).json({ clip: result.rows[0] });
    } catch {
      res.status(500).json({ error: 'Failed to publish clip' });
    }
  });

  // List clip comments
  router.get('/clips/:clipId/comments', requireAuth, async (req: Request, res: Response) => {
    const clipId = req.params.clipId;
    if (!isSafeId(clipId)) {
      res.status(400).json({ error: 'Invalid clip ID' });
      return;
    }
    try {
      const result = await vpsQuery(
        config,
        `SELECT cc.*, u.display_name AS author_name, u.handle AS author_handle,
                u.avatar_url AS author_avatar_url, u.avatar_preset AS author_avatar_preset
         FROM clip_comments cc
         JOIN users u ON u.id = cc.author_id
         WHERE cc.clip_id = $1 AND cc.moderation_status <> 'hidden'
         ORDER BY cc.created_at ASC`,
        [clipId]
      );
      res.json({ comments: result.rows });
    } catch {
      res.status(500).json({ error: 'Failed to load comments' });
    }
  });

  // Incoming pending follow requests
  router.get('/follow-requests', requireAuth, async (req: AuthenticatedVpsRequest, res: Response) => {
    try {
      const uid = req.vpsUser!.sub;
      const result = await vpsQuery(
        config,
        `SELECT fr.requester_id AS "requesterId", fr.target_user_id AS "targetUserId",
                fr.status, fr.created_at AS "createdAt",
                u.display_name AS "displayName", u.handle,
                u.avatar_url AS "avatarUrl", u.avatar_preset AS "avatarPreset"
         FROM follow_requests fr
         JOIN users u ON u.id = fr.requester_id
         WHERE fr.target_user_id = $1 AND fr.status = 'pending'
         ORDER BY fr.created_at DESC`,
        [uid]
      );
      res.json({ requests: result.rows });
    } catch {
      res.status(500).json({ error: 'Failed to load follow requests' });
    }
  });

  // Accept or decline follow request atomically in PostgreSQL
  router.post(
    '/follow-requests/:requesterId/respond',
    requireAuth,
    async (req: AuthenticatedVpsRequest, res: Response) => {
      const uid = req.vpsUser!.sub;
      const requesterId = req.params.requesterId;
      const action = req.body?.action === 'accept' ? 'accept' : req.body?.action === 'decline' ? 'decline' : null;
      if (!isSafeId(requesterId) || !action) {
        res.status(400).json({ error: 'Invalid requesterId or action' });
        return;
      }

      try {
        await withVpsTransaction(config, async (client) => {
          const updated = await client.query(
            `UPDATE follow_requests
             SET status = $1, updated_at = NOW()
             WHERE requester_id = $2 AND target_user_id = $3 AND status = 'pending'
             RETURNING requester_id`,
            [action === 'accept' ? 'accepted' : 'declined', requesterId, uid]
          );
          if (updated.rows.length === 0) return;

          if (action === 'accept') {
            const insFollow = await client.query(
              `INSERT INTO follows (follower_id, target_user_id)
               VALUES ($1, $2)
               ON CONFLICT DO NOTHING
               RETURNING follower_id`,
              [requesterId, uid]
            );
            if (insFollow.rows.length > 0) {
              await client.query(
                `UPDATE users SET followers_count = followers_count + 1 WHERE id = $1`,
                [uid]
              );
              await client.query(
                `UPDATE users SET following_count = following_count + 1 WHERE id = $1`,
                [requesterId]
              );
            }
          }
        });
        res.json({ ok: true, action });
      } catch {
        res.status(500).json({ error: 'Failed to respond to follow request' });
      }
    }
  );

  // List feed posts
  router.get('/posts', requireAuth, async (req: AuthenticatedVpsRequest, res: Response) => {
    try {
      const uid = req.vpsUser!.sub;
      const maxRows = Math.min(50, Math.max(1, Number(req.query.limit || 20) || 20));
      const result = await vpsQuery(
        config,
        `SELECT p.*, u.display_name AS author_name, u.handle AS author_handle,
                u.avatar_url AS author_avatar_url, u.avatar_preset AS author_avatar_preset
         FROM posts p
         JOIN users u ON u.id = p.author_id
         WHERE p.moderation_status <> 'hidden'
           AND (
             p.visibility = 'space'
             OR p.author_id = $1
             OR (p.visibility = 'followers' AND EXISTS (
               SELECT 1 FROM follows f WHERE f.follower_id = $1 AND f.target_user_id = p.author_id
             ))
           )
         ORDER BY p.created_at DESC
         LIMIT $2`,
        [uid, maxRows]
      );
      res.json({ posts: result.rows });
    } catch {
      res.status(500).json({ error: 'Failed to load posts' });
    }
  });

  // Notifications
  router.get('/notifications', requireAuth, async (req: AuthenticatedVpsRequest, res: Response) => {
    try {
      const uid = req.vpsUser!.sub;
      const result = await vpsQuery(
        config,
        `SELECT * FROM notifications
         WHERE recipient_id = $1
         ORDER BY created_at DESC
         LIMIT 50`,
        [uid]
      );
      res.json({ notifications: result.rows });
    } catch {
      res.status(500).json({ error: 'Failed to load notifications' });
    }
  });

  return router;
}
