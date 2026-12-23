# Product Requirements Document (PRD)

## Sistem Informasi Pemesanan Kantin Kampus — Kantin racing UIM

**Status:** Rancangan awal  
**Platform yang direkomendasikan:** Google Apps Script, Google Sheets, dan Google Drive  
**Pengguna utama:** Mahasiswa, dosen/staf, pedagang kantin, dan admin

## 1. Ringkasan Eksekutif

Kantin racing UIM adalah aplikasi web untuk membantu civitas kampus melihat menu kantin, membuat pesanan sebelum datang, dan memantau status pesanan. Pedagang dapat mengelola menu dan memproses pesanan melalui satu panel, sementara admin dapat mengelola akses serta memantau aktivitas dan ringkasan penjualan.

Versi awal menggunakan Google Sheets sebagai penyimpanan data, Google Drive untuk foto menu, dan Google Apps Script sebagai backend. Pembayaran dicatat oleh pedagang dan dilakukan saat pengambilan pesanan. Integrasi payment gateway tidak termasuk dalam rilis awal.

## 2. Tujuan Produk & Nilai Bisnis

### Tujuan

- Memudahkan civitas kampus menemukan menu dan memesan makanan/minuman.
- Mengurangi antrean dan kesalahan pencatatan pesanan di kantin.
- Membantu pedagang mengatur ketersediaan menu serta memprioritaskan pesanan masuk.
- Memberikan admin ringkasan transaksi dan aktivitas kantin.

### Nilai yang diharapkan

- Pemesan mengetahui harga, ketersediaan, dan status pesanan sebelum mengambilnya.
- Pedagang menerima rincian pesanan yang terstruktur, termasuk jumlah dan catatan.
- Admin memperoleh data pesanan dan penjualan yang dapat difilter dan diekspor.

### Indikator keberhasilan awal

- Pemesan dapat menyelesaikan alur pesan tanpa bantuan pedagang.
- Pedagang dapat melihat dan memperbarui status pesanan dari perangkat mobile.
- Setiap pesanan memiliki rincian item, jumlah, harga saat pemesanan, total, dan status pembayaran.
- Admin dapat memfilter laporan berdasarkan periode dan mengekspornya.

## 3. Pengguna Target & Matriks Hak Akses

| Fitur | Pemesan (mahasiswa/dosen/staf) | Pedagang | Admin |
|---|---:|---:|---:|
| Melihat menu dan ketersediaan | Ya | Ya | Ya |
| Membuat pesanan dan melihat pesanan sendiri | Ya | Tidak | Ya |
| Melihat pesanan yang masuk | Tidak | Pesanan kantinnya | Semua |
| Menambah/mengubah menu | Tidak | Menu kantinnya | Semua |
| Mengubah status pesanan | Tidak | Pesanan kantinnya | Semua |
| Melihat dashboard dan laporan seluruh kantin | Tidak | Ringkasan kantinnya | Ya |
| Mengelola akun dan peran | Tidak | Tidak | Ya |

### Aturan akses

- Pengguna masuk menggunakan email dan password yang dibuat oleh admin; password sementara wajib diganti saat login pertama.
- Admin menetapkan peran, password sementara, dan hubungan pedagang dengan kantin.
- Pedagang hanya dapat mengelola menu dan pesanan milik kantinnya.
- Pemesan hanya dapat melihat rincian pesanan miliknya.
- Aksi penting seperti perubahan status pesanan dan pembayaran mencatat waktu serta pengguna yang melakukan perubahan.

## 4. Arsitektur Data & Integrasi Google Workspace

### Google Sheets

Setiap entitas disimpan pada sheet tersendiri. ID dibuat unik dan stabil; data transaksi tidak dihapus permanen melalui antarmuka aplikasi.

| Sheet | Kolom inti |
|---|---|
| `Pengguna` | `user_id`, `email`, `nama`, `peran`, `kantin_id` (opsional), `aktif`, `dibuat_pada` |
| `Kantin` | `kantin_id`, `nama_kantin`, `lokasi`, `jam_operasional`, `aktif` |
| `Menu` | `menu_id`, `kantin_id`, `nama`, `deskripsi`, `kategori`, `harga`, `foto_drive_id` (opsional), `tersedia`, `diperbarui_pada` |
| `Pesanan` | `pesanan_id`, `kode_pesanan`, `user_id`, `kantin_id`, `dibuat_pada`, `waktu_pengambilan`, `subtotal`, `total`, `status_pesanan`, `status_pembayaran`, `catatan`, `diperbarui_pada` |
| `DetailPesanan` | `detail_id`, `pesanan_id`, `menu_id`, `nama_menu_saat_pesan`, `jumlah`, `harga_saat_pesan`, `subtotal_item`, `catatan_item` |
| `LogAktivitas` | `log_id`, `waktu`, `user_id`, `aksi`, `entitas`, `entitas_id`, `keterangan_ringkas` |

