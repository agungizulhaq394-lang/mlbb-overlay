import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TrackerDatabase } from '../server/db/database.js';
import { RoneArenaAssetAdapter } from '../server/adapters/roneArenaAdapter.js';
import {
  StatisticsEngine,
  classifyMatchResult,
  computeStreaksFromChronological,
  computeWinRate,
} from '../server/engine/statsEngine.js';
import { calculateRank, compareRanks } from '../server/engine/rankCalculator.js';
import type { AdapterFetchResult, RawMatchItem } from '../server/adapters/types.js';

function makeRawMatch(overrides: Partial<RawMatchItem> & { battleId: string; time: number; win: boolean }): RawMatchItem {
  return {
    battleId: overrides.battleId,
    duration: overrides.duration ?? 900,
    time: overrides.time,
    winCamp: overrides.winCamp ?? (overrides.win ? 1 : 2),
    pvpType: overrides.pvpType ?? 2,
    valid: overrides.valid ?? true,
    detail: {
      camp: overrides.detail?.camp ?? 1,
      position: 1,
      heroId: overrides.detail?.heroId ?? 78,
      kills: overrides.detail?.kills ?? 8,
      deaths: overrides.detail?.deaths ?? 2,
      assists: overrides.detail?.assists ?? 11,
      money: 12000,
      heroDamage: 65000,
      towerDamage: 3200,
    },
  };
}

function makeSnapshot(params: {
  roleId?: number;
  zoneId?: number;
  rankLevel?: number;
  totalMatches?: number;
  wins?: number;
  matches?: RawMatchItem[];
}): AdapterFetchResult {
  const roleId = params.roleId ?? 1522298835;
  const zoneId = params.zoneId ?? 16372;
  const totalMatches = params.totalMatches ?? 100;
  const wins = params.wins ?? 60;
  return {
    adapterName: 'test_fixture',
    latencyMs: 50,
    profile: {
      roleId,
      zoneId,
      name: 'TestPlayer',
      level: 85,
      rankLevel: params.rankLevel ?? 147,
      highestRankPoints: 180,
      faceId: 101,
      facePath: null,
      countryCode: 'id',
      creditScore: 110,
      lastLoginAt: new Date().toISOString(),
      totalMatches,
    },
    stats: {
      roleId,
      zoneId,
      name: 'TestPlayer',
      totalMatches,
      wins,
      losses: totalMatches - wins,
      winRate: computeWinRate(wins, totalMatches),
      mvp: 20,
      loseMvp: 5,
      seasonMaxRankId: params.rankLevel ?? 147,
      avg: { kda: 5.5, join: 60, money: 450, damage: 2500, taken: 400, tower: 1200 },
      matches: params.matches ?? [],
      byType: {
        '2': { matches: totalMatches, wins, mvp: 20, avg: { kda: 5.5, join: 60, money: 450, damage: 2500, taken: 400, tower: 1200 } },
      },
      heroes: [],
    },
  };
}

describe('Rank & Star Calculator', () => {
  it('computes exact tiers, divisions, and stars across all brackets', () => {
    const gm2 = calculateRank(65);
    assert.equal(gm2.fullName, 'Grandmaster II');
    assert.equal(gm2.stars, 1);
    assert.equal(gm2.maxStars, 5);

    const mythic = calculateRank(147);
    assert.equal(mythic.fullName, 'Mythic');
    assert.equal(mythic.stars, 11);
    assert.equal(mythic.isMythicPlus, true);

    const honor = calculateRank(161);
    assert.equal(honor.fullName, 'Mythical Honor');
    assert.equal(honor.stars, 25);

    const glory = calculateRank(186);
    assert.equal(glory.fullName, 'Mythical Glory');
    assert.equal(glory.stars, 50);

    const immortal = calculateRank(236);
    assert.equal(immortal.fullName, 'Mythical Immortal');
    assert.equal(immortal.stars, 100);
  });

  it('detects rank-up and star delta accurately', () => {
    const diff = compareRanks(160, 161);
    assert.equal(diff.changed, true);
    assert.equal(diff.direction, 'UP');
    assert.equal(diff.tierPromoted, true);
    assert.equal(diff.starsDelta, 1);
    assert.equal(diff.nextRank.fullName, 'Mythical Honor');
  });
});

