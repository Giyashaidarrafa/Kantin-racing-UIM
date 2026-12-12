const MIGRATION_PLAN = [
  {
    sheet: 'Users', sourceNames: ['Users', 'Pengguna'], key: 'email', update: ['name', 'phone'],
    aliases: {
      id: ['id', 'user_id', 'UserID'], email: ['email', 'EmailKampus'], name: ['name', 'nama', 'NamaLengkap'],
      role: ['role', 'peran'], canteenId: ['canteenId', 'kantin_id'], canteenName: ['canteenName', 'NamaKantin'],
      phone: ['phone', 'NoWA', 'NoHP', 'NoTelepon'], active: ['active', 'aktif', 'Status']
    }
  },
  {
    sheet: 'Canteens', sourceNames: ['Canteens', 'Kantin'], key: 'name', update: ['location', 'openTime', 'closeTime'],
    aliases: {
      id: ['id', 'canteen_id', 'KantinID'], name: ['name', 'NamaKantin', 'Nama'],
      location: ['location', 'Lokasi'], openTime: ['openTime', 'JamBuka'], closeTime: ['closeTime', 'JamTutup'], active: ['active', 'Aktif']
    }
  },
  {
    sheet: 'Menu', sourceNames: ['Menu'], key: 'id', update: ['name', 'description', 'category', 'price', 'available'],
    aliases: {
      id: ['id', 'menu_id', 'MenuID'], canteenId: ['canteenId', 'kantin_id'], canteenName: ['canteenName', 'NamaKantin'],
      name: ['name', 'NamaMenu', 'Nama'], description: ['description', 'Deskripsi'], category: ['category', 'Kategori'],
      price: ['price', 'Harga'], imageUrl: ['imageUrl', 'foto_drive_id', 'Foto'], available: ['available', 'Tersedia', 'Status']
    }
  },
  {
    sheet: 'Orders', sourceNames: ['Orders', 'Pesanan'], key: 'code', update: [],
    aliases: {
      id: ['id', 'pesanan_id', 'PesananID'], code: ['code', 'kode_pesanan', 'KodePesanan'],
      userId: ['userId', 'user_id'], email: ['email', 'Email'], customerName: ['customerName', 'NamaPemesan', 'Nama'],
      canteenId: ['canteenId', 'kantin_id'], canteenName: ['canteenName', 'NamaKantin'],
      pickupTime: ['pickupTime', 'waktu_pengambilan'], subtotal: ['subtotal'], total: ['total', 'Total'],
      status: ['status', 'status_pesanan'], paymentStatus: ['paymentStatus', 'status_pembayaran'],
      note: ['note', 'catatan'], contactPhone: ['contactPhone', 'NoWA'], createdAt: ['createdAt', 'dibuat_pada'],
      updatedAt: ['updatedAt', 'diperbarui_pada']
    }
  },
  {
    sheet: 'OrderItems', sourceNames: ['OrderItems', 'DetailPesanan'], key: 'id', update: [],
    aliases: {
      id: ['id', 'detail_id', 'DetailID'], orderId: ['orderId', 'pesanan_id'],
      menuId: ['menuId', 'menu_id'], menuName: ['menuName', 'nama_menu_saat_pesan', 'NamaMenu'],
      qty: ['qty', 'jumlah'], price: ['price', 'harga_saat_pesan', 'Harga'],
      subtotal: ['subtotal', 'subtotal_item'], note: ['note', 'catatan_item']
    }
  },
  {
    sheet: 'ActivityLog', sourceNames: ['ActivityLog', 'LogAktivitas'], key: 'id', update: [],
    aliases: {
      id: ['id', 'log_id', 'LogID'], at: ['at', 'waktu', 'Timestamp'], userId: ['userId', 'user_id'],
      email: ['email', 'Email'], action: ['action', 'aksi'], entity: ['entity', 'entitas'],
      entityId: ['entityId', 'entitas_id'], summary: ['summary', 'keterangan_ringkas']
    }
  }
];

function openSourceSpreadsheet_(idOrUrl) {
  const value = String(idOrUrl || '').trim();
  const match = value.match(/\/d\/([A-Za-z0-9_-]{20,})/);
  const sourceId = match ? match[1] : value;
  if (!/^[A-Za-z0-9_-]{20,}$/.test(sourceId)) throw safeError_('ID atau URL spreadsheet sumber tidak valid.');
  if (sourceId === prop_('SPREADSHEET_ID')) throw safeError_('Spreadsheet sumber tidak boleh sama dengan database aplikasi.');
  try {
    return SpreadsheetApp.openById(sourceId);
  } catch (error) {
    throw safeError_('Spreadsheet sumber tidak dapat dibuka. Pastikan akses tersedia untuk akun pemilik aplikasi.');
  }
}