Harga dan nama menu disalin ke `DetailPesanan` ketika pesanan dibuat agar riwayat transaksi tetap benar jika menu kemudian diubah.

### Google Drive dan notifikasi

- Foto menu disimpan dalam folder Drive khusus aplikasi. Akses foto mengikuti kebijakan berbagi yang ditetapkan kampus.
- Email dapat digunakan untuk konfirmasi pembuatan pesanan dan perubahan status penting. Notifikasi email harus gagal secara jelas/logged tanpa menghilangkan atau menggandakan pesanan.
- PDF laporan dapat dihasilkan saat diminta admin. Dokumen operasional pesanan tidak memerlukan PDF.
- Bukti pembayaran tidak disimpan pada rilis awal karena pembayaran dilakukan saat pengambilan dan dicatat manual.

### Status transaksi

- Status pesanan: `Menunggu konfirmasi`, `Diterima`, `Diproses`, `Siap diambil`, `Selesai`, `Ditolak`, `Dibatalkan`.
- Status pembayaran: `Belum dibayar`, `Lunas`, `Dikembalikan` (bila pembatalan setelah pembayaran memang diizinkan).
- Perubahan status harus mengikuti alur yang diizinkan. Pesanan yang sudah selesai atau ditolak tidak dapat diproses kembali tanpa tindakan admin yang tercatat.
- Pemesan hanya dapat mengonfirmasi pesanan miliknya setelah berstatus `Siap diambil`; konfirmasi mengubah status menjadi `Selesai` dan pembayaran menjadi `Lunas`.

## 5. Persyaratan Fungsional

### 5.1 Katalog menu

- Menampilkan menu aktif beserta nama, harga, kategori, deskripsi, foto opsional, dan status ketersediaan.
- Menyediakan pencarian dan filter kategori/kantin.
- Menu yang tidak tersedia tidak dapat ditambahkan ke pesanan baru.
- Pedagang dapat menandai menu tersedia/tidak tersedia dan memperbarui informasi menu.

### 5.2 Pembuatan pesanan

- Pemesan memilih kantin, menu, jumlah, dan catatan opsional.
- Aplikasi menampilkan ringkasan item dan total sebelum pesanan dikirim.
- Aplikasi memvalidasi jumlah positif, menu aktif/tersedia, harga valid, dan waktu pengambilan yang masih memungkinkan.
- Harga yang digunakan adalah harga saat pesanan dikonfirmasi server, bukan nilai yang dikirim dari browser.
- Pesanan dibuat satu kali meskipun terjadi pengiriman ulang akibat koneksi lambat; aplikasi mencegah duplikasi melalui token permintaan/validasi idempotensi.
- Setelah berhasil, pemesan menerima kode pesanan dan dapat melihat statusnya.

### 5.3 Pemrosesan pesanan

- Pedagang melihat antrean pesanan berdasarkan waktu dan status.
- Pedagang menerima atau menolak pesanan, memperbarui status proses, serta mencatat pembayaran saat transaksi diselesaikan.
- Pemesan dapat mengonfirmasi penerimaan pesanan yang berstatus `Siap diambil`; pesanan kemudian tampil di riwayat sebagai `Selesai`.
- Pemesan dapat membatalkan pesanan hanya selama status dan kebijakan kantin mengizinkan.
- Perubahan status ditampilkan kepada pemesan; notifikasi email dapat dikirim jika tersedia.

### 5.4 Dashboard dan laporan

- Dashboard admin menampilkan kartu ringkasan pesanan hari ini, pesanan aktif, penjualan tercatat, dan menu terlaris; grafik tren penjualan serta distribusi status pesanan; aktivitas terbaru; dan akses cepat ke pesanan, menu, serta laporan.
- Dashboard pedagang menonjolkan antrean pesanan baru/aktif, pesanan siap diambil, ringkasan penjualan kantinnya, ketersediaan menu, dan aksi cepat untuk memperbarui menu atau status pesanan.
- Beranda pemesan berfokus pada katalog kantin dan menu, pencarian/filter, keranjang, serta akses yang jelas ke pesanan aktif dan riwayat; pemesan tidak ditampilkan dashboard administratif.
- Tabel laporan menyediakan filter periode, kantin, status pesanan, dan status pembayaran serta pencarian kode pesanan.
- Admin dapat mengunduh laporan dalam format spreadsheet yang kompatibel dengan Excel dan PDF.
- Nilai laporan hanya menghitung pesanan sesuai definisi status transaksi yang disepakati; pesanan ditolak/dibatalkan tidak dihitung sebagai penjualan.

