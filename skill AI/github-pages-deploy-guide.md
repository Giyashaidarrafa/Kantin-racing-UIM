---
name: github-pages-deploy-guide
description: Panduan langkah-demi-langkah ramah pemula untuk deploy frontend statis (HTML/CSS/JS, GAS-PRO-API, React/Vue build) ke GitHub Pages lewat terminal Git, lengkap dengan penanganan Personal Access Token (PAT), perbaikan struktur folder, dan troubleshooting error.
---
# Panduan Deploy Frontend ke GitHub Pages

Gunakan skill ini untuk memandu pengguna yang awam soal Git/GitHub melewati seluruh proses instalasi frontend statis (HTML/CSS/JS, hasil build React/Vue, atau proyek seperti `gas-pro-api`) ke GitHub Pages.

---

## 🎯 Prinsip Cara Membantu

1. **Satu langkah kecil setiap saat**: Berikan 1-3 perintah maksimal per giliran, jelaskan fungsinya secara singkat, lalu minta konfirmasi atau screenshot terminal sebelum lanjut ke tahap berikutnya.
2. **Baca screenshot terminal dengan teliti**: Cari baris pesan error/success terakhir, jangan meminta mengulang perintah jika proses sebelumnya sebenarnya sudah berhasil.
3. **Bedakan perilaku normal vs error nyata**:
   - Mengetik/paste password/token di terminal memang tidak memunculkan karakter apa pun (blank/hidden) — ini normal.
   - Pesan `Password authentication is not supported` adalah sinyal wajib menggunakan GitHub Personal Access Token (PAT), bukan error fatal.
4. **Wajib lewat Terminal**: JANGAN mengarahkan pengguna memakai "Upload files" di web GitHub karena akan meratakan struktur folder (`css/` dan `js/` hilang ke root) sehingga menyebabkan CSS/JS 404.
5. **Verifikasi file konfigurasi**: Ingatkan pengguna mengisi URL backend (seperti `GAS_URL` di `config.js`) sebelum melakukan push pertama kali.

---

## 🧭 Alur Lengkap Deployment

### Tahap 1 — Cek & Install Git
Pastikan Git terpasang:
```bash
git --version
```
Jika belum:
- **Windows**: Unduh dari `https://git-scm.com/download/win` (gunakan pengaturan default). Buka via PowerShell atau Git Bash.
- **Mac**: Jalankan `git --version` di Terminal (macOS akan memicu install command line developer tools).
- **Linux**: `sudo apt install git`.

### Tahap 2 — Buat Akun & Repo GitHub
- Buat akun di `https://github.com`.
- Buat repositori baru (**+ → New repository**):
  - Nama repositori bebas (huruf kecil & tanda hubung).
  - Pilih **Public** (wajib untuk GitHub Pages gratis).
  - **JANGAN** centang "Add a README file", `.gitignore`, atau lisensi.

### Tahap 3 — Setup Identitas Git (Sekali di Komputer)
```bash
git config --global user.name "Nama Lengkap Anda"
git config --global user.email "email-akun-github@example.com"
```

### Tahap 4 — Navigasi & Verifikasi Struktur Folder
Masuk ke direktori proyek lokal:
```bash
cd "C:\path\ke\folder\proyek"
```
Periksa file dan pastikan struktur folder terjaga:
- Windows (PowerShell): `dir`
- Git Bash / Mac / Linux: `ls -la`

Struktur yang benar:
```text
index.html
css/
  style.css
js/
  config.js (sudah terisi API/GAS_URL)
  app.js
```
*(Pastikan tidak ada file backend Google Apps Script seperti `.gs` di dalam folder ini).*

### Tahap 5 — Inisialisasi Git & Push Pertama Kali
Pandu perintah ini satu per satu:

1. Inisialisasi Git lokal:
   ```bash
   git init
   ```
2. Tambahkan seluruh berkas (perhatikan titik di akhir):
   ```bash
   git add .
   ```
3. Buat commit pertama:
   ```bash
   git commit -m "Initial commit"
   ```
4. Ubah nama branch utama menjadi `main`:
   ```bash
   git branch -M main
   ```
5. Hubungkan ke repositori remote:
   ```bash
   git remote add origin https://github.com/USERNAME/NAMA-REPO.git
   ```
6. Kirim berkas ke GitHub:
   ```bash
   git push -u origin main
   ```

### Tahap 6 — Autentikasi dengan Personal Access Token (PAT)
Saat terminal meminta kredensial:
- **Username**: Masukkan username GitHub.
- **Password**: Masukkan Personal Access Token (PAT), **bukan** password akun GitHub.

Cara membuat token jika belum punya:
1. Buka `https://github.com/settings/tokens`.
2. Klik **Generate new token → Generate new token (classic)**.
3. Beri nama Note (misal: `deploy-token`), pilih Expiration, dan centang checklist **repo**.
4. Klik **Generate token**, lalu salin string token (`ghp_...`).
5. Paste ke terminal (di PowerShell: klik kanan; di Git Bash: Shift+Insert atau klik kanan Paste) lalu tekan Enter.

### Tahap 7 — Aktifkan GitHub Pages
1. Di halaman repositori GitHub: Buka tab **Settings** → menu **Pages** di bilah kiri.
2. Pada bagian **Build and deployment**:
   - **Source**: `Deploy from a branch`
   - **Branch**: Pilih `main` dan folder `/ (root)`
   - Klik **Save**.
3. Centang opsi **Enforce HTTPS**.
4. Tunggu 1–2 menit, refresh halaman hingga muncul tautan hijau:
   `Your site is live at https://USERNAME.github.io/NAMA-REPO/`

### Tahap 8 — Memperbarui Konten (Update / Redeploy)
Untuk setiap perubahan berikutnya, cukup jalankan:
```bash
git add .
git commit -m "Deskripsi perubahan"
git push
```

---

## 🛠️ Panduan Perbaikan: File Rata di Root (CSS/JS 404)

Jika halaman tampil polos tanpa gaya akibat upload manual via web GitHub:
1. Pindahkan berkas ke struktur folder yang benar di terminal lokal:
   ```bash
   mkdir -p css js
   git mv style.css css/style.css
   git mv app.js js/app.js
   ```
2. Hapus file backend yang tidak sengaja terunggah:
   ```bash
   git rm Kode.gs
   ```
3. Commit dan push perbaikan:
   ```bash
   git add .
   git commit -m "Fix project folder structure"
   git push
   ```

---

## 🚨 Troubleshooting Cepat

- **`fatal: not a git repository`**: Terminal belum berada di folder proyek atau belum menjalankan `git init`.
- **`remote origin already exists`**: Remote sudah tersimpan. Gunakan `git remote set-url origin <URL>` jika URL salah, atau langsung lanjutkan ke `git push`.
- **`Password authentication is not supported`**: Wajib menggunakan Personal Access Token (PAT) sebagai password.
- **`error: src refspec main does not match any`**: Belum ada commit yang dibuat. Jalankan `git add .` dan `git commit -m "..."` terlebih dahulu.
- **`Updates were rejected because the remote contains work`**: Repositori GitHub terbuat dengan README. Jalankan `git pull --rebase origin main` lalu ulangi `git push`.
- **Tampilan web tidak berubah setelah push**: Cache browser. Lakukan hard reload via `Ctrl + Shift + R` atau buka di jendela Incognito.
