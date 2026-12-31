import type { IMlbbDataSourceAdapter } from '../adapters/types.js';
import type { IsanNicknameAdapter } from '../adapters/isanAdapter.js';
import type { LocalBridgeAdapter, LocalBridgePayload } from '../adapters/localBridgeAdapter.js';
import { MlbbProtocolError } from '../adapters/moontonSdpClient.js';
import { MoontonProtocolAdapter } from '../adapters/moontonAdapter.js';
import { RONE_ATTRIBUTION, RoneArenaAssetAdapter } from '../adapters/roneArenaAdapter.js';
import type { TrackerDatabase } from '../db/database.js';
import type { TrackerEventBus } from './eventBus.js';
import { calculateRank } from './rankCalculator.js';
import { StatisticsEngine } from './statsEngine.js';
import type {
  ConnectionDiagnosticStep,
  ConnectionStatus,
  ConnectionTestResult,
  FullTrackerState,
  OverlayConfig,
  SyncSettings,
  TrackerEvent,
} from '../types/mlbb.js';

const MAX_BACKOFF_MS = 60_000;
const BASE_BACKOFF_MS = 5_000;

export class AutoSyncEngine {
  private connectionStatus: ConnectionStatus = 'DISCONNECTED';
  private offlineMode = false;
  private lastError: string | null = null;
  private lastErrorCode: string | null = null;
  private retryCount = 0;
  private nextSyncAt: string | null = null;
  private lastEvent: TrackerEvent | null = null;
  private activeRoleId: number | null = null;
  private activeZoneId: number | null = null;
  private hasSyncedCurrentTarget = false;
  private syncTimer: ReturnType<typeof setTimeout> | null = null;
  private isSyncing = false;
  private isManualDisconnect = true;

  public readonly statsEngine: StatisticsEngine;

  constructor(
    private readonly db: TrackerDatabase,
    private readonly primaryAdapter: IMlbbDataSourceAdapter,
    private readonly isanAdapter: IsanNicknameAdapter,
    private readonly roneAdapter: RoneArenaAssetAdapter,
    private readonly localBridge: LocalBridgeAdapter,
    private readonly eventBus: TrackerEventBus
  ) {
    this.statsEngine = new StatisticsEngine(db, roneAdapter);
  }

  async initialize(): Promise<void> {
    await this.roneAdapter.ensureLoaded().catch(() => undefined);
    const settings = this.db.getSettings();
    if (settings.autoConnect && settings.roleId && settings.zoneId) {
      this.activeRoleId = settings.roleId;
      this.activeZoneId = settings.zoneId;
      this.isManualDisconnect = false;
      // Load cached state immediately, then kick off background sync
      this.broadcastState();
      void this.syncNow();
    }
  }

  getState(): FullTrackerState {
    const settings = this.db.getSettings();
    const overlayConfig = this.db.getOverlayConfig();

    const roleId = this.activeRoleId ?? settings.roleId;
    const zoneId = this.activeZoneId ?? settings.zoneId;
    const account = roleId && zoneId ? this.db.getAccount(roleId, zoneId) : null;

    const profile = account ? this.statsEngine.buildProfileState(account) : null;
    const { scopes, modeBreakdown } = this.statsEngine.buildScopedStatsMap(account);
    const activeScope = settings.activeScope ?? overlayConfig.scope ?? 'all_time';
    const activeStats = scopes[activeScope] ?? scopes.all_time;
    const recentMatches = account ? this.db.getMatches(account.id, 30) : [];
    const lastMatch = recentMatches[0] ?? null;

    const moontonRef = this.primaryAdapter instanceof MoontonProtocolAdapter ? this.primaryAdapter : null;

    return {
      connectionStatus: this.connectionStatus,
      offlineMode: this.offlineMode,
      lastError: this.lastError,
      lastErrorCode: this.lastErrorCode,
      retryCount: this.retryCount,
      nextSyncAt: this.nextSyncAt,
      lastSyncedAt: account?.last_synced_at ?? null,
      settings,
      overlayConfig,
      profile,
      activeStats,
      scopes,
      modeBreakdown,
      recentMatches,
      lastMatch,
      lastEvent: this.lastEvent,
      adapterHealth: {
        moontonProtocol: {
          status: moontonRef?.status ?? 'READY',
          lastLatencyMs: moontonRef?.lastLatencyMs ?? null,
          sessionZone: moontonRef?.sessionZone ?? null,
          protocolVersion: moontonRef?.protocolVersion ?? 'custom',
          lastError: moontonRef?.lastError ?? this.lastError,
        },
        isanPrecheck: {
          status: this.isanAdapter.lastStatus,
          lastLatencyMs: this.isanAdapter.lastLatencyMs,
        },
        roneArenaAssets: {
          status: this.roneAdapter.status,
          heroCount: this.roneAdapter.getHeroCount(),
          rankCount: this.roneAdapter.getRankCount(),
          attribution: RONE_ATTRIBUTION,
        },
        localBridge: {
          enabled: true,
          eventsReceived: this.localBridge.eventsReceived,
          lastEventAt: this.localBridge.lastEventAt,
        },
      },
    };
  }

