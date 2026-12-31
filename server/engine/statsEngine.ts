import crypto from 'node:crypto';
import type { AdapterFetchResult, RawMatchItem } from '../adapters/types.js';
import type { RoneArenaAssetAdapter } from '../adapters/roneArenaAdapter.js';
import type { AccountRow, TrackerDatabase } from '../db/database.js';
import { calculateRank, compareRanks, modeNameFromPvpType } from './rankCalculator.js';
import type {
  MatchRecord,
  MatchResult,
  ModeStatBucket,
  PlayerProfileState,
  ScopedStats,
  StatsScope,
  TrackerEvent,
} from '../types/mlbb.js';

export function computeWinRate(wins: number, totalMatches: number): number {
  if (!Number.isFinite(totalMatches) || totalMatches <= 0) return 0;
  const clampedWins = Math.max(0, Math.min(wins, totalMatches));
  return Number(((clampedWins / totalMatches) * 100).toFixed(2));
}

export function classifyMatchResult(item: RawMatchItem): MatchResult {
  if (!item.valid || item.winCamp <= 0 || item.detail.camp <= 0) {
    return 'INVALID';
  }
  return item.detail.camp === item.winCamp ? 'WIN' : 'LOSS';
}

export function buildMatchDedupHash(roleId: number, zoneId: number, item: RawMatchItem): string {
  const signature = [
    roleId,
    zoneId,
    item.time,
    item.duration,
    item.pvpType,
    item.detail.heroId,
    item.detail.kills,
    item.detail.deaths,
    item.detail.assists,
  ].join('|');
  return crypto.createHash('sha256').update(signature).digest('hex').slice(0, 24);
}

export function computeStreaksFromChronological(
  matches: Array<{ result: MatchResult; isValid: boolean }>,
  existingBest = 0
): { currentWinStreak: number; bestWinStreak: number } {
  let current = 0;
  let best = Math.max(0, existingBest);

  for (const m of matches) {
    if (!m.isValid || m.result === 'INVALID') {
      // Remake / invalid / draw matches do not increment or break streak
      continue;
    }
    if (m.result === 'WIN') {
      current += 1;
      if (current > best) best = current;
    } else if (m.result === 'LOSS') {
      current = 0;
    }
  }

  return { currentWinStreak: current, bestWinStreak: best };
}

export interface ProcessSnapshotOutcome {
  account: AccountRow;
  newlyDetectedMatches: MatchRecord[];
  events: TrackerEvent[];
  rankChanged: boolean;
}

export class StatisticsEngine {
  constructor(
    private readonly db: TrackerDatabase,
    private readonly assets: RoneArenaAssetAdapter
  ) {}

