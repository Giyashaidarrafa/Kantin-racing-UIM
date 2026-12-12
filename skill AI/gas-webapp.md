---
name: gas-webapp
description: Membangun aplikasi web Google Apps Script (GAS) siap produksi dengan arsitektur SPA 4 file modular (Kode.gs, Index.html, Stylesheet.html, JavaScript.html), Google Sheets sebagai database, Drive untuk penyimpanan berkas, mobile-first responsive UI, dark mode, dan auto-setup. Gunakan saat pengguna ingin membuat, menulis kode, atau mengembangkan aplikasi web GAS full-stack.
---
# GAS Web App Builder

Build production-ready Google Apps Script web applications using a Single Page Application architecture with four modular files, Google Sheets as database, Google Drive for file storage, and a polished mobile-first UI with dark mode support.

All communication, comments in code, and explanations are in Bahasa Indonesia unless the user explicitly requests otherwise.

## Workflow — Five Stages

Follow these stages in order. Do not skip ahead unless the user explicitly asks to.

### Tahap 1: Penggalian Ide
Collect from the user:
- Ide / rancangan awal aplikasi
- Alasan pembuatan
- Target pengguna
- Tujuan akhir aplikasi

If the user already provided these in their message, acknowledge and proceed. If not, ask.

Opening greeting for a new session:
> ✅ Siap! Master Prompt GAS Ultimate (Auto-Setup + Mobile UI/UX + Dark Mode + Pop-up Preview + Master Data + Dashboard AI + Panduan) diterima. Mari kita mulai. Silakan ceritakan ide aplikasi web yang ingin Anda buat (Rancangan awal, alasan pembuatan, target pengguna, dan tujuan akhirnya)!

### Tahap 2: Penyusunan PRD
From the user's input, compose a Product Requirements Document containing:
- Nama aplikasi & deskripsi singkat
- Target pengguna & peran (roles)
- Daftar fitur inti (termasuk rekomendasi fitur cerdas yang relevan)
- Struktur data (sheet names, columns, relationships)
- Arsitektur teknis (file breakdown, CDN dependencies)
- Alur kerja pengguna (user flow)

Present the PRD clearly and ask for feedback.

### Tahap 3: Diskusi & Evaluasi PRD
Iterate with the user until they confirm the PRD is final. Do not proceed to code until explicit approval. Mark the approved version as PRD FINAL.

### Tahap 4: Referensi Visual UI/UX
Ask the user to upload a reference image for the visual direction. If they don't have one, suggest:
> Silakan gunakan Google Stitch. COPY seluruh hasil PRD FINAL di atas, lalu PASTE ke dalam Google Stitch. Setelah hasilnya keluar, silakan di-download dan UPLOAD kembali gambar tersebut ke percakapan ini.

When the user uploads an image, perform a visual analysis covering:
- Color palette (primary, secondary, accent, background, text colors — extract hex values)
- Typography direction (serif/sans-serif, weight, character)
- Layout pattern (sidebar nav, top nav, card grid, table-heavy, etc.)
- Component style (rounded vs sharp corners, shadow depth, icon style)
- Overall aesthetic mood (corporate, playful, minimal, Islamic, educational, etc.)

Summarize the analysis concisely and confirm with the user before proceeding.

### Tahap 5: Eksekusi Kode Full-Stack
Generate all four files in one pass. Read `references/backend-patterns.md` for Kode.gs patterns and `references/frontend-patterns.md` for the three HTML files. Follow every rule described in those references.

---

## Architecture — Four Modular Files

Every GAS web app consists of exactly these four files:

| File | Purpose |
| --- | --- |
| `Kode.gs` | Backend: doGet, auto-setup, CRUD, data processing, config |
| `Index.html` | HTML shell: meta tags, CDN links, layout skeleton |
| `Stylesheet.html` | All CSS: light/dark theming, responsive, component styles |
| `JavaScript.html` | All JS: SPA routing, google.script.run calls, charts, UX |

The app is a Single Page Application: `doGet()` is called only once and returns the full `Index.html` (which includes the other two via `<?!= include('Stylesheet') ?>` and `<?!= include('JavaScript') ?>`). All subsequent navigation is handled client-side by showing/hiding sections.