describe('Statistics Engine: WR, Deduplication, Win/Loss/Invalid, Winstreak & Rank Change', () => {
  it('calculates exact WR formula WR = (Total Win / Total Match) * 100%', () => {
    assert.equal(computeWinRate(0, 0), 0);
    assert.equal(computeWinRate(6139, 8068), 76.09);
    assert.equal(computeWinRate(1, 3), 33.33);
    assert.equal(computeWinRate(10, 10), 100);
  });

  it('classifies WIN, LOSS, and INVALID/remake matches accurately', () => {
    assert.equal(classifyMatchResult(makeRawMatch({ battleId: '1', time: 100, win: true })), 'WIN');
    assert.equal(classifyMatchResult(makeRawMatch({ battleId: '2', time: 200, win: false })), 'LOSS');
    assert.equal(classifyMatchResult(makeRawMatch({ battleId: '3', time: 300, win: true, valid: false })), 'INVALID');
  });

  it('computes winstreak & best streak while preserving streak on INVALID matches', () => {
    const streaks = computeStreaksFromChronological([
      { result: 'WIN', isValid: true },
      { result: 'WIN', isValid: true },
      { result: 'INVALID', isValid: false }, // remake does not break streak
      { result: 'WIN', isValid: true },
      { result: 'LOSS', isValid: true }, // resets current to 0, keeps best=3
      { result: 'WIN', isValid: true },
      { result: 'WIN', isValid: true },
    ]);
    assert.equal(streaks.currentWinStreak, 2);
    assert.equal(streaks.bestWinStreak, 3);
  });

  it('prevents duplicate match counting and triggers WIN, STREAK_UP, LOSS, and RANK_UP events', () => {
    const db = new TrackerDatabase(':memory:');
    const assets = new RoneArenaAssetAdapter(db);
    const engine = new StatisticsEngine(db, assets);

    // Sync 1 (initial baseline with 1 historical win)
    const m1 = makeRawMatch({ battleId: 'b_100', time: 1700000100, win: true });
    const res1 = engine.processSnapshot(makeSnapshot({ rankLevel: 147, totalMatches: 100, wins: 60, matches: [m1] }), 'S39', true);
    assert.equal(res1.newlyDetectedMatches.length, 0);
    assert.equal(res1.account.current_win_streak, 1);

    // Sync 2: Duplicate of m1 only -> MUST NOT double count!
    const resDup = engine.processSnapshot(makeSnapshot({ rankLevel: 147, totalMatches: 100, wins: 60, matches: [m1] }), 'S39', false);
    assert.equal(resDup.newlyDetectedMatches.length, 0);
    assert.equal(resDup.account.session_wins, 0);
    assert.equal(db.getMatches(resDup.account.id).length, 1);

    // Sync 3: New WIN + Rank Up (147 -> 148)
    const m2 = makeRawMatch({ battleId: 'b_101', time: 1700001000, win: true });
    const resWin = engine.processSnapshot(makeSnapshot({ rankLevel: 148, totalMatches: 101, wins: 61, matches: [m1, m2] }), 'S39', false);
    assert.equal(resWin.newlyDetectedMatches.length, 1);
    assert.equal(resWin.rankChanged, true);
    assert.equal(resWin.account.current_win_streak, 2);
    assert.equal(resWin.account.best_win_streak, 2);
    assert.equal(resWin.account.session_wins, 1);
    assert.ok(resWin.events.some((e) => e.type === 'WIN'));
    assert.ok(resWin.events.some((e) => e.type === 'RANK_UP'));
    assert.ok(resWin.events.some((e) => e.type === 'STREAK_UP'));

    // Sync 4: New LOSS -> resets winstreak to 0, preserves best_win_streak = 2
    const m3 = makeRawMatch({ battleId: 'b_102', time: 1700002000, win: false });
    const resLoss = engine.processSnapshot(makeSnapshot({ rankLevel: 147, totalMatches: 102, wins: 61, matches: [m1, m2, m3] }), 'S39', false);
    assert.equal(resLoss.newlyDetectedMatches.length, 1);
    assert.equal(resLoss.account.current_win_streak, 0);
    assert.equal(resLoss.account.best_win_streak, 2);
    assert.equal(resLoss.account.session_losses, 1);
    assert.ok(resLoss.events.some((e) => e.type === 'LOSS'));

    // Sync 5: Private-history delta detection (matches=[] but totalMatches +1, wins +1)
    const resDelta = engine.processSnapshot(makeSnapshot({ rankLevel: 148, totalMatches: 103, wins: 62, matches: [] }), 'S39', false);
    assert.equal(resDelta.newlyDetectedMatches.length, 1);
    assert.equal(resDelta.newlyDetectedMatches[0].source, 'moonton_delta');
    assert.equal(resDelta.account.current_win_streak, 1);
    assert.equal(resDelta.account.session_wins, 2);

    // Sync 6: Moonton stale-cache mismatch guard
    // Profile packet (10144) already updated totalMatches to 104 & rankLevel to 149,
    // while BattleData packet (19031) is still cached at totalMatches=103, wins=62.
    // MUST NOT invent a fake LOSS!
    const staleSnap = makeSnapshot({ rankLevel: 149, totalMatches: 103, wins: 62, matches: [] });
    staleSnap.profile.totalMatches = 104;
    const resStale = engine.processSnapshot(staleSnap, 'S39', false);
    assert.equal(resStale.newlyDetectedMatches.length, 0);
    assert.equal(resStale.account.total_matches, 103);
    assert.equal(resStale.account.total_losses, 41);
    assert.equal(resStale.account.rank_level, 149); // Star update still applied!

    // Season Baseline + Auto-Tracked W/L & WR verification
    db.setSeasonBaseline(resStale.account.id, 40, 10, 'S39');
    const updatedAcc = db.getAccountById(resStale.account.id)!;
    const { scopes } = engine.buildScopedStatsMap(updatedAcc);
    assert.equal(scopes.season_tracked.available, true);
    assert.equal(scopes.season_tracked.wins, 42); // 40 baseline + 2 auto-detected wins
    assert.equal(scopes.season_tracked.losses, 11); // 10 baseline + 1 auto-detected loss
    assert.equal(scopes.season_tracked.winRate, 79.25); // 42 / 53 * 100

    db.close();
  });
});