  processSnapshot(
    snapshot: AdapterFetchResult,
    seasonLabel: string,
    isInitialSyncForAccount: boolean
  ): ProcessSnapshotOutcome {
    const { profile, stats } = snapshot;
    const prevAccount = this.db.getAccount(profile.roleId, profile.zoneId);

    const rankIcons = this.assets.getRankIcons();
    const rank = calculateRank(profile.rankLevel, rankIcons);
    // CRITICAL: Always derive totalMatches, totalWins, and totalLosses from the SAME packet
    // (Cmd_Battle_GetBattleData). Moonton's profile endpoint (10144) updates totalMatches & stars
    // faster than the battle-stats cache (19031), so mixing profile.totalMatches with stats.wins
    // would invent a fake LOSS whenever the player finishes a match!
    const totalMatches = stats.totalMatches > 0 ? stats.totalMatches : profile.totalMatches;
    const totalWins = Math.min(stats.wins, totalMatches);
    const totalLosses = Math.max(0, totalMatches - totalWins);
    const winRate = computeWinRate(totalWins, totalMatches);
    const nowIso = new Date().toISOString();

    // Build mode breakdown JSON
    const modeBreakdown: Record<string, ModeStatBucket> = {};
    for (const [key, val] of Object.entries(stats.byType)) {
      const losses = Math.max(0, val.matches - val.wins);
      modeBreakdown[key] = {
        matches: val.matches,
        wins: val.wins,
        losses,
        winRate: computeWinRate(val.wins, val.matches),
        mvp: val.mvp,
        avgKda: val.avg.kda,
      };
    }

    const account = this.db.upsertAccount({
      roleId: profile.roleId,
      zoneId: profile.zoneId,
      nickname: profile.name || stats.name || prevAccount?.nickname || `Player ${profile.roleId}`,
      level: profile.level,
      countryCode: profile.countryCode || prevAccount?.country_code || '',
      faceId: profile.faceId,
      facePath: profile.facePath,
      creditScore: profile.creditScore,
      rankLevel: rank.level,
      rankTier: rank.tier,
      rankDivision: rank.division,
      rankFullName: rank.fullName,
      rankStars: rank.stars,
      rankMaxStars: rank.maxStars,
      rankIconUrl: rank.iconUrl,
      highestRankPoints: profile.highestRankPoints,
      seasonMaxRankId: stats.seasonMaxRankId,
      seasonLabel,
      totalMatches,
      totalWins,
      totalLosses,
      winRate,
      mvpCount: stats.mvp,
      loseMvpCount: stats.loseMvp,
      avgKda: stats.avg.kda,
      avgDamage: stats.avg.damage,
      avgGold: stats.avg.money,
      byTypeJson: JSON.stringify(modeBreakdown),
      lastLoginAt: profile.lastLoginAt,
      lastSyncedAt: nowIso,
    });

    // Save historical sync snapshot
    this.db.insertSnapshot({
      accountId: account.id,
      rankLevel: rank.level,
      rankStars: rank.stars,
      totalMatches,
      totalWins,
      totalLosses,
      winRate,
      adapterUsed: snapshot.adapterName,
      latencyMs: snapshot.latencyMs,
    });

    // Sort incoming raw matches chronologically (oldest -> newest) so streak updates accurately
    const sortedIncoming = [...stats.matches].sort((a, b) => a.time - b.time);
    const newlyDetectedMatches: MatchRecord[] = [];
    const hadPreviousSync = prevAccount !== null && !isInitialSyncForAccount;

    for (const rawMatch of sortedIncoming) {
      const hero = this.assets.getHero(rawMatch.detail.heroId);
      const result = classifyMatchResult(rawMatch);
      const dedupHash = buildMatchDedupHash(profile.roleId, profile.zoneId, rawMatch);

      const record: MatchRecord = {
        battleId: rawMatch.battleId || `hash_${dedupHash}`,
        dedupHash,
        source: 'moonton_sdp',
        matchTime: rawMatch.time,
        durationSec: rawMatch.duration,
        pvpType: rawMatch.pvpType,
        modeName: modeNameFromPvpType(rawMatch.pvpType),
        result,
        isValid: result !== 'INVALID',
        heroId: rawMatch.detail.heroId,
        heroName: hero?.name ?? (rawMatch.detail.heroId > 0 ? `Hero #${rawMatch.detail.heroId}` : 'Unknown'),
        heroIconUrl: hero?.headUrl ?? hero?.smallmapUrl ?? null,
        kills: rawMatch.detail.kills,
        deaths: rawMatch.detail.deaths,
        assists: rawMatch.detail.assists,
        gold: rawMatch.detail.money,
        heroDamage: rawMatch.detail.heroDamage,
        towerDamage: rawMatch.detail.towerDamage,
        camp: rawMatch.detail.camp,
        winCamp: rawMatch.winCamp,
        // Only count as live session match if we already had a baseline sync (prevents counting
        // old pre-stream matches as live session games on first connect!)
        countedInSession: hadPreviousSync,
        countedInSeason: hadPreviousSync ? seasonLabel : null,
      };

      const inserted = this.db.insertMatchIfNew(account.id, record);
      if (inserted && hadPreviousSync) {
        newlyDetectedMatches.push(record);
      }
    }

    // Fallback Delta Detection: ONLY trigger when Cmd_Battle_GetBattleData itself increments
    // (stats.totalMatches > prevAccount.total_matches) so stale cache mismatches never invent fake losses.
    if (hadPreviousSync && prevAccount && newlyDetectedMatches.length === 0 && stats.totalMatches > 0) {
      const matchDelta = totalMatches - prevAccount.total_matches;
      const winDelta = totalWins - prevAccount.total_wins;
      const lossDelta = totalLosses - prevAccount.total_losses;

      if (matchDelta > 0 && matchDelta <= 5 && winDelta + lossDelta === matchDelta) {
        const nowSec = Math.floor(Date.now() / 1000);
        const resultsToRecord: MatchResult[] = [];
        for (let i = 0; i < Math.max(0, winDelta); i += 1) resultsToRecord.push('WIN');
        for (let i = 0; i < Math.max(0, lossDelta); i += 1) resultsToRecord.push('LOSS');

        for (let idx = 0; idx < resultsToRecord.length; idx += 1) {
          const res = resultsToRecord[idx];
          const battleId = `delta_${prevAccount.total_matches}_${totalMatches}_${idx}`;
          const dedupHash = crypto
            .createHash('sha256')
            .update(`delta|${profile.roleId}|${profile.zoneId}|${prevAccount.total_matches}|${totalMatches}|${idx}`)
            .digest('hex')
            .slice(0, 24);

          const deltaRecord: MatchRecord = {
            battleId,
            dedupHash,
            source: 'moonton_delta',
            matchTime: nowSec + idx,
            durationSec: 0,
            pvpType: 2,
            modeName: 'Career Delta',
            result: res,
            isValid: true,
            heroId: 0,
            heroName: 'Hidden History',
            heroIconUrl: null,
            kills: 0,
            deaths: 0,
            assists: 0,
            gold: 0,
            heroDamage: 0,
            towerDamage: 0,
            camp: 0,
            winCamp: 0,
            countedInSession: true,
            countedInSeason: seasonLabel,
          };

          if (this.db.insertMatchIfNew(account.id, deltaRecord)) {
            newlyDetectedMatches.push(deltaRecord);
          }
        }
      }
    }

    // Recompute all streaks & session/season counters deterministically from SQLite
    const updatedAccount = this.recalculateCounters(account.id, seasonLabel);

    // Detect dynamic overlay events
    const events: TrackerEvent[] = [];
    let rankChanged = false;

    if (hadPreviousSync && prevAccount) {
      const rankDiff = compareRanks(prevAccount.rank_level, updatedAccount.rank_level);
      if (rankDiff.changed) {
        rankChanged = true;
        if (rankDiff.direction === 'UP') {
          events.push({
            id: `evt_${Date.now()}_rankup`,
            type: 'RANK_UP',
            timestamp: nowIso,
            title: rankDiff.tierPromoted ? `RANK UP · ${rankDiff.nextRank.fullName.toUpperCase()}` : `STAR GAINED · ${rankDiff.nextRank.fullName}`,
            subtitle: `${rankDiff.prevRank.fullName} (${rankDiff.prevRank.stars}★) → ${rankDiff.nextRank.fullName} (${rankDiff.nextRank.stars}★)`,
            delta: {
              oldRank: rankDiff.prevRank.fullName,
              newRank: rankDiff.nextRank.fullName,
              starsDelta: rankDiff.starsDelta,
            },
          });
        } else {
          events.push({
            id: `evt_${Date.now()}_rankdown`,
            type: 'RANK_DOWN',
            timestamp: nowIso,
            title: `RANK UPDATE · ${rankDiff.nextRank.fullName}`,
            subtitle: `${rankDiff.starsDelta}★`,
            delta: {
              oldRank: rankDiff.prevRank.fullName,
              newRank: rankDiff.nextRank.fullName,
              starsDelta: rankDiff.starsDelta,
            },
          });
        }
      }

      if (newlyDetectedMatches.length > 0) {
        const latest = newlyDetectedMatches[newlyDetectedMatches.length - 1];
        const kdaStr = `${latest.kills}/${latest.deaths}/${latest.assists}`;
        if (latest.result === 'WIN') {
          events.push({
            id: `evt_${Date.now()}_win`,
            type: 'WIN',
            timestamp: nowIso,
            title: 'VICTORY DETECTED',
            subtitle: `${latest.heroName} · ${kdaStr} · ${latest.modeName}`,
            delta: {
              wins: newlyDetectedMatches.filter((m) => m.result === 'WIN').length,
              streak: updatedAccount.current_win_streak,
              heroName: latest.heroName,
              kda: kdaStr,
            },
          });
          if (updatedAccount.current_win_streak >= 2 && updatedAccount.current_win_streak > prevAccount.current_win_streak) {
            events.push({
              id: `evt_${Date.now()}_streak`,
              type: 'STREAK_UP',
              timestamp: nowIso,
              title: `${updatedAccount.current_win_streak}x WIN STREAK`,
              subtitle:
                updatedAccount.current_win_streak >= updatedAccount.best_win_streak
                  ? 'NEW PERSONAL BEST STREAK!'
                  : `Best streak: ${updatedAccount.best_win_streak}`,
              delta: {
                streak: updatedAccount.current_win_streak,
              },
            });
          }
        } else if (latest.result === 'LOSS') {
          events.push({
            id: `evt_${Date.now()}_loss`,
            type: 'LOSS',
            timestamp: nowIso,
            title: 'DEFEAT RECORDED',
            subtitle: `${latest.heroName} · ${kdaStr} · ${latest.modeName}`,
            delta: {
              losses: newlyDetectedMatches.filter((m) => m.result === 'LOSS').length,
              streak: 0,
              heroName: latest.heroName,
              kda: kdaStr,
            },
          });
        }
      } else if (
        prevAccount.total_matches !== updatedAccount.total_matches ||
        prevAccount.total_wins !== updatedAccount.total_wins
      ) {
        events.push({
          id: `evt_${Date.now()}_stats`,
          type: 'STATS_UPDATED',
          timestamp: nowIso,
          title: 'STATISTICS SYNCED',
          subtitle: `${updatedAccount.total_wins}W - ${updatedAccount.total_losses}L (${updatedAccount.win_rate}%)`,
        });
      }
    }

    return {
      account: updatedAccount,
      newlyDetectedMatches,
      events,
      rankChanged,
    };
  }