### 5.5 Pengelolaan akun

- Admin dapat menambah/mengaktifkan/menonaktifkan pengguna dan menetapkan peran.
- Akses diperiksa di sisi server untuk setiap operasi, bukan hanya dengan menyembunyikan tombol pada antarmuka.
- Aplikasi menolak akses yang tidak terautentikasi, tidak aktif, atau tidak memiliki izin, dan mencatat kegagalan akses yang relevan.

## 6. Batasan Teknis & Mitigasi Kuota GAS

- Google Sheets digunakan untuk tahap awal dengan volume rendah hingga menengah; sistem perlu dievaluasi ulang jika volume transaksi, jumlah kantin, atau kebutuhan akses serentak meningkat.
- Batas Apps Script dan kuota Google Workspace dapat berubah menurut jenis akun dan kebijakan Google. Rancang setiap eksekusi agar singkat dan jauh di bawah batas eksekusi per permintaan (umumnya hingga 6 menit).
- Baca dan tulis data secara batch, hindari pemanggilan Spreadsheet berulang untuk setiap baris, serta muat hanya kolom dan rentang yang diperlukan.
- Cache data katalog yang relatif stabil dan hapus/perbarui cache ketika menu berubah. Data pesanan dan pembayaran harus dibaca dari sumber terkini.
- Gunakan `LockService` secara singkat untuk operasi kritis seperti pembuatan kode pesanan dan perubahan data yang berpotensi bertabrakan.
- Validasi tipe, panjang, jumlah item, dan ukuran payload di server; jangan mempercayai nilai harga, peran, atau total dari browser.
- Hindari mengirim seluruh riwayat transaksi ke klien. Gunakan filter tanggal dan paginasi/kelompok data untuk laporan.
- Simpan konfigurasi sensitif di Script Properties, bukan di HTML, JavaScript klien, atau sheet yang dapat diakses pengguna.
- Pantau kuota email, eksekusi, dan akses Spreadsheet. Kegagalan layanan harus ditampilkan sebagai kegagalan, bukan sebagai konfirmasi transaksi berhasil.

## 7. Spesifikasi Tampilan & Antarmuka (UI/UX)

### Arah visual berdasarkan referensi

- Gunakan referensi gambar `refrensi dashboard.png` sebagai acuan hierarki dan suasana: dashboard operasional bernuansa gelap, sidebar navigasi, header, kartu metrik, grafik, aktivitas terbaru, dan aksi cepat.
- Adaptasikan pola tersebut untuk operasional kantin; jangan menyalin logo, nama organisasi, foto, teks, atau menu HR dari gambar. Gunakan identitas Kantin racing UIM dan konten pemesanan kantin.
- Dashboard admin desktop: sidebar kiri berisi Dashboard, Pesanan, Menu, Laporan, Pengguna, dan Pengaturan. Header berisi pencarian, notifikasi, serta profil. Area utama menampilkan pengumuman/promosi singkat, panel sambutan dan status operasional, kartu KPI, grafik, aktivitas pesanan, dan aksi cepat.
- Urutan konten admin: kartu KPI (pesanan hari ini, pesanan aktif, penjualan, menu terlaris), grafik tren penjualan dan status pesanan, lalu aktivitas terbaru, menu terlaris, dan akses cepat. Gunakan filter periode yang terlihat dan konsisten.
- Dashboard pedagang memakai pola visual serupa dengan menu yang lebih ringkas: pesanan baru/aktif, status siap diambil, ketersediaan menu, dan tombol aksi pemrosesan. Beranda pemesan tetap berorientasi pada katalog dan proses pemesanan, bukan menampilkan panel administratif.

### Sistem desain

