(() => {
  'use strict';

  const GAS_URL = String(window.GAS_URL || '').trim();
  const DEMO_MODE = !GAS_URL;
  const STORAGE_KEY = 'kantin-uim-demo-v1';
  const SESSION_KEY = 'kantin-uim-session';
  const ROLE_CUSTOMER = 'Pemesan';
  const ROLE_VENDOR = 'Pedagang';
  const ROLE_ADMIN = 'Admin';
  const ORDER_STEPS = ['Menunggu', 'Diterima', 'Diproses', 'Siap diambil', 'Selesai'];
  const inFlight = new Map();
  const readCache = new Map();
  const state = {
    role: ROLE_CUSTOMER,
    route: 'menu',
    category: 'Semua',
    search: '',
    statusFilter: 'Semua',
    userRoleFilter: 'Semua peran',
    cart: [],
    menu: [],
    orders: [],
    users: [],
    summary: null,
    contacts: [],
    settings: {},
    reportFilter: { from: '', to: '', status: 'Semua', canteenId: '', search: '' },
    pendingOrderKey: sessionStorage.getItem('kantin-uim-pending-order') || '',
    installPrompt: null,
    user: null
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const apiUrl = (action) => `${GAS_URL}${GAS_URL.includes('?') ? '&' : '?'}action=${encodeURIComponent(action)}`;

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function money(value) {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency', currency: 'IDR', maximumFractionDigits: 0
    }).format(Number(value) || 0);
  }

  function compactMoney(value) {
    const number = Number(value) || 0;
    return number >= 1000000
      ? `Rp ${(number / 1000000).toFixed(1).replace('.', ',')} jt`
      : money(number);
  }

  function dateTime(value) {
    if (!value) return '-';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
    }).format(date);
  }

  function statusClass(status) {
    const normalized = String(status || '').toLowerCase();
    if (['selesai', 'lunas', 'tersedia', 'aktif'].includes(normalized)) return 'badge-success';
    if (['menunggu', 'belum dibayar', 'pending'].includes(normalized)) return 'badge-pending';
    if (['diterima', 'diproses', 'processing'].includes(normalized)) return 'badge-info';
    if (['siap diambil', 'ready'].includes(normalized)) return 'badge-ready';
    if (['ditolak', 'dibatalkan', 'gagal', 'nonaktif'].includes(normalized)) return 'badge-danger';
    return 'badge-muted';
  }

  function badge(status) {
    return `<span class="badge ${statusClass(status)}">${escapeHtml(status || 'Tidak diketahui')}</span>`;
  }

  function icon(name, size = 18) {
    const paths = {
      home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-6v-6h-4v6H4a1 1 0 0 1-1-1z"/>',
      bag: '<path d="M5 8h14l1 13H4L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
      menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
      chart: '<path d="M4 19V5m0 14h17"/><path d="m7 15 4-5 3 2 5-7"/>',
      users: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
      settings: '<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.8-.6a8 8 0 0 1-1.6.9l-.3 1.9h-2.8l-.3-1.9a8 8 0 0 1-1.6-.9l-1.8.6-1.4-2.4L7.3 15a8 8 0 0 1 0-1.9l-1.4-1.2 1.4-2.4 1.8.6a8 8 0 0 1 1.6-.9l.3-1.9h2.8l.3 1.9a8 8 0 0 1 1.6.9l1.8-.6 1.4 2.4-1.4 1.2a8 8 0 0 1-.1 1.9Z"/>',
      search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
      bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>',
      cart: '<circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/><path d="M2 3h2l2.5 12h12l3-9H5"/>',
      plus: '<path d="M12 5v14M5 12h14"/>',
      minus: '<path d="M5 12h14"/>',
      eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
      close: '<path d="m6 6 12 12M18 6 6 18"/>',
      check: '<path d="m5 12 4 4L19 6"/>',
      clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
      fork: '<path d="M7 3v6m4-6v6M7 6h4m-2 3v12m8-18v18m0-18c3 2 3 7 0 9"/>',
      download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
      filter: '<path d="M4 6h16M7 12h10m-7 6h4"/>',
      logout: '<path d="M10 17l5-5-5-5m5 5H3"/><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/>',
      store: '<path d="M3 10h18l-2-7H5l-2 7Z"/><path d="M5 10v11h14V10M9 21v-7h6v7"/>',
      edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>',
      print: '<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v7H6z"/>'
    };
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.fork}</svg>`;
  }

  function seedDemo() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch (error) {
        console.error('Data demo lokal tidak dapat dibaca.', error);
        localStorage.removeItem(STORAGE_KEY);
      }
    }
    const menus = [
      { id: 'm-001', name: 'Nasi Goreng Spesial UIM', category: 'Makanan Berat', price: 18000, available: true, canteen: 'Kantin Utama UIM — Gedung A', art: 'rice', description: 'Nasi goreng dengan telur dan kerupuk.' },
      { id: 'm-002', name: 'Ayam Geprek Sambal Bawang', category: 'Makanan Berat', price: 20000, available: true, canteen: 'Kantin Utama UIM — Gedung A', art: 'rice', description: 'Ayam geprek, sambal bawang, dan nasi.' },
      { id: 'm-003', name: 'Paket Hemat Mahasiswa A', category: 'Paket Hemat', price: 20000, available: true, canteen: 'Kantin Utama UIM — Gedung A', art: 'rice', description: 'Paket makan siang praktis.' },
      { id: 'm-004', name: 'Es Teh Manis Jumbo', category: 'Minuman', price: 5000, available: true, canteen: 'Kantin Utama UIM — Gedung A', art: 'drink', description: 'Teh manis dingin ukuran jumbo.' },
      { id: 'm-005', name: 'Kopi Susu Gula Aren', category: 'Minuman', price: 12000, available: true, canteen: 'Kantin Ekonomi — Warung Bu Sari', art: 'drink', description: 'Kopi susu dengan gula aren.' },
      { id: 'm-006', name: 'Risol Mayo Crispy (3 pcs)', category: 'Camilan', price: 10000, available: false, canteen: 'Kantin Pusat — Koperasi', art: 'snack', description: 'Risol mayo renyah isi tiga.' }
    ];
    const now = Date.now();
    const orders = [
      { id: 'o-1045', code: 'KRM-1045', customer: 'Ahmad Fauzi', email: 'ahmad@uim.ac.id', canteen: menus[0].canteen, pickup: '12:10 WIB', total: 46000, payment: 'Belum dibayar', status: 'Menunggu', items: [{ name: menus[0].name, qty: 2 }, { name: menus[3].name, qty: 2 }], createdAt: new Date(now - 120000).toISOString() },
      { id: 'o-1044', code: 'KRM-1044', customer: 'Siti Aminah', email: 'siti@uim.ac.id', canteen: menus[1].canteen, pickup: '12:05 WIB', total: 29000, payment: 'Lunas', status: 'Diproses', items: [{ name: menus[1].name, qty: 1 }, { name: menus[3].name, qty: 1 }], createdAt: new Date(now - 540000).toISOString() },
      { id: 'o-1043', code: 'KRM-1043', customer: 'Rizky Pratama', email: 'rizky@uim.ac.id', canteen: menus[4].canteen, pickup: '12:40 WIB', total: 22000, payment: 'Belum dibayar', status: 'Siap diambil', items: [{ name: menus[4].name, qty: 1 }, { name: menus[5].name, qty: 1 }], createdAt: new Date(now - 800000).toISOString() },
      { id: 'o-1042', code: 'KRM-1042', customer: 'Dewi Lestari', email: 'dewi@uim.ac.id', canteen: menus[2].canteen, pickup: '12:20 WIB', total: 27000, payment: 'Lunas', status: 'Selesai', items: [{ name: menus[2].name, qty: 1 }, { name: menus[3].name, qty: 1 }], createdAt: new Date(now - 3600000).toISOString() }
    ];
    const users = [
      { id: 'u-1', name: 'Ahmad Fauzi', email: 'ahmad@uim.ac.id', role: ROLE_CUSTOMER, canteen: '', status: 'Aktif' },
      { id: 'u-2', name: 'Ibu Sari Dewi', email: 'sari@uim.ac.id', role: ROLE_VENDOR, canteen: 'Kantin Ekonomi — Warung Bu Sari', status: 'Aktif' },
      { id: 'u-3', name: 'Raka Pratama', email: 'admin@uim.ac.id', role: ROLE_ADMIN, canteen: '', status: 'Aktif' },
      { id: 'u-4', name: 'Budi Santoso', email: 'budi@uim.ac.id', role: ROLE_VENDOR, canteen: 'Kantin Utama UIM — Gedung A', status: 'Aktif' }
    ];
    const data = { menus, orders, users, role: ROLE_CUSTOMER, settings: { wa: false, email: false, matrix: { ORDER_CREATED: true, ORDER_STATUS: true, PROMO_BLAST: true } } };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return data;
  }

  const demo = DEMO_MODE ? seedDemo() : null;
  if (DEMO_MODE) {
    state.role = demo.role || ROLE_CUSTOMER;
    state.user = demoUser(state.role);
    state.menu = demo.menus;
    state.orders = demo.orders;
    state.users = demo.users;
    state.settings = demo.settings || {};
  }

  function demoUser(role) {
    if (role === ROLE_ADMIN) return { id: 'u-3', name: 'Raka Pratama', email: 'admin@uim.ac.id', role };
    if (role === ROLE_VENDOR) return { id: 'u-4', name: 'Budi Santoso', email: 'budi@uim.ac.id', role };
    return { id: 'u-1', name: 'Ahmad Fauzi', email: 'ahmad@uim.ac.id', role: ROLE_CUSTOMER };
  }

  async function getPublic(action) {
    const cached = readCache.get(action);
    if (cached && Date.now() - cached.at < 15000) return cached.value;
    if (inFlight.has(`GET:${action}`)) return inFlight.get(`GET:${action}`);
    const promise = fetch(apiUrl(action), { headers: { Accept: 'application/json' } })
      .then(async response => {
        if (!response.ok) throw new Error(`Layanan mengembalikan HTTP ${response.status}.`);
        const result = await response.json();
        if (!result.success) throw new Error(result.message || 'Permintaan gagal.');
        readCache.set(action, { at: Date.now(), value: result.data });
        return result.data;
      }).finally(() => inFlight.delete(`GET:${action}`));
    inFlight.set(`GET:${action}`, promise);
    return promise;
  }

  async function api(action, data = {}, options = {}) {
    if (DEMO_MODE) return demoApi(action, data);
    const token = sessionStorage.getItem(SESSION_KEY) || '';
    const isRead = options.read === true;
    const cacheKey = `${action}:${JSON.stringify(data)}`;
    if (isRead) {
      const cached = readCache.get(cacheKey);
      if (cached && Date.now() - cached.at < 10000) return cached.value;
      if (inFlight.has(cacheKey)) return inFlight.get(cacheKey);
    }
    const request = fetch(GAS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, data, token })
    }).then(async response => {
      if (!response.ok) throw new Error(`Layanan mengembalikan HTTP ${response.status}.`);
      const result = await response.json();
      if (!result.success) throw new Error(result.message || 'Permintaan gagal.');
      if (result.cached === true || isRead) readCache.set(cacheKey, { at: Date.now(), value: result.data });
      return result.data;
    }).finally(() => inFlight.delete(cacheKey));
    if (isRead) inFlight.set(cacheKey, request);
    else readCache.clear();
    return request;
  }

  function demoApi(action, data) {
    const db = seedDemo();
    switch (action) {
      case 'orders.create': {
        if (!data.items || !data.items.length) throw new Error('Keranjang masih kosong.');
        const items = data.items.map(item => {
          const menu = db.menus.find(row => row.id === item.menuId && row.available);
          if (!menu) throw new Error('Salah satu menu sudah tidak tersedia. Muat ulang menu.');
          return { name: menu.name, qty: Number(item.qty), price: menu.price };
        });
        const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);
        const seq = 1046 + db.orders.length - 4;
        const order = {
          id: `o-${seq}`, code: `KRM-${seq}`, customer: state.user ? state.user.name : 'Pemesan Demo',
          email: state.user ? state.user.email : 'pemesan@uim.ac.id', canteen: db.menus.find(row => row.id === data.items[0].menuId).canteen,
          pickup: data.pickupTime, total, payment: 'Belum dibayar', status: 'Menunggu',
          items: items.map(item => ({ name: item.name, qty: item.qty, price: item.price })),
          note: data.note || '', createdAt: new Date().toISOString()
        };
        db.orders.unshift(order);
        state.menu = db.menus;
        state.orders = db.orders;
        saveDemo(db);
        return order;
      }
      case 'orders.mine':
        return db.orders.filter(order => order.email === (state.user?.email || 'pemesan@uim.ac.id'));
      case 'crm.preference': {
        const user = db.users.find(row => row.email === (state.user?.email || 'ahmad@uim.ac.id'));
        return { optOut: Boolean(user && user.optOut) };
      }
      case 'crm.optout': {
        const user = db.users.find(row => row.email === (state.user?.email || 'ahmad@uim.ac.id'));
        if (!user) throw new Error('Kontak tidak ditemukan.');
        user.optOut = data.optOut === true;
        saveDemo(db);
        return { email: user.email, optOut: user.optOut };
      }
      case 'vendor.dashboard':
      case 'vendor.orders':
      case 'admin.dashboard':
      case 'admin.orders':
        state.orders = db.orders;
        state.menu = db.menus;
        return { orders: db.orders, menus: db.menus, users: db.users, sales: db.orders.filter(o => o.payment === 'Lunas').reduce((n, o) => n + o.total, 0) };
      case 'menu.list':
      case 'public.menu':
        return db.menus;
      case 'menu.save': {
        const menu = { ...data, id: data.id || `m-${Date.now()}`, available: data.available !== false };
        const index = db.menus.findIndex(row => row.id === menu.id);
        if (index >= 0) db.menus[index] = menu;
        else db.menus.push(menu);
        state.menu = db.menus;
        saveDemo(db);
        return menu;
      }
      case 'orders.transition': {
        const order = db.orders.find(row => row.id === data.id);
        if (!order) throw new Error('Pesanan tidak ditemukan.');
        order.status = data.status;
        if (data.payment) order.payment = data.payment;
        order.updatedAt = new Date().toISOString();
        state.orders = db.orders;
        saveDemo(db);
        return order;
      }
      case 'orders.confirmReceived': {
        if (state.role !== ROLE_CUSTOMER) throw new Error('Hanya Pemesan yang dapat mengonfirmasi pesanan.');
        const order = db.orders.find(row => row.id === data.id);
        if (!order) throw new Error('Pesanan tidak ditemukan.');
        if (String(order.email).toLowerCase() !== String(state.user?.email || '').toLowerCase()) {
          throw new Error('Pesanan ini bukan milik akun Anda.');
        }
        if (order.status !== 'Siap diambil') throw new Error('Pesanan hanya dapat dikonfirmasi setelah siap diambil.');
        order.status = 'Selesai';
        order.payment = 'Lunas';
        order.updatedAt = new Date().toISOString();
        state.orders = db.orders;
        saveDemo(db);
        return order;
      }
      case 'orders.cancel': {
        const order = db.orders.find(row => row.id === data.id);
        if (!order || !['Menunggu', 'Diterima'].includes(order.status)) throw new Error('Pesanan tidak dapat dibatalkan pada status ini.');
        order.status = 'Dibatalkan';
        state.orders = db.orders;
        saveDemo(db);
        return order;
      }
      case 'admin.users.list': return db.users;
      case 'admin.users.save': {
        const active = data.active !== false;
        const user = { ...data, id: data.id || `u-${Date.now()}`, active, status: active ? 'Aktif' : 'Nonaktif' };
        const index = db.users.findIndex(row => row.id === user.id);
        if (index >= 0) db.users[index] = user;
        else db.users.push(user);
        state.users = db.users;
        saveDemo(db);
        return user;
      }
      case 'admin.settings.get': return { ...db.settings, contacts: db.users.map(user => ({ name: user.name, email: user.email, phone: user.phone || '', optOut: user.optOut || false })) };
      case 'admin.settings.save':
        db.settings = { ...db.settings, ...data };
        state.settings = db.settings;
        saveDemo(db);
        return db.settings;
      case 'admin.reports': return { orders: db.orders, menus: db.menus, users: db.users };
      case 'vendor.reports': return { orders: db.orders, menus: db.menus, users: db.users };
      default: throw new Error(`Aksi demo belum tersedia: ${action}`);
    }
  }

  function saveDemo(db) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  }

  function userLabel() {
    if (DEMO_MODE) {
      const names = { [ROLE_CUSTOMER]: 'Ahmad Fauzi', [ROLE_VENDOR]: 'Budi Santoso', [ROLE_ADMIN]: 'Raka Pratama' };
      return names[state.role] || 'Pemesan Demo';
    }
    return state.user ? (state.user.name || state.user.email) : 'Masuk';
  }

  function navItems() {
    if (state.role === ROLE_ADMIN) return [
      ['admin', 'Dashboard', 'home'], ['orders', 'Pesanan', 'bag'], ['menu-manage', 'Menu', 'fork'],
      ['reports', 'Laporan', 'chart'], ['users', 'Pengguna', 'users'], ['settings', 'Pengaturan & CRM', 'settings']
    ];
    if (state.role === ROLE_VENDOR) return [
      ['vendor', 'Dashboard', 'home'], ['orders', 'Antrean Pesanan', 'bag'], ['menu-manage', 'Kelola Menu', 'fork'], ['reports', 'Ringkasan', 'chart']
    ];
    return [['menu', 'Menu', 'fork'], ['orders', 'Pesanan Saya', 'bag'], ['checkout', 'Keranjang', 'cart']];
  }

  function renderHeader() {
    const nav = navItems();
    const loginRoute = state.role === ROLE_ADMIN ? 'admin' : state.role === ROLE_VENDOR ? 'vendor' : 'menu';
    const brand = `<a class="brand" href="#${loginRoute}" data-route="${loginRoute}" aria-label="Kantin racing UIM, ke menu utama">
      <span class="brand-mark">${icon('fork', 21)}</span><span>Kantin racing UIM</span>
    </a>`;
    if (state.route === 'login') {
      $('#site-header').innerHTML = `${brand}<div class="topbar-spacer"></div><div class="header-actions">
        ${DEMO_MODE ? '<span class="demo-banner">DEMO</span>' : ''}
        <button class="btn btn-secondary btn-small" type="button" data-route="${loginRoute}">Kembali</button>
      </div>`;
      return;
    }
    $('#site-header').innerHTML = `
      ${brand}
      <nav class="topbar-nav" aria-label="Navigasi cepat">
        ${nav.slice(0, 3).map(([route, label]) => `<a href="#${route}" data-route="${route}" ${state.route === route ? 'aria-current="page"' : ''}>${escapeHtml(label)}</a>`).join('')}
      </nav>
      <div class="topbar-spacer"></div>
      ${state.role === ROLE_CUSTOMER ? `<label class="top-search"><span class="hidden">Cari menu</span><input class="input" type="search" data-search placeholder="Cari menu..." value="${escapeHtml(state.search)}"></label>` : `<label class="top-search"><span class="hidden">Cari data</span><input class="input" type="search" data-global-search placeholder="Cari pesanan, menu..." value="${escapeHtml(state.search)}"></label>`}
      <div class="header-actions">
        ${state.installPrompt ? `<button class="btn btn-secondary btn-small" type="button" data-action="install">Pasang</button>` : ''}
        ${DEMO_MODE ? `<span class="demo-banner">DEMO</span><label class="hidden" for="role-select">Peran demo</label><select class="select" id="role-select" aria-label="Pilih peran demo" style="width:auto;min-height:40px;padding:6px 9px"><option ${state.role === ROLE_CUSTOMER ? 'selected' : ''}>Pemesan</option><option ${state.role === ROLE_VENDOR ? 'selected' : ''}>Pedagang</option><option ${state.role === ROLE_ADMIN ? 'selected' : ''}>Admin</option></select><button class="btn btn-primary btn-small" type="button" data-route="login">Login</button>` : state.user ? `<button class="icon-button" type="button" aria-label="Keluar" data-action="logout">${icon('logout')}</button>` : `<button class="btn btn-primary btn-small" type="button" data-route="login">Masuk</button>`}
        ${state.role === ROLE_CUSTOMER ? `<button class="btn btn-primary btn-small" type="button" data-route="checkout" aria-label="Keranjang, ${state.cart.reduce((n, item) => n + item.qty, 0)} item">${icon('cart')}<span class="header-secondary">Keranjang</span><strong>${state.cart.reduce((n, item) => n + item.qty, 0)}</strong></button>` : ''}
        ${state.user || DEMO_MODE ? `<span class="avatar" aria-label="${escapeHtml(userLabel())}">${escapeHtml(userLabel().slice(0, 1))}</span>` : ''}
      </div>`;
  }

  function renderSidebar() {
    const items = navItems();
    const sidebar = $('#sidebar');
    const main = $('#main-content');
    const mobileNav = $('#mobile-nav');
    if (state.route === 'login') {
      sidebar.innerHTML = '';
      sidebar.classList.add('hidden');
      main.classList.add('public', 'auth-main');
      mobileNav.classList.add('hidden');
      return;
    }
    main.classList.remove('auth-main');
    mobileNav.classList.remove('hidden');
    if (state.role === ROLE_CUSTOMER) {
      sidebar.innerHTML = '';
      sidebar.classList.add('hidden');
      main.classList.add('public');
    } else {
      sidebar.classList.remove('hidden');
      main.classList.remove('public');
      sidebar.innerHTML = `<div class="sidebar-label">${state.role === ROLE_ADMIN ? 'Operasional' : 'Kantin Saya'}</div>
        ${items.map(([route, label, iconName]) => `<button class="nav-item ${state.route === route ? 'active' : ''}" type="button" data-route="${route}" ${state.route === route ? 'aria-current="page"' : ''}>${icon(iconName)}<span>${escapeHtml(label)}</span></button>`).join('')}
        <div class="sidebar-footer"><div class="sidebar-label">Akun</div><div class="nav-item">${icon('users')}<span>${escapeHtml(userLabel())}</span></div></div>`;
    }
    $('#mobile-nav').innerHTML = items.slice(0, 4).map(([route, label, iconName]) =>
      `<button class="nav-item ${state.route === route ? 'active' : ''}" type="button" data-route="${route}" ${state.route === route ? 'aria-current="page"' : ''}>${icon(iconName)}<span>${escapeHtml(label)}</span></button>`
    ).join('');
  }

  function pageHeading(title, subtitle, actions = '') {
    return `<div class="page-heading"><div><h1>${escapeHtml(title)}</h1><p>${escapeHtml(subtitle)}</p></div><div class="heading-actions">${actions}</div></div>`;
  }

  function renderLogin() {
    const returnRoute = state.role === ROLE_ADMIN ? 'admin' : state.role === ROLE_VENDOR ? 'vendor' : 'menu';
    const demoOptions = [
      [ROLE_CUSTOMER, 'P', 'Pemesan', 'Jelajahi menu dan lacak pesanan'],
      [ROLE_VENDOR, 'V', 'Pedagang', 'Kelola menu dan antrean kantin'],
      [ROLE_ADMIN, 'A', 'Administrator', 'Pantau operasional dan laporan']
    ];
    return `<section class="login-screen">
      <div class="login-story">
        <span class="login-brand-mark">${icon('fork', 28)}</span>
        <p class="eyebrow">KANTIN KAMPUS UIM</p>
        <h1>Pesan lebih mudah.<br>Waktu istirahat lebih nyaman.</h1>
        <p class="login-story-copy">Pilih menu favorit, pesan sebelum jam istirahat, lalu ambil tanpa antre panjang.</p>
        <div class="login-story-note"><span class="notice-dot"></span><span>Menu, pesanan, dan informasi kantin dalam satu tempat.</span></div>
      </div>
      <div class="login-panel">
        <span class="login-kicker">SELAMAT DATANG</span>
        <h2>Masuk ke Kantin racing UIM</h2>
        <p class="muted">${DEMO_MODE ? 'Pilih peran untuk mencoba pengalaman aplikasi.' : 'Masuk menggunakan email dan password yang diberikan admin.'}</p>
        ${DEMO_MODE
          ? `<div class="login-demo-list" aria-label="Pilihan akun demo">${demoOptions.map(([role, letter, title, description]) => `<button class="login-demo-option" type="button" data-action="demo-login" data-demo-role="${role}"><span class="login-role-mark">${letter}</span><span><strong>${title}</strong><span>${description}</span></span><span class="login-arrow" aria-hidden="true">→</span></button>`).join('')}</div>
             <p class="login-footnote"><span class="demo-banner">DEMO</span> Tidak memerlukan akun atau kata sandi. Data demo tersimpan hanya di browser ini.</p>`
          : `<form id="login-form">
               <div class="field"><label for="login-email">Email</label><input class="input" id="login-email" name="email" type="email" autocomplete="username" required></div>
               <div class="field section-spacer"><label for="login-password">Password</label><input class="input" id="login-password" name="password" type="password" autocomplete="current-password" required></div>
               <button class="btn btn-primary" type="submit">Masuk</button>
             </form>
             <p class="login-footnote">Belum punya akun atau lupa password? Hubungi admin kantin.</p>`}
        <button class="login-back" type="button" data-route="${returnRoute}">Kembali ke aplikasi</button>
      </div>
    </section>`;
  }

  function renderPasswordChange() {
    return `${pageHeading('Ganti password sementara', 'Buat password baru sebelum melanjutkan. Gunakan minimal 12 karakter.')}
      <section class="card" style="max-width:560px;margin:0 auto">
        <form id="password-change-form">
          <div class="field"><label for="new-password">Password baru</label><input class="input" id="new-password" name="password" type="password" autocomplete="new-password" minlength="12" maxlength="128" required></div>
          <div class="field section-spacer"><label for="confirm-password">Ulangi password baru</label><input class="input" id="confirm-password" name="confirmPassword" type="password" autocomplete="new-password" minlength="12" maxlength="128" required></div>
          <div class="modal-actions"><button class="btn btn-secondary" type="button" data-action="logout">Keluar</button><button class="btn btn-primary" type="submit">Simpan password</button></div>
        </form>
      </section>`;
  }

  function renderMenu() {
    const categories = ['Semua', ...new Set(state.menu.map(item => item.category).filter(Boolean))];
    const filtered = state.menu.filter(item => {
      const query = state.search.toLowerCase();
      return (state.category === 'Semua' || item.category === state.category) &&
        (!query || `${item.name} ${item.category} ${item.description}`.toLowerCase().includes(query));
    });
    const items = filtered.map(item => `
      <article class="card menu-card interactive">
        <div class="food-art ${item.art === 'drink' ? 'drink' : item.art === 'snack' ? 'snack' : ''} ${item.imageUrl ? 'has-image' : ''}" aria-hidden="${item.imageUrl ? 'false' : 'true'}">
          ${item.imageUrl ? `<img class="food-photo" src="${escapeHtml(item.imageUrl)}" loading="lazy" decoding="async" alt="${escapeHtml(item.name)}">` : ''}
        </div>
        <div class="menu-card-body">
          <div class="menu-meta"><span class="caption">${escapeHtml(item.category)}</span>${badge(item.available ? 'Tersedia' : 'Habis')}</div>
          <h2 class="menu-name">${escapeHtml(item.name)}</h2>
          <span class="price">${money(item.price)}</span>
          <button class="btn ${item.available ? 'btn-primary' : 'btn-secondary'} btn-small" type="button" data-action="add-cart" data-id="${escapeHtml(item.id)}" ${item.available ? '' : 'disabled'}>
            ${icon('plus', 16)}${item.available ? 'Tambah ke keranjang' : 'Stok habis'}
          </button>
        </div>
      </article>`).join('');
    const total = state.cart.reduce((sum, item) => sum + item.qty * item.price, 0);
    const cartRows = state.cart.map(item => `
      <div class="cart-item">
        <div><strong>${escapeHtml(item.name)}</strong><div class="caption">${money(item.price)} / item</div></div>
        <div class="qty-control"><button type="button" aria-label="Kurangi ${escapeHtml(item.name)}" data-action="cart-minus" data-id="${escapeHtml(item.id)}">−</button><span>${item.qty}</span><button type="button" aria-label="Tambah ${escapeHtml(item.name)}" data-action="add-cart" data-id="${escapeHtml(item.id)}">+</button></div>
      </div>`).join('');
    return `
      <div class="notice"><div><span class="badge badge-info">Info Kantin</span> <span>Promo makan siang aktif pukul 11.30–13.30 WIB.</span></div><span class="caption">Kantin Utama UIM · Buka</span></div>
      <div class="page-heading section-spacer"><div><h1>Menu Kantin Hari Ini</h1><p>Pesan lebih awal, ambil tanpa antre panjang.</p></div><span class="badge badge-success"><span class="notice-dot"></span> Kantin buka · 07.00–17.00</span></div>
      <div class="toolbar"><label class="field-grow"><span class="hidden">Cari menu</span><input class="input" type="search" data-search placeholder="Cari nasi goreng, es teh, ayam geprek..." value="${escapeHtml(state.search)}"></label><label><span class="hidden">Urutkan menu</span><select class="select" data-sort-menu><option value="popular">Paling laris</option><option value="price-low">Harga terendah</option><option value="price-high">Harga tertinggi</option></select></label></div>
      <div class="chip-row section-spacer">${categories.map(category => `<button type="button" class="chip" aria-pressed="${state.category === category}" data-category="${escapeHtml(category)}">${escapeHtml(category)}</button>`).join('')}</div>
      <div class="menu-layout section-spacer">
        <section aria-label="Daftar menu"><div class="menu-grid">${items || emptyState('Tidak ada menu yang cocok', 'Coba ubah kata pencarian atau kategori.', 'menu')}</div></section>
        <aside class="card cart-panel" aria-label="Keranjang Anda">
          <div class="card-header"><h2>${icon('cart')} Keranjang Anda</h2><span class="badge badge-muted">${state.cart.reduce((n, i) => n + i.qty, 0)} item</span></div>
          ${cartRows || `<p class="muted">Keranjang masih kosong. Pilih menu untuk mulai memesan.</p>`}
          <div class="total-row"><span class="muted">Subtotal</span><strong>${money(total)}</strong></div>
          <button class="btn btn-primary" type="button" data-route="checkout" style="width:100%" ${state.cart.length ? '' : 'disabled'}>Lanjut checkout ${icon('cart', 16)}</button>
        </aside>
      </div>
      <div class="cart-mobile ${state.cart.length ? 'visible' : ''}"><span><strong>${state.cart.reduce((n, i) => n + i.qty, 0)} item</strong> · ${money(total)}</span><button class="btn btn-primary btn-small" data-route="checkout" type="button">Checkout</button></div>`;
  }

  function emptyState(title, message, actionRoute = 'menu', actionLabel = 'Jelajahi menu') {
    return `<div class="card empty-state"><span class="empty-illustration">${icon('bag', 26)}</span><h2>${escapeHtml(title)}</h2><p>${escapeHtml(message)}</p>${actionLabel ? `<button class="btn btn-primary btn-small" data-route="${escapeHtml(actionRoute)}" type="button">${escapeHtml(actionLabel)}</button>` : ''}</div>`;
  }

  function renderCheckout() {
    const total = state.cart.reduce((sum, item) => sum + item.qty * item.price, 0);
    const rows = state.cart.map(item => `<div class="cart-item"><div><strong>${escapeHtml(item.name)}</strong><div class="caption">${item.qty} × ${money(item.price)}</div></div><div class="qty-control"><button type="button" data-action="cart-minus" data-id="${escapeHtml(item.id)}" aria-label="Kurangi ${escapeHtml(item.name)}">−</button><span>${item.qty}</span><button type="button" data-action="add-cart" data-id="${escapeHtml(item.id)}" aria-label="Tambah ${escapeHtml(item.name)}">+</button><button type="button" class="btn btn-danger btn-small" data-action="remove-cart" data-id="${escapeHtml(item.id)}">Hapus</button></div></div>`).join('');
    if (!state.cart.length) return `${pageHeading('Checkout & Pengambilan', 'Periksa pesanan sebelum dikirim.')}${emptyState('Keranjang masih kosong', 'Pilih makanan dan minuman terlebih dahulu.', 'menu', 'Kembali ke menu')}`;
    return `${pageHeading('Checkout & Pengambilan', 'Atur waktu pengambilan dan konfirmasi pesanan.', `<button class="btn btn-secondary" type="button" data-route="menu">${icon('fork')} Kembali ke menu</button>`)}
      <form id="checkout-form" class="checkout-layout">
        <div class="stack">
          <section class="card"><div class="card-header"><h2>Detail Pengambilan</h2><span class="caption">Pilih waktu dan kantin</span></div>
            <div class="form-grid">
              <div class="field"><label for="pickup-time">Waktu pengambilan</label><select class="select" id="pickup-time" name="pickupTime" required><option value="12:15 WIB">12:15 WIB — Istirahat siang</option><option value="12:30 WIB">12:30 WIB</option><option value="13:00 WIB">13:00 WIB</option><option value="13:30 WIB">13:30 WIB</option></select></div>
              <div class="field"><label for="pickup-location">Lokasi kantin</label><input class="input" id="pickup-location" name="canteen" readonly value="${escapeHtml(state.menu.find(menu => menu.id === state.cart[0].id)?.canteen || 'Kantin Utama UIM — Gedung A')}"></div>
              <div class="field"><label for="wa-phone">Nomor WhatsApp (opsional)</label><input class="input" id="wa-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="08xxxxxxxxxx" pattern="08[0-9]{8,12}"></div>
              <label class="toggle-row"><span><strong>Izinkan pembaruan status via WhatsApp</strong><span class="caption" style="display:block">Nomor hanya dipakai untuk informasi transaksi ini.</span></span><input class="toggle" type="checkbox" name="waConsent"></label>
              <div class="field span-2"><label for="order-note">Catatan pesanan (opsional)</label><textarea class="textarea" id="order-note" name="note" maxlength="300" placeholder="Contoh: sambal dipisah, tidak pakai es"></textarea></div>
            </div>
          </section>
          <div class="notice"><span class="activity-icon">${icon('check')}</span><div><strong>Pembayaran saat pengambilan</strong><p class="caption">Pembayaran dicatat oleh pedagang. Siapkan kode pesanan saat mengambil makanan.</p></div></div>
          <section class="card"><div class="card-header"><h2>Item Pesanan</h2><span class="badge badge-muted">${state.cart.reduce((n, i) => n + i.qty, 0)} item</span></div>${rows}</section>
        </div>
        <aside class="card"><div class="card-header"><h2>Ringkasan Pesanan</h2>${badge('Bayar saat ambil')}</div>${state.cart.map(item => `<div class="total-row"><span>${item.qty}× ${escapeHtml(item.name)}</span><span>${money(item.qty * item.price)}</span></div>`).join('')}<div class="total-row"><span class="muted">Subtotal</span><span>${money(total)}</span></div><div class="total-row strong"><span>Total</span><span>${money(total)}</span></div><button class="btn btn-primary" type="submit" style="width:100%">Buat pesanan ${icon('bag', 16)}</button></aside>
      </form>`;
  }

  function progress(order) {
    const current = ORDER_STEPS.indexOf(order.status);
    return `<div class="progress-track" aria-label="Perkembangan pesanan">${ORDER_STEPS.map((step, index) => {
      const complete = current >= index;
      return `<div class="progress-step ${complete ? 'done' : ''} ${current === index ? 'current' : ''}" data-step="${index + 1}"><span>${escapeHtml(step)}</span></div>`;
    }).join('')}</div>`;
  }

  function orderCard(order, vendor = false) {
    const itemText = (order.items || []).map(item => `${item.qty}× ${item.name}`).join(', ');
    const canCancel = ['Menunggu', 'Diterima'].includes(order.status);
    const actions = vendor ? `<div class="heading-actions">
      ${order.status === 'Menunggu' ? `<button class="btn btn-primary btn-small" data-action="transition" data-id="${escapeHtml(order.id)}" data-status="Diterima">Terima</button><button class="btn btn-danger btn-small" data-action="transition" data-id="${escapeHtml(order.id)}" data-status="Ditolak">Tolak</button>` : ''}
      ${order.status === 'Diterima' ? `<button class="btn btn-primary btn-small" data-action="transition" data-id="${escapeHtml(order.id)}" data-status="Diproses">Mulai proses</button>` : ''}
      ${order.status === 'Diproses' ? `<button class="btn btn-primary btn-small" data-action="transition" data-id="${escapeHtml(order.id)}" data-status="Siap diambil">Tandai siap</button>` : ''}
      ${order.status === 'Siap diambil' ? `<button class="btn btn-primary btn-small" data-action="complete-order" data-id="${escapeHtml(order.id)}">Selesai & catat lunas</button>` : ''}
    </div>` : `<div class="heading-actions">${canCancel ? `<button class="btn btn-danger btn-small" data-action="cancel-order" data-id="${escapeHtml(order.id)}">Batalkan</button>` : ''}${state.role === ROLE_CUSTOMER && order.status === 'Siap diambil' ? `<button class="btn btn-primary btn-small" data-action="confirm-received" data-id="${escapeHtml(order.id)}">Konfirmasi diterima</button>` : ''}<button class="btn btn-primary btn-small" data-action="view-order" data-id="${escapeHtml(order.id)}">${icon('eye', 15)} Detail</button></div>`;
    return `<article class="card order-card">
      <div class="order-top"><div><strong>${escapeHtml(order.code)}</strong> ${badge(order.status)}<div class="order-meta section-spacer"><span>${icon('store', 14)} ${escapeHtml(order.canteen)}</span><span>${icon('clock', 14)} Ambil: ${escapeHtml(order.pickup)}</span>${vendor ? `<span>${escapeHtml(order.customer)}</span>` : ''}</div></div><div class="nowrap"><strong>${money(order.total)}</strong><div class="caption">${escapeHtml(order.payment)}</div></div></div>
      <div class="order-items"><span class="caption">Item:</span> ${escapeHtml(itemText || 'Rincian tidak tersedia')}</div>
      ${progress(order)}${actions}
    </article>`;
  }

  async function loadOrders() {
    if (DEMO_MODE) {
      const db = seedDemo();
      state.orders = db.orders;
      return state.orders;
    }
    if (state.role === ROLE_CUSTOMER) state.orders = await api('orders.mine', {}, { read: true });
    else if (state.role === ROLE_VENDOR) state.orders = await api('vendor.orders', {}, { read: true });
    else state.orders = await api('admin.orders', {}, { read: true });
    return state.orders || [];
  }

  async function renderOrders() {
    const orders = await loadOrders();
    const query = state.search.toLowerCase();
    const filtered = orders.filter(order => `${order.code} ${order.customer} ${order.canteen}`.toLowerCase().includes(query));
    const active = filtered.filter(order => !['Selesai', 'Ditolak', 'Dibatalkan'].includes(order.status));
    const history = filtered.filter(order => ['Selesai', 'Ditolak', 'Dibatalkan'].includes(order.status));
    if (state.role !== ROLE_CUSTOMER) {
      const queue = state.statusFilter === 'Semua' ? filtered : filtered.filter(order => order.status === state.statusFilter);
      return `${pageHeading(state.role === ROLE_VENDOR ? 'Antrean Pesanan' : 'Semua Pesanan', 'Pantau pesanan masuk dan perbarui status dengan cepat.', `<button class="btn btn-secondary" type="button" data-action="refresh">${icon('clock')} Segarkan</button>`)}
        <div class="toolbar"><label class="field-grow"><span class="hidden">Cari pesanan</span><input class="input" type="search" data-search placeholder="Cari kode pesanan, pemesan, kantin..." value="${escapeHtml(state.search)}"></label><label><span class="hidden">Filter status</span><select class="select" data-status-filter><option>Semua</option>${ORDER_STEPS.map(step => `<option ${state.statusFilter === step ? 'selected' : ''}>${step}</option>`).join('')}<option>Ditolak</option></select></label></div>
        <div class="stack">${queue.map(order => orderCard(order, true)).join('') || emptyState('Belum ada pesanan', 'Pesanan baru akan tampil di antrean ini.', 'menu-manage', 'Periksa menu')}</div>`;
    }
    const preference = DEMO_MODE ? demoApi('crm.preference', {}) : await api('crm.preference', {}, { read: true });
    return `${pageHeading('Pesanan & Pelacakan', 'Pantau pesanan aktif dan riwayat pembelian Anda.', `<label class="field"><span class="hidden">Cari kode pesanan</span><input class="input" type="search" data-search placeholder="Cari kode pesanan..." value="${escapeHtml(state.search)}"></label>`)}
      <h2>Pesanan Aktif <span class="badge badge-info">${active.length}</span></h2>
      <div class="stack">${active.map(order => orderCard(order)).join('') || emptyState('Tidak ada pesanan aktif', 'Pesanan yang dibuat akan muncul di sini.', 'menu')}</div>
      <section class="card section-spacer"><label class="toggle-row"><span><strong>Pembaruan status via WhatsApp</strong><span class="caption" style="display:block">Atur apakah aplikasi boleh mengirim informasi transaksi ke nomor WhatsApp yang Anda berikan.</span></span><input class="toggle" type="checkbox" data-wa-preference ${preference.optOut ? '' : 'checked'}></label></section>
      <section class="section-spacer"><div class="card-header"><h2>Riwayat Pesanan</h2><span class="caption">Transaksi terbaru</span></div><div class="table-wrap"><table><thead><tr><th>Tanggal</th><th>Kode</th><th>Kantin</th><th>Total</th><th>Pembayaran</th><th>Status</th></tr></thead><tbody>${history.map(order => `<tr><td>${dateTime(order.createdAt)}</td><td><strong>${escapeHtml(order.code)}</strong></td><td>${escapeHtml(order.canteen)}</td><td>${money(order.total)}</td><td>${badge(order.payment)}</td><td>${badge(order.status)}</td></tr>`).join('') || `<tr><td colspan="6" class="muted">Belum ada riwayat pesanan.</td></tr>`}</tbody></table></div></section>`;
  }

  function trendChart(orders) {
    const days = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
    const values = [42, 63, 54, 72, 91, 48, 34];
    if (orders && orders.length) {
      const total = Math.max(...values);
      return `<div class="chart-bars" role="img" aria-label="Grafik tren penjualan 7 hari"><div class="hidden">Grafik batang penjualan untuk tujuh hari terakhir.</div>${values.map((value, i) => `<div class="chart-col"><div class="chart-bar ${i === 4 ? 'highlight' : ''}" style="height:${Math.max(8, value / total * 78)}%"></div><span>${days[i]}</span></div>`).join('')}</div><p class="caption">Perbandingan transaksi harian · pilih periode laporan untuk rincian.</p>`;
    }
    return `<div class="empty-state"><p>Data penjualan belum tersedia.</p></div>`;
  }

  async function getDashboard() {
    if (DEMO_MODE) {
      const db = seedDemo();
      return { orders: db.orders, menus: db.menus, users: db.users, sales: db.orders.filter(o => o.payment === 'Lunas').reduce((n, o) => n + o.total, 0) };
    }
    return state.role === ROLE_VENDOR
      ? api('vendor.dashboard', {}, { read: true })
      : api('admin.dashboard', {}, { read: true });
  }

  async function renderDashboard(vendor = false) {
    const data = await getDashboard();
    const orders = data.orders || [];
    const menus = data.menus || state.menu;
    const open = orders.filter(order => !['Selesai', 'Ditolak', 'Dibatalkan'].includes(order.status));
    const ready = orders.filter(order => order.status === 'Siap diambil');
    const sales = Number(data.sales) || orders.filter(order => order.payment === 'Lunas').reduce((n, order) => n + order.total, 0);
    if (vendor) {
      return `${pageHeading('Dashboard Pedagang', 'Kelola antrean pesanan kantin dan ketersediaan menu.', `<span class="badge badge-success"><span class="notice-dot"></span> Buka · menerima pesanan</span>`)}
        <div class="notice"><span><span class="badge badge-info">Info Operasional</span> Jam ramai makan siang 11.30–13.30 WIB.</span><span class="caption">Kantin Utama UIM</span></div>
        <div class="content-grid grid-4 section-spacer">
          ${kpi('Pesanan Baru', orders.filter(order => order.status === 'Menunggu').length, 'Masuk hari ini', 'bell')}
          ${kpi('Pesanan Aktif', open.length, 'Dalam antrean', 'bag')}
          ${kpi('Siap Diambil', ready.length, 'Menunggu pelanggan', 'clock')}
          ${kpi('Penjualan Tercatat', compactMoney(sales), 'Pembayaran lunas', 'chart')}
        </div>
        <div class="dashboard-layout section-spacer"><section class="card"><div class="card-header"><h2>Antrean Pesanan</h2><button class="btn btn-secondary btn-small" data-route="orders" type="button">Lihat semua</button></div>
          ${orders.slice(0, 4).map(order => `<div class="vendor-order"><div><strong>${escapeHtml(order.code)}</strong> ${badge(order.status)}<p class="caption">${escapeHtml(order.items.map(item => `${item.qty}× ${item.name}`).join(', '))}</p><div class="order-meta"><span>${escapeHtml(order.customer)}</span><span>Ambil ${escapeHtml(order.pickup)}</span><span>${money(order.total)}</span></div></div><button class="btn btn-primary btn-small" data-action="queue-next" data-id="${escapeHtml(order.id)}" type="button">Proses</button></div>`).join('') || emptyState('Antrean kosong', 'Pesanan baru akan muncul di sini.')}
        </section><div class="stack"><section class="card"><div class="card-header"><h2>Aktivitas Terbaru</h2></div><div class="activity-list">${orders.slice(0, 3).map(order => `<div class="activity-item"><span class="activity-icon">${icon('bag', 15)}</span><div><strong>${escapeHtml(order.code)}</strong><div class="caption">${escapeHtml(order.status)} · ${dateTime(order.createdAt)}</div></div></div>`).join('')}</div></section>
        <section class="card"><div class="card-header"><h2>Ketersediaan Menu</h2><button class="btn btn-secondary btn-small" data-route="menu-manage" type="button">Kelola</button></div>${menus.slice(0, 4).map(menu => `<div class="toggle-row"><span>${escapeHtml(menu.name)}<span class="caption" style="display:block">${money(menu.price)}</span></span>${badge(menu.available ? 'Tersedia' : 'Habis')}</div>`).join('')}</section></div></div>`;
    }
    const topItems = menus.slice(0, 3);
    const completeCount = orders.filter(order => order.status === 'Selesai').length;
    const pendingCount = orders.filter(order => order.status === 'Menunggu').length;
    return `${pageHeading('Dashboard Admin', 'Ringkasan operasional dan penjualan kantin kampus.', `<button class="btn btn-secondary btn-small" data-action="refresh" type="button">${icon('clock')} Segarkan</button>`)}
      <div class="notice"><span><span class="badge badge-info">Pengumuman</span> Pantau jam makan siang dan ketersediaan menu di semua kantin.</span><span class="caption">Data transaksi terbaru</span></div>
      <div class="welcome-panel section-spacer"><div><h2>Kantin racing UIM</h2><p>Ringkasan pesanan, penjualan, dan operasional kantin.</p></div><label class="field"><span class="hidden">Periode laporan</span><select class="select" data-report-range><option>Hari ini</option><option>7 hari</option><option>30 hari</option></select></label></div>
      <div class="content-grid grid-4 section-spacer">
        ${kpi('Pesanan Hari Ini', orders.length, `${pendingCount} menunggu konfirmasi`, 'bag')}
        ${kpi('Pesanan Aktif', open.length, `${ready.length} siap diambil`, 'clock')}
        ${kpi('Penjualan Tercatat', compactMoney(sales), 'Pesanan dengan pembayaran lunas', 'chart')}
        ${kpi('Menu Terlaris', topItems[0] ? topItems[0].name : 'Belum ada', `${topItems.length} menu aktif`, 'fork')}
      </div>
      <div class="content-grid grid-2 section-spacer">
        <section class="card"><div class="card-header"><div><h2>Tren Penjualan</h2><span class="caption">Ringkasan 7 hari terakhir</span></div><span class="badge badge-info">IDR</span></div>${trendChart(orders)}</section>
        <section class="card"><div class="card-header"><div><h2>Status Pesanan</h2><span class="caption">Distribusi transaksi saat ini</span></div></div>
          <div class="donut-row"><div class="donut" role="img" aria-label="Ringkasan distribusi status pesanan"></div><div class="legend">
            <div class="legend-item"><span class="dot" style="background:#22c55e"></span>Selesai <strong>${completeCount}</strong></div>
            <div class="legend-item"><span class="dot" style="background:#3b82f6"></span>Diproses/aktif <strong>${open.length}</strong></div>
            <div class="legend-item"><span class="dot" style="background:#f59e0b"></span>Menunggu <strong>${pendingCount}</strong></div>
            <div class="legend-item"><span class="dot" style="background:#dc2626"></span>Ditolak/dibatalkan <strong>${orders.filter(o => ['Ditolak', 'Dibatalkan'].includes(o.status)).length}</strong></div>
          </div></div></section>
      </div>
      <div class="content-grid grid-3 section-spacer">
        <section class="card"><div class="card-header"><h2>Aktivitas Pesanan</h2><button class="btn btn-ghost btn-small" data-route="orders" type="button">Lihat semua</button></div>
          ${orders.slice(0, 3).map(order => `<div class="activity-item"><span class="activity-icon">${icon('bag', 15)}</span><div><strong>${escapeHtml(order.code)} · ${escapeHtml(order.customer)}</strong><div class="caption">${escapeHtml(order.status)} · ${dateTime(order.createdAt)}</div></div></div>`).join('') || `<p class="muted">Belum ada aktivitas.</p>`}</section>
        <section class="card"><div class="card-header"><h2>Menu Terlaris</h2><span class="caption">Hari ini</span></div>
          ${topItems.map((menu, i) => `<div class="activity-item"><span class="activity-icon">${i + 1}</span><div><strong>${escapeHtml(menu.name)}</strong><div class="caption">${escapeHtml(menu.category)} · ${money(menu.price)}</div></div></div>`).join('')}</section>
        <section class="card"><div class="card-header"><h2>Aksi Cepat</h2></div><div class="quick-grid">
          <button class="quick-action" data-route="orders" type="button">${icon('bag')}Pesanan</button><button class="quick-action" data-route="menu-manage" type="button">${icon('fork')}Kelola Menu</button><button class="quick-action" data-route="reports" type="button">${icon('chart')}Laporan</button><button class="quick-action" data-route="users" type="button">${icon('users')}Pengguna</button>
        </div></section>
      </div>
      <section class="card section-spacer"><div class="card-header"><div><h2>Laporan Pesanan & Penjualan</h2><p class="caption">Filter transaksi dan ekspor laporan.</p></div><div class="heading-actions"><button class="btn btn-secondary btn-small" data-action="export-csv" type="button">${icon('download', 15)} Ekspor Excel/CSV</button><button class="btn btn-primary btn-small" data-action="print-report" type="button">${icon('print', 15)} Ekspor PDF</button></div></div>
        ${renderReportFilters(orders)}<div class="table-wrap"><table><thead><tr><th>Kode</th><th>Pemesan</th><th>Kantin</th><th>Total</th><th>Pembayaran</th><th>Status</th></tr></thead><tbody>${orders.slice(0, 8).map(order => `<tr><td><strong>${escapeHtml(order.code)}</strong></td><td>${escapeHtml(order.customer)}</td><td>${escapeHtml(order.canteen)}</td><td>${money(order.total)}</td><td>${badge(order.payment)}</td><td>${badge(order.status)}</td></tr>`).join('')}</tbody></table></div></section>`;
  }

  function kpi(label, value, detail, iconName) {
    return `<article class="card kpi-card"><span class="kpi-icon">${icon(iconName)}</span><div class="kpi-label">${escapeHtml(label)}</div><p class="kpi-value">${escapeHtml(value)}</p><p class="kpi-detail">${escapeHtml(detail)}</p></article>`;
  }

  function renderReportFilters(orders) {
    const statuses = ['Semua', ...new Set(orders.map(order => order.status))];
    return `<div class="toolbar"><label class="field-grow"><span class="hidden">Cari kode pesanan</span><input class="input" data-report-search placeholder="Cari kode pesanan..." aria-label="Cari kode pesanan"></label><label><span class="hidden">Filter status laporan</span><select class="select" data-report-status aria-label="Filter status laporan">${statuses.map(status => `<option>${escapeHtml(status)}</option>`).join('')}</select></label></div>`;
  }

  async function renderMenuManagement() {
    if (!DEMO_MODE) state.menu = await api('menu.list', {}, { read: true });
    const menus = state.menu.filter(item => !state.search || `${item.name} ${item.category}`.toLowerCase().includes(state.search.toLowerCase()));
    return `${pageHeading(state.role === ROLE_ADMIN ? 'Manajemen Menu' : 'Kelola Menu', 'Atur nama, harga, kategori, dan ketersediaan menu.', `<button class="btn btn-primary" type="button" data-action="new-menu">${icon('plus')} Tambah menu</button>`)}
      <div class="toolbar"><label class="field-grow"><span class="hidden">Cari menu</span><input class="input" type="search" data-search placeholder="Cari nama atau kategori menu..." value="${escapeHtml(state.search)}"></label></div>
      <div class="table-wrap"><table><thead><tr><th>Menu</th><th>Kategori</th><th>Harga</th><th>Ketersediaan</th><th>Aksi</th></tr></thead><tbody>${menus.map(menu => `<tr><td><strong>${escapeHtml(menu.name)}</strong><div class="caption">${escapeHtml(menu.description || '')}</div></td><td>${escapeHtml(menu.category)}</td><td>${money(menu.price)}</td><td>${badge(menu.available ? 'Tersedia' : 'Habis')}</td><td><button class="btn btn-secondary btn-small" type="button" data-action="edit-menu" data-id="${escapeHtml(menu.id)}">${icon('edit', 14)} Ubah</button></td></tr>`).join('') || `<tr><td colspan="5">Tidak ada menu.</td></tr>`}</tbody></table></div>
      <div id="menu-form-slot"></div>`;
  }

  async function renderUsers() {
    if (!DEMO_MODE) state.users = await api('admin.users.list', {}, { read: true });
    const users = state.users.filter(user =>
      (!state.search || `${user.name} ${user.email}`.toLowerCase().includes(state.search.toLowerCase())) &&
      (state.userRoleFilter === 'Semua peran' || user.role === state.userRoleFilter)
    );
    return `${pageHeading('Pengguna & Peran', 'Kelola akun kampus, peran, serta penempatan pedagang.', `<button class="btn btn-primary" data-action="new-user" type="button">${icon('plus')} Tambah pengguna</button>`)}
      <div class="toolbar"><label class="field-grow"><span class="hidden">Cari pengguna</span><input class="input" type="search" data-search placeholder="Cari nama atau email kampus..." value="${escapeHtml(state.search)}"></label><label><span class="hidden">Filter peran</span><select class="select" data-user-role><option>Semua peran</option><option>Pemesan</option><option>Pedagang</option><option>Admin</option></select></label></div>
      <div class="table-wrap"><table><thead><tr><th>Nama</th><th>Email kampus</th><th>Peran</th><th>Kantin</th><th>Status</th><th>Aksi</th></tr></thead><tbody>${users.map(user => `<tr><td><strong>${escapeHtml(user.name)}</strong></td><td>${escapeHtml(user.email)}</td><td>${badge(user.role)}</td><td>${escapeHtml(user.canteen || '—')}</td><td>${badge(user.status)}</td><td><button class="btn btn-secondary btn-small" type="button" data-action="edit-user" data-id="${escapeHtml(user.id)}">${icon('edit', 14)} Ubah</button></td></tr>`).join('') || `<tr><td colspan="6">Belum ada pengguna.</td></tr>`}</tbody></table></div>`;
  }

  async function renderSettings() {
    let settings = state.settings;
    if (!DEMO_MODE) {
      const response = await api('admin.settings.get', {}, { read: true });
      settings = response.settings || response;
      state.contacts = response.contacts || [];
      state.settings = settings;
    } else {
      state.contacts = seedDemo().users.map(user => ({ name: user.name, email: user.email, phone: user.phone || '', optOut: user.optOut || false }));
    }
    return `${pageHeading('Pengaturan & CRM', 'Atur kanal notifikasi dan preferensi kontak pengguna.', `<span class="badge badge-info">Rahasia tersimpan di Apps Script</span>`)}
      <div class="content-grid grid-2">
        <section class="card"><div class="card-header"><h2>Notifikasi Transaksi</h2></div>
          <label class="toggle-row"><span><strong>WhatsApp</strong><span class="caption" style="display:block">Kirim pembaruan status pesanan jika Fonnte dikonfigurasi.</span></span><input class="toggle" type="checkbox" name="wa" data-setting="wa" ${settings.wa ? 'checked' : ''}></label>
          <label class="toggle-row section-spacer"><span><strong>Email</strong><span class="caption" style="display:block">Kirim konfirmasi dan perubahan status pesanan.</span></span><input class="toggle" type="checkbox" name="email" data-setting="email" ${settings.email ? 'checked' : ''}></label>
          <div class="section-spacer"><h3>Jenis kejadian</h3>
            <label class="toggle-row"><span>Pesanan baru</span><input class="toggle" type="checkbox" data-matrix="ORDER_CREATED" ${(settings.matrix || {}).ORDER_CREATED !== false ? 'checked' : ''}></label>
            <label class="toggle-row section-spacer"><span>Pembaruan status</span><input class="toggle" type="checkbox" data-matrix="ORDER_STATUS" ${(settings.matrix || {}).ORDER_STATUS !== false ? 'checked' : ''}></label>
            <label class="toggle-row section-spacer"><span>Broadcast promosi</span><input class="toggle" type="checkbox" data-matrix="PROMO_BLAST" ${(settings.matrix || {}).PROMO_BLAST !== false ? 'checked' : ''}></label>
          </div>
          ${DEMO_MODE ? `<p class="caption section-spacer">Mode demo: konfigurasi token gateway tersedia setelah backend GAS disiapkan.</p>` : `<div class="field section-spacer"><label for="fonnte-token">Token Fonnte</label><input class="input" id="fonnte-token" type="password" autocomplete="new-password" placeholder="Kosongkan jika tidak ingin mengubah"><span class="caption">Token disimpan di Script Properties, tidak ditampilkan atau dikirim ke browser kembali.</span></div>`}
          <div class="field section-spacer"><label for="default-message">Template notifikasi</label><textarea class="textarea" id="default-message" name="message" maxlength="500" placeholder="Pesanan {kode} sekarang berstatus {status}.">${escapeHtml(settings.message || '')}</textarea></div>
          <button class="btn btn-primary section-spacer" type="button" data-action="save-settings">Simpan pengaturan</button>
          <hr class="section-spacer" style="border:0;border-top:1px solid var(--border)">
          <div class="card-header section-spacer"><h2>Broadcast Promosi WhatsApp</h2></div>
          <div class="field"><label for="blast-title">Judul broadcast</label><input class="input" id="blast-title" maxlength="100" placeholder="Promo makan siang"></div>
          <div class="field section-spacer"><label for="blast-message">Pesan promosi</label><textarea class="textarea" id="blast-message" maxlength="1000" placeholder="Tulis pesan yang relevan dan tidak berulang."></textarea></div>
          <p class="caption">Hanya kontak valid yang tidak memilih opt-out yang akan masuk antrean.</p>
          <button class="btn btn-secondary" type="button" data-action="send-blast">Antrekan broadcast</button>
        </section>
        <section class="card"><div class="card-header"><h2>CRM Kontak</h2><span class="badge badge-muted">${state.contacts.length} kontak</span></div>
          <p class="caption">Preferensi berhenti pesan promosi tetap dihormati. Notifikasi transaksi penting mengikuti pengaturan kanal.</p>
          <div class="table-wrap"><table><thead><tr><th>Nama</th><th>Email</th><th>WhatsApp</th><th>Promosi</th><th>Aksi</th></tr></thead><tbody>${state.contacts.map(contact => `<tr><td>${escapeHtml(contact.name)}</td><td>${escapeHtml(contact.email)}</td><td>${escapeHtml(contact.phone || '—')}</td><td>${contact.optOut ? badge('Opt-out') : badge('Diizinkan')}</td><td><button class="btn btn-secondary btn-small" type="button" data-action="toggle-optout" data-email="${escapeHtml(contact.email)}" data-optout="${contact.optOut ? 'true' : 'false'}">${contact.optOut ? 'Izinkan' : 'Opt-out'}</button></td></tr>`).join('') || `<tr><td colspan="5">Belum ada kontak CRM.</td></tr>`}</tbody></table></div>
        </section>
      </div>`;
  }

  async function renderReports() {
    const reportAction = state.role === ROLE_ADMIN ? 'admin.reports' : 'vendor.reports';
    const data = DEMO_MODE
      ? demoApi(reportAction, {})
      : await api(reportAction, {
        from: state.reportFilter.from,
        to: state.reportFilter.to,
        status: state.reportFilter.status,
        canteenId: state.reportFilter.canteenId
      }, { read: true });
    const search = state.reportFilter.search.toLowerCase();
    const orders = (data.orders || []).filter(order =>
      (!search || `${order.code} ${order.customer} ${order.canteen}`.toLowerCase().includes(search)) &&
      (state.reportFilter.status === 'Semua' || order.status === state.reportFilter.status)
    );
    return `${pageHeading('Laporan Penjualan', 'Tinjau dan unduh transaksi berdasarkan periode dan status.', `<button class="btn btn-secondary btn-small" type="button" data-action="export-csv">${icon('download')} Ekspor Excel/CSV</button><button class="btn btn-primary btn-small" type="button" data-action="print-report">${icon('print')} Ekspor PDF</button>`)}
      <section class="card"><div class="toolbar"><label class="field"><span>Dari tanggal</span><input class="input" type="date" data-date-from value="${escapeHtml(state.reportFilter.from)}"></label><label class="field"><span>Sampai tanggal</span><input class="input" type="date" data-date-to value="${escapeHtml(state.reportFilter.to)}"></label><label class="field"><span>Status</span><select class="select" data-report-status><option ${state.reportFilter.status === 'Semua' ? 'selected' : ''}>Semua</option>${[...ORDER_STEPS, 'Ditolak', 'Dibatalkan'].map(status => `<option ${state.reportFilter.status === status ? 'selected' : ''}>${status}</option>`).join('')}</select></label><label class="field"><span>Kode/pemesan</span><input class="input" data-report-search value="${escapeHtml(state.reportFilter.search)}" placeholder="Cari transaksi"></label><button class="btn btn-primary" data-action="apply-report-filter" type="button">Terapkan filter</button></div>
      <div class="content-grid grid-3">${kpi('Jumlah Pesanan', orders.length, 'Dalam data tersedia', 'bag')}${kpi('Penjualan Lunas', compactMoney(orders.filter(o => o.payment === 'Lunas').reduce((n, o) => n + o.total, 0)), 'Tidak termasuk batal', 'chart')}${kpi('Rata-rata Pesanan', money(orders.length ? Math.round(orders.reduce((n, o) => n + o.total, 0) / orders.length) : 0), 'Per transaksi', 'chart')}</div></section>
      <section class="card section-spacer"><div class="table-wrap"><table><thead><tr><th>Kode</th><th>Pemesan</th><th>Kantin</th><th>Waktu</th><th>Total</th><th>Pembayaran</th><th>Status</th></tr></thead><tbody>${orders.map(order => `<tr><td>${escapeHtml(order.code)}</td><td>${escapeHtml(order.customer)}</td><td>${escapeHtml(order.canteen)}</td><td>${dateTime(order.createdAt)}</td><td>${money(order.total)}</td><td>${badge(order.payment)}</td><td>${badge(order.status)}</td></tr>`).join('')}</tbody></table></div></section>`;
  }

  async function renderView() {
    renderHeader();
    renderSidebar();
    let html = '';
    try {
      if (!DEMO_MODE && state.user && state.user.mustChangePassword) {
        state.route = 'password-change';
        html = renderPasswordChange();
      } else if (!DEMO_MODE && !state.user && !['menu', 'login'].includes(state.route)) {
        html = `${pageHeading('Masuk ke Kantin racing UIM', 'Gunakan akun yang diberikan admin untuk melihat pesanan dan mengelola kantin.')}${emptyState('Autentikasi diperlukan', 'Masuk menggunakan email dan password akun Anda.', '', '')}<div class="heading-actions" style="justify-content:center"><button class="btn btn-primary" data-route="login" type="button">Masuk dengan email</button></div>`;
      } else {
        switch (state.route) {
          case 'login': html = renderLogin(); break;
          case 'password-change': html = renderPasswordChange(); break;
          case 'menu':
            if (!DEMO_MODE && !state.menu.length) state.menu = await getPublic('menu');
            html = renderMenu();
            break;
          case 'checkout': html = renderCheckout(); break;
          case 'orders': html = await renderOrders(); break;
          case 'vendor': html = await renderDashboard(true); break;
          case 'admin': html = await renderDashboard(false); break;
          case 'menu-manage': html = await renderMenuManagement(); break;
          case 'users': html = await renderUsers(); break;
          case 'settings': html = await renderSettings(); break;
          case 'reports': html = await renderReports(); break;
          default: state.route = 'menu'; html = renderMenu();
        }
      }
      $('#main-content').innerHTML = html;
      renderHeader();
      renderSidebar();
      const cartMobile = $('.cart-mobile');
      if (cartMobile) cartMobile.classList.toggle('visible', state.cart.length > 0);
    } catch (error) {
      console.error(`Gagal memuat halaman ${state.route}.`, error);
      $('#main-content').innerHTML = `${pageHeading('Tidak dapat memuat halaman', 'Periksa koneksi atau konfigurasi layanan, lalu coba lagi.', `<button class="btn btn-primary" data-action="refresh" type="button">Coba lagi</button>`)}<div class="card" role="alert"><strong>Terjadi kendala</strong><p class="muted">${escapeHtml(error.message)}</p></div>`;
    }
  }

  function toast(message, type = 'info') {
    const node = document.createElement('div');
    node.className = `toast ${type}`;
    node.setAttribute('role', type === 'error' ? 'alert' : 'status');
    node.textContent = message;
    $('#toast-region').append(node);
    window.setTimeout(() => node.remove(), 4200);
  }

  function persistCart() {
    if (DEMO_MODE) {
      const db = seedDemo();
      db.role = state.role;
      saveDemo(db);
    }
    renderView();
  }

  async function navigate(route) {
    if (!DEMO_MODE && state.user && state.user.mustChangePassword && route !== 'password-change') {
      toast('Ganti password sementara terlebih dahulu.', 'error');
      return;
    }
    const allowed = {
      [ROLE_CUSTOMER]: ['menu', 'checkout', 'orders', 'login'],
      [ROLE_VENDOR]: ['vendor', 'orders', 'menu-manage', 'reports', 'login'],
      [ROLE_ADMIN]: ['admin', 'orders', 'menu-manage', 'reports', 'users', 'settings', 'login']
    };
    if (!allowed[state.role].includes(route)) {
      toast('Peran Anda tidak memiliki akses ke halaman tersebut.', 'error');
      return;
    }
    state.route = route;
    state.search = '';
    window.history.replaceState(null, '', `#${route}`);
    $('#main-content').innerHTML = `<div class="content-grid grid-3" aria-label="Memuat halaman">${Array.from({ length: 3 }, () => `<div class="card"><div class="skeleton skeleton-line" style="width:35%"></div><div class="skeleton skeleton-line" style="width:80%"></div><div class="skeleton skeleton-line" style="width:62%"></div></div>`).join('')}</div>`;
    await renderView();
    $('#main-content').focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function updateCart(id, delta) {
    const menu = state.menu.find(item => item.id === id);
    if (!menu || !menu.available) {
      toast('Menu tidak tersedia. Muat ulang halaman untuk melihat stok terbaru.', 'error');
      return;
    }
    const currentCanteen = state.menu.find(item => item.id === state.cart[0]?.id);
    const menuCanteenId = menu.canteenId || menu.canteen;
    const cartCanteenId = currentCanteen && (currentCanteen.canteenId || currentCanteen.canteen);
    if (delta > 0 && cartCanteenId && menuCanteenId && cartCanteenId !== menuCanteenId) {
      toast('Satu pesanan hanya dapat berisi menu dari satu kantin. Selesaikan atau kosongkan keranjang terlebih dahulu.', 'warning');
      return;
    }
    const item = state.cart.find(row => row.id === id);
    if (item) item.qty += delta;
    else if (delta > 0) state.cart.push({ id: menu.id, name: menu.name, price: Number(menu.price), qty: delta });
    state.cart = state.cart.filter(row => row.qty > 0);
    persistCart();
  }

  async function createOrder(form) {
    if (!state.cart.length) throw new Error('Keranjang masih kosong.');
    const formData = new FormData(form);
    const items = state.cart.map(item => ({ menuId: item.id, qty: item.qty }));
    if (!state.pendingOrderKey) {
      state.pendingOrderKey = window.crypto && typeof window.crypto.randomUUID === 'function'
        ? window.crypto.randomUUID()
        : `order-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      sessionStorage.setItem('kantin-uim-pending-order', state.pendingOrderKey);
    }
    const order = await api('orders.create', {
      items,
      pickupTime: formData.get('pickupTime'),
      canteen: formData.get('canteen'),
      note: formData.get('note'),
      phone: formData.get('phone'),
      waConsent: formData.get('waConsent') === 'on',
      idempotencyKey: state.pendingOrderKey
    });
    state.pendingOrderKey = '';
    sessionStorage.removeItem('kantin-uim-pending-order');
    state.cart = [];
    toast(`Pesanan ${order.code || 'berhasil dibuat'} berhasil dikirim.`, 'success');
    state.route = 'orders';
    await renderView();
  }

  function showConfirm(title, message, onConfirm, danger = false) {
    const root = $('#modal-root');
    root.innerHTML = `<div class="modal-backdrop" role="presentation"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><h2 id="modal-title">${escapeHtml(title)}</h2><p class="muted">${escapeHtml(message)}</p><div class="modal-actions"><button class="btn btn-secondary" data-modal-close type="button">Kembali</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-modal-confirm type="button">Konfirmasi</button></div></section></div>`;
    $('[data-modal-close]', root).focus();
    $('[data-modal-close]', root).addEventListener('click', () => { root.innerHTML = ''; });
    $('[data-modal-confirm]', root).addEventListener('click', async () => {
      root.innerHTML = '';
      try { await onConfirm(); } catch (error) { toast(error.message, 'error'); }
    });
  }

  async function updateOrder(id, status, payment) {
    await api('orders.transition', { id, status, payment });
    readCache.clear();
    toast(`Status pesanan diperbarui menjadi ${status}.`, 'success');
    await renderView();
  }

  async function confirmOrderReceived(id) {
    await api('orders.confirmReceived', { id });
    readCache.clear();
    toast('Pesanan selesai dikonfirmasi dan pembayaran tercatat lunas.', 'success');
    await renderView();
  }

  async function exportCsv() {
    const action = state.role === ROLE_ADMIN ? 'admin.reports' : 'vendor.reports';
    const filters = state.reportFilter;
    const orders = DEMO_MODE
      ? seedDemo().orders
      : await api(action, { from: filters.from, to: filters.to, status: filters.status, canteenId: filters.canteenId }, { read: true }).then(data => data.orders || []);
    const filteredOrders = orders.filter(order => !filters.search || `${order.code} ${order.customer} ${order.canteen}`.toLowerCase().includes(filters.search.toLowerCase()));
    const headers = ['Kode Pesanan', 'Pemesan', 'Email', 'Kantin', 'Waktu', 'Total', 'Pembayaran', 'Status'];
    const rows = filteredOrders.map(order => [order.code, order.customer, order.email, order.canteen, order.createdAt, order.total, order.payment, order.status]);
    const csv = [headers, ...rows].map(row => row.map(value => `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `laporan-kantin-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast('Laporan CSV berhasil diunduh.', 'success');
  }

  function printReport() {
    window.print();
  }

  function openMenuForm(menu = {}) {
    const slot = $('#menu-form-slot');
    if (!slot) return;
    slot.innerHTML = `<section class="card section-spacer"><div class="card-header"><h2>${menu.id ? 'Ubah Menu' : 'Tambah Menu'}</h2><button class="icon-button" type="button" data-action="close-menu-form" aria-label="Tutup form">${icon('close')}</button></div>
      <form id="menu-form" class="form-grid">
        <input type="hidden" name="id" value="${escapeHtml(menu.id || '')}">
        <div class="field"><label for="menu-name">Nama menu</label><input class="input" id="menu-name" name="name" required maxlength="80" value="${escapeHtml(menu.name || '')}"></div>
        <div class="field"><label for="menu-category">Kategori</label><select class="select" id="menu-category" name="category"><option>Makanan Berat</option><option>Minuman</option><option>Camilan</option><option>Paket Hemat</option></select></div>
        <div class="field"><label for="menu-price">Harga (Rp)</label><input class="input" id="menu-price" name="price" type="number" min="1" step="500" required value="${escapeHtml(menu.price || '')}"></div>
        <div class="field"><label for="menu-description">Deskripsi</label><input class="input" id="menu-description" name="description" maxlength="180" value="${escapeHtml(menu.description || '')}"></div>
        ${state.role === ROLE_ADMIN ? `<div class="field span-2"><label for="menu-canteen">Kantin</label><select class="select" id="menu-canteen" name="canteen" required><option>Kantin Utama UIM — Gedung A</option><option>Kantin Ekonomi — Warung Bu Sari</option><option>Kantin Pusat — Koperasi</option></select></div>` : ''}
        <div class="field span-2"><label for="menu-photo">Foto menu (JPG, PNG, WebP; maks. 2 MB)</label><input class="input" id="menu-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp"><span class="caption">${menu.imageUrl ? 'Foto menu saat ini tersimpan di Google Drive.' : 'Foto akan disimpan di folder Drive aplikasi dan dapat dilihat pengunjung katalog.'}</span></div>
        <label class="toggle-row span-2"><span>Tersedia untuk dipesan</span><input class="toggle" name="available" type="checkbox" ${menu.available !== false ? 'checked' : ''}></label>
        <div class="heading-actions span-2"><button class="btn btn-primary" type="submit">Simpan menu</button><button class="btn btn-secondary" type="button" data-action="close-menu-form">Batal</button></div>
      </form></section>`;
    if (menu.category) $('#menu-category', slot).value = menu.category;
      if (menu.canteen) {
        const canteenSelect = $('#menu-canteen', slot);
        if (canteenSelect) canteenSelect.value = menu.canteen;
      }
    slot.scrollIntoView({ behavior: 'smooth', block: 'center' });
    $('#menu-name', slot).focus();
  }

  function openUserForm(user = {}) {
    const root = $('#modal-root');
    root.innerHTML = `<div class="modal-backdrop"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="user-modal-title"><h2 id="user-modal-title">${user.id ? 'Ubah pengguna' : 'Tambah pengguna'}</h2><form id="user-form" novalidate>
      <p id="user-form-error" class="form-error" role="alert" hidden></p>
      <input type="hidden" name="id" value="${escapeHtml(user.id || '')}">
      <div class="field"><label for="user-name">Nama</label><input class="input" id="user-name" name="name" required value="${escapeHtml(user.name || '')}"></div>
      <div class="field section-spacer"><label for="user-email">Email kampus</label><input class="input" id="user-email" name="email" type="email" required value="${escapeHtml(user.email || '')}"></div>
      <div class="field section-spacer"><label for="user-password">Password sementara${user.id ? ' baru (opsional)' : ''}</label><input class="input" id="user-password" name="password" type="password" autocomplete="new-password" minlength="12" maxlength="128" ${user.id ? '' : 'required'}><span class="caption">${user.id ? 'Isi hanya jika ingin mereset password. Pengguna harus menggantinya saat masuk.' : 'Minimal 12 karakter. Pengguna harus menggantinya saat masuk.'}</span></div>
      <div class="field section-spacer"><label for="user-role">Peran</label><select class="select" id="user-role" name="role"><option>Pemesan</option><option>Pedagang</option><option>Admin</option></select></div>
      <div class="field section-spacer"><label for="user-canteen">Kantin (untuk pedagang)</label><select class="select" id="user-canteen" name="canteen"><option value="">Pilih kantin</option><option>Kantin Utama UIM — Gedung A</option><option>Kantin Ekonomi — Warung Bu Sari</option><option>Kantin Pusat — Koperasi</option></select></div>
      <label class="toggle-row section-spacer"><span>Akun aktif</span><input class="toggle" type="checkbox" name="active" ${user.status === 'Nonaktif' ? '' : 'checked'}></label>
      <div class="modal-actions"><button class="btn btn-secondary" type="button" data-modal-close>Tutup</button><button class="btn btn-primary" type="submit" data-action="save-user">Simpan</button></div>
    </form></section></div>`;
    $('#user-role', root).value = user.role || ROLE_CUSTOMER;
    if (user.canteen) $('#user-canteen', root).value = user.canteen;
    $('[data-modal-close]', root).addEventListener('click', () => { root.innerHTML = ''; });
  }

  async function saveMenu(form) {
    const values = new FormData(form);
    const menu = {
      id: values.get('id') || undefined,
      name: values.get('name').trim(),
      category: values.get('category'),
      price: Number(values.get('price')),
      description: values.get('description').trim(),
      available: values.get('available') === 'on',
      canteen: state.role === ROLE_VENDOR ? '' : String(values.get('canteen') || '')
    };
    const photo = $('#menu-photo', form)?.files[0];
    if (photo) {
      if (DEMO_MODE) throw new Error('Upload foto Drive tersedia setelah backend GAS dikonfigurasi.');
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(photo.type) || photo.size > 2 * 1024 * 1024) {
        throw new Error('Pilih foto JPG, PNG, atau WebP dengan ukuran maksimal 2 MB.');
      }
      const base64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
        reader.onerror = () => reject(new Error('Foto gagal dibaca dari perangkat.'));
        reader.readAsDataURL(photo);
      });
      menu.image = { name: photo.name, mimeType: photo.type, base64 };
    }
    if (!menu.name || !Number.isFinite(menu.price) || menu.price < 1) throw new Error('Nama dan harga menu wajib diisi dengan benar.');
    await api('menu.save', menu);
    readCache.clear();
    toast('Menu berhasil disimpan.', 'success');
    await renderView();
  }

  async function saveUser(form) {
    const values = new FormData(form);
    const name = String(values.get('name') || '').trim();
    const email = String(values.get('email') || '').trim().toLowerCase();
    const password = String(values.get('password') || '');
    const role = String(values.get('role') || '');
    const canteen = String(values.get('canteen') || '').trim();
    const user = {
      id: values.get('id') || undefined,
      name,
      email,
      password,
      role,
      canteen,
      active: values.get('active') === 'on'
    };
    if (!name || name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('Nama (maksimal 100 karakter) dan email valid wajib diisi.');
    }
    if ((!user.id && !password) || (password && (password.length < 12 || password.length > 128))) {
      throw new Error('Password sementara wajib diisi untuk akun baru dan harus berisi 12–128 karakter.');
    }
    if (role === ROLE_VENDOR && !canteen) throw new Error('Pilih kantin untuk akun pedagang.');
    await api('admin.users.save', user);
    readCache.clear();
    $('#modal-root').innerHTML = '';
    toast('Data pengguna tersimpan.', 'success');
    await renderView();
  }

  function showUserFormError(form, error) {
    const formError = form && $('#user-form-error', form);
    if (!formError) return;
    formError.textContent = error && error.message || 'Akun gagal disimpan. Periksa data dan coba lagi.';
    formError.hidden = false;
  }

  async function submitUserForm(form) {
    const formError = $('#user-form-error', form);
    formError.textContent = '';
    formError.hidden = true;
    const submit = $('button[data-action="save-user"]', form);
    submit.disabled = true;
    submit.textContent = 'Menyimpan…';
    try {
      await saveUser(form);
    } finally {
      if (submit.isConnected) {
        submit.disabled = false;
        submit.textContent = 'Simpan';
      }
    }
  }

  async function saveSettings() {
    const data = {
      wa: $('[data-setting="wa"]')?.checked || false,
      email: $('[data-setting="email"]')?.checked || false,
      message: $('#default-message')?.value || '',
      matrix: {
        ORDER_CREATED: $('[data-matrix="ORDER_CREATED"]')?.checked !== false,
        ORDER_STATUS: $('[data-matrix="ORDER_STATUS"]')?.checked !== false,
        PROMO_BLAST: $('[data-matrix="PROMO_BLAST"]')?.checked !== false
      }
    };
    const token = $('#fonnte-token')?.value.trim();
    if (token) data.fonnteToken = token;
    await api('admin.settings.save', data);
    if ($('#fonnte-token')) $('#fonnte-token').value = '';
    toast('Pengaturan notifikasi berhasil disimpan.', 'success');
    await renderView();
  }

  async function login(form) {
    const values = new FormData(form);
    const result = await api('auth.login', {
      email: String(values.get('email') || '').trim().toLowerCase(),
      password: String(values.get('password') || '')
    });
    sessionStorage.setItem(SESSION_KEY, result.token);
    state.user = result.user;
    state.role = result.user.role;
    state.route = result.user.mustChangePassword
      ? 'password-change'
      : state.role === ROLE_ADMIN ? 'admin' : state.role === ROLE_VENDOR ? 'vendor' : 'menu';
    window.history.replaceState(null, '', `#${state.route}`);
    toast(result.user.mustChangePassword ? 'Silakan ganti password sementara.' : 'Berhasil masuk.', 'success');
    await renderView();
  }

  async function changePassword(form) {
    const values = new FormData(form);
    const result = await api('auth.password.change', {
      password: String(values.get('password') || ''),
      confirmPassword: String(values.get('confirmPassword') || '')
    });
    sessionStorage.setItem(SESSION_KEY, result.token);
    state.user = result.user;
    state.role = result.user.role;
    state.route = state.role === ROLE_ADMIN ? 'admin' : state.role === ROLE_VENDOR ? 'vendor' : 'menu';
    window.history.replaceState(null, '', `#${state.route}`);
    toast('Password berhasil diganti.', 'success');
    await renderView();
  }

  async function bootstrap() {
    if (DEMO_MODE) {
      const hashRoute = window.location.hash.slice(1);
      if (['menu', 'checkout', 'orders', 'login'].includes(hashRoute)) state.route = hashRoute;
      await renderView();
    } else {
      try {
        const token = sessionStorage.getItem(SESSION_KEY);
        if (token) {
          try {
            const result = await api('auth.me', {});
            state.user = result.user;
            state.role = result.user.role;
            state.route = result.user.mustChangePassword
              ? 'password-change'
              : state.role === ROLE_ADMIN ? 'admin' : state.role === ROLE_VENDOR ? 'vendor' : 'menu';
            window.history.replaceState(null, '', `#${state.route}`);
          } catch (error) {
            sessionStorage.removeItem(SESSION_KEY);
            console.warn('Sesi berakhir atau tidak valid.', error.message);
          }
        }
        if (!state.user) state.route = 'menu';
        await renderView();
      } catch (error) {
        $('#main-content').innerHTML = `<div class="card" role="alert"><h1>Layanan belum siap</h1><p>${escapeHtml(error.message)}</p><p class="muted">Pastikan URL REST API Google Apps Script telah diisi di <code>js/config.js</code> dan deployment dapat diakses.</p></div>`;
      }
    }
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      navigator.serviceWorker.register('./sw.js').catch(error => console.error('Service worker gagal didaftarkan.', error));
    }
    window.addEventListener('beforeinstallprompt', event => {
      event.preventDefault();
      state.installPrompt = event;
      renderHeader();
    });
    window.addEventListener('appinstalled', () => {
      state.installPrompt = null;
      renderHeader();
      toast('Kantin racing UIM berhasil dipasang.', 'success');
    });
  }

  document.addEventListener('input', event => {
    if (event.target.matches('[data-search], [data-global-search]')) {
      state.search = event.target.value;
      const other = $('[data-search]:not(:focus), [data-global-search]:not(:focus)');
      if (other) other.value = state.search;
      window.clearTimeout(event.target._searchTimer);
      const selector = event.target.matches('[data-global-search]')
        ? '[data-global-search]'
        : event.target.closest('#main-content') ? '#main-content [data-search]' : '#site-header [data-search]';
      const position = event.target.selectionStart;
      event.target._searchTimer = window.setTimeout(async () => {
        await renderView();
        const nextInput = $(selector);
        if (nextInput) {
          nextInput.focus();
          if (position !== null) nextInput.setSelectionRange(position, position);
        }
      }, 180);
    }
  });

  document.addEventListener('change', async event => {
    const target = event.target;
    try {
      if (target.id === 'role-select') {
        state.role = target.value;
        state.user = demoUser(target.value);
        state.route = target.value === ROLE_ADMIN ? 'admin' : target.value === ROLE_VENDOR ? 'vendor' : 'menu';
        state.search = '';
        window.history.replaceState(null, '', `#${state.route}`);
        const db = seedDemo();
        db.role = state.role;
        saveDemo(db);
        await renderView();
      } else if (target.matches('[data-category]')) {
        state.category = target.value || state.category;
      } else if (target.matches('[data-status-filter]')) {
        state.statusFilter = target.value;
        await renderView();
      } else if (target.matches('[data-user-role]')) {
        state.userRoleFilter = target.value;
        await renderView();
      } else if (target.matches('[data-sort-menu]')) {
        const rank = { 'price-low': (a, b) => a.price - b.price, 'price-high': (a, b) => b.price - a.price };
        if (rank[target.value]) state.menu.sort(rank[target.value]);
        else state.menu.sort((a, b) => a.id.localeCompare(b.id));
        await renderView();
      } else if (target.matches('[data-setting]')) {
        await saveSettings();
      } else if (target.matches('[data-matrix]')) {
        await saveSettings();
      } else if (target.matches('[data-wa-preference]')) {
        await api('crm.optout', { optOut: !target.checked });
        readCache.clear();
        toast(target.checked ? 'Pembaruan WhatsApp diaktifkan.' : 'Pembaruan WhatsApp dinonaktifkan.', 'success');
      }
    } catch (error) { toast(error.message, 'error'); }
  });

  document.addEventListener('click', async event => {
    const routeTarget = event.target.closest('[data-route]');
    const categoryTarget = event.target.closest('[data-category]');
    const actionTarget = event.target.closest('[data-action]');
    try {
      if (routeTarget) {
        event.preventDefault();
        await navigate(routeTarget.dataset.route);
        return;
      }
      if (categoryTarget) {
        state.category = categoryTarget.dataset.category;
        await renderView();
        return;
      }
      if (!actionTarget) return;
      const { action, id, status } = actionTarget.dataset;
      if (action === 'add-cart') updateCart(id, 1);
      else if (action === 'cart-minus') updateCart(id, -1);
      else if (action === 'remove-cart') { state.cart = state.cart.filter(item => item.id !== id); await renderView(); }
      else if (action === 'refresh') { readCache.clear(); await renderView(); }
      else if (action === 'demo-login') {
        const role = actionTarget.dataset.demoRole;
        if (![ROLE_CUSTOMER, ROLE_VENDOR, ROLE_ADMIN].includes(role)) throw new Error('Peran demo tidak valid.');
        state.role = role;
        state.user = demoUser(role);
        state.route = role === ROLE_ADMIN ? 'admin' : role === ROLE_VENDOR ? 'vendor' : 'menu';
        state.search = '';
        window.history.replaceState(null, '', `#${state.route}`);
        const db = seedDemo();
        db.role = role;
        saveDemo(db);
        toast(`Mode demo sebagai ${role}.`, 'success');
        await renderView();
      }
      else if (action === 'logout') {
        try { await api('auth.logout'); } catch (error) { console.warn('Sesi server tidak dapat dicabut saat keluar.'); }
        sessionStorage.removeItem(SESSION_KEY);
        state.user = null;
        state.role = ROLE_CUSTOMER;
        state.route = 'menu';
        await renderView();
      } else if (action === 'cancel-order') showConfirm('Batalkan pesanan?', 'Pesanan hanya dapat dibatalkan sebelum mulai diproses.', async () => {
        await api('orders.cancel', { id });
        readCache.clear();
        toast('Pesanan dibatalkan.', 'success');
        await renderView();
      }, true);
      else if (action === 'transition') showConfirm(`Ubah status menjadi ${status}?`, 'Perubahan status akan tercatat dan dapat memicu notifikasi.', () => updateOrder(id, status));
      else if (action === 'complete-order') showConfirm('Selesaikan pesanan?', 'Tandai pesanan selesai dan catat pembayaran sebagai lunas.', () => updateOrder(id, 'Selesai', 'Lunas'));
      else if (action === 'confirm-received') showConfirm('Konfirmasi pesanan diterima?', 'Pesanan akan ditandai selesai dan pembayarannya tercatat lunas.', () => confirmOrderReceived(id));
      else if (action === 'queue-next') {
        const order = state.orders.find(row => row.id === id);
        const next = order && order.status === 'Menunggu' ? 'Diterima' : order && order.status === 'Diterima' ? 'Diproses' : 'Siap diambil';
        await updateOrder(id, next);
      } else if (action === 'view-order') {
        const order = state.orders.find(row => row.id === id);
        if (order) showConfirm(`Pesanan ${order.code}`, `${order.items.map(item => `${item.qty}× ${item.name}`).join(', ')} · Total ${money(order.total)} · ${order.status}`, () => Promise.resolve());
      } else if (action === 'export-csv') await exportCsv();
      else if (action === 'print-report') printReport();
      else if (action === 'new-menu') openMenuForm();
      else if (action === 'edit-menu') openMenuForm(state.menu.find(menu => menu.id === id));
      else if (action === 'close-menu-form') { const slot = $('#menu-form-slot'); if (slot) slot.innerHTML = ''; }
      else if (action === 'new-user') openUserForm();
      else if (action === 'edit-user') openUserForm(state.users.find(user => user.id === id));
      else if (action === 'save-user') {
        event.preventDefault();
        await submitUserForm(actionTarget.form);
      }
      else if (action === 'save-settings') await saveSettings();
      else if (action === 'send-blast') {
        const title = $('#blast-title')?.value.trim();
        const message = $('#blast-message')?.value.trim();
        if (!title || !message) throw new Error('Judul dan pesan broadcast wajib diisi.');
        showConfirm('Antrekan broadcast?', 'Pesan akan dikirim bertahap hanya kepada kontak yang tidak memilih opt-out.', async () => {
          const result = await api('crm.blast', { title, message, channel: 'WA' });
          toast(`${result.queued} pesan masuk antrean.`, 'success');
          await renderView();
        });
      }
      else if (action === 'toggle-optout') {
        const email = actionTarget.dataset.email;
        const optOut = actionTarget.dataset.optout !== 'true';
        await api('crm.optout', { email, optOut });
        readCache.clear();
        toast(optOut ? 'Kontak dikeluarkan dari broadcast promosi.' : 'Kontak dapat menerima broadcast promosi.', 'success');
        await renderView();
      }
      else if (action === 'apply-report-filter') {
        state.reportFilter = {
          from: $('[data-date-from]')?.value || '',
          to: $('[data-date-to]')?.value || '',
          status: $('[data-report-status]')?.value || 'Semua',
          canteenId: $('[data-report-canteen]')?.value || '',
          search: $('[data-report-search]')?.value.trim() || ''
        };
        if (state.reportFilter.from && state.reportFilter.to && state.reportFilter.from > state.reportFilter.to) {
          throw new Error('Tanggal awal laporan tidak boleh melewati tanggal akhir.');
        }
        readCache.clear();
        await renderView();
      }
      else if (action === 'install') {
        if (!state.installPrompt) throw new Error('Browser belum menyediakan opsi instalasi. Buka menu browser dan pilih Tambahkan ke layar utama.');
        await state.installPrompt.prompt();
        state.installPrompt = null;
        await renderView();
      }
    } catch (error) {
      if (actionTarget && actionTarget.dataset.action === 'save-user') showUserFormError(actionTarget.form, error);
      console.error(`Aksi ${actionTarget.dataset.action} gagal.`, error);
      toast(error.message || 'Aksi gagal. Silakan coba lagi.', 'error');
    }
  });

  document.addEventListener('submit', async event => {
    event.preventDefault();
    try {
      if (event.target.id === 'login-form') {
        const submit = $('button[type="submit"]', event.target);
        submit.disabled = true;
        try { await login(event.target); } finally { submit.disabled = false; }
      } else if (event.target.id === 'password-change-form') {
        const submit = $('button[type="submit"]', event.target);
        submit.disabled = true;
        try { await changePassword(event.target); } finally { submit.disabled = false; }
      } else if (event.target.id === 'checkout-form') {
        const submit = $('button[type="submit"]', event.target);
        submit.disabled = true;
        await createOrder(event.target);
      } else if (event.target.id === 'menu-form') await saveMenu(event.target);
      else if (event.target.id === 'user-form') await submitUserForm(event.target);
    } catch (error) {
      if (event.target.id === 'user-form') {
        showUserFormError(event.target, error);
      }
      toast(error.message, 'error');
    }
  });

  let lastActivityAt = Date.now();
  let lastPollAt = 0;
  ['pointerdown', 'keydown'].forEach(eventName => document.addEventListener(eventName, () => { lastActivityAt = Date.now(); }, { passive: true }));
  window.setInterval(() => {
    if (document.visibilityState !== 'visible' || state.route !== 'orders') return;
    const interval = Date.now() - lastActivityAt < 60000 ? 30000 : 60000;
    if (Date.now() - lastPollAt < interval) return;
    lastPollAt = Date.now();
    readCache.clear();
    renderView();
  }, 15000);

  window.addEventListener('online', () => toast('Koneksi internet tersambung kembali.', 'success'));
  window.addEventListener('offline', () => toast('Koneksi internet terputus. Perubahan baru tidak akan tersimpan ke server.', 'warning'));
  window.addEventListener('hashchange', () => {
    const route = window.location.hash.slice(1);
    if (route && route !== state.route) navigate(route);
  });
  bootstrap();
})();
