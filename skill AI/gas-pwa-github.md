---
name: gas-pwa-github
description: Panduan dan instruksi lengkap pembuatan Progressive Web App (PWA) dengan Google Apps Script (GAS) sebagai REST API backend dan frontend di GitHub Pages. Gunakan saat pengguna ingin membuat aplikasi web PWA, menghubungkan frontend GitHub Pages dengan backend Google Apps Script / Google Sheets, atau meminta tutorial ramah pemula untuk setup PWA GAS.
---
# Panduan Pembuatan PWA: GAS REST API + GitHub Pages

Skill ini berisi standar arsitektur dan instruksi langkah demi langkah untuk membangun Progressive Web App (PWA) menggunakan Google Apps Script (GAS) sebagai REST API murni (backend) dan GitHub Pages sebagai penyedia hosting frontend statis (HTML/CSS/JS).

Panduan ini dirancang khusus agar mudah dipahami oleh orang awam atau pemula di kelas.

---

## 1. Konsep Utama & Alur Kerja

Dalam metode ini, aplikasi dibagi menjadi dua bagian terpisah:

- **Frontend (GitHub Pages)**: Berisi tampilan antarmuka (`index.html`), berkas gaya (`style.css`), logika klien (`app.js`), serta dua syarat utama PWA yaitu identitas aplikasi (`manifest.json`) dan pekerja latar belakang (`sw.js`).
- **Backend (Google Apps Script)**: Berfungsi sebagai mesin pengolah data. GAS membaca dan menulis data ke Google Sheets, lalu mengirimkan hasilnya ke GitHub Pages dalam bentuk JSON murni.

```text
Pengguna (HP / Laptop)
       │
       ▼
GitHub Pages (PWA Frontend) ──[ fetch() JSON ]──▶ Google Apps Script ──▶ Google Sheets
(index.html, sw.js, manifest)                     (doGet / doPost)        (Database)
```

---

## 2. Langkah Pembuatan Backend (Google Apps Script)

### Langkah 2.1: Menyiapkan Google Sheets
1. Buat Google Spreadsheet baru di Google Drive.
2. Beri nama sheet pertama dengan nama `Data`.
3. Buat header di baris ke-1, misalnya: `Timestamp`, `Nama`, `Keterangan`.
4. Salin **Spreadsheet ID** dari URL browser:  
   `https://docs.google.com/spreadsheets/d/[ID_SPREADSHEET_DI_SINI]/edit`.

### Langkah 2.2: Menulis Kode Apps Script (`Kode.gs`)
1. Buka menu **Ekstensi** > **Apps Script**.
2. Masukkan Spreadsheet ID ke Script Properties (atau simpan langsung di variabel konfigurasi).
3. Gunakan kode pola REST API JSON berikut:

```javascript
const SPREADSHEET_ID = 'MASUKKAN_SPREADSHEET_ID_ANDA';

function doGet(e) {
  try {
    const action = e.parameter.action || 'getData';
    let result;

    if (action === 'getData') {
      result = getSheetData();
    } else {
      result = { success: false, message: 'Aksi tidak ditemukan' };
    }

    return ContentService.createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, message: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  try {
    // Membaca data yang dikirim dari frontend
    const payload = JSON.parse(e.postData.contents);
    const action = payload.action;
    let result;

    if (action === 'saveData') {
      result = saveSheetData(payload.data);
    } else {
      result = { success: false, message: 'Aksi tidak ditemukan' };
    }

    return ContentService.createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, message: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function getSheetData() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName('Data');
  const rows = sheet.getDataRange().getValues();
  if (rows.length <= 1) return { success: true, data: [] };

  const headers = rows[0];
  const data = rows.slice(1).map(row => {
    const item = {};
    headers.forEach((h, i) => item[h] = row[i]);
    return item;
  });

  return { success: true, data: data };
}

function saveSheetData(data) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName('Data');
  sheet.appendRow([new Date().toISOString(), data.nama, data.keterangan]);
  return { success: true, message: 'Data berhasil disimpan ke Google Sheets!' };
}
```

### Langkah 2.3: Menerapkan (Deploy) Web App
1. Klik tombol **Deploy** di pojok kanan atas > **New deployment**.
2. Pilih jenis **Web app** (ikon roda gigi).
3. Isi konfigurasi wajib:
   - **Description**: `Versi 1 PWA Backend`
   - **Execute as**: `Me` (email Anda)
   - **Who has access**: `Anyone` (Siapa saja, penting agar GitHub Pages bisa mengakses tanpa login Google)
