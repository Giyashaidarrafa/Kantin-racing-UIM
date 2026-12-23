const APP_VERSION = '1.1.0';
const SESSION_TTL_SECONDS = 4 * 60 * 60;
const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_LOCK_SECONDS = 15 * 60;
const HEADERS = {
  Users: ['id', 'email', 'name', 'role', 'canteenId', 'canteenName', 'phone', 'active', 'optOut', 'createdAt', 'updatedAt', 'passwordSalt', 'passwordHash', 'mustChangePassword'],
  Canteens: ['id', 'name', 'location', 'openTime', 'closeTime', 'active'],
  Menu: ['id', 'canteenId', 'canteenName', 'name', 'description', 'category', 'price', 'imageUrl', 'available', 'updatedAt'],
  Orders: ['id', 'code', 'userId', 'email', 'customerName', 'canteenId', 'canteenName', 'pickupTime', 'subtotal', 'total', 'status', 'paymentStatus', 'note', 'contactPhone', 'waConsent', 'createdAt', 'updatedAt', 'idempotencyKey'],
  OrderItems: ['id', 'orderId', 'menuId', 'menuName', 'qty', 'price', 'subtotal', 'note'],
  ActivityLog: ['id', 'at', 'userId', 'email', 'action', 'entity', 'entityId', 'summary'],
  AppSettings: ['key', 'value', 'label', 'updatedAt'],
  AntrianNotif: ['AntrianID', 'Kanal', 'Tujuan', 'NamaPenerima', 'Subjek', 'Pesan', 'Event', 'RefID', 'BlastID', 'Status', 'Percobaan', 'Respon', 'DibuatPada', 'DikirimPada'],
  BlastWA: ['BlastID', 'Judul', 'Pesan', 'Sasaran', 'Total', 'Terkirim', 'Gagal', 'UkuranBatch', 'JedaDetik', 'Status', 'DibuatOleh', 'Tanggal', 'SelesaiPada'],
  CRM_Kontak: ['KontakID', 'Nama', 'Email', 'NoWA', 'Segmen', 'Sumber', 'RefID', 'Tag', 'StatusWA', 'CekWAAt', 'EmailValid', 'OptOut', 'Catatan', 'JumlahPesan', 'TerakhirDihubungi', 'Info', 'DibuatPada', 'DiperbaruiPada'],
  CRM_Interaksi: ['InteraksiID', 'KontakID', 'Kanal', 'Arah', 'Ringkasan', 'RefID', 'Oleh', 'Tanggal']
};
const _PROPS = PropertiesService.getScriptProperties();
let _PROP_MEMO = null;

function doGet(e) {
  const started = Date.now();
  try {
    const action = String((e && e.parameter && e.parameter.action) || 'health');
    let data;
    if (action === 'health') data = { status: 'ok', version: APP_VERSION };
    else if (action === 'menu') data = publicMenu_();
    else throw safeError_('Aksi GET tidak dikenal.');
    return response_({ success: true, data: data, version: APP_VERSION, ms: Date.now() - started });
  } catch (error) {
    return response_({ success: false, message: error.safeMessage || 'Permintaan tidak dapat diproses.', version: APP_VERSION, ms: Date.now() - started });
  }
}

function doPost(e) {
  const started = Date.now();
  let action = '';
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : '';
    if (!raw || raw.length > 3000000) throw safeError_('Permintaan kosong atau terlalu besar.');
    const request = JSON.parse(raw);
    action = String(request.action || '');
    const data = request.data || {};
    let result;
    if (action === 'auth.login') result = login_(data);
    else if (action === 'auth.password.change') result = changePassword_(data, requireSession_(request.token));
    else if (action === 'auth.me') result = { user: publicUser_(requireSession_(request.token)) };
    else {
      const session = requireSession_(request.token);
      if (session.mustChangePassword && action !== 'auth.logout') {
        throw safeError_('Ganti password sementara terlebih dahulu untuk melanjutkan.');
      }
      result = dispatch_(action, data, session);
    }
    return response_({ success: true, data: result, version: APP_VERSION, ms: Date.now() - started });
  } catch (error) {
    const message = error && error.safeMessage ? error.safeMessage : 'Terjadi kesalahan server. Silakan coba lagi.';
    logEvent_('SYSTEM', action || 'request', '', message);
    return response_({ success: false, message: message, version: APP_VERSION, ms: Date.now() - started });
  }
}

function response_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

function safeError_(message) {
  const error = new Error(message);
  error.safeMessage = message;
  return error;
}

function prop_(key, fallback) {
  if (!_PROP_MEMO) _PROP_MEMO = _PROPS.getProperties();
  const value = _PROP_MEMO[key];
  return value === undefined || value === null || value === '' ? (fallback === undefined ? '' : fallback) : value;
}

function setProp_(key, value) {
  _PROPS.setProperty(key, String(value));
  if (_PROP_MEMO) _PROP_MEMO[key] = String(value);
}

function setProps_(values) {
  _PROPS.setProperties(values);
  if (_PROP_MEMO) Object.keys(values).forEach(function (key) { _PROP_MEMO[key] = String(values[key]); });
}

function delProp_(key) {
  _PROPS.deleteProperty(key);
  if (_PROP_MEMO) delete _PROP_MEMO[key];
}

