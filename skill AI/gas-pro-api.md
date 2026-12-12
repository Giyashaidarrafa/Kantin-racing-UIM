---
name: gas-pro-api
description: Bangun aplikasi web publik modern dengan frontend terpisah (Blogger, Vercel, Netlify, GitHub Pages, WordPress) dan Google Apps Script (GAS) sebagai backend REST API JSON murni tanpa iframe, tanpa google.script.run, dan bebas masalah CORS.
---
# GAS-PRO-API: Frontend Terpisah + GAS sebagai Pure REST API

Vanilla JS • Multi-Platform • No iFrame • No Auth

Bangun aplikasi web publik modern dengan frontend di platform pilihan dan Google Apps Script (GAS) sebagai backend JSON API murni. Tidak ada iframe, tidak ada `google.script.run`, tidak ada `HtmlService`.

Semua komunikasi, komentar kode, dan penjelasan dalam Bahasa Indonesia kecuali diminta sebaliknya oleh pengguna.

---

## 🏗️ Arsitektur Sistem

```text
┌─────────────────────────────────────────────────────┐
│  FRONTEND (Platform Pilihan)                        │
│  Blogger / Vercel / Netlify / GitHub Pages / WP     │
│                                                     │
│  index.html  →  style.css  →  app.js               │
│  (3 file terpisah atau inline dalam 1 file)         │
│                                                     │
│  fetch(GAS_URL, { method, body })                   │
│       ↓ HTTP Request (JSON)                         │
└─────────────────────────────────────────────────────┘
                      ↕ CORS-safe fetch
┌─────────────────────────────────────────────────────┐
│  BACKEND: Google Apps Script                        │
│  Kode.gs (pure REST API)                            │
│                                                     │
│  doGet(e)  → return JSON (data publik)              │
│  doPost(e) → terima JSON → proses → return JSON     │
│                                                     │
│  Google Sheets / Drive / Gmail / CacheService       │
└─────────────────────────────────────────────────────┘
```

### Perbedaan Utama vs GAS Web App (iFrame)

| Aspek | GAS Web App (iFrame) | GAS-PRO-API (Ini) |
| :--- | :--- | :--- |
| **Frontend Host** | GAS HtmlService | Blogger / Vercel / Netlify / GitHub Pages / WP |
| **Komunikasi** | `google.script.run` | `fetch()` HTTP standard |
| **Backend Output** | HTML | JSON murni (`ContentService`) |
| **SEO** | ❌ Buruk / Tidak terindeks | ✅ Sempurna di host sendiri |
| **Kecepatan Muat** | Double loading (host + iframe) | Instan (native page load) |
| **Mobile UX** | Potensi scrollbar ganda | Native responsive UI |
| **Autentikasi** | Session token internal | Data publik / open submission |

---

## 🎯 Workflow — 5 Tahap Pengembangan

### Tahap 1: Penggalian Ide & Kebutuhan
Opening greeting untuk sesi baru:
> ✅ GAS-PRO-API diterima! Mari bangun aplikasi web publik dengan frontend native dan GAS sebagai backend API.
> Silakan ceritakan:
> 1. Aplikasi apa yang ingin dibuat? (katalog, formulir pendaftaran, portal informasi, landing page, dll.)
> 2. Platform frontend yang dipilih: Blogger / Vercel / Netlify / GitHub Pages / WordPress?
> 3. Data apa yang perlu ditampilkan dari Google Sheets?
> 4. Apakah ada formulir input pengguna yang perlu disimpan ke Google Sheets?

### Tahap 2: Penyusunan PRD
Susun PRD terstruktur mencakup:
- Deskripsi & target pengguna.
- Platform deployment frontend & backend.
- Rincian fitur & komponen UI.
- Skema data Google Sheets (nama sheet & kolom).
- Spesifikasi endpoint API (`doGet` action vs `doPost` action).
- Panduan gaya UI/UX.

### Tahap 3: Iterasi & Approval PRD
Klarifikasi hingga tuntas. **Dilarang** masuk ke tahap kode sebelum pengguna menyetujui. Nyatakan `✅ PRD FINAL APPROVED` sebelum lanjut.

### Tahap 4: Referensi Desain Visual UI/UX
- Analisis screenshot referensi yang diunggah pengguna, atau sarankan generate visual melalui Google Stitch menggunakan teks PRD Final.

