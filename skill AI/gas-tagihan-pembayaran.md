---
name: gas-tagihan-pembayaran
description: Modul tagihan & pembayaran lengkap untuk Google Apps Script (GAS) dan frontend statis (REST API). Mendukung tagihan bulanan (terbit multi-bulan sekali klik), sekali bayar (uang pangkal/event), 1 bukti transfer untuk banyak tagihan (GrupBayar), verifikasi 1 klik semua-atau-tidak, kwitansi PDF otomatis di browser dengan QR code HMAC, potongan/beasiswa, batal terbit aman, dan reminder H-3/H-0.
---
# GAS Tagihan & Pembayaran — Bulanan · Sekali Bayar · 1 Bukti Banyak Tagihan · Kwitansi

Modul siap-pasang untuk web app Google Apps Script pola REST API + frontend statis (GitHub Pages / Vercel; arsitektur `gas-pro-api` / `gas-pro-api-2`) dengan basis data Google Sheets atau Supabase.

Semua komentar kode, label UI, pesan error, dan panduan dalam Bahasa Indonesia sederhana.

---

## 🎯 Kapan Dipakai

Gunakan skill ini ketika membangun atau merapikan:
- Modul tagihan, pembayaran SPP, iuran bulanan, biaya asrama/kos, uang pangkal, biaya event/kegiatan, invoice, atau rekap tunggakan.
- Fitur unggah bukti transfer (1 bukti untuk melunasi banyak tagihan sekaligus).
- Sistem verifikasi bendahara (semua-atau-tidak, 1 klik menerbitkan 1 nomor kwitansi).
- Cetak kwitansi PDF langsung di browser (jsPDF) tanpa membebani kuota Drive, dilengkapi QR code validasi publik anti-pemalsuan (HMAC).
- Sistem potongan harga / beasiswa (Persen, Nominal, Gratis).
- Pembatalan tagihan yang aman (hanya yang belum dibayar / belum ada bukti masuk).
- Pengingat otomatis jatuh tempo H-3 dan H-0.

---

## 13 Prinsip Utama (Non-Negotiable)

1. **1 Baris Tagihan = 1 Subjek × 1 Kode**: Tagihan bulanan menggunakan `KodeTagihan = Periode` (`yyyy-MM`). Tagihan sekali bayar menggunakan kode bebas (`UP-2026`). Kunci unik kombinasi `SubjekKodeTagihan`.
2. **Terbit Banyak Bulan Sekali Klik ≠ Tagihan Gabungan**: Admin mencentang beberapa bulan sekaligus; sistem tetap membuat baris terpisah per bulan. Mahasiswa/anggota bebas mencicil per bulan atau membayar sekaligus.
3. **1 Bukti untuk Banyak Tagihan**: Multi-pembayaran berbagi satu `BuktiID` dan `GrupBayar` (`PembayaranID` baris pertama).
4. **Verifikasi Per Bukti (Semua-atau-Tidak)**: Verifikasi memproses seluruh tagihan di grup tersebut. Tolak verifikasi mengembalikan semua tagihan terkait menjadi `Belum Bayar`.
5. **Kelebihan Nominal Dicatat**: Jika jumlah transfer melebihi total tagihan, selisih kelebihan dicatat pada tagihan dengan jatuh tempo terakhir.
6. **Siklus Status Jelas**: `Belum Bayar` → `Menunggu Verifikasi` → `Lunas` · `Terlambat` (otomatis jika lewat jatuh tempo) · `Gratis` (Rp 0).
7. **Batal Terbitkan Aman**: Hanya tagihan `Belum Bayar`, `Terlambat`, atau `Gratis` tanpa transaksi aktif yang bisa dibatalkan.
8. **Potongan Diterapkan Saat Terbit**: Riwayat nominal (`JumlahAsal`, `Potongan`, `Jumlah`, `AlasanPotongan`) tersimpan permanen dan dapat diaudit.
9. **Kwitansi PDF di Browser**: Dibuat via `jsPDF` di sisi klien (0 kuota Drive) dengan nomor urut tahunan per transaksi bukti, lengkap dengan QR code HMAC.
10. **Notifikasi Terkonsolidasi**: 1 notifikasi per subjek per aksi (bukan notifikasi berulang per bulan).
11. **Keamanan Server-Side**: Validasi RBAC, kepemilikan tagihan, dan batas gender dipastikan di backend.
12. **Popup Bukti Transfer Terpisah**: Tampilkan pratinjau bukti langsung di elemen `<body>`, jangan di dalam modal bertingkat agar tidak terperangkap efek `backdrop-filter`.
13. **Antrean Verifikasi Dihitung Per Bukti**: Metrik antrean bendahara menghitung distinct `GrupBayar` / bukti unik.

---

## 🗄️ Skema Data (4 Tabel Utama)