  async connect(roleId: number, zoneId: number, seasonLabel?: string): Promise<FullTrackerState> {
    if (!Number.isSafeInteger(roleId) || roleId <= 0) {
      throw new MlbbProtocolError('User ID must be a positive integer', 'INVALID_INPUT');
    }
    if (!Number.isSafeInteger(zoneId) || zoneId <= 0) {
      throw new MlbbProtocolError('Zone ID must be a positive integer', 'INVALID_INPUT');
    }

    this.clearTimer();
    const isDifferentTarget = this.activeRoleId !== roleId || this.activeZoneId !== zoneId;
    this.activeRoleId = roleId;
    this.activeZoneId = zoneId;
    if (isDifferentTarget) {
      this.hasSyncedCurrentTarget = false;
      this.lastEvent = null;
    }

    this.isManualDisconnect = false;
    this.retryCount = 0;
    this.lastError = null;
    this.lastErrorCode = null;
    this.offlineMode = false;

    this.db.saveSettings({
      roleId,
      zoneId,
      seasonLabel: seasonLabel ?? this.db.getSettings().seasonLabel,
      autoConnect: true,
    });

    await this.syncNow();
    return this.getState();
  }

  disconnect(): FullTrackerState {
    this.clearTimer();
    this.isManualDisconnect = true;
    this.connectionStatus = 'DISCONNECTED';
    this.nextSyncAt = null;
    this.retryCount = 0;
    this.db.saveSettings({ autoConnect: false });
    this.primaryAdapter.dispose();
    this.broadcastState();
    return this.getState();
  }