function setupAppEnvironment(initialAdminEmail, allowedDomain) {
  const savedId = prop_('SPREADSHEET_ID');
  if (savedId) {
    const existing = SpreadsheetApp.openById(savedId);
    ensureTrigger_();
    Logger.log('Setup sudah tersedia: ' + existing.getUrl());
    return existing.getUrl();
  }

  const adminEmail = normalizeEmail_(initialAdminEmail);
  const domain = String(allowedDomain || '').trim().toLowerCase().replace(/^@/, '');
  if (!isEmail_(adminEmail) || !domain || adminEmail.split('@')[1] !== domain) {
    throw new Error('Masukkan email admin awal dan domain kampus yang valid, misalnya admin@kampus.ac.id dan kampus.ac.id.');
  }

  const root = DriveApp.createFolder('Kantin racing UIM');
  const uploads = root.createFolder('Foto Menu');
  const exports = root.createFolder('Ekspor Laporan');
  const ss = SpreadsheetApp.create('Database — Kantin racing UIM');
  DriveApp.getFileById(ss.getId()).moveTo(root);

  Object.keys(HEADERS).forEach(function (name, index) {
    const sheet = index === 0 ? ss.getSheets()[0] : ss.insertSheet();
    sheet.setName(name);
    sheet.getRange(1, 1, 1, HEADERS[name].length).setValues([HEADERS[name]]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS[name].length).setFontWeight('bold');
  });

  const now = new Date();
  const users = ss.getSheetByName('Users');
  users.getRange(2, 1, 1, HEADERS.Users.length).setValues([[
    Utilities.getUuid(), adminEmail, 'Admin UIM', 'Admin', '', '', '', true, false, now, now, '', '', false
  ]]);
  const canteens = [
    ['CAN-UTAMA', 'Kantin Utama UIM — Gedung A', 'Gedung A', '07:00', '17:00', true],
    ['CAN-EKO', 'Kantin Ekonomi — Warung Bu Sari', 'Fakultas Ekonomi', '07:00', '17:00', true],
    ['CAN-PUSAT', 'Kantin Pusat — Koperasi', 'Area pusat kampus', '07:00', '17:00', true]
  ];
  ss.getSheetByName('Canteens').getRange(2, 1, canteens.length, canteens[0].length).setValues(canteens);
  const initialMenu = [
    ['MENU-001', 'CAN-UTAMA', canteens[0][1], 'Nasi Goreng Spesial UIM', 'Nasi goreng dengan telur dan kerupuk.', 'Makanan Berat', 18000, '', true, now],
    ['MENU-002', 'CAN-UTAMA', canteens[0][1], 'Ayam Geprek Sambal Bawang', 'Ayam geprek, sambal bawang, dan nasi.', 'Makanan Berat', 20000, '', true, now],
    ['MENU-003', 'CAN-UTAMA', canteens[0][1], 'Paket Hemat Mahasiswa A', 'Paket makan siang praktis.', 'Paket Hemat', 20000, '', true, now],
    ['MENU-004', 'CAN-UTAMA', canteens[0][1], 'Es Teh Manis Jumbo', 'Teh manis dingin ukuran jumbo.', 'Minuman', 5000, '', true, now],
    ['MENU-005', 'CAN-EKO', canteens[1][1], 'Kopi Susu Gula Aren', 'Kopi susu dengan gula aren.', 'Minuman', 12000, '', true, now]
  ];
  ss.getSheetByName('Menu').getRange(2, 1, initialMenu.length, initialMenu[0].length).setValues(initialMenu);
  const settings = [
    ['NOTIF_WA_AKTIF', 'false', 'Aktifkan notifikasi WhatsApp transaksi'],
    ['NOTIF_EMAIL_AKTIF', 'false', 'Aktifkan notifikasi email transaksi'],
    ['NOTIF_TEMPLATE', 'Pesanan {kode} sekarang berstatus {status}.', 'Template notifikasi transaksi'],
    ['NOTIF_MATRIKS', '{"ORDER_CREATED":true,"ORDER_STATUS":true,"PROMO_BLAST":true}', 'Aktivasi notifikasi per kejadian']
  ];
  ss.getSheetByName('AppSettings').getRange(2, 1, settings.length, settings[0].length).setValues(settings);

  setProps_({
    SPREADSHEET_ID: ss.getId(),
    ROOT_FOLDER_ID: root.getId(),
    UPLOADS_FOLDER_ID: uploads.getId(),
    EXPORTS_FOLDER_ID: exports.getId(),
    ALLOWED_DOMAIN: domain,
    ORDER_SEQUENCE: '0',
    ORDER_SEQUENCE_DATE: ''
  });
  secret_();
  ensureTrigger_();
  Logger.log('Database siap: ' + ss.getUrl());
  Logger.log('Folder aplikasi: ' + root.getUrl());
  return ss.getUrl();
}

function initializeInitialAdminPassword() {
  const email = normalizeEmail_(prop_('INITIAL_ADMIN_EMAIL'));
  const password = prop_('INITIAL_ADMIN_PASSWORD');
  if (!isEmail_(email) || !password) throw new Error('Atur sementara INITIAL_ADMIN_EMAIL dan INITIAL_ADMIN_PASSWORD pada Script Properties.');
  validatePassword_(password);
  ensureUsersSchema_();
  const user = readRows_('Users').find(function (item) { return normalizeEmail_(item.email) === email && String(item.role) === 'Admin'; });
  if (!user) throw new Error('Akun Admin untuk email tersebut tidak ditemukan.');
  if (user.passwordHash) throw new Error('Password akun ini sudah pernah diatur. Reset password melalui akun Admin.');
  const salt = newPasswordSalt_();
  const patch = {};
  patch[String(user.id)] = {
    passwordSalt: salt,
    passwordHash: hashPassword_(password, salt),
    mustChangePassword: false,
    updatedAt: new Date()
  };
  patchRows_('Users', 'id', patch);
  delProp_('INITIAL_ADMIN_EMAIL');
  delProp_('INITIAL_ADMIN_PASSWORD');
  Logger.log('Password awal Admin berhasil disimpan. Nilai sementara telah dihapus dari Script Properties.');
}

