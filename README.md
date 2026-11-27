# Culture Admin by Nexora

Aplikasi admin untuk server FiveM: cek player, heal, revive, freeze, kick, ban, pesan, laporan (report), anti cheat (NXR Shield), log, koin & donasi.

```
Aplikasi (APK / web)  →  Backend Netlify (login + cek level)  →  API nxr_admin di server FiveM
```
Secret FiveM hanya ada di Netlify, tidak pernah masuk ke APK.

## Isi folder
| Folder | Fungsi |
|---|---|
| `fivem/nxr_admin/server/web.lua`, `staff.lua` | **Ganti** file yang sama di resource `nxr_admin` (menambah API player, aksi, pesan, report) |
| `fivem/habibi-chat/server.lua` | **Ganti** `server.lua` di resource `habibi-chat` (menambah API report + staff nxr otomatis jadi admin report) |
| `netlify/functions/api.js` | Backend (login, level, penerus ke server FiveM) |
| `www/` | Aplikasi (HTML/JS), sesuai mockup |
| `.github/workflows/build-apk.yml` | Membuat APK otomatis di GitHub → `install/CultureAdmin.apk` |
| `tools/make-admin.js` | Membuat akun admin aplikasi |

## 1. Pasang di server FiveM
1. Timpa 3 file di atas. `config.lua` TIDAK saya sertakan — jangan timpa punyamu.
2. **Wajib ganti** di `nxr_admin/config.lua`: `Config.Web.Secret` jadi string acak panjang (jangan sama dengan `Config.Donation.Secret`). Buat ulang semua webhook Discord (hapus yang lama, buat baru) karena URL lama sudah terlanjur terlihat.
3. `restart habibi-chat` lalu `restart nxr_admin`. Pastikan `ensure habibi-chat` dan `ensure nxr_admin` ada di server.cfg.
4. Tes dari komputer lain:
   `curl -H "X-Secret: SECRET_BARU" http://IP_SERVER:30120/nxr_admin/status`
   Harus keluar `{"ok":true,"players":...}`. Kalau tidak bisa, port 30120 (TCP) belum terbuka dari internet.

## 2. Backend + web di Netlify
1. Upload folder ini ke GitHub, lalu di Netlify: *Add new site → Import from Git*. (`netlify.toml` sudah mengatur semuanya.)
2. Buat akun admin: `node tools/make-admin.js raka "Admin Raka" 3 PasswordKuat123` → salin hasil JSON-nya. Level: 1 Helper, 2 Admin, 3 Head Admin.
3. Netlify → *Site configuration → Environment variables*:
   - `FIVEM_URL` = `http://IP_SERVER:30120/nxr_admin`
   - `FIVEM_SECRET` = isi `Config.Web.Secret`
   - `JWT_SECRET` = string acak min. 32 karakter
   - `ADMINS` = `[` hasil make-admin (pisahkan koma kalau lebih dari satu) `]`
   - `DONATION_URL` = link halaman donasi/pembayaranmu (mis. `https://culturerp.netlify.app`)
   - `SERVER_NAME` = `CR ROLEPLAY`
4. Deploy ulang. Web-nya sudah bisa dibuka di HP dan di-“Add to Home screen”.

## 3. Bikin APK
1. Isi `www/config.js` → `API_BASE: 'https://NAMA-SITUSMU.netlify.app'`, commit.
2. GitHub → tab *Actions* → *Build APK* → *Run workflow*. Setelah ±5 menit APK ada di `install/CultureAdmin.apk`.
3. Install di HP (izinkan “install dari sumber tidak dikenal”). Ini APK debug; untuk Play Store perlu signing sendiri.

## Hak akses
| Level | Bisa |
|---|---|
| 1 Helper | lihat player, heal, revive, freeze, kick, pesan, report |
| 2 Admin | + ban, inventory, daftar ban, anti cheat (deteksi), log, cek koin |
| 3 Head Admin | + unban, atur saldo koin, lihat pengaturan shield |

Aksi ke staff (kick/ban) ditolak server. Semua aksi tercatat di log nxr_admin dengan nama admin dan alasan.

## Yang perlu kamu tahu (jujur)
- **Real time = polling tiap 3 detik**, belum push notification. Notifikasi saat HP terkunci butuh Firebase Cloud Messaging (tahap berikutnya).
- Tab player hanya **online** (dan staff). Daftar “Semua/Offline” perlu akses database karakter.
- “Lokasi” menampilkan koordinat, bukan nama jalan.
- Donasi: tampilan tier + tombol **Lanjut** membuka `DONATION_URL?tier=...`. Pembayaran QRIS otomatis dan benefit 30 hari belum ada — itu butuh payment gateway (Midtrans/Xendit/Tripay) dan tabel masa aktif.
- Ban lewat aplikasi memakai sistem ban nxr_admin yang sama dengan in-game (cek license/identifier/token).
- Kode Lua sudah lolos cek sintaks dan backend/UI sudah dites dengan server tiruan, tetapi **belum dicoba di server FiveM asli** — coba dulu di server uji.