### Tahap 5: Eksekusi Kode Full-Stack
Hasilkan kode lengkap:
- **5A Backend**: `Kode.gs` (REST API JSON + `setupAppEnvironment()`).
- **5B Frontend**: `index.html`, `style.css`, `app.js` (atau format inline untuk Blogger/WordPress).

---

## ⚙️ Backend Pattern (`Kode.gs`)

```javascript
// ============================================
// KONFIGURASI DINAMIS (Via Script Properties)
// ============================================
const CONFIG = {
  get SPREADSHEET_ID() { return PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID'); },
  get ROOT_FOLDER_ID() { return PropertiesService.getScriptProperties().getProperty('ROOT_FOLDER_ID'); },
  get UPLOADS_FOLDER() { return PropertiesService.getScriptProperties().getProperty('UPLOADS_FOLDER'); },
  get EXPORTS_FOLDER() { return PropertiesService.getScriptProperties().getProperty('EXPORTS_FOLDER'); },
  SHEET_NAMES: {
    config: 'AppConfig',
    data:   'Data'
  }
};

// ============================================
// ENTRY POINTS — doGet & doPost (Pure JSON)
// ============================================
function doGet(e) {
  try {
    const action = e.parameter.action || 'getData';
    let result;
    if (action === 'getData') {
      result = getData();
    } else {
      result = { success: false, message: 'Action tidak dikenal' };
    }
    return buildResponse(result);
  } catch (err) {
    return buildResponse({ success: false, message: err.message });
  }
}

function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents);
    const action = payload.action || 'saveData';
    let result;
    if (action === 'saveData') {
      result = saveData(payload.data);
    } else {
      result = { success: false, message: 'Action tidak dikenal' };
    }
    return buildResponse(result);
  } catch (err) {
    return buildResponse({ success: false, message: err.message });
  }
}

// ============================================
// BUSINESS LOGIC & CACHE
// ============================================
function getData() {
  const cached = CacheService.getScriptCache().get('app_data');
  if (cached) return { success: true, data: JSON.parse(cached) };

  const sheet = getSheet(CONFIG.SHEET_NAMES.data);
  const rows = sheet.getDataRange().getValues();
  if (rows.length <= 1) return { success: true, data: [] };

  const headers = rows[0];
  const data = rows.slice(1).map(row => {
    const obj = {};
    headers.forEach((h, i) => obj[h] = row[i]);
    return obj;
  });

  CacheService.getScriptCache().put('app_data', JSON.stringify(data), 3600);
  return { success: true, data: data };
}

function saveData(data) {
  const sheet = getSheet(CONFIG.SHEET_NAMES.data);
  sheet.appendRow([
    Utilities.getUuid(),
    new Date().toISOString(),
    data.nama || '',
    data.email || ''
  ]);
  CacheService.getScriptCache().remove('app_data'); // Invalidate cache
  return { success: true, message: 'Data berhasil disimpan!' };
}

function buildResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function getSheet(name) {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  return ss.getSheetByName(name);
}

// ============================================
// AUTO-SETUP ENVIRONMENT (Jalankan Sekali)
// ============================================
function setupAppEnvironment() {
  const APP_NAME = 'GAS_REST_API_App';
  Logger.log('🚀 Memulai setup ' + APP_NAME + '...');

  const rootFolder = DriveApp.createFolder('📁 ' + APP_NAME);
  const uploadsFolder = rootFolder.createFolder('📂 Uploads');
  const exportsFolder = rootFolder.createFolder('📂 Exports');

  const ss = SpreadsheetApp.create('🗃️ Database — ' + APP_NAME);
  DriveApp.getFileById(ss.getId()).moveTo(rootFolder);

  const configSheet = ss.getActiveSheet().setName('AppConfig');
  configSheet.appendRow(['key', 'value', 'keterangan']);
  configSheet.appendRow(['APP_NAME',       APP_NAME,               'Nama aplikasi']);
  configSheet.appendRow(['ROOT_FOLDER_ID', rootFolder.getId(),     'ID folder root Drive']);
  configSheet.appendRow(['UPLOADS_ID',     uploadsFolder.getId(),  'ID folder uploads']);
  configSheet.appendRow(['EXPORTS_ID',     exportsFolder.getId(),  'ID folder exports']);
  configSheet.appendRow(['SPREADSHEET_ID', ss.getId(),             'ID spreadsheet']);
  configSheet.appendRow(['CREATED_AT',     new Date().toISOString(), 'Waktu setup']);

  const dataSheet = ss.insertSheet('Data');
  dataSheet.appendRow(['id', 'timestamp', 'nama', 'email']);
  dataSheet.appendRow(['1', new Date().toISOString(), 'Contoh User', 'user@example.com']);

  PropertiesService.getScriptProperties().setProperties({
    SPREADSHEET_ID:  ss.getId(),
    ROOT_FOLDER_ID:  rootFolder.getId(),
    UPLOADS_FOLDER:  uploadsFolder.getId(),
    EXPORTS_FOLDER:  exportsFolder.getId()
  });

  Logger.log('✅ Setup berhasil! Spreadsheet: ' + ss.getUrl());
}
```