function getSheet_(name) {
  const spreadsheetId = prop_('SPREADSHEET_ID');
  if (!spreadsheetId) throw safeError_('Database belum disiapkan. Jalankan setupAppEnvironment().');
  const sheet = SpreadsheetApp.openById(spreadsheetId).getSheetByName(name);
  if (!sheet) throw safeError_('Sheet ' + name + ' tidak ditemukan. Jalankan setupAppEnvironment() untuk memperbaiki database.');
  return sheet;
}

function readRows_(name) {
  const sheet = getSheet_(name);
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  const headers = values[0].map(String);
  return values.slice(1).filter(function (row) { return row.some(function (cell) { return cell !== ''; }); }).map(function (row) {
    const output = {};
    headers.forEach(function (header, index) {
      let value = row[index];
      if (value instanceof Date) value = value.toISOString();
      output[header] = value;
    });
    return output;
  });
}

function appendRows_(name, objects) {
  if (!objects || !objects.length) return;
  const headers = HEADERS[name];
  const sheet = getSheet_(name);
  const rows = objects.map(function (item) { return headers.map(function (header) { return item[header] === undefined ? '' : item[header]; }); });
  sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, headers.length).setValues(rows);
}

function patchRows_(name, keyName, patches) {
  const sheet = getSheet_(name);
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return 0;
  const headers = values[0].map(String);
  const keyIndex = headers.indexOf(keyName);
  if (keyIndex < 0) throw safeError_('Kolom kunci tidak tersedia pada sheet ' + name + '.');
  let min = Infinity;
  let max = -1;
  let changed = 0;
  for (let rowIndex = 1; rowIndex < values.length; rowIndex++) {
    const patch = patches[String(values[rowIndex][keyIndex])];
    if (!patch) continue;
    Object.keys(patch).forEach(function (field) {
      const column = headers.indexOf(field);
      if (column >= 0) values[rowIndex][column] = patch[field];
    });
    min = Math.min(min, rowIndex);
    max = Math.max(max, rowIndex);
    changed++;
  }
  if (max >= min) sheet.getRange(min + 1, 1, max - min + 1, headers.length).setValues(values.slice(min, max + 1));
  return changed;
}

function publicMenu_() {
  const key = 'public_menu_v1';
  const cached = CacheService.getScriptCache().get(key);
  if (cached) return JSON.parse(cached);
  const result = readRows_('Menu').map(publicMenuItem_);
  CacheService.getScriptCache().put(key, JSON.stringify(result), 60);
  return result;
}

function publicMenuItem_(item) {
  return {
    id: String(item.id),
    name: String(item.name),
    category: String(item.category || ''),
    description: String(item.description || ''),
    price: Number(item.price) || 0,
    imageUrl: String(item.imageUrl || ''),
    available: truthy_(item.available),
    canteenId: String(item.canteenId || ''),
    canteen: String(item.canteenName || '')
  };
}

function dispatch_(action, data, session) {
  switch (action) {
    case 'auth.logout':
      revokeAll_(session.email);
      return { loggedOut: true };
    case 'orders.create': return createOrder_(data, session);
    case 'orders.mine': return readOrders_(session, true);
    case 'orders.cancel': return cancelOrder_(data, session);
    case 'orders.confirmReceived': return confirmReceivedOrder_(data, session);
    case 'orders.transition': return transitionOrder_(data, session);
    case 'vendor.orders': requireRole_(session, ['Pedagang', 'Admin']); return readOrders_(session, false);
    case 'admin.orders': requireRole_(session, ['Admin']); return readOrders_(session, false);
    case 'vendor.dashboard': requireRole_(session, ['Pedagang', 'Admin']); return dashboard_(session, false);
    case 'admin.dashboard': requireRole_(session, ['Admin']); return dashboard_(session, true);
    case 'menu.list': requireRole_(session, ['Pedagang', 'Admin']); return listMenus_(session, true);
    case 'menu.save': requireRole_(session, ['Pedagang', 'Admin']); return saveMenu_(data, session);
    case 'admin.users.list': requireRole_(session, ['Admin']); return listUsers_();
    case 'admin.users.save': requireRole_(session, ['Admin']); return saveUser_(data, session);
    case 'admin.settings.get': requireRole_(session, ['Admin']); return adminSettings_();
    case 'admin.settings.save': requireRole_(session, ['Admin']); return saveAdminSettings_(data, session);
    case 'admin.reports': requireRole_(session, ['Admin']); return reportData_(data, session);
    case 'vendor.reports': requireRole_(session, ['Pedagang', 'Admin']); return reportData_(data, session);
    case 'crm.preference': return getContactPreference_(session);
    case 'crm.optout': return setOptOut_(data, session);
    case 'crm.blast': requireRole_(session, ['Admin']); return createBlast_(data, session);
    case 'migration.scan': requireRole_(session, ['Admin']); return migrationScan_(data);
    case 'migration.run': requireRole_(session, ['Admin']); return migrationRun_(data);
    default: throw safeError_('Aksi tidak dikenal.');
  }
}

function login_(data) {
  ensureUsersSchema_();
  const email = normalizeEmail_(data.email);
  const password = String(data.password || '');
  if (!isEmail_(email) || password.length > 128) throw safeError_('Email atau kata sandi salah.');
  assertLoginAllowed_(email);
  const users = readRows_('Users');
  let user = users.find(function (item) { return normalizeEmail_(item.email) === email; });
  const validPassword = user && user.passwordSalt && user.passwordHash &&
    safeEqual_(hashPassword_(password, String(user.passwordSalt)), String(user.passwordHash));
  if (!validPassword || !truthy_(user.active)) {
    recordLoginFailure_(email);
    throw safeError_('Email atau kata sandi salah.');
  }
  clearLoginFailures_(email);
  return issueSession_(user);
}