4. Klik **Deploy** dan berikan izin akses (Authorize access).
5. Salin URL Web App yang berakhiran `/exec`.

---

## 3. Langkah Pembuatan Frontend (GitHub Repository)

Buat repository baru di GitHub (misal: `katalog-pwa`) dan tambahkan berkas-berkas berikut:

### File 1: `manifest.json`
Memberitahu ponsel bahwa situs ini adalah aplikasi yang dapat dipasang ke layar utama.

```json
{
  "name": "Aplikasi Web GAS",
  "short_name": "AppGAS",
  "start_url": "./index.html",
  "display": "standalone",
  "background_color": "#ffffff",
  "theme_color": "#2563eb",
  "orientation": "portrait-primary",
  "icons": [
    {
      "src": "./icon-192.png",
      "sizes": "192x192",
      "type": "image/png"
    },
    {
      "src": "./icon-512.png",
      "sizes": "512x512",
      "type": "image/png"
    }
  ]
}
```

### File 2: `sw.js` (Service Worker)
Mengelola cache agar aplikasi bisa dibuka instan dan bekerja tanpa jeda.

```javascript
const CACHE_NAME = 'gas-pwa-v1';
const STATIC_ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) return caches.delete(key);
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Permintaan ke Google Apps Script TIDAK boleh diambil dari cache lokal
  if (url.origin.includes('script.google.com')) {
    event.respondWith(fetch(event.request));
    return;
  }

  // File statis diambil dari Cache terlebih dahulu
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      return cachedResponse || fetch(event.request);
    })
  );
});
```

### File 3: `index.html`
Kerangka utama yang menghubungkan Service Worker, Manifest, CSS, dan file Javascript.

```html
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Aplikasi PWA GAS</title>

  <link rel="manifest" href="./manifest.json">
  <meta name="theme-color" content="#2563eb">
  <link rel="apple-touch-icon" href="./icon-192.png">
  <link rel="stylesheet" href="./style.css">
</head>
<body>
  <header>
    <h1>Aplikasi PWA Saya</h1>
    <button id="btnInstall" style="display: none;">Pasang Aplikasi</button>
  </header>

  <main>
    <div class="card">
      <h2>Input Data</h2>
      <form id="dataForm">
        <input type="text" id="inputNama" placeholder="Nama lengkap..." required>
        <input type="text" id="inputKet" placeholder="Keterangan..." required>
        <button type="submit" id="btnKirim">Simpan Data</button>
      </form>
    </div>

    <div class="card">
      <div class="card-header">
        <h2>Data dari Google Sheets</h2>
        <button onclick="ambilData()">Refresh</button>
      </div>
      <p id="statusMsg">Memuat...</p>
      <ul id="daftarItem"></ul>
    </div>
  </main>

  <script src="./app.js"></script>
</body>
</html>
```

### File 4: `app.js`
Menangani registrasi PWA dan komunikasi API ke GAS.

