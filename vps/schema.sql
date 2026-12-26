-- Vibely PostgreSQL 16 Schema for Mikrus VPS
-- Apply with: psql "$DATABASE_URL" -f vps/schema.sql

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Users & Auth
CREATE TABLE IF NOT EXISTS users (
  id                TEXT PRIMARY KEY,
  email             TEXT UNIQUE,
  email_verified    BOOLEAN NOT NULL DEFAULT FALSE,
  password_hash     TEXT,
  display_name      TEXT NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 60),
  handle            TEXT NOT NULL UNIQUE CHECK (char_length(handle) BETWEEN 1 AND 28),
  bio               TEXT NOT NULL DEFAULT '',
  avatar_url        TEXT,
  avatar_preset     TEXT NOT NULL DEFAULT 'orbital-violet',
  cover_variant     TEXT NOT NULL DEFAULT 'aurora-violet',
  is_private        BOOLEAN NOT NULL DEFAULT FALSE,
  role              TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'moderator', 'admin')),
  safety_status     TEXT NOT NULL DEFAULT 'active' CHECK (safety_status IN ('active', 'good', 'warned', 'restricted', 'banned')),
  posts_count       INTEGER NOT NULL DEFAULT 0 CHECK (posts_count >= 0),
  followers_count   INTEGER NOT NULL DEFAULT 0 CHECK (followers_count >= 0),
  following_count   INTEGER NOT NULL DEFAULT 0 CHECK (following_count >= 0),
  premium_json      JSONB NOT NULL DEFAULT '{}'::jsonb,
  settings_json     JSONB NOT NULL DEFAULT '{}'::jsonb,
  profile_ext_json  JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_handle_lower ON users (lower(handle));
CREATE INDEX IF NOT EXISTS idx_users_display_name_lower ON users (lower(display_name));

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id          TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ NOT NULL,
  revoked_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user ON refresh_tokens (user_id);

-- 2. Social Graph
CREATE TABLE IF NOT EXISTS follows (
  follower_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_user_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (follower_id, target_user_id),
  CHECK (follower_id <> target_user_id)
);
CREATE INDEX IF NOT EXISTS idx_follows_target ON follows (target_user_id);

CREATE TABLE IF NOT EXISTS follow_requests (
  requester_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_user_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status          TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (requester_id, target_user_id),
  CHECK (requester_id <> target_user_id)
);
CREATE INDEX IF NOT EXISTS idx_follow_requests_target_pending
  ON follow_requests (target_user_id, created_at DESC)
  WHERE status = 'pending';

CREATE TABLE IF NOT EXISTS user_blocks (
  blocker_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);

