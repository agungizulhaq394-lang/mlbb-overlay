---
title: MLBB Auto Stream Overlay
emoji: ⚔️
colorFrom: red
colorTo: gray
sdk: docker
app_port: 7860
pinned: false
---

# MLBB Auto Stream Overlay & Player Statistics Tracker

Aplikasi **Automatic Stream Overlay & Player Statistics Tracker** untuk **Mobile Legends: Bang Bang (MLBB)** yang terintegrasi penuh dengan **OBS Studio Browser Source**.

Streamer cukup memasukkan **MLBB User ID** dan **Zone ID** satu kali — sistem secara otomatis mengambil nickname, rank & bintang eksak, win/lose, win rate, winstreak, dan riwayat pertandingan terbaru langsung dari server Moonton, menyimpannya secara terdeduplikasi di SQLite, serta memperbarui overlay OBS transparan secara real-time tanpa input manual.

---

## Fitur Utama

- **Verified Live Data Integration (Adapter Architecture)**
  - **Primary:** Moonton Native SDP Game Protocol (`login.ml.youngjoygame.com:30021` + zone server, patch `2.2.38.1258.1`) dengan *pooled persistent session* (~110ms per sync), read-only guest handshake, tanpa password/token akun streamer.
  - **Asset Enrichment:** Rone Arena API (`arena.rone.dev/api`) untuk katalog 134 portrait hero & 29 icon rank resmi (di-cache 6 jam di SQLite).
  - **Fast Pre-Check:** `api.isan.eu.org/nickname/ml` untuk validasi cepat User ID + Zone ID.
  - **Optional Fallback:** Local ADB/OCR Bridge webhook (`POST /api/bridge/event` + `scripts/adb-bridge.mjs`).
- **Statistics & Match Detection Engine**
  - Formula WR eksak: `WR = (Total Win / Total Match) × 100%`.
  - Perhitungan Rank & Bintang eksak untuk semua tier (Warrior III s/d Mythical Immortal 100+★).
  - Deteksi `WIN`, `LOSS`, dan `INVALID` (remake tidak merusak winstreak).
  - Deduplikasi ganda (`battle_id` unik 64-bit + composite SHA-256 hash) + Delta Match Detector untuk akun dengan match history tersembunyi.
  - Pemisahan scope jujur: `All-Time Career`, `Ranked Career`, `Classic Career`, `Brawl Career`, `Live Stream Session`, dan `Current Season (Tracked)`.
- **Always-On Looping OBS Stream Overlay**
  - Background **100% transparan**, tidak pernah reload halaman, diperbarui instan lewat **Server-Sent Events (SSE)**.
  - **5 Layout Variants:** `Compact`, `Full Statistics`, `Minimalist HUD`, `Match Result`, dan `Custom Layout` (drag & resize editor).
  - **4 Visual Modes:** `Static Minimal`, `Animated Loop`, `Esports Broadcast`, `Premium Neon HUD`.
  - **Dynamic Event Animations:** animasi khusus saat `WIN`, `LOSS`, `RANK_UP`, dan `STREAK_UP`, lalu kembali mulus ke ambient looping animation.
- **Streamer Control Dashboard**
  - Connect / Disconnect / Sync Now / **Test Connection** dengan diagnostik latensi langkah demi langkah.
  - Live transparent preview, drag-and-drop Custom Layout Editor, Copy OBS URL 1-klik, Reset Session, Export JSON & CSV.

---

## Persyaratan & Cara Menjalankan

- **Node.js >= 22.15** (wajib untuk `zlib.zstdCompressSync` & `node:sqlite` bawaan; teruji di Node.js `v26.14.0`).

```powershell
# 1. Install dependencies
npm install

# 2. Build production frontend + backend
npm run build

# 3. Jalankan server lokal (Dashboard + OBS Overlay)
npm start
```

Buka:
- **Dashboard:** `http://127.0.0.1:3847/`
- **OBS Overlay:** `http://127.0.0.1:3847/overlay?layout=full&mode=esports`

---

## Menjalankan Pengujian

```powershell
# Unit & Reliability Tests (WR, Streak, Dedup, Rank Change, Offline Mode, Rate Limit, SSE)
npm run test:unit

# Live Integration Tests (Real Moonton Servers, Isan API, Rone Arena API)
npm run test:live

# Semua Pengujian
npm test
```

---

## Dokumentasi Lengkap

- [Research & Verification Report](docs/RESEARCH_REPORT.md)
- [System Architecture & SQLite Schema](docs/ARCHITECTURE.md)
- [OBS Studio Integration Guide](docs/OBS_GUIDE.md)
- [Optional Sideload & ADB Bridge Guide](docs/SIDELOAD_ADB_GUIDE.md)

---

## Atribusi & Lisensi

- **Data from [Rone Arena API](https://arena.rone.dev). Game data © Moonton.**
- Protokol SDP read-only mengadaptasi karya open-source berlisensi MIT oleh **Arsyilla** (`@xstbot/sniff-mlbb-stalk`) dan **HiuraKiyowoo** (`HiuraKiyowoo/mlbb-stalk`).
