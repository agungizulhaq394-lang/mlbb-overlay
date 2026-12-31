# MLBB Data Source Research & Verification Report

**Project:** MLBB Auto Stream Overlay & Player Statistics Tracker  
**Audit Date:** December 29, 2026  
**Target Game Version Verified:** Mobile Legends: Bang Bang `2.2.38.1258.1`

---

## 1. Executive Summary Matrix

| Metode | Data yang Didapat | Otomatis | Kelayakan |
|---|---|---|---|
| **Official API (Moonton Public REST)** | **Tidak tersedia.** Moonton tidak merilis developer portal atau REST API publik untuk profil pemain/match history. Endpoint web *MLBB Academy* (`battlereport/*`) resmi ditutup Moonton sejak **30 Juni 2026** (`code: 10407` / `接口下线`). API esports komersial (PandaScore, Odds API) hanya mencakup pertandingan pro MPL/M-Series, bukan akun streamer publik. | Tidak | **Tidak Layak** untuk player stats individu. |
| **Community API (Rone Arena API & Isan Nickname API)** | **Rone Arena API** (`arena.rone.dev/api`): 134 hero + portrait resmi, 29 tier rank + badge icon resmi, esports MPL, patch notes. Endpoint `/api/user/*` membutuhkan verifikasi kode in-game (VC) & terdampak penutupan web `battlereport`. **Isan API** (`api.isan.eu.org/nickname/ml`): Nickname & negara dari User ID + Zone ID dalam ~100–430ms. | Ya (untuk asset & nickname) | **Sangat Layak sebagai Enrichment & Pre-Validation Layer**, tidak cukup berdiri sendiri untuk match history & rank live. |
| **Moonton Native SDP Game Protocol (`HiuraKiyowoo/mlbb-stalk` — Audited MIT)** | **Data terlengkap & real-time (~110ms per sync):** Nickname, Level, Country, Credit Score, Current Rank + **Bintang Eksak**, Highest Rank, Season Max Rank, Total Matches, Wins, Losses, Win Rate, MVP/Lose MVP, Avg KDA/Damage/Gold, Per-Mode Breakdown (`byType`: Classic/Ranked/Brawl), daftar Hero, serta **10 Match Terakhir lengkap (`battleId`, `time`, `duration`, `winCamp`, `camp`, `heroId`, `K/D/A`, `valid`)**. Hanya butuh `User ID + Zone ID` (guest session read-only, tanpa password/login akun streamer). | **Ya (100% Otomatis)** | **TERBAIK (Primary Adapter Terverifikasi Live)** — stabil saat menggunakan *pooled persistent TCP session* untuk mencegah rate-limit `-45`. |
| **Local Bridge (ADB / Android Companion)** | Screen capture read-only via `adb exec-out screencap -p` atau webhook event lokal (`POST /api/bridge/event`). Tidak mengakses memori game, tidak memodifikasi APK, tidak membaca kredensial. | Semi-otomatis / Otomatis (dengan skrip lokal) | **Layak sebagai Fallback / Secondary Adapter** jika Moonton mengubah versi protokol sebelum update. |
| **OCR Screen Recognition (Tesseract / PaddleOCR)** | Membaca teks `VICTORY` / `DEFEAT`, KDA, dan bintang dari hasil layar pasca-pertandingan. Rentan terhadap perbedaan resolusi, tema UI patch baru, animasi transisi, dan beban CPU tambahan saat streaming OBS. | Otomatis (membutuhkan screen capture aktif) | **Layak hanya sebagai pelengkap (Optional)**; jauh lebih lambat & rawan false-positive dibandingkan protokol SDP langsung. |

---

## 2. Verified Repositories & Live Endpoints Audit (10-Point Checklist)

### A. `HiuraKiyowoo/mlbb-stalk` (Primary Data Source — VERIFIED LIVE)
- **Repository:** `https://github.com/HiuraKiyowoo/mlbb-stalk` (MIT License; berdasarkan sniffing awal `@xstbot/sniff-mlbb-stalk` oleh Arsyilla, diperbarui 27 Desember 2026 untuk MLBB `2.2.38.1258.1`).
- **Referensi terkait:** `gist.github.com/ayashiiiyo/5baa5b5afa40b3fa9465fe0a80a935d2` (`mlbb.mjs`, versi `2.2.23.1235.1` — sudah tertinggal di beberapa field upgrade dibanding `HiuraKiyowoo/mlbb-stalk`).

