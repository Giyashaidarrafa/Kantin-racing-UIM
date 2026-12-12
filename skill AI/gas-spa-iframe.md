---
name: gas-spa-iframe
description: Konversi aplikasi web Google Apps Script (GAS) multi-page berbasis URL parameter (?page=...) menjadi Single Page Application (SPA) murni dengan injeksi kontainer dinamis, aman 100% di dalam iframe Blogger atau situs eksternal tanpa reload/redirect URL. Gunakan saat mengonversi atau membangun aplikasi web GAS yang akan di-embed di iframe, Blogger, atau CMS eksternal.
---
# GAS SPA untuk Iframe — Konversi Multi-Page ke Single Page Application

Konversi aplikasi web Google Apps Script (GAS) yang menggunakan navigasi berbasis URL parameter (`?page=daftar`, `?page=operator`, `?page=mahasiswa`) menjadi arsitektur Single Page Application (SPA) murni yang aman 100% di dalam iframe Blogger atau situs eksternal lainnya.

Semua komunikasi, komentar kode, dan penjelasan dalam Bahasa Indonesia kecuali diminta sebaliknya oleh pengguna.

---

## Masalah yang Dipecahkan

Saat aplikasi web GAS menggunakan URL parameter untuk navigasi antar halaman:
- `/exec?page=daftar`
- `/exec?page=operator&t=TOKEN`
- `/exec?page=mahasiswa&t=TOKEN`

Maka saat di-embed di dalam iframe Blogger:
1. Setiap klik navigasi me-redirect iframe ke URL `/exec?page=...` yang baru.
2. URL Blogger di address bar tidak berubah, namun iframe kehilangan konteks atau ter-refresh penuh.
3. Pada browser tertentu, iframe dapat mengalami "breakout" dan mengekspos URL `/exec` mentah.
4. Token autentikasi terekspos terbuka di URL query string.
5. Tombol back browser merusak alur aplikasi.

### Solusi Arsitektur SPA Murni:
- `doGet()` dipanggil **hanya sekali** dan selalu mengembalikan shell HTML (`Index.html`).
- Navigasi dilakukan client-side melalui `google.script.run` dan router JavaScript.
- Konten HTML halaman disuntikkan secara dinamis ke `<div id="app-container">`.
- URL iframe tetap di `/exec` murni tanpa parameter.
- State autentikasi dan session disimpan di memori JavaScript (`AppState.sessionToken`), bukan di URL.

---

## Alur Kerja Konversi

### Langkah 1: Analisis Aplikasi Existing
Identifikasi dari kode atau tanyakan ke pengguna:
- Berapa halaman/dashboard yang ada? (Login, Pendaftar, Operator, Admin, Mahasiswa, dsb.)
- Bagaimana mekanisme autentikasi dan role-based access control?
- Apakah masih memakai routing berbasis `e.parameter.page` di `doGet()`?
- Framework CSS yang dipakai (Bootstrap 5, Tailwind CSS, dll.).

### Langkah 2: Rancang Pola Kontainer Dinamis
Struktur shell iframe:
```text
┌─────────────────────────────────────────────────────┐
│  BLOGGER (atau situs induk)                         │
│  URL: https://namablog.blogspot.com/p/app.html      │
│  ┌───────────────────────────────────────────────┐  │
│  │  <iframe src="/exec">                         │  │
│  │  ┌─────────────────────────────────────────┐  │  │
│  │  │  Index.html (Shell SPA)                 │  │  │
│  │  │  ┌───────────────────────────────────┐  │  │  │
│  │  │  │  <div id="app-container">         │  │  │  │
│  │  │  │    ← Konten halaman disuntikkan   │  │  │  │
│  │  │  │    via google.script.run          │  │  │  │
│  │  │  │    0ms reload / tanpa reload URL  │  │  │  │
│  │  │  └───────────────────────────────────┘  │  │  │
│  │  └─────────────────────────────────────────┘  │  │
│  └───────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────┘
```

---

## Pola Backend (`Kode.gs`)

### Entry Point Tunggal (`doGet`)
```javascript
/**
 * Entry point TUNGGAL. Tidak ada parameter ?page= sama sekali.
 * Selalu mengembalikan shell Index.html dengan mode ALLOWALL untuk iframe.
 */
function doGet(e) {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle(APP_NAME)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
```