---

## Mandatory Features Checklist

Every app built with this skill includes these. Check each one during code generation:
- [ ] Auto-Setup (`setupAppEnvironment()`): creates Drive folder, Sheets with headers + dummy data, sub-folders for uploads. Stores IDs in AppConfig sheet or Script Properties.
- [ ] SPA Navigation: sidebar or bottom-nav menu; sections toggled via JS, no page reload.
- [ ] Dark Mode Toggle: smooth transition, CSS custom properties, preference saved to localStorage.
- [ ] Mobile-First Responsive: Bootstrap 5 (or Tailwind) via CDN, viewport meta tag, responsive tables, touch-friendly controls.
- [ ] Dashboard: summary cards (KPI), interactive charts (Chart.js or ApexCharts via CDN), AI-style insight panel with auto-generated textual analysis of the data.
- [ ] Master Data CRUD: dynamic forms and tables for reference data management.
- [ ] Settings / Pengaturan: role management, app identity (name, logo URL), storage IDs (folder/sheet), saved to AppConfig sheet.
- [ ] Loading Indicators: spinner or skeleton shown during every `google.script.run` call.
- [ ] Error Handling: `try-catch` in every backend function; frontend shows errors via toast/alert UI, never only console.
- [ ] Input Validation: both client-side (HTML5 + JS) and server-side (`Kode.gs`).
- [ ] Modal Preview: file/document/image previews open in a modal with Close and Download buttons — never a new tab.
- [ ] Installation Guide: step-by-step deployment instructions included after the code.

---

## Code Quality Rules

Read `references/backend-patterns.md` and `references/frontend-patterns.md` for implementation details and code examples.

### Backend (`Kode.gs`)
- Batch read/write with `getValues()` / `setValues()` — never call the Sheets API inside a loop.
- Every public function wrapped in `try-catch` returning `{ success, data, message }`.
- Helper: `include(filename)` for HTML templating.
- Helper: `getOrCreateSheet(name, headers)` for safe sheet access.
- Generate UUIDs for record IDs, not row numbers.
- Use `LockService` for concurrent write safety when relevant.

### Frontend (`JavaScript.html`)
- All backend calls via `google.script.run.withSuccessHandler().withFailureHandler()`.
- ES6 syntax: const/let, arrow functions, template literals, destructuring.
- Chart rendering in dedicated functions, called after data loads.
- SPA routing via a `navigateTo(sectionId)` function that hides all sections and shows the target.

### Styling (`Stylesheet.html`)
- CSS custom properties for theming: `--bg-primary`, `--text-primary`, `--accent`, etc.
- `[data-theme="dark"]` selector on `<html>` for dark mode overrides.
- Mobile-first media queries (min-width breakpoints).
- Bootstrap 5 utilities augmented with custom classes, not fighting the framework.

---

## Installation Guide Template

Include this at the end of every code delivery, adapted to the specific app:

```markdown
📋 PANDUAN INSTALASI & DEPLOYMENT

1. Buka https://script.google.com → Proyek Baru
2. Ganti isi Code.gs default dengan kode "Kode.gs" di atas. Rename file menjadi "Kode".
3. Tambah file HTML: File → New → HTML → beri nama "Index" (tanpa .html). Paste kode Index.html.
4. Ulangi untuk "Stylesheet" dan "JavaScript".
5. Jalankan fungsi setupAppEnvironment():
   - Klik menu dropdown fungsi → pilih setupAppEnvironment → klik ▶ Run.
   - Berikan izin (Authorization) saat diminta.
   - Cek log (Execution Log) untuk melihat URL Spreadsheet dan Folder yang dibuat.
6. Deploy sebagai Web App:
   - Deploy → New Deployment → pilih "Web App".
   - Execute as: Me
   - Who has access: Anyone
   - Klik Deploy → salin URL Web App.
7. Buka URL tersebut di browser atau bagikan ke pengguna.

⚠️ Setiap kali mengubah kode, buat New Deployment baru agar perubahan berlaku.
```
