---
name: migrasi-to-supabase
description: Migrasi database aplikasi web Google Apps Script (GAS) dan Google Sheets ke Supabase (PostgreSQL), atau pembuatan aplikasi web baru dengan arsitektur Supabase (Pola Hybrid / Pola Murni) lengkap dengan RLS, SQL idempoten, dan Supabase Auth.
---
# Migrasi to Supabase

Skill ini memindahkan database app web (umumnya Google Apps Script + Google Sheets, frontend statis di Vercel/GitHub Pages/Blogger) ke Supabase (PostgreSQL) — atau menyiapkan app baru yang langsung memakai Supabase.

Semua penjelasan, komentar kode, dan panduan ditulis dalam Bahasa Indonesia sederhana, langkah bernomor, dengan letak menu yang persis.

---

## 🎯 Kapan Dipakai

- Pengguna ingin migrasi dari Google Sheets ke Supabase karena Sheets mulai lambat atau mencapai batas kuota baris.
- Pembuatan aplikasi web baru dengan backend Supabase (PostgreSQL).
- Aplikasi GAS REST API (pola `gas-pro-api`, `gas-pro-api-2`, `gas-scale-turbo`) yang tetap memanfaatkan Google Drive, Docs, Gmail, atau trigger waktu, namun memindahkan basis datanya ke Supabase.

---

## 7 Prinsip Utama (Non-Negotiable)

1. **Nama Tabel & Kolom Tidak Berubah**: Pertahankan format nama tabel dan kolom dari Google Sheets lama menggunakan identifier ber-kutip (`"Karyawan"`, `"ID_Karyawan"`). Format ID lama (`KRY-0001`) dipertahankan melalui sequence database.
2. **Browser Hanya Membaca (SELECT via RLS)**: Semua operasi tulis wajib melewati server tepercaya:
   - **Pola Hybrid**: Frontend `fetch` ke GAS Web App (menggunakan `service_role key` untuk manipulasi data).
   - **Pola Murni**: Menjalankan fungsi SQL `SECURITY DEFINER` (RPC) yang memvalidasi hak akses dan integritas data.
   - *Jangan pernah memberi policy INSERT/UPDATE/DELETE ke anon atau authenticated untuk data bisnis vital.*
3. **Pertahankan Logika Bisnis yang Teruji**: Hindari menulis ulang aturan validasi bisnis yang sudah stabil di GAS; cukup ganti objek akses data (`DB.*`).
4. **Hindari Edge Function Jika Tidak Mendesak**: Utamakan fungsi SQL RPC (satu file SQL dieksekusi di SQL Editor).
5. **SQL Idempoten (`SETUP_SUPABASE.sql`)**: Skrip migrasi/setup aman dijalankan berulang kali tanpa merusak atau menghapus data yang ada.
6. **Kontrak API Tetap**: Format respons JSON tetap `{ success, data, message }` agar kode tampilan frontend tidak rusak.
7. **Uji Validasi Menyeluruh**: Bandingkan output baca-langsung Supabase vs output GAS untuk setiap role pengguna.

---

## 🏗️ Pilihan Arsitektur

```text
            BACA (Cepat via RLS)
 Browser ─────────────────────────────► Supabase (Postgres + RLS)
   │   TULIS + Berkas + PDF + Notif             ▲ service_role key
   └────────► Apps Script (GAS_URL) ────────────┘──► Drive / Docs / Gmail / Fonnte
```

- **Pola Hybrid (Direkomendasikan untuk App GAS)**:
  - Pembacaan: Langsung dari browser ke Supabase REST API via `supabase-js` dengan proteksi Row Level Security (RLS).
  - Penulisan & Layanan Google: Dikirim ke GAS Web App (`doPost`), lalu GAS menulis ke Supabase menggunakan `service_role key` serta menangani integrasi Google Drive, dokumen PDF, dan email/WA.
- **Pola Murni Supabase**:
  - Seluruh alur (baca & tulis) ditangani oleh Supabase (Auth + RLS + SQL RPC `SECURITY DEFINER`). Cocok untuk aplikasi yang tidak membutuhkan integrasi Google Workspace.

---

