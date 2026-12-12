---
name: gas-rahasia-script-properties
description: Penyimpanan rahasia & konfigurasi aplikasi Google Apps Script (GAS) menggunakan Script Properties (zero literal secrets, auto-generated session secret, hash + salt sandi, masking, redaksi log/audit, dan allowlist endpoint). Gunakan saat mengamankan kredensial, API key (Fonnte, dsb.), token sesi HMAC, akses darurat, dan konfigurasi OAuth di aplikasi GAS.
---
# Penyimpanan Rahasia App GAS — Wajib Script Properties

Pola ini dirancang untuk memastikan keamanan aplikasi Google Apps Script (GAS) — baik arsitektur REST decoupled (`gas-pro-api`, `gas-pro-api-2`) maupun `HtmlService`.

**Aturan Emas:** Setiap nilai yang bila bocor memungkinkan pihak lain mengakses akun, mengirim pesan atas nama aplikasi, atau memalsukan sesi HANYA boleh disimpan di **Script Properties** — tidak di file `.gs`, tidak di `.html`/`config.js`, tidak di Google Sheets, tidak di commit Git, tidak di log, dan tidak pernah dikirim dalam bentuk teks mentah ke browser.

Semua komunikasi, komentar kode, dan penjelasan dalam Bahasa Indonesia kecuali diminta sebaliknya oleh pengguna.

---

## 🗂️ Klasifikasi Data

| Kelas | Isi & Contoh | Tempat Penyimpanan | Dikirim ke Frontend? | Boleh di Log / Sheets? |
| :--- | :--- | :--- | :--- | :--- |
| **A — Rahasia Kritis** | `FONNTE_TOKEN`, API Key pihak ketiga, `SESSION_SECRET`, `EMERGENCY_PASS_HASH`, `EMERGENCY_SALT`, Webhook Secret | **Script Properties saja** | ❌ Tidak pernah (hanya versi tersamar `ABCD••••••xyz` & boolean `ada: true`) | ❌ Tidak pernah |
| **B — Identitas Sumber Daya** | `SPREADSHEET_ID`, `DRIVE_ROOT_FOLDER_ID`, `FOLDER_*`, `GOOGLE_CLIENT_ID`, `EMERGENCY_USER` | **Script Properties** (Sumber kebenaran) | Hanya yang publik secara desain (`GOOGLE_CLIENT_ID` via `auth.config`) | Boleh dicatat baca-saja di sheet `AppConfig` |
| **C — Pengaturan Biasa** | Nama instansi, warna tema, toggle fitur (`NOTIF_WA_AKTIF`), template pesan, jeda batch | Sheet `Pengaturan` | ✅ Hanya yang ada di allowlist `SETTING_PUBLIK` | ✅ Boleh |
| **D — State Operasional** | `REV_<email>` (cabut sesi), `VER_<scope>` (versi cache), `*_KUNCI_SAMPAI` (rate-limit) | **Script Properties** | ❌ Tidak | Boleh dicatat sebagai ringkasan kejadian |

---

## 🛡️ 13 Aturan Wajib (R1 - R13)

