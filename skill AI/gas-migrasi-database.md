---
name: gas-migrasi-database
description: Pola migrasi & sinkronisasi data antar-spreadsheet Google Apps Script (GAS) untuk upgrade versi aplikasi tanpa menyentuh spreadsheet lama. Menggunakan teknik baca batch berbasis nama header, upsert idempoten, dry-run (pindai), dan delta-sync sebelum cutover.
---
# GAS Migrasi Database — Upgrade App Tanpa Menyentuh App Lama

Pola ini dirancang untuk memindahkan dan menyinkronkan data antar-spreadsheet Google Apps Script (GAS) saat melakukan pembaruan versi aplikasi tanpa merusak atau mengubah spreadsheet lama.

Semua komunikasi, komentar kode, dan penjelasan dalam Bahasa Indonesia.

---

## 🎯 Kapan Dipakai

Gunakan modul ini ketika:
- Memindahkan data pengguna, produk, pesanan, atau log dari aplikasi versi lama ke versi baru.
- Melakukan migrasi database antar-spreadsheet Google Sheets tanpa risiko data ganda atau korupsi data.
- Menjalankan sinkronisasi delta (delta-sync) tepat sebelum cutover ke versi produksi baru.

---

## 8 Prinsip Wajib (Non-Negotiable)

1. **App Lama Tidak Disentuh**: Spreadsheet sumber hanya dibaca (`SpreadsheetApp.openById`), tidak pernah ditulis atau dimodifikasi.
2. **Akun Google yang Sama**: Proyek baru dibuat di akun Google yang sama dengan pemilik spreadsheet lama agar seluruh ID file Google Drive (gambar, dokumen, bukti transfer) tetap valid tanpa perlu disalin ulang.
3. **Pencocokan Berbasis Nama Header**: Pembacaan data selalu mengacu pada nama kolom (header), bukan indeks kolom, agar skema yang berbeda posisi tetap terbaca sempurna.
4. **Operasi Idempoten (Aman Diulang)**: Melakukan `upsert` berdasarkan kunci alami (misalnya email atau ID transaksi) sehingga impor berulang tidak menciptakan baris duplikat.
5. **Dry-Run (Mode Pindai Terlebih Dahulu)**: Sediakan fitur simulasi untuk menghitung jumlah baris yang akan ditambah, diperbarui, dan dilewati sebelum menulis data nyata.
6. **Delta Sync Sebelum Cutover**: Impor dapat dijalankan ulang sesaat sebelum peluncuran resmi untuk menangkap transaksi baru yang masuk ke sistem lama selama masa transisi.
7. **Manipulasi Batch di Memori**: Data dibaca satu kali (`getValues()`), diproses di memori, dan ditulis ke sheet target dalam satu kali pemanggilan `setValues()`. Hindari `appendRow` di dalam perulangan loop.
8. **Kebijakan Pembaruan Terarah (Updatable Fields)**: Keputusan baru di aplikasi target (misal: user yang telah diblokir) tidak boleh tertimpa kembali oleh data lama.

---

## ⚙️ Template Implementasi Backend (`Migrasi.gs`)

```javascript
function openSource(idOrUrl) {
  const m = String(idOrUrl).match(/\/d\/([A-Za-z0-9_-]{20,})/);
  const id = m ? m[1] : String(idOrUrl).trim();
  if (id === SpreadsheetApp.getActiveSpreadsheet().getId()) {
    throw new Error('Spreadsheet yang dimasukkan adalah spreadsheet aplikasi baru. Masukkan ID spreadsheet LAMA.');
  }
  try {
    return SpreadsheetApp.openById(id);
  } catch (e) {
    throw new Error('Spreadsheet tidak dapat dibuka. Pastikan ID benar dan berada di akun Google yang sama.');
  }
}

function readSource(ss, name) {
  const sh = ss.getSheetByName(name);
  if (!sh) return null;
  const v = sh.getDataRange().getValues();
  if (v.length <= 1) return [];
  const h = v[0].map(String);
  return v.slice(1).filter(r => r.join('') !== '')
    .map(r => {
      const o = {};
      h.forEach((k, i) => { if (k) o[k] = r[i]; });
      return o;
    });
}

/**
 * Eksekusi upsert batch idempoten
 * @param {Object} plan - Konfigurasi sheet target, key selector, dan daftar kolom yang boleh diperbarui
 * @param {boolean} dryRun - Jika true, hanya menghitung tanpa menulis ke spreadsheet
 */
function upsertPlan(plan, dryRun) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(plan.target);
  if (!sh) throw new Error('Sheet target ' + plan.target + ' tidak ditemukan.');

  const values = sh.getDataRange().getValues();
  const h = values[0].map(String);
  const index = {};

  for (let r = 1; r < values.length; r++) {
    const o = {};
    h.forEach((k, i) => o[k] = values[r][i]);
    const k = plan.key(o);
    if (k) index[k] = r;
  }

  const res = { inserted: 0, updated: 0, skipped: 0 };
  const newRows = [];
  const seen = {};

  plan.rows.forEach(src => {
    const k = plan.key(src);
    if (!k || seen[k]) { res.skipped++; return; }
    seen[k] = true;

    if (index[k] !== undefined) {
      const row = values[index[k]];
      if (plan.onlyIfPending && row[h.indexOf('Status')] !== 'Pending') {
        res.skipped++;
        return;
      }
      let changed = false;
      (plan.updatable || []).forEach(f => {
        const i = h.indexOf(f);
        if (i === -1 || src[f] === undefined || src[f] === '') return;
        let v = src[f];
        if ((plan.maxFields || []).indexOf(f) > -1) {
          v = Math.max(Number(row[i]) || 0, Number(v) || 0);
        }
        if (String(row[i]) !== String(v)) {
          row[i] = v;
          changed = true;
        }
      });
      changed ? res.updated++ : res.skipped++;
    } else {
      newRows.push(h.map(f => src[f] !== undefined ? src[f] : ''));
      res.inserted++;
    }
  });

  if (!dryRun && (res.updated || newRows.length)) {
    let all = values.concat(newRows);
    if (plan.sortBy && newRows.length) {
      const si = h.indexOf(plan.sortBy);
      all = [values[0]].concat(all.slice(1).sort((a, b) => new Date(a[si]) - new Date(b[si])));
    }
    sh.getRange(1, 1, all.length, h.length).setValues(all);
  }

  return res;
}
```

---

## 📋 Checklist Antisipasi Jebakan Umum

- **Normalisasi Nomor Telepon/WA**: Format kolom nomor HP menggunakan teks (`@`) pada spreadsheet baru dan jalankan helper normalisasi `08...` saat membaca data lama.
- **Normalisasi Email**: Terapkan `toLowerCase().trim()` pada semua kunci perbandingan email.
- **URL Thumbnail Google Drive**: Ubah link pratinjau `/file/d/ID/view` menjadi URL thumbnail langsung `https://drive.google.com/thumbnail?id=ID&sz=w1000`.
- **Pengurutan Log Riwayat**: Saat mengimpor baris log aktivitas, urutkan kembali berdasarkan timestamp agar data kronologis tidak terbalik.
- **Batas Waktu Eksekusi 6 Menit**: Untuk dataset di atas 10.000 baris, pecah proses impor per sheet secara bertahap via antarmuka UI.