## 📄 Skrip Inti SQL (`SETUP_SUPABASE.sql`)

Struktur skrip mencakup:
1. Generator ID ber-prefix berurutan (`generate_prefixed_id` & `CREATE SEQUENCE`).
2. Definisi tabel (`CREATE TABLE IF NOT EXISTS`) dengan tipe data semantik (uang: `numeric`, tanggal: `text yyyy-MM-dd`).
3. Definisi fungsi autentikasi & otorisasi peran (`public.app_email()`, `public.app_role()`, `public.app_user_id()`).
4. Pengaktifan Row Level Security (RLS) di semua tabel dengan pembatasan hak:
   - `anon` dan `authenticated` hanya memiliki hak `SELECT`.
   - `service_role` memiliki hak penuh (`ALL`).
5. Fungsi khusus server untuk Apps Script:
   - `reserve_ids`: Menghasilkan rentang ID unik secara aman.
   - `gas_bulk_update`: Update multi-baris dinamis pengganti `DB.updateBatch`.
   - `sync_sequences`: Sinkronisasi urutan sequence setelah data Sheets selesai diimpor.

---

## 🔌 Lapisan Data Apps Script (`Supabase.gs`)

Menggantikan fungsi `SpreadsheetApp` dan `sheet_()` pada backend GAS:

```javascript
var SUPA = {
  cfg: function () {
    var url = PropertiesService.getScriptProperties().getProperty('SUPABASE_URL');
    var key = PropertiesService.getScriptProperties().getProperty('SUPABASE_SERVICE_KEY');
    if (!url || !key) throw new Error('SUPABASE_URL / SUPABASE_SERVICE_KEY belum diatur.');
    return { url: url.replace(/\/+$/, ''), key: key };
  },
  req: function (method, path, body, extra) {
    var c = this.cfg();
    var headers = { apikey: c.key, Authorization: 'Bearer ' + c.key };
    if (extra) Object.assign(headers, extra);
    var opt = {
      method: method,
      headers: headers,
      muteHttpExceptions: true
    };
    if (body !== undefined) {
      opt.contentType = 'application/json';
      opt.payload = JSON.stringify(body);
    }
    var res = UrlFetchApp.fetch(c.url + '/rest/v1/' + path, opt);
    if (res.getResponseCode() >= 300) throw new Error('Database Error: ' + res.getContentText());
    return { code: res.getResponseCode(), text: res.getContentText() };
  },
  rpc: function (fn, args) {
    var r = this.req('post', 'rpc/' + fn, args || {});
    return r.text ? JSON.parse(r.text) : null;
  }
};

// Implementasi objek DB standar untuk kompatibilitas kode lama
var DB = {
  all: function (name) { return sbSelect_(name); },
  find: function (name, col, val) {
    var f = {}; f[col] = String(val);
    return sbSelect_(name, f)[0] || null;
  },
  query: function (name, filt) { return sbSelect_(name, filt); },
  count: function (name, filt) { /* Hitung cepat via HEAD / exact count */ },
  appendBatch: function (name, objs) {
    if (!objs || !objs.length) return;
    SUPA.req('post', encodeURIComponent(name), objs, { Prefer: 'return=minimal' });
  },
  updateBatch: function (name, keyCol, patches) {
    return Number(SUPA.rpc('gas_bulk_update', { p_table: name, p_key: keyCol, p_rows: patches })) || 0;
  }
};

function reserveIds_(name, n) {
  return SUPA.rpc('reserve_ids', { p_table: name, p_n: n }) || [];
}
```

---

## 🔄 Fungsi Migrasi Data Otomatis (`migrasiSheetsKeSupabase`)

Jalankan fungsi ini sekali dari editor Google Apps Script:
- Membaca data baris per baris dari spreadsheet sumber secara batch.
- Melakukan normalisasi data (format tanggal `yyyy-MM-dd`, nomor telepon diawali `08`, email lowercase).
- Melakukan `UPSERT` per tabel ke Supabase sehingga aman diulang tanpa duplikasi jika eksekusi GAS mencapai batas waktu 6 menit.
- Menjalankan RPC `sync_sequences` untuk memastikan sequence database melanjutkan nomor ID terakhir.
