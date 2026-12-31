import crypto from 'node:crypto';
import type { MatchRecord, MatchResult } from '../types/mlbb.js';

export interface LocalBridgePayload {
  roleId: number;
  zoneId: number;
  result: MatchResult;
  heroId?: number;
  heroName?: string;
  kills?: number;
  deaths?: number;
  assists?: number;
  durationSec?: number;
  pvpType?: number;
  modeName?: string;
  battleId?: string;
  matchTime?: number;
}

/**
 * Optional non-invasive Local Bridge Adapter (for ADB screencap / OCR companion scripts).
 * Receives validated local events over localhost without modifying game APKs or credentials.
 */
export class LocalBridgeAdapter {
  public eventsReceived = 0;
  public lastEventAt: string | null = null;

  normalizeEvent(payload: LocalBridgePayload, seasonLabel: string): MatchRecord {
    const matchTime = Number(payload.matchTime) > 0 ? Number(payload.matchTime) : Math.floor(Date.now() / 1000);
    const kills = Math.max(0, Math.round(Number(payload.kills) || 0));
    const deaths = Math.max(0, Math.round(Number(payload.deaths) || 0));
    const assists = Math.max(0, Math.round(Number(payload.assists) || 0));
    const heroId = Math.max(0, Math.round(Number(payload.heroId) || 0));
    const durationSec = Math.max(0, Math.round(Number(payload.durationSec) || 0));

    // Bucket time to 120s window to prevent duplicate OCR fires on the same post-match screen
    const timeBucket = Math.floor(matchTime / 120);
    const dedupHash = crypto
      .createHash('sha256')
      .update(`local_bridge|${payload.roleId}|${payload.zoneId}|${timeBucket}|${payload.result}|${heroId}|${kills}/${deaths}/${assists}`)
      .digest('hex')
      .slice(0, 24);

    const battleId = payload.battleId ? String(payload.battleId) : `bridge_${dedupHash}`;

    this.eventsReceived += 1;
    this.lastEventAt = new Date().toISOString();

    return {
      battleId,
      dedupHash,
      source: 'local_bridge',
      matchTime,
      durationSec,
      pvpType: Number(payload.pvpType) || 2,
      modeName: payload.modeName || 'Ranked',
      result: payload.result,
      isValid: payload.result !== 'INVALID',
      heroId,
      heroName: payload.heroName || (heroId > 0 ? `Hero #${heroId}` : 'Detected Match'),
      heroIconUrl: null,
      kills,
      deaths,
      assists,
      gold: 0,
      heroDamage: 0,
      towerDamage: 0,
      camp: 0,
      winCamp: 0,
      countedInSession: true,
      countedInSeason: seasonLabel,
    };
  }
}
