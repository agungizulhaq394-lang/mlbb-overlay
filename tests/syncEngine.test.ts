import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createTrackerServer } from '../server/index.js';
import { MlbbProtocolError } from '../server/adapters/moontonSdpClient.js';
import type { AdapterFetchResult, IMlbbDataSourceAdapter } from '../server/adapters/types.js';

class ControlledAdapter implements IMlbbDataSourceAdapter {
  public readonly name = 'controlled_test_adapter';
  public mode: 'ok' | 'unavailable' | 'rate_limited' = 'ok';
  public matchSeq = 0;

  async fetchPlayerSnapshot(roleId: number, zoneId: number): Promise<AdapterFetchResult> {
    if (this.mode === 'unavailable') {
      throw new MlbbProtocolError('Upstream API unavailable (simulated)', 'NETWORK_TIMEOUT');
    }
    if (this.mode === 'rate_limited') {
      throw new MlbbProtocolError('Rate limited (-45)', 'RATE_LIMITED', -45);
    }

    const total = 500 + this.matchSeq;
    const wins = 310 + this.matchSeq;
    const matches = Array.from({ length: this.matchSeq + 1 }, (_, i) => ({
      battleId: `battle_${1000 + i}`,
      duration: 840,
      time: 1798000000 + i * 1200,
      winCamp: 1,
      pvpType: 2,
      valid: true,
      detail: {
        camp: 1,
        position: 1,
        heroId: 78,
        kills: 9,
        deaths: 1,
        assists: 10,
        money: 11500,
        heroDamage: 72000,
        towerDamage: 4100,
      },
    }));

    return {
      adapterName: this.name,
      latencyMs: 18,
      profile: {
        roleId,
        zoneId,
        name: 'ReliabilityPro',
        level: 90,
        rankLevel: 150 + this.matchSeq,
        highestRankPoints: 200,
        faceId: 102,
        facePath: null,
        countryCode: 'id',
        creditScore: 110,
        lastLoginAt: new Date().toISOString(),
        totalMatches: total,
      },
      stats: {
        roleId,
        zoneId,
        name: 'ReliabilityPro',
        totalMatches: total,
        wins,
        losses: total - wins,
        winRate: Number(((wins / total) * 100).toFixed(2)),
        mvp: 88,
        loseMvp: 12,
        seasonMaxRankId: 150 + this.matchSeq,
        avg: { kda: 6.2, join: 65, money: 470, damage: 2900, taken: 350, tower: 1400 },
        matches,
        byType: {},
        heroes: [],
      },
    };
  }

  dispose(): void {
    // noop
  }
}

describe('Sync Engine Reliability: Offline Mode, Rate Limit, Reconnection & OBS SSE Refresh', () => {
  it('handles API unavailable, rate limit, offline cache mode, reconnection, and live SSE overlay updates', async () => {
    const adapter = new ControlledAdapter();
    const instance = createTrackerServer({
      dbPath: ':memory:',
      adapter,
      autoInit: false,
    });

    const { server, port } = await instance.start(0);

    try {
      // 1. Subscribe as an OBS Browser Source SSE client
      const sseEvents: Array<{ event: string; data: unknown }> = [];
      const sseReq = http.get(`http://127.0.0.1:${port}/api/stream`);
      const sseReady = new Promise<void>((resolve) => {
        sseReq.on('response', (res) => {
          let buf = '';
          res.on('data', (chunk: Buffer) => {
            buf += chunk.toString('utf8');
            const blocks = buf.split('\n\n');
            buf = blocks.pop() ?? '';
            for (const block of blocks) {
              const evtLine = block.split('\n').find((l) => l.startsWith('event: '));
              const dataLine = block.split('\n').find((l) => l.startsWith('data: '));
              if (evtLine && dataLine) {
                sseEvents.push({
                  event: evtLine.slice(7).trim(),
                  data: JSON.parse(dataLine.slice(6)),
                });
                if (sseEvents.length === 1) resolve();
              }
            }
          });
        });
      });
      await sseReady;
      assert.equal(sseEvents[0].event, 'state');

      // 2. Connect cleanly -> CONNECTED
      const st1 = await instance.syncEngine.connect(1522298835, 16372, 'S39');
      assert.equal(st1.connectionStatus, 'CONNECTED');
      assert.equal(st1.offlineMode, false);
      assert.equal(st1.profile?.nickname, 'ReliabilityPro');

      // 3. Simulate API Unavailable -> DISCONNECTED + Offline Mode preserves cached stats!
      adapter.mode = 'unavailable';
      const stOffline = await instance.syncEngine.syncNow();
      assert.equal(stOffline.connectionStatus, 'DISCONNECTED');
      assert.equal(stOffline.offlineMode, true);
      assert.equal(stOffline.lastErrorCode, 'NETWORK_TIMEOUT');
      assert.equal(stOffline.profile?.nickname, 'ReliabilityPro'); // still serving SQLite cache!
      assert.ok(stOffline.nextSyncAt !== null); // retry scheduled

      // 4. Simulate Rate Limit (-45) -> RATE_LIMITED + safe cooldown retry
      adapter.mode = 'rate_limited';
      const stRate = await instance.syncEngine.syncNow();
      assert.equal(stRate.connectionStatus, 'DISCONNECTED');
      assert.equal(stRate.lastErrorCode, 'RATE_LIMITED');
      assert.equal(stRate.offlineMode, true);

      // 5. Reconnection + New Match Completed -> CONNECTED + SSE pushes tracker_event to OBS!
      adapter.mode = 'ok';
      adapter.matchSeq = 1;
      const stRecovered = await instance.syncEngine.syncNow();
      assert.equal(stRecovered.connectionStatus, 'CONNECTED');
      assert.equal(stRecovered.offlineMode, false);
      assert.equal(stRecovered.retryCount, 0);
      assert.equal(stRecovered.profile?.rank.stars, 15); // 151 - 136

      await new Promise((r) => setTimeout(r, 120));
      const winPush = sseEvents.find((e) => e.event === 'tracker_event' && (e.data as { type?: string }).type === 'WIN');
      assert.ok(winPush, 'OBS SSE client must receive live WIN tracker_event without reloading');

      sseReq.destroy();
    } finally {
      server.close();
      instance.dispose();
    }
  });
});
