---
name: gas-notifikasi-wa-crm
description: Modul notifikasi WhatsApp (Fonnte API), Email (MailApp), blast massal ber-batch, dan CRM Kontak terintegrasi untuk Google Apps Script (GAS) dan frontend statis (REST API / HtmlService). Dilengkapi antrean non-blocking, validasi nomor WA, opt-out, matriks kejadian (events), dan proteksi token Script Properties.
---
# GAS Notifikasi WA (Fonnte) + Email + CRM Kontak

Modul siap-pasang untuk aplikasi web Google Apps Script (GAS) — baik pola GAS REST API + frontend statis (GitHub Pages / Vercel / Blogger, arsitektur `gas-pro-api` / `gas-pro-api-2`) maupun GAS all-in-one (`HtmlService`, `gas-webapp`).

Semua komunikasi, komentar kode, label UI, dan panduan dalam Bahasa Indonesia.

---

## 🎯 Kapan Dipakai

Gunakan modul ini ketika aplikasi memerlukan:
- Integrasi WhatsApp Gateway (Fonnte) dan notifikasi Email otomatis saat transaksi/kejadian penting terjadi.
- Broadcast / Blast WhatsApp massal yang aman dengan pengaturan batch (10/20/50) dan jeda pesan dinamis (anti-banned).
- Cek / validasi otomatis nomor terdaftar WhatsApp via Fonnte `/validate`.
- Pengaturan saklar notifikasi dua lapis (saklar utama per kanal + matriks kustom per kejadian).
- Sistem **CRM Kontak** terpadu (sinkronisasi multi-sumber dari pendaftar, siswa, mahasiswa, member, customer, atau wali) dengan fitur tagging, deteksi duplikat, dan penghormatan preferensi *Opt-Out*.

---

## 🔟 Prinsip Arsitektur Utama (Non-Negotiable)

1. **Antrean Non-Blocking**: Transaksi utama pengguna hanya menulis baris ke sheet `AntrianNotif` (1x `setValues`). Pemicu (trigger waktu) setiap 1 menit yang bertugas mengirimkan pesan ke Fonnte/Email. Respons UI tetap instan (0ms blocking).
2. **Dua Lapis Saklar**: Saklar global per kanal (`NOTIF_WA_AKTIF`, `NOTIF_EMAIL_AKTIF`) + matriks per kejadian (`NOTIF_MATRIKS` JSON).
3. **Token Rahasia di Script Properties**: Token Fonnte disimpan di Script Properties (tidak di Google Sheets atau kode frontend) dan hanya ditampilkan tersamar (`ABCD••••xyz`) di UI Admin.
4. **Normalisasi Nomor 3 Titik**: Format nomor diubah ke `08...` saat simpan (`hp08_`), dinormalisasi saat dibaca dari Sheet (mencegah angka `0` hilang), dan dikonversi ke `62...` (`hp62_`) saat dikirim ke Fonnte.
5. **Blast Ber-Batch & Jeda Acak**: Pengiriman massal diproses per kelompok batch (10/20/50) dengan jeda waktu (3–8 detik) untuk melindungi nomor dari pemblokiran WhatsApp.
6. **Optimasi Kuota Request**: Mengirim banyak pesan dalam 1 request via parameter `data` Fonnte; fallback otomatis ke `UrlFetchApp.fetchAll` paralel jika ditolak.
7. **Penunjuk Antrean Hemat Eksekusi**: Menggunakan pointer `ANTRIAN_MULAI` dan flag `ANTRIAN_ADA` di Properties agar trigger langsung berhenti jika antrean kosong.
8. **Deteksi Nomor WA Berkala**: Pemeriksaan validitas nomor via endpoint `/validate` Fonnte (maks. 50 nomor/panggilan) disimpan di kolom `StatusWA` (`Terdaftar` / `Tidak Terdaftar`).
9. **Penghormatan Opt-Out**: Kontak dengan tanda `OptOut = YA` secara otomatis dikeluarkan dari daftar blast pesan promosi/broadcast.
10. **Keamanan & Otorisasi Ketat**: Pembatasan hak akses berbasis peran (RBAC) dan batasan unit/gender di sisi backend server.

---

## 🗄️ Skema Data Tambahan (4 Sheet Utama)

1. **`AntrianNotif`** (Prefix `ANT`):
   - `AntrianID`, `Kanal` (`WA` | `EMAIL`), `Tujuan`, `NamaPenerima`, `Subjek`, `Pesan`, `Event`, `RefID`, `BlastID`, `Status` (`Antri` | `Terkirim` | `Gagal` | `Batal`), `Percobaan`, `Respon`, `DibuatPada`, `DikirimPada`
2. **`BlastWA`** (Prefix `BLW`):
   - `BlastID`, `Judul`, `Pesan`, `Sasaran`, `Total`, `Terkirim`, `Gagal`, `UkuranBatch`, `JedaDetik`, `Status` (`Berjalan` | `Selesai` | `Dihentikan`), `DibuatOleh`, `Tanggal`, `SelesaiPada`
3. **`CRM_Kontak`** (Prefix `KTK`):
   - `KontakID`, `Nama`, `Email`, `NoWA`, `Segmen`, `Sumber`, `RefID`, `Tag`, `StatusWA`, `CekWAAt`, `EmailValid`, `OptOut`, `Catatan`, `JumlahPesan`, `TerakhirDihubungi`, `Info`, `DibuatPada`, `DiperbaruiPada`
