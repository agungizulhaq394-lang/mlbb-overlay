# Reliability & Live Integration Testing Report

**Execution Date:** December 29, 2026  
**Runtime:** Node.js `v26.14.0` (built-in `node:sqlite`, `node:zlib` Zstandard, `node:test`)  
**Command:** `npm test` (`tsx --test tests/statsEngine.test.ts tests/syncEngine.test.ts tests/liveIntegration.test.ts`)  
**Overall Result:** **8 / 8 Tests PASSED (0 Failed, 4 Suites, 15.39s total)**

---

## 1. Live End-to-End Verification Matrix (Real Moonton Servers — Zero Mocks)

| Scenario | Test Target / Input | Expected Behavior | Actual Verified Result | Status |
|---|---|---|---|---|
| **Valid User ID #1 (Live)** | `1522298835 (16372)` via `POST /api/connect` | Fetch nickname, rank + exact stars, career W/L/WR, 10 recent matches, hero portraits | **HTTP 200** · `Zitsraa`, Lv.99, `Mythic` (`11★`), `8,068` matches (`6,139W / 1,929L`, `76.09% WR`), 10 recent matches, 134 heroes loaded (~111ms query) | **PASS** |
| **Valid User ID #2 (Live)** | `691438098 (8747)` via `POST /api/test-connection` | Step-by-step diagnostic pass across Isan, Rone Arena, and Moonton SDP | **HTTP 200** · `StarX_Pianz`, Lv.82, `Grandmaster II` (`1★/5`), `3,660` matches (`51.69% WR`) | **PASS** |
| **Invalid User ID Syntax** | `roleId: -10, zoneId: 1234` via `POST /api/connect` | Reject immediately with `INVALID_INPUT` | **HTTP 400** · `INVALID_INPUT` | **PASS** |
| **Account Not Found (Live)** | `9999999999 (1234)` via `POST /api/test-connection` | Classify cleanly without crashing | **HTTP 422** · `errorCode: "ACCOUNT_NOT_FOUND"` | **PASS** |
| **Invalid Zone ID (Live)** | `1522298835 (99999)` via `POST /api/test-connection` | Detect mismatched zone cleanly | **HTTP 422** · `errorCode: "ACCOUNT_NOT_FOUND"` | **PASS** |
| **Export CSV / JSON** | `GET /api/export?format=csv` | Valid downloadable CSV header + rows | **HTTP 200** · `battle_id,source,match_time_iso,...` | **PASS** |
| **OBS Overlay Route** | `GET /overlay?layout=full&mode=esports` | Serve built SPA bundle cleanly (including dot-directory path handling) | **HTTP 200** · Valid HTML bundle | **PASS** |

---

## 2. Statistics, Sync Engine & OBS Reliability Matrix

| Scenario | Test File | Verified Behavior | Status |
|---|---|---|---|
| **Exact WR Calculation** | `tests/statsEngine.test.ts` | `WR = (Total Win / Total Match) × 100%` (handles 0 matches → `0`, `6139/8068` → `76.09`, `1/3` → `33.33`) | **PASS** |
| **Exact Rank & Stars** | `tests/statsEngine.test.ts` | `65` → `Grandmaster II (1★/5)`, `147` → `Mythic (11★)`, `161` → `Mythical Honor (25★)`, `186` → `Mythical Glory (50★)`, `236` → `Mythical Immortal (100★)` | **PASS** |
| **Win Detection** | `tests/statsEngine.test.ts` | `camp === winCamp && valid` increments wins, session wins, streak, emits `WIN` event | **PASS** |
| **Lose Detection** | `tests/statsEngine.test.ts` | `camp !== winCamp && valid` increments losses, resets streak to `0`, emits `LOSS` event | **PASS** |
| **Invalid / Remake Match** | `tests/statsEngine.test.ts` | `valid === false` classified `INVALID`, neither increments nor resets winstreak | **PASS** |
| **Duplicate Match Prevention** | `tests/statsEngine.test.ts` | Re-syncing identical `battleId` or `dedupHash` inserts `0` rows; total count unchanged | **PASS** |
| **Private-History Delta Match** | `tests/statsEngine.test.ts` | Detects `totalMatches +1, wins +1` even when `matches = []`, logs deduplicated `moonton_delta` | **PASS** |
| **Rank Change Event** | `tests/statsEngine.test.ts` | `147 → 148` and `160 → 161` emit `RANK_UP` with exact `starsDelta` & `tierPromoted` flag | **PASS** |
| **API Unavailable** | `tests/syncEngine.test.ts` | Transitions to `DISCONNECTED` (`NETWORK_TIMEOUT`) and schedules exponential backoff retry | **PASS** |
| **Rate Limited (`-45`)** | `tests/syncEngine.test.ts` | Transitions to `DISCONNECTED` (`RATE_LIMITED`) with safe cooldown backoff | **PASS** |
| **Offline Mode** | `tests/syncEngine.test.ts` | Preserves & serves last SQLite cached profile/stats/history with `offlineMode: true` | **PASS** |
| **Reconnection Recovery** | `tests/syncEngine.test.ts` | Recovers `DISCONNECTED → SYNCING → CONNECTED`, resets `retryCount` to `0` | **PASS** |
| **OBS Overlay SSE Refresh** | `tests/syncEngine.test.ts` | Live `GET /api/stream` client receives `state` and `tracker_event (WIN)` immediately with zero reload | **PASS** |

---

## 3. Production Bug Caught & Fixed During Testing

During the initial live integration test run, `GET /overlay` returned `HTTP 404` because the project directory resides under a dot-prefixed parent path (`...\.gemini\antigravity\scratch\...`) and Express's `send` middleware blocks dot-prefixed segments by default. Fixed cleanly in `server/index.ts` by passing `{ dotfiles: 'allow' }` to both `express.static()` and `res.sendFile()`, verified by full `8/8 PASS` re-run.