function issueSession_(user) {
  const now = Date.now();
  const mustChangePassword = truthy_(user.mustChangePassword);
  const token = signToken_({
    v: 2,
    e: normalizeEmail_(user.email), r: String(user.role), n: String(user.name), u: String(user.id),
    c: String(user.canteenId || ''), cn: String(user.canteenName || ''), i: now,
    p: mustChangePassword, x: now + SESSION_TTL_SECONDS * 1000
  });
  return { token: token, user: publicUser_(user) };
}

function changePassword_(data, session) {
  ensureUsersSchema_();
  const password = String(data.password || '');
  const confirmation = String(data.confirmPassword || '');
  validatePassword_(password);
  if (password !== confirmation) throw safeError_('Konfirmasi password tidak sama.');
  const users = readRows_('Users');
  const user = users.find(function (item) { return normalizeEmail_(item.email) === session.email; });
  if (!user || !truthy_(user.active)) throw safeError_('Akun tidak aktif atau tidak ditemukan.');
  const salt = newPasswordSalt_();
  const patch = {};
  patch[String(user.id)] = {
    passwordSalt: salt,
    passwordHash: hashPassword_(password, salt),
    mustChangePassword: false,
    updatedAt: new Date()
  };
  patchRows_('Users', 'id', patch);
  revokeAll_(session.email);
  const updatedUser = Object.assign({}, user, patch[String(user.id)]);
  return issueSession_(updatedUser);
}

function ensureUsersSchema_() {
  const sheet = getSheet_('Users');
  const lastColumn = Math.max(sheet.getLastColumn(), 1);
  const headers = sheet.getRange(1, 1, 1, lastColumn).getValues()[0].map(String);
  const missing = ['passwordSalt', 'passwordHash', 'mustChangePassword'].filter(function (name) { return headers.indexOf(name) === -1; });
  if (missing.length) sheet.getRange(1, lastColumn + 1, 1, missing.length).setValues([missing]);
}

function validatePassword_(password) {
  if (String(password).length < 12 || String(password).length > 128) {
    throw safeError_('Password harus berisi 12–128 karakter.');
  }
}

function newPasswordSalt_() {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid()
  )).replace(/=+$/, '');
}

function passwordPepper_() {
  let pepper = prop_('PASSWORD_PEPPER');
  if (!pepper) {
    pepper = Utilities.base64EncodeWebSafe(Utilities.computeDigest(
      Utilities.DigestAlgorithm.SHA_256,
      Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid()
    ));
    setProp_('PASSWORD_PEPPER', pepper);
  }
  return pepper;
}

function hashPassword_(password, salt) {
  return Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature(String(salt) + ':' + String(password), passwordPepper_())
  ).replace(/=+$/, '');
}

function loginFailureKey_(email) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, normalizeEmail_(email));
  return 'LOGIN_FAIL_' + Utilities.base64EncodeWebSafe(digest).replace(/=+$/, '');
}

function assertLoginAllowed_(email) {
  const count = Number(CacheService.getScriptCache().get(loginFailureKey_(email))) || 0;
  if (count >= MAX_LOGIN_ATTEMPTS) throw safeError_('Terlalu banyak percobaan masuk. Coba lagi dalam 15 menit.');
}

function recordLoginFailure_(email) {
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    const cache = CacheService.getScriptCache();
    const key = loginFailureKey_(email);
    const count = Number(cache.get(key)) || 0;
    cache.put(key, String(Math.min(count + 1, MAX_LOGIN_ATTEMPTS)), LOGIN_LOCK_SECONDS);
  } finally {
    lock.releaseLock();
  }
}

function clearLoginFailures_(email) {
  CacheService.getScriptCache().remove(loginFailureKey_(email));
}

function publicUser_(user) {
  const active = user.active === undefined ? true : truthy_(user.active);
  return {
    id: String(user.id || user.u || ''),
    email: String(user.email || user.e || ''),
    name: String(user.name || user.n || ''),
    role: String(user.role || user.r || 'Pemesan'),
    canteenId: String(user.canteenId || user.c || ''),
    canteenName: String(user.canteenName || user.cn || ''),
    active: active,
    mustChangePassword: truthy_(user.mustChangePassword || user.p),
    status: active ? 'Aktif' : 'Nonaktif'
  };
}

function secret_() {
  let secret = prop_('SESSION_SECRET');
  if (!secret) {
    secret = Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid()));
    setProp_('SESSION_SECRET', secret);
  }
  return secret;
}

function signToken_(payload) {
  const body = Utilities.base64EncodeWebSafe(JSON.stringify(payload)).replace(/=+$/, '');
  const signature = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(body, secret_())).replace(/=+$/, '');
  return body + '.' + signature;
}

function verifyToken_(token) {
  try {
    const parts = String(token || '').split('.');
    if (parts.length !== 2) return null;
    const expected = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(parts[0], secret_())).replace(/=+$/, '');
    if (!safeEqual_(expected, parts[1])) return null;
    let encoded = parts[0];
    while (encoded.length % 4) encoded += '=';
    const payload = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(encoded)).getDataAsString());
    if (payload.v !== 2 || !payload.e || !payload.x || payload.x < Date.now()) return null;
    const rev = Number(prop_('REV_' + normalizeEmail_(payload.e), '0')) || 0;
    if (Number(payload.i) < rev) return null;
    return { email: normalizeEmail_(payload.e), role: String(payload.r), name: String(payload.n || ''), id: String(payload.u || ''), canteenId: String(payload.c || ''), canteenName: String(payload.cn || ''), mustChangePassword: payload.p === true };
  } catch (error) {
    return null;
  }
}

function requireSession_(token) {
  const session = verifyToken_(token);
  if (!session) throw safeError_('Sesi berakhir atau tidak valid. Silakan masuk kembali.');
  return session;
}

