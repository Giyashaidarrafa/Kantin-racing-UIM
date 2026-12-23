# Kantin racing UIM

Aplikasi pemesanan kantin kampus berbasis **PWA statis + Google Apps Script REST API + Google Sheets**.

## Struktur

- `docs/` — frontend PWA untuk GitHub Pages; tidak berisi kode GAS atau credential.
- `backend/Kode.gs` — REST API, autentikasi Google, RBAC, data transaksi, dan setup Sheets/Drive.
- `backend/Notifikasi.gs` — antrean email/WhatsApp, CRM kontak, opt-out, broadcast bertahap.
- `backend/Migrasi.gs` — pemindaian dan sinkronisasi idempoten dari spreadsheet lama.
- `PRD-Kantin-racing-UIM.md` — kebutuhan produk dan rancangan UI.
- `stitch_kantin_racing_uim/` — file HTML dan gambar referensi Stitch.

## Jalankan demo lokal

Frontend masuk mode demo lokal jika `docs/js/config.js` berisi URL kosong. Mode ini memakai `localStorage`, menampilkan halaman login demo (pilihan peran), katalog, checkout, pesanan, dashboard pedagang/admin, laporan, dan pengelolaan menu/pengguna. Data demo bukan database produksi dan tidak mengirim email/WhatsApp.

Di terminal dari folder proyek:

```powershell
python -m http.server 8000 --directory docs
```

Buka `http://localhost:8000`. PWA/service worker memerlukan localhost atau HTTPS.

## Siapkan backend Google Apps Script

1. Buat proyek Apps Script baru pada akun Google kampus yang akan menjadi pemilik aplikasi.
2. Salin isi ketiga file `.gs` dari `backend/` ke file terpisah di proyek Apps Script.
3. Jalankan `setupAppEnvironment('admin@kampus.ac.id', 'kampus.ac.id')` satu kali. Fungsi ini membuat Google Sheet, folder Drive, header tabel, contoh menu, akun admin awal, rahasia sesi, dan trigger antrean notifikasi. Email admin awal harus menggunakan domain yang ditulis pada argumen kedua.
4. Di `Project Settings → Script Properties`, tambahkan sementara `INITIAL_ADMIN_EMAIL` (email admin awal) dan `INITIAL_ADMIN_PASSWORD` (password minimal 12 karakter). Jalankan `initializeInitialAdminPassword()` dari editor Apps Script. Fungsi tersebut menyimpan hash password, lalu menghapus kedua properti sementara. Jangan mencatat atau membagikan password.
5. Deploy sebagai **Web app**, `Execute as: Me`. Untuk frontend eksternal, endpoint perlu dapat dijangkau publik; endpoint privat tetap memverifikasi token sesi HMAC dan peran di server. Batasi editor proyek GAS hanya untuk operator tepercaya.
6. Masuk dengan akun admin awal, lalu buat akun pengguna dari menu **Pengguna & Peran**. Admin memberikan password sementara minimal 12 karakter kepada pengguna; pengguna wajib menggantinya saat masuk pertama kali. Admin juga dapat mengatur password sementara baru saat mengubah akun.
7. Di `Project Settings → Script Properties`, tambahkan `FONNTE_TOKEN` bila WhatsApp akan digunakan. Token tidak boleh diletakkan di kode, sheet, atau frontend.
8. Uji login email/password, perubahan password pertama, role, pembatasan pesanan per kantin, dan antrean notifikasi sebelum dipakai pengguna. Akun lama yang dibuat melalui login Google perlu diberi password sementara oleh admin.

Backend menyediakan data menu publik melalui GET. Aksi login dan aksi yang membaca/menulis data privat dilakukan melalui POST; sesi bertanda tangan HMAC dikirim di body. Password tidak disimpan sebagai teks biasa. Pengguna hanya dapat masuk jika admin sudah membuat akunnya.

Setelah deploy, isi satu-satunya nilai di `docs/js/config.js`:

```js
window.GAS_URL = 'https://script.google.com/macros/s/ID_DEPLOYMENT/exec';
```

Jangan menaruh password, token Fonnte, ID spreadsheet, atau rahasia sesi di file frontend.

## Deploy frontend ke GitHub Pages

