---
name: gas-scale-turbo
description: Pola optimasi skala tinggi untuk aplikasi Google Apps Script (GAS) saat data sudah besar (500+ member aktif). Mengurangi eksekusi server, memangkas operasi baca/tulis Sheets, antrean notifikasi asynchronous di luar lock, cache besar ber-chunking (CacheX), dan warmup 3 lapis tanpa mengubah skema data spreadsheet.
---
# GAS Scale Turbo — Membuat App GAS Tetap Cepat Saat Data Sudah Besar

Skill ini merangkum pola yang terbukti mempercepat aplikasi Google Apps Script (GAS) skala produksi saat data mulai membengkak:
- Buka panel admin: 8 → 4 eksekusi server, buka ulang 5 → 1.
- Aksi simpan tidak lagi memblokir UI menunggu kirim email/WA.
- Blast massal tidak mengunci server via Lease Cache (bukan memegang `LockService` bermenit-menit).
- Tulis Sheets per putaran blast: memangkas puluhan ribu sel menjadi blok baris kontigu ringkas.
- **Data suci**: Tanpa menambah/mengubah satu pun sheet, kolom, atau baris.

Gunakan skill ini untuk aplikasi GAS yang sudah berjalan di produksi dan mulai terasa lambat/terkendala limit kuota.

Semua komunikasi dan komentar kode dalam Bahasa Indonesia.

---

## 0. Aturan Emas (Non-Negotiable)

1. **Data Suci**: Jangan ubah struktur sheet, nama kolom, atau urutan baris. Optimasi adalah mengubah cara baca/tulis kode server, bukan isi datanya.
2. **Endpoint & URL Tetap**: Nama rute/action, format JSON respons, URL `/exec`, dan file `config.js` tidak berubah. Menambahkan field baru diperbolehkan (`ms`, `nq`, `v`, `cached`), tetapi jangan menghapus field lama.
3. **Kompatibilitas Silang**: Frontend baru harus tetap bisa berbicara dengan backend lama, dan sebaliknya.
4. **Sesi Lama Tetap Berlaku**: Member/user tidak boleh dipaksa logout massal karena pembaruan skrip.
5. **Ukur Dulu, Buktikan dengan Angka**: Setiap klaim performa wajib disertai metrik angka nyata (jumlah eksekusi server, sel yang dibaca/ditulis, respons time).
6. **Setup Idempoten**: Fungsi setup (`setupVxx()`) hanya menyiapkan kunci cache, verifikasi HMAC, dan pemicu (trigger) — tidak pernah menulis data ke spreadsheet.

---

## 1. Alur Kerja Optimasi

1. **Pemetaan Sistem**: Petakan seluruh rute API, penggunaan LockService, pemanggilan Sheets API, antrean trigger, dan notifikasi.
2. **Audit Gejala**: Gunakan checklist audit untuk mengidentifikasi penyebab bottleneck utama.
3. **Backend Patch**: Terapkan pola CacheX, antrean notifikasi di luar lock, penulisan blok kontigu, dan HMAC session.
4. **Frontend Patch**: Terapkan SWR dengan TTL, deduplikasi in-flight request, batcher pemanggil API, dan render tabel tanpa `destroy()`.
5. **Verifikasi & Deployment**: Uji kompatibilitas dan deploy versi baru via **Manage deployments → Edit → New version**.

---

## 2. Checklist Gejala & Penyebab Bottleneck

| Kode | Gejala di Kode | Dampak Saat Data Membesar |
| :--- | :--- | :--- |
| **A** | Kirim Email/WA di dalam `LockService` atau jalur response | User menunggu 1–3 detik; aksi user lain ikut antre atau timeout. |
| **B** | Blast notifikasi panjang memegang `LockService` | Semua proses simpan dan transaksi pengguna lain macet. |
| **C** | Aksi tulis menghanguskan seluruh cache global | Server terus membangun ulang ratusan cache member secara berulang. |
| **D** | Nilai cache melebihi 100 KB tanpa di-chunk | Operasi `CacheService.put` gagal diam-diam; Sheets dibaca setiap request. |
| **E** | Menu admin membaca seluruh data Sheet setiap dibuka | Panel admin semakin lambat seiring bertambahnya baris database. |
| **F** | Menulis update sel satu per satu atau menimpa seluruh sheet | Menghabiskan waktu eksekusi dan kuota API Google Sheets. |
| **G** | Polling frontend konstan tanpa mendeteksi aktivitas user | Menghabiskan jatah 30 eksekusi bersamaan (concurrent quota). |

---

## 3. Pola Backend Inti (`Kode.gs`)

### 3.1 Telemetri & Pengukuran Server
```javascript
function doPost(e) {
  const t0 = Date.now();
  let body = {}, res;
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    res = dispatch(body);
  } catch (err) {
    res = fail(err && err.message ? err.message : String(err));
  }
  res.ms = Date.now() - t0;
  res.v = APP_VERSION;
  if (res.ms > 4000) queueLog('-', 'SYSTEM', 'SLOW', (body.action || '') + ' ' + res.ms + ' ms', '');
  return ContentService.createTextOutput(JSON.stringify(res)).setMimeType(ContentService.MimeType.JSON);
}
```

