import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import type {
  CustomWidgetBox,
  MatchRecord,
  OverlayConfig,
  SyncSettings,
} from '../types/mlbb.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface AccountRow {
  id: number;
  role_id: number;
  zone_id: number;
  nickname: string;
  level: number;
  country_code: string;
  face_id: number;
  face_path: string | null;
  credit_score: number;
  rank_level: number;
  rank_tier: string;
  rank_division: string | null;
  rank_full_name: string;
  rank_stars: number;
  rank_max_stars: number | null;
  rank_icon_url: string | null;
  highest_rank_points: number;
  season_max_rank_id: number;
  season_label: string;
  total_matches: number;
  total_wins: number;
  total_losses: number;
  win_rate: number;
  mvp_count: number;
  lose_mvp_count: number;
  avg_kda: number;
  avg_damage: number;
  avg_gold: number;
  by_type_json: string;
  current_win_streak: number;
  best_win_streak: number;
  session_started_at: string;
  session_wins: number;
  session_losses: number;
  session_win_streak: number;
  session_best_streak: number;
  session_start_rank_level: number;
  season_baseline_wins: number;
  season_baseline_losses: number;
  season_tracked_wins: number;
  season_tracked_losses: number;
  season_tracked_streak: number;
  season_tracked_best_streak: number;
  last_synced_at: string | null;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export const DEFAULT_CUSTOM_WIDGETS: CustomWidgetBox[] = [
  { id: 'identity', label: 'Player Identity', visible: true, x: 24, y: 24, width: 300, scale: 1 },
  { id: 'rank', label: 'Rank & Stars', visible: true, x: 24, y: 112, width: 360, scale: 1.1 },
  { id: 'stats', label: 'Session W / L / WR', visible: true, x: 404, y: 24, width: 330, scale: 1 },
  { id: 'streak', label: 'Win Streak', visible: true, x: 404, y: 132, width: 170, scale: 1 },
  { id: 'lastMatch', label: 'Last Match', visible: false, x: 24, y: 240, width: 410, scale: 1 },
  { id: 'recentHistory', label: 'Recent Form', visible: false, x: 454, y: 240, width: 250, scale: 1 },
];

export const DEFAULT_OVERLAY_CONFIG: OverlayConfig = {
  layout: 'full',
  mode: 'esports',
  scope: 'season_tracked',
  scale: 1,
  accentHue: 'gold',
  showUserId: false,
  showLastMatch: false,
  showRecentStrip: false,
  showSyncBadge: true,
  topBannerTitle: 'ROAD TO MYTHICAL HONOR',
  topBannerSubtitle: 'SOLO RANK PUSH · NO DARK SYSTEM',
  targetStars: 25,
  customWidgets: DEFAULT_CUSTOM_WIDGETS,
};

export const DEFAULT_SYNC_SETTINGS: SyncSettings = {
  roleId: null,
  zoneId: null,
  seasonLabel: 'S39',
  syncIntervalSec: 30,
  autoConnect: true,
  activeScope: 'season_tracked',
  localBridgeSecret: 'mlbb-local-bridge-key',
};

export class TrackerDatabase {
  private readonly db: DatabaseSync;

  constructor(dbPath: string) {
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.initialize();
  }

  private initialize(): void {
    const schemaCandidates = [
      path.join(__dirname, 'schema.sql'),
      path.resolve(process.cwd(), 'server', 'db', 'schema.sql'),
    ];
    const schemaPath = schemaCandidates.find((p) => fs.existsSync(p));
    if (!schemaPath) {
      throw new Error(`SQLite schema.sql not found in: ${schemaCandidates.join(', ')}`);
    }
    const ddl = fs.readFileSync(schemaPath, 'utf8');
    this.db.exec(ddl);

    // Safe forward migration for existing SQLite databases created before season_baseline columns
    const cols = this.db.prepare('PRAGMA table_info(accounts)').all() as Array<{ name: string }>;
    const colNames = new Set(cols.map((c) => c.name));
    if (!colNames.has('season_baseline_wins')) {
      this.db.exec('ALTER TABLE accounts ADD COLUMN season_baseline_wins INTEGER NOT NULL DEFAULT 0;');
    }
    if (!colNames.has('season_baseline_losses')) {
      this.db.exec('ALTER TABLE accounts ADD COLUMN season_baseline_losses INTEGER NOT NULL DEFAULT 0;');
    }
  }

