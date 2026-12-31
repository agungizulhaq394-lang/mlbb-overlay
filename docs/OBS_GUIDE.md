# OBS Studio Integration Guide (Always-On Transparent Overlay)

Panduan lengkap memasang **MLBB Auto Stream Overlay** ke **OBS Studio** sebagai Browser Source transparan yang berjalan terus-menerus (Always-On) pada 60 FPS tanpa reload halaman.

---

## 1. Menjalankan Server Lokal

Dari folder proyek (`C:\Users\Agung\.gemini\antigravity\scratch\mlbb-stream-overlay`):

```powershell
npm run build
npm start
```

Server akan berjalan di:
- **Streamer Dashboard:** `http://127.0.0.1:3847/`
- **OBS Overlay Base URL:** `http://127.0.0.1:3847/overlay`

Buka Dashboard di browser, masukkan **User ID** dan **Zone ID** MLBB Anda, lalu klik **Connect & Auto-Sync**.

---

## 2. Menambahkan ke OBS Studio

1. Di OBS Studio, pada panel **Sources**, klik tombol **`+`** → pilih **Browser**.
2. Beri nama misalnya `MLBB Stats Overlay` → klik **OK**.
3. Masukkan **URL** (atau salin langsung lewat tombol **Copy OBS URL** di tab Overlay Studio Dashboard):
   - Contoh Full Esports HUD:
     ```
     http://127.0.0.1:3847/overlay?layout=full&mode=esports&scope=all_time&hue=gold&scale=1
     ```
4. Atur **Width** dan **Height** sesuai tabel di bawah.
5. Centang **Use custom frame rate** → isi **`60`** (untuk animasi ambient loop & transisi angka 60 FPS yang mulus).
6. Kosongkan atau biarkan default **Custom CSS** (halaman `/overlay` sudah mengatur `html, body { background: transparent !important; }` secara bawaan):
   ```css
   body { background-color: rgba(0, 0, 0, 0); margin: 0px auto; overflow: hidden; }
   ```
7. **JANGAN** centang *"Shutdown source when not visible"* bila Anda ingin SSE tetap terhubung instan saat berpindah scene.
8. **JANGAN** centang *"Refresh browser when scene becomes active"* — overlay menggunakan **Server-Sent Events (SSE)** persisten yang memperbarui data otomatis tanpa reload!

---

## 3. Rekomendasi Ukuran OBS per Layout

| Layout | Query Param | Width (px) | Height (px) | Cocok Untuk |
|---|---|---|---|---|
| **Compact Overlay** | `layout=compact` | `580` | `150` | Pojok atas/bawah layar gameplay |
| **Full Statistics Overlay** | `layout=full` | `510` | `340` | Lobby, intermission, atau sisi layar |
| **Minimalist HUD** | `layout=minimal` | `370` | `170` | Tampilan ultra-ringkas saat ranked |
| **Match Result Overlay** | `layout=match` | `430` | `240` | Fokus hasil & KDA pertandingan terakhir |
| **Custom Overlay** | `layout=custom` | `800` | `420` | Posisi & ukuran bebas (atur di Dashboard) |

---

## 4. Parameter URL Multi-Source

Anda dapat memasang **lebih dari satu Browser Source sekaligus** di OBS dengan kombinasi berbeda:

- `layout`: `compact` | `full` | `minimal` | `match` | `custom`
- `mode`: `static` | `animated` | `esports` | `neon`
- `scope`: `all_time` | `ranked` | `classic` | `brawl` | `session` | `season_tracked`
- `hue`: `gold` | `cyan` | `crimson` | `emerald`
- `scale`: `0.6` sampai `1.5`

Contoh memasang **2 overlay bersamaan**:
- Scene In-Game (Pojok Kiri Atas): `http://127.0.0.1:3847/overlay?layout=minimal&mode=neon&scope=session`
- Scene Lobby (Kanan Bawah): `http://127.0.0.1:3847/overlay?layout=full&mode=esports&scope=ranked`

---

## 5. Optimasi Performa OBS

- Aktifkan **Settings → Advanced → Sources → Enable Browser Source Hardware Acceleration** di OBS Studio agar CSS animations dan Canvas2D partikel (16 partikel ringan) berjalan di GPU dengan beban CPU <1%.
- Jika streaming di perangkat spesifikasi rendah, gunakan `mode=static` untuk mematikan seluruh animasi loop sambil tetap mempertahankan pembaruan statistik otomatis real-time.
