import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createTrackerServer } from '../server/index.js';
import type { ConnectionTestResult, FullTrackerState } from '../server/types/mlbb.js';

/**
 * REAL LIVE INTEGRATION TESTS (ZERO MOCK DATA)
 * Validates actual live network calls against:
 * - Moonton Native SDP Game Protocol (login.ml.youngjoygame.com:30021 + zone server)
 * - Isan MLBB Nickname Pre-Check API (api.isan.eu.org)
 * - Rone Arena Hero & Rank Asset API (arena.rone.dev)
 */
describe('LIVE End-to-End Integration Tests (Real Moonton Servers)', () => {
  it('validates real MLBB accounts, rejects invalid User ID & Zone ID, serves OBS overlay and exports', async () => {
    const instance = createTrackerServer({
      dbPath: ':memory:',
      autoInit: false,
    });

    const { server, port } = await instance.start(0);
    const base = `http://127.0.0.1:${port}`;

    try {
      // 1. Valid User ID #1 (Real MLBB Account: 1522298835 / 16372)
      const connectRes = await fetch(`${base}/api/connect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roleId: 1522298835, zoneId: 16372, seasonLabel: 'S39' }),
      });
      assert.equal(connectRes.status, 200);
      const state = (await connectRes.json()) as FullTrackerState;

      assert.equal(state.connectionStatus, 'CONNECTED');
      assert.ok(state.profile, 'Profile must be populated from live Moonton server');
      assert.equal(state.profile.roleId, 1522298835);
      assert.equal(state.profile.zoneId, 16372);
      assert.ok(state.profile.nickname.length > 0, `Expected real nickname, got "${state.profile.nickname}"`);
      assert.ok(state.profile.rank.level > 0, 'Expected valid rank level');
      assert.ok(state.activeStats.totalMatches > 0, 'Expected real career total matches');
      assert.ok(state.recentMatches.length > 0, 'Expected real recent match history');
      assert.ok(state.adapterHealth.roneArenaAssets.heroCount >= 100, 'Expected live/cached Rone Arena hero catalog');

      // 2. Valid User ID #2 via Diagnostic Test Endpoint (691438098 / 8747)
      const testValidRes = await fetch(`${base}/api/test-connection`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roleId: 691438098, zoneId: 8747 }),
      });
      assert.equal(testValidRes.status, 200);
      const testValid = (await testValidRes.json()) as ConnectionTestResult;
      assert.equal(testValid.ok, true);
      assert.ok(testValid.nickname && testValid.nickname.length > 0);
      assert.ok(testValid.rankFullName && testValid.rankFullName !== 'Unranked');

      // 3. Invalid User ID syntax (negative / zero)
      const badSyntaxRes = await fetch(`${base}/api/connect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roleId: -10, zoneId: 1234 }),
      });
      assert.equal(badSyntaxRes.status, 400);

      // 4. Account Not Found (non-existent User ID)
      const notFoundRes = await fetch(`${base}/api/test-connection`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roleId: 9999999999, zoneId: 1234 }),
      });
      assert.equal(notFoundRes.status, 422);
      const notFound = (await notFoundRes.json()) as ConnectionTestResult;
      assert.equal(notFound.ok, false);
      assert.equal(notFound.errorCode, 'ACCOUNT_NOT_FOUND');

      // 5. Invalid Zone ID for real account
      const badZoneRes = await fetch(`${base}/api/test-connection`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roleId: 1522298835, zoneId: 99999 }),
      });
      assert.equal(badZoneRes.status, 422);
      const badZone = (await badZoneRes.json()) as ConnectionTestResult;
      assert.equal(badZone.ok, false);
      assert.equal(badZone.errorCode, 'ACCOUNT_NOT_FOUND');

      // 6. Export JSON & CSV endpoints with live data
      const csvRes = await fetch(`${base}/api/export?format=csv`);
      assert.equal(csvRes.status, 200);
      const csvText = await csvRes.text();
      assert.ok(csvText.startsWith('battle_id,source,match_time_iso'));

      // 7. OBS Overlay route serves built HTML cleanly
      const obsRes = await fetch(`${base}/overlay?layout=full&mode=esports`);
      assert.equal(obsRes.status, 200);
      const obsHtml = await obsRes.text();
      assert.ok(obsHtml.includes('<div id="root"></div>'));
    } finally {
      server.close();
      instance.dispose();
    }
  });
});