  close(): void {
    this.db.close();
  }

  // --- Config Store ---
  getConfig<T>(key: string, fallback: T): T {
    const row = this.db
      .prepare('SELECT value_json FROM app_config WHERE key = ?')
      .get(key) as { value_json: string } | undefined;
    if (!row) return fallback;
    try {
      return { ...fallback, ...(JSON.parse(row.value_json) as Partial<T>) };
    } catch {
      return fallback;
    }
  }

  setConfig<T>(key: string, value: T): void {
    this.db
      .prepare(
        `INSERT INTO app_config (key, value_json, updated_at)
         VALUES (?, ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')`
      )
      .run(key, JSON.stringify(value));
  }

  getSettings(): SyncSettings {
    return this.getConfig<SyncSettings>('sync_settings', DEFAULT_SYNC_SETTINGS);
  }

  saveSettings(partial: Partial<SyncSettings>): SyncSettings {
    const merged: SyncSettings = {
      ...this.getSettings(),
      ...partial,
    };
    merged.syncIntervalSec = Math.max(15, Math.min(300, Math.round(Number(merged.syncIntervalSec) || 30)));
    this.setConfig('sync_settings', merged);
    return merged;
  }

  getOverlayConfig(): OverlayConfig {
    const cfg = this.getConfig<OverlayConfig>('overlay_config', DEFAULT_OVERLAY_CONFIG);
    if (!Array.isArray(cfg.customWidgets) || cfg.customWidgets.length === 0) {
      cfg.customWidgets = DEFAULT_CUSTOM_WIDGETS;
    }
    return cfg;
  }

  saveOverlayConfig(partial: Partial<OverlayConfig>): OverlayConfig {
    const current = this.getOverlayConfig();
    const merged: OverlayConfig = {
      ...current,
      ...partial,
      customWidgets: partial.customWidgets ?? current.customWidgets,
    };
    this.setConfig('overlay_config', merged);
    return merged;
  }

  // --- Accounts ---
  getAccount(roleId: number, zoneId: number): AccountRow | null {
    const row = this.db
      .prepare('SELECT * FROM accounts WHERE role_id = ? AND zone_id = ?')
      .get(roleId, zoneId) as AccountRow | undefined;
    return row ?? null;
  }

  getAccountById(id: number): AccountRow | null {
    const row = this.db.prepare('SELECT * FROM accounts WHERE id = ?').get(id) as AccountRow | undefined;
    return row ?? null;
  }