function safeEqual_(left, right) {
  left = String(left);
  right = String(right);
  if (left.length !== right.length) return false;
  let result = 0;
  for (let i = 0; i < left.length; i++) result |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return result === 0;
}

function requireRole_(session, allowed) {
  if (allowed.indexOf(session.role) === -1) throw safeError_('Akun tidak memiliki izin untuk melakukan tindakan ini.');
}

function createOrder_(data, session) {
  requireRole_(session, ['Pemesan']);
  const items = Array.isArray(data.items) ? data.items : [];
  if (!items.length || items.length > 30) throw safeError_('Pesanan harus memiliki 1–30 item.');
  const quantities = {};
  items.forEach(function (item) {
    const id = String(item.menuId || '');
    const qty = Number(item.qty);
    if (!id || !Number.isInteger(qty) || qty < 1 || qty > 50) throw safeError_('Jumlah item tidak valid.');
    quantities[id] = (quantities[id] || 0) + qty;
    if (quantities[id] > 50) throw safeError_('Jumlah satu menu tidak boleh lebih dari 50.');
  });
  const requestKey = String(data.idempotencyKey || '');
  const contactPhone = String(data.phone || '').trim() ? phone08_(data.phone) : '';
  if (contactPhone && !validPhone_(contactPhone)) throw safeError_('Nomor WhatsApp tidak valid.');
  const waConsent = data.waConsent === true;
  if (requestKey && requestKey.length > 100) throw safeError_('Kunci permintaan tidak valid.');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) throw safeError_('Layanan sedang sibuk. Silakan kirim pesanan kembali.');
  let order;
  try {
    if (requestKey) {
      const previous = readRows_('Orders').find(function (row) { return row.idempotencyKey === requestKey && normalizeEmail_(row.email) === session.email; });
      if (previous) return hydrateOrder_(previous);
    }
    const menuMap = {};
    readRows_('Menu').forEach(function (menu) { menuMap[String(menu.id)] = menu; });
    const selected = Object.keys(quantities).map(function (id) {
      const menu = menuMap[id];
      if (!menu || !truthy_(menu.available)) throw safeError_('Salah satu menu sudah tidak tersedia. Muat ulang menu.');
      return { menu: menu, qty: quantities[id], price: Number(menu.price) };
    });
    const canteenIds = selected.map(function (item) { return String(item.menu.canteenId); });
    if (canteenIds.some(function (id) { return id !== canteenIds[0]; })) throw safeError_('Satu pesanan hanya dapat berasal dari satu kantin.');
    const canteenId = canteenIds[0];
    if (session.role === 'Pedagang' && session.canteenId !== canteenId) throw safeError_('Pesanan harus dibuat untuk kantin yang sesuai dengan akun.');
    const subtotal = selected.reduce(function (sum, item) { return sum + item.price * item.qty; }, 0);
    const id = Utilities.getUuid();
    const code = nextOrderCode_();
    const now = new Date();
    const canteen = selected[0].menu.canteenName || String(data.canteen || '');
    order = {
      id: id, code: code, userId: session.id, email: session.email, customerName: session.name,
      canteenId: canteenId, canteenName: canteen, pickupTime: String(data.pickupTime || ''),
      subtotal: subtotal, total: subtotal, status: 'Menunggu', paymentStatus: 'Belum dibayar',
      note: String(data.note || '').slice(0, 300), contactPhone: contactPhone, waConsent: waConsent,
      createdAt: now, updatedAt: now, idempotencyKey: requestKey
    };
    appendRows_('Orders', [order]);
    appendRows_('OrderItems', selected.map(function (item) {
      return {
        id: Utilities.getUuid(), orderId: id, menuId: String(item.menu.id), menuName: String(item.menu.name),
        qty: item.qty, price: item.price, subtotal: item.qty * item.price, note: ''
      };
    }));
    logEvent_(session, 'ORDER_CREATED', 'Pesanan', id, code + ' dibuat');
  } finally {
    lock.releaseLock();
  }
  queueOrderNotification_('ORDER_CREATED', order);
  return hydrateOrder_(order);
}

function nextOrderCode_() {
  const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyMMdd');
  const priorDate = prop_('ORDER_SEQUENCE_DATE');
  const next = priorDate === today ? (Number(prop_('ORDER_SEQUENCE', '0')) || 0) + 1 : 1;
  setProps_({ ORDER_SEQUENCE_DATE: today, ORDER_SEQUENCE: String(next) });
  return 'KRM-' + today + '-' + ('0000' + next).slice(-4);
}

function hydrateOrder_(order) {
  return hydrateOrders_([order])[0];
}

function hydrateOrders_(orders) {
  const ids = {};
  orders.forEach(function (order) { ids[String(order.id)] = true; });
  const itemsByOrder = {};
  readRows_('OrderItems').forEach(function (item) {
    const orderId = String(item.orderId);
    if (!ids[orderId]) return;
    if (!itemsByOrder[orderId]) itemsByOrder[orderId] = [];
    itemsByOrder[orderId].push({
      id: item.id, menuId: item.menuId, name: item.menuName, qty: Number(item.qty),
      price: Number(item.price), subtotal: Number(item.subtotal)
    });
  });
  return orders.map(function (order) { return {
    id: String(order.id), code: String(order.code), customer: String(order.customerName || ''),
    email: String(order.email || ''), canteen: String(order.canteenName || ''), pickup: String(order.pickupTime || ''),
    total: Number(order.total) || 0, payment: String(order.paymentStatus || ''), status: String(order.status || ''),
    items: itemsByOrder[String(order.id)] || [], note: String(order.note || ''),
    createdAt: order.createdAt, updatedAt: order.updatedAt
  }; });
}

