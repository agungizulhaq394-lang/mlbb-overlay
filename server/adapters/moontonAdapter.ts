import type { AdapterFetchResult, IMlbbDataSourceAdapter } from './types.js';
import {
  GAME_PROTOCOL_VERSION,
  MlbbProtocolError,
  MoontonGameSession,
  openMoontonGuestSession,
} from './moontonSdpClient.js';

/**
 * Primary verified MLBB Data Source Adapter using a pooled persistent TCP session
 * to Moonton's native SDP game protocol.
 *
 * Key stability features:
 * - Reuses a single live guest session across sync ticks (~110ms per sync)
 *   to avoid triggering Moonton's `-45` guest-login rate limit.
 * - Serializes requests through an in-flight queue so TCP frames never interleave.
 * - Automatically detects dead sockets, reconnects once on socket drop, and
 *   enforces rate-limit cooldown when Moonton returns `-45`.
 */
export class MoontonProtocolAdapter implements IMlbbDataSourceAdapter {
  public readonly name = 'moonton_sdp';
  private session: MoontonGameSession | null = null;
  private sessionOpenedAt = 0;
  private readonly sessionMaxAgeMs = 15 * 60 * 1000; // refresh session every 15m cleanly
  private rateLimitUntil = 0;
  private queue: Promise<unknown> = Promise.resolve();

  public status: 'READY' | 'ACTIVE' | 'RATE_LIMITED' | 'ERROR' | 'IDLE' = 'IDLE';
  public lastLatencyMs: number | null = null;
  public lastError: string | null = null;
  public sessionZone: string | null = null;
  public readonly protocolVersion = GAME_PROTOCOL_VERSION;

  async fetchPlayerSnapshot(roleId: number, zoneId: number): Promise<AdapterFetchResult> {
    if (!Number.isSafeInteger(roleId) || roleId <= 0) {
      throw new MlbbProtocolError('User ID must be a positive integer', 'INVALID_INPUT');
    }
    if (!Number.isSafeInteger(zoneId) || zoneId <= 0) {
      throw new MlbbProtocolError('Zone ID must be a positive integer', 'INVALID_INPUT');
    }

    const task = this.queue.then(() => this.executeSerialized(roleId, zoneId));
    this.queue = task.catch(() => undefined);
    return task;
  }

  private async executeSerialized(roleId: number, zoneId: number): Promise<AdapterFetchResult> {
    const now = Date.now();
    if (now < this.rateLimitUntil) {
      this.status = 'RATE_LIMITED';
      const waitSec = Math.ceil((this.rateLimitUntil - now) / 1000);
      throw new MlbbProtocolError(
        `Rate-limit cooldown active (${waitSec}s remaining to protect Moonton connection)`,
        'RATE_LIMITED',
        -45
      );
    }

    const start = Date.now();
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const session = await this.ensureSession();
        const profile = await session.fetchProfile(roleId, zoneId, 5500);
        const stats = await session.fetchStats(roleId, zoneId, 5500);
        const latencyMs = Date.now() - start;

        this.lastLatencyMs = latencyMs;
        this.status = 'ACTIVE';
        this.lastError = null;
        this.sessionZone = `${session.auth.host}:${session.auth.port} (zone ${session.auth.zoneId})`;

        return {
          adapterName: this.name,
          latencyMs,
          profile,
          stats,
        };
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        const protoErr = err instanceof MlbbProtocolError ? err : null;

        if (protoErr?.code === 'RATE_LIMITED') {
          this.rateLimitUntil = Date.now() + 25_000;
          this.status = 'RATE_LIMITED';
          this.lastError = protoErr.message;
          this.disposeSession();
          throw protoErr;
        }

        if (protoErr?.code === 'ACCOUNT_NOT_FOUND') {
          this.lastError = protoErr.message;
          throw protoErr;
        }

        // If connection died or timed out mid-query, tear down session and retry once on socket error
        if (protoErr?.code === 'CONNECTION_CLOSED' && attempt === 0) {
          this.disposeSession();
          continue;
        }

        // On NETWORK_TIMEOUT during profile fetch (which happens when Role ID / Zone ID doesn't exist),
        // don't drop a healthy session unnecessarily — surface clean timeout/not-found error.
        this.status = 'ERROR';
        this.lastError = lastError.message;
        throw lastError;
      }
    }

    throw lastError ?? new MlbbProtocolError('Moonton query failed', 'NETWORK_TIMEOUT');
  }

  private async ensureSession(): Promise<MoontonGameSession> {
    const expired = this.session && Date.now() - this.sessionOpenedAt > this.sessionMaxAgeMs;
    if (this.session && this.session.isAlive && !expired) {
      return this.session;
    }

    this.disposeSession();
    const session = await openMoontonGuestSession({
      timeoutMs: 9000,
      retries: 2,
      retryDelayMs: 2000,
    });
    this.session = session;
    this.sessionOpenedAt = Date.now();
    this.sessionZone = `${session.auth.host}:${session.auth.port} (zone ${session.auth.zoneId})`;
    this.status = 'READY';
    return session;
  }

  private disposeSession(): void {
    if (this.session) {
      this.session.close();
      this.session = null;
      this.sessionOpenedAt = 0;
    }
  }

  dispose(): void {
    this.disposeSession();
    this.status = 'IDLE';
  }
}