### Server Endpoint Pengambil Konten Halaman
```javascript
/**
 * Mengambil HTML konten per halaman untuk disuntikkan ke client.
 */
function getPageContent(pageName, params) {
  try {
    if (['admin-dashboard', 'operator-dashboard', 'mahasiswa-dashboard'].includes(pageName)) {
      const session = validateSession(params?.sessionToken);
      if (!session.valid) {
        return { success: false, html: '', redirect: 'login', message: 'Sesi berakhir.' };
      }
    }

    switch (pageName) {
      case 'login':
        return { success: true, html: buildLoginPage() };
      case 'admin-dashboard':
        return { success: true, html: buildAdminDashboard() };
      case 'daftar':
        return { success: true, html: buildDaftarPage() };
      default:
        return { success: false, html: '', message: 'Halaman tidak ditemukan.' };
    }
  } catch (error) {
    return { success: false, html: '', message: error.message };
  }
}
```

---

## Pola Frontend Router (`JavaScript.html`)

```javascript
const AppState = {
  currentPage: null,
  sessionToken: null,
  userRole: null,
  userName: null,
  pageCache: {},
  pageHistory: []
};

/**
 * Satu-satunya mekanisme pindah halaman.
 */
function navigateTo(pageName, options = {}) {
  const { skipCache = false, noHistory = false, pageData = {} } = options;

  if (AppState.currentPage && !noHistory) {
    AppState.pageHistory.push(AppState.currentPage);
  }

  showPageLoading();

  if (!skipCache && AppState.pageCache[pageName]) {
    injectPage(pageName, AppState.pageCache[pageName]);
    return;
  }

  google.script.run
    .withSuccessHandler(response => {
      if (!response.success) {
        if (response.redirect === 'login') {
          AppState.sessionToken = null;
          navigateTo('login', { noHistory: true });
          return;
        }
        showToast('Error', response.message, 'danger');
        hidePageLoading();
        return;
      }

      if (['login', 'daftar', 'tentang'].includes(pageName)) {
        AppState.pageCache[pageName] = response.html;
      }
      injectPage(pageName, response.html);
    })
    .withFailureHandler(err => {
      showToast('Error', 'Gagal memuat: ' + err.message, 'danger');
      hidePageLoading();
    })
    .getPageContent(pageName, {
      sessionToken: AppState.sessionToken,
      ...pageData
    });
}

function injectPage(pageName, html) {
  const container = document.getElementById('app-container');
  container.innerHTML = html;
  AppState.currentPage = pageName;
  updateActiveNav(pageName);
  initPageScripts(pageName);
  hidePageLoading();
  container.scrollTop = 0;
}

function goBack() {
  if (AppState.pageHistory.length > 0) {
    const prev = AppState.pageHistory.pop();
    navigateTo(prev, { noHistory: true });
  }
}
```

---

## Aturan Keras Iframe (DILARANG & WAJIB)

### ❌ DILARANG (Merusak Iframe & Menyebabkan Breakout):
- `window.location.href = '...'` atau `window.location.replace('...')`
- `window.open('...')`
- Memakai link navigasi tradisional: `<a href="?page=dashboard">`
- `doGet(e)` dengan branching `e.parameter.page`
- `google.script.host.close()` (akan menutup frame / error)

### ✅ WAJIB DIGUNAKAN:
- Navigasi fungsi client-side: `navigateTo('dashboard')`
- Tautan steril: `<a href="javascript:void(0)" onclick="navigateTo('dashboard')">`
- Set `HtmlService.XFrameOptionsMode.ALLOWALL` pada `doGet()`
- Form submit via `onsubmit="handleForm(event)"` dengan `event.preventDefault()`
- Session disimpan dalam memori runtime JavaScript (`AppState.sessionToken`)

---

## Panduan Embed ke Blogger

Tambahkan kode iframe berikut ke postingan/halaman Blogger (HTML view):

```html
<div style="position:fixed; top:0; left:0; width:100%; height:100%; z-index:9999;">
  <iframe
    src="URL_EXEC_WEB_APP"
    style="width:100%; height:100%; border:none;"
    loading="lazy"
    allow="camera; microphone; clipboard-write">
  </iframe>
</div>
```