  ingestBridgeMatch(accountId: number, match: MatchRecord, seasonLabel: string): {
    inserted: boolean;
    account: AccountRow;
    event: TrackerEvent | null;
  } {
    const prev = this.db.getAccountById(accountId);
    if (!prev) {
      throw new Error('No active account found for local bridge event');
    }

    const hero = match.heroId > 0 ? this.assets.getHero(match.heroId) : null;
    const enriched: MatchRecord = {
      ...match,
      heroName: hero?.name ?? match.heroName,
      heroIconUrl: hero?.headUrl ?? hero?.smallmapUrl ?? match.heroIconUrl,
    };

    const inserted = this.db.insertMatchIfNew(accountId, enriched);
    if (!inserted) {
      return { inserted: false, account: prev, event: null };
    }

    const updated = this.recalculateCounters(accountId, seasonLabel);
    const nowIso = new Date().toISOString();
    const kdaStr = `${enriched.kills}/${enriched.deaths}/${enriched.assists}`;

    const event: TrackerEvent =
      enriched.result === 'WIN'
        ? {
            id: `evt_${Date.now()}_bridge_win`,
            type: 'WIN',
            timestamp: nowIso,
            title: 'VICTORY (LOCAL BRIDGE)',
            subtitle: `${enriched.heroName} · ${kdaStr}`,
            delta: { wins: 1, streak: updated.session_win_streak, heroName: enriched.heroName, kda: kdaStr },
          }
        : enriched.result === 'LOSS'
          ? {
              id: `evt_${Date.now()}_bridge_loss`,
              type: 'LOSS',
              timestamp: nowIso,
              title: 'DEFEAT (LOCAL BRIDGE)',
              subtitle: `${enriched.heroName} · ${kdaStr}`,
              delta: { losses: 1, streak: 0, heroName: enriched.heroName, kda: kdaStr },
            }
          : {
              id: `evt_${Date.now()}_bridge_inv`,
              type: 'STATS_UPDATED',
              timestamp: nowIso,
              title: 'INVALID / REMAKE MATCH',
              subtitle: 'Win streak preserved',
            };

    return { inserted: true, account: updated, event };
  }

