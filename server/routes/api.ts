import { Router } from 'express';
import { MlbbProtocolError } from '../adapters/moontonSdpClient.js';
import type { LocalBridgePayload } from '../adapters/localBridgeAdapter.js';
import type { TrackerDatabase } from '../db/database.js';
import type { TrackerEventBus } from '../engine/eventBus.js';
import type { AutoSyncEngine } from '../engine/syncEngine.js';
import type { OverlayConfig, SyncSettings } from '../types/mlbb.js';

export function createApiRouter(
  syncEngine: AutoSyncEngine,
  eventBus: TrackerEventBus,
  db: TrackerDatabase
): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    const state = syncEngine.getState();
    res.json({
      ok: true,
      status: state.connectionStatus,
      sseClients: eventBus.clientCount,
      uptimeSec: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  router.get('/state', (_req, res) => {
    res.json(syncEngine.getState());
  });

  // Persistent real-time Server-Sent Events stream for OBS Overlays & Dashboard
  router.get('/stream', (req, res) => {
    eventBus.subscribe(res, syncEngine.getState());
    req.on('close', () => {
      // handled in eventBus
    });
  });

  router.post('/connect', async (req, res) => {
    try {
      const roleId = Number(req.body?.roleId);
      const zoneId = Number(req.body?.zoneId);
      const seasonLabel = typeof req.body?.seasonLabel === 'string' ? req.body.seasonLabel.trim() : undefined;
      const state = await syncEngine.connect(roleId, zoneId, seasonLabel);
      res.json(state);
    } catch (err) {
      const status = err instanceof MlbbProtocolError && err.code === 'INVALID_INPUT' ? 400 : 500;
      res.status(status).json({
        ok: false,
        errorCode: err instanceof MlbbProtocolError ? err.code : 'UNKNOWN',
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  router.post('/disconnect', (_req, res) => {
    res.json(syncEngine.disconnect());
  });

  router.post('/sync', async (_req, res) => {
    const state = await syncEngine.syncNow();
    res.json(state);
  });

  router.post('/test-connection', async (req, res) => {
    const roleId = Number(req.body?.roleId);
    const zoneId = Number(req.body?.zoneId);
    const result = await syncEngine.testConnection(roleId, zoneId);
    res.status(result.ok ? 200 : 422).json(result);
  });

  router.patch('/settings', (req, res) => {
    const body = (req.body ?? {}) as Partial<SyncSettings>;
    const state = syncEngine.updateSettings(body);
    res.json(state);
  });

  router.patch('/overlay-config', (req, res) => {
    const body = (req.body ?? {}) as Partial<OverlayConfig>;
    const state = syncEngine.updateOverlayConfig(body);
    res.json(state);
  });

  router.post('/season-baseline', (req, res) => {
    try {
      const wins = Number(req.body?.wins ?? 0);
      const losses = Number(req.body?.losses ?? 0);
      const seasonLabel = typeof req.body?.seasonLabel === 'string' ? req.body.seasonLabel : undefined;
      if (!Number.isFinite(wins) || wins < 0 || !Number.isFinite(losses) || losses < 0) {
        res.status(400).json({ ok: false, error: 'wins and losses must be non-negative numbers' });
        return;
      }
      const state = syncEngine.setSeasonBaseline(wins, losses, seasonLabel);
      res.json(state);
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  router.post('/reset-session', (req, res) => {
    const resetSeasonToo = Boolean(req.body?.resetSeasonToo);
    const state = syncEngine.resetSession(resetSeasonToo);
    res.json(state);
  });

  // Export JSON or CSV of player profile, stats, and deduplicated match history
  router.get('/export', (req, res) => {
    const format = String(req.query.format ?? 'json').toLowerCase();
    const state = syncEngine.getState();

    if (format === 'csv') {
      const headers = [
        'battle_id',
        'source',
        'match_time_iso',
        'mode',
        'result',
        'hero',
        'kills',
        'deaths',
        'assists',
        'duration_sec',
        'gold',
        'hero_damage',
        'tower_damage',
      ];
      const rows = state.recentMatches.map((m) => [
        m.battleId,
        m.source,
        new Date(m.matchTime * 1000).toISOString(),
        m.modeName,
        m.result,
        `"${m.heroName.replace(/"/g, '""')}"`,
        m.kills,
        m.deaths,
        m.assists,
        m.durationSec,
        m.gold,
        m.heroDamage,
        m.towerDamage,
      ]);
      const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="mlbb-stats-export.csv"');
      res.send(csv);
      return;
    }

    const snapshots = state.profile ? db.getRecentSnapshots(state.profile.id, 50) : [];
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="mlbb-stats-export.json"');
    res.send(
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          profile: state.profile,
          scopes: state.scopes,
          modeBreakdown: state.modeBreakdown,
          recentMatches: state.recentMatches,
          snapshots,
        },
        null,
        2
      )
    );
  });

  // Optional Local Bridge webhook (ADB / OCR companion scripts)
  router.post('/bridge/event', (req, res) => {
    try {
      const settings = db.getSettings();
      const providedSecret = String(req.headers['x-bridge-secret'] ?? req.body?.secret ?? '');
      if (settings.localBridgeSecret && providedSecret !== settings.localBridgeSecret) {
        res.status(401).json({ ok: false, error: 'Invalid x-bridge-secret header' });
        return;
      }

      const payload = req.body as LocalBridgePayload;
      if (!payload || !payload.roleId || !payload.zoneId || !['WIN', 'LOSS', 'INVALID'].includes(payload.result)) {
        res.status(400).json({ ok: false, error: 'roleId, zoneId, and result (WIN|LOSS|INVALID) are required' });
        return;
      }

      const outcome = syncEngine.ingestLocalBridgeEvent(payload);
      res.json({ ok: true, inserted: outcome.inserted, state: outcome.state });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  return router;
}