function migrationReadSource_(spreadsheet, plan) {
  let sheet = null;
  for (let i = 0; i < plan.sourceNames.length && !sheet; i++) sheet = spreadsheet.getSheetByName(plan.sourceNames[i]);
  if (!sheet) return [];
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  const headers = values[0].map(function (value) { return String(value).trim(); });
  return values.slice(1).filter(function (row) { return row.some(function (cell) { return cell !== ''; }); }).map(function (row) {
    const result = {};
    headers.forEach(function (header, i) { if (header) result[header] = row[i]; });
    return result;
  });
}

function migrationNormalize_(source, plan) {
  const result = {};
  Object.keys(plan.aliases).forEach(function (field) {
    result[field] = migrationValue_(source, plan.aliases[field]);
  });
  if (plan.sheet === 'Users') {
    result.email = normalizeEmail_(result.email);
    result.id = String(result.id || stableMigrationId_('USER', result.email));
    result.role = ['Admin', 'Pedagang', 'Pemesan'].indexOf(String(result.role)) >= 0 ? String(result.role) : 'Pemesan';
    result.active = result.active === undefined ? true : migrationBoolean_(result.active);
    result.optOut = migrationBoolean_(migrationValue_(source, ['optOut', 'OptOut'])) || false;
    result.createdAt = migrationValue_(source, ['createdAt', 'dibuat_pada']) || new Date();
    result.updatedAt = new Date();
  } else if (plan.sheet === 'Canteens') {
    result.id = String(result.id || stableMigrationId_('CANTEEN', result.name));
    result.active = result.active === undefined ? true : migrationBoolean_(result.active);
  } else if (plan.sheet === 'Menu') {
    result.id = String(result.id || stableMigrationId_('MENU', result.name));
    result.canteenId = String(result.canteenId || '');
    result.canteenName = String(result.canteenName || '');
    result.imageUrl = normalizeDriveImage_(result.imageUrl);
    result.available = result.available === undefined ? true : migrationBoolean_(result.available);
    result.updatedAt = new Date();
  } else if (plan.sheet === 'Orders') {
    result.id = String(result.id || stableMigrationId_('ORDER', result.code));
    result.email = normalizeEmail_(result.email);
    result.status = String(result.status || 'Menunggu');
    result.paymentStatus = String(result.paymentStatus || 'Belum dibayar');
    result.subtotal = Number(result.subtotal || result.total) || 0;
    result.total = Number(result.total) || result.subtotal;
    result.createdAt = result.createdAt || new Date();
    result.updatedAt = result.updatedAt || result.createdAt;
    result.idempotencyKey = '';
  } else if (plan.sheet === 'OrderItems') {
    result.id = String(result.id || stableMigrationId_('ITEM', [result.orderId, result.menuId, result.qty, result.price].join('|')));
    result.qty = Number(result.qty) || 1;
    result.price = Number(result.price) || 0;
    result.subtotal = Number(result.subtotal) || result.qty * result.price;
  } else if (plan.sheet === 'ActivityLog') {
    result.id = String(result.id || stableMigrationId_('LOG', [result.at, result.entityId, result.action].join('|')));
    result.at = result.at || new Date();
  }
  return result;
}

function migrationValue_(source, candidates) {
  const keys = Object.keys(source);
  const normalize = function (value) { return String(value).toLowerCase().replace(/[\s_-]/g, ''); };
  for (let i = 0; i < candidates.length; i++) {
    const wanted = normalize(candidates[i]);
    const found = keys.find(function (key) { return normalize(key) === wanted; });
    if (found !== undefined && source[found] !== '') return source[found];
  }
  return undefined;
}

function migrationBoolean_(value) {
  const normalized = String(value).trim().toLowerCase();
  if (['false', '0', 'tidak', 'nonaktif', 'non-aktif', 'habis', 'tidak tersedia', 'no'].indexOf(normalized) >= 0) return false;
  if (['true', '1', 'ya', 'aktif', 'tersedia', 'available', 'yes'].indexOf(normalized) >= 0) return true;
  return Boolean(value);
}