1. Buat repository GitHub terpisah untuk frontend atau gunakan repository ini dengan Pages diarahkan ke `main` → `/docs`. Jangan pilih root: direktori GAS berada di luar `docs/`.
2. Sebelum push pertama, pastikan `docs/js/config.js` berisi URL backend yang benar atau kosong jika hanya ingin demo.
3. Commit dan push melalui terminal agar struktur `docs/css`, `docs/js`, dan `docs/assets` tetap terjaga.
4. Pada repository GitHub, buka **Settings → Pages**, pilih **Deploy from a branch**, branch `main`, folder `/docs`, lalu aktifkan HTTPS.
5. Frontend menggunakan endpoint Apps Script yang disimpan di `docs/js/config.js`. Tidak diperlukan konfigurasi OAuth Google untuk login pengguna.

GitHub Pages meng-host frontend statis saja. Kode backend `.gs` harus dipasang di Apps Script dan tidak dijalankan oleh GitHub Pages.

## Data dan kontrol keamanan

Setup membuat sheet `Users`, `Canteens`, `Menu`, `Orders`, `OrderItems`, `ActivityLog`, `AppSettings`, `AntrianNotif`, `BlastWA`, `CRM_Kontak`, dan `CRM_Interaksi`.

- Hanya akun yang dibuat admin dapat masuk; admin yang menetapkan peran `Pemesan`, `Pedagang`, atau `Admin`.
- Akun dibuat admin; password minimal 12 karakter disimpan sebagai HMAC-SHA-256 dengan salt acak dan pepper di Script Properties. Lima percobaan login gagal membatasi akun selama 15 menit; password sementara wajib diganti pada login pertama.
- Semua endpoint privat memverifikasi HMAC session dan otorisasi peran di backend.
- Harga pesanan dihitung dari sheet di server; request memakai idempotency key.
- Perubahan status pesanan dicatat; pedagang dibatasi ke kantinnya.
- Notifikasi diproses trigger setiap menit, di luar request transaksi dan lock transaksi.
- Admin mengatur saklar global email/WhatsApp dan matriks kejadian; pengguna dapat menonaktifkan pembaruan WhatsApp dari halaman pesanan.
- Pesan promosi tidak dimasukkan ke antrean untuk kontak berstatus opt-out.
- Foto menu JPG/PNG/WebP hingga 2 MB dapat diunggah lewat form dan disimpan di Drive. File foto menu diberi akses tautan publik agar katalog publik dapat menampilkannya; jangan gunakan foto yang memuat informasi privat.

## API inti

| Action | Akses |
|---|---|
| `GET ?action=health` | Publik |
| `GET ?action=menu` | Publik; katalog menu |
| `POST auth.login` / `auth.me` | Login email/password / sesi |
| `POST auth.password.change` | Mengganti password |
| `POST orders.create`, `orders.mine`, `orders.cancel` | Sesi pemesan |
| `POST vendor.orders`, `vendor.dashboard`, `menu.list`, `menu.save` | Pedagang/admin; dibatasi backend |
| `POST admin.dashboard`, `admin.orders`, `admin.reports`, `admin.users.*`, `admin.settings.*` | Admin |
| `POST crm.preference`, `crm.optout`, `crm.blast` | Preferensi kontak / admin |
| `POST migration.scan`, `migration.run` | Admin |

Respons API memuat `success`, `data` atau `message`, versi, dan waktu proses. Error tidak dianggap berhasil oleh UI.

## Migrasi data lama

Gunakan `migration.scan` terlebih dahulu dan periksa hitungan tambah/ubah/lewati. `migration.run` hanya dijalankan setelah dry-run ditinjau dan memerlukan `confirm: true`. Spreadsheet sumber dibuka baca-saja; impor memakai nama header, kunci idempoten, dan daftar field yang boleh diperbarui. Jalankan delta-sync terakhir sebelum cutover.

## Pemeriksaan sebelum rilis

- Isi URL GAS dan uji login email/password dengan akun yang sudah dibuat admin.
- Pastikan `FONNTE_TOKEN` hanya di Script Properties jika dipakai; kanal WA/email dimulai dalam keadaan nonaktif.
- Uji pesanan ganda, status tidak valid, pembatasan kantin, cancel, opt-out CRM, dan kegagalan koneksi.
- Periksa manifest dan service worker pada HTTPS serta lakukan update versi cache setelah rilis frontend.
- Periksa kuota Google Workspace dan batasi volume impor/broadcast. Google Apps Script/Sheets ditujukan untuk tahap awal ber-volume rendah hingga menengah.
