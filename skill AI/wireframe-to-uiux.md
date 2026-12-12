---
name: wireframe-to-uiux
description: Mengubah wireframe (deskripsi teks, gambar, atau output prd-to-wireframe) menjadi prompt desain UI/UX visual beresolusi tinggi, lengkap dengan palet warna HEX, tipografi, dan komponen siap pakai untuk Google Stitch AI atau alat prototyping visual lainnya.
---
# Wireframe to UI/UX Design Prompt Generator

Skill ini mengubah wireframe (baik berupa deskripsi teks, gambar yang diunggah, maupun hasil dari skill `prd-to-wireframe`) menjadi prompt desain UI/UX visual lengkap untuk dimasukkan ke Google Stitch AI atau tools desain berbasis AI lainnya.

## Alur Kerja Skill

### Langkah 1 — Kumpulkan Informasi Desain

Sebelum menulis prompt, kumpulkan tiga hal berikut:

#### A. Sumber Wireframe
Cek apakah tersedia salah satu dari:
- Deskripsi wireframe dari percakapan (hasil skill `prd-to-wireframe`)
- File gambar wireframe yang diunggah pengguna
- PRD + daftar halaman (jika wireframe belum ada, tawarkan untuk dibuatkan terlebih dahulu)

#### B. Preferensi Visual
Tanyakan jika belum diketahui dari konteks percakapan:
> "Sebelum saya buat prompt desainnya, ada beberapa hal yang perlu saya ketahui:
> 1. Gaya desain yang diinginkan? (Modern & clean / Formal akademis / Colorful & dynamic / Minimal & corporate — atau ada referensi website yang disukai?)
> 2. Warna utama kampus/institusi/organisasi? (jika ada warna branding resmi)
> 3. Nama institusi/brand untuk ditampilkan di UI?
> Jika belum ada preferensi, saya akan gunakan palet profesional yang sesuai dengan konteks aplikasinya."

#### C. Konteks Aplikasi
Ambil dari percakapan atau dokumen:
- Jenis aplikasi (akademik, bisnis/SaaS, pemerintahan, operasional internal, dll.)
- Target pengguna utama
- Dua wajah aplikasi (portal publik vs. admin panel)

---

### Langkah 2 — Tentukan Palet Desain

Berdasarkan jenis aplikasi, pilih atau sesuaikan palet warna yang tepat dengan nilai HEX spesifik:

- **Aplikasi Akademik / Kampus**:
  - Primary: Deep Navy Blue `#1E3A5F`
  - Secondary: White `#FFFFFF`
  - Surface: Light Gray `#F5F7FA`
  - Accent: Gold/Amber `#F5A623`
  - Text: Dark `#1A1A2E`
  - Border: Subtle `#E2E8F0`

- **Aplikasi Bisnis / SaaS**:
  - Primary: Indigo `#4F46E5`
  - Secondary: White `#FFFFFF`
  - Surface: Cool Gray `#F8FAFC`
  - Accent: Emerald `#10B981`
  - Text: Slate `#1E293B`
  - Border: `#E2E8F0`

- **Aplikasi Pemerintahan / Institusi**:
  - Primary: Deep Green `#1B4332`
  - Secondary: White `#FFFFFF`
  - Surface: Warm Gray `#F9FAFB`
  - Accent: Gold `#D4A017`
  - Text: Dark `#111827`
  - Border: `#E5E7EB`

- **Aplikasi Repositori / Perpustakaan**:
  - Primary: Navy `#1E3A5F`
  - Accent: Amber `#F5A623`
  - Badges kategori: Blue `#DBEAFE` (Skripsi/Tesis), Green `#DCFCE7` (Jurnal), Purple `#F3E8FF` (Pengabdian), Orange `#FFEDD5` (Buku)

*(Jika pengguna membawa identitas visual sendiri, utamakan kode HEX dari pengguna).*

---

### Langkah 3 — Susun Prompt UI/UX

Tulis seluruh prompt final dalam **bahasa Inggris** dengan struktur:

#### Bagian 1: Project Overview & Design Identity
```text
Design a complete UI/UX for [NAMA APLIKASI].
[Deskripsi singkat aplikasi dan fungsinya — 2-3 kalimat]

## Design Identity
- Style: [Clean & modern / Formal academic / Corporate minimal / dll]
- Aesthetic: [Deskripsi nuansa — card-based, clean elevation, soft shadows, rounded borders]
- Color Palette:
  Primary: [Nama warna] [HEX]
  Background: [HEX]
  Surface: [HEX]
  Accent: [Nama warna] [HEX]
  Text primary: [HEX]
  Border/divider: [HEX]
- Typography: [Font family, misal Inter / Plus Jakarta Sans] — [alasan]
- Icons: [Gaya icon — Lucide / Heroicons outline]
- Visual language: Inspired by [referensi 2-3 platform relevan, misal Stripe, Linear, Notion]
- Corner radius: [px] for cards, [px] for buttons, [px] for inputs
- Shadow: Subtle elevation shadows (e.g., 0 2px 8px rgba(0,0,0,0.06))
- Spacing: [8px / 4px base grid system]

## Application Overview
The app has [N] main sections:
[Daftar section dengan ringkasan singkat 1 kalimat]
```