function readOrders_(session, ownOnly) {
  let rows = readRows_('Orders');
  if (ownOnly) rows = rows.filter(function (row) { return normalizeEmail_(row.email) === session.email; });
  else if (session.role === 'Pedagang') rows = rows.filter(function (row) { return String(row.canteenId) === session.canteenId; });
  rows.sort(function (a, b) { return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(); });
  return hydrateOrders_(rows.slice(0, 500));
}

function cancelOrder_(data, session) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) throw safeError_('Pesanan sedang diperbarui. Silakan coba lagi.');
  let updated;
  let row;
  try {
    row = readRows_('Orders').find(function (item) { return String(item.id) === String(data.id); });
    if (!row) throw safeError_('Pesanan tidak ditemukan.');
    if (session.role !== 'Admin' && normalizeEmail_(row.email) !== session.email) throw safeError_('Anda hanya dapat membatalkan pesanan sendiri.');
    if (['Menunggu', 'Diterima'].indexOf(String(row.status)) === -1) throw safeError_('Pesanan tidak dapat dibatalkan setelah mulai diproses.');
    const now = new Date();
    const patches = {}; patches[String(row.id)] = { status: 'Dibatalkan', updatedAt: now };
    patchRows_('Orders', 'id', patches);
    updated = Object.assign({}, row, patches[String(row.id)]);
  } finally {
    lock.releaseLock();
  }
  logEvent_(session, 'ORDER_CANCELLED', 'Pesanan', row.id, row.code + ' dibatalkan');
  queueOrderNotification_('ORDER_STATUS', updated);
  return hydrateOrder_(updated);
}

function transitionOrder_(data, session) {
  requireRole_(session, ['Pedagang', 'Admin']);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) throw safeError_('Pesanan sedang diperbarui. Silakan coba lagi.');
  let updated;
  let row;
  let next;
  try {
    row = readRows_('Orders').find(function (item) { return String(item.id) === String(data.id); });
    if (!row) throw safeError_('Pesanan tidak ditemukan.');
    if (session.role === 'Pedagang' && String(row.canteenId) !== session.canteenId) throw safeError_('Pesanan ini bukan milik kantin Anda.');
    const transitions = {
      'Menunggu': ['Diterima', 'Ditolak'],
      'Diterima': ['Diproses'],
      'Diproses': ['Siap diambil'],
      'Siap diambil': ['Selesai'],
      'Selesai': [],
      'Ditolak': [],
      'Dibatalkan': []
    };
    next = String(data.status || '');
    if (!transitions[String(row.status)] || transitions[String(row.status)].indexOf(next) === -1) throw safeError_('Perubahan status tidak diizinkan.');
    const payment = next === 'Selesai' ? 'Lunas' : String(row.paymentStatus);
    const now = new Date();
    const patch = {}; patch[String(row.id)] = { status: next, paymentStatus: payment, updatedAt: now };
    patchRows_('Orders', 'id', patch);
    updated = Object.assign({}, row, patch[String(row.id)]);
  } finally {
    lock.releaseLock();
  }
  logEvent_(session, 'ORDER_STATUS', 'Pesanan', row.id, row.code + ' menjadi ' + next);
  queueOrderNotification_('ORDER_STATUS', updated);
  return hydrateOrder_(updated);
}

function confirmReceivedOrder_(data, session) {
  requireRole_(session, ['Pemesan']);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) throw safeError_('Pesanan sedang diperbarui. Silakan coba lagi.');
  let updated;
  let row;
  try {
    row = readRows_('Orders').find(function (item) { return String(item.id) === String(data.id); });
    if (!row) throw safeError_('Pesanan tidak ditemukan.');
    if (normalizeEmail_(row.email) !== normalizeEmail_(session.email)) throw safeError_('Pesanan ini bukan milik akun Anda.');
    if (String(row.status) !== 'Siap diambil') throw safeError_('Pesanan hanya dapat dikonfirmasi setelah siap diambil.');
    const now = new Date();
    const patch = { status: 'Selesai', paymentStatus: 'Lunas', updatedAt: now };
    const patches = {}; patches[String(row.id)] = patch;
    patchRows_('Orders', 'id', patches);
    updated = Object.assign({}, row, patch);
  } finally {
    lock.releaseLock();
  }
  logEvent_(session, 'ORDER_STATUS', 'Pesanan', row.id, row.code + ' dikonfirmasi Pemesan sebagai selesai');
  queueOrderNotification_('ORDER_STATUS', updated);
  return hydrateOrder_(updated);
}

function listMenus_(session, includeUnavailable) {
  const menus = readRows_('Menu').filter(function (menu) {
    return session.role !== 'Pedagang' || String(menu.canteenId) === session.canteenId;
  }).filter(function (menu) { return includeUnavailable || truthy_(menu.available); });
  return menus.map(publicMenuItem_);
}

