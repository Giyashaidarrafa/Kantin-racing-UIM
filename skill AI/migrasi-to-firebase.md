---
name: migrasi-to-firebase
description: Panduan migrasi database Google Apps Script (GAS) dan Google Sheets ke Firebase (Cloud Firestore & Firebase Realtime Database). Gunakan saat pengguna ingin memindahkan database Sheets ke Firebase, membuat arsitektur Hybrid (Frontend baca Firestore, GAS tulis via Service Account), atau memigrasikan data aplikasi web kelas ke ekosistem Firebase dengan panduan ramah pemula.
---
# Panduan Migrasi: Google Sheets/GAS ke Firebase (Cloud Firestore)

Skill ini memandu proses pemindahan basis data dari Google Sheets ke Google Cloud Firestore (Firebase) untuk aplikasi web modern (Frontend di GitHub Pages / Hosting statis dan Google Apps Script sebagai backend penunjang).

Semua petunjuk, struktur data, dan kode ditulis dalam Bahasa Indonesia sederhana dengan alur langkah terstruktur yang ramah pemula.

---

## 1. Arsitektur Sistem (Pola Hybrid)

Model ini menggabungkan kecepatan realtime Firestore dengan fleksibilitas integrasi Google Workspace (Drive, PDF, Mail, WA) di Apps Script:

```text
               BACA REALTIME (Firebase JS SDK)
Frontend PWA ───────────────────────────────────────────► Cloud Firestore
(GitHub Pages)                                                 ▲
     │                                                         │
     │ TULIS / PROSES SERVER                                   │ REST API Firestore
     │ (File Drive, Cetak PDF, WA/Email)                       │ (OAuth2 / Service Account)
     ▼                                                         │
Google Apps Script (GAS) ──────────────────────────────────────┘
(doPost REST API)
```

- **Membaca Data**: Browser membaca langsung ke Firestore menggunakan Firebase Web SDK. Data dapat ditampilkan secara instan atau live/realtime (`onSnapshot`).
- **Menulis Data & Bisnis Vital**: Form input dikirim ke GAS (`doPost`). GAS bertugas memvalidasi, menyimpan berkas ke Google Drive, memicu pesan notifikasi, lalu menulis data ke Firestore menggunakan Service Account.
- **Keamanan**: Pengguna publik dilarang menulis langsung ke Firestore melalui Security Rules (`allow write: if false`).

---

## 2. Persiapan Project Firebase Console