- **R1 — Nol Literal Rahasia**: Dilarang meletakkan token mentah, kata sandi, atau hash di file kode, markdown, atau spreadsheet.
- **R2 — Akses Satu Pintu**: Semua akses konfigurasi lewat helper tunggal `prop_()`, `setProp_()`, `delProp_()` dengan memoization `_PROP_MEMO` untuk menghemat kuota.
- **R3 — Bangkitkan Otomatis**: Rahasia internal (`SESSION_SECRET`, salt, sandi darurat) dibangkitkan otomatis saat setup menggunakan kriptografi kuat (`Utilities.computeDigest`), bukan `Math.random()`.
- **R4 — Sandi = Hash Iteratif + Salt**: Simpan HASH dan SALT terpisah, bandingkan menggunakan perbandingan waktu-konstan (`samaAman_`). Sediakan fungsi `resetAksesDarurat()` di editor.
- **R5 — Allowlist Endpoint Simpan Rahasia**: Endpoint admin hanya menerima kunci yang terdaftar di allowlist (`RAHASIA_DASHBOARD`). Input kosong berarti tidak berubah; `__HAPUS__` untuk menghapus.
- **R6 — Anti Kebocoran Server**: Rahasia Kelas A tidak boleh masuk ke response JSON, log audit, pesan error, atau backup file.
- **R7 — Verifikasi OAuth di Server**: ID token Google diverifikasi langsung ke endpoint Google (`https://oauth2.googleapis.com/tokeninfo`) dengan validasi `aud === GOOGLE_CLIENT_ID`.
- **R8 — Token Sesi HMAC Stateless**: Format token: `payload.base64url + "." + HMAC_SHA256(payload, SESSION_SECRET)`. Dikirim via body POST, bukan URL query string.
- **R9 — Penguncian Akses Darurat**: Batas 5x percobaan gagal memicu lockout 15 menit (`DARURAT_KUNCI_SAMPAI`).
- **R10 — Setup Idempoten**: `setupAppEnvironment()` aman dijalankan berulang tanpa menimpa rahasia yang sudah tersimpan sebelumnya.
- **R11 — Frontend Bersih**: File `js/config.js` hanya memuat satu nilai: `GAS_URL`. Seluruh pemanggilan pihak ketiga dilakukan via backend (`UrlFetchApp`).
- **R12 — Batasi Hak Akses Editor**: Deploy Web App sebagai *Execute as: Me*, batasi siapa saja yang memiliki hak akses edit script proyek GAS.
- **R13 — Hormati Batas Properties**: Ukuran maksimal ±9 KB per nilai dan total ±500 KB per script store. Jangan simpan log riwayat atau data tabel di Script Properties.

---

## 💻 Pola Kode Inti (`Kode.gs`)

### 1. Akses Satu Pintu Script Properties
```javascript
const PROPS = PropertiesService.getScriptProperties();
let _PROP_MEMO = null;

function prop_(key, def) {
  if (!_PROP_MEMO) _PROP_MEMO = PROPS.getProperties();
  const v = _PROP_MEMO[key];
  return v === undefined || v === null || v === '' ? (def === undefined ? '' : def) : v;
}

function setProp_(key, val) {
  PROPS.setProperty(key, String(val));
  if (_PROP_MEMO) _PROP_MEMO[key] = String(val);
}

function setProps_(obj) {
  PROPS.setProperties(obj);
  if (_PROP_MEMO) Object.keys(obj).forEach(k => { _PROP_MEMO[k] = String(obj[k]); });
}

function delProp_(key) {
  PROPS.deleteProperty(key);
  if (_PROP_MEMO) delete _PROP_MEMO[key];
}
```

### 2. Kriptografi, Hash, & Masking
```javascript
function acak_(n, huruf) {
  huruf = huruf || 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let s = '';
  while (s.length < n) {
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid())
      .forEach(b => { if (s.length < n) s += huruf[(b & 0xff) % huruf.length]; });
  }
  return s;
}

function sandiAcak_(n) {
  const s = acak_(n || 16);
  return /\d/.test(s) && /[A-Za-z]/.test(s) ? s : sandiAcak_(n);
}

function hashPass_(pass, salt) {
  let h = String(pass);
  for (let i = 0; i < 300; i++) {
    h = Utilities.base64Encode(Utilities.computeHmacSha256Signature(h + salt, salt));
  }
  return h;
}

function samaAman_(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function samarkan_(v) {
  v = String(v || '');
  return !v ? '' : v.length <= 8 ? '••••••' : v.slice(0, 4) + '••••••' + v.slice(-3);
}
```