| # | Kriteria Verifikasi | Hasil Pengujian Nyata (29 Des 2026) |
|---|---|---|
| 1 | Masih aktif? | **YA.** Teruji langsung ke `login.ml.youngjoygame.com:30021` → zone server `161.202.220.190:30101` dengan latensi query **100–113ms**. |
| 2 | Bisa ambil data dengan User ID + Zone ID? | **YA.** Teruji pada akun `1522298835 (16372)` → `Zitsraa` (Lv.99, Mythic 11★) dan `691438098 (8747)` → `StarX_Pianz` (Lv.82, Grandmaster II 1★). |
| 3 | Bisa dapat match history? | **YA.** `Cmd_Battle_GetBattleData` (19030 → 19031) mengembalikan `vecBattleRecords` (10 pertandingan terakhir dengan `battleId` unik 64-bit). |
| 4 | Bisa baca hasil pertandingan? | **YA.** `detail.camp === winCamp` (dan `valid === true`) menentukan `WIN` vs `LOSS` vs `INVALID`/remake secara eksak. |
| 5 | Bisa dapat rank & bintang? | **YA.** `rankLevel` terpetakan 100% eksak dengan tabel resmi Moonton (Warrior → Legend 0–5★ per divisi, Mythic `136+` → `stars = rankLevel - 136`). |
| 6 | Ada rate limit? | **YA.** Login guest berulang cepat memicu error `-45`. **Mitigasi kami:** 1 *pooled persistent session* yang dipakai ulang antar sync + interval minimum 15 detik + cooldown backoff otomatis 25–30 detik jika `-45` terjadi. |
| 7 | Perlu autentikasi akun pemain? | **TIDAK.** Hanya menggunakan guest handshake read-only; tidak pernah meminta password, email, atau token akun streamer. |
| 8 | Bisa digunakan otomatis? | **YA.** Berjalan sepenuhnya di background Node.js (>=22.15 dengan native `zlib.zstdCompressSync`). |
| 9 | Kompatibel dengan MLBB terbaru? | **YA.** Teruji pada protokol `2.2.38.1258.1` dan otomatis membaca `sClientVersion` terbaru dari `CheckUpgrade_SC` tag 2. |
| 10 | Legal & aman? | **Aman secara teknis:** Tidak memodifikasi APK/client, tidak menyentuh anti-cheat, tidak meminta kredensial pengguna, hanya membaca data profil publik yang identik dengan fitur "View Profile" di dalam game. *(Catatan: Karena merupakan protokol tidak resmi, tetap gunakan batas polling wajar & hanya untuk overlay personal).* |

### B. `ridwaanhall/rone-arena-api` (Asset & Metadata Enrichment — VERIFIED LIVE)
- **Repository:** `https://github.com/ridwaanhall/rone-arena-api` (BSD 3-Clause)
- **Live Base URLs:** `https://arena.rone.dev/api` (primary/mirror) & `https://arena.fastapicloud.dev/api`
- **Hasil Pengujian Nyata:**
  - `GET /api/heroes?size=200` → **200 OK**, mengembalikan **134 hero** lengkap dengan `hero_id`, `name`, `head` portrait URL, dan `smallmap` URL (disinkronkan dengan patch `2.2.38.1258.1`).
  - `GET /api/academy/ranks?size=40` → **200 OK**, mengembalikan **29 rentang rank resmi** (`rankid_start` s/d `rankid_end`) beserta URL icon emblem resmi Moonton.
  - **Kepatuhan Ketentuan API:** Aplikasi meng-cache data selama **6 jam di SQLite** dengan dukungan `ETag`, mengirim `User-Agent` teridentifikasi, memanggil endpoint secara sekuensial, serta menampilkan atribusi wajib: *"Data from Rone Arena API (https://arena.rone.dev). Game data © Moonton."*

### C. `api.isan.eu.org/nickname/ml` (Fast Account Pre-Validator — VERIFIED LIVE)
- **Hasil Pengujian Nyata:**
  - Valid ID (`1522298835 / 16372`): `HTTP 200` dalam **428ms** → `{"success":true,"name":"Zitsraa","country":"Indonesia"}`
  - Valid ID (`691438098 / 8747`): `HTTP 200` dalam **97ms** → `{"success":true,"name":"StarX_Pianz","country":"Indonesia"}`
  - Invalid ID / Invalid Zone: `HTTP 500` HTML dalam **272–525ms** → memungkinkan fitur *Test Connection* mengklasifikasikan `ACCOUNT_NOT_FOUND` secara cepat dan jelas bersama verifikasi Moonton SDP.

---

## 3. Transparansi Keterbatasan Data (Tidak Memalsukan Data)

Berdasarkan inspeksi paket biner SDP asli dari server Moonton (`Cmd_Role_GetPlayerBaseInfo` & `Cmd_Battle_GetBattleData`):
1. **Statistik Historis Season Berjalan (Sebelum Tracker Dihubungkan):** Karena Moonton menutup endpoint web *MLBB Academy* (`battlereport/*`) pada 30 Juni 2026 (`10407`) dan `Cmd_Battle_GetBattleData` hanya mengirim statistik **All-Time Career**, **Per-Mode Career (`byType`: Classic/Ranked/Brawl)**, **`seasonMaxRankId`**, serta **10 Match Terakhir**, maka total historis win/lose *season berjalan sebelum streamer menghubungkan aplikasi* **tidak tersedia dari protokol publik**.
   - **Solusi Jujur Aplikasi:** Aplikasi memisahkan secara jelas 6 cakupan (`all_time`, `ranked`, `classic`, `brawl`, `session`, dan `season_tracked`). Jika `season_tracked` belum memiliki pertandingan baru sejak tracker aktif, UI menampilkan status **Unavailable** beserta penjelasan teknisnya — **tidak pernah mengarang angka**.
2. **Pemain yang Menyembunyikan Match History:** Jika pemain menyetel privasi riwayat pertandingan di game menjadi tersembunyi, `vecBattleRecords` bisa kosong. Aplikasi tetap mendeteksi perubahan jumlah `totalMatches` dan `wins` melalui **Delta Detection Engine** (`source: 'moonton_delta'`) dengan kunci deduplikasi berbasis transisi `(prev_total_matches, new_total_matches)` sehingga Win/Lose/WR/Winstreak tetap terbarui otomatis.
3. **Avatar Kustom Pemain:** Banyak akun MLBB menyimpan avatar bawaan sebagai `faceId` numerik tanpa URL publik (`facePath: null`). Bila `facePath` bukan URL HTTP(S), overlay secara otomatis menggunakan portrait hero terakhir yang dimainkan atau emblem rank resmi agar tampilan tetap rapi dan tajam.
