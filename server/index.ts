import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { TrackerDatabase } from './db/database.js';
import { MoontonProtocolAdapter } from './adapters/moontonAdapter.js';
import { IsanNicknameAdapter } from './adapters/isanAdapter.js';
import { RoneArenaAssetAdapter } from './adapters/roneArenaAdapter.js';
import { LocalBridgeAdapter } from './adapters/localBridgeAdapter.js';
import { TrackerEventBus } from './engine/eventBus.js';
import { AutoSyncEngine } from './engine/syncEngine.js';
import { createApiRouter } from './routes/api.js';
import type { IMlbbDataSourceAdapter } from './adapters/types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface ServerOptions {
  port?: number;
  dbPath?: string;
  adapter?: IMlbbDataSourceAdapter;
  autoInit?: boolean;
}

export function createTrackerServer(options: ServerOptions = {}) {
  const dbPath = options.dbPath ?? path.resolve(process.cwd(), 'data', 'mlbb-tracker.db');
  const db = new TrackerDatabase(dbPath);
  const primaryAdapter = options.adapter ?? new MoontonProtocolAdapter();
  const isanAdapter = new IsanNicknameAdapter();
  const roneAdapter = new RoneArenaAssetAdapter(db);
  const localBridge = new LocalBridgeAdapter();
  const eventBus = new TrackerEventBus();
  const syncEngine = new AutoSyncEngine(db, primaryAdapter, isanAdapter, roneAdapter, localBridge, eventBus);

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '512kb' }));

  app.use('/api', createApiRouter(syncEngine, eventBus, db));

  // Serve built React frontend (Dashboard + Transparent OBS Overlays)
  const clientDistCandidates = [
    path.resolve(process.cwd(), 'dist', 'client'),
    path.resolve(__dirname, '..', 'client'),
  ];
  const clientDist = clientDistCandidates.find((p) => fs.existsSync(path.join(p, 'index.html')));

  if (clientDist) {
    app.use(express.static(clientDist, { dotfiles: 'allow' }));
    app.get(/^\/(?!api\/).*/, (_req, res) => {
      res.sendFile(path.join(clientDist, 'index.html'), { dotfiles: 'allow' });
    });
  } else {
    app.get('/', (_req, res) => {
      res.status(200).send(
        '<h1>MLBB Auto Stream Overlay Server Running</h1><p>Run <code>npm run build:client</code> or use Vite dev server on port 5173.</p>'
      );
    });
  }

  return {
    app,
    db,
    syncEngine,
    eventBus,
    roneAdapter,
    async start(port = options.port ?? Number(process.env.PORT || 3847)) {
      const host = process.env.HOST || '127.0.0.1';
      if (options.autoInit !== false) {
        await syncEngine.initialize();

        // Optional cloud/Docker bootstrap via env vars (keeps config across ephemeral restarts)
        const envRoleId = Number(process.env.MLBB_ROLE_ID || 0);
        const envZoneId = Number(process.env.MLBB_ZONE_ID || 0);
        const currentSettings = db.getSettings();
        if (
          Number.isSafeInteger(envRoleId) && envRoleId > 0 &&
          Number.isSafeInteger(envZoneId) && envZoneId > 0 &&
          (!currentSettings.roleId || !currentSettings.zoneId)
        ) {
          const envSeason = (process.env.MLBB_SEASON_LABEL || currentSettings.seasonLabel || 'S39').trim();
          void syncEngine
            .connect(envRoleId, envZoneId, envSeason)
            .then(() => {
              const bw = Number(process.env.MLBB_SEASON_BASELINE_WINS ?? NaN);
              const bl = Number(process.env.MLBB_SEASON_BASELINE_LOSSES ?? NaN);
              if (Number.isFinite(bw) && bw >= 0 && Number.isFinite(bl) && bl >= 0) {
                syncEngine.setSeasonBaseline(bw, bl, envSeason);
              }
            })
            .catch(() => undefined);
        }
      }
      return new Promise<{ server: ReturnType<typeof app.listen>; port: number }>((resolve) => {
        const server = app.listen(port, host, () => {
          const addr = server.address();
          const actualPort = typeof addr === 'object' && addr ? addr.port : port;
          resolve({ server, port: actualPort });
        });
      });
    },
    dispose() {
      syncEngine.dispose();
      eventBus.dispose();
      db.close();
    },
  };
}

// Run standalone when executed directly
const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]).toLowerCase() === path.resolve(__filename).toLowerCase();

if (isDirectRun) {
  const port = Number(process.env.PORT || 3847);
  const instance = createTrackerServer({ port });
  instance
    .start(port)
    .then(({ port: boundPort }) => {
      const displayHost = process.env.HOST && process.env.HOST !== '0.0.0.0' ? process.env.HOST : '127.0.0.1';
      console.log(`\n[MLBB Auto Stream Overlay] Server online at http://${displayHost}:${boundPort}`);
      console.log(`  Dashboard : http://${displayHost}:${boundPort}/`);
      console.log(`  OBS Source: http://${displayHost}:${boundPort}/overlay?layout=full&mode=black_clover`);
    })
    .catch((err) => {
      console.error('Failed to start server:', err);
      process.exit(1);
    });

  const shutdown = () => {
    instance.dispose();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