  async syncNow(): Promise<FullTrackerState> {
    const settings = this.db.getSettings();
    const roleId = this.activeRoleId ?? settings.roleId;
    const zoneId = this.activeZoneId ?? settings.zoneId;

    if (!roleId || !zoneId) {
      this.connectionStatus = 'DISCONNECTED';
      this.lastError = 'No User ID and Zone ID configured';
      this.lastErrorCode = 'INVALID_INPUT';
      this.broadcastState();
      return this.getState();
    }

    if (this.isSyncing) {
      return this.getState();
    }

    this.isSyncing = true;
    this.clearTimer();
    this.connectionStatus = 'SYNCING';
    this.broadcastState();

    try {
      await this.roneAdapter.ensureLoaded().catch(() => undefined);

      // Fast pre-validation ONLY on initial connect for an uncached account
      const cachedAccount = this.db.getAccount(roleId, zoneId);
      if (!this.hasSyncedCurrentTarget && !cachedAccount) {
        const pre = await this.isanAdapter.lookup(roleId, zoneId, 3500);
        if (pre.ok && !pre.found && pre.httpStatus !== 429) {
          // Verify with Moonton anyway only if pre-check errored; if Isan explicitly returned 500
          // for invalid ID/server, still verify once against Moonton with short timeout OR fail fast
          // Note: We still let Moonton confirm so a third-party outage never blocks a valid player.
        }
      }

      const snapshot = await this.primaryAdapter.fetchPlayerSnapshot(roleId, zoneId);
      const outcome = this.statsEngine.processSnapshot(
        snapshot,
        settings.seasonLabel,
        !this.hasSyncedCurrentTarget
      );

      this.hasSyncedCurrentTarget = true;
      this.connectionStatus = 'CONNECTED';
      this.offlineMode = false;
      this.retryCount = 0;
      this.lastError = null;
      this.lastErrorCode = null;

      if (outcome.events.length > 0) {
        this.lastEvent = outcome.events[outcome.events.length - 1];
        for (const evt of outcome.events) {
          this.eventBus.broadcastEvent(evt);
        }
      }

      this.broadcastState();
      this.scheduleNext(settings.syncIntervalSec * 1000);
      return this.getState();
    } catch (err) {
      const protoErr = err instanceof MlbbProtocolError ? err : null;
      const code = protoErr?.code ?? 'NETWORK_TIMEOUT';
      const msg = err instanceof Error ? err.message : String(err);

      this.retryCount += 1;
      this.lastError = msg;
      this.lastErrorCode = code;
      this.connectionStatus = 'DISCONNECTED';

      // Enable offline cache mode if we have cached SQLite data for this player
      const cached = this.db.getAccount(roleId, zoneId);
      this.offlineMode = cached !== null;

      this.broadcastState();

      // Do not infinite-retry hard invalid inputs; retry transient/network/rate-limit errors with backoff
      if (!this.isManualDisconnect && code !== 'INVALID_INPUT' && code !== 'ACCOUNT_NOT_FOUND') {
        const backoffMs =
          code === 'RATE_LIMITED'
            ? 30_000
            : Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * Math.pow(2, Math.min(this.retryCount - 1, 4)));
        this.scheduleNext(backoffMs);
      }

      return this.getState();
    } finally {
      this.isSyncing = false;
    }
  }

  /**
   * Diagnostic Connection Test with step-by-step latency & exact root cause reporting.
   */
  async testConnection(roleId: number, zoneId: number): Promise<ConnectionTestResult> {
    const steps: ConnectionDiagnosticStep[] = [];
    const tValidate = Date.now();

    if (!Number.isSafeInteger(roleId) || roleId <= 0 || !Number.isSafeInteger(zoneId) || zoneId <= 0) {
      steps.push({
        step: 'Input Validation',
        ok: false,
        latencyMs: Date.now() - tValidate,
        detail: 'User ID and Zone ID must both be positive integers.',
      });
      return {
        ok: false,
        roleId,
        zoneId,
        nickname: null,
        rankFullName: null,
        totalMatches: null,
        errorCode: 'INVALID_INPUT',
        errorMessage: 'User ID and Zone ID must be positive integers.',
        steps,
      };
    }

    steps.push({
      step: 'Input Validation',
      ok: true,
      latencyMs: Date.now() - tValidate,
      detail: `Valid syntax: User ID ${roleId}, Zone ID ${zoneId}`,
    });

    // Step 2: Fast Isan Nickname Pre-check
    const pre = await this.isanAdapter.lookup(roleId, zoneId, 4500);
    steps.push({
      step: 'Nickname Pre-Check (api.isan.eu.org)',
      ok: pre.found,
      latencyMs: pre.latencyMs,
      detail: pre.found
        ? `Verified nickname "${pre.nickname}" (${pre.country || 'Unknown region'})`
        : pre.error || 'Account not found in pre-check',
    });

    // Step 3: Rone Arena Asset Catalog
    const tAssets = Date.now();
    await this.roneAdapter.ensureLoaded().catch(() => undefined);
    steps.push({
      step: 'Hero & Rank Asset Catalog (Rone Arena API)',
      ok: this.roneAdapter.getHeroCount() > 0,
      latencyMs: Date.now() - tAssets,
      detail:
        this.roneAdapter.getHeroCount() > 0
          ? `Loaded ${this.roneAdapter.getHeroCount()} heroes and ${this.roneAdapter.getRankCount()} rank icons (${this.roneAdapter.status})`
          : 'Asset catalog degraded; falling back to local text labels',
    });

    // Step 4: Live Moonton Native SDP Protocol Fetch
    const tMoonton = Date.now();
    try {
      const snap = await this.primaryAdapter.fetchPlayerSnapshot(roleId, zoneId);
      const rank = calculateRank(snap.profile.rankLevel, this.roneAdapter.getRankIcons());
      steps.push({
        step: `Moonton Native SDP Protocol (${snap.adapterName})`,
        ok: true,
        latencyMs: snap.latencyMs,
        detail: `Fetched "${snap.profile.name}" · Lv.${snap.profile.level} · ${rank.fullName} (${rank.stars}★) · ${snap.stats.totalMatches} matches · ${snap.stats.matches.length} recent matches`,
      });

      return {
        ok: true,
        roleId,
        zoneId,
        nickname: snap.profile.name,
        rankFullName: rank.fullName,
        totalMatches: snap.stats.totalMatches,
        errorCode: null,
        errorMessage: null,
        steps,
      };
    } catch (err) {
      const protoErr = err instanceof MlbbProtocolError ? err : null;
      let errorCode = protoErr?.code ?? 'NETWORK_TIMEOUT';
      let errorMessage = err instanceof Error ? err.message : String(err);

      // If pre-check already said not found AND Moonton timed out, classify cleanly as ACCOUNT_NOT_FOUND
      if (errorCode === 'NETWORK_TIMEOUT' && pre.ok && !pre.found) {
        errorCode = 'ACCOUNT_NOT_FOUND';
        errorMessage = `Account ${roleId} (${zoneId}) was not found on Moonton servers. Double-check User ID and Zone ID.`;
      }

      steps.push({
        step: `Moonton Native SDP Protocol (${this.primaryAdapter.name})`,
        ok: false,
        latencyMs: Date.now() - tMoonton,
        detail: `${errorCode}: ${errorMessage}`,
      });

      return {
        ok: false,
        roleId,
        zoneId,
        nickname: pre.nickname,
        rankFullName: null,
        totalMatches: null,
        errorCode,
        errorMessage,
        steps,
      };
    }
  }

  updateSettings(partial: Partial<SyncSettings>): FullTrackerState {
    const updated = this.db.saveSettings(partial);
    if (partial.activeScope) {
      this.db.saveOverlayConfig({ scope: partial.activeScope });
    }
    if (!this.isManualDisconnect && this.connectionStatus === 'CONNECTED') {
      this.scheduleNext(updated.syncIntervalSec * 1000);
    }
    this.broadcastState();
    return this.getState();
  }

  updateOverlayConfig(partial: Partial<OverlayConfig>): FullTrackerState {
    const updated = this.db.saveOverlayConfig(partial);
    if (partial.scope) {
      this.db.saveSettings({ activeScope: partial.scope });
    }
    this.broadcastState();
    void updated;
    return this.getState();
  }

  setSeasonBaseline(wins: number, losses: number, seasonLabel?: string): FullTrackerState {
    const settings = this.db.getSettings();
    const roleId = this.activeRoleId ?? settings.roleId;
    const zoneId = this.activeZoneId ?? settings.zoneId;
    if (!roleId || !zoneId) {
      throw new MlbbProtocolError('Connect an MLBB account before setting Season Baseline', 'INVALID_INPUT');
    }
    const account = this.db.getAccount(roleId, zoneId);
    if (!account) {
      throw new MlbbProtocolError('Account not found in local database', 'ACCOUNT_NOT_FOUND');
    }
    const cleanLabel = seasonLabel?.trim() || settings.seasonLabel;
    this.db.setSeasonBaseline(account.id, wins, losses, cleanLabel);
    this.db.saveSettings({ seasonLabel: cleanLabel, activeScope: 'season_tracked' });
    this.db.saveOverlayConfig({ scope: 'season_tracked' });

    const total = Math.max(0, Math.round(wins)) + Math.max(0, Math.round(losses));
    const wr = total > 0 ? ((Math.max(0, Math.round(wins)) / total) * 100).toFixed(1) : '0.0';
    this.lastEvent = {
      id: `evt_${Date.now()}_baseline`,
      type: 'STATS_UPDATED',
      timestamp: new Date().toISOString(),
      title: `SEASON ${cleanLabel} BASELINE SET`,
      subtitle: `${Math.max(0, Math.round(wins))}W - ${Math.max(0, Math.round(losses))}L (${wr}% WR) · Auto-tracking active`,
    };
    this.eventBus.broadcastEvent(this.lastEvent);
    this.broadcastState();
    return this.getState();
  }

  resetSession(resetSeasonToo = false): FullTrackerState {
    const settings = this.db.getSettings();
    const roleId = this.activeRoleId ?? settings.roleId;
    const zoneId = this.activeZoneId ?? settings.zoneId;
    if (roleId && zoneId) {
      const account = this.db.getAccount(roleId, zoneId);
      if (account) {
        this.db.resetSessionStats(account.id, resetSeasonToo);
      }
    }
    this.lastEvent = {
      id: `evt_${Date.now()}_reset`,
      type: 'STATS_UPDATED',
      timestamp: new Date().toISOString(),
      title: resetSeasonToo ? 'SESSION & SEASON TRACKING RESET' : 'STREAM SESSION RESET',
      subtitle: 'Local counters cleared cleanly',
    };
    this.eventBus.broadcastEvent(this.lastEvent);
    this.broadcastState();
    return this.getState();
  }

  ingestLocalBridgeEvent(payload: LocalBridgePayload): { inserted: boolean; state: FullTrackerState } {
    const settings = this.db.getSettings();
    const account = this.db.getAccount(payload.roleId, payload.zoneId);
    if (!account) {
      throw new MlbbProtocolError('Connect this User ID & Zone ID first before sending Local Bridge events', 'ACCOUNT_NOT_FOUND');
    }
    const normalized = this.localBridge.normalizeEvent(payload, settings.seasonLabel);
    const { inserted, event } = this.statsEngine.ingestBridgeMatch(account.id, normalized, settings.seasonLabel);
    if (inserted && event) {
      this.lastEvent = event;
      this.eventBus.broadcastEvent(event);
      this.broadcastState();
    }
    return { inserted, state: this.getState() };
  }

  private scheduleNext(delayMs: number): void {
    this.clearTimer();
    if (this.isManualDisconnect) return;
    this.nextSyncAt = new Date(Date.now() + delayMs).toISOString();
    this.syncTimer = setTimeout(() => {
      void this.syncNow();
    }, delayMs);
    this.syncTimer.unref?.();
  }

  private clearTimer(): void {
    if (this.syncTimer) {
      clearTimeout(this.syncTimer);
      this.syncTimer = null;
    }
    this.nextSyncAt = null;
  }

  private broadcastState(): void {
    this.eventBus.broadcastState(this.getState());
  }

  dispose(): void {
    this.clearTimer();
    this.primaryAdapter.dispose();
  }
}