  upsertAccount(data: {
    roleId: number;
    zoneId: number;
    nickname: string;
    level: number;
    countryCode: string;
    faceId: number;
    facePath: string | null;
    creditScore: number;
    rankLevel: number;
    rankTier: string;
    rankDivision: string | null;
    rankFullName: string;
    rankStars: number;
    rankMaxStars: number | null;
    rankIconUrl: string | null;
    highestRankPoints: number;
    seasonMaxRankId: number;
    seasonLabel: string;
    totalMatches: number;
    totalWins: number;
    totalLosses: number;
    winRate: number;
    mvpCount: number;
    loseMvpCount: number;
    avgKda: number;
    avgDamage: number;
    avgGold: number;
    byTypeJson: string;
    lastLoginAt: string | null;
    lastSyncedAt: string;
  }): AccountRow {
    this.db
      .prepare(
        `INSERT INTO accounts (
          role_id, zone_id, nickname, level, country_code, face_id, face_path, credit_score,
          rank_level, rank_tier, rank_division, rank_full_name, rank_stars, rank_max_stars, rank_icon_url,
          highest_rank_points, season_max_rank_id, season_label,
          total_matches, total_wins, total_losses, win_rate,
          mvp_count, lose_mvp_count, avg_kda, avg_damage, avg_gold, by_type_json,
          session_start_rank_level, last_login_at, last_synced_at, updated_at
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?,
          ?, ?, ?, datetime('now')
        )
        ON CONFLICT(role_id, zone_id) DO UPDATE SET
          nickname = excluded.nickname,
          level = excluded.level,
          country_code = excluded.country_code,
          face_id = excluded.face_id,
          face_path = excluded.face_path,
          credit_score = excluded.credit_score,
          rank_level = excluded.rank_level,
          rank_tier = excluded.rank_tier,
          rank_division = excluded.rank_division,
          rank_full_name = excluded.rank_full_name,
          rank_stars = excluded.rank_stars,
          rank_max_stars = excluded.rank_max_stars,
          rank_icon_url = excluded.rank_icon_url,
          highest_rank_points = excluded.highest_rank_points,
          season_max_rank_id = excluded.season_max_rank_id,
          season_label = excluded.season_label,
          total_matches = excluded.total_matches,
          total_wins = excluded.total_wins,
          total_losses = excluded.total_losses,
          win_rate = excluded.win_rate,
          mvp_count = excluded.mvp_count,
          lose_mvp_count = excluded.lose_mvp_count,
          avg_kda = excluded.avg_kda,
          avg_damage = excluded.avg_damage,
          avg_gold = excluded.avg_gold,
          by_type_json = excluded.by_type_json,
          last_login_at = excluded.last_login_at,
          last_synced_at = excluded.last_synced_at,
          updated_at = datetime('now')`
      )
      .run(
        data.roleId,
        data.zoneId,
        data.nickname,
        data.level,
        data.countryCode,
        data.faceId,
        data.facePath,
        data.creditScore,
        data.rankLevel,
        data.rankTier,
        data.rankDivision,
        data.rankFullName,
        data.rankStars,
        data.rankMaxStars,
        data.rankIconUrl,
        data.highestRankPoints,
        data.seasonMaxRankId,
        data.seasonLabel,
        data.totalMatches,
        data.totalWins,
        data.totalLosses,
        data.winRate,
        data.mvpCount,
        data.loseMvpCount,
        data.avgKda,
        data.avgDamage,
        data.avgGold,
        data.byTypeJson,
        data.rankLevel,
        data.lastLoginAt,
        data.lastSyncedAt
      );

    return this.getAccount(data.roleId, data.zoneId)!;
  }

  updateAccountStreaksAndSession(
    accountId: number,
    fields: {
      currentWinStreak: number;
      bestWinStreak: number;
      sessionWins: number;
      sessionLosses: number;
      sessionWinStreak: number;
      sessionBestStreak: number;
      seasonTrackedWins: number;
      seasonTrackedLosses: number;
      seasonTrackedStreak: number;
      seasonTrackedBestStreak: number;
    }
  ): void {
    this.db
      .prepare(
        `UPDATE accounts SET
          current_win_streak = ?,
          best_win_streak = ?,
          session_wins = ?,
          session_losses = ?,
          session_win_streak = ?,
          session_best_streak = ?,
          season_tracked_wins = ?,
          season_tracked_losses = ?,
          season_tracked_streak = ?,
          season_tracked_best_streak = ?,
          updated_at = datetime('now')
        WHERE id = ?`
      )
      .run(
        fields.currentWinStreak,
        fields.bestWinStreak,
        fields.sessionWins,
        fields.sessionLosses,
        fields.sessionWinStreak,
        fields.sessionBestStreak,
        fields.seasonTrackedWins,
        fields.seasonTrackedLosses,
        fields.seasonTrackedStreak,
        fields.seasonTrackedBestStreak,
        accountId
      );
  }

  setSeasonBaseline(accountId: number, baselineWins: number, baselineLosses: number, seasonLabel?: string): void {
    const safeWins = Math.max(0, Math.round(Number(baselineWins) || 0));
    const safeLosses = Math.max(0, Math.round(Number(baselineLosses) || 0));
    if (seasonLabel && seasonLabel.trim()) {
      this.db
        .prepare(
          `UPDATE accounts SET
            season_baseline_wins = ?,
            season_baseline_losses = ?,
            season_label = ?,
            updated_at = datetime('now')
          WHERE id = ?`
        )
        .run(safeWins, safeLosses, seasonLabel.trim(), accountId);
    } else {
      this.db
        .prepare(
          `UPDATE accounts SET
            season_baseline_wins = ?,
            season_baseline_losses = ?,
            updated_at = datetime('now')
          WHERE id = ?`
        )
        .run(safeWins, safeLosses, accountId);
    }
  }

