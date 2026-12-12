const NOTIF_BATCH_SIZE = 10;

function ensureTrigger_() {
  const exists = ScriptApp.getProjectTriggers().some(function (trigger) {
    return trigger.getHandlerFunction() === 'prosesAntrianNotif';
  });
  if (!exists) ScriptApp.newTrigger('prosesAntrianNotif').timeBased().everyMinutes(1).create();
}

function queueOrderNotification_(eventName, order) {
  try {
    const user = readRows_('Users').find(function (row) { return normalizeEmail_(row.email) === normalizeEmail_(order.email); });
    if (!user) return;
    const crmContact = readRows_('CRM_Kontak').find(function (row) { return normalizeEmail_(row.Email) === normalizeEmail_(order.email); });
    const explicitPhone = String(order.contactPhone || '').trim();
    const contact = Object.assign({}, user, {
      phone: explicitPhone || user.phone || (crmContact && crmContact.NoWA) || '',
      optOut: explicitPhone ? !truthy_(order.waConsent) : (crmContact ? String(crmContact.OptOut).toUpperCase() === 'YA' : truthy_(user.optOut))
    });
    const savedContact = syncContact_(contact);
    const settings = {};
    readRows_('AppSettings').forEach(function (row) { settings[row.key] = row.value; });
    const matrix = parseNotificationMatrix_(settings.NOTIF_MATRIKS);
    if (matrix[eventName] === false) return;
    const vars = {
      kode: String(order.code || ''),
      status: String(order.status || ''),
      total: String(order.total || ''),
      nama: String(user.name || order.customerName || ''),
      kantin: String(order.canteenName || '')
    };
    const template = String(settings.NOTIF_TEMPLATE || 'Pesanan {kode} sekarang berstatus {status}.');
    const message = fillTemplate_(template, vars);
    const rows = [];
    if (String(settings.NOTIF_WA_AKTIF).toLowerCase() === 'true' && !savedContact.optOut && validPhone_(savedContact.phone)) {
      rows.push(notificationRow_('WA', phone62_(savedContact.phone), user.name, '', message, eventName, order.id));
    }
    if (String(settings.NOTIF_EMAIL_AKTIF).toLowerCase() === 'true' && isEmail_(user.email)) {
      rows.push(notificationRow_('EMAIL', normalizeEmail_(user.email), user.name, 'Pembaruan pesanan ' + vars.kode, message, eventName, order.id));
    }
    if (rows.length) {
      appendRows_('AntrianNotif', rows);
      setProp_('ANTRIAN_ADA', '1');
    }
  } catch (error) {
    console.error('Notifikasi pesanan masuk antrean gagal; transaksi tetap tersimpan.');
  }
}

function notificationRow_(channel, target, name, subject, message, eventName, refId) {
  return {
    AntrianID: Utilities.getUuid(), Kanal: channel, Tujuan: target, NamaPenerima: name,
    Subjek: subject, Pesan: message, Event: eventName, RefID: refId, BlastID: '',
    Status: 'Antri', Percobaan: 0, Respon: '', DibuatPada: new Date(), DikirimPada: ''
  };
}

function fillTemplate_(template, values) {
  return String(template).replace(/\{(kode|status|total|nama|kantin)\}/g, function (_, key) {
    return String(values[key] || '');
  });
}

function parseNotificationMatrix_(value) {
  try {
    const matrix = JSON.parse(String(value || '{}'));
    return {
      ORDER_CREATED: matrix.ORDER_CREATED !== false,
      ORDER_STATUS: matrix.ORDER_STATUS !== false,
      PROMO_BLAST: matrix.PROMO_BLAST !== false
    };
  } catch (error) {
    return { ORDER_CREATED: true, ORDER_STATUS: true, PROMO_BLAST: true };
  }
}

function phone08_(value) {
  let phone = String(value || '').replace(/[^\d]/g, '');
  if (phone.indexOf('62') === 0) phone = '0' + phone.slice(2);
  if (phone.indexOf('8') === 0) phone = '0' + phone;
  return phone;
}

function phone62_(value) {
  const phone = phone08_(value);
  return phone.indexOf('0') === 0 ? '62' + phone.slice(1) : phone;
}

function validPhone_(value) {
  return /^08\d{8,12}$/.test(phone08_(value));
}