---

## 🖥️ Frontend Fetch Pattern (`app.js`)

> **ATURAN KRUSIAL CORS GAS:**  
> Untuk method `POST`, `fetch()` **WAJIB** menggunakan `'Content-Type': 'text/plain;charset=utf-8'`. Jika menggunakan `application/json`, browser akan memicu *CORS preflight request (OPTIONS)* yang akan ditolak oleh Google Apps Script.

```javascript
const GAS_URL = 'https://script.google.com/macros/s/XXXX/exec';

// GET data
async function fetchData(action = 'getData') {
  try {
    const res = await fetch(`${GAS_URL}?action=${action}`);
    const result = await res.json();
    if (!result.success) throw new Error(result.message);
    return result.data;
  } catch (err) {
    console.error('Fetch error:', err);
    return null;
  }
}

// POST data (Anti-CORS Issue)
async function postData(action, payload) {
  try {
    const res = await fetch(GAS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // WAJIB text/plain
      body: JSON.stringify({ action, data: payload })
    });
    return await res.json();
  } catch (err) {
    console.error('Post error:', err);
    return { success: false, message: err.message };
  }
}
```

---

## 📦 Panduan Deployment Blogger (Opsi B: Full-Page via Page)

Pada Blogger Dashboard → **Pages** → **New Page** → Switch ke **HTML View**, tempelkan kode berikut:

```html
<!-- Full-Page Override Blogger tanpa mengubah tema blog -->
<style>
  header, .header, #header, #header-wrapper,
  nav, .nav, #nav, .navbar, .tabs-outer,
  footer, .footer, #footer, #footer-wrapper,
  .sidebar, #sidebar, aside, .sidebar-wrapper,
  .post-title, .post-header, .post-footer,
  .post-outer-container, .blog-pager,
  .feed-links, .attribution,
  .comment-form, #comments { display: none !important; }

  body, html {
    margin: 0 !important;
    padding: 0 !important;
    height: 100% !important;
    overflow: hidden !important;
    background: #ffffff !important;
  }

  .main-wrapper, #main-wrapper,
  .content-outer, #content-outer,
  .content-inner, #content-inner,
  .region-inner, .main-inner,
  .post-body, .entry-content {
    width: 100% !important;
    max-width: 100% !important;
    padding: 0 !important;
    margin: 0 !important;
    float: none !important;
  }

  #app {
    position: fixed;
    top: 0; left: 0;
    width: 100vw;
    height: 100vh;
    overflow: auto;
    z-index: 9999;
  }
</style>

<div id="app">
  <!-- Elemen index.html -->
</div>

<style>
  /* Elemen style.css */
</style>

<script>
  const GAS_URL = 'https://script.google.com/macros/s/XXXX/exec';
  // Elemen app.js
</script>
```

---

## 🚨 Anti-Pattern & Aturan Wajib
1. **Dilarang** memakai `google.script.run` di frontend (tidak berfungsi di luar lingkungan internal GAS).
2. **Dilarang** memakai `Content-Type: application/json` pada fetch POST ke GAS (selalu gunakan `text/plain;charset=utf-8`).
3. `doGet()` dan `doPost()` **wajib** mengembalikan `ContentService.createTextOutput().setMimeType(ContentService.MimeType.JSON)`.
4. Selalu gunakan `e.preventDefault()` pada penanganan event submit form.
5. Invalidate cache `CacheService.remove('app_data')` setiap ada operasi tulis.
