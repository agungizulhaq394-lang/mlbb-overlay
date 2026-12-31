# System Architecture & SQLite Database Schema

## 1. Layered Adapter Architecture

Sistem dibangun dengan **Adapter Pattern** penuh menggunakan **Node.js 22+ / TypeScript**, **Express 5**, **native `node:sqlite` (WAL mode)**, **Server-Sent Events (SSE)**, dan **React 19 + Vite + Tailwind CSS v4**.

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         DATA SOURCE ADAPTER LAYER                       │
├──────────────────────┬────────────────────┬─────────────────────────────┤
│ MoontonProtocol      │ RoneArenaAsset     │ IsanNickname  │ LocalBridge │
│ Adapter (PRIMARY)    │ Adapter (ASSETS)   │ Adapter       │ Adapter     │
│ Pooled TCP/SDP+Zstd  │ 134 Heroes + 29    │ Fast ID/Zone  │ ADB/OCR     │
│ (~110ms per poll)    │ Ranks (6h cache)   │ Pre-Check     │ Webhook     │
└──────────┬───────────┴─────────┬──────────┴───────┬───────┴──────┬──────┘
           │                     │                  │              │
           ▼                     ▼                  ▼              ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                      AUTOMATIC SYNC ENGINE                              │
│  State Machine: CONNECTED | SYNCING | DISCONNECTED                      │
│  • Single pooled guest session  • Exponential backoff (5s -> 60s)       │
│  • Rate-limit cooldown (-45)    • Offline SQLite cache fallback         │
└──────────────────────────────────┬──────────────────────────────────────┘
                                   │
                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                   STATISTICS & MATCH DETECTION ENGINE                   │
│  • Exact Rank & Star Calculator (Warrior..Mythical Immortal)            │
│  • Dual Deduplication (battle_id + SHA-256 composite hash)              │
│  • Private-History Delta Match Detector                                 │
│  • Chronological Win Streak / Best Streak (INVALID/Remake safe)         │
│  • Scoped Stats: all_time | ranked | classic | brawl | session | season │
└───────────────┬─────────────────────────────────────┬───────────────────┘
                │                                     │
                ▼                                     ▼
┌──────────────────────────────┐      ┌───────────────────────────────────┐
│   LOCAL SQLITE (WAL MODE)    │      │   REAL-TIME SSE EVENT BUS         │
│   data/mlbb-tracker.db       │      │   GET /api/stream (Zero reload)   │
│   • accounts                 │      │   • state updates                 │
│   • matches (UNIQUE dedup)   │      │   • tracker_event (WIN/LOSS/RANK) │
│   • sync_snapshots           │      └────────────────┬──────────────────┘
│   • app_config               │                       │
│   • asset_cache              │          ┌────────────┴────────────┐
└──────────────────────────────┘          ▼                         ▼
                                ┌───────────────────┐     ┌──────────────────┐
                                │ STREAMER DASHBOARD│     │ OBS BROWSER      │
                                │ http://...:3847/  │     │ SOURCE OVERLAYS  │
                                │ • Live Preview    │     │ /overlay?...     │
                                │ • Drag Editor     │     │ • 5 Layouts      │
                                │ • Diagnostics     │     │ • 4 Visual Modes │
                                └───────────────────┘     └──────────────────┘
```

---

## 2. Database Schema (`server/db/schema.sql`)

Menggunakan SQLite dengan mode `PRAGMA journal_mode = WAL;` dan `PRAGMA foreign_keys = ON;`:

1. **`accounts`**: Menyimpan identitas pemain (`role_id`, `zone_id`, `UNIQUE(role_id, zone_id)`), rank & bintang eksak, total karier, JSON breakdown per-mode (`by_type_json`), `current_win_streak`, `best_win_streak`, counter sesi streaming (`session_wins`, `session_losses`, `session_win_streak`, `session_best_streak`), serta counter tracking season (`season_tracked_*`).
2. **`matches`**: Menyimpan seluruh riwayat pertandingan terdeduplikasi dengan dua constraint keras:
   - `UNIQUE(account_id, battle_id)` (mencegah duplikasi berdasar ID 64-bit Moonton).
   - `UNIQUE(account_id, dedup_hash)` (mencegah duplikasi metadata bila berasal dari delta atau Local Bridge).
3. **`sync_snapshots`**: Log historis setiap sinkronisasi (rank, stars, total match, WR, adapter, latency ms) untuk audit dan ekspor JSON.
4. **`app_config`**: Konfigurasi persisten (`sync_settings`, `overlay_config` termasuk posisi X/Y/Width/Scale setiap widget pada Custom Layout).
5. **`asset_cache`**: Cache 6 jam untuk katalog 134 hero & 29 rank badge dari Rone Arena API lengkap dengan `etag` dan `expires_at`.

---

## 3. Match Detection & Deduplication Flow

1. Setiap sinkronisasi mengurutkan `vecBattleRecords` secara kronologis (`match_time ASC`).
2. Setiap record diklasifikasikan:
   - `valid === false || winCamp <= 0` → `INVALID` (tidak menambah & tidak mereset winstreak).
   - `detail.camp === winCamp` → `WIN`.
   - `detail.camp !== winCamp` → `LOSS`.
3. `insertMatchIfNew()` mengecek `battle_id` dan `dedup_hash`. Jika sudah ada di SQLite, dilewati (0 double-counting).
4. Jika `hadPreviousSync === true` (bukan baseline koneksi pertama), pertandingan baru ditandai `counted_in_session = 1` dan `counted_in_season = seasonLabel`, lalu memicu event animasi (`WIN`, `LOSS`, `STREAK_UP`, `RANK_UP`) ke semua OBS Overlay melalui SSE.
5. Jika match history disembunyikan pemain (`matches.length === 0`), engine memeriksa selisih `totalMatches` dan `wins` dari snapshot sebelumnya dan membuat record `moonton_delta` yang tetap terdeduplikasi.