function syncContact_(user) {
  const email = normalizeEmail_(user.email);
  if (!isEmail_(email)) return;
  const contacts = readRows_('CRM_Kontak');
  const existing = contacts.find(function (contact) { return normalizeEmail_(contact.Email) === email; });
  const now = new Date();
  const record = {
    KontakID: existing ? existing.KontakID : Utilities.getUuid(),
    Nama: String(user.name || ''),
    Email: email,
    NoWA: phone08_(user.phone || (existing && existing.NoWA) || ''),
    Segmen: String(user.role || 'Pemesan'),
    Sumber: 'Pengguna',
    RefID: String(user.id || ''),
    Tag: existing ? existing.Tag : '',
    StatusWA: existing ? existing.StatusWA : '',
    CekWAAt: existing ? existing.CekWAAt : '',
    EmailValid: true,
    OptOut: user.optOut === undefined ? (existing ? existing.OptOut : 'TIDAK') : (truthy_(user.optOut) ? 'YA' : 'TIDAK'),
    Catatan: existing ? existing.Catatan : '',
    JumlahPesan: existing ? Number(existing.JumlahPesan) || 0 : 0,
    TerakhirDihubungi: existing ? existing.TerakhirDihubungi : '',
    Info: existing ? existing.Info : '',
    DibuatPada: existing ? existing.DibuatPada : now,
    DiperbaruiPada: now
  };
  if (existing) {
    const patch = {}; patch[email] = record;
    patchRows_('CRM_Kontak', 'Email', patch);
  } else appendRows_('CRM_Kontak', [record]);
  return { phone: record.NoWA, optOut: record.OptOut === 'YA' };
}

function createBlast_(data, session) {
  const title = String(data.title || '').trim();
  const message = String(data.message || '').trim();
  if (!title || title.length > 100 || !message || message.length > 1000) throw safeError_('Judul dan pesan blast wajib diisi; batas pesan 1.000 karakter.');
  if (String(data.channel || 'WA') !== 'WA') throw safeError_('Blast hanya mendukung kanal WhatsApp.');
  if (!prop_('FONNTE_TOKEN')) throw safeError_('Token gateway WhatsApp belum dikonfigurasi.');
  const settings = {};
  readRows_('AppSettings').forEach(function (row) { settings[row.key] = row.value; });
  if (String(settings.NOTIF_WA_AKTIF).toLowerCase() !== 'true') throw safeError_('Kanal WhatsApp sedang dinonaktifkan.');
  if (parseNotificationMatrix_(settings.NOTIF_MATRIKS).PROMO_BLAST !== true) throw safeError_('Kejadian broadcast WhatsApp sedang dinonaktifkan.');
  const contacts = readRows_('CRM_Kontak').filter(function (contact) {
    return String(contact.OptOut).toUpperCase() !== 'YA' && validPhone_(contact.NoWA);
  });
  if (!contacts.length) throw safeError_('Tidak ada kontak WhatsApp yang memenuhi syarat; kontak opt-out dikecualikan.');
  const blastId = 'BLW-' + Utilities.getUuid().slice(0, 8).toUpperCase();
  const now = new Date();
  const queue = contacts.map(function (contact) {
    return notificationRow_('WA', phone62_(contact.NoWA), contact.Nama, '', message, 'PROMO_BLAST', contact.KontakID);
  });
  queue.forEach(function (row) { row.BlastID = blastId; });
  appendRows_('AntrianNotif', queue);
  appendRows_('BlastWA', [{
    BlastID: blastId, Judul: title, Pesan: message, Sasaran: 'Kontak WhatsApp yang tidak opt-out',
    Total: queue.length, Terkirim: 0, Gagal: 0, UkuranBatch: NOTIF_BATCH_SIZE, JedaDetik: 0,
    Status: 'Berjalan', DibuatOleh: session.email, Tanggal: now, SelesaiPada: ''
  }]);
  setProp_('ANTRIAN_ADA', '1');
  logEvent_(session, 'CRM_BLAST_QUEUED', 'BlastWA', blastId, queue.length + ' pesan masuk antrean');
  return { blastId: blastId, queued: queue.length, optOutExcluded: readRows_('CRM_Kontak').length - contacts.length };
}

