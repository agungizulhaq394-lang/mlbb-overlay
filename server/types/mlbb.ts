export type ConnectionStatus = 'CONNECTED' | 'SYNCING' | 'DISCONNECTED';

export type StatsScope = 'all_time' | 'ranked' | 'classic' | 'brawl' | 'session' | 'season_tracked';

export type OverlayLayout = 'compact' | 'full' | 'minimal' | 'match' | 'custom' | 'top_banner' | 'backdrop';

export type OverlayVisualMode = 'static' | 'animated' | 'esports' | 'neon' | 'black_clover';

export type MatchResult = 'WIN' | 'LOSS' | 'INVALID';

export type OverlayEventType = 'WIN' | 'LOSS' | 'RANK_UP' | 'RANK_DOWN' | 'STREAK_UP' | 'STATS_UPDATED';

export interface RankInfo {
  level: number;
  bigRank: number;
  tier: string;
  division: string | null;
  fullName: string;
  stars: number;
  maxStars: number | null;
  isMythicPlus: boolean;
  iconUrl: string | null;
  accentColor: string;
}

export interface HeroAsset {
  heroId: number;
  name: string;
  headUrl: string | null;
  smallmapUrl: string | null;
}

export interface ModeStatBucket {
  matches: number;
  wins: number;
  losses: number;
  winRate: number;
  mvp: number;
  avgKda: number;
}

export interface MatchRecord {
  id?: number;
  accountId?: number;
  battleId: string;
  dedupHash: string;
  source: 'moonton_sdp' | 'moonton_delta' | 'local_bridge';
  matchTime: number; // Unix seconds
  durationSec: number;
  pvpType: number;
  modeName: string;
  result: MatchResult;
  isValid: boolean;
  heroId: number;
  heroName: string;
  heroIconUrl: string | null;
  kills: number;
  deaths: number;
  assists: number;
  gold: number;
  heroDamage: number;
  towerDamage: number;
  camp: number;
  winCamp: number;
  countedInSession: boolean;
  countedInSeason: string | null;
  detectedAt?: string;
}

export interface ScopedStats {
  scope: StatsScope;
  label: string;
  available: boolean;
  unavailableReason?: string;
  totalMatches: number;
  wins: number;
  losses: number;
  winRate: number;
  currentWinStreak: number;
  bestWinStreak: number;
}

export interface PlayerProfileState {
  id: number;
  roleId: number;
  zoneId: number;
  nickname: string;
  level: number;
  countryCode: string;
  faceId: number;
  facePath: string | null;
  avatarUrl: string | null;
  creditScore: number;
  rank: RankInfo;
  highestRankPoints: number;
  seasonMaxRank: RankInfo | null;
  seasonLabel: string;
  seasonBaselineWins: number;
  seasonBaselineLosses: number;
  seasonAutoWins: number;
  seasonAutoLosses: number;
  mvpCount: number;
  loseMvpCount: number;
  avgKda: number;
  avgDamage: number;
  avgGold: number;
  lastLoginAt: string | null;
  lastSyncedAt: string | null;
  sessionStartedAt: string;
  sessionStartRankLevel: number;
}

export interface CustomWidgetBox {
  id: 'identity' | 'rank' | 'stats' | 'streak' | 'lastMatch' | 'recentHistory';
  label: string;
  visible: boolean;
  x: number;
  y: number;
  width: number;
  scale: number;
}

export interface OverlayConfig {
  layout: OverlayLayout;
  mode: OverlayVisualMode;
  scope: StatsScope;
  scale: number;
  accentHue: 'gold' | 'cyan' | 'crimson' | 'emerald';
  showUserId: boolean;
  showLastMatch: boolean;
  showRecentStrip: boolean;
  showSyncBadge: boolean;
  topBannerTitle: string;
  topBannerSubtitle: string;
  targetStars: number;
  customWidgets: CustomWidgetBox[];
}

export interface SyncSettings {
  roleId: number | null;
  zoneId: number | null;
  seasonLabel: string;
  syncIntervalSec: number;
  autoConnect: boolean;
  activeScope: StatsScope;
  localBridgeSecret: string;
}

export interface TrackerEvent {
  id: string;
  type: OverlayEventType;
  timestamp: string;
  title: string;
  subtitle: string;
  delta?: {
    wins?: number;
    losses?: number;
    streak?: number;
    oldRank?: string;
    newRank?: string;
    starsDelta?: number;
    heroName?: string;
    kda?: string;
  };
}

export interface AdapterHealth {
  moontonProtocol: {
    status: 'READY' | 'ACTIVE' | 'RATE_LIMITED' | 'ERROR' | 'IDLE';
    lastLatencyMs: number | null;
    sessionZone: string | null;
    protocolVersion: string;
    lastError: string | null;
  };
  isanPrecheck: {
    status: 'READY' | 'ERROR' | 'IDLE';
    lastLatencyMs: number | null;
  };
  roneArenaAssets: {
    status: 'CACHED' | 'LIVE' | 'DEGRADED' | 'IDLE';
    heroCount: number;
    rankCount: number;
    attribution: string;
  };
  localBridge: {
    enabled: boolean;
    eventsReceived: number;
    lastEventAt: string | null;
  };
}

export interface FullTrackerState {
  connectionStatus: ConnectionStatus;
  offlineMode: boolean;
  lastError: string | null;
  lastErrorCode: string | null;
  retryCount: number;
  nextSyncAt: string | null;
  lastSyncedAt: string | null;
  settings: SyncSettings;
  overlayConfig: OverlayConfig;
  profile: PlayerProfileState | null;
  activeStats: ScopedStats;
  scopes: Record<StatsScope, ScopedStats>;
  modeBreakdown: Record<string, ModeStatBucket>;
  recentMatches: MatchRecord[];
  lastMatch: MatchRecord | null;
  lastEvent: TrackerEvent | null;
  adapterHealth: AdapterHealth;
}

export interface ConnectionDiagnosticStep {
  step: string;
  ok: boolean;
  latencyMs: number;
  detail: string;
}

export interface ConnectionTestResult {
  ok: boolean;
  roleId: number;
  zoneId: number;
  nickname: string | null;
  rankFullName: string | null;
  totalMatches: number | null;
  errorCode: string | null;
  errorMessage: string | null;
  steps: ConnectionDiagnosticStep[];
}