  recalculateCounters(accountId: number, seasonLabel: string): AccountRow {
    const account = this.db.getAccountById(accountId)!;
    const allMatches = this.db.getAllMatchesChronological(accountId);

    const overallStreaks = computeStreaksFromChronological(allMatches, account.best_win_streak);

    const sessionMatches = allMatches.filter((m) => m.countedInSession);
    const sessionWins = sessionMatches.filter((m) => m.isValid && m.result === 'WIN').length;
    const sessionLosses = sessionMatches.filter((m) => m.isValid && m.result === 'LOSS').length;
    const sessionStreaks = computeStreaksFromChronological(sessionMatches, account.session_best_streak);

    const seasonMatches = allMatches.filter((m) => m.countedInSeason === seasonLabel);
    const seasonWins = seasonMatches.filter((m) => m.isValid && m.result === 'WIN').length;
    const seasonLosses = seasonMatches.filter((m) => m.isValid && m.result === 'LOSS').length;
    const seasonStreaks = computeStreaksFromChronological(seasonMatches, account.season_tracked_best_streak);

    this.db.updateAccountStreaksAndSession(accountId, {
      currentWinStreak: overallStreaks.currentWinStreak,
      bestWinStreak: overallStreaks.bestWinStreak,
      sessionWins,
      sessionLosses,
      sessionWinStreak: sessionStreaks.currentWinStreak,
      sessionBestStreak: sessionStreaks.bestWinStreak,
      seasonTrackedWins: seasonWins,
      seasonTrackedLosses: seasonLosses,
      seasonTrackedStreak: seasonStreaks.currentWinStreak,
      seasonTrackedBestStreak: seasonStreaks.bestWinStreak,
    });

    return this.db.getAccountById(accountId)!;
  }