function prosesAntrianNotif() {
  if (prop_('ANTRIAN_ADA') !== '1') return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  let claimed = [];
  try {
    const sheet = getSheet_('AntrianNotif');
    const values = sheet.getDataRange().getValues();
    if (values.length < 2) {
      setProp_('ANTRIAN_ADA', '0');
      return;
    }
    const headers = values[0].map(String);
    const index = {};
    headers.forEach(function (header, i) { index[header] = i; });
    const now = new Date();
    for (let i = 1; i < values.length && claimed.length < NOTIF_BATCH_SIZE; i++) {
      const status = String(values[i][index.Status]);
      const attempts = Number(values[i][index.Percobaan]) || 0;
      const claimTime = new Date(values[i][index.Respon]).getTime();
      const staleClaim = status === 'Diproses' && (!Number.isFinite(claimTime) || now.getTime() - claimTime > 5 * 60 * 1000);
      if ((status === 'Antri' || staleClaim) && attempts < 3) {
        values[i][index.Status] = 'Diproses';
        values[i][index.Percobaan] = attempts + 1;
        values[i][index.Respon] = now.toISOString();
        claimed.push({ row: i + 1, data: rowToObject_(headers, values[i]) });
      }
    }
    if (claimed.length) {
      const min = claimed[0].row;
      const max = claimed[claimed.length - 1].row;
      const statusIndex = index.Status + 1;
      const attemptsIndex = index.Percobaan + 1;
      const responseIndex = index.Respon + 1;
      const statuses = [];
      const attempts = [];
      const responseTimes = [];
      for (let row = min; row <= max; row++) {
        statuses.push([values[row - 1][index.Status]]);
        attempts.push([values[row - 1][index.Percobaan]]);
        responseTimes.push([values[row - 1][index.Respon]]);
      }
      sheet.getRange(min, statusIndex, statuses.length, 1).setValues(statuses);
      sheet.getRange(min, attemptsIndex, attempts.length, 1).setValues(attempts);
      sheet.getRange(min, responseIndex, responseTimes.length, 1).setValues(responseTimes);
    } else {
      setProp_('ANTRIAN_ADA', '0');
    }
  } finally {
    lock.releaseLock();
  }
  if (!claimed.length) return;

  const results = claimed.map(function (item) {
    try {
      const result = sendNotification_(item.data);
      return { id: String(item.data.AntrianID), status: result.ok ? 'Terkirim' : 'Gagal', response: result.message, sentAt: result.ok ? new Date() : '' };
    } catch (error) {
      return { id: String(item.data.AntrianID), status: 'Gagal', response: 'Pengiriman gagal; dapat dicoba ulang.', sentAt: '' };
    }
  });
  const patches = {};
  results.forEach(function (result) {
    const attempts = Number(claimed.find(function (item) { return String(item.data.AntrianID) === result.id; }).data.Percobaan) || 1;
    patches[result.id] = {
      Status: result.status === 'Gagal' && attempts < 3 ? 'Antri' : result.status,
      Respon: String(result.response).slice(0, 240),
      DikirimPada: result.sentAt
    };
  });
  const updateLock = LockService.getScriptLock();
  if (updateLock.tryLock(5000)) {
    try {
      patchRows_('AntrianNotif', 'AntrianID', patches);
      const remaining = readRows_('AntrianNotif').some(function (row) { return row.Status === 'Antri'; });
      setProp_('ANTRIAN_ADA', remaining ? '1' : '0');
      updateBlastCounters_(results);
    } finally {
      updateLock.releaseLock();
    }
  }
}

function sendNotification_(item) {
  if (item.Kanal === 'EMAIL') {
    if (!isEmail_(item.Tujuan)) return { ok: false, message: 'Alamat email tidak valid.' };
    MailApp.sendEmail({ to: item.Tujuan, subject: String(item.Subjek || 'Pembaruan Kantin racing UIM'), body: String(item.Pesan || '') });
    return { ok: true, message: 'Email terkirim.' };
  }
  if (item.Kanal === 'WA') {
    const token = prop_('FONNTE_TOKEN');
    if (!token) return { ok: false, message: 'Gateway WhatsApp belum dikonfigurasi.' };
    const response = UrlFetchApp.fetch('https://api.fonnte.com/send', {
      method: 'post',
      headers: { Authorization: token },
      payload: { target: String(item.Tujuan), message: String(item.Pesan) },
      muteHttpExceptions: true
    });
    const code = response.getResponseCode();
    return { ok: code >= 200 && code < 300, message: code >= 200 && code < 300 ? 'Pesan WhatsApp diterima gateway.' : 'Gateway WhatsApp mengembalikan HTTP ' + code + '.' };
  }
  return { ok: false, message: 'Kanal tidak dikenal.' };
}

function updateBlastCounters_(results) {
  const blastIds = {};
  const queue = readRows_('AntrianNotif');
  const blasts = readRows_('BlastWA');
  results.forEach(function (result) {
    const row = queue.find(function (item) { return String(item.AntrianID) === result.id; });
    if (row && row.BlastID) blastIds[row.BlastID] = true;
  });
  const patches = {};
  Object.keys(blastIds).forEach(function (blastId) {
    const batch = queue.filter(function (item) { return String(item.BlastID) === blastId; });
    const blast = blasts.find(function (item) { return String(item.BlastID) === blastId; });
    if (!blast) return;
    const sent = batch.filter(function (item) { return item.Status === 'Terkirim'; }).length;
    const failed = batch.filter(function (item) { return item.Status === 'Gagal'; }).length;
    const pending = batch.some(function (item) { return item.Status === 'Antri' || item.Status === 'Diproses'; });
    patches[blastId] = { Terkirim: sent, Gagal: failed, Status: pending ? 'Berjalan' : 'Selesai', SelesaiPada: pending ? '' : new Date() };
  });
  if (Object.keys(patches).length) patchRows_('BlastWA', 'BlastID', patches);
}

function rowToObject_(headers, row) {
  const output = {};
  headers.forEach(function (header, i) { output[header] = row[i]; });
  return output;
}