### 3. Sesi HMAC Stateless & Revocation
```javascript
const SESI_JAM = 12;

function secret_() {
  let s = prop_('SESSION_SECRET');
  if (!s) { s = acak_(64); setProp_('SESSION_SECRET', s); }
  return s;
}

function hmac_(s) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(s, secret_())).replace(/=+$/, '');
}

function signToken_(p) {
  const body = Utilities.base64EncodeWebSafe(JSON.stringify(p)).replace(/=+$/, '');
  return body + '.' + hmac_(body);
}

function buatSesi_(email, role, nama, darurat) {
  const now = Date.now();
  return signToken_({ e: email, r: role, n: nama || '', i: now, x: now + SESI_JAM * 3600e3, d: darurat ? 1 : 0 });
}

function verifyToken_(t) {
  try {
    const parts = String(t || '').split('.');
    if (parts.length !== 2 || !samaAman_(hmac_(parts[0]), parts[1])) return null;
    let b = parts[0]; while (b.length % 4) b += '=';
    const p = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(b)).getDataAsString());
    if (!p.x || p.x < Date.now()) return null;

    const rev = Number(CacheService.getScriptCache().get('rev_' + p.e) || prop_('REV_' + p.e) || 0);
    if (p.i < rev) return null; // Sesi telah dicabut

    return { email: p.e, role: p.r, nama: p.n || '', exp: p.x, darurat: !!p.d };
  } catch (e) {
    return null;
  }
}

function revokeAll_(email) {
  const t = String(Date.now());
  setProp_('REV_' + email, t);
  CacheService.getScriptCache().put('rev_' + email, t, 21600);
}

function rotasiSecretSesi() {
  setProp_('SESSION_SECRET', acak_(64));
  Logger.log('✅ SESSION_SECRET dirotasi — semua sesi aktif berakhir.');
}
```

### 4. Setup Otomatis yang Aman
```javascript
function setupRahasia_() {
  secret_(); // Generate SESSION_SECRET jika belum ada
  if (!prop_('EMERGENCY_PASS_HASH')) {
    const sandi = sandiAcak_(16);
    const salt = Utilities.getUuid();
    setProps_({
      EMERGENCY_USER: 'darurat',
      EMERGENCY_SALT: salt,
      EMERGENCY_PASS_HASH: hashPass_(sandi, salt)
    });
    Logger.log('🔐 AKSES DARURAT (Catat sekarang — hanya tampil sekali di log ini):');
    Logger.log('   Username   : darurat');
    Logger.log('   Password   : ' + sandi);
  }
}

function resetAksesDarurat() {
  const p = sandiAcak_(16);
  const salt = Utilities.getUuid();
  setProps_({
    EMERGENCY_USER: 'darurat',
    EMERGENCY_SALT: salt,
    EMERGENCY_PASS_HASH: hashPass_(p, salt)
  });
  delProp_('DARURAT_KUNCI_SAMPAI');
  revokeAll_('darurat');
  Logger.log('🔐 Akses darurat baru direset: darurat / ' + p);
}
```

### 5. Redaksi Otomatis Log & Audit
```javascript
const POLA_RAHASIA = /(token|password|passwd|sandi|secret|rahasia|credential|kredensial|api[_-]?key|apikey|hash|salt|authorization|otp|pin)/i;

function redaksi_(o, depth = 0) {
  if (o === null || typeof o !== 'object' || depth > 4) return o;
  if (Array.isArray(o)) return o.map(x => redaksi_(x, depth + 1));
  const out = {};
  Object.keys(o).forEach(k => {
    out[k] = POLA_RAHASIA.test(k) ? '[DISAMARKAN]' : redaksi_(o[k], depth + 1);
  });
  return out;
}
```

---

## 📋 Checklist Validasi Keamanan Sebelum Serah Terima

- [ ] Tidak ada literal secret (token, sandi, hash, API key) di seluruh repositori frontend & backend.
- [ ] Sheet database tidak memuat kolom rahasia Kelas A.
- [ ] UI Dashboard hanya menampilkan token pihak ketiga dalam format tersamar (`ABCD••••••xyz`).
- [ ] `setupAppEnvironment()` bersifat idempoten (tidak menimpa `SESSION_SECRET` yang ada).
- [ ] Mekanisme proteksi brute-force akses darurat aktif (terkunci 15 menit setelah 5x gagal).
- [ ] Endpoint `simpanRahasia` memiliki allowlist ketat untuk mencegah penimpaan properti sistem.
- [ ] Frontend hanya memiliki `GAS_URL` di `config.js`.
