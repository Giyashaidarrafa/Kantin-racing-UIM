---
name: gas-doc-engine
description: Mesin dokumen terintegrasi untuk Google Apps Script (GAS). Memindai template Google Docs, Sheets, atau Slides dengan placeholder {{...}}, membangun form isian otomatis dari hasil pemindaian, meminta persetujuan pejabat penanda tangan (Google Auth + PIN), lalu menerbitkan dokumen resmi ber-QR dengan verifikasi publik ber-HMAC.
---
# GAS Doc Engine — Template Scanner, Form Builder & Dokumen Ber-QR

Satu mesin dokumen terintegrasi yang bisa dipasang ke aplikasi Google Apps Script (GAS) mana pun. Admin mendesain template sendiri di Google Docs, Sheets, atau Slides. Sistem memindai placeholder `{{...}}`, membangun form isian otomatis dari hasil pemindaian, meminta persetujuan pejabat penanda tangan (Google Auth + PIN), lalu menerbitkan dokumen resmi ber-QR yang dapat diverifikasi pada satu domain pusat.

Semua bahasa kode, komentar, dan antarmuka menggunakan Bahasa Indonesia. Format respons API: `{ success, data, message }`.

---

## 6 Prinsip Utama (Non-Negotiable)

1. **Template = Skema**: Placeholder adalah kontrak data antara desainer dokumen dan aplikasi. Penambahan field baru cukup dilakukan di template lalu dipindai ulang tanpa perlu mengubah kode backend.
2. **Master Tidak Pernah Disentuh**: Selalu buat salinan (`makeCopy`) terlebih dahulu sebelum memodifikasi konten. File master template tetap steril.
3. **Gaya Ikut Penanda**: Nilai pengganti mewarisi properti font, ukuran, warna, bold, italic, dan underline dari placeholder aslinya.
4. **TERBIT = Beku**: Dokumen yang telah berstatus `TERBIT` disimpan secara permanen (nomor, data isian, hash PDF, penanda tangan) dan tidak dapat diubah kembali kecuali ditarik menjadi draf baru.
5. **Server Authority**: Nomor surat, tanggal terbit, kode verifikasi, hash dokumen, dan status hanya boleh diisi oleh server; input terkait dari klien diabaikan.
6. **Pola Aditif**: Hanya menambahkan sheet bertanda `DE_*` dan endpoint router baru tanpa mengubah sheet atau data yang sudah ada di aplikasi induk.

---

## 🔤 Spesifikasi Placeholder

Format dasar: `{{ KUNCI }}`, `{{ KUNCI | pengubah }}`, `{{ #BLOK }}...{{ /BLOK }}`, `{{ ?SYARAT }}...{{ /SYARAT }}`.

### Kategori Placeholder
- **Sistem** (diisi server saat terbit): `{{NOMOR}}`, `{{TANGGAL}}`, `{{TAHUN}}`, `{{BULAN_ROMAWI}}`
- **Institusi** (diambil dari AppConfig): `{{INSTITUSI_NAMA}}`, `{{INSTITUSI_ALAMAT}}`, `{{LOGO}}`
- **Baku** (standar persuratan): `{{PERIHAL}}`, `{{TUJUAN}}`, `{{ISI}}`, `{{LAMPIRAN}}`, `{{TEMBUSAN}}`
- **Pejabat / Penanda Tangan**: `{{NAMA_PEJABAT_n}}`, `{{JABATAN_n}}`, `{{NIP_n}}`, `{{TTD_n}}`, `{{QR_n}}` (akhiran `_n` menunjukkan urutan slot)
- **Verifikasi**: `{{QR}}`, `{{KODE_VERIFIKASI}}`, `{{URL_VERIFIKASI}}`
- **Kustom**: Field bebas yang diisi oleh operator, tipe form ditebak otomatis dari namanya.

### Pengubah (Modifiers)
- `|kapital`, `|kecil`, `|judul`
- `|rupiah` (`Rp1.500.000`), `|ribuan`, `|terbilang` / `|terbilang:rupiah`
- `|tanggal:dd/MM/yyyy`
- `|bawaan:Teks Default` (cadangan jika nilai kosong)

---

## 🗄️ Model Data (Sheet `DE_*`)

- **`DE_Template`**: `id`, `kode`, `nama`, `modul`, `engine` (docs/sheets/slides), `fileId`, `bidang` (JSON), `slotTtd` (JSON), `keluaran`, `qrPerPenandatangan`, `versi`, `aktif`, `diperbarui`
- **`DE_Template_Versi`**: `templateId`, `versi`, `fileIdSalinan`, `bidang`, `slotTtd`, `dibuat`, `oleh`
- **`DE_Pejabat`**: `id`, `nama`, `gelar`, `nip`, `jabatan`, `email`, `pinHash`, `pinSalt`, `spesimenId`, `stempelId`, `mulai`, `selesai`, `aktif`
- **`DE_Dokumen`**: `id`, `templateId`, `versi`, `nomor`, `status` (`DRAF` | `MENUNGGU_TTD` | `TERBIT` | `DITARIK`), `dataIsian` (JSON), `penandatangan` (JSON), `kodeVerifikasi`, `hashPdf`, `berkas` (JSON), `dibuat`, `terbit`, `oleh`
- **`DE_Persetujuan`**: `dokumenId`, `slot`, `pejabatId`, `status`, `catatan`, `metode` (`GOOGLE+PIN` | `BYPASS`), `waktu`
- **`DE_Antrean`**: `jobId`, `jenis`, `templateId`, `sumber`, `baris`, `status`, `berkasId`, `galat`, `percobaan`
- **`DE_Nomor`**: `kode`, `format`, `tahun`, `urut`

---

## 🛠️ Modul Backend Inti

1. **`DE_Setup.gs`**: Fungsi migrasi idempoten `DE_MIGRASI()` untuk membuat sheet dan header `DE_*`.
2. **`DE_Template.gs`**: Pemindai teks template (`dePindaiTeks`), inferensi tipe field, dan pembangun skema form (`deSusunSkema`).
3. **`DE_Render.gs`**:
   - Engine Google Docs: Penggantian teks aman (`findText` → `deleteText` → `insertText`), penyisipan naskah berparagraf rata kanan-kiri (`deSisipNaskahDocs_`), dan baris tabel dinamis (`deBarisBerulangDocs_`).
   - Engine Google Sheets: Pemrosesan cell dan kalkulasi formula.
   - Engine Google Slides: Penggantian shape dan penyisipan gambar sertifikat.
   - Ekspor: Konversi output ke PDF, XLSX, DOCX, atau PNG.
4. **`DE_Ttd.gs`**:
   - Manajemen slot penanda tangan berurutan atau paralel.
   - Otorisasi penandatanganan via Google Auth + verifikasi PIN 6 digit (proteksi lockout 15 menit setelah 5x gagal).
   - Fitur bypass Superadmin dengan alasan wajib yang tercatat di audit log.
   - Hash integritas dokumen: SHA-256 dari byte PDF final untuk deteksi manipulasi file.
5. **`DE_QrLib.gs` & Verifikasi**:
   - Pembuatan QR code mandiri berbasis kode verifikasi 20 karakter acak.
   - Integrasi pelaporan verifikasi pusat (`deLaporPusat`) ber-HMAC SHA-256.
