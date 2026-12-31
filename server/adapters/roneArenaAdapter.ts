import type { HeroAsset } from '../types/mlbb.js';
import type { TrackerDatabase } from '../db/database.js';

const RONE_HOSTS = [
  'https://arena.rone.dev/api',
  'https://arena.fastapicloud.dev/api',
];

const USER_AGENT = 'MLBBAutoStreamOverlay/1.0 (+local-obs-overlay)';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours per Rone Arena API guidance

export const RONE_ATTRIBUTION = 'Data from Rone Arena API (https://arena.rone.dev). Game data © Moonton.';

export interface AssetCatalogState {
  status: 'CACHED' | 'LIVE' | 'DEGRADED' | 'IDLE';
  heroes: Map<number, HeroAsset>;
  rankIcons: Map<string, string>;
}

/**
 * Fetches and caches official MLBB hero portraits (134 heroes) and rank badge icons
 * (29 rank brackets) from Rone Arena API with automatic primary/mirror failover,
 * ETag support, and 6-hour SQLite caching.
 */
export class RoneArenaAssetAdapter {
  private heroes = new Map<number, HeroAsset>();
  private rankIcons = new Map<string, string>();
  public status: 'CACHED' | 'LIVE' | 'DEGRADED' | 'IDLE' = 'IDLE';

  constructor(private readonly db: TrackerDatabase) {}

  getHero(heroId: number): HeroAsset | null {
    return this.heroes.get(heroId) ?? null;
  }

  getRankIcons(): Map<string, string> {
    return this.rankIcons;
  }

  getHeroCount(): number {
    return this.heroes.size;
  }

  getRankCount(): number {
    return this.rankIcons.size;
  }

  async ensureLoaded(): Promise<void> {
    if (this.heroes.size > 0 && this.rankIcons.size > 0) return;

    const cachedHeroes = this.db.getAssetCache('rone_heroes_v1');
    const cachedRanks = this.db.getAssetCache('rone_ranks_v1');

    if (cachedHeroes && cachedHeroes.fresh) {
      this.hydrateHeroes(JSON.parse(cachedHeroes.payloadJson) as HeroAsset[]);
      this.status = 'CACHED';
    }
    if (cachedRanks && cachedRanks.fresh) {
      this.hydrateRankIcons(JSON.parse(cachedRanks.payloadJson) as Array<[string, string]>);
      if (this.status === 'IDLE') this.status = 'CACHED';
    }

    if (this.heroes.size > 0 && this.rankIcons.size > 0) {
      return;
    }

    // Fetch sequentially (respecting Rone Arena rate limits: one request at a time)
    try {
      if (this.heroes.size === 0) {
        const heroList = await this.fetchHeroes(cachedHeroes?.etag ?? null);
        if (heroList && heroList.length > 0) {
          this.hydrateHeroes(heroList);
          this.status = 'LIVE';
        } else if (cachedHeroes) {
          this.hydrateHeroes(JSON.parse(cachedHeroes.payloadJson) as HeroAsset[]);
          this.status = 'CACHED';
        }
      }

      if (this.rankIcons.size === 0) {
        const rankEntries = await this.fetchRanks(cachedRanks?.etag ?? null);
        if (rankEntries && rankEntries.length > 0) {
          this.hydrateRankIcons(rankEntries);
          this.status = 'LIVE';
        } else if (cachedRanks) {
          this.hydrateRankIcons(JSON.parse(cachedRanks.payloadJson) as Array<[string, string]>);
          if (this.status === 'IDLE') this.status = 'CACHED';
        }
      }
    } catch {
      if (cachedHeroes && this.heroes.size === 0) {
        this.hydrateHeroes(JSON.parse(cachedHeroes.payloadJson) as HeroAsset[]);
      }
      if (cachedRanks && this.rankIcons.size === 0) {
        this.hydrateRankIcons(JSON.parse(cachedRanks.payloadJson) as Array<[string, string]>);
      }
      this.status = this.heroes.size > 0 ? 'CACHED' : 'DEGRADED';
    }
  }