-- 3. Posts
CREATE TABLE IF NOT EXISTS posts (
  id                TEXT PRIMARY KEY,
  author_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title             TEXT,
  content           TEXT NOT NULL CHECK (char_length(content) BETWEEN 1 AND 5000),
  mood              TEXT NOT NULL DEFAULT 'Chill',
  visibility        TEXT NOT NULL DEFAULT 'space' CHECK (visibility IN ('space', 'followers', 'draft')),
  backdrop_variant  TEXT NOT NULL DEFAULT 'none',
  hashtags          TEXT[] NOT NULL DEFAULT '{}',
  media_url         TEXT,
  media_type        TEXT,
  storage_path      TEXT,
  allow_comments    BOOLEAN NOT NULL DEFAULT TRUE,
  likes_count       INTEGER NOT NULL DEFAULT 0 CHECK (likes_count >= 0),
  comments_count    INTEGER NOT NULL DEFAULT 0 CHECK (comments_count >= 0),
  saves_count       INTEGER NOT NULL DEFAULT 0 CHECK (saves_count >= 0),
  moderation_status TEXT NOT NULL DEFAULT 'active' CHECK (moderation_status IN ('active', 'limited', 'hidden')),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_posts_feed ON posts (visibility, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_author ON posts (author_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_hashtags ON posts USING GIN (hashtags);

CREATE TABLE IF NOT EXISTS post_likes (
  post_id     TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS saved_posts (
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  post_id     TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, post_id)
);

CREATE TABLE IF NOT EXISTS post_comments (
  id                 TEXT PRIMARY KEY,
  post_id            TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  author_id          TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_comment_id  TEXT REFERENCES post_comments(id) ON DELETE CASCADE,
  reply_to_handle    TEXT,
  text               TEXT NOT NULL CHECK (char_length(text) BETWEEN 1 AND 1200),
  moderation_status  TEXT NOT NULL DEFAULT 'active',
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_post_comments_post ON post_comments (post_id, created_at ASC);

-- 4. VibeClips (Reels)
CREATE TABLE IF NOT EXISTS clips (
  id                    TEXT PRIMARY KEY,
  author_id             TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title                 TEXT,
  description           TEXT NOT NULL CHECK (char_length(description) BETWEEN 1 AND 3000),
  mood                  TEXT NOT NULL DEFAULT 'Chill',
  visibility            TEXT NOT NULL DEFAULT 'space' CHECK (visibility IN ('space', 'followers', 'draft')),
  backdrop_variant      TEXT NOT NULL DEFAULT 'none',
  hashtags              TEXT[] NOT NULL DEFAULT '{}',
  captions              TEXT,
  allow_comments        BOOLEAN NOT NULL DEFAULT TRUE,
  video_url             TEXT,
  poster_url            TEXT,
  storage_path          TEXT,
  duration_seconds      INTEGER NOT NULL DEFAULT 15 CHECK (duration_seconds BETWEEN 1 AND 300),
  aspect_ratio          TEXT NOT NULL DEFAULT '9:16',
  original_audio_volume NUMERIC(3,2) DEFAULT 1.00,
  segments_json         JSONB,
  text_layers_json      JSONB,
  sticker_layers_json   JSONB,
  music_attribution_json JSONB,
  cover_overlay_json    JSONB,
  poll_id               TEXT,
  votes_count           INTEGER NOT NULL DEFAULT 0 CHECK (votes_count >= 0),
  views_count           INTEGER NOT NULL DEFAULT 0 CHECK (views_count >= 0),
  comments_count        INTEGER NOT NULL DEFAULT 0 CHECK (comments_count >= 0),
  shares_count          INTEGER NOT NULL DEFAULT 0 CHECK (shares_count >= 0),
  saves_count           INTEGER NOT NULL DEFAULT 0 CHECK (saves_count >= 0),
  moderation_status     TEXT NOT NULL DEFAULT 'active' CHECK (moderation_status IN ('active', 'limited', 'hidden')),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_clips_feed ON clips (visibility, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_clips_author ON clips (author_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_clips_hashtags ON clips USING GIN (hashtags);

CREATE TABLE IF NOT EXISTS clip_votes (
  clip_id     TEXT NOT NULL REFERENCES clips(id) ON DELETE CASCADE,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (clip_id, user_id)
);

CREATE TABLE IF NOT EXISTS saved_clips (
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  clip_id     TEXT NOT NULL REFERENCES clips(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, clip_id)
);

CREATE TABLE IF NOT EXISTS clip_comments (
  id                  TEXT PRIMARY KEY,
  clip_id             TEXT NOT NULL REFERENCES clips(id) ON DELETE CASCADE,
  author_id           TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_comment_id   TEXT REFERENCES clip_comments(id) ON DELETE CASCADE,
  reply_to_author_id  TEXT,
  reply_to_handle     TEXT,
  text                TEXT NOT NULL CHECK (char_length(text) BETWEEN 1 AND 1200),
  moderation_status   TEXT NOT NULL DEFAULT 'active',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_clip_comments_clip ON clip_comments (clip_id, created_at ASC);

CREATE TABLE IF NOT EXISTS clip_polls (
  id             TEXT PRIMARY KEY,
  clip_id        TEXT NOT NULL REFERENCES clips(id) ON DELETE CASCADE,
  author_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question       TEXT NOT NULL,
  options_json   JSONB NOT NULL,
  counts_json    JSONB NOT NULL DEFAULT '{}'::jsonb,
  total_votes    INTEGER NOT NULL DEFAULT 0 CHECK (total_votes >= 0),
  style_json     JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS clip_poll_votes (
  poll_id     TEXT NOT NULL REFERENCES clip_polls(id) ON DELETE CASCADE,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  option_id   TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (poll_id, user_id)
);

-- 5. Moments (Stories)
CREATE TABLE IF NOT EXISTS moments (
  id          TEXT PRIMARY KEY,
  author_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  media_kind  TEXT NOT NULL CHECK (media_kind IN ('text', 'photo', 'video')),
  media_url   TEXT,
  text        TEXT,
  mood        TEXT NOT NULL DEFAULT 'Chill',
  visibility  TEXT NOT NULL DEFAULT 'followers' CHECK (visibility IN ('space', 'followers')),
  likes_count INTEGER NOT NULL DEFAULT 0 CHECK (likes_count >= 0),
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_moments_active ON moments (expires_at DESC);

CREATE TABLE IF NOT EXISTS moment_likes (
  moment_id   TEXT NOT NULL REFERENCES moments(id) ON DELETE CASCADE,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (moment_id, user_id)
);

-- 6. Direct Messages
CREATE TABLE IF NOT EXISTS conversations (
  id               TEXT PRIMARY KEY,
  participant_ids  TEXT[] NOT NULL,
  meta_json        JSONB NOT NULL DEFAULT '{}'::jsonb,
  last_message_at  TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_conversations_participants ON conversations USING GIN (participant_ids);

CREATE TABLE IF NOT EXISTS messages (
  id               TEXT PRIMARY KEY,
  conversation_id  TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body             TEXT NOT NULL DEFAULT '',
  message_kind     TEXT NOT NULL DEFAULT 'text' CHECK (message_kind IN ('text', 'image', 'video', 'audio', 'system')),
  media_url        TEXT,
  reply_to_json    JSONB,
  reactions_json   JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_encrypted     BOOLEAN NOT NULL DEFAULT FALSE,
  read_at          TIMESTAMPTZ,
  delivered_at     TIMESTAMPTZ,
  deleted_at       TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages (conversation_id, created_at ASC);

-- 7. Notifications, Push Subscriptions & Reports
CREATE TABLE IF NOT EXISTS notifications (
  id            TEXT PRIMARY KEY,
  recipient_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  actor_id      TEXT REFERENCES users(id) ON DELETE SET NULL,
  type          TEXT NOT NULL,
  entity_id     TEXT,
  title         TEXT NOT NULL DEFAULT '',
  body          TEXT NOT NULL DEFAULT '',
  read_at       TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON notifications (recipient_id, created_at DESC);

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id           TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint     TEXT NOT NULL UNIQUE,
  p256dh       TEXT NOT NULL,
  auth_key     TEXT NOT NULL,
  platform     TEXT NOT NULL DEFAULT 'desktop',
  prefs_json   JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_push_subs_user ON push_subscriptions (user_id);

CREATE TABLE IF NOT EXISTS reports (
  id           TEXT PRIMARY KEY,
  reporter_id  TEXT REFERENCES users(id) ON DELETE SET NULL,
  target_type  TEXT NOT NULL,
  target_id    TEXT NOT NULL,
  reason       TEXT NOT NULL,
  details      TEXT NOT NULL DEFAULT '',
  status       TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Uploaded Media Registry
CREATE TABLE IF NOT EXISTS media_files (
  id            TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  owner_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  folder        TEXT NOT NULL,
  storage_path  TEXT NOT NULL UNIQUE,
  mime_type     TEXT NOT NULL,
  size_bytes    BIGINT NOT NULL CHECK (size_bytes > 0),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_media_files_owner ON media_files (owner_id);