  resetSessionStats(accountId: number, resetSeasonToo = false): void {
    const account = this.getAccountById(accountId);
    if (!account) return;
    if (resetSeasonToo) {
      this.db
        .prepare(
          `UPDATE accounts SET
            session_started_at = datetime('now'),
            session_wins = 0,
            session_losses = 0,
            session_win_streak = 0,
            session_best_streak = 0,
            session_start_rank_level = rank_level,
            season_baseline_wins = 0,
            season_baseline_losses = 0,
            season_tracked_wins = 0,
            season_tracked_losses = 0,
            season_tracked_streak = 0,
            season_tracked_best_streak = 0,
            updated_at = datetime('now')
          WHERE id = ?`
        )
        .run(accountId);
      this.db
        .prepare('UPDATE matches SET counted_in_session = 0, counted_in_season = NULL WHERE account_id = ?')
        .run(accountId);
    } else {
      this.db
        .prepare(
          `UPDATE accounts SET
            session_started_at = datetime('now'),
            session_wins = 0,
            session_losses = 0,
            session_win_streak = 0,
            session_best_streak = 0,
            session_start_rank_level = rank_level,
            updated_at = datetime('now')
          WHERE id = ?`
        )
        .run(accountId);
      this.db
        .prepare('UPDATE matches SET counted_in_session = 0 WHERE account_id = ?')
        .run(accountId);
    }
  }

  // --- Matches (Strict Deduplication) ---
  insertMatchIfNew(accountId: number, match: MatchRecord): boolean {
    const existing = this.db
      .prepare('SELECT id FROM matches WHERE account_id = ? AND (battle_id = ? OR dedup_hash = ?)')
      .get(accountId, match.battleId, match.dedupHash) as { id: number } | undefined;

    if (existing) {
      return false;
    }

    this.db
      .prepare(
        `INSERT INTO matches (
          account_id, battle_id, dedup_hash, source, match_time, duration_sec,
          pvp_type, mode_name, result, is_valid, hero_id, hero_name, hero_icon_url,
          kills, deaths, assists, gold, hero_damage, tower_damage, camp, win_camp,
          counted_in_session, counted_in_season
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        accountId,
        match.battleId,
        match.dedupHash,
        match.source,
        match.matchTime,
        match.durationSec,
        match.pvpType,
        match.modeName,
        match.result,
        match.isValid ? 1 : 0,
        match.heroId,
        match.heroName,
        match.heroIconUrl,
        match.kills,
        match.deaths,
        match.assists,
        match.gold,
        match.heroDamage,
        match.towerDamage,
        match.camp,
        match.winCamp,
        match.countedInSession ? 1 : 0,
        match.countedInSeason
      );
    return true;
  }

  getMatches(accountId: number, limit = 50): MatchRecord[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM matches
         WHERE account_id = ?
         ORDER BY match_time DESC, id DESC
         LIMIT ?`
      )
      .all(accountId, limit) as Array<Record<string, unknown>>;

    return rows.map((r) => ({
      id: Number(r.id),
      accountId: Number(r.account_id),
      battleId: String(r.battle_id),
      dedupHash: String(r.dedup_hash),
      source: r.source as MatchRecord['source'],
      matchTime: Number(r.match_time),
      durationSec: Number(r.duration_sec),
      pvpType: Number(r.pvp_type),
      modeName: String(r.mode_name),
      result: r.result as MatchRecord['result'],
      isValid: Number(r.is_valid) === 1,
      heroId: Number(r.hero_id),
      heroName: String(r.hero_name),
      heroIconUrl: r.hero_icon_url ? String(r.hero_icon_url) : null,
      kills: Number(r.kills),
      deaths: Number(r.deaths),
      assists: Number(r.assists),
      gold: Number(r.gold),
      heroDamage: Number(r.hero_damage),
      towerDamage: Number(r.tower_damage),
      camp: Number(r.camp),
      winCamp: Number(r.win_camp),
      countedInSession: Number(r.counted_in_session) === 1,
      countedInSeason: r.counted_in_season ? String(r.counted_in_season) : null,
      detectedAt: r.detected_at ? String(r.detected_at) : undefined,
    }));
  }