### 3.2 Pemecahan Cache Besar (`CacheX` - Batas 100 KB)
```javascript
const CacheX = {
  SZ: 50000, // Ukuran aman per partisi (karakter)
  c: function () { return CacheService.getScriptCache(); },
  get: function (key) {
    try {
      const c = this.c(), head = c.get(key);
      if (head == null) return null;
      if (head.indexOf('__chunks:') !== 0) return JSON.parse(head);
      const n = +head.slice(9), keys = [];
      for (let i = 0; i < n; i++) keys.push(key + '#' + i);
      const parts = c.getAll(keys);
      let s = '';
      for (let i = 0; i < n; i++) {
        if (parts[keys[i]] == null) return null;
        s += parts[keys[i]];
      }
      return JSON.parse(s);
    } catch (e) { return null; }
  },
  put: function (key, val, ttl) {
    try {
      const s = JSON.stringify(val), c = this.c();
      if (s.length <= this.SZ) { c.put(key, s, ttl); return true; }
      const n = Math.ceil(s.length / this.SZ);
      if (n > 20) return false; // Hindari cache > 1MB
      const m = {};
      for (let i = 0; i < n; i++) m[key + '#' + i] = s.substr(i * this.SZ, this.SZ);
      c.putAll(m, ttl);
      c.put(key, '__chunks:' + n, ttl); // Metadata chunk ditulis terakhir
      return true;
    } catch (e) { return false; }
  }
};
```

### 3.3 Cache Berversi & Invalidasi Terarah
Hindari menghapus cache satu per satu. Naikkan versi scope:
```javascript
function bump(scope) {
  CacheService.getScriptCache().put('ver_' + scope, String(Date.now()), 21600);
}

function bumpUser_(email) {
  if (email) bump('u_' + email.toLowerCase());
}

// Key cache member menggabungkan versi global dan versi user
function bootKey_(email) {
  const vg = CacheService.getScriptCache().get('ver_global') || '0';
  const vu = CacheService.getScriptCache().get('ver_u_' + email.toLowerCase()) || '0';
  return 'boot_' + vg + '_' + vu + '_' + email;
}
```

### 3.4 Antrean Notifikasi (Email/WA Keluar dari Jalur Respons)
```javascript
let _IN_WEB = false;
const _NQ = [];

function notifGate_(fnName, args) {
  if (_IN_WEB) {
    _NQ.push({ f: fnName, a: args });
    return true; // Tunda pengiriman ke antrean
  }
  return false;
}

// Di akhir doPost: Simpan _NQ ke antrean cache, kembalikan res.nq ke klien
// Klien/background trigger yang akan mengeksekusi (drain) notifikasi di luar lock
```

### 3.5 Tulis Rentang Blok Kontigu (Bukan Seluruh Sheet)
```javascript
function updateWhere(name, keyCol, patchesByKey) {
  const sh = getSheet(name), v = sh.getDataRange().getValues(), h = v[0], ki = h.indexOf(keyCol);
  let min = Infinity, max = -1;
  for (let i = 1; i < v.length; i++) {
    const p = patchesByKey[String(v[i][ki])];
    if (!p) continue;
    Object.keys(p).forEach(k => {
      const c = h.indexOf(k);
      if (c > -1) v[i][c] = p[k];
    });
    min = Math.min(min, i);
    max = Math.max(max, i);
  }
  if (max > -1) {
    sh.getRange(min + 1, 1, max - min + 1, h.length).setValues(v.slice(min, max + 1));
  }
}
```

---

## 4. Pola Frontend Teroptimasi

### 4.1 Deduplikasi Request In-Flight & Epoch Tulis
```javascript
const _inflight = {};
let _writeEpoch = 0;

async function api(action, data, opts) {
  if (!/^(get|list|fetch|read|boot)/i.test(action)) {
    _writeEpoch++; // Operasi tulis membatalkan sharing in-flight cache
    return apiRun(action, data, opts, false);
  }
  const k = _writeEpoch + '|' + action + '|' + JSON.stringify(data || {});
  if (_inflight[k]) return _inflight[k]; // Request kembar menumpang promise yang sama

  const p = apiRun(action, data, opts, true);
  _inflight[k] = p;
  p.then(() => delete _inflight[k], () => delete _inflight[k]);
  return p;
}
```

### 4.2 Batcher Otomatis
Kumpulkan beberapa panggilan API read dalam tick event-loop yang sama (`setTimeout 0`) menjadi satu pemanggilan `api('batch', { calls })`.

### 4.3 Polling Adaptif Sesuai Aktivitas
- Hentikan polling jika tab tidak aktif (`document.visibilityState !== 'visible'`).
- Perpanjang interval polling saat pengguna tidak berinteraksi (15s saat aktif → 60s saat diam).

---

## 5. Checklist Verifikasi Sebelum Rilis Update

- [ ] Tidak ada perubahan struktur sheet atau nama kolom pada spreadsheet database.
- [ ] Token sesi lama tetap bisa membaca data tanpa memaksa user login ulang.
- [ ] Pengiriman email/WA tidak dieksekusi di dalam blok `LockService`.
- [ ] Nilai cache > 50 KB berhasil dipecah menjadi beberapa chunk.
- [ ] DataTables diperbarui dengan `clear().rows.add().draw(false)` tanpa memanggil `.destroy()`.
- [ ] Update dilakukan via **Manage deployments → Edit → New version** (URL `/exec` tetap sama).