function saveMenu_(data, session) {
  const name = String(data.name || '').trim();
  const category = String(data.category || '').trim();
  const price = Number(data.price);
  if (!name || name.length > 80 || !category || !Number.isFinite(price) || price < 1 || price > 100000000) throw safeError_('Nama, kategori, dan harga menu wajib diisi dengan benar.');
  const id = String(data.id || Utilities.getUuid());
  const selectedCanteen = resolveCanteen_(data.canteenId || data.canteen || data.canteenName || session.canteenId || session.canteenName);
  let canteenId = selectedCanteen ? String(selectedCanteen.id) : String(session.canteenId || '');
  let canteenName = selectedCanteen ? String(selectedCanteen.name) : String(session.canteenName || '');
  if (session.role === 'Pedagang' && (!canteenId || canteenId !== session.canteenId)) throw safeError_('Pedagang hanya dapat mengelola menu kantinnya sendiri.');
  if (!selectedCanteen) throw safeError_('Pilih kantin yang valid untuk menu ini.');
  const existing = readRows_('Menu').find(function (row) { return String(row.id) === id; });
  if (existing && session.role === 'Pedagang' && String(existing.canteenId) !== session.canteenId) {
    throw safeError_('Menu ini bukan milik kantin Anda.');
  }
  const imageUrl = data.image ? saveMenuImage_(data.image) : String((existing && existing.imageUrl) || '');
  const record = {
    id: id, canteenId: canteenId, canteenName: canteenName, name: name,
    description: String(data.description || '').slice(0, 300), category: category, price: price,
    imageUrl: imageUrl,
    available: data.available === false || String(data.available).toLowerCase() === 'false' ? false : true,
    updatedAt: new Date()
  };
  if (existing) {
    const patch = {}; patch[id] = record;
    patchRows_('Menu', 'id', patch);
  } else appendRows_('Menu', [record]);
  CacheService.getScriptCache().remove('public_menu_v1');
  logEvent_(session, 'MENU_SAVED', 'Menu', id, name + ' disimpan');
  return publicMenuItem_(record);
}

function saveMenuImage_(image) {
  const mimeType = String(image.mimeType || '');
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  const encoded = String(image.base64 || '');
  if (allowedTypes.indexOf(mimeType) === -1 || !encoded || encoded.length > 2800000) {
    throw safeError_('Foto harus berupa JPG, PNG, atau WebP dengan ukuran maksimal 2 MB.');
  }
  const folderId = prop_('UPLOADS_FOLDER_ID');
  if (!folderId) throw safeError_('Folder foto menu belum disiapkan.');
  const bytes = Utilities.base64Decode(encoded);
  if (bytes.length > 2 * 1024 * 1024) throw safeError_('Ukuran foto maksimal 2 MB.');
  const safeName = String(image.name || 'menu').replace(/[^\w.-]/g, '_').slice(0, 80);
  const file = DriveApp.getFolderById(folderId).createFile(Utilities.newBlob(bytes, mimeType, safeName));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(file.getId()) + '&sz=w1000';
}

function listUsers_() {
  ensureUsersSchema_();
  return readRows_('Users').map(publicUser_);
}

function saveUser_(data, session) {
  ensureUsersSchema_();
  const email = normalizeEmail_(data.email);
  const name = String(data.name || '').trim();
  const role = String(data.role || 'Pemesan');
  const password = String(data.password || '');
  if (!isEmail_(email) || !name || name.length > 100 || ['Admin', 'Pedagang', 'Pemesan'].indexOf(role) === -1) throw safeError_('Data pengguna tidak valid.');
  const users = readRows_('Users');
  const existing = users.find(function (user) { return String(user.id) === String(data.id || '') || normalizeEmail_(user.email) === email; });
  if (!existing && !password) throw safeError_('Akun baru wajib memiliki password sementara minimal 12 karakter.');
  const canteen = role === 'Pedagang' ? resolveCanteen_(data.canteenId || data.canteen || '') : null;
  const canteenId = canteen ? String(canteen.id) : '';
  if (role === 'Pedagang' && !canteen) throw safeError_('Pilih kantin yang valid untuk akun pedagang.');
  if (existing && normalizeEmail_(existing.email) !== email) revokeAll_(normalizeEmail_(existing.email));
  const record = {
    id: existing ? existing.id : Utilities.getUuid(), email: email, name: name, role: role,
    canteenId: canteenId, canteenName: canteen ? String(canteen.name) : '',
    phone: String(data.phone || (existing && existing.phone) || '').slice(0, 30),
    active: data.active === false ? false : true, optOut: data.optOut === true || (existing && truthy_(existing.optOut)),
    createdAt: existing ? existing.createdAt : new Date(), updatedAt: new Date(),
    passwordSalt: existing ? String(existing.passwordSalt || '') : '',
    passwordHash: existing ? String(existing.passwordHash || '') : '',
    mustChangePassword: existing ? truthy_(existing.mustChangePassword) : false
  };
  if (password) {
    record.passwordSalt = newPasswordSalt_();
    record.passwordHash = hashPassword_(password, record.passwordSalt);
    record.mustChangePassword = true;
  }
  if (existing) {
    const patch = {}; patch[String(existing.id)] = record;
    patchRows_('Users', 'id', patch);
    if (password || String(existing.role) !== role || truthy_(existing.active) !== record.active || existing.canteenId !== canteenId) revokeAll_(email);
  } else appendRows_('Users', [record]);
  syncContact_(record);
  logEvent_(session, 'USER_SAVED', 'Pengguna', record.id, email + ' diperbarui');
  return publicUser_(record);
}

function resolveCanteen_(value) {
  const key = String(value || '').trim().toLowerCase();
  if (!key) return null;
  return readRows_('Canteens').find(function (canteen) {
    return String(canteen.id).toLowerCase() === key || String(canteen.name).trim().toLowerCase() === key;
  }) || null;
}

function dashboard_(session, admin) {
  const orders = readOrders_(session, false);
  const menus = listMenus_(session, true);
  const sales = orders.filter(function (order) { return order.payment === 'Lunas'; }).reduce(function (sum, order) { return sum + order.total; }, 0);
  const users = admin ? listUsers_() : [];
  return { orders: orders, menus: menus, users: users, sales: sales, generatedAt: new Date().toISOString() };
}