  buildProfileState(account: AccountRow): PlayerProfileState {
    const rankIcons = this.assets.getRankIcons();
    const rank = calculateRank(account.rank_level, rankIcons);
    if (!rank.iconUrl && account.rank_icon_url) {
      rank.iconUrl = account.rank_icon_url;
    }
    const seasonMaxRank = account.season_max_rank_id > 0 ? calculateRank(account.season_max_rank_id, rankIcons) : null;

    // Resolve real MLBB player profile picture from Moonton's official avatar CDN (akmpicture.youngjoygame.com)
    let avatarUrl: string | null = null;
    if (account.face_path && account.face_path.trim().length > 0) {
      const trimmed = account.face_path.trim();
      if (/^https?:\/\//i.test(trimmed)) {
        avatarUrl = trimmed;
      } else {
        avatarUrl = `https://akmpicture.youngjoygame.com/${trimmed.replace(/^\/+/, '')}`;
      }
    }

    return {
      id: account.id,
      roleId: account.role_id,
      zoneId: account.zone_id,
      nickname: account.nickname,
      level: account.level,
      countryCode: account.country_code,
      faceId: account.face_id,
      facePath: account.face_path,
      avatarUrl,
      creditScore: account.credit_score,
      rank,
      highestRankPoints: account.highest_rank_points,
      seasonMaxRank,
      seasonLabel: account.season_label,
      seasonBaselineWins: account.season_baseline_wins ?? 0,
      seasonBaselineLosses: account.season_baseline_losses ?? 0,
      seasonAutoWins: account.season_tracked_wins ?? 0,
      seasonAutoLosses: account.season_tracked_losses ?? 0,
      mvpCount: account.mvp_count,
      loseMvpCount: account.lose_mvp_count,
      avgKda: account.avg_kda,
      avgDamage: account.avg_damage,
      avgGold: account.avg_gold,
      lastLoginAt: account.last_login_at,
      lastSyncedAt: account.last_synced_at,
      sessionStartedAt: account.session_started_at,
      sessionStartRankLevel: account.session_start_rank_level,
    };
  }