4. **`CRM_Interaksi`** (Prefix `INT`):
   - `InteraksiID`, `KontakID`, `Kanal`, `Arah`, `Ringkasan`, `RefID`, `Oleh`, `Tanggal`

---

## ⚙️ Registry Kejadian & Sumber Kontak (`Config.gs`)

```javascript
// Registry Kejadian Notifikasi
const NOTIF_EVENTS = {
  PENDAFTARAN_MASUK: {
    label: 'Pendaftaran diterima sistem',
    wa: true, email: true,
    subjek: 'Pendaftaran Diterima Sistem',
    pesan: 'Assalamu\'alaikum {nama},\nPendaftaran Anda kami terima dengan kode *{kode}*. Cek status: {link}\n— {institusi}'
  },
  TAGIHAN_TERBIT: {
    label: 'Tagihan terbit',
    wa: true, email: false,
    subjek: 'Tagihan {periode}',
    pesan: 'Assalamu\'alaikum {nama},\nTagihan *{periode}* sebesar *{jumlah}* telah terbit. Jatuh tempo: {jatuhTempo}.\n— {institusi}'
  },
  PEMBAYARAN_VERIFIKASI: {
    label: 'Pembayaran diverifikasi / ditolak',
    wa: true, email: true,
    subjek: 'Status Pembayaran',
    pesan: 'Pembayaran {periode}: *{status}*.\n{catatan}\n— {institusi}'
  }
};

// Registry Sumber Entitas untuk CRM
const SUMBER_KONTAK = {
  pendaftar: {
    tabel: 'Pendaftar', id: 'PendaftarID', nama: 'NamaLengkap',
    email: 'Email', hp: 'NoHP', segmen: 'Pendaftar', status: 'Status',
    gender: 'JenisKelamin', info: ['NIM', 'Prodi']
  },
  penghuni: {
    tabel: 'Penghuni', id: 'PenghuniID', nama: 'NamaLengkap',
    email: 'Email', hp: 'NoHP', segmen: 'Penghuni', status: 'Status',
    gender: 'JenisKelamin', info: ['NIM', 'KamarID']
  }
};
```

---

## 🔌 API & Fungsi Pengiriman Inti (`Notifikasi.gs`)

### Pengiriman Otomatis Non-Blocking:
```javascript
// Hook instan untuk memicu notifikasi
function kirimNotif_(event, penerima, vars, refId) {
  return kirimNotifBatch_(event, [{ penerima: penerima, vars: vars, refId: refId }]);
}

function kirimNotifBatch_(event, daftar) {
  try {
    const waOn = waAktif_(), emOn = emailAktif_();
    if (!waOn && !emOn) return 0;
    const m = matriksNotif_()[event];
    if (!m || (!m.wa && !m.email)) return 0;

    const dasar = { institusi: setting_('NAMA_INSTITUSI', ''), link: setting_('APP_URL', '') };
    const rows = [];

    daftar.forEach(function (d) {
      const p = d.penerima || {}, v = Object.assign({}, dasar, { nama: p.nama || 'Bapak/Ibu' }, d.vars || {});
      if (waOn && m.wa && hpValid_(p.hp)) {
        rows.push(barisAntrian_('WA', hp62_(p.hp), p.nama, '', isiTemplate_(m.pesan, v), event, d.refId, ''));
      }
      if (emOn && m.email && emailValid_(p.email)) {
        rows.push(barisAntrian_('EMAIL', String(p.email).trim(), p.nama, isiTemplate_(m.subjek, v), isiTemplate_(m.pesan, v), event, d.refId, ''));
      }
    });

    if (!rows.length) return 0;
    const ids = reserveIds_('AntrianNotif', rows.length);
    rows.forEach(function (r, i) { r.AntrianID = ids[i]; });
    DB.appendBatch('AntrianNotif', rows);
    PropertiesService.getScriptProperties().setProperty('ANTRIAN_ADA', '1');
    return rows.length;
  } catch (e) {
    console.error('kirimNotif_ error: ' + e.message);
    return 0;
  }
}
```

### Pemrosesan Antrean via Trigger:
```javascript
function prosesAntrianNotif(opsi) {
  opsi = opsi || {};
  const props = PropertiesService.getScriptProperties();
  if (!opsi.paksa && props.getProperty('ANTRIAN_ADA') !== '1') return;

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) return;

  try {
    // Ambil antrean dan lakukan pengiriman batch via Fonnte atau MailApp
    // Perbarui status menjadi Terkirim atau Gagal (retry hingga 3x)
  } finally {
    lock.releaseLock();
  }
}
```

---

## 👥 Modul CRM Kontak (`CRM.gs`)

- **Sinkronisasi Otomatis (`svcCrmSync`)**: Menggabungkan data dari seluruh tabel sumber ke `CRM_Kontak` tanpa menimpa data buatan admin (Tag, Catatan, riwayat interaksi).
- **Manajemen Segmen & Duplikat**: Filter berdasarkan segmen, sumber, status validasi WA, dan penggabungan kontak ganda (`crm.merge`).
- **Pencatatan Interaksi**: Setiap blast dan notifikasi otomatis tercatat dalam histori kontak; admin juga dapat menambahkan catatan interaksi manual (telepon, kunjungan).
