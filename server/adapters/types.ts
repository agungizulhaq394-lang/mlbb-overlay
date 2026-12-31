export interface RawPlayerProfile {
  roleId: number;
  zoneId: number;
  name: string;
  level: number;
  rankLevel: number;
  highestRankPoints: number;
  faceId: number;
  facePath: string | null;
  countryCode: string;
  creditScore: number;
  lastLoginAt: string | null;
  totalMatches: number;
}

export interface RawMatchItem {
  battleId: string;
  duration: number;
  time: number;
  winCamp: number;
  pvpType: number;
  valid: boolean;
  detail: {
    camp: number;
    position: number;
    heroId: number;
    kills: number;
    deaths: number;
    assists: number;
    money: number;
    heroDamage: number;
    towerDamage: number;
  };
}

export interface RawModeStats {
  matches: number;
  wins: number;
  mvp: number;
  avg: {
    kda: number;
    join: number;
    money: number;
    damage: number;
    taken: number;
    tower: number;
  };
}

export interface RawPlayerStats {
  roleId: number;
  zoneId: number;
  name: string | null;
  totalMatches: number;
  wins: number;
  losses: number;
  winRate: number;
  mvp: number;
  loseMvp: number;
  seasonMaxRankId: number;
  avg: {
    kda: number;
    join: number;
    money: number;
    damage: number;
    taken: number;
    tower: number;
  };
  matches: RawMatchItem[];
  byType: Record<string, RawModeStats>;
  heroes: Array<{ heroId: number; matches: number; wins: number }>;
}

export interface AdapterFetchResult {
  adapterName: string;
  latencyMs: number;
  profile: RawPlayerProfile;
  stats: RawPlayerStats;
}

/**
 * Modular Adapter Interface so any MLBB data source (Moonton Native SDP Protocol,
 * Rone Arena, Local ADB/OCR Bridge, or future official API) can be swapped
 * without modifying the sync engine, statistics engine, or overlays.
 */
export interface IMlbbDataSourceAdapter {
  readonly name: string;
  fetchPlayerSnapshot(roleId: number, zoneId: number): Promise<AdapterFetchResult>;
  dispose(): void;
}