### 1. `Tagihan` (Prefix `TGH`)
- `TagihanID`, `SubjekID` (misal `PenghuniID`/`MahasiswaID`), `Jenis` (`Bulanan` | `Sekali`), `Periode` (`yyyy-MM`), `KodeTagihan`, `NamaTagihan`, `JumlahAsal`, `Potongan`, `Jumlah`, `AlasanPotongan`, `Status`, `TanggalTerbit`, `JatuhTempo`, `TanggalLunas`, `DiterbitkanOleh`, `Keterangan`

### 2. `Pembayaran` (Prefix `PBY`)
- `PembayaranID`, `TagihanID`, `SubjekID`, `Jumlah`, `Metode`, `NoReferensi`, `BuktiID`, `Status` (`Menunggu` | `Terverifikasi` | `Ditolak`), `TanggalBayar`, `VerifiedBy`, `VerifiedAt`, `Catatan`, `GrupBayar`, `NoKwitansi`

### 3. `PotonganTagihan` (Prefix `POT`)
- `PotonganID`, `SubjekID`, `Tipe` (`Persen` | `Nominal` | `Gratis`), `Nilai`, `Berlaku` (`Semua` | `Bulanan` | `Sekali` | `KODE:<kode>`), `Mulai`, `Sampai`, `Alasan`, `Aktif`, `DibuatOleh`, `DibuatPada`

### 4. `ReminderLog` (Prefix `RML`)
- `ReminderID`, `Kunci` (`H3|<TagihanID>` / `H0|<TagihanID>`), `Jenis`, `SubjekID`, `TagihanID`, `Nama`, `Jumlah`, `JatuhTempo`, `Mode`, `Status`, `Oleh`, `Tanggal`

---

## ⚙️ Konfigurasi Modul (`Tagihan.gs`)

Di awal file `Tagihan.gs`, sesuaikan objek konfigurasi `TG`:

```javascript
var TG = {
  subjek: {
    tabel: 'Penghuni',
    id: 'PenghuniID',
    nama: 'NamaLengkap',
    nomor: 'NIM',
    hp: 'NoHP',
    email: 'Email',
    userId: 'UserID',
    gender: 'JenisKelamin',
    aktif: function (r) { return r.Status === 'Aktif'; }
  },
  label: 'Mahasiswa',
  hargaBulanan: function (s) {
    var pk = DB.find('Paket', 'PaketID', s.PaketID) || {};
    return toNumber_(pk.Harga);
  },
  namaBulanan: function (periode) { return 'Biaya ' + tgLabel_(periode); },
  peranKelola: ['SA', 'KEU'],
  peranLihat: ['SA', 'KEU', 'PA', 'PI', 'PIM'],
  peranSubjek: 'MHS',
  folderBukti: function () { return CONFIG.BUKTI_FOLDER; },
  maksBulan: 24
};
```

---

## 🚀 Daftar Rute API (`execute_`)

```javascript
case 'billing.list':           return svcTgList(p, u);          // Daftar tagihan & filter
case 'billing.mine':           return svcTgMine(u);             // Tagihan milik akun login
case 'billing.eligible':       return svcTgEligible(p, u);      // Preview calon penerbitan
case 'billing.genBatch':       return svcTgTerbit(p, u, true);  // Terbitkan ke semua subjek
case 'billing.genForSelected': return svcTgTerbit(p, u, false); // Terbitkan ke subjek terpilih
case 'billing.submitProof':    return svcTgSubmit(p, u);        // Unggah bukti transfer (1 atau banyak)
case 'billing.verifyPayment':  return svcTgVerify(p, u);        // Verifikasi/tolak bukti 1-klik
case 'billing.pending':        return svcTgPending(p, u);       // Antrean verifikasi bendahara
case 'billing.cancel':         return svcTgCancel(p, u);        // Batalkan tagihan
case 'billing.ubahNominal':    return svcTgUbahNominal(p, u);   // Koreksi tagihan belum bayar
case 'billing.history':        return svcTgHistory(p, u);       // Riwayat pembayaran per subjek
case 'billing.receipt':        return svcTgReceipt(p, u);       // Ambil payload cetak kwitansi
case 'kwitansi.verify':        return svcTgVerifyReceipt(p);    // Endpoint publik verifikasi QR
case 'discount.list':          return svcTgDiscountList(p, u);  // Master beasiswa/potongan
case 'discount.save':          return svcTgDiscountSave(p, u);  // Simpan aturan potongan
case 'discount.delete':        return svcTgDiscountDelete(p, u);// Hapus aturan potongan
case 'reminder.preview':       return svcTgReminderPreview(p, u);
case 'reminder.run':           return svcTgReminderRun(p, u);
```

---

## 🧾 Alur Kwitansi & Keamanan QR

1. Nomor kwitansi digenerate berurutan per tahun: `KW-2026-000001`.
2. Kunci validasi QR code dibuat menggunakan HMAC-SHA256 dari nomor kwitansi dengan rahasia `QR_SECRET` di Script Properties.
3. Pindai QR mengarah ke URL publik: `https://app-domain.com/#kwitansi=KW-2026-000001.AbC123xyZ9`.
4. Endpoint publik `kwitansi.verify` memverifikasi validitas tanda tangan dan menampilkan status keaslian dengan menyamarkan identitas subjek (`A*** F***`).