  buildScopedStatsMap(account: AccountRow | null): {
    scopes: Record<StatsScope, ScopedStats>;
    modeBreakdown: Record<string, ModeStatBucket>;
  } {
    const emptyScope = (scope: StatsScope, label: string, reason?: string): ScopedStats => ({
      scope,
      label,
      available: false,
      unavailableReason: reason ?? 'Connect an MLBB account to view statistics.',
      totalMatches: 0,
      wins: 0,
      losses: 0,
      winRate: 0,
      currentWinStreak: 0,
      bestWinStreak: 0,
    });

    if (!account) {
      return {
        modeBreakdown: {},
        scopes: {
          all_time: emptyScope('all_time', 'All-Time Career'),
          ranked: emptyScope('ranked', 'Ranked Career'),
          classic: emptyScope('classic', 'Classic Career'),
          brawl: emptyScope('brawl', 'Brawl Career'),
          session: emptyScope('session', 'Live Stream Session'),
          season_tracked: emptyScope('season_tracked', 'Current Season (Tracked)'),
        },
      };
    }

    let modeBreakdown: Record<string, ModeStatBucket> = {};
    try {
      modeBreakdown = JSON.parse(account.by_type_json) as Record<string, ModeStatBucket>;
    } catch {
      modeBreakdown = {};
    }

    const modeBucket = (key: string, scope: StatsScope, label: string): ScopedStats => {
      const b = modeBreakdown[key];
      if (!b) {
        return emptyScope(scope, label, `No ${label} statistics reported by Moonton server.`);
      }
      return {
        scope,
        label,
        available: true,
        totalMatches: b.matches,
        wins: b.wins,
        losses: b.losses,
        winRate: b.winRate,
        currentWinStreak: account.current_win_streak,
        bestWinStreak: account.best_win_streak,
      };
    };

    const sessionTotal = account.session_wins + account.session_losses;
    const seasonWinsTotal = (account.season_baseline_wins ?? 0) + account.season_tracked_wins;
    const seasonLossesTotal = (account.season_baseline_losses ?? 0) + account.season_tracked_losses;
    const seasonTotal = seasonWinsTotal + seasonLossesTotal;

    return {
      modeBreakdown,
      scopes: {
        all_time: {
          scope: 'all_time',
          label: 'All-Time Career',
          available: true,
          totalMatches: account.total_matches,
          wins: account.total_wins,
          losses: account.total_losses,
          winRate: account.win_rate,
          currentWinStreak: account.current_win_streak,
          bestWinStreak: account.best_win_streak,
        },
        ranked: modeBucket('2', 'ranked', 'Ranked Career'),
        classic: modeBucket('1', 'classic', 'Classic Career'),
        brawl: modeBucket('4', 'brawl', 'Brawl Career'),
        session: {
          scope: 'session',
          label: 'Live Stream Session',
          available: true,
          totalMatches: sessionTotal,
          wins: account.session_wins,
          losses: account.session_losses,
          winRate: computeWinRate(account.session_wins, sessionTotal),
          currentWinStreak: account.session_win_streak,
          bestWinStreak: account.session_best_streak,
        },
        season_tracked: {
          scope: 'season_tracked',
          label: `Season ${account.season_label}`,
          available: true,
          totalMatches: seasonTotal,
          wins: seasonWinsTotal,
          losses: seasonLossesTotal,
          winRate: computeWinRate(seasonWinsTotal, seasonTotal),
          currentWinStreak: account.season_tracked_streak,
          bestWinStreak: account.season_tracked_best_streak,
        },
      },
    };
  }
}