function reportData_(data, session) {
  let orders = readOrders_(session, false);
  if (data.from) orders = orders.filter(function (order) { return new Date(order.createdAt) >= new Date(data.from); });
  if (data.to) {
    const until = new Date(data.to);
    until.setHours(23, 59, 59, 999);
    orders = orders.filter(function (order) { return new Date(order.createdAt) <= until; });
  }
  if (data.status && data.status !== 'Semua') orders = orders.filter(function (order) { return order.status === data.status; });
  if (data.canteenId) orders = orders.filter(function (order) { return order.canteenId === data.canteenId; });
  return { orders: orders.slice(0, 1000), menus: listMenus_(session, true), users: listUsers_() };
}

function adminSettings_() {
  const rows = readRows_('AppSettings');
  const settings = {};
  rows.forEach(function (row) { settings[row.key] = row.value; });
  settings.wa = String(settings.NOTIF_WA_AKTIF).toLowerCase() === 'true';
  settings.email = String(settings.NOTIF_EMAIL_AKTIF).toLowerCase() === 'true';
  settings.message = settings.NOTIF_TEMPLATE || '';
  try { settings.matrix = JSON.parse(settings.NOTIF_MATRIKS || '{}'); } catch (error) { settings.matrix = {}; }
  settings.fonnteConfigured = !!prop_('FONNTE_TOKEN');
  settings.fonnteMasked = maskSecret_(prop_('FONNTE_TOKEN'));
  const contacts = readRows_('CRM_Kontak').map(function (contact) {
    return { name: contact.Nama, email: contact.Email, phone: contact.NoWA, optOut: String(contact.OptOut).toUpperCase() === 'YA' };
  });
  return { settings: settings, contacts: contacts };
}

function saveAdminSettings_(data, session) {
  const allowedEvents = ['ORDER_CREATED', 'ORDER_STATUS', 'PROMO_BLAST'];
  const matrixSetting = readRows_('AppSettings').find(function (row) { return row.key === 'NOTIF_MATRIKS'; });
  let existingMatrix = {};
  try { existingMatrix = JSON.parse(matrixSetting ? matrixSetting.value : '{}'); } catch (error) { existingMatrix = {}; }
  const matrix = {};
  allowedEvents.forEach(function (eventName) {
    matrix[eventName] = data.matrix && Object.prototype.hasOwnProperty.call(data.matrix, eventName)
      ? data.matrix[eventName] === true
      : existingMatrix[eventName] !== false;
  });
  const settings = [
    { key: 'NOTIF_WA_AKTIF', value: String(data.wa === true), label: 'Aktifkan notifikasi WhatsApp transaksi', updatedAt: new Date() },
    { key: 'NOTIF_EMAIL_AKTIF', value: String(data.email === true), label: 'Aktifkan notifikasi email transaksi', updatedAt: new Date() },
    { key: 'NOTIF_TEMPLATE', value: String(data.message || '').slice(0, 500), label: 'Template notifikasi transaksi', updatedAt: new Date() },
    { key: 'NOTIF_MATRIKS', value: JSON.stringify(matrix), label: 'Aktivasi notifikasi per kejadian', updatedAt: new Date() }
  ];
  settings.forEach(upsertSetting_);
  if (data.fonnteToken) {
    if (String(data.fonnteToken).length > 500) throw safeError_('Token Fonnte tidak valid.');
    setProp_('FONNTE_TOKEN', String(data.fonnteToken));
  }
  logEvent_(session, 'SETTINGS_SAVED', 'Pengaturan', 'notifications', 'Pengaturan notifikasi diperbarui');
  return adminSettings_();
}

function upsertSetting_(record) {
  const rows = readRows_('AppSettings');
  const existing = rows.find(function (row) { return row.key === record.key; });
  if (existing) {
    const patch = {}; patch[record.key] = { value: record.value, label: record.label, updatedAt: record.updatedAt };
    patchRows_('AppSettings', 'key', patch);
  } else appendRows_('AppSettings', [record]);
}

function setOptOut_(data, session) {
  const email = normalizeEmail_(data.email || session.email);
  if (session.role !== 'Admin' && email !== session.email) throw safeError_('Anda hanya dapat mengubah preferensi kontak sendiri.');
  const users = readRows_('Users');
  const user = users.find(function (item) { return normalizeEmail_(item.email) === email; });
  if (!user) throw safeError_('Kontak tidak ditemukan.');
  const optedOut = data.optOut === true;
  const patch = {}; patch[String(user.id)] = { optOut: optedOut, updatedAt: new Date() };
  patchRows_('Users', 'id', patch);
  syncContact_(Object.assign({}, user, { optOut: optedOut }));
  return { email: email, optOut: optedOut };
}

function getContactPreference_(session) {
  const user = readRows_('Users').find(function (item) { return normalizeEmail_(item.email) === session.email; });
  if (!user) throw safeError_('Kontak tidak ditemukan.');
  return { optOut: truthy_(user.optOut) };
}

function logEvent_(actor, action, entity, entityId, summary) {
  try {
    const session = actor && actor.email ? actor : {};
    appendRows_('ActivityLog', [{
      id: Utilities.getUuid(), at: new Date(), userId: session.id || '', email: session.email || '',
      action: String(action || ''), entity: String(entity || ''), entityId: String(entityId || ''),
      summary: String(summary || '').slice(0, 180)
    }]);
  } catch (error) {
    console.error('Log aktivitas tidak dapat disimpan.');
  }
}

function normalizeEmail_(value) {
  return String(value || '').trim().toLowerCase();
}

function isEmail_(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || ''));
}

function truthy_(value) {
  return value === true || String(value).toLowerCase() === 'true' || String(value) === '1' || String(value).toUpperCase() === 'YA';
}

function maskSecret_(value) {
  const text = String(value || '');
  if (!text) return '';
  return text.length < 8 ? '••••••' : text.slice(0, 4) + '••••••' + text.slice(-3);
}

function revokeAll_(email) {
  setProp_('REV_' + normalizeEmail_(email), String(Date.now()));
}