- Nuansa: minimalis modern, dashboard operasional, mobile-first. Latar gelap biru-navy dengan kartu berlapis, aksen biru terang, dan aksen hijau untuk indikator positif; hindari glow/gradien berlebihan agar informasi tetap terbaca.
- Palet awal: latar utama `#071B36`, sidebar `#0B2345`, permukaan/kartu `#102D54`, permukaan sekunder `#163861`, biru utama `#3B82F6`, aksen hijau `#22C55E`, aksen amber `#F59E0B`, teks utama `#F8FAFC`, teks sekunder `#C2D0E2`, dan garis/border `#29476B`. Status selalu disertai teks atau ikon, bukan warna saja. Verifikasi kontras akhir terhadap WCAG AA sebelum rilis.
- Tipografi: gunakan Inter atau Roboto dengan fallback sans-serif; teks isi minimal 16 px, judul bagian 20–24 px, judul halaman 28–32 px, dan label ringkas tidak kurang dari 12 px. Jaga hierarki dan line-height agar tabel serta kartu mudah dipindai.
- Gunakan ikon SVG dengan gaya konsisten dan label yang jelas. Foto menu harus relevan, terkompresi, memiliki teks alternatif, dan tidak menggeser layout saat dimuat.

### Responsivitas, aksesibilitas, dan interaksi

- Pada desktop, sidebar tetap terlihat dan konten dashboard memakai grid responsif. Pada layar ponsel, sidebar berubah menjadi drawer atau navigasi bawah 3–5 menu; grafik dan kartu ditumpuk, tabel beralih ke daftar ringkas atau gulir horizontal yang terkontrol tanpa membuat seluruh halaman overflow.
- Target sentuh minimal 44 × 44 px dengan jarak setidaknya 8 px. Semua kontrol dapat dioperasikan dengan keyboard, memiliki focus state yang terlihat, label aksesibel, dan kontras teks yang memenuhi WCAG AA.
- Grafik memiliki judul, legenda, label/tooltip, dan ringkasan angka sehingga informasi tidak hanya disampaikan melalui warna.
- Tampilkan state loading/skeleton, kosong, berhasil, dan gagal. Form memiliki label terlihat serta validasi dan pesan kesalahan langsung dekat dengan field terkait.
- Transisi sederhana 150–300 ms untuk feedback; hormati preferensi reduced motion. Hindari animasi dekoratif berat dan optimalkan gambar untuk menjaga layout stabil.

## 8. Rencana Deployment & Tahapan Pengujian

### Deployment

1. Buat spreadsheet database dan folder Drive khusus aplikasi dengan akses terbatas.
2. Siapkan Apps Script sebagai backend dan antarmuka web responsif.
3. Konfigurasikan Script Properties, akun admin awal, izin Drive, dan kebijakan notifikasi.
4. Deploy sebagai Web App yang berjalan sebagai pemilik aplikasi dan membatasi akses ke akun/domain Google kampus.
5. Uji ketersediaan identitas email pengguna dan pembatasan akses pada akun kampus sebelum peluncuran; perilaku identitas dapat bergantung pada konfigurasi domain dan deployment.
6. Uji coba dengan satu kantin dan kelompok pengguna terbatas, lalu perluas setelah persetujuan pengelola.
7. Tetapkan pemilik operasional untuk pengelolaan pengguna, backup spreadsheet, dan penanganan kegagalan.

### Pengujian penerimaan

- Pengguna tanpa akses tidak dapat membuka data atau menjalankan aksi aplikasi.
- Pemesan dapat membuat pesanan valid dan menerima kode pesanan yang dapat dilacak.
- Pesanan tidak dapat dibuat dengan menu tidak tersedia, jumlah tidak valid, atau harga yang dimanipulasi dari klien.
- Pengiriman ulang permintaan tidak membuat pesanan ganda.
- Pedagang hanya dapat melihat/mengelola kantinnya sendiri; admin dapat mengelola seluruh kantin.
- Perubahan status mengikuti alur yang diizinkan dan terlihat pada akun pemesan.
- Nilai total, ringkasan dashboard, filter laporan, serta ekspor spreadsheet/PDF sesuai dengan data transaksi.
- Tampilan dan alur utama dapat digunakan pada ponsel maupun desktop.
- Kegagalan notifikasi tidak membuat pesanan hilang, berubah menjadi sukses palsu, atau tersimpan ganda.
- Uji beban dasar dilakukan dengan volume dan jumlah pengguna serentak yang mewakili uji coba kampus; batas kapasitas aktual ditentukan dari hasil pengukuran.

---
🎨 **Tahapan Khusus: Penentuan Visual UI/UX**
1. Unggah Referensi: Silakan unggah referensi tangkapan layar, warna, dan gaya antarmuka yang diinginkan.
2. Jika Belum Ada Referensi Visual:
   - Salin seluruh teks dokumen PRD Final di atas.
   - Buka Google Stitch, lalu tempelkan teks PRD ke dalamnya.
   - Unduh hasil pratinjau desain visual yang dihasilkan oleh Google Stitch.
   - Unggah gambar hasil desain tersebut ke percakapan ini untuk diimplementasikan ke dalam kode HTML/CSS.