```javascript
// GANTI DENGAN URL DEPLOY GAS ANDA
const GAS_URL = 'https://script.google.com/macros/s/AKfycbx.../exec';

// 1. Daftarkan Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .then(reg => console.log('PWA Service Worker aktif:', reg.scope))
      .catch(err => console.error('PWA SW gagal:', err));
  });
}

// 2. Logika Tombol Install (Add to Home Screen)
let installPrompt;
const btnInstall = document.getElementById('btnInstall');

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  btnInstall.style.display = 'inline-block';
});

btnInstall.addEventListener('click', async () => {
  if (installPrompt) {
    installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') {
      btnInstall.style.display = 'none';
    }
    installPrompt = null;
  }
});

// 3. Ambil Data dari GAS (GET)
async function ambilData() {
  const statusMsg = document.getElementById('statusMsg');
  const daftarItem = document.getElementById('daftarItem');
  statusMsg.style.display = 'block';
  statusMsg.textContent = 'Mengambil data dari Google Sheets...';
  daftarItem.innerHTML = '';

  try {
    const res = await fetch(`${GAS_URL}?action=getData`);
    const result = await res.json();
    statusMsg.style.display = 'none';

    if (result.success && result.data.length > 0) {
      result.data.forEach(row => {
        const li = document.createElement('li');
        li.textContent = `${row.Nama || '-'} : ${row.Keterangan || '-'}`;
        daftarItem.appendChild(li);
      });
    } else {
      daftarItem.innerHTML = '<li>Belum ada data di spreadsheet.</li>';
    }
  } catch (err) {
    statusMsg.textContent = 'Gagal memuat data. Periksa koneksi internet.';
  }
}

// 4. Kirim Data ke GAS (POST)
// ATURAN CORS: Header WAJIB 'Content-Type': 'text/plain;charset=utf-8'
document.getElementById('dataForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btnKirim = document.getElementById('btnKirim');
  btnKirim.disabled = true;
  btnKirim.textContent = 'Menyimpan...';

  const dataInput = {
    nama: document.getElementById('inputNama').value,
    keterangan: document.getElementById('inputKet').value
  };

  try {
    const res = await fetch(GAS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'saveData', data: dataInput })
    });
    const result = await res.json();

    if (result.success) {
      alert(result.message);
      e.target.reset();
      ambilData();
    } else {
      alert('Gagal: ' + result.message);
    }
  } catch (err) {
    alert('Terjadi kesalahan jaringan.');
  } finally {
    btnKirim.disabled = false;
    btnKirim.textContent = 'Simpan Data';
  }
});

// Muat data saat halaman dibuka
ambilData();
```

### File 5: `style.css`
Tampilan sederhana dan responsif di layar ponsel:

```css
* { box-sizing: border-box; margin: 0; padding: 0; font-family: sans-serif; }
body { background: #f8fafc; color: #334155; padding: 16px; }
header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
h1 { font-size: 1.25rem; color: #1e293b; }
button { background: #2563eb; color: #fff; border: none; padding: 8px 14px; border-radius: 6px; cursor: pointer; font-weight: 600; }
button:disabled { opacity: 0.6; cursor: not-allowed; }
.card { background: #ffffff; padding: 16px; border-radius: 10px; box-shadow: 0 1px 3px rgba(0,0,0,0.08); margin-bottom: 16px; }
.card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
input { width: 100%; padding: 10px; margin-bottom: 10px; border: 1px solid #cbd5e1; border-radius: 6px; }
ul { list-style: none; }
li { padding: 8px 0; border-bottom: 1px solid #e2e8f0; font-size: 0.95rem; }
```

### File 6 & 7: Ikon Aplikasi (`icon-192.png` & `icon-512.png`)
Sediakan dua gambar format PNG dengan dimensi presisi 192x192 piksel dan 512x512 piksel, lalu simpan di folder yang sama.

---

## 4. Cara Mengaktifkan GitHub Pages

1. Masuk ke tab **Settings** di repository GitHub Anda.
2. Di menu samping kiri, klik **Pages**.
3. Pada bagian **Build and deployment**:
   - Source: `Deploy from a branch`
   - Branch: pilih `main` (atau `master`) dan folder `/ (root)`.
4. Klik **Save**.
5. Tunggu 1–2 menit hingga link situs muncul, misalnya: `https://username.github.io/katalog-pwa/`.

---

## 5. Aturan Penting & Troubleshooting Pemula

1. **Aturan CORS pada POST GAS**:  
   Jangan mengganti `'Content-Type': 'text/plain;charset=utf-8'` menjadi `'application/json'`. Penggunaan `application/json` akan menyebabkan browser mengirim preflight request (`OPTIONS`) yang otomatis ditolak oleh Google Apps Script.
2. **Path Relatif (`./`)**:  
   Karena GitHub Pages menggunakan sub-folder (seperti `/nama-repo/`), selalu gunakan awalan `./` pada pemanggilan file (`./manifest.json`, `./sw.js`, `./icon-192.png`).
3. **Pembaruan Kode GAS**:  
   Setiap kali mengubah kode di `Kode.gs`, Anda **wajib** melakukan **Deploy** > **Manage deployments** > Edit (ikon pensil) > Version: **New version** > **Deploy**, agar perubahan langsung aktif di publik.
4. **Cek Instalasi PWA**:  
   Di Google Chrome laptop/PC, tekan **F12** > buka tab **Application** > periksa bagian **Manifest** dan **Service Workers** untuk memastikan semua indikator berstatus hijau.