  private hydrateHeroes(list: HeroAsset[]): void {
    this.heroes.clear();
    for (const item of list) {
      this.heroes.set(item.heroId, item);
    }
  }

  private hydrateRankIcons(entries: Array<[string, string]>): void {
    this.rankIcons.clear();
    for (const [k, v] of entries) {
      this.rankIcons.set(k, v);
    }
  }

  private async fetchWithFailover(path: string, etag: string | null): Promise<{ data: unknown; etag: string | null; notModified: boolean }> {
    let lastErr: Error | null = null;
    for (const host of RONE_HOSTS) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 9000);
      try {
        const headers: Record<string, string> = {
          'User-Agent': USER_AGENT,
          Accept: 'application/json',
        };
        if (etag) headers['If-None-Match'] = etag;
        const res = await fetch(`${host}${path}`, { headers, signal: controller.signal });
        if (res.status === 304) {
          return { data: null, etag, notModified: true };
        }
        if (res.ok) {
          const data = await res.json();
          return { data, etag: res.headers.get('etag'), notModified: false };
        }
        lastErr = new Error(`HTTP ${res.status} from ${host}${path}`);
      } catch (err) {
        lastErr = err instanceof Error ? err : new Error(String(err));
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastErr ?? new Error(`Failed to reach Rone Arena API for ${path}`);
  }

  private async fetchHeroes(etag: string | null): Promise<HeroAsset[] | null> {
    const res = await this.fetchWithFailover('/heroes?size=200', etag);
    if (res.notModified) return null;

    const payload = res.data as {
      data?: {
        records?: Array<{
          data?: {
            hero_id?: number;
            hero?: { data?: { name?: string; head?: string; smallmap?: string } };
          };
        }>;
      };
    };

    const records = payload?.data?.records ?? [];
    const list: HeroAsset[] = [];
    for (const rec of records) {
      const heroId = Number(rec?.data?.hero_id);
      const heroData = rec?.data?.hero?.data;
      if (!Number.isFinite(heroId) || heroId <= 0 || !heroData?.name) continue;
      list.push({
        heroId,
        name: String(heroData.name),
        headUrl: heroData.head ? String(heroData.head) : null,
        smallmapUrl: heroData.smallmap ? String(heroData.smallmap) : null,
      });
    }

    if (list.length > 0) {
      this.db.setAssetCache('rone_heroes_v1', JSON.stringify(list), res.etag, CACHE_TTL_MS);
    }
    return list;
  }

  private async fetchRanks(etag: string | null): Promise<Array<[string, string]> | null> {
    const res = await this.fetchWithFailover('/academy/ranks?size=40', etag);
    if (res.notModified) return null;

    const payload = res.data as {
      data?: {
        records?: Array<{
          data?: {
            bigrank?: number;
            rankid_start?: number;
            rankid_end?: number;
            icon?: string;
          };
        }>;
      };
    };

    const records = payload?.data?.records ?? [];
    const entries: Array<[string, string]> = [];
    for (const rec of records) {
      const d = rec?.data;
      if (!d?.icon) continue;
      if (d.rankid_start && d.rankid_end) {
        entries.push([`${d.rankid_start}-${d.rankid_end}`, String(d.icon)]);
      }
      if (d.bigrank) {
        entries.push([`big:${d.bigrank}`, String(d.icon)]);
      }
      if (d.rankid_start === 136) entries.push(['mythic', String(d.icon)]);
      if (d.rankid_start === 161) entries.push(['mythical honor', String(d.icon)]);
      if (d.rankid_start === 186) entries.push(['mythical glory', String(d.icon)]);
      if (d.rankid_start === 236) entries.push(['mythical immortal', String(d.icon)]);
    }

    if (entries.length > 0) {
      this.db.setAssetCache('rone_ranks_v1', JSON.stringify(entries), res.etag, CACHE_TTL_MS);
    }
    return entries;
  }
}