  getAllMatchesChronological(accountId: number): MatchRecord[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM matches
         WHERE account_id = ?
         ORDER BY match_time ASC, id ASC`
      )
      .all(accountId) as Array<Record<string, unknown>>;

    return rows.map((r) => ({
      id: Number(r.id),
      accountId: Number(r.account_id),
      battleId: String(r.battle_id),
      dedupHash: String(r.dedup_hash),
      source: r.source as MatchRecord['source'],
      matchTime: Number(r.match_time),
      durationSec: Number(r.duration_sec),
      pvpType: Number(r.pvp_type),
      modeName: String(r.mode_name),
      result: r.result as MatchRecord['result'],
      isValid: Number(r.is_valid) === 1,
      heroId: Number(r.hero_id),
      heroName: String(r.hero_name),
      heroIconUrl: r.hero_icon_url ? String(r.hero_icon_url) : null,
      kills: Number(r.kills),
      deaths: Number(r.deaths),
      assists: Number(r.assists),
      gold: Number(r.gold),
      heroDamage: Number(r.hero_damage),
      towerDamage: Number(r.tower_damage),
      camp: Number(r.camp),
      winCamp: Number(r.win_camp),
      countedInSession: Number(r.counted_in_session) === 1,
      countedInSeason: r.counted_in_season ? String(r.counted_in_season) : null,
      detectedAt: r.detected_at ? String(r.detected_at) : undefined,
    }));
  }

  // --- Snapshots ---
  insertSnapshot(snapshot: {
    accountId: number;
    rankLevel: number;
    rankStars: number;
    totalMatches: number;
    totalWins: number;
    totalLosses: number;
    winRate: number;
    adapterUsed: string;
    latencyMs: number;
  }): void {
    this.db
      .prepare(
        `INSERT INTO sync_snapshots (
          account_id, rank_level, rank_stars, total_matches, total_wins, total_losses,
          win_rate, adapter_used, latency_ms
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        snapshot.accountId,
        snapshot.rankLevel,
        snapshot.rankStars,
        snapshot.totalMatches,
        snapshot.totalWins,
        snapshot.totalLosses,
        snapshot.winRate,
        snapshot.adapterUsed,
        snapshot.latencyMs
      );
  }

  getRecentSnapshots(accountId: number, limit = 25): Array<Record<string, unknown>> {
    return this.db
      .prepare('SELECT * FROM sync_snapshots WHERE account_id = ? ORDER BY id DESC LIMIT ?')
      .all(accountId, limit) as Array<Record<string, unknown>>;
  }

  // --- Asset Cache ---
  getAssetCache(cacheKey: string): { payloadJson: string; etag: string | null; fresh: boolean } | null {
    const row = this.db
      .prepare('SELECT payload_json, etag, expires_at FROM asset_cache WHERE cache_key = ?')
      .get(cacheKey) as { payload_json: string; etag: string | null; expires_at: string } | undefined;
    if (!row) return null;
    const fresh = new Date(row.expires_at).getTime() > Date.now();
    return {
      payloadJson: row.payload_json,
      etag: row.etag,
      fresh,
    };
  }

  setAssetCache(cacheKey: string, payloadJson: string, etag: string | null, ttlMs: number): void {
    const expiresAt = new Date(Date.now() + ttlMs).toISOString();
    this.db
      .prepare(
        `INSERT INTO asset_cache (cache_key, payload_json, etag, fetched_at, expires_at)
         VALUES (?, ?, ?, datetime('now'), ?)
         ON CONFLICT(cache_key) DO UPDATE SET
           payload_json = excluded.payload_json,
           etag = excluded.etag,
           fetched_at = datetime('now'),
           expires_at = excluded.expires_at`
      )
      .run(cacheKey, payloadJson, etag, expiresAt);
  }
}