function stableMigrationId_(prefix, seed) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(seed || 'empty'));
  const hex = bytes.slice(0, 10).map(function (value) {
    const positive = (value + 256) % 256;
    return ('0' + positive.toString(16)).slice(-2);
  }).join('');
  return prefix + '-' + hex;
}

function normalizeDriveImage_(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  const match = text.match(/[-\w]{25,}/);
  if (match && (text.indexOf('drive.google.com') >= 0 || !/^https?:\/\//i.test(text))) {
    return 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(match[0]) + '&sz=w1000';
  }
  return text;
}

function migrationPlanRows_(plan, sourceRows) {
  const targetRows = readRows_(plan.sheet);
  const index = {};
  targetRows.forEach(function (row) {
    const key = migrationKey_(row, plan);
    if (key) index[key] = row;
  });
  const seen = {};
  const changes = { insert: 0, update: 0, skip: 0, rows: [] };
  sourceRows.forEach(function (source) {
    const record = migrationNormalize_(source, plan);
    const key = migrationKey_(record, plan);
    if (!key || seen[key]) { changes.skip++; return; }
    seen[key] = true;
    const existing = index[key];
    if (!existing) {
      changes.insert++;
      changes.rows.push({ kind: 'insert', record: record });
      return;
    }
    const patch = {};
    (plan.update || []).forEach(function (field) {
      if (record[field] !== undefined && String(record[field]) !== String(existing[field])) patch[field] = record[field];
    });
    if (Object.keys(patch).length) {
      changes.update++;
      changes.rows.push({ kind: 'update', key: key, patch: patch });
    } else changes.skip++;
  });
  return changes;
}

function migrationKey_(record, plan) {
  const value = record[plan.key];
  return value == null ? '' : String(value).trim().toLowerCase();
}

function migrationScan_(data) {
  const source = openSourceSpreadsheet_(data.sourceId || data.sourceUrl);
  const summary = {};
  MIGRATION_PLAN.forEach(function (plan) {
    const sourceRows = migrationReadSource_(source, plan);
    const result = migrationPlanRows_(plan, sourceRows);
    summary[plan.sheet] = { sourceRows: sourceRows.length, insert: result.insert, update: result.update, skip: result.skip };
  });
  return { dryRun: true, sheets: summary, message: 'Mode pindai saja. Spreadsheet sumber hanya dibaca; belum ada perubahan di database tujuan.' };
}

function migrationRun_(data) {
  if (data.confirm !== true) throw safeError_('Set confirm=true setelah hasil dry-run diperiksa.');
  const source = openSourceSpreadsheet_(data.sourceId || data.sourceUrl);
  const summary = {};
  MIGRATION_PLAN.forEach(function (plan) {
    const sourceRows = migrationReadSource_(source, plan);
    const result = migrationPlanRows_(plan, sourceRows);
    const headers = HEADERS[plan.sheet];
    const target = getSheet_(plan.sheet);
    const targetValues = target.getDataRange().getValues();
    const targetHeaders = targetValues[0].map(String);
    const newRows = result.rows.filter(function (change) { return change.kind === 'insert'; }).map(function (change) {
      return headers.map(function (header) { return change.record[header] === undefined ? '' : change.record[header]; });
    });
    if (newRows.length) target.getRange(target.getLastRow() + 1, 1, newRows.length, headers.length).setValues(newRows);
    const patches = {};
    result.rows.filter(function (change) { return change.kind === 'update'; }).forEach(function (change) {
      const targetKey = plan.key;
      const targetRow = targetValues.slice(1).find(function (row) {
        const keyIndex = targetHeaders.indexOf(targetKey);
        return keyIndex >= 0 && String(row[keyIndex]).trim().toLowerCase() === change.key;
      });
      if (targetRow) {
        const keyIndex = targetHeaders.indexOf(targetKey);
        const key = String(targetRow[keyIndex]);
        patches[key] = change.patch;
      }
    });
    const updated = Object.keys(patches).length ? patchRows_(plan.sheet, plan.key, patches) : 0;
    summary[plan.sheet] = { sourceRows: sourceRows.length, insert: newRows.length, update: updated, skip: result.skip };
  });
  CacheService.getScriptCache().remove('public_menu_v1');
  return { dryRun: false, sheets: summary, message: 'Sinkronisasi selesai. Jalankan kembali migration.scan sebelum cutover final.' };
}

