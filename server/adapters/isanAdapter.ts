export interface IsanLookupResult {
  ok: boolean;
  found: boolean;
  nickname: string | null;
  country: string | null;
  latencyMs: number;
  httpStatus: number | null;
  error: string | null;
}

/**
 * Fast account pre-validator using the live community Isan MLBB Nickname API
 * (https://api.isan.eu.org/nickname/ml). Used to validate User ID + Zone ID in
 * ~100-450ms before querying Moonton's TCP zone server.
 */
export class IsanNicknameAdapter {
  private readonly baseUrl = 'https://api.isan.eu.org/nickname/ml';
  public lastLatencyMs: number | null = null;
  public lastStatus: 'READY' | 'ERROR' | 'IDLE' = 'IDLE';

  async lookup(roleId: number, zoneId: number, timeoutMs = 4500): Promise<IsanLookupResult> {
    const start = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const url = `${this.baseUrl}?id=${encodeURIComponent(String(roleId))}&server=${encodeURIComponent(String(zoneId))}`;
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'MLBBAutoStreamOverlay/1.0 (+local-obs)',
          Accept: 'application/json',
        },
      });

      const latencyMs = Date.now() - start;
      this.lastLatencyMs = latencyMs;

      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        // Isan's Cloudflare worker returns HTTP 500 HTML when account/server is not found
        this.lastStatus = res.status >= 500 ? 'READY' : 'ERROR';
        return {
          ok: true,
          found: false,
          nickname: null,
          country: null,
          latencyMs,
          httpStatus: res.status,
          error: res.status === 429 ? 'Pre-check rate limited (HTTP 429)' : `Account not verified by pre-check (HTTP ${res.status})`,
        };
      }

      const body = (await res.json()) as {
        success?: boolean;
        name?: string;
        country?: string;
      };

      this.lastStatus = 'READY';
      if (body && body.success && body.name) {
        return {
          ok: true,
          found: true,
          nickname: String(body.name),
          country: body.country ? String(body.country) : null,
          latencyMs,
          httpStatus: res.status,
          error: null,
        };
      }

      return {
        ok: true,
        found: false,
        nickname: null,
        country: null,
        latencyMs,
        httpStatus: res.status,
        error: 'Account not found',
      };
    } catch (err) {
      const latencyMs = Date.now() - start;
      this.lastLatencyMs = latencyMs;
      this.lastStatus = 'ERROR';
      return {
        ok: false,
        found: false,
        nickname: null,
        country: null,
        latencyMs,
        httpStatus: null,
        error: err instanceof Error ? err.message : 'Network error',
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
