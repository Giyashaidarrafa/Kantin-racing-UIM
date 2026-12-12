---
name: gas-struk-resi-printer
description: Modul cetak struk penjualan, resi pengiriman, dan tiket antrean ke printer thermal 58 mm atau 80 mm untuk web app Google Apps Script (GAS) dan frontend statis (REST API/HtmlService). Mendukung Web Bluetooth ESC/POS, RawBT Android, dialog cetak browser, editor template langsung bagi Owner, QR verifikasi keaslian ber-HMAC, dan barcode Code128.
---
# GAS Struk, Resi & Printer Thermal

Modul siap pasang untuk mencetak struk penjualan, resi pengiriman, tanda terima servis/laundry, tiket antrean, dan bukti titip barang ke printer thermal 58 mm atau 80 mm dari web app Google Apps Script maupun frontend statis (GitHub Pages / Vercel).

Owner dapat menyesuaikan tata letak langsung melalui editor teks berpratinjau tanpa developer. Kasir dapat mencetak via Web Bluetooth langsung, aplikasi RawBT, atau dialog cetak browser, serta mengunduh PNG atau mengirim ke WhatsApp.

Semua bahasa kode, komentar, dan antarmuka menggunakan Bahasa Indonesia. Format respons API: `{ success, data, message }`.

---

## 🎯 Fitur Utama

- **Jendela Pratinjau & Cetak**: Skala 1:1 untuk kertas 58 mm (32 kolom) dan 80 mm (48 kolom), logo usaha, QR code, mode ultra hemat, rangkap 1–3, potong otomatis (`[CUT]`), dan beep.
- **Dukungan Multi-Metode Cetak**:
  1. **Web Bluetooth**: Cetak langsung via ESC/POS dari browser (Chrome/Edge Android & Desktop).
  2. **RawBT**: Integrasi intent aplikasi Android untuk printer Bluetooth klasik (SPP) atau perangkat yang tidak mendukung Web Bluetooth.
  3. **Dialog Cetak Browser**: Untuk printer kasir desktop USB/LAN berdriver (`@page` terformat 58/80 mm tanpa margin).
- **Editor Model Dinamis (Owner)**: Pengubahan template berbasis direktif teks langsung (`[C]`, `[LR]`, `{{KUNCI}}`) dengan riwayat 10 versi tersimpan di sheet `ST_Template`.
- **Verifikasi Keaslian QR (Opsional)**: QR code mengarah ke verifikasi publik ber-HMAC SHA-256 untuk memastikan struk/nota tidak dimanipulasi.
- **Barcode Code128**: Cetak nomor resi/nota otomatis dengan kompresi set C untuk angka.

---

## 7 Prinsip Portabilitas

1. **Render di Perangkat**: Proses penyusunan baris cetak dan ESC/POS terjadi di sisi browser klien (tidak membebani kuota eksekusi Google Apps Script).
2. **Model = Teks Direktif, Bukan Kode**: Template berupa baris direktif (`[C]`, `[B]`, `[LR]`) yang dapat disunting owner tanpa redeploy script.
3. **Pemisahan Logika Bisnis & Mesin Cetak**: Backend dan frontend hanya perlu menyediakan satu kamus objek data datar.
4. **Satu Render untuk Semua Output**: Tampilan pratinjau HTML, byte ESC/POS, ekspor gambar PNG, dan teks pesan WhatsApp berasal dari baris hasil render yang identik.
5. **Konfigurasi Bertingkat**: Bawaan modul → Default Owner (server) → Preferensi perangkat lokal (`localStorage`) → Opsi sesaat dialog.
6. **Fallback Otomatis**: Jika Web Bluetooth atau RawBT gagal, sistem otomatis jatuh ke dialog cetak browser.
7. **Pola Aditif**: Hanya menambahkan sheet `ST_Template`, properti `ST_PRINTER`, dan endpoint router terkait tanpa mengubah struktur data transaksi app induk.

---

## 🔤 Bahasa Template & Direktif

| Direktif | Fungsi & Penjelasan |
| :--- | :--- |
| `[C]`, `[L]`, `[R]` | Perataan teks Tengah (Center), Kiri (Left), atau Kanan (Right). |
| `[B]` | Teks tebal (Bold). |
| `[2]` | Ukuran ganda 2× (lebar & tinggi ganda, kolom berkurang setengah). |
| `[H]` | Tinggi ganda saja. |
| `[LR]kiri||kanan` | Teks terbagi rata kiri dan kanan dalam satu baris (teks panjang membungkus rapi). |
| `[-]`, `[=]` | Garis pemisah putus-putus atau garis ganda selebar kertas. |
| `[BOX]` | Teks sorot putih di atas latar hitam (untuk status `LUNAS`, `TEMPO`, `COD`). |
| `[QR]isi` | Mencetak QR code (jika isi kosong, otomatis memakai `{{URL_VERIFIKASI}}`). |
| `[BAR]isi` | Barcode Code128 (nomor resi/nota). |
| `[LOGO]` | Mencetak logo usaha (jika URL logo diatur). |
| `[FEED]`, `[CUT]` | Baris kosong tambahan atau pemotong kertas otomatis. |
| `// teks` | Baris komentar (tidak dicetak). |

