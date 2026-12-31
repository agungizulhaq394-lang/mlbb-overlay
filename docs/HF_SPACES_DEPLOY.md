# Deploy Gratis 24/7 di Hugging Face Spaces (Docker)

Panduan menjalankan **MLBB Auto Stream Overlay** secara online **tanpa kartu kredit**, dengan **URL HTTPS permanen** (`https://username-nama-space.hf.space`) yang langsung lolos validator **TikTok LIVE Studio** dan **OBS Studio**.

---

## 1. Buat Space Baru di Hugging Face
1. Daftar / login di [https://huggingface.co](https://huggingface.co) (gratis, tanpa kartu kredit).
2. Klik **New Space** (`https://huggingface.co/new-space`).
3. Isi:
   - **Space name:** misalnya `mlbb-overlay`
   - **License:** `mit`
   - **Select the Space SDK:** pilih **Docker** → **Blank**
   - **Space hardware:** **CPU basic · 2 vCPU · 16 GB RAM · Free**
   - **Visibility:** `Public` (disarankan agar URL overlay langsung bisa dibuka TikTok LIVE Studio tanpa login!)
4. Klik **Create Space**.

---

## 2. Tambahkan YAML Frontmatter di `README.md` Space
Di halaman Space Hugging Face Anda, buka file `README.md` → **Edit**, pastikan bagian paling atas berisi persis seperti ini:

```yaml
---
title: MLBB Auto Stream Overlay
emoji: ⚔️
colorFrom: red
colorTo: gray
sdk: docker
app_port: 7860
pinned: false
---
```

---

## 3. Upload / Push Proyek Ini ke Space
Pilih salah satu cara:

### Cara A — Lewat Git (Paling Cepat)
```powershell
cd C:\Users\Agung\.gemini\antigravity\scratch\mlbb-stream-overlay
git init
git add .
git commit -m "Deploy MLBB Auto Stream Overlay to HF Spaces"
git remote add space https://huggingface.co/spaces/<USERNAME>/mlbb-overlay
git push --force space main
```
*(Saat diminta password Git, gunakan **Hugging Face Access Token** berizin `Write` dari menu Settings → Access Tokens).*

### Cara B — Upload Manual via Web
Upload seluruh isi folder `mlbb-stream-overlay` **kecuali** folder `node_modules`, `data`, `dist`, dan `tools`.

---

## 4. (Sangat Disarankan) Set Variables di HF Space
Karena disk gratis Hugging Face bersifat *ephemeral* (bisa reset saat container di-rebuild), masuk ke tab **Settings → Variables and secrets → New variable** di Space Anda dan tambahkan:

| Variable Name | Contoh Nilai | Fungsi |
|---|---|---|
| `MLBB_ROLE_ID` | `185681044` | Otomatis konek ke akun Anda saat Space menyala |
| `MLBB_ZONE_ID` | `2956` | Zone / Server ID |
| `MLBB_SEASON_LABEL` | `S39` | Label season |
| `MLBB_SEASON_BASELINE_WINS` | `65` | Baseline Win Season Ini (otomatis terisi ulang) |
| `MLBB_SEASON_BASELINE_LOSSES` | `33` | Baseline Lose Season Ini (otomatis terisi ulang) |

---

## 5. URL HTTPS Permanen untuk TikTok LIVE Studio & OBS
Setelah status Space berubah menjadi **`Running`** (±2–3 menit):

- **Dashboard Kontrol:**
  `https://<USERNAME>-mlbb-overlay.hf.space/`
- **Scene 1 (Top Goal Banner, `720 × 170`):**
  `https://<USERNAME>-mlbb-overlay.hf.space/overlay?layout=top_banner&mode=black_clover&scope=season_tracked&hue=crimson&scale=1`
- **Scene 3 (Bottom Rank HUD + Asta Slash, `760 × 280`):**
  `https://<USERNAME>-mlbb-overlay.hf.space/overlay?layout=full&mode=black_clover&scope=season_tracked&hue=crimson&scale=1`

---

## Catatan Penting
- **Cek Rate Limit (`-45`):** Karena server Hugging Face memakai IP datacenter luar negeri, jika sesekali muncul status *rate-limited* saat login guest ke Moonton, tunggu ±30 detik — sistem otomatis retry dengan backoff. Jika masih sering kena dari IP cloud, gunakan jalur lokal (`start-overlay.bat` + `127.0.0.1.nip.io`) karena memakai IP rumahan Indonesia.
- **Jangan bagikan `README.md`/Dashboard ke publik** jika Anda ingin mengubah baseline season sendiri tanpa orang lain iseng mengklik Reset di Dashboard.
