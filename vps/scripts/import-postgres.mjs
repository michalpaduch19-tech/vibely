/**
 * Importuje wyeksportowane pliki JSON z Firestore (vps/export/*.json) do PostgreSQL na VPS Mikrus.
 *
 * Uruchomienie:
 *   DATABASE_URL="postgres://vibely:HASLO@localhost:5432/vibely" node vps/scripts/import-postgres.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import pg from 'pg';

const { Pool } = pg;
const exportDir = path.resolve(process.cwd(), 'vps/export');
const databaseUrl = (process.env.DATABASE_URL || '').trim();

if (!databaseUrl) {
  console.error('Brak zmiennej DATABASE_URL.');
  process.exit(1);
}

function readJson(name) {
  const filePath = path.join(exportDir, `${name}.json`);
  if (!fs.existsSync(filePath)) return [];
  const raw = fs.readFileSync(filePath, 'utf8');
  const parsed = JSON.parse(raw);
  return Array.isArray(parsed) ? parsed : [];
}

function toIsoDate(val) {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') {
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
  }
  if (typeof val === 'object') {
    const sec =
      typeof val._seconds === 'number'
        ? val._seconds
        : typeof val.seconds === 'number'
        ? val.seconds
        : null;
    if (sec !== null) return new Date(sec * 1000).toISOString();
  }
  return new Date().toISOString();
}

function safeStr(val, fallback = '', max = 5000) {
  if (typeof val !== 'string') return fallback;
  return val.slice(0, max);
}

function safeInt(val, fallback = 0) {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : fallback;
}

const pool = new Pool({ connectionString: databaseUrl });

try {
  const users = readJson('users');
  for (const u of users) {
    const id = safeStr(u.id || u.uid, '', 128);
    if (!id) continue;
    const handle = safeStr(u.handle || `user_${id.slice(0, 6)}`, `user_${id.slice(0, 6)}`, 28);
    const displayName = safeStr(u.displayName || handle, handle, 60);
    await pool.query(
      `INSERT INTO users (
         id, email, email_verified, display_name, handle, bio,
         avatar_url, avatar_preset, cover_variant, is_private,
         safety_status, posts_count, followers_count, following_count,
         premium_json, settings_json, created_at, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
       ON CONFLICT (id) DO NOTHING`,
      [
        id,
        typeof u.email === 'string' ? u.email.toLowerCase() : null,
        Boolean(u.emailVerified),
        displayName,
        handle,
        safeStr(u.bio, '', 1000),
        typeof u.avatarUrl === 'string' ? u.avatarUrl : null,
        safeStr(u.avatarPreset, 'orbital-violet', 40),
        safeStr(u.coverVariant, 'aurora-violet', 40),
        Boolean(u.isPrivate),
        ['active', 'good', 'warned', 'restricted', 'banned'].includes(u.safetyStatus)
          ? u.safetyStatus
          : 'active',
        safeInt(u.postsCount),
        safeInt(u.followersCount),
        safeInt(u.followingCount),
        JSON.stringify(u.premium ?? {}),
        JSON.stringify(u.settings ?? {}),
        toIsoDate(u.createdAt),
        toIsoDate(u.updatedAt || u.createdAt),
      ]
    );
  }
  console.log(`Imported users: ${users.length}`);

  const follows = readJson('follows');
  for (const f of follows) {
    if (!f.followerId || !f.targetUserId || f.followerId === f.targetUserId) continue;
    await pool.query(
      `INSERT INTO follows (follower_id, target_user_id, created_at)
       VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
      [f.followerId, f.targetUserId, toIsoDate(f.createdAt)]
    ).catch(() => {});
  }
  console.log(`Imported follows: ${follows.length}`);

  const followRequests = readJson('followRequests');
  for (const fr of followRequests) {
    if (!fr.requesterId || !fr.targetUserId || fr.requesterId === fr.targetUserId) continue;
    const status = ['pending', 'accepted', 'declined'].includes(fr.status) ? fr.status : 'pending';
    await pool.query(
      `INSERT INTO follow_requests (requester_id, target_user_id, status, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING`,
      [fr.requesterId, fr.targetUserId, status, toIsoDate(fr.createdAt), toIsoDate(fr.updatedAt || fr.createdAt)]
    ).catch(() => {});
  }
  console.log(`Imported follow_requests: ${followRequests.length}`);

  const posts = readJson('posts');
  for (const p of posts) {
    if (!p.id || !p.authorId) continue;
    const content = safeStr(p.content || p.description || p.title || 'Vibely Post', 'Vibely Post', 5000);
    const vis = ['space', 'followers', 'draft'].includes(p.visibility) ? p.visibility : 'space';
    const mod = ['active', 'limited', 'hidden'].includes(p.moderationStatus) ? p.moderationStatus : 'active';
    await pool.query(
      `INSERT INTO posts (
         id, author_id, title, content, mood, visibility, backdrop_variant,
         hashtags, media_url, media_type, storage_path, allow_comments,
         likes_count, comments_count, saves_count, moderation_status, created_at, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
       ON CONFLICT (id) DO NOTHING`,
      [
        p.id,
        p.authorId,
        typeof p.title === 'string' ? p.title.slice(0, 160) : null,
        content,
        safeStr(p.mood, 'Chill', 32),
        vis,
        safeStr(p.backdropVariant, 'none', 32),
        Array.isArray(p.hashtags) ? p.hashtags.slice(0, 20) : [],
        typeof p.mediaUrl === 'string' ? p.mediaUrl : null,
        typeof p.mediaType === 'string' ? p.mediaType : null,
        typeof p.storagePath === 'string' ? p.storagePath : null,
        p.allowComments !== false,
        safeInt(p.likesCount),
        safeInt(p.commentsCount),
        safeInt(p.savesCount),
        mod,
        toIsoDate(p.createdAt),
        toIsoDate(p.updatedAt || p.createdAt),
      ]
    ).catch(() => {});
  }
  console.log(`Imported posts: ${posts.length}`);

  const clips = readJson('clips');
  for (const c of clips) {
    if (!c.id || !c.authorId) continue;
    const desc = safeStr(c.description || c.title || 'Vibely Clip', 'Vibely Clip', 3000);
    const vis = ['space', 'followers', 'draft'].includes(c.visibility) ? c.visibility : 'space';
    const mod = ['active', 'limited', 'hidden'].includes(c.moderationStatus) ? c.moderationStatus : 'active';
    const duration = Math.min(300, Math.max(1, safeInt(c.durationSeconds, 15)));
    await pool.query(
      `INSERT INTO clips (
         id, author_id, title, description, mood, visibility, backdrop_variant,
         hashtags, captions, allow_comments, video_url, poster_url, storage_path,
         duration_seconds, aspect_ratio, original_audio_volume,
         segments_json, text_layers_json, sticker_layers_json,
         music_attribution_json, cover_overlay_json, poll_id,
         votes_count, views_count, comments_count, shares_count, saves_count,
         moderation_status, created_at, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30)
       ON CONFLICT (id) DO NOTHING`,
      [
        c.id,
        c.authorId,
        typeof c.title === 'string' ? c.title.slice(0, 160) : null,
        desc,
        safeStr(c.mood, 'Chill', 32),
        vis,
        safeStr(c.backdropVariant, 'none', 32),
        Array.isArray(c.hashtags) ? c.hashtags.slice(0, 20) : [],
        typeof c.captions === 'string' ? c.captions.slice(0, 6000) : null,
        c.allowComments !== false,
        typeof c.videoUrl === 'string' ? c.videoUrl : null,
        typeof c.posterUrl === 'string' ? c.posterUrl : null,
        typeof c.storagePath === 'string' ? c.storagePath : null,
        duration,
        safeStr(c.aspectRatio, '9:16', 12),
        typeof c.originalAudioVolume === 'number' ? Math.min(1, Math.max(0, c.originalAudioVolume)) : 1,
        c.segments ? JSON.stringify(c.segments) : null,
        c.textLayers ? JSON.stringify(c.textLayers) : null,
        c.stickerLayers ? JSON.stringify(c.stickerLayers) : null,
        c.musicAttribution ? JSON.stringify(c.musicAttribution) : null,
        c.coverOverlay ? JSON.stringify(c.coverOverlay) : null,
        typeof c.pollId === 'string' ? c.pollId : null,
        safeInt(c.votesCount),
        safeInt(c.viewsCount),
        safeInt(c.commentsCount),
        safeInt(c.sharesCount),
        safeInt(c.savesCount),
        mod,
        toIsoDate(c.createdAt),
        toIsoDate(c.updatedAt || c.createdAt),
      ]
    ).catch(() => {});
  }
  console.log(`Imported clips: ${clips.length}`);

  const clipComments = readJson('clipComments');
  for (const cc of clipComments) {
    if (!cc.id || !cc.clipId || !cc.authorId || !cc.text) continue;
    await pool.query(
      `INSERT INTO clip_comments (
         id, clip_id, author_id, parent_comment_id, reply_to_author_id,
         reply_to_handle, text, moderation_status, created_at, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (id) DO NOTHING`,
      [
        cc.id,
        cc.clipId,
        cc.authorId,
        cc.parentCommentId || null,
        cc.replyToAuthorId || null,
        cc.replyToHandle || null,
        safeStr(cc.text, '', 1200),
        safeStr(cc.moderationStatus, 'active', 24),
        toIsoDate(cc.createdAt),
        toIsoDate(cc.updatedAt || cc.createdAt),
      ]
    ).catch(() => {});
  }
  console.log(`Imported clip_comments: ${clipComments.length}`);

  console.log('Import zakończony.');
} finally {
  await pool.end();
}
