---
name: ui-ux-pro-max
description: Searchable database of UI/UX design rules with priority-based recommendations (styles, color palettes, font pairings, product reasoning, UX guidelines, icons, GSAP motion, and charts across technology stacks). Gunakan saat merancang UI/UX, memilih warna/tipografi, mengaudit aksesibilitas/kontras, dan menyusun antarmuka modern.
---
# UI/UX Pro Max - Design Intelligence

Database aturan desain UI/UX berbasis prioritas dan sistem rekomendasi terstruktur: mencakup gaya visual, palet warna, tipografi, pola interaksi, aksesibilitas, dan panduan implementasi untuk berbagai framework dan tech stack.

## Kapan Menggunakan Skill Ini

Gunakan skill ini ketika tugas mencakup:
- Keputusan desain visual, layout, dan struktur komponen UI.
- Pemilihan palet warna semantik, kontras gelap/terang, dan kombinasi tipografi.
- Evaluasi atau review antarmuka terkait standar UX, aksesibilitas (WCAG AA), dan konsistensi mobile.
- Implementasi navigasi, mikro-interaksi, transisi animasi, dan performa visual antarmuka.

Lewati skill ini untuk pekerjaan murni backend, query basis data, konfigurasi DevOps/server, atau skrip tanpa elemen visual.

---

## 10 Kategori Aturan Berdasarkan Prioritas

Ikuti prioritas 1 → 10 saat mengambil keputusan atau melakukan audit antarmuka:

| No | Kategori | Tingkat Urgensi | Fokus Pemeriksaan Wajib | Anti-Pattern (Wajib Dihindari) |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **Accessibility** | CRITICAL | Kontras teks min. 4.5:1, Alt text, Navigasi keyboard, `aria-label` | Menghapus focus ring (`outline: none`), tombol ikon tanpa label |
| **2** | **Touch & Interaction** | CRITICAL | Ukuran target sentuh min. 44x44px, jarak antar tombol ≥8px, feedback visual aktif | Tombol hanya bereaksi saat hover, state berubah tanpa transisi |
| **3** | **Performance** | HIGH | Gambar WebP/AVIF, lazy loading, jaga CLS < 0.1 | Layout bergeser (CLS tinggi), reflow DOM berulang |
| **4** | **Style Selection** | HIGH | Keselarasan gaya sesuai tipe produk, ikon SVG konsisten | Mencampur gaya flat dan skeumorfik secara acak, emoji sebagai ikon |
| **5** | **Layout & Responsive** | HIGH | Breakpoint mobile-first, meta viewport, tanpa overflow horizontal | Fixed width container dalam pixel mati, zoom browser dinonaktifkan |
| **6** | **Typography & Color** | MEDIUM | Body text min. 16px, line-height 1.5, token variabel warna semantik | Teks body < 12px, warna abu-abu tipis di latar abu-abu |
| **7** | **Animation** | MEDIUM | Durasi 150–300ms, transisi `opacity` & `transform`, dukung reduced-motion | Animasi berat untuk `width`/`height`, animasi tanpa tujuan fungsional |
| **8** | **Forms & Feedback** | MEDIUM | Label eksplisit terlihat, pesan error inline tepat di bawah field | Hanya memakai placeholder tanpa label, pesan error menumpuk di atas |
| **9** | **Navigation** | HIGH | Pola tombol kembali terprediksi, mobile bottom-nav 3–5 menu | Navigasi membingungkan, link rusak, tidak ada status aktif |
| **10** | **Charts & Data** | LOW | Tooltip detail, legenda jelas, visual tidak hanya bergantung pada warna | Mengandalkan warna merah/hijau saja tanpa simbol/angka bantu |

Untuk detail penjelasan panduan UX, baca `references/quick-reference.md`. Untuk audit checklist pra-rilis aplikasi, baca `references/pro-rules.md`.

---

## Alur Kerja Rekomendasi Desain

### Langkah 1: Analisis Kebutuhan
Ekstrak dari instruksi pengguna:
- **Tipe Produk**: SaaS, e-commerce, portal akademik, dashboard operasional, formulir publik.
- **Audiens & Konteks**: Pengguna internal/ahli vs pengguna awam/publik, perangkat utama (mobile-first atau desktop).
- **Kata Kunci Nuansa**: Minimalis, korporat, playful, formal, dark-mode focused.
- **Tech Stack**: Tailwind CSS, Bootstrap, React, Vue, HTML/CSS vanilla, atau Google Apps Script (HTMLService).

### Langkah 2: Susun Sistem Desain (Design System)
Bila merancang halaman atau proyek baru, selalu tetapkan:
1. **Palet Warna Semantik**:
   - Primary, Secondary, Background, Surface, Accent/CTA, Text Primary, Text Muted, Border.
   - Sertakan kode HEX spesifik beserta status kontrasnya.
2. **Tipografi**:
   - Font family (misal: Plus Jakarta Sans, Inter, Roboto), skala ukuran (H1, H2, body, caption), dan line-height.
3. **Density & Spacing**:
   - Skala grid (4px / 8px base grid) disesuaikan dengan kepadatan data (dashboard rapat vs landing page lapang).
4. **Motion & Feedback**:
   - Efek transisi tombol, skeleton loader untuk data asinkron, dan modal overlay.

### Langkah 3: Pre-Delivery Review
Sebelum menyerahkan kode atau rekomendasi desain, lakukan validasi cepat terhadap checklist `references/pro-rules.md`:
- [ ] Ukuran tombol sentuh aman untuk mobile (≥44px).
- [ ] Status visual lengkap (Default, Hover, Active, Focus, Disabled).
- [ ] Kontras warna teks memenuhi kriteria WCAG AA.
- [ ] Bebas dari overflow horizontal pada layar kecil.
