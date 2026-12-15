/* Travoy Help · prototype konsep Kelompok 9 (bukan aplikasi resmi).
   Semua data (nama petugas, pelat, tiket, panggilan) adalah rekaan.
   Alur disimulasikan dengan timer di browser, tanpa server. */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const KEY = 'travoyHelpDemo.v1';
  const SPEED_KEY = 'travoyHelpDemo.speed';
  const SCALE = 7; // 1 detik demo setara 7 detik dunia nyata (untuk jam & ETA)
  const T = { assign: 4, depart: 10, travelStart: 16, travelEnd: 100, finish: 125 };
  const STEP_AT = [0, T.depart, T.travelStart, T.travelEnd, T.finish];
  const STEP_LABEL = ['Diterima', 'Petugas berangkat', 'Dalam perjalanan', 'Tiba di lokasi', 'Selesai'];
  const SIM_LOC = { lat: -6.2096, lng: 106.6990, label: 'Tol Jakarta-Tangerang, arah Tangerang' };
  const PIC = { name: 'Budi Santoso', unit: 'Derek JT-07 · B 9417 TRH' };

  const params = new URLSearchParams(location.search);
  const VIEWER = params.has('lacak');

  let speed = Number(localStorage.getItem(SPEED_KEY)) || 1;
  let state = VIEWER ? viewerState() : (load() || freshState());
  let pendingLoc = null;
  let map, userMk, towMk, postMk, routeLine, remainLine, follow = true;
  let routeCum = null;
  let routePromise = null;

  /* ---------------- State ---------------- */
  function freshState() {
    return {
      view: 'home', active: false, ticket: null, issue: null, lane: 'Bahu jalan', pax: 2, vulnerable: false,
      loc: null, route: null, startWall: 0, elapsedBase: 0, segStart: 0,
      fired: [], notifs: [], unread: 0, chat: [], done: false, rating: 0, likes: [], feedback: '',
      attachCount: 0, channel: 'app'
    };
  }
  function load() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.view ? s : null; } catch (e) { return null; }
  }
  function save() { if (!VIEWER) try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* abaikan */ } }

  function viewerState() {
    const s = freshState();
    const sp = Number(params.get('sp')) || 1;
    const shareStart = Number(params.get('s')) || Date.now();
    s.view = 'track'; s.active = true;
    s.ticket = params.get('lacak');
    s.loc = { lat: Number(params.get('lat')) || SIM_LOC.lat, lng: Number(params.get('lng')) || SIM_LOC.lng, source: 'shared' };
    s.startWall = Number(params.get('w')) || shareStart;
    s.issue = params.get('i') || 'Mogok / mesin mati';
    s.elapsedBase = 0; s.segStart = shareStart; s.viewerSpeed = sp;
    return s;
  }

  function elapsed() {
    if (!state.active) return 0;
    const sp = VIEWER ? state.viewerSpeed : speed;
    return Math.max(0, state.elapsedBase + (Date.now() - state.segStart) / 1000 * sp);
  }
  function rebase() { state.elapsedBase = elapsed(); state.segStart = Date.now(); }
  function stepIndex(e) { let i = 0; STEP_AT.forEach((t, k) => { if (e >= t) i = k; }); return i; }
  function travelFrac(e) { return Math.min(1, Math.max(0, (e - T.travelStart) / (T.travelEnd - T.travelStart))); }
  function etaMin(e) { return Math.max(1, Math.ceil((T.travelEnd - e) * SCALE / 60)); }
  function simDate(demoSec) { return new Date(state.startWall + demoSec * SCALE * 1000); }
  function hhmm(d) { return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function greetAt(d) { const h = d.getHours(); return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam'; }
  function greet() { return greetAt(state.active ? simDate(elapsed()) : new Date()); }
  function nowLabel() { return state.active ? hhmm(simDate(elapsed())) : hhmm(new Date()); }

  /* ---------------- Views ---------------- */
  function show(view) {
    state.view = view;
    $$('.view').forEach(v => { v.hidden = v.dataset.view !== view; });
    closeModal();
    if (view === 'home') renderHome();
    if (view === 'report') enterReport();
    if (view === 'track') enterTrack();
    if (view === 'survey') renderSurvey();
    save();
  }

  function renderHome() {
    const sos = $('.sos');
    if (state.active && !state.done) {
      sos.querySelector('b').textContent = 'Pantau bantuan aktif';
      sos.querySelector('small').textContent = 'Tiket ' + state.ticket + ' · ' + STEP_LABEL[stepIndex(elapsed())];
    } else {
      sos.querySelector('b').textContent = 'Bantuan Darurat';
      sos.querySelector('small').textContent = 'Mogok, ban bocor, kecelakaan, atau kehabisan BBM';
    }
    $('.hello').innerHTML = greetAt(new Date()) + ', <b>Pak Joko</b>';
  }

  /* ---------------- Report ---------------- */
  function enterReport() {
    $$('#issueChips .chip').forEach(c => c.classList.toggle('on', c.dataset.issue === state.issue));
    $$('#laneChips .chip').forEach(c => c.classList.toggle('on', c.dataset.lane === state.lane));
    $('#paxOut').textContent = state.pax;
    $('#vulnerable').checked = state.vulnerable;
    $('#crashNote').hidden = state.issue !== 'Kecelakaan';
    if (!pendingLoc) requestLocation();
    updateSendBtn();
  }

  function setLocCard(kind, title, sub) {
    const card = $('#locCard');
    card.classList.toggle('ok', kind === 'gps');
    card.classList.toggle('sim', kind === 'sim');
    $('#locTitle').textContent = title;
    $('#locSub').textContent = sub;
  }

  function useSim(reason) {
    pendingLoc = { lat: SIM_LOC.lat, lng: SIM_LOC.lng, source: 'sim' };
    setLocCard('sim', 'Lokasi simulasi: ' + SIM_LOC.label, (reason ? reason + ' ' : '') + 'Titik ini dipakai supaya demo tetap jalan.');
    updateSendBtn();
  }

  function requestLocation() {
    pendingLoc = null;
    updateSendBtn();
    setLocCard('', 'Mencari lokasimu...', 'Meminta izin lokasi dari HP');
    if (!('geolocation' in navigator) || !window.isSecureContext) { useSim('GPS tidak tersedia di browser ini.'); return; }
    let settled = false;
    const guard = setTimeout(() => { if (!settled) { settled = true; useSim('GPS belum merespons.'); } }, 12000);
    navigator.geolocation.getCurrentPosition(pos => {
      if (settled) return; settled = true; clearTimeout(guard);
      const { latitude: lat, longitude: lng, accuracy } = pos.coords;
      pendingLoc = { lat, lng, acc: Math.round(accuracy), source: 'gps' };
      setLocCard('gps', 'Lokasimu terdeteksi dari GPS HP',
        lat.toFixed(5) + ', ' + lng.toFixed(5) + ' · akurasi ±' + Math.round(accuracy) + ' m. Ruas dan KM dicocokkan otomatis oleh sistem.');
      updateSendBtn();
    }, err => {
      if (settled) return; settled = true; clearTimeout(guard);
      const why = err.code === 1 ? 'Izin lokasi ditolak.' : err.code === 3 ? 'Sinyal GPS lemah.' : 'Lokasi tidak bisa dibaca.';
      useSim(why);
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 });
  }

  function updateSendBtn() { $('#sendBtn').disabled = !(state.issue && pendingLoc); }

  function makeTicket() {
    const d = new Date();
    const ymd = String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
    return 'TH-' + ymd + '-' + String(Math.floor(1000 + Math.random() * 9000));
  }

  function createTicket(channel) {
    Object.assign(state, {
      active: true, done: false, ticket: makeTicket(), loc: pendingLoc, route: null,
      startWall: Date.now(), elapsedBase: 0, segStart: Date.now(), fired: [], chat: [], notifs: [], unread: 0,
      rating: 0, likes: [], feedback: '', channel: channel || 'app', attachCount: attachments.length
    });
    pendingLoc = null;
    show('track');
  }

  function sendReport() {
    const btn = $('#sendBtn');
    if (btn.disabled) return;
    btn.disabled = true; btn.classList.add('loading'); btn.textContent = 'Mengirim laporan...';
    setTimeout(() => {
      btn.classList.remove('loading'); btn.textContent = 'Kirim permintaan bantuan';
      createTicket('app');
    }, 1200);
  }

  /* ---------------- Lampiran foto/video (hanya di HP, tidak diunggah) ---------------- */
  const MAX_ATTACH = 3, MAX_VIDEO_SEC = 30;
  let attachments = [];
  function videoDuration(url) {
    return new Promise(resolve => {
      const v = document.createElement('video');
      v.preload = 'metadata'; v.muted = true;
      let done = false;
      const fin = d => { if (!done) { done = true; resolve(d); } };
      v.onloadedmetadata = () => fin(v.duration);
      v.onerror = () => fin(NaN);
      setTimeout(() => fin(NaN), 4000);
      v.src = url;
    });
  }
  async function addFiles(files) {
    for (const f of Array.from(files || [])) {
      if (attachments.length >= MAX_ATTACH) { plainToast('📎', 'Lampiran sudah penuh', 'Maksimal ' + MAX_ATTACH + ' foto atau video.'); break; }
      const type = (f.type || '').startsWith('video') ? 'video' : (f.type || '').startsWith('image') ? 'image' : null;
      if (!type) { plainToast('⚠️', 'Jenis file tidak didukung', 'Pilih foto atau video.'); continue; }
      const url = URL.createObjectURL(f);
      if (type === 'video') {
        const d = await videoDuration(url);
        if (isFinite(d) && d > MAX_VIDEO_SEC + 0.5) {
          URL.revokeObjectURL(url);
          plainToast('⏱️', 'Video terlalu panjang', 'Durasinya ' + Math.round(d) + ' detik. Maksimal ' + MAX_VIDEO_SEC + ' detik.');
          continue;
        }
      }
      attachments.push({ url, type, name: f.name || type });
    }
    renderThumbs();
  }
  function thumbHtml(a, i, removable) {
    const media = a.type === 'video'
      ? '<video src="' + a.url + '" muted playsinline preload="metadata"></video><span class="tag">▶ Video</span>'
      : '<img src="' + a.url + '" alt="Lampiran ' + (i + 1) + '">';
    return '<div class="thumb">' + media + (removable ? '<button type="button" class="rm" data-rm="' + i + '" aria-label="Hapus lampiran">×</button>' : '') + '</div>';
  }
  function renderThumbs() {
    const box = $('#thumbs');
    if (box) box.innerHTML = attachments.map((a, i) => thumbHtml(a, i, true)).join('');
    $$('.attach-btn').forEach(el => el.classList.toggle('disabled', attachments.length >= MAX_ATTACH));
  }
  function clearAttachments() {
    attachments.forEach(x => URL.revokeObjectURL(x.url));
    attachments = [];
    renderThumbs();
  }
  function renderAttachRow() {
    const row = $('#attachRow');
    if (!row) return;
    const n = state.attachCount || 0;
    row.hidden = VIEWER || !n;
    if (!n) return;
    $('#attachInfo').textContent = '📎 ' + n + ' foto/video terlampir di laporan' + (attachments.length ? '' : ' (pratinjau hilang setelah halaman dimuat ulang)');
    $('#miniThumbs').innerHTML = attachments.map((x, i) => thumbHtml(x, i, false)).join('');
  }

  /* ---------------- Route ---------------- */
  function hav(a, b) {
    const R = 6371000, toR = x => x * Math.PI / 180;
    const dLat = toR(b[0] - a[0]), dLng = toR(b[1] - a[1]);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a[0])) * Math.cos(toR(b[0])) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  function syntheticRoute(user) {
    const s = [user.lat + 0.006, user.lng + 0.034], e = [user.lat, user.lng];
    const mid = [(s[0] + e[0]) / 2 - 0.006, (s[1] + e[1]) / 2 + 0.002];
    const pts = [];
    for (let i = 0; i <= 60; i++) {
      const t = i / 60, u = 1 - t;
      pts.push([u * u * s[0] + 2 * u * t * mid[0] + t * t * e[0], u * u * s[1] + 2 * u * t * mid[1] + t * t * e[1]]);
    }
    return pts;
  }

  async function buildRoute(user) {
    const s = { lat: user.lat + 0.006, lng: user.lng + 0.034 };
    try {
      const ctrl = new AbortController();
      const to = setTimeout(() => ctrl.abort(), 4000);
      const url = 'https://router.project-osrm.org/route/v1/driving/' + s.lng + ',' + s.lat + ';' + user.lng + ',' + user.lat + '?overview=full&geometries=geojson';
      const r = await fetch(url, { signal: ctrl.signal });
      clearTimeout(to);
      const j = await r.json();
      const c = j.routes && j.routes[0] && j.routes[0].geometry.coordinates;
      if (c && c.length > 1 && j.routes[0].distance < 15000) {
        const pts = c.map(p => [p[1], p[0]]);
        const last = pts[pts.length - 1];
        if (user.source !== 'sim' && hav(last, [user.lat, user.lng]) > 15) pts.push([user.lat, user.lng]);
        return pts;
      }
    } catch (e) { /* pakai rute sintetis */ }
    return syntheticRoute(user);
  }

  function prepCum() {
    routeCum = [0];
    for (let i = 1; i < state.route.length; i++) routeCum.push(routeCum[i - 1] + hav(state.route[i - 1], state.route[i]));
  }
  function routeLen() { return routeCum ? routeCum[routeCum.length - 1] : 0; }
  function pointAt(f) {
    const R = state.route, target = f * routeLen();
    let i = 1;
    while (i < routeCum.length - 1 && routeCum[i] < target) i++;
    const seg = routeCum[i] - routeCum[i - 1] || 1;
    const t = Math.min(1, Math.max(0, (target - routeCum[i - 1]) / seg));
    return { p: [R[i - 1][0] + (R[i][0] - R[i - 1][0]) * t, R[i - 1][1] + (R[i][1] - R[i - 1][1]) * t], i };
  }

  /* ---------------- Track ---------------- */
  function divIcon(cls, html, size) {
    return L.divIcon({ className: '', html: '<div class="' + cls + '">' + (html || '') + '</div>', iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
  }

  function initMap() {
    if (map || typeof L === 'undefined') return;
    map = L.map('map', { zoomControl: false, attributionControl: true });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; OpenStreetMap'
    }).addTo(map);
    map.on('dragstart zoomstart', e => { if (e.originalEvent || e.type === 'dragstart') follow = false; });
    map.setView([state.loc.lat, state.loc.lng], 14);
  }

  async function enterTrack() {
    $('#ticketNo').textContent = state.ticket;
    $$('[data-ticket]').forEach(el => { el.textContent = state.ticket; });
    renderAttachRow();
    initMap();
    setTimeout(() => map && map.invalidateSize(), 60);
    if (!state.route) {
      if (!routePromise) routePromise = buildRoute(state.loc);
      const route = await routePromise;
      routePromise = null;
      if (!state.active || state.route) { drawRoute(); return; }
      state.route = route;
      if (state.loc.source === 'sim') {
        const end = state.route[state.route.length - 1];
        state.loc = { lat: end[0], lng: end[1], source: 'sim' };
      }
      save();
    }
    drawRoute();
    follow = true;
    tick(true);
  }

  function drawRoute() {
    if (!map || !state.route) return;
    prepCum();
    const R = state.route;
    if (!routeLine) {
      routeLine = L.polyline(R, { color: '#0b3a78', weight: 5, opacity: .22, dashArray: '2 9', lineCap: 'round' }).addTo(map);
      remainLine = L.polyline(R, { color: '#12519f', weight: 5, opacity: .9 }).addTo(map);
      postMk = L.marker(R[0], { icon: divIcon('mk-post', '🏢', 28), title: 'Pos layanan (rekaan)' }).addTo(map);
      towMk = L.marker(R[0], { icon: divIcon('mk-tow', '🚚', 40), zIndexOffset: 800, title: 'Derek' }).addTo(map);
      userMk = L.marker(R[R.length - 1], { icon: divIcon('mk-user', '', 22), zIndexOffset: 700, title: 'Lokasimu' }).addTo(map);
    } else {
      routeLine.setLatLngs(R); postMk.setLatLng(R[0]); userMk.setLatLng(R[R.length - 1]);
    }
    map.fitBounds(L.latLngBounds(R).pad(0.25));
  }

  function fmtKm(m) { return m >= 1000 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : Math.max(0, Math.round(m / 10) * 10) + ' m'; }

  function renderTrack(e) {
    const si = stepIndex(e);
    $$('#steps li').forEach((li, k) => {
      li.classList.toggle('done', k < si || (k === 4 && si === 4));
      li.classList.toggle('active', k === si && si < 4);
      li.querySelector('time').textContent = k <= si ? hhmm(simDate(STEP_AT[k])) : '';
    });
    const badge = $('#statusBadge');
    badge.textContent = STEP_LABEL[si];
    badge.classList.toggle('arrived', si >= 3);

    if (e >= T.assign) { $('#picName').textContent = PIC.name; $('#picUnit').textContent = PIC.unit; }
    else { $('#picName').textContent = 'Menunjuk petugas...'; $('#picUnit').textContent = 'Mencari unit derek terdekat'; }

    const f = travelFrac(e);
    const total = routeLen();
    if (si < 3) {
      $('#etaLabel').textContent = 'Perkiraan tiba';
      $('#etaVal').textContent = etaMin(e);
      $('#etaUnit').hidden = false;
      $('#distVal').textContent = total ? fmtKm(total * (1 - f)) + ' dari lokasimu' : 'Menghitung jarak...';
    } else if (si === 3) {
      $('#etaLabel').textContent = 'Status';
      $('#etaVal').textContent = 'Tiba'; $('#etaUnit').hidden = true;
      $('#distVal').textContent = 'Petugas sedang menangani kendaraanmu';
    } else {
      $('#etaLabel').textContent = 'Status';
      $('#etaVal').textContent = 'Selesai'; $('#etaUnit').hidden = true;
      $('#distVal').textContent = 'Bantuan tuntas, terima kasih sudah menunggu';
    }

    if (!VIEWER) {
      $('#surveyBtn').hidden = si < 4;
      $('#cancelBtn').hidden = si >= 3;
      $('#skipWaitBtn').hidden = si >= 3;
    }

    if (map && state.route && routeCum) {
      const { p, i } = pointAt(f);
      towMk.setLatLng(p);
      remainLine.setLatLngs([p].concat(state.route.slice(i)));
      if (follow && si >= 2 && si < 3) {
        const b = L.latLngBounds([p, state.route[state.route.length - 1]]).pad(0.35);
        if (!map.getBounds().contains(b)) map.fitBounds(b, { animate: true, maxZoom: 16 });
      }
    }
  }

  /* ---------------- Notifikasi (banner di dalam halaman) ---------------- */
  function events() {
    const who = VIEWER ? 'Joko' : 'kamu';
    return [
      { id: 'recv', at: 0, icon: '📝', title: 'Laporan diterima', body: () => state.channel === 'call' ? 'Operator call center membuat tiket ' + state.ticket + ' untuk ' + who + '. Sedang menunjuk petugas terdekat.' : 'Tiket ' + state.ticket + ' dibuat. Sedang menunjuk petugas terdekat.' },
      { id: 'assign', at: T.assign, icon: '👷', title: 'Petugas ditunjuk', body: () => PIC.name + ' (' + PIC.unit.split(' · ')[0] + ') menangani laporan ' + who + '.' },
      ...(state.attachCount > 0 ? [{ id: 'media', at: T.assign + 2, icon: '📷', title: 'Foto/video sudah dilihat', body: () => PIC.name + ' sudah melihat ' + state.attachCount + ' lampiran kondisi lapangan dan menyiapkan peralatan yang sesuai.' }] : []),
      { id: 'depart', at: T.depart, icon: '🚚', title: 'Petugas berangkat', body: () => 'Derek berangkat dari pos layanan, ' + fmtKm(routeLen()) + ' dari lokasi ' + who + '.' },
      { id: 'msg', at: T.depart + 3, icon: '💬', title: 'Pesan dari ' + PIC.name, body: () => greet() + ', Pak Joko. Saya menuju lokasi, mohon tunggu di balik pagar pembatas ya.', chat: true },
      { id: 'travel', at: T.travelStart, icon: '📍', title: 'Dalam perjalanan', body: () => 'Posisi derek tampil langsung di peta. Perkiraan tiba ' + etaMin(T.travelStart) + ' menit.' },
      { id: 'half', at: T.travelStart + (T.travelEnd - T.travelStart) * 0.5, icon: '⏱️', title: 'Derek sudah setengah jalan', body: () => 'Sekitar ' + etaMin(elapsed()) + ' menit lagi.' },
      { id: 'near', at: T.travelStart + (T.travelEnd - T.travelStart) * 0.85, icon: '🔔', title: 'Petugas sudah dekat', body: () => 'Derek kurang dari ' + fmtKm(routeLen() * 0.15 + 50) + '. Tetap tunggu di tempat aman.' },
      { id: 'arrive', at: T.travelEnd, icon: '✅', title: 'Petugas tiba di lokasi', body: () => PIC.name + ' sudah sampai. Cari derek kuning dengan lampu rotator menyala.' },
      { id: 'finish', at: T.finish, icon: '🏁', title: 'Bantuan selesai', body: () => VIEWER ? 'Bantuan untuk Joko sudah tuntas.' : 'Terima kasih sudah menunggu. Yuk, beri penilaian layanan.' }
    ];
  }

  function notify(n, withToast) {
    const item = { icon: n.icon, title: n.title, body: n.body, time: nowLabel(), id: n.id };
    state.notifs.unshift(item);
    state.unread++;
    renderBadges();
    if (withToast) toast(item);
    if (n.chat) state.chat.push({ who: 'them', text: n.body });
  }

  function toast(item) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.innerHTML = '<div class="toast-icon">' + item.icon + '</div><div class="toast-body"><div class="toast-app"><span>Travoy Help</span><span>sekarang</span></div><b></b><p></p></div>';
    el.querySelector('b').textContent = item.title;
    el.querySelector('p').textContent = item.body;
    el.addEventListener('click', () => {
      dismiss(el);
      if (item.id === 'finish' && !VIEWER) show('survey');
      else if (item.id === 'msg') openModal('chat');
      else if (state.active && state.view !== 'track') show('track');
    });
    const box = $('#toasts');
    box.prepend(el);
    while (box.children.length > 3) box.lastElementChild.remove();
    try { if (navigator.vibrate) navigator.vibrate(60); } catch (e) { /* abaikan */ }
    setTimeout(() => dismiss(el), 5200);
  }
  function dismiss(el) { if (!el.isConnected || el.classList.contains('out')) return; el.classList.add('out'); setTimeout(() => el.remove(), 300); }

  function plainToast(icon, title, body) { toast({ icon, title, body }); }

  function renderBadges() {
    $$('[data-badge]').forEach(b => { b.hidden = !state.unread; b.textContent = state.unread > 9 ? '9+' : state.unread; });
  }

  function renderNotifList() {
    const ul = $('#notifList');
    ul.innerHTML = '';
    if (!state.notifs.length) { ul.innerHTML = '<li class="empty">Belum ada notifikasi.</li>'; return; }
    state.notifs.forEach(n => {
      const li = document.createElement('li');
      li.innerHTML = '<span class="ni"></span><div><b></b><span></span></div><time></time>';
      li.querySelector('.ni').textContent = n.icon;
      li.querySelector('b').textContent = n.title;
      li.querySelector('div span').textContent = n.body;
      li.querySelector('time').textContent = n.time;
      ul.appendChild(li);
    });
  }

  /* ---------------- Loop ---------------- */
  function tick(force) {
    $('#clock').textContent = nowLabel();
    if (!state.active) return;
    const e = elapsed();
    const due = events().filter(ev => e >= ev.at && !state.fired.includes(ev.id));
    if (due.length) {
      due.forEach((ev, k) => {
        state.fired.push(ev.id);
        notify({ id: ev.id, icon: ev.icon, title: ev.title, body: ev.body(), chat: ev.chat }, k === due.length - 1);
      });
      if ($('#modal-chat') && !$('#modal-chat').hidden) renderChat();
      save();
    }
    if (e >= T.finish && !state.done) { state.done = true; save(); }
    if (state.view === 'track' || force) renderTrack(e);
    if (state.view === 'home') renderHome();
  }

  /* ---------------- Modals ---------------- */
  let callTimer = null;
  function openModal(name) {
    closeModal(true);
    const m = $('#modal-' + name);
    if (!m) return;
    $('#overlay').hidden = false;
    m.hidden = false;
    if (name === 'notifs') { renderNotifList(); state.unread = 0; renderBadges(); save(); }
    if (name === 'callcenter') startCall();
    if (name === 'officercall') startOfficerCall();
    if (name === 'chat') renderChat();
    if (name === 'share') $('#shareLink').value = shareUrl();
    if (name === 'demo') syncSpeedButtons();
  }
  function closeModal(silent) {
    $$('.modal').forEach(m => { m.hidden = true; });
    $('#overlay').hidden = true;
    clearCallTimers();
  }

  let callSeq = [];
  function clearCallTimers() {
    clearInterval(callTimer); callTimer = null;
    callSeq.forEach(clearTimeout); callSeq = [];
  }
  function startCall() {
    clearCallTimers();
    const st = $('#callState'), info = $('#callInfo'), doneBtn = $('#callDoneBtn');
    st.textContent = 'Menghubungkan...'; info.innerHTML = '';
    doneBtn.disabled = true;
    const active = state.active && !state.done;
    if (!active && !pendingLoc) requestLocation();
    const later = (ms, fn) => callSeq.push(setTimeout(() => { if (!$('#modal-callcenter').hidden) fn(); }, ms));
    const line = html => { const p = document.createElement('p'); p.innerHTML = html; info.appendChild(p); };
    let sec = 0;
    later(1500, () => {
      const clock = () => 'Tersambung · ' + String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
      st.textContent = clock();
      callTimer = setInterval(() => { sec++; st.textContent = clock(); }, 1000);
      if (active) {
        const e = elapsed();
        const eta = stepIndex(e) >= 3 ? 'petugas sudah di lokasi Bapak' : 'derek sedang menuju lokasi Bapak, sekitar ' + etaMin(e) + ' menit lagi';
        line('<b>Operator melihat tiket ' + state.ticket + ', lokasimu, dan posisi derek.</b>');
        line('<span class="op">Operator:</span> "' + greet() + ', Pak Joko. Laporan Bapak sudah kami terima, ' + eta + '. Bapak tidak perlu mengulang cerita."');
        doneBtn.disabled = false;
        return;
      }
      line('<span class="op">Operator:</span> "' + greet() + ', call center Travoy Help. Apa yang bisa kami bantu, Pak?"');
      later(1800, () => {
        if (!pendingLoc) useSim('');
        const where = pendingLoc.source === 'gps' ? 'titik GPS dari HP Bapak' : SIM_LOC.label;
        line('<span class="op">Operator:</span> "Lokasi Bapak sudah terbaca otomatis: ' + where + '. Bapak menunggu di bahu jalan ya?"');
        later(1800, () => {
          line('<span class="op">Operator:</span> "Laporan sudah kami buat dan petugas terdekat sedang kami tunjuk. Silakan tekan <b>Laporan selesai</b> untuk memantau bantuan di aplikasi."');
          doneBtn.disabled = false;
        });
      });
    });
  }

  function finishCall() {
    const active = state.active && !state.done;
    closeModal();
    if (active) { show('track'); return; }
    if (!pendingLoc) useSim('');
    if (!state.issue) state.issue = 'Dilaporkan via call center';
    createTicket('call');
  }

  function startOfficerCall() {
    $$('[data-pic-name]').forEach(el => { el.textContent = elapsed() >= T.assign ? PIC.name : 'petugas'; });
    const st = $('#officerCallState');
    st.textContent = 'Memanggil...';
    setTimeout(() => {
      if ($('#modal-officercall').hidden) return;
      const e = elapsed();
      st.textContent = stepIndex(e) >= 3 ? '"Saya sudah di lokasi, Pak. Saya di belakang mobil Bapak."' : '"Halo Pak Joko, saya sekitar ' + etaMin(e) + ' menit lagi. Tetap di balik pagar pembatas ya."';
    }, 1800);
  }

  /* ---------------- Chat ---------------- */
  const REPLIES = {
    'Saya sudah di balik pagar pembatas': () => 'Baik, Pak. Itu posisi paling aman. Saya segera sampai.',
    'Ada balita di mobil': () => 'Siap, saya catat. Mohon si kecil tetap di tempat aman ya, Pak.',
    'Mobil saya Avanza putih': () => 'Baik, Pak. Avanza putih, saya cari yang lampu hazardnya menyala.',
    'Masih berapa lama, Pak?': () => stepIndex(elapsed()) >= 3 ? 'Saya sudah di lokasi, Pak.' : 'Sekitar ' + etaMin(elapsed()) + ' menit lagi, Pak. Posisi saya bisa dilihat di peta.'
  };
  function renderChat() {
    $$('[data-pic-name]').forEach(el => { el.textContent = elapsed() >= T.assign ? PIC.name : 'petugas'; });
    const log = $('#chatLog');
    log.innerHTML = '';
    if (!state.chat.length) {
      const b = document.createElement('div');
      b.className = 'bubble them typing';
      b.textContent = elapsed() >= T.assign ? 'Belum ada pesan. Pilih pesan cepat di bawah.' : 'Petugas sedang ditunjuk...';
      log.appendChild(b);
    }
    state.chat.forEach(m => {
      const b = document.createElement('div');
      b.className = 'bubble ' + m.who + (m.typing ? ' typing' : '');
      b.textContent = m.text;
      log.appendChild(b);
    });
    log.scrollTop = log.scrollHeight;
  }
  function sendChat(text) {
    if (elapsed() < T.assign) { plainToast('⏳', 'Petugas belum ditunjuk', 'Tunggu sebentar, pesan bisa dikirim setelah ada petugas.'); return; }
    state.chat.push({ who: 'me', text });
    const typing = { who: 'them', text: PIC.name.split(' ')[0] + ' sedang mengetik...', typing: true };
    state.chat.push(typing);
    renderChat();
    setTimeout(() => {
      const i = state.chat.indexOf(typing);
      if (i >= 0) state.chat.splice(i, 1, { who: 'them', text: (REPLIES[text] || (() => 'Baik, Pak.'))() });
      save();
      if (!$('#modal-chat').hidden) renderChat();
      else notify({ id: 'reply', icon: '💬', title: 'Pesan dari ' + PIC.name, body: state.chat[state.chat.length - 1].text }, true);
    }, 1400);
  }

  /* ---------------- Share ---------------- */
  function shareUrl() {
    const u = new URL(location.href.split('?')[0].split('#')[0]);
    const e = elapsed();
    u.searchParams.set('lacak', state.ticket || '');
    u.searchParams.set('s', String(Math.round(Date.now() - e * 1000 / speed)));
    u.searchParams.set('sp', String(speed));
    u.searchParams.set('w', String(state.startWall));
    if (state.loc) { u.searchParams.set('lat', state.loc.lat.toFixed(5)); u.searchParams.set('lng', state.loc.lng.toFixed(5)); }
    return u.toString();
  }
  function shareText() { return 'Aku sedang menunggu bantuan di jalan tol. Pantau status dan posisi derek di sini (tiket ' + state.ticket + '):'; }
  async function copyLink() {
    const url = $('#shareLink').value || shareUrl();
    try { await navigator.clipboard.writeText(url); }
    catch (e) { const i = $('#shareLink'); i.select(); try { document.execCommand('copy'); } catch (er) { /* abaikan */ } }
    plainToast('🔗', 'Tautan disalin', 'Tempel ke chat keluarga supaya mereka bisa ikut memantau.');
  }
  async function nativeShare() {
    const url = shareUrl();
    if (navigator.share) {
      try { await navigator.share({ title: 'Status bantuan Travoy Help', text: shareText(), url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    $('#shareLink').value = url; copyLink();
  }
  function openFamily() {
    if (!state.active) { plainToast('ℹ️', 'Belum ada tiket', 'Kirim permintaan bantuan dulu untuk membuat tautan keluarga.'); return; }
    window.open(shareUrl(), '_blank', 'noopener');
  }

  /* ---------------- Survey ---------------- */
  const STAR_TXT = ['Ketuk bintang', 'Sangat kurang', 'Kurang', 'Cukup', 'Baik', 'Sangat baik'];
  function renderSurvey() {
    $$('[data-ticket]').forEach(el => { el.textContent = state.ticket; });
    $('#surveySummary').textContent = PIC.name + ' tiba sekitar ' + Math.round(T.travelEnd * SCALE / 60) + ' menit setelah laporan dibuat.';
    paintStars();
    $$('#likeChips .chip').forEach(c => c.classList.toggle('on', state.likes.includes(c.textContent)));
    $('#feedback').value = state.feedback || '';
  }
  function paintStars() {
    $$('#stars button').forEach(b => b.classList.toggle('on', Number(b.dataset.star) <= state.rating));
    $('#starLabel').textContent = STAR_TXT[state.rating];
    $('#submitSurvey').disabled = !state.rating;
  }
  function submitSurvey() {
    state.feedback = $('#feedback').value.trim();
    try {
      const all = JSON.parse(localStorage.getItem('travoyHelpSurveys') || '[]');
      all.push({ ticket: state.ticket, rating: state.rating, likes: state.likes, feedback: state.feedback, at: new Date().toISOString() });
      localStorage.setItem('travoyHelpSurveys', JSON.stringify(all));
    } catch (e) { /* abaikan */ }
    const rows = [
      ['Tiket', state.ticket], ['Masalah', state.issue], ['Petugas', PIC.name],
      ['Waktu tunggu', '± ' + Math.round(T.travelEnd * SCALE / 60) + ' menit'], ['Penilaian', '★'.repeat(state.rating) + '☆'.repeat(5 - state.rating)]
    ];
    const card = $('#doneCard');
    card.innerHTML = '';
    rows.forEach(([k, v]) => { const d = document.createElement('div'); d.innerHTML = '<span></span><b></b>'; d.children[0].textContent = k; d.children[1].textContent = v; card.appendChild(d); });
    show('done');
  }

  /* ---------------- Demo controls ---------------- */
  function syncSpeedButtons() { $$('[data-speed]').forEach(b => b.classList.toggle('on', Number(b.dataset.speed) === speed)); }
  function setSpeed(v) {
    if (VIEWER) return;
    rebase(); speed = v; localStorage.setItem(SPEED_KEY, String(v)); syncSpeedButtons(); save();
    plainToast('⏩', 'Kecepatan demo ' + v + 'x', 'Waktu simulasi berjalan ' + v + ' kali lebih cepat.');
  }
  function skipWait() {
    if (VIEWER || !state.active || state.done) return;
    const e = elapsed();
    if (e < T.travelEnd) { rebase(); state.elapsedBase += T.travelEnd - e; save(); tick(true); }
  }
  function skip() {
    if (VIEWER) return;
    if (!state.active) {
      if (state.view === 'home') { show('report'); return; }
      if (state.view === 'report') {
        if (!state.issue) state.issue = 'Mogok / mesin mati';
        if (!pendingLoc) useSim('');
        enterReport(); sendReport(); return;
      }
      return;
    }
    if (state.done) {
      if (state.view === 'track') show('survey');
      else if (state.view === 'survey') { state.rating = state.rating || 5; submitSurvey(); }
      else { reset(); show('report'); }
      return;
    }
    const e = elapsed();
    const marks = [T.assign, T.depart, T.travelStart, T.travelStart + 42, T.travelStart + 72, T.travelEnd, T.finish];
    const next = marks.find(m => m > e + 0.5);
    if (next != null) { state.elapsedBase += next - e; save(); }
    if (state.view !== 'track') show('track'); else tick(true);
    closeModal();
  }
  function reset() {
    const keepSpeed = speed;
    localStorage.removeItem(KEY);
    if (VIEWER) { location.href = location.pathname; return; }
    state = freshState(); speed = keepSpeed; pendingLoc = null;
    clearAttachments();
    if (routeLine) { [routeLine, remainLine, postMk, towMk, userMk].forEach(l => map.removeLayer(l)); routeLine = remainLine = postMk = towMk = userMk = null; }
    $('#toasts').innerHTML = '';
    renderBadges();
    show('home');
  }

  let cancelArmed = 0;
  function cancelReq() {
    const btn = $('#cancelBtn');
    if (Date.now() - cancelArmed > 3000) {
      cancelArmed = Date.now(); btn.textContent = 'Ketuk lagi untuk membatalkan';
      setTimeout(() => { btn.textContent = 'Batalkan permintaan'; }, 3000);
      return;
    }
    btn.textContent = 'Batalkan permintaan';
    reset();
    plainToast('🛑', 'Permintaan dibatalkan', 'Kalau masih butuh bantuan, tekan Bantuan Darurat lagi.');
  }

  /* ---------------- Events ---------------- */
  document.addEventListener('change', ev => {
    const inp = ev.target.closest && ev.target.closest('[data-attach]');
    if (!inp) return;
    const files = Array.from(inp.files || []);
    inp.value = '';
    addFiles(files);
  });
  document.addEventListener('click', ev => {
    const t = ev.target.closest('button, [data-go], [data-open], [data-action]');
    if (!t) return;
    if (t.id === 'overlay') return;
    const d = t.dataset;
    if (t.classList.contains('sos')) { show(state.active && !state.done ? 'track' : 'report'); return; }
    if (d.go) { show(d.go); return; }
    if (d.open) { openModal(d.open); return; }
    if (d.close !== undefined) { closeModal(); return; }
    if (d.speed) { setSpeed(Number(d.speed)); return; }
    if (d.soon !== undefined) { plainToast('🧪', 'Belum ada di prototype', 'Fitur ini di luar cakupan uji konsep Travoy Help.'); return; }
    if (d.issue) {
      state.issue = d.issue;
      $$('#issueChips .chip').forEach(c => c.classList.toggle('on', c === t));
      $('#crashNote').hidden = d.issue !== 'Kecelakaan';
      updateSendBtn(); save(); return;
    }
    if (d.lane) { state.lane = d.lane; $$('#laneChips .chip').forEach(c => c.classList.toggle('on', c === t)); save(); return; }
    if (d.step) { state.pax = Math.min(9, Math.max(1, state.pax + Number(d.step))); $('#paxOut').textContent = state.pax; save(); return; }
    if (d.star) { state.rating = Number(d.star); paintStars(); save(); return; }
    if (t.closest('#likeChips')) {
      const txt = t.textContent; t.classList.toggle('on');
      state.likes = t.classList.contains('on') ? state.likes.concat(txt) : state.likes.filter(x => x !== txt);
      save(); return;
    }
    if (t.closest('#quickReplies')) { sendChat(t.textContent); return; }
    if (d.rm !== undefined) { const i = Number(d.rm); const x = attachments[i]; if (x) { URL.revokeObjectURL(x.url); attachments.splice(i, 1); renderThumbs(); } return; }
    if (t.id === 'sendBtn') { sendReport(); return; }
    if (t.id === 'submitSurvey') { submitSurvey(); return; }
    switch (d.action) {
      case 'retry-gps': requestLocation(); break;
      case 'use-sim': useSim('Dipilih manual.'); break;
      case 'track-back': show('home'); break;
      case 'recenter': follow = true; if (map && state.route) map.fitBounds(L.latLngBounds(state.route).pad(0.25)); break;
      case 'share': openModal('share'); break;
      case 'copy': copyLink(); break;
      case 'share-native': nativeShare(); break;
      case 'share-wa': window.open('https://wa.me/?text=' + encodeURIComponent(shareText() + ' ' + shareUrl()), '_blank', 'noopener'); break;
      case 'family': openFamily(); break;
      case 'skip': skip(); break;
      case 'skip-wait': skipWait(); break;
      case 'call-retry': startCall(); break;
      case 'call-done': finishCall(); break;
      case 'reset': reset(); break;
      case 'cancel': cancelReq(); break;
      case 'skip-survey': reset(); break;
    }
  });
  $('#overlay').addEventListener('click', () => closeModal());
  $('#vulnerable').addEventListener('change', e => { state.vulnerable = e.target.checked; save(); });

  /* ---------------- Start ---------------- */
  if (VIEWER) {
    $('#familyBanner').hidden = false;
    $$('[data-reporter-only]').forEach(el => { el.hidden = true; });
    $$('[data-demo-panel]').forEach(el => { el.hidden = true; });
    $('.strip-btn').hidden = true;
    $('[data-action="track-back"]').hidden = true;
    document.title = 'Status bantuan ' + state.ticket + ' · Travoy Help';
  }
  syncSpeedButtons();
  renderBadges();
  if (!state.active && (state.view === 'track')) state.view = 'home';
  if (state.view === 'done') state.view = 'home';
  show(state.view);
  setInterval(() => tick(false), 250);
})();