1. Buka [Firebase Console](https://console.firebase.google.com/) dan buat project baru (misal: `katalog-kelas-pwa`).
2. Buat database:
   - Pilih menu **Build** > **Firestore Database**.
   - Klik **Create Database**.
   - Pilih lokasi server terdekat (misal: `asia-southeast2` Jakarta).
   - Mulai dalam mode uji coba (**Start in test mode**), lalu sesuaikan aturannya nanti.
3. Dapatkan Kredensial Frontend:
   - Di dashboard utama, klik ikon Web (`</>`).
   - Masukkan nama aplikasi, lalu salin objek konfigurasi `firebaseConfig`.
4. Dapatkan Service Account untuk Backend GAS:
   - Buka **Project Settings** (ikon gerigi) > tab **Service accounts**.
   - Klik **Generate new private key** > simpan berkas `.json` tersebut.
   - Catat 3 parameter penting dari berkas json: `client_email`, `private_key`, dan `project_id`.

---

## 3. Keamanan Database (Firestore Security Rules)

Di Firebase Console, buka tab **Firestore Database** > **Rules**, lalu masukkan aturan berikut:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Koleksi data publik: Pengguna umum hanya boleh membaca
    match /{collectionName}/{documentId} {
      allow read: if true;
      allow write: if false; // Penulisan HANYA diizinkan lewat Service Account (Apps Script)
    }
  }
}
```
*Aturan di atas memastikan frontend publik bisa membaca data cepat, tetapi tidak ada pihak luar yang bisa memanipulasi atau menghapus database secara ilegal.*

---

## 4. Lapisan Backend Apps Script (`Firebase.gs`)

Simpan kredensial Service Account ke menu **Project Settings** > **Script Properties** di Apps Script:
- `FIREBASE_PROJECT_ID`: ID project Firebase Anda
- `FIREBASE_CLIENT_EMAIL`: Email Service Account
- `FIREBASE_PRIVATE_KEY`: Private Key lengkap (termasuk tag BEGIN dan END)

Gunakan modul helper sederhana berikut untuk komunikasi GAS ke Firestore REST API:

```javascript
var FIREBASE = {
  getAccessToken: function() {
    var props = PropertiesService.getScriptProperties();
    var email = props.getProperty('FIREBASE_CLIENT_EMAIL');
    var key = props.getProperty('FIREBASE_PRIVATE_KEY');

    if (!email || !key) throw new Error('Kredensial Firebase belum lengkap di Script Properties.');

    // Menghasilkan JWT Token untuk akses Firestore REST
    var header = Utilities.base64EncodeWebSafe(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    var now = Math.floor(Date.now() / 1000);
    var claim = Utilities.base64EncodeWebSafe(JSON.stringify({
      iss: email,
      scope: "https://www.googleapis.com/auth/datastore",
      aud: "https://oauth2.googleapis.com/token",
      exp: now + 3600,
      iat: now
    }));

    var signInput = header + "." + claim;
    var signature = Utilities.computeRsaSha256Signature(signInput, key);
    var jwt = signInput + "." + Utilities.base64EncodeWebSafe(signature);

    var res = UrlFetchApp.fetch("https://oauth2.googleapis.com/token", {
      method: "post",
      payload: {
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: jwt
      },
      muteHttpExceptions: true
    });

    var tokenData = JSON.parse(res.getContentText());
    return tokenData.access_token;
  },

  // Menyimpan dokumen baru ke Firestore (Auto-generate ID atau custom ID)
  setDoc: function(collection, docId, dataObj) {
    var projectId = PropertiesService.getScriptProperties().getProperty('FIREBASE_PROJECT_ID');
    var token = this.getAccessToken();

    // Format fields ke format Firestore REST
    var fields = {};
    for (var k in dataObj) {
      var val = dataObj[k];
      if (typeof val === 'number') {
        fields[k] = { integerValue: val };
      } else if (typeof val === 'boolean') {
        fields[k] = { booleanValue: val };
      } else {
        fields[k] = { stringValue: String(val || '') };
      }
    }

    var url = "https://firestore.googleapis.com/v1/projects/" + projectId +
              "/databases/(default)/documents/" + collection + "/" + encodeURIComponent(docId);

    var options = {
      method: "patch",
      headers: { Authorization: "Bearer " + token },
      contentType: "application/json",
      payload: JSON.stringify({ fields: fields }),
      muteHttpExceptions: true
    };

    var res = UrlFetchApp.fetch(url, options);
    if (res.getResponseCode() >= 300) {
      throw new Error("Gagal simpan Firestore: " + res.getContentText());
    }
    return JSON.parse(res.getContentText());
  }
};

// Implementasi objek DB agar kompatibel dengan alur bisnis GAS lama
var DB = {
  append: function(collection, docId, data) {
    return FIREBASE.setDoc(collection, docId, data);
  }
};
```

---

## 5. Skrip Migrasi Otomatis (`migrasiSheetsKeFirestore`)

Jalankan fungsi ini satu kali dari editor Apps Script untuk memindahkan data dari Google Sheets lama ke Firestore:

```javascript
function migrasiSheetsKeFirestore() {
  const SPREADSHEET_ID = 'MASUKKAN_SPREADSHEET_ID_LAMA';
  const SHEET_NAME = 'Data';
  const COLLECTION_NAME = 'koleksi_data'; // Nama koleksi di Firestore

  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_NAME);
  const rows = sheet.getDataRange().getValues();

  if (rows.length <= 1) {
    Logger.log('Tidak ada data untuk dimigrasikan.');
    return;
  }

  const headers = rows[0];
  let berhasil = 0;

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const item = {};

    headers.forEach((h, index) => {
      let val = row[index];
      // Format tanggal jika objek Date
      if (val instanceof Date) {
        val = Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');
      }
      item[String(h)] = val;
    });

    // Gunakan ID unik dari baris atau generate ID
    const docId = item.id || item.ID || ('DOC-' + (i + 1000));
    try {
      FIREBASE.setDoc(COLLECTION_NAME, docId, item);
      berhasil++;
      Logger.log(`(${berhasil}) Sukses migrasi ID: ${docId}`);
    } catch (e) {
      Logger.log(`Gagal di baris ${i}: ${e.message}`);
    }
  }

  Logger.log(`✅ Selesai! Sebanyak ${berhasil} data berhasil dipindahkan ke Firestore.`);
}
```

---

## 6. Integrasi Frontend di GitHub Pages (`app.js`)

Frontend membaca data secara langsung ke Firestore SDK tanpa melalui Apps Script, sehingga respon tampilan instan:

```html
<!-- Load Firebase SDK di index.html -->
<script type="module">
  import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
  import { getFirestore, collection, onSnapshot } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

  const firebaseConfig = {
    apiKey: "AIzaSy...",
    authDomain: "project.firebaseapp.com",
    projectId: "project",
    storageBucket: "project.appspot.com",
    messagingSenderId: "...",
    appId: "..."
  };

  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app);

  // Listener Realtime: Tampilan otomatis update tanpa refresh saat ada data baru masuk
  const daftarList = document.getElementById('daftarList');
  onSnapshot(collection(db, "koleksi_data"), (snapshot) => {
    daftarList.innerHTML = '';
    snapshot.forEach((doc) => {
      const data = doc.data();
      const li = document.createElement('li');
      li.textContent = `${data.Nama || '-'} : ${data.Keterangan || '-'}`;
      daftarList.appendChild(li);
    });
  });
</script>
```

---

## 7. Checklist Validasi Pemula

1. **Firestore Test Mode**: Pastikan Security Rules diset `allow write: if false` saat aplikasi dirilis ke publik.
2. **Format Private Key**: Saat memasukkan `FIREBASE_PRIVATE_KEY` ke Script Properties, pastikan baris `\n` terbaca dengan benar atau diganti dengan newline nyata.
3. **Data Realtime**: Uji tambah data manual di Firebase Console dan amati apakah layar GitHub Pages langsung terbarui tanpa refresh.