### Penanda Variabel & Pengubah (Modifiers)
- Variabel dasar: `{{NAMA_FIELD}}`
- Blok perulangan item: `{{#ITEM}}` ... `{{/ITEM}}`
- Blok kondisional: `{{?KUNCI}}` ... `{{/KUNCI}}`
- Filter / Modifier berantai:
  - `{{TOTAL|rp}}`: Format rupiah (`Rp 50.000`).
  - `{{JUMLAH|angka}}`: Format angka lokal.
  - `{{STATUS|kapital}}` / `{{STATUS|kecil}}`.
  - `{{TANGGAL|tgl}}`: Format tanggal Indonesia (`12 Okt 2026`).
  - `{{TOTAL|terbilang:rupiah}}`: Format teks terbilang.
  - `{{DISKON|kosong0|rp}}`: Disembunyikan bila bernilai 0.

---

## 📋 Kontrak Kamus Data

Contoh fungsi pemetaan data transaksi dari aplikasi induk:

```javascript
function dataStruk(o, toko) {
  var tempo = o.status === 'Hutang' || o.status === 'Tempo';
  var batal = o.status === 'Batal';
  return {
    TOKO_NAMA: toko.nama,
    TOKO_ALAMAT: toko.alamat,
    TOKO_WA: toko.wa,
    NOTA: o.id,
    TANGGAL: o.tanggal,
    JAM: o.jam,
    KASIR: o.kasir,
    PELANGGAN: o.pelanggan || 'Umum',
    ITEM: o.items.map(function (i) {
      return {
        NAMA: i.nama,
        VARIAN: i.varian || '',
        QTY: i.qty,
        SATUAN: i.satuan || 'pcs',
        HARGA: i.harga,
        SUB: i.qty * i.harga
      };
    }),
    JUMLAH_ITEM: o.items.length,
    SUBTOTAL: o.subtotal,
    DISKON: o.diskon || 0,
    PAJAK: o.pajak || 0,
    TOTAL: o.total,
    METODE: o.metode || 'Tunai',
    DITERIMA: o.diterima || o.total,
    KEMBALI: o.kembalian || 0,
    STATUS: batal ? 'DIBATALKAN' : tempo ? 'TEMPO' : 'LUNAS',
    LUNAS: !tempo && !batal ? 'YA' : '',
    TEMPO: tempo && !batal ? 'YA' : '',
    BATAL: batal ? 'YA' : '',
    URL_VERIFIKASI: o.urlVerifikasi || '',
    CATATAN: o.catatan || ''
  };
}
```

---

## 🛠️ Integrasi Backend (`Kode.gs`)

Tambahkan penanganan aksi printer pada router `doPost`:

```javascript
if (/^(struk|printer)\./.test(action)) {
  return jsonOut_(stAksi_(action, data, {
    nama: user.Nama,
    owner: user.Role === 'OWNER' || user.Role === 'SA'
  }));
}
```

### Rute API yang Disediakan:
- `struk.list`: Daftar template aktif untuk kasir.
- `printer.get`: Pengaturan printer bawaan toko.
- `struk.semua`, `struk.detail`, `struk.simpan`: Manajemen template oleh Owner.
- `struk.reset`, `struk.pulihkan`, `struk.duplikat`: Manajemen versi template.
- `printer.simpan`: Menyimpan konfigurasi default printer toko.
- `verifikasi`: Endpoint publik validasi keaslian QR struk.

---

## 💻 Integrasi Frontend

Muat pustaka pendukung di `index.html`:

```html
<script defer src="https://cdn.jsdelivr.net/npm/qrcode-generator@2.0.4/dist/qrcode.js"></script>
<script defer src="js/struk-engine.js"></script>
<script defer src="js/struk-printer.js"></script>
<script defer src="js/struk-ui.js"></script>
```

Inisialisasi dan panggil dialog pratinjau saat transaksi selesai disimpan:

```javascript
// Setelah login / bootstrap aplikasi
StrukPrinter.pasang({
  templates: boot.struk.templates,
  server: boot.struk.printer,
  logoUrl: 'URL_LOGO_TOKO',
  appUrl: window.location.origin
});

// Panggil pratinjau cetak setelah simpan transaksi
StrukUI.pratinjau({
  jenis: 'STRUK',
  data: dataStruk(transaksi, infoToko),
  nomor: transaksi.id,
  waNomor: transaksi.pelangganWa,
  setelahSimpan: true
});
```
