-- MLBB Auto Stream Overlay & Player Statistics Tracker
-- SQLite Schema (WAL Mode Enabled)

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- 1. Tracked player accounts (identified by role_id + zone_id)
CREATE TABLE IF NOT EXISTS accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  role_id INTEGER NOT NULL,
  zone_id INTEGER NOT NULL,
  nickname TEXT NOT NULL DEFAULT '',
  level INTEGER NOT NULL DEFAULT 0,
  country_code TEXT NOT NULL DEFAULT '',
  face_id INTEGER NOT NULL DEFAULT 0,
  face_path TEXT,
  credit_score INTEGER NOT NULL DEFAULT 110,
  rank_level INTEGER NOT NULL DEFAULT 0,
  rank_tier TEXT NOT NULL DEFAULT 'Unranked',
  rank_division TEXT,
  rank_full_name TEXT NOT NULL DEFAULT 'Unranked',
  rank_stars INTEGER NOT NULL DEFAULT 0,
  rank_max_stars INTEGER,
  rank_icon_url TEXT,
  highest_rank_points INTEGER NOT NULL DEFAULT 0,
  season_max_rank_id INTEGER NOT NULL DEFAULT 0,
  season_label TEXT NOT NULL DEFAULT 'S39',
  total_matches INTEGER NOT NULL DEFAULT 0,
  total_wins INTEGER NOT NULL DEFAULT 0,
  total_losses INTEGER NOT NULL DEFAULT 0,
  win_rate REAL NOT NULL DEFAULT 0,
  mvp_count INTEGER NOT NULL DEFAULT 0,
  lose_mvp_count INTEGER NOT NULL DEFAULT 0,
  avg_kda REAL NOT NULL DEFAULT 0,
  avg_damage REAL NOT NULL DEFAULT 0,
  avg_gold REAL NOT NULL DEFAULT 0,
  by_type_json TEXT NOT NULL DEFAULT '{}',
  current_win_streak INTEGER NOT NULL DEFAULT 0,
  best_win_streak INTEGER NOT NULL DEFAULT 0,
  -- Session tracking baseline (resets when streamer clicks "Reset Session")
  session_started_at TEXT NOT NULL DEFAULT (datetime('now')),
  session_wins INTEGER NOT NULL DEFAULT 0,
  session_losses INTEGER NOT NULL DEFAULT 0,
  session_win_streak INTEGER NOT NULL DEFAULT 0,
  session_best_streak INTEGER NOT NULL DEFAULT 0,
  session_start_rank_level INTEGER NOT NULL DEFAULT 0,
  -- Season locally tracked counters (separated cleanly from career totals)
  season_baseline_wins INTEGER NOT NULL DEFAULT 0,
  season_baseline_losses INTEGER NOT NULL DEFAULT 0,
  season_tracked_wins INTEGER NOT NULL DEFAULT 0,
  season_tracked_losses INTEGER NOT NULL DEFAULT 0,
  season_tracked_streak INTEGER NOT NULL DEFAULT 0,
  season_tracked_best_streak INTEGER NOT NULL DEFAULT 0,
  last_synced_at TEXT,
  last_login_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(role_id, zone_id)
);

-- 2. Deduplicated match history
CREATE TABLE IF NOT EXISTS matches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  battle_id TEXT NOT NULL,
  dedup_hash TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'moonton_sdp', -- moonton_sdp | moonton_delta | local_bridge
  match_time INTEGER NOT NULL,                -- Unix seconds
  duration_sec INTEGER NOT NULL DEFAULT 0,
  pvp_type INTEGER NOT NULL DEFAULT 2,        -- 1=Classic, 2=Ranked, 4=Brawl
  mode_name TEXT NOT NULL DEFAULT 'Ranked',
  result TEXT NOT NULL,                       -- WIN | LOSS | INVALID
  is_valid INTEGER NOT NULL DEFAULT 1,
  hero_id INTEGER NOT NULL DEFAULT 0,
  hero_name TEXT NOT NULL DEFAULT 'Unknown',
  hero_icon_url TEXT,
  kills INTEGER NOT NULL DEFAULT 0,
  deaths INTEGER NOT NULL DEFAULT 0,
  assists INTEGER NOT NULL DEFAULT 0,
  gold INTEGER NOT NULL DEFAULT 0,
  hero_damage INTEGER NOT NULL DEFAULT 0,
  tower_damage INTEGER NOT NULL DEFAULT 0,
  camp INTEGER NOT NULL DEFAULT 0,
  win_camp INTEGER NOT NULL DEFAULT 0,
  counted_in_session INTEGER NOT NULL DEFAULT 0,
  counted_in_season TEXT,
  detected_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(account_id, battle_id),
  UNIQUE(account_id, dedup_hash)
);

CREATE INDEX IF NOT EXISTS idx_matches_account_time ON matches(account_id, match_time DESC);

-- 3. Historical sync snapshots (for auditability & rank/delta change tracking)
CREATE TABLE IF NOT EXISTS sync_snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  rank_level INTEGER NOT NULL,
  rank_stars INTEGER NOT NULL,
  total_matches INTEGER NOT NULL,
  total_wins INTEGER NOT NULL,
  total_losses INTEGER NOT NULL,
  win_rate REAL NOT NULL,
  adapter_used TEXT NOT NULL,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_snapshots_account_created ON sync_snapshots(account_id, created_at DESC);

-- 4. App settings & active overlay configuration (key-value JSON store)
CREATE TABLE IF NOT EXISTS app_config (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 5. Cached metadata assets (Heroes + Rank Icons from Rone Arena API)
CREATE TABLE IF NOT EXISTS asset_cache (
  cache_key TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL,
  etag TEXT,
  fetched_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL
);