#### Bagian 2: Halaman-Halaman (Detail Visual)
Untuk setiap halaman:
```text
### [N]. [NAMA HALAMAN]
[Deskripsi layout visual umum — 1 kalimat]
- [Komponen utama 1]: [deskripsi visual spesifik — warna HEX, ukuran font, status badge, shadow, radius]
- [Komponen utama 2]: [deskripsi visual detail]
- [dst...]
```

Wajib disertakan per halaman:
- Warna tombol eksplisit (primary, secondary, danger)
- Warna status badge
- Card style & hover elevation
- Empty state visual (ilustrasi ramah + pesan panduan)
- Skeleton loading state
- Hierarki tipografi (H1/H2/body/caption)

#### Bagian 3: Global Design Requirements
Selalu akhiri dengan blok standar ini:
```text
## Global Design Requirements
- Fully responsive design: show desktop primary, indicate tablet/mobile adaptation
- Skeleton loading states for all data tables and content grids
- Toast notifications: success (green), error (red), info (blue), warning (amber)
- Empty states: friendly minimal illustration + helpful message + CTA button
- Hover states: subtle background shift or shadow elevation on interactive elements
- Focus states: visible keyboard focus ring for accessibility
- Form validation: inline error messages in red below fields
- The overall feel: [1-2 kalimat yang menggambarkan kesan visual akhir yang diinginkan]
```

---

### Langkah 4 — Sajikan Output

Sajikan balasan kepada pengguna dengan susunan:
1. **Ringkasan Palet Desain**: Tabel warna (peran warna, nama, kode HEX, dan alasan).
2. **Prompt UI/UX**: Diletakkan dalam satu blok kode Markdown lengkap siap salin.
3. **Tabel Cakupan Halaman**: Ringkasan modul/halaman yang dicakup.
4. **Petunjuk Eksekusi**: Cara memasukkan prompt ke Google Stitch AI.
5. **Langkah Lanjutan**: Arahkan pengguna untuk mengunduh hasil visual dari Stitch dan mengunggahnya kembali ke obrolan sebagai acuan styling frontend GAS (HTML/CSS/Tailwind).

---

## Standar Spesifikasi Komponen Visual

- **Top Navbar**: Height 64px, sticky, latar primary color, logo putih di kiri, teks menu putih dengan hover transparan, tombol CTA berlatar accent color rounded-full.
- **Card**: Latar putih, border-radius 12px, shadow `0 2px 8px rgba(0,0,0,0.08)`, hover elevation `0 4px 16px rgba(0,0,0,0.12)` + `translateY(-2px)`.
- **Status Badges (Pill)**:
  - Published / Aktif: Background `#DCFCE7`, Text `#166534`
  - Pending / Menunggu: Background `#FEF9C3`, Text `#854D0E`
  - Rejected / Ditolak: Background `#FEE2E2`, Text `#991B1B`
  - Draft: Background `#F1F5F9`, Text `#475569`
  - In Use / Dipinjam: Background `#DBEAFE`, Text `#1D4ED8`
- **Data Tables (Admin)**: Header uppercase 11px tracking-wider font-weight 500 berlatar surface, baris belang hover `#F8FAFC`, garis pembatas `1px #E2E8F0`, pagination bergaya pill.
- **Form Controls**: Label 14px font-weight 500, input height 40px radius 8px border `#D1D5DB`, active focus ring beraksen primary color, dropzone file bergaris putus-putus `#D1D5DB`.
- **Sidebar Admin**: Fixed 220px, warna gelap/deep navy, active state background `rgba(255,255,255,0.1)` dengan border aksen kiri 3px, logout di bagian bawah bertema merah halus.
- **Buttons**: Ukuran default 36-40px height, radius 8px. Varian: Primary (solid), Secondary (outline), Danger (merah solid `#DC2626`), Ghost (tanpa border).

---

## Checklist Validasi Output

- Palet warna lengkap dengan kode HEX spesifik.
- Font family dan library ikon disebutkan jelas.
- Seluruh halaman dari wireframe terwakili dengan hierarki visual dan komponen detail.
- Global requirements (responsif, skeleton, notifikasi, empty state) tercantum.
- Prompt ditulis lengkap dalam bahasa Inggris.
