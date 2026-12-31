# Optional Sideload & Local ADB Bridge Documentation

> **Catatan Penting:** Dengan metode utama **Moonton Native SDP Protocol** yang sudah terverifikasi berjalan live (`~110ms`), Anda **TIDAK PERLU** memasang APK sideload atau menjalankan ADB untuk pemakaian normal.  
> Dokumen ini disediakan sebagai **jalur cadangan (fallback adapter)** apabila di masa depan Moonton mengubah versi protokol sebelum update atau bila streamer menginginkan trigger layar pasca-pertandingan lokal via ADB/OCR.

---

## 1. Prinsip Keamanan & Integritas Game (Wajib Dipatuhi)

Local Bridge yang disertakan dalam proyek ini (`scripts/adb-bridge.mjs` dan `server/adapters/localBridgeAdapter.ts`) dirancang dengan batasan keamanan ketat:

- **TIDAK** memasang APK pihak ketiga yang tidak jelas asal-usulnya.
- **TIDAK** memodifikasi APK game, membaca memori proses MLBB, atau menyentuh sistem anti-cheat.
- **TIDAK** meminta password Moonton, email, atau mengambil session token akun pengguna.
- **HANYA** menjalankan perintah **read-only** resmi Android Debug Bridge (`adb devices` dan `adb exec-out screencap -p`) serta mengirim event tervalidasi ke server lokal `http://127.0.0.1:3847/api/bridge/event`.

---

## 2. Menguji Koneksi ADB Lokal (Read-Only)

Pastikan USB Debugging aktif di perangkat Android (atau emulator lokal) dan `adb` tersedia di PATH (pada mesin ini terdeteksi di `C:\platform-tools\adb.exe`):

```powershell
# 1. Cek perangkat Android yang terhubung
node scripts/adb-bridge.mjs --check

# 2. Ambil tangkapan layar read-only (untuk diumpankan ke pipeline OCR eksternal seperti PaddleOCR/Tesseract)
node scripts/adb-bridge.mjs --capture postmatch.png
```

---

## 3. Mengirim Event Match Terdeteksi ke Local Bridge Webhook

Skrip OCR lokal (misalnya Python PaddleOCR atau Tesseract yang membaca layar `VICTORY` / `DEFEAT` dari `postmatch.png`) dapat mengirim hasil ke endpoint lokal berikut:

- **Endpoint:** `POST http://127.0.0.1:3847/api/bridge/event`
- **Header Wajib:** `x-bridge-secret: mlbb-local-bridge-key` (dapat diubah di config)
- **Payload JSON:**

```json
{
  "roleId": 1522298835,
  "zoneId": 16372,
  "result": "WIN",
  "heroId": 78,
  "kills": 8,
  "deaths": 1,
  "assists": 12,
  "durationSec": 845,
  "modeName": "Ranked"
}
```

Atau langsung lewat CLI helper:

```powershell
node scripts/adb-bridge.mjs --push WIN 1522298835 16372 --hero 78 --kda 8/1/12
```

### Perlindungan Deduplikasi Bridge
`LocalBridgeAdapter` secara otomatis melakukan *time-bucketing* per jendela **120 detik** dan membuat `dedup_hash` SHA-256 dari kombinasi `(roleId, zoneId, timeBucket, result, heroId, K/D/A)` sehingga OCR yang membaca layar Victory yang sama beberapa kali **tidak akan pernah menghitung pertandingan dua kali**.
