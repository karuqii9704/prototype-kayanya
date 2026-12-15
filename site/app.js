/* Travoy Help · prototype konsep Kelompok 9 (bukan aplikasi resmi).
   Semua data (nama petugas, pelat, tiket, panggilan) adalah rekaan.
   Alur disimulasikan dengan timer di browser, tanpa server. */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const KEY = 'travoyHelpDemo.v2';
  const SPEED_KEY = 'travoyHelpDemo.speed2';
  const SCALE = 1; // waktu simulasi = waktu nyata; tombol kecepatan demo hanya memadatkan waktu
  // Kecepatan rata-rata (m/detik) di tol malam hari, dipakai untuk ETA dari jarak rute di peta
  const VKMH = { derek: 50, ambulans: 70, mcs: 55, derekMuat: 40, keRs: 60 };
  const ms = kmh => kmh / 3.6;
  // Timeline dalam detik sejak laporan dibuat. Perjalanan dihitung dari panjang rute sebenarnya.
  const T = {
    get assign() { return isAmb() ? 20 : isMcs() ? 30 : 35; },          // menunjuk petugas
    get depart() { return isAmb() ? 75 : isMcs() ? 90 : 150; },         // persiapan unit sebelum berangkat
    get travelStart() { return this.depart + 15; },
    get travelEnd() { return this.travelStart + travelSec(); },
    get load() { return isAmb() ? 420 : isMcs() ? 60 : 300; }           // penanganan di lokasi (MCS: memeriksa kendaraan)
  };
  function routeMeters(R) { let m = 0; for (let i = 1; i < (R || []).length; i++) m += hav(R[i - 1], R[i]); return m; }
  function approachMeters() {
    if (state.routeM) return state.routeM;
    const l = state.loc || SIM_LOC;
    return hav([l.lat + 0.006, l.lng + 0.034], [l.lat, l.lng]) * 1.35; // perkiraan sebelum rute selesai dihitung
  }
  function travelSec() { return Math.round(approachMeters() / ms(isAmb() ? VKMH.ambulans : isMcs() ? VKMH.mcs : VKMH.derek)); }
  // Derek ke tujuan: durasi dalam detik demo, arah titik tujuan relatif dari lokasi pengguna (ilustrasi)
  const TOW = {
    gerbang: { dur: 24, off: [-0.003, -0.026], icon: '🚧' },
    bengkel: { dur: 48, off: [0.012, -0.06], icon: '🔧' },
    rumah: { dur: 72, off: [-0.01, -0.125], icon: '🏠' },
    rs: { dur: 36, off: [0.016, -0.045], icon: '🏥' }
  };
  function isAmb() { return state.svc === 'ambulans'; }
  function isMcs() { return state.svc === 'mcs'; }
  // Support dipilah sesuai keluhan: perbaikan di tempat ditangani MCS Jasa Marga, sisanya derek
  const MCS_ISSUES = {
    'Kehabisan BBM': { act: 'Isi BBM darurat secukupnya sampai SPBU terdekat', sec: 300 },
    'Ban bocor': { act: 'Ganti ban dengan ban serep', sec: 900 },
    'Aki soak': { act: 'Jumper aki supaya mesin menyala lagi', sec: 600 },
    'Perbaikan ringan': { act: 'Perbaikan ringan di lokasi', sec: 900 },
    'Tidak tahu / lainnya': { act: 'Cek kendaraan, perbaikan ringan bila bisa', sec: 900 }
  };
  function supportUnit(issue) { return MCS_ISSUES[issue] ? 'mcs' : 'derek'; }
  function mcsInfo() { return MCS_ISSUES[state.issue] || MCS_ISSUES['Tidak tahu / lainnya']; }
  function stepsList() { return isAmb() ? STEPS_AMB : isMcs() ? STEPS_MCS : STEPS_DEREK; }
  function towKey() { return isAmb() ? 'rs' : TOW[state.dest] && state.dest !== 'rs' ? state.dest : 'gerbang'; }
  function vw() { return isAmb() ? 'ambulans' : isMcs() ? 'unit MCS' : 'derek'; }
  function vIc() { return isAmb() ? '🚑' : isMcs() ? '🛠️' : '🚚'; }
  function vCls() { return isAmb() ? 'mk-tow amb' : isMcs() ? 'mk-tow mcs' : 'mk-tow'; }
  function towStart() { return T.travelEnd + T.load; }
  function towMeters() {
    if (state.towRoute && state.towFor === towKey()) return state.towM || (state.towM = routeMeters(state.towRoute));
    const l = state.loc || SIM_LOC, o = TOW[towKey()].off;
    return hav([l.lat, l.lng], [l.lat + o[0], l.lng + o[1]]) * 1.3;
  }
  function towEnd() { if (isMcs()) return towStart() + mcsInfo().sec; return towStart() + Math.round(towMeters() / ms(isAmb() ? VKMH.keRs : VKMH.derekMuat)); }
  function finishAt() { return towEnd() + 60; }
  function stepAt() { return [0, T.depart, T.travelStart, T.travelEnd, towStart(), towEnd()]; }
  const STEPS_DEREK = [
    ['Diterima', 'Tiket dibuat, petugas ditunjuk'], ['Petugas berangkat', 'Derek meninggalkan pos'],
    ['Dalam perjalanan', 'Posisi derek tampil di peta'], ['Tiba di lokasi', 'Petugas menangani kendaraanmu'],
    ['Diderek ke tujuan', 'Rute derek tampil di peta'], ['Selesai', 'Sampai di tujuan, bantuan tuntas']];
  const STEPS_AMB = [
    ['Diterima', 'Tiket dibuat, tim medis ditunjuk'], ['Ambulans berangkat', 'Ambulans meninggalkan pos'],
    ['Dalam perjalanan', 'Posisi ambulans tampil di peta'], ['Tiba di lokasi', 'Petugas medis menangani korban'],
    ['Menuju RS', 'Korban dibawa ke rumah sakit'], ['Selesai', 'Korban diserahkan ke rumah sakit']];
  const STEPS_MCS = [
    ['Diterima', 'Tiket dibuat, petugas MCS ditunjuk'], ['MCS berangkat', 'Unit MCS meninggalkan pos'],
    ['Dalam perjalanan', 'Posisi unit MCS tampil di peta'], ['Tiba di lokasi', 'Petugas memeriksa kendaraanmu'],
    ['Ditangani di lokasi', 'Perbaikan langsung di tempat, tanpa derek'], ['Selesai', 'Kendaraan bisa jalan lagi']];
  const STEP_LABEL = new Proxy([], { get: (a, k) => stepsList()[k] ? stepsList()[k][0] : a[k] });
  const SIM_LOC = { lat: -6.2096, lng: 106.6990, label: 'Tol Jakarta-Tangerang, arah Tangerang' };
  const PIC_DEREK = { name: 'Budi Santoso', unit: 'Derek JT-07 · B 9417 TRH' };
  const PIC_AMB = { name: 'Ns. Rina Hapsari', unit: 'Ambulans JM-03 · B 1192 TRA' };
  const PIC_MCS = { name: 'Andi Pratama', unit: 'MCS JT-05 · B 9276 TRM' };
  const PIC = new Proxy({}, { get: (o, k) => (isAmb() ? PIC_AMB : isMcs() ? PIC_MCS : PIC_DEREK)[k] });

  const params = new URLSearchParams(location.search);
  const VIEWER = params.has('lacak');

  let speed = Number(localStorage.getItem(SPEED_KEY)) || 10;
  let state = VIEWER ? viewerState() : (load() || freshState());
  let pendingLoc = null;
  let map, userMk, towMk, postMk, routeLine, remainLine, follow = true;
  let routeCum = null;
  let towLine = null, towRemain = null, destMk = null, towCum = null, towPhaseShown = false, towPromise = null;
  let routePromise = null;

  /* ---------------- State ---------------- */
  function freshState() {
    return {
      view: 'home', active: false, ticket: null, issue: null, lane: 'Bahu jalan', pax: 2, vulnerable: false,
      loc: null, route: null, startWall: 0, elapsedBase: 0, segStart: 0,
      fired: [], notifs: [], unread: 0, chat: [], done: false, rating: 0, likes: [], feedback: '',
      attachCount: 0, channel: 'app', dest: null, fareOk: false, clockOffset: null,
      svc: 'derek', tri: { korban: null, sadar: null, darah: null }, needTow: false
    };
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (!s || !s.view) return null;
      if (!s.svc) s.svc = 'derek';
      if (!s.tri) s.tri = { korban: null, sadar: null, darah: null };
      return s;
    } catch (e) { return null; }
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
    s.issue = params.get('i') || 'Mobil harus diderek';
    s.elapsedBase = 0; s.segStart = shareStart; s.viewerSpeed = sp;
    s.clockOffset = Number(params.get('co')) || 0; s.dest = params.get('d') || null; s.fareOk = true;
    s.svc = ['ambulans', 'mcs'].includes(params.get('sv')) ? params.get('sv') : 'derek'; s.needTow = params.get('nt') === '1';
    return s;
  }

  function elapsed() {
    if (!state.active) return 0;
    const sp = VIEWER ? state.viewerSpeed : speed;
    const raw = Math.max(0, state.elapsedBase + (Date.now() - state.segStart) / 1000 * sp);
    // Derek baru jalan setelah tarif final disetujui pengguna
    return (!VIEWER && !state.fareOk && raw > T.travelEnd) ? T.travelEnd : raw;
  }
  function finished() { return state.done || (state.active && stepIndex(elapsed()) >= stepAt().length - 1); }
  function rebase() { state.elapsedBase = elapsed(); state.segStart = Date.now(); }
  function stepIndex(e) { let i = 0; stepAt().forEach((t, k) => { if (e >= t) i = k; }); return i; }
  function travelFrac(e) { return Math.min(1, Math.max(0, (e - T.travelStart) / (T.travelEnd - T.travelStart))); }
  function etaMin(e) { return Math.max(1, Math.ceil((T.travelEnd - e) / 60)); }
  // Jam simulasi: konteks pulang lembur, jadi jam di aplikasi dimulai 22.15 saat halaman dibuka
  const HOME_OFFSET = (() => { const n = new Date(); const t = new Date(n); t.setHours(22, 15, 0, 0); return t.getTime() - n.getTime(); })();
  function clockOffset() { return state.active && state.clockOffset != null ? state.clockOffset : HOME_OFFSET; }
  function simNow() { return new Date(Date.now() + HOME_OFFSET); }
  function simDate(demoSec) { return new Date(state.startWall + clockOffset() + demoSec * SCALE * 1000); }
  function hhmm(d) { return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function greetAt(d) { const h = d.getHours(); return h < 4 ? 'Selamat malam' : h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam'; }
  function greet() { return greetAt(state.active ? simDate(elapsed()) : simNow()); }
  function nowLabel() { return state.active ? hhmm(simDate(elapsed())) : hhmm(simNow()); }

  /* ---------------- Views ---------------- */
  let laporanBack = 'track';
  function show(view) {
    if (view === 'laporan' && state.view !== 'laporan') laporanBack = state.view || 'track';
    state.view = view;
    $$('.view').forEach(v => { v.hidden = v.dataset.view !== view; });
    closeModal();
    if (view === 'home') renderHome();
    if (view === 'report') enterReport();
    if (view === 'choose') { pendingLoc = pendingLoc || null; }
    if (view === 'track') enterTrack();
    if (view === 'survey') renderSurvey();
    if (view === 'laporan') renderLaporan();
    save();
  }

  function renderHome() {
    const sos = $('.sos');
    if (state.active && !state.done) {
      sos.querySelector('b').textContent = 'Pantau bantuan aktif';
      sos.querySelector('small').textContent = (isAmb() ? 'Emergency · ' : 'Support · ') + 'Tiket ' + state.ticket + ' · ' + STEP_LABEL[stepIndex(elapsed())];
    } else {
      sos.querySelector('b').textContent = 'Bantuan Darurat';
      sos.querySelector('small').textContent = 'Mogok, ban bocor, kecelakaan, atau kehabisan BBM';
    }
    $('.hello').innerHTML = greetAt(simNow()) + ', <b>Pak Joko</b>';
  }

  /* ---------------- Report ---------------- */
  // Info pendukung: di form derek tampil sebelum kirim; di Emergency baru tampil di layar pemantauan setelah kirim
  function placeSupport(where) {
    const box = $('#supportInfo');
    const target = where === 'track' ? $('#ambInfoSlot') : $('#supportHome');
    if (box.parentNode !== target) target.appendChild(box);
  }
  function paintSupport() {
    const amb = isAmb();
    $('#ambBlock').hidden = !amb;
    $('#ambIssueChips').hidden = !amb;
    $('#issueChips').hidden = amb;
    $$('[data-issue]').forEach(c => c.classList.toggle('on', c.dataset.issue === state.issue));
    $$('[data-tri]').forEach(c => c.classList.toggle('on', state.tri && state.tri[c.dataset.tri] === c.dataset.val));
    $('#needTow').checked = !!state.needTow;
    $$('#laneChips .chip').forEach(c => c.classList.toggle('on', c.dataset.lane === state.lane));
    $('#paxOut').textContent = state.pax;
    $('#vulnerable').checked = state.vulnerable;
    $('#crashNote').hidden = amb || state.issue !== 'Kecelakaan';
    renderThumbs();
  }
  function renderUnitHint() {
    const el = $('#unitHint');
    if (!el) return;
    const i = state.issue;
    if (isAmb() || !i) { el.hidden = true; return; }
    el.hidden = false;
    el.classList.toggle('mcs', supportUnit(i) === 'mcs');
    el.textContent = i === 'Tidak tahu / lainnya' ? '🛠️ MCS Jasa Marga cek dulu. Kalau tidak bisa diperbaiki di tempat, derek dipanggil di tiket yang sama.'
      : supportUnit(i) === 'mcs' ? '🛠️ Ditangani MCS Jasa Marga: diperbaiki di lokasi, tanpa derek.'
      : '🚚 Ditangani derek: kendaraan dibawa ke gerbang tol, bengkel, atau rumah.';
  }
  let infoTimer = null;
  function infoUpdated() {
    if (!(state.active && !state.done && isAmb())) return;
    state.attachCount = attachments.length;
    save();
    renderAttachRow();
    renderAmbCard(elapsed());
    clearTimeout(infoTimer);
    infoPending = true; renderInfoStatus();
    infoTimer = setTimeout(() => {
      infoPending = false; state.infoSentAt = elapsed(); save(); renderInfoStatus();
      plainToast('✅', 'Info terkirim ke tim medis', PIC.name + ' menerima pembaruan untuk tiket ' + state.ticket + '.');
    }, 1500);
  }
  let infoPending = false;
  // Status kirim + tombol Selesai: info tetap terkirim otomatis, tombol hanya merapikan form jadi ringkasan
  function renderInfoStatus() {
    const el = $('#infoSent');
    if (!el || !isAmb()) return;
    el.classList.toggle('sending', infoPending);
    el.classList.toggle('ok', !infoPending && state.infoSentAt != null);
    el.textContent = infoPending ? '⏳ Mengirim ke tim medis...'
      : state.infoDone ? '✓ Semua info terkirim ke tim medis pukul ' + hhmm(simDate(state.infoSentAt)) + '.'
      : state.infoSentAt != null ? '✓ Terkirim ke tim medis pukul ' + hhmm(simDate(state.infoSentAt)) + '. Perubahan berikutnya ikut terkirim otomatis.'
      : 'Lokasi dan tiket sudah diterima tim medis. Info yang kamu pilih di bawah terkirim otomatis.';
    const done = !!state.infoDone;
    $('#ambInfoSlot').hidden = done;
    $('#infoSummary').hidden = !done;
    $('#infoDoneBtn').hidden = done;
    $('#infoEditBtn').hidden = !done;
    $('#infoIntro').hidden = done;
    $('#infoOpt').hidden = done;
    $('#infoHeadTxt').textContent = done ? 'Info pendukung terkirim' : 'Lengkapi info pendukung';
    if (done) {
      const rows = [['Kejadian', state.issue || '-'], ['Triase', triText()], ['Posisi kendaraan', state.lane || '-'],
        ['Orang di kendaraan', state.pax + ' orang' + (state.vulnerable ? ', ada anak kecil/lansia/ibu hamil' : '')],
        ['Foto/video', attachments.length ? attachments.length + ' lampiran' : 'Tidak ada'],
        ['Derek', state.needTow ? 'Ikut dikirim' : 'Tidak diminta']];
      $('#infoSummary').innerHTML = rows.map(r => '<div><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>').join('');
    }
  }
  function infoDone() {
    if (!(state.active && isAmb())) return;
    clearTimeout(infoTimer); infoPending = false;
    state.attachCount = attachments.length;
    state.infoDone = true; state.infoSentAt = elapsed(); save();
    renderInfoStatus();
    plainToast('📨', 'Info pendukung terkirim', 'Tim medis ' + PIC.name + ' sudah menerima semua info untuk tiket ' + state.ticket + '.');
  }
  function infoEdit() { state.infoDone = false; save(); renderInfoStatus(); }
  function syncAmbInfo() {
    const show = !VIEWER && isAmb() && state.active && !finished();
    $('#ambInfoCard').hidden = !show;
    if (show) { placeSupport('track'); $('#supportInfo').hidden = false; paintSupport(); renderInfoStatus(); }
  }

  function enterReport() {
    const amb = isAmb();
    placeSupport('report');
    $('#view-report').classList.toggle('report-amb', amb);
    $('#ambSendBox').hidden = !amb;
    $('#supportInfo').hidden = amb;
    $('#ccNote').hidden = amb;
    $('#reportTitle').textContent = amb ? 'Emergency' : 'Minta bantuan';
    if (!amb && !state.active) state.svc = 'derek';
    $('#ambBanner').hidden = !amb;
    $('#ambBlock').hidden = !amb;
    $('#ambIssueChips').hidden = !amb;
    $('#issueChips').hidden = amb;
    const valid = $$((amb ? '#ambIssueChips' : '#issueChips') + ' [data-issue]').map(c => c.dataset.issue);
    if (!valid.includes(state.issue)) state.issue = amb ? 'Kecelakaan' : null;
    $$('[data-issue]').forEach(c => c.classList.toggle('on', c.dataset.issue === state.issue));
    $$('[data-tri]').forEach(c => c.classList.toggle('on', state.tri && state.tri[c.dataset.tri] === c.dataset.val));
    $('#needTow').checked = !!state.needTow;
    $('#sendBtn').textContent = amb ? 'Kirim permintaan ambulans' : 'Kirim permintaan bantuan';
    $$('#laneChips .chip').forEach(c => c.classList.toggle('on', c.dataset.lane === state.lane));
    $('#paxOut').textContent = state.pax;
    $('#vulnerable').checked = state.vulnerable;
    $('#crashNote').hidden = amb || state.issue !== 'Kecelakaan';
    renderUnitHint();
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

  function updateSendBtn() {
    $('#sendBtn').disabled = !(state.issue && pendingLoc);
    $('#ambSendBtn').disabled = !pendingLoc;
  }

  function makeTicket() {
    const d = simNow();
    const ymd = String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
    return 'TH-' + ymd + '-' + String(Math.floor(1000 + Math.random() * 9000));
  }

  function createTicket(channel) {
    if (!isAmb()) state.svc = supportUnit(state.issue);
    Object.assign(state, {
      active: true, done: false, ticket: makeTicket(), loc: pendingLoc, route: null,
      startWall: Date.now(), elapsedBase: 0, segStart: Date.now(), fired: [], chat: [], notifs: [], unread: 0,
      rating: 0, likes: [], feedback: '', channel: channel || 'app', attachCount: attachments.length,
      dest: null, fareOk: isAmb() || isMcs(), clockOffset: HOME_OFFSET, towRoute: null, towFor: null, routeM: null, towM: null,
      needTow: isAmb() && !!state.needTow, tow2At: 0, fareAt: null, infoSentAt: null, infoDone: false
    });
    clearTowLayers();
    pendingLoc = null;
    show('track');
  }

  function sendReport() {
    const amb = isAmb();
    const btn = amb ? $('#ambSendBtn') : $('#sendBtn');
    if (btn.disabled) return;
    if (amb && !state.issue) state.issue = 'Kecelakaan';
    btn.disabled = true; btn.classList.add('loading');
    const label = amb ? btn.querySelector('b') : btn;
    const orig = label.textContent;
    label.textContent = amb ? 'Mengirim...' : 'Mengirim laporan...';
    setTimeout(() => {
      btn.classList.remove('loading'); label.textContent = orig;
      createTicket('app');
    }, amb ? 700 : 1200);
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
    infoUpdated();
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

  function destPoint(from) {
    const o = TOW[towKey()].off;
    return { lat: from.lat + o[0], lng: from.lng + o[1] };
  }
  function syntheticTow(a, b) {
    const mid = [(a.lat + b.lat) / 2 + 0.004, (a.lng + b.lng) / 2];
    const pts = [];
    for (let i = 0; i <= 60; i++) {
      const t = i / 60, u = 1 - t;
      pts.push([u * u * a.lat + 2 * u * t * mid[0] + t * t * b.lat, u * u * a.lng + 2 * u * t * mid[1] + t * t * b.lng]);
    }
    return pts;
  }
  async function buildTowRoute(from) {
    const to = destPoint(from);
    try {
      const ctrl = new AbortController();
      const tm = setTimeout(() => ctrl.abort(), 4000);
      const url = 'https://router.project-osrm.org/route/v1/driving/' + from.lng + ',' + from.lat + ';' + to.lng + ',' + to.lat + '?overview=full&geometries=geojson';
      const r = await fetch(url, { signal: ctrl.signal });
      clearTimeout(tm);
      const j = await r.json();
      const c = j.routes && j.routes[0] && j.routes[0].geometry.coordinates;
      if (c && c.length > 1 && j.routes[0].distance < 40000) return c.map(q => [q[1], q[0]]);
    } catch (e) { /* pakai rute sintetis */ }
    return syntheticTow(from, to);
  }
  async function ensureTowRoute() {
    if (!state.active || !state.loc || (state.towRoute && state.towFor === towKey())) return;
    const key = towKey();
    if (!towPromise || towPromise.key !== key) { towPromise = buildTowRoute(state.loc); towPromise.key = key; }
    const pr = towPromise;
    const r = await pr;
    if (towPromise === pr) towPromise = null;
    if (!state.active || key !== towKey()) return;
    state.towRoute = r; state.towFor = key; state.towM = Math.round(routeMeters(r)); towCum = null;
    save(); tick(true);
  }
  function towPrep() {
    if (towCum || !state.towRoute) return;
    towCum = [0];
    for (let i = 1; i < state.towRoute.length; i++) towCum.push(towCum[i - 1] + hav(state.towRoute[i - 1], state.towRoute[i]));
  }
  function towLen() { return towCum ? towCum[towCum.length - 1] : 0; }
  function towFrac(e) { return Math.min(1, Math.max(0, (e - towStart()) / (towEnd() - towStart()))); }
  function towEta(e) { return Math.max(1, Math.ceil((towEnd() - e) / 60)); }
  function towPointAt(f) {
    const R = state.towRoute, target = f * towLen();
    let i = 1;
    while (i < towCum.length - 1 && towCum[i] < target) i++;
    const seg = towCum[i] - towCum[i - 1] || 1;
    const t = Math.min(1, Math.max(0, (target - towCum[i - 1]) / seg));
    return { p: [R[i - 1][0] + (R[i][0] - R[i - 1][0]) * t, R[i - 1][1] + (R[i][1] - R[i - 1][1]) * t], i };
  }
  function clearTowLayers() {
    [towLine, towRemain, destMk].forEach(l => { if (l && map) map.removeLayer(l); });
    towLine = towRemain = destMk = null; towCum = null; towPhaseShown = false;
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

  /* ---------------- Bottom sheet yang bisa ditarik (seperti aplikasi ojol) ---------------- */
  const sheetEl = document.getElementById('trackSheet');
  let sheetPos = 'half', sheetY = 0;
  function sheetGeom() {
    const H = sheetEl.offsetHeight;
    const viewH = sheetEl.parentElement.clientHeight;
    const row = sheetEl.querySelector('.eta-row');
    const sw = document.getElementById('skipWaitBtn');
    let peek = row ? row.offsetTop + row.offsetHeight + 18 : 170;
    if (sw && !sw.hidden) peek = sw.offsetTop + sw.offsetHeight + 16;
    peek = Math.min(Math.max(peek, 140), H);
    const half = Math.min(H, Math.max(peek + 90, viewH * 0.56));
    return { H, viewH, y: { full: 0, half: H - half, peek: H - peek } };
  }
  function visibleSheet() { return Math.max(0, sheetEl.offsetHeight - sheetY); }
  function placeMapControls() {
    const vis = visibleSheet();
    const rc = document.querySelector('.recenter');
    const fb = document.getElementById('familyBanner');
    if (fb) fb.style.bottom = (vis + 10) + 'px';
    if (rc) rc.style.bottom = (vis + 10 + (fb && !fb.hidden ? 42 : 0)) + 'px';
  }
  function setSheetY(y, animate) {
    sheetY = y;
    sheetEl.classList.toggle('dragging', !animate);
    sheetEl.style.transform = 'translateY(' + Math.round(y) + 'px)';
    placeMapControls();
  }
  function snapSheet(pos, animate = true) {
    if (!sheetEl.offsetHeight) return;
    const g = sheetGeom();
    sheetPos = pos;
    sheetEl.classList.toggle('full', pos === 'full');
    if (pos !== 'full') sheetEl.scrollTop = 0;
    setSheetY(g.y[pos], animate);
  }
  function mapPad() { return { paddingTopLeft: [24, 72], paddingBottomRight: [24, visibleSheet() + 24] }; }
  function fitMap(latlngs, opts) {
    if (!map) return;
    const o = Object.assign(mapPad(), opts || {});
    const mh = map.getSize().y;
    if (sheetPos === 'full' || !sheetY) o.paddingBottomRight = [24, Math.round(mh * 0.45)];
    o.paddingBottomRight[1] = Math.min(o.paddingBottomRight[1], Math.max(24, mh - 200));
    map.fitBounds(L.latLngBounds(latlngs), o);
  }

  (function initSheetDrag() {
    let g = null, startY = 0, startSheetY = 0, mode = null, lastY = 0, lastT = 0, vel = 0, moved = false;
    const interactive = el => el.closest('button, a, input, textarea, select, label');
    function begin(y, target) {
      if (!sheetEl.offsetHeight) return false;
      g = sheetGeom(); startY = lastY = y; startSheetY = sheetY; lastT = performance.now(); vel = 0; mode = null; moved = false;
      sheetEl._fromGrab = !!target.closest('.grab');
      return true;
    }
    function move(y, ev) {
      const dy = y - startY;
      if (mode === null) {
        if (Math.abs(dy) < 6) return;
        moved = true;
        if (sheetPos !== 'full' || sheetEl._fromGrab) mode = 'drag';
        else if (sheetEl.scrollTop <= 0 && dy > 0) mode = 'drag';
        else mode = 'scroll';
        if (mode === 'drag') { sheetEl.classList.remove('full'); sheetEl.classList.add('dragging'); }
      }
      if (mode !== 'drag') return;
      if (ev && ev.cancelable) ev.preventDefault();
      let ny = startSheetY + dy;
      if (ny < 0) ny = ny / 3; // sedikit elastis di atas
      if (ny > g.y.peek) ny = g.y.peek + (ny - g.y.peek) / 3;
      const now = performance.now();
      vel = (y - lastY) / Math.max(1, now - lastT); lastY = y; lastT = now;
      setSheetY(ny, false);
    }
    function end() {
      if (mode === 'drag') {
        const order = ['full', 'half', 'peek'];
        let target;
        if (Math.abs(vel) > 0.45) {
          const cur = order.reduce((a, b) => Math.abs(g.y[b] - sheetY) < Math.abs(g.y[a] - sheetY) ? b : a);
          const idx = order.indexOf(cur);
          const dir = vel > 0 ? 1 : -1;
          const passed = dir > 0 ? sheetY > g.y[cur] : sheetY < g.y[cur];
          target = order[Math.min(2, Math.max(0, passed ? idx + dir : idx))];
        } else {
          target = order.reduce((a, b) => Math.abs(g.y[b] - sheetY) < Math.abs(g.y[a] - sheetY) ? b : a);
        }
        snapSheet(target, true);
        setTimeout(() => map && map.invalidateSize(), 360);
      }
      mode = null; g = null;
    }
    // Sentuhan (HP)
    sheetEl.addEventListener('touchstart', e => { if (e.touches.length === 1) begin(e.touches[0].clientY, e.target); }, { passive: true });
    sheetEl.addEventListener('touchmove', e => { if (g) move(e.touches[0].clientY, e); }, { passive: false });
    sheetEl.addEventListener('touchend', () => { if (g) end(); });
    sheetEl.addEventListener('touchcancel', () => { if (g) end(); });
    // Mouse (laptop): tarik dari mana saja di sheet kecuali tombol
    sheetEl.addEventListener('mousedown', e => {
      if (e.button !== 0 || (interactive(e.target) && !e.target.closest('.grab'))) return;
      if (!begin(e.clientY, e.target)) return;
      if (sheetPos !== 'full' || sheetEl._fromGrab) e.preventDefault();
      const mm = ev => move(ev.clientY, ev);
      const mu = () => { window.removeEventListener('mousemove', mm); window.removeEventListener('mouseup', mu); end(); };
      window.addEventListener('mousemove', mm);
      window.addEventListener('mouseup', mu);
    });
    // Klik setelah menarik tidak dihitung sebagai ketukan
    sheetEl.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
    // Roda mouse / trackpad
    let wheelLock = 0;
    sheetEl.addEventListener('wheel', e => {
      const now = Date.now();
      if (sheetPos !== 'full') {
        e.preventDefault();
        if (now < wheelLock || Math.abs(e.deltaY) < 4) return;
        wheelLock = now + 450;
        if (e.deltaY > 0) snapSheet(sheetPos === 'peek' ? 'half' : 'full');
        else if (sheetPos === 'half') snapSheet('peek');
      } else if (sheetEl.scrollTop <= 0 && e.deltaY < -4) {
        e.preventDefault();
        if (now < wheelLock) return;
        wheelLock = now + 450;
        snapSheet('half');
      }
    }, { passive: false });
    // Ketuk pegangan: ganti posisi
    sheetEl.querySelector('.grab').addEventListener('click', () => snapSheet(sheetPos === 'full' ? 'half' : sheetPos === 'half' ? 'full' : 'half'));
    window.addEventListener('resize', () => { if (!sheetEl.offsetHeight) return; snapSheet(sheetPos, false); });
  })();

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
    syncAmbInfo();
    renderAttachRow();
    initMap();
    snapSheet(sheetPos === 'full' ? 'half' : sheetPos, false);
    requestAnimationFrame(() => snapSheet(sheetPos, false));
    setTimeout(() => map && map.invalidateSize(), 60);
    if (!state.route) {
      if (!routePromise) routePromise = buildRoute(state.loc);
      const route = await routePromise;
      routePromise = null;
      if (!state.active || state.route) { drawRoute(); return; }
      state.route = route;
      state.routeM = Math.round(routeMeters(route));
      if (state.loc.source === 'sim') {
        const end = state.route[state.route.length - 1];
        state.loc = { lat: end[0], lng: end[1], source: 'sim' };
      }
      save();
    }
    if (state.route && !state.routeM) state.routeM = Math.round(routeMeters(state.route));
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
      towMk = L.marker(R[0], { icon: divIcon(vCls(), vIc(), 40), zIndexOffset: 800, title: isAmb() ? 'Ambulans' : isMcs() ? 'Unit MCS' : 'Derek' }).addTo(map);
      userMk = L.marker(R[R.length - 1], { icon: divIcon('mk-user', '', 22), zIndexOffset: 700, title: 'Lokasimu' }).addTo(map);
    } else {
      routeLine.setLatLngs(R); postMk.setLatLng(R[0]); userMk.setLatLng(R[R.length - 1]);
    }
    fitMap(R);
  }

  function fmtKm(m) { return m >= 1000 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : Math.max(0, Math.round(m / 10) * 10) + ' m'; }

  let stepsMode = null;
  function renderModeUi() {
    const mode = state.svc;
    if (stepsMode === mode) return;
    stepsMode = mode;
    const list = stepsList();
    $$('#steps li').forEach((li, k) => { li.querySelector('b').textContent = list[k][0]; li.querySelector('small').textContent = list[k][1]; });
    $('#safetyShort').innerHTML = (isAmb() ? SAFETY_AMB_SHORT : SAFETY_DEREK_SHORT).map(x => '<li>' + x + '</li>').join('');
    $('#safetyLong').innerHTML = (isAmb() ? SAFETY_AMB_LONG : SAFETY_DEREK_LONG).map(x => '<li>' + x + '</li>').join('');
    $('#ambCard').hidden = !isAmb();
    $('#mcsCard').hidden = !isMcs();
    syncAmbInfo();
    $('#map').setAttribute('aria-label', 'Peta posisi ' + vw() + ' dan lokasimu');
  }
  function triText() {
    const t = state.tri || {};
    const parts = [];
    if (t.korban) parts.push(t.korban + ' korban');
    if (t.sadar) parts.push('sadar: ' + t.sadar.toLowerCase());
    if (t.darah) parts.push('perdarahan berat: ' + t.darah.toLowerCase());
    return parts.length ? parts.join(' · ') : 'Belum diisi, petugas menilai di lokasi';
  }
  function tow2Start() { return (state.tow2At || 0) + 165; } // derek bersiap ± 2,5 menit sejak diminta, lalu berangkat
  function tow2Arrive() { return tow2Start() + Math.round(approachMeters() / ms(VKMH.derek)); }
  function renderMcsCard(e) {
    if (!isMcs()) return;
    $('#mcsIssue').textContent = state.issue || '-';
    $('#mcsAct').textContent = mcsInfo().act + ' (ilustrasi)';
    $('#mcsDur').textContent = '± ' + Math.round(mcsInfo().sec / 60) + ' menit setelah petugas memeriksa (ilustrasi)';
  }
  function renderAmbCard(e) {
    renderMcsCard(e);
    if (!isAmb()) return;
    const infoOn = !VIEWER && state.active && !finished();
    if ($('#ambInfoCard').hidden === infoOn) $('#ambInfoCard').hidden = !infoOn;
    $('#ambTri').textContent = triText();
    $('#ambRs').textContent = DEST.rs.label;
    const box = $('#tow2Box');
    box.hidden = !state.needTow;
    if (!state.needTow) return;
    let st;
    if (e < T.assign + 2) st = 'Menunjuk unit derek...';
    else if (e < tow2Start()) st = 'Pak Dedi (Derek JT-11) bersiap berangkat';
    else if (e < tow2Arrive()) st = 'Menuju lokasi kendaraan · ' + Math.max(1, Math.ceil((tow2Arrive() - e) / 60)) + ' menit lagi, tiba ' + hhmm(simDate(tow2Arrive()));
    else st = 'Sudah di lokasi. Kendaraanmu dibawa ke gerbang tol terdekat, gratis.';
    $('#tow2Status').textContent = st;
  }

  function renderTrack(e) {
    const si = stepIndex(e);
    renderModeUi();
    renderAmbCard(e);
    $$('#steps li').forEach((li, k) => {
      li.classList.toggle('done', k < si || (k === 5 && si === 5));
      li.classList.toggle('active', k === si && si < 5);
      li.querySelector('time').textContent = k <= si ? hhmm(simDate(stepAt()[k])) : (k === si + 1 && (k !== 4 || state.fareOk) ? '± ' + hhmm(simDate(stepAt()[k])) : '');
    });
    const badge = $('#statusBadge');
    badge.textContent = STEP_LABEL[si];
    badge.classList.toggle('arrived', si >= 3);

    if (e >= T.assign) { $('#picName').textContent = PIC.name; $('#picUnit').textContent = PIC.unit; }
    else { $('#picName').textContent = 'Menunjuk petugas...'; $('#picUnit').textContent = 'Mencari ' + (isMcs() ? '' : 'unit ') + vw() + ' terdekat'; }

    const f = travelFrac(e);
    const total = routeLen();
    if (si < 3) {
      $('#etaLabel').textContent = 'Perkiraan tiba';
      $('#etaVal').textContent = etaMin(e);
      $('#etaUnit').hidden = false;
      $('#distVal').textContent = (total ? fmtKm(total * (1 - f)) + ' dari lokasimu' : 'Menghitung rute...') + ' · tiba pukul ' + hhmm(simDate(T.travelEnd));
    } else if (si === 3) {
      $('#etaLabel').textContent = 'Status';
      $('#etaVal').textContent = 'Tiba'; $('#etaUnit').hidden = true;
      $('#distVal').textContent = isAmb() ? 'Petugas medis sedang menangani korban' : isMcs() ? 'Petugas MCS sedang memeriksa kendaraanmu' : !VIEWER && !state.fareOk ? 'Menunggu persetujuan tarif darimu' : 'Petugas sedang menangani kendaraanmu';
    } else if (si === 4 && isMcs()) {
      $('#etaLabel').textContent = 'Perkiraan selesai';
      $('#etaVal').textContent = towEta(e);
      $('#etaUnit').hidden = false;
      $('#distVal').textContent = 'MCS: ' + mcsInfo().act.charAt(0).toLowerCase() + mcsInfo().act.slice(1) + ' · selesai sekitar pukul ' + hhmm(simDate(towEnd()));
    } else if (si === 4) {
      towPrep();
      $('#etaLabel').textContent = 'Tiba di ' + DEST[towKey()].short;
      $('#etaVal').textContent = towEta(e);
      $('#etaUnit').hidden = false;
      $('#distVal').textContent = isAmb()
        ? (towLen() ? 'Menuju RS · ' + fmtKm(towLen() * (1 - towFrac(e))) + ' lagi · tiba pukul ' + hhmm(simDate(towEnd())) : 'Korban sedang dinaikkan ke ambulans')
        : (towLen() ? 'Diderek · ' + fmtKm(towLen() * (1 - towFrac(e))) + ' lagi · tiba pukul ' + hhmm(simDate(towEnd())) : 'Kendaraanmu sedang dinaikkan ke derek');
    } else {
      $('#etaLabel').textContent = 'Status';
      $('#etaVal').textContent = 'Selesai'; $('#etaUnit').hidden = true;
      $('#distVal').textContent = isAmb() ? 'Korban sudah diserahkan ke ' + DEST.rs.short + '.' : isMcs() ? 'Kendaraanmu sudah bisa jalan lagi. Bantuan tuntas.' : 'Sampai di ' + DEST[towKey()].short + '. Bantuan tuntas.';
    }

    if (!VIEWER) {
      $('#surveyBtn').hidden = si < 5;
      $('#laporanBtn').hidden = si < 5;
      $('#cancelBtn').hidden = si >= 3;
      const sw = $('#skipWaitBtn');
      sw.hidden = !(si < 3 || si === 4 || (si === 3 && state.fareOk));
      sw.innerHTML = si === 4 ? (isMcs() ? '⏭ Lewati, perbaikan selesai <small>(demo)</small>' : '⏭ Lewati, sudah sampai tujuan <small>(demo)</small>')
        : si === 3 ? (isMcs() ? '⏭ Lewati pemeriksaan <small>(demo)</small>' : '⏭ Lewati penanganan di lokasi <small>(demo)</small>')
        : '⏭ Lewati, ' + vw() + ' sudah tiba <small>(demo)</small>';
    }
    renderFare(si);

    if (map && !isMcs() && e >= T.travelEnd && state.fareOk && !state.towRoute) ensureTowRoute();
    if (map && si >= 4 && state.towRoute) { renderTow(e, si); return; }
    if (towPhaseShown) {
      clearTowLayers();
      if (userMk) userMk.setOpacity(1);
      if (towMk) towMk.setIcon(divIcon(vCls(), vIc(), 40));
    }
    renderTow2(e);
    if (map && state.route && routeCum) {
      const { p, i } = pointAt(f);
      towMk.setLatLng(p);
      remainLine.setLatLngs([p].concat(state.route.slice(i)));
      if (follow && si >= 2 && si < 3) {
        const b = L.latLngBounds([p, state.route[state.route.length - 1]]);
        if (!map.getBounds().contains(b)) fitMap([p, state.route[state.route.length - 1]], { animate: true, maxZoom: 16 });
      }
    }
  }

  let tow2Mk = null;
  function renderTow2(e) {
    if (!map || !state.route || !routeCum) return;
    const want = isAmb() && state.needTow && e >= tow2Start();
    if (!want) { if (tow2Mk) { map.removeLayer(tow2Mk); tow2Mk = null; } return; }
    if (!tow2Mk) tow2Mk = L.marker(state.route[0], { icon: divIcon('mk-tow', '🚚', 34), zIndexOffset: 750, title: 'Derek pendamping' }).addTo(map);
    tow2Mk.setLatLng(pointAt(Math.min(1, Math.max(0, (e - tow2Start()) / (tow2Arrive() - tow2Start())))).p);
  }
  function renderTow(e, si) {
    towPrep();
    renderTow2(e);
    const R = state.towRoute;
    if (!towPhaseShown) {
      towPhaseShown = true;
      if (remainLine) remainLine.setLatLngs([]);
      if (userMk && !isAmb()) userMk.setOpacity(0);
      if (towMk) towMk.setIcon(divIcon(isAmb() ? 'mk-tow amb' : 'mk-tow loaded', vIc(), 40));
      const col = isAmb() ? '#d93a2b' : '#1f9d55';
      towLine = L.polyline(R, { color: col, weight: 5, opacity: .25, dashArray: '2 9', lineCap: 'round' }).addTo(map);
      towRemain = L.polyline(R, { color: col, weight: 6, opacity: .9 }).addTo(map);
      destMk = L.marker(R[R.length - 1], { icon: divIcon('mk-dest', TOW[towKey()].icon, 32), zIndexOffset: 600, title: DEST[towKey()].label }).addTo(map);
      follow = true;
      fitMap(R, { animate: true });
    }
    const { p, i } = towPointAt(towFrac(e));
    towMk.setLatLng(p);
    towRemain.setLatLngs(si >= 5 ? [] : [p].concat(R.slice(i)));
  }

  /* ---------------- Notifikasi (banner di dalam halaman) ---------------- */
  function events() {
    const who = VIEWER ? 'Joko' : 'kamu';
    if (isAmb()) return ambEvents(who);
    if (isMcs()) return mcsEvents(who);
    return [
      { id: 'recv', at: 0, icon: '📝', title: 'Laporan diterima', body: () => state.channel === 'call' ? 'Operator call center membuat tiket ' + state.ticket + ' untuk ' + who + '. Sedang menunjuk petugas terdekat.' : 'Tiket ' + state.ticket + ' dibuat. Sedang menunjuk petugas terdekat.' },
      { id: 'assign', at: T.assign, icon: '👷', title: 'Petugas ditunjuk', body: () => PIC.name + ' (' + PIC.unit.split(' · ')[0] + ') menangani laporan ' + who + '.' },
      ...(state.attachCount > 0 ? [{ id: 'media', at: T.assign + 2, icon: '📷', title: 'Foto/video sudah dilihat', body: () => PIC.name + ' sudah melihat ' + state.attachCount + ' lampiran kondisi lapangan dan menyiapkan peralatan yang sesuai.' }] : []),
      { id: 'depart', at: T.depart, icon: '🚚', title: 'Petugas berangkat', body: () => 'Derek berangkat dari pos layanan, ' + fmtKm(routeLen()) + ' dari lokasi ' + who + '.' },
      { id: 'msg', at: T.depart + 3, icon: '💬', title: 'Pesan dari ' + PIC.name, body: () => greet() + ', Pak Joko. Saya menuju lokasi, mohon tunggu di balik pagar pembatas ya.', chat: true },
      ...(!VIEWER && !state.dest ? [{ id: 'dest', at: T.depart + 6, icon: '🧭', title: 'Pilih tujuan derek', body: () => 'Sambil menunggu, pilih tujuan derek. Ke gerbang tol terdekat gratis.' }] : []),
      { id: 'travel', at: T.travelStart, icon: '📍', title: 'Dalam perjalanan', body: () => 'Posisi derek tampil langsung di peta. Perkiraan tiba ' + etaMin(T.travelStart) + ' menit.' },
      { id: 'half', at: T.travelStart + (T.travelEnd - T.travelStart) * 0.5, icon: '⏱️', title: 'Derek sudah setengah jalan', body: () => 'Sekitar ' + etaMin(elapsed()) + ' menit lagi.' },
      { id: 'near', at: T.travelStart + (T.travelEnd - T.travelStart) * 0.85, icon: '🔔', title: 'Petugas sudah dekat', body: () => 'Derek kurang dari ' + fmtKm(routeLen() * 0.15 + 50) + '. Tetap tunggu di tempat aman.' },
      { id: 'arrive', at: T.travelEnd, icon: '✅', title: 'Petugas tiba di lokasi', body: () => PIC.name + ' sudah sampai. Cari derek kuning dengan lampu rotator menyala.' },
      ...(!VIEWER && !state.fareOk ? [{ id: 'fare', at: T.travelEnd, icon: '🧾', title: 'Konfirmasi tarif', body: () => PIC.name + ' sudah memeriksa kendaraan. Setujui tarif supaya derek dimulai.' }] : []),
      { id: 'tow', at: towStart(), icon: '🚚', title: 'Kendaraan mulai diderek', body: () => 'Menuju ' + DEST[towKey()].short + '. Perkiraan tiba ' + towEta(towStart()) + ' menit. Lihat rutenya di peta.' },
      { id: 'dropoff', at: towEnd(), icon: TOW[towKey()].icon, title: 'Sampai di tujuan', body: () => 'Kendaraan ' + (VIEWER ? 'Joko' : 'kamu') + ' sudah sampai di ' + DEST[towKey()].short + '.' },
      { id: 'finish', at: finishAt(), icon: '🏁', title: 'Bantuan selesai', body: () => VIEWER ? 'Bantuan untuk Joko sudah tuntas.' : 'Terima kasih sudah menunggu. Yuk, beri penilaian layanan.' }
    ];
  }

  function mcsEvents(who) {
    return [
      { id: 'recv', at: 0, icon: '📝', title: 'Laporan diterima', body: () => (state.channel === 'call' ? 'Operator call center membuat tiket ' : 'Tiket ') + state.ticket + ' dibuat. Keluhan ' + (state.issue || '').toLowerCase() + ' diteruskan ke MCS Jasa Marga.' },
      { id: 'assign', at: T.assign, icon: '🛠️', title: 'Petugas MCS ditunjuk', body: () => PIC.name + ' (' + PIC.unit.split(' · ')[0] + ') menangani laporan ' + who + '.' },
      ...(state.attachCount > 0 ? [{ id: 'media', at: T.assign + 2, icon: '📷', title: 'Foto/video sudah dilihat', body: () => PIC.name + ' sudah melihat ' + state.attachCount + ' lampiran dan menyiapkan peralatan yang sesuai.' }] : []),
      { id: 'depart', at: T.depart, icon: '🛠️', title: 'MCS berangkat', body: () => 'Unit MCS berangkat dari pos layanan, ' + fmtKm(routeLen()) + ' dari lokasi ' + who + '.' },
      { id: 'msg', at: T.depart + 3, icon: '💬', title: 'Pesan dari ' + PIC.name, body: () => greet() + ', Pak Joko. Saya dari MCS menuju lokasi, mohon tunggu di balik pagar pembatas ya.', chat: true },
      { id: 'travel', at: T.travelStart, icon: '📍', title: 'Dalam perjalanan', body: () => 'Posisi unit MCS tampil langsung di peta. Perkiraan tiba ' + etaMin(T.travelStart) + ' menit.' },
      { id: 'half', at: T.travelStart + (T.travelEnd - T.travelStart) * 0.5, icon: '⏱️', title: 'MCS sudah setengah jalan', body: () => 'Sekitar ' + etaMin(elapsed()) + ' menit lagi.' },
      { id: 'near', at: T.travelStart + (T.travelEnd - T.travelStart) * 0.85, icon: '🔔', title: 'Petugas sudah dekat', body: () => 'Unit MCS kurang dari ' + fmtKm(routeLen() * 0.15 + 50) + '. Tetap tunggu di tempat aman.' },
      { id: 'arrive', at: T.travelEnd, icon: '✅', title: 'Petugas MCS tiba', body: () => PIC.name + ' sudah sampai dan memeriksa kendaraan.' },
      { id: 'tow', at: towStart(), icon: '🔧', title: 'Ditangani di lokasi', body: () => mcsInfo().act + '. Perkiraan selesai ' + towEta(towStart()) + ' menit.' },
      { id: 'dropoff', at: towEnd(), icon: '🚗', title: 'Kendaraan bisa jalan lagi', body: () => 'Penanganan MCS selesai. Hati-hati saat masuk kembali ke lajur.' },
      { id: 'finish', at: finishAt(), icon: '🏁', title: 'Bantuan selesai', body: () => VIEWER ? 'Bantuan untuk Joko sudah tuntas.' : 'Terima kasih sudah menunggu. Yuk, beri penilaian layanan.' }
    ];
  }

  function ambEvents(who) {
    const tri = state.tri || {};
    const triAny = tri.korban || tri.sadar || tri.darah;
    return [
      { id: 'recv', at: 0, icon: '🚨', title: 'Permintaan ambulans diterima', body: () => (state.channel === 'call' ? 'Operator call center membuat tiket ' : 'Tiket ') + state.ticket + ' dibuat. Tim medis terdekat sedang ditunjuk.' },
      { id: 'assign', at: T.assign, icon: '🧑‍⚕️', title: 'Tim medis ditunjuk', body: () => PIC.name + ' (' + PIC.unit.split(' · ')[0] + ') menangani laporan ' + who + '.' },
      ...(triAny ? [{ id: 'triage', at: T.assign + 1, icon: '🩺', title: 'Triase sudah dibaca', body: () => 'Tim menyiapkan peralatan sesuai info: ' + triText() + '.' }] : []),
      ...(state.attachCount > 0 ? [{ id: 'media', at: T.assign + 2, icon: '📷', title: 'Foto/video sudah dilihat', body: () => PIC.name + ' sudah melihat ' + state.attachCount + ' lampiran kondisi lapangan.' }] : []),
      ...(state.needTow ? [{ id: 'tow2', at: Math.max(T.assign + 3, (state.tow2At || 0) + 1), icon: '🚚', title: 'Derek juga ditugaskan', body: () => 'Derek menyusul setelah ambulans dan membawa kendaraan ke gerbang tol terdekat, gratis.' }] : []),
      { id: 'depart', at: T.depart, icon: '🚑', title: 'Ambulans berangkat', body: () => 'Ambulans berangkat dari pos layanan, ' + fmtKm(routeLen()) + ' dari lokasi ' + who + '.' },
      { id: 'msg', at: T.depart + 3, icon: '💬', title: 'Pesan dari ' + PIC.name, body: () => greet() + ', Pak Joko. Ambulans menuju lokasi. Tetap di balik pagar pembatas, dan jangan pindahkan korban kecuali ada bahaya.', chat: true },
      { id: 'travel', at: T.travelStart, icon: '📍', title: 'Dalam perjalanan', body: () => 'Posisi ambulans tampil langsung di peta. Perkiraan tiba ' + etaMin(T.travelStart) + ' menit.' },
      { id: 'half', at: T.travelStart + (T.travelEnd - T.travelStart) * 0.5, icon: '⏱️', title: 'Ambulans sudah setengah jalan', body: () => 'Sekitar ' + etaMin(elapsed()) + ' menit lagi.' },
      { id: 'near', at: T.travelStart + (T.travelEnd - T.travelStart) * 0.85, icon: '🔔', title: 'Ambulans sudah dekat', body: () => 'Ambulans kurang dari ' + fmtKm(routeLen() * 0.15 + 50) + '. Nyalakan hazard supaya mudah ditemukan.' },
      { id: 'arrive', at: T.travelEnd, icon: '✅', title: 'Ambulans tiba di lokasi', body: () => 'Tim ' + PIC.name + ' sudah sampai. Ikuti arahan petugas medis.' },
      ...(state.needTow ? [{ id: 'tow2arr', at: tow2Arrive(), icon: '🚚', title: 'Derek tiba di lokasi', body: () => 'Kendaraan ' + who + ' dibawa ke gerbang tol terdekat, gratis.' }] : []),
      { id: 'tow', at: towStart(), icon: '🚑', title: 'Menuju rumah sakit', body: () => 'Korban dibawa ke ' + DEST.rs.short + '. Perkiraan tiba ' + towEta(towStart()) + ' menit.' },
      { id: 'dropoff', at: towEnd(), icon: '🏥', title: 'Tiba di rumah sakit', body: () => 'Korban sudah diserahkan ke tim IGD ' + DEST.rs.short + '.' },
      { id: 'finish', at: finishAt(), icon: '🏁', title: 'Bantuan selesai', body: () => VIEWER ? 'Penanganan darurat untuk Joko sudah tuntas.' : 'Semoga lekas pulih. Kalau sempat, beri penilaian layanan.' }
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
    if (e >= finishAt() && !state.done) { state.done = true; save(); }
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
        const eta = stepIndex(e) >= 4 ? (isAmb() ? 'korban sedang dibawa ke ' + DEST.rs.short : isMcs() ? 'petugas MCS sedang memperbaiki kendaraan Bapak' : 'kendaraan Bapak sedang diderek ke ' + DEST[towKey()].short) : stepIndex(e) >= 3 ? 'petugas sudah di lokasi Bapak' : vw() + ' sedang menuju lokasi Bapak, sekitar ' + etaMin(e) + ' menit lagi';
        line('<b>Operator melihat tiket ' + state.ticket + ', lokasimu, dan posisi ' + vw() + '.</b>');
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
      st.textContent = stepIndex(e) >= 4 ? (isMcs() ? '"Sedang saya kerjakan, Pak. Sekitar ' + towEta(e) + ' menit lagi selesai."' : '"Kita sedang menuju ' + DEST[towKey()].short + ', Pak. Sekitar ' + towEta(e) + ' menit lagi."') : stepIndex(e) >= 3 ? (isAmb() ? '"Tim medis sudah di lokasi, Pak. Kami tangani sekarang."' : '"Saya sudah di lokasi, Pak. Saya di belakang mobil Bapak."') : isAmb() ? '"Halo Pak Joko, ambulans sekitar ' + etaMin(e) + ' menit lagi. Jangan pindahkan korban kecuali ada bahaya, ya."' : '"Halo Pak Joko, saya sekitar ' + etaMin(e) + ' menit lagi. Tetap di balik pagar pembatas ya."';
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
    u.searchParams.set('co', String(clockOffset()));
    if (state.dest) u.searchParams.set('d', state.dest);
    if (isMcs()) { u.searchParams.set('sv', 'mcs'); if (state.issue) u.searchParams.set('i', state.issue); }
    if (isAmb()) { u.searchParams.set('sv', 'ambulans'); if (state.needTow) u.searchParams.set('nt', '1'); }
    if (state.loc) { u.searchParams.set('lat', state.loc.lat.toFixed(5)); u.searchParams.set('lng', state.loc.lng.toFixed(5)); }
    return u.toString();
  }
  function shareText() { return 'Aku sedang menunggu bantuan di jalan tol. Pantau status dan posisi ' + vw() + ' di sini (tiket ' + state.ticket + '):'; }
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

  /* ---------------- Laporan kejadian (untuk klaim asuransi, simulasi) ---------------- */
  const VEHICLE = { name: 'Toyota Avanza putih', plate: 'B 1438 KJT', gol: 'Golongan I', driver: 'Joko (rekaan)' };
  const TOW2_UNIT = 'Derek JT-11 · B 9532 TRH';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  function ruasKm(loc) {
    const inJT = loc && loc.lat > -6.26 && loc.lat < -6.14 && loc.lng > 106.58 && loc.lng < 106.80;
    const km = Math.max(0, (106.792 - (loc ? loc.lng : SIM_LOC.lng)) * 111 * 1.05);
    const kmTxt = 'KM ' + Math.floor(km) + '+' + String(Math.round((km % 1) * 10) * 100).padStart(3, '0');
    return { ruas: inJT ? 'Tol Jakarta-Tangerang, arah Tangerang' : 'Ruas tol terdekat dari titik GPS', km: kmTxt + ' (perkiraan, simulasi)' };
  }
  function docRows(rows) { return '<table>' + rows.filter(Boolean).map(r => '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>').join('') + '</table>'; }
  function docData() {
    const amb = isAmb(), mcs = isMcs(), loc = state.loc || SIM_LOC, rk = ruasKm(loc), labels = stepsList();
    const day = simDate(0).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const times = stepAt();
    const e = state.active ? elapsed() : 0;
    const timeline = labels.map((l, k) => [times[k] <= e + 0.5 ? hhmm(simDate(times[k])) : 'belum', l[0] + ' · ' + l[1]]);
    if (!amb && !mcs && state.fareAt != null) timeline.splice(4, 0, [hhmm(simDate(state.fareAt)), 'Tarif derek disetujui pelapor di aplikasi']);
    const destKey = amb ? 'rs' : (state.dest || 'gerbang');
    const f = amb || mcs ? null : fareInfo(destKey);
    return { amb, mcs, loc, rk, day, timeline, destKey, f, wait: Math.round(T.travelEnd / 60) };
  }
  function renderLaporan() {
    const box = $('#docPrint');
    if (!state.ticket) { box.innerHTML = '<p>Belum ada tiket bantuan.</p>'; return; }
    const D = docData(), amb = D.amb, mcs = D.mcs;
    const src = D.loc.source === 'gps' ? 'GPS HP' + (D.loc.acc ? ' (akurasi ±' + D.loc.acc + ' m)' : '') : 'Lokasi simulasi prototype';
    let html = '<div class="doc-wm">SIMULASI</div>' +
      '<div class="doc-sim">Dokumen simulasi, bukan dokumen resmi</div>' +
      '<div class="doc-head"><div><h2>Laporan Kejadian</h2><small>Travoy Help · prototype konsep Kelompok 9</small></div>' +
      '<div class="doc-no">No. tiket<b>' + esc(state.ticket) + '</b>' + esc(D.day) + '</div></div>';
    html += '<h3>Ringkasan</h3>' + docRows([
      ['Jenis bantuan', amb ? 'Emergency · ambulans' : mcs ? 'Support · MCS Jasa Marga' : 'Support · derek'],
      ['Jenis kejadian', state.issue || '-'],
      ['Kanal laporan', state.channel === 'call' ? 'Call center' : 'Aplikasi Travoy Help'],
      ['Waktu tunggu petugas', '± ' + D.wait + ' menit sejak laporan dibuat'],
      ['Status', finished() ? 'Selesai' : 'Masih berjalan']
    ]);
    html += '<h3>Lokasi kejadian</h3>' + docRows([
      ['Ruas', D.rk.ruas], ['Kilometer', D.rk.km],
      ['Koordinat', D.loc.lat.toFixed(5) + ', ' + D.loc.lng.toFixed(5)], ['Sumber lokasi', src],
      ['Posisi kendaraan', state.lane || '-'], ['Jumlah orang', state.pax + ' orang, termasuk pengemudi'],
      ['Anak kecil, lansia, atau ibu hamil', state.vulnerable ? 'Ada' : 'Tidak ada']
    ]);
    html += '<h3>Kendaraan pelapor</h3>' + docRows([
      ['Kendaraan', VEHICLE.name], ['Pelat nomor', VEHICLE.plate + ' (rekaan)'], ['Golongan', VEHICLE.gol], ['Pengemudi', VEHICLE.driver]
    ]);
    html += '<h3>Petugas</h3>' + docRows([
      ['Penanggung jawab (PIC)', PIC.name], ['Unit dan pelat', PIC.unit],
      amb && state.needTow ? ['Derek pendamping', 'Pak Dedi · ' + TOW2_UNIT] : null
    ]);
    html += '<h3>Kronologi</h3><table class="tl">' + D.timeline.map(r => '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>').join('') + '</table>';
    if (amb) {
      html += '<h3>Penanganan medis</h3>' + docRows([
        ['Rumah sakit tujuan', DEST.rs.label], ['Jarak ke RS', '± ' + destKm('rs') + ' km'],
        ['Triase awal dari pelapor', triText()], ['Biaya ambulans', 'Sesuai ketentuan'],
        state.needTow ? ['Kendaraan', 'Diderek ke gerbang tol terdekat, gratis'] : null
      ]);
    } else if (mcs) {
      html += '<h3>Penanganan MCS</h3>' + docRows([
        ['Keluhan', state.issue || '-'], ['Tindakan di lokasi', mcsInfo().act + ' (ilustrasi)'],
        ['Lama penanganan', '± ' + Math.round(mcsInfo().sec / 60) + ' menit (ilustrasi)'],
        ['Derek', 'Tidak diperlukan, kendaraan jalan lagi'],
        ['Biaya', 'Cek ketentuan terbaru Jasa Marga']
      ]);
    } else {
      const d = DEST[D.destKey];
      html += '<h3>Derek dan biaya</h3>' + docRows([
        ['Tujuan derek', d.label], ['Jarak derek', '± ' + D.f.km + ' km'],
        ['Rincian biaya', d.free ? 'Gratis sampai gerbang tol terdekat' : D.f.formula.replace(/\.$/, '')],
        ['Total', D.f.text],
        ['Disetujui', state.fareAt != null ? 'Pukul ' + hhmm(simDate(state.fareAt)) + ' oleh pelapor di aplikasi' : 'Belum disetujui'],
        d.free ? null : ['Dasar tarif', 'Tarif derek Golongan I, info publik. Cek ketentuan terbaru Jasa Marga.']
      ]);
    }
    html += '<h3>Lampiran</h3>';
    const n = state.attachCount || 0;
    if (attachments.length) html += '<div class="doc-thumbs">' + attachments.map((x, i) => thumbHtml(x, i, false)).join('') + '</div>';
    else html += '<p class="muted small">' + (n ? n + ' foto/video terlampir (pratinjau hilang setelah halaman dimuat ulang).' : 'Tidak ada foto atau video.') + '</p>';
    html += '<p class="doc-foot">Dokumen simulasi dari prototype konsep Kelompok 9 untuk pelatihan design thinking. Bukan dokumen resmi Jasa Marga dan tidak berlaku untuk klaim asuransi sungguhan. Semua nama, pelat, dan nomor tiket rekaan. Dibuat ' + esc(D.day) + ' pukul ' + esc(nowLabel()) + '.</p>';
    box.innerHTML = html;
  }
  function docText() {
    const D = docData();
    const lines = ['LAPORAN KEJADIAN (DOKUMEN SIMULASI, BUKAN DOKUMEN RESMI)', 'Travoy Help · tiket ' + state.ticket + ' · ' + D.day,
      'Bantuan: ' + (D.amb ? 'Emergency · ambulans' : D.mcs ? 'Support · MCS Jasa Marga' : 'Support · derek') + ' · ' + (state.issue || '-'),
      'Lokasi: ' + D.rk.ruas + ', ' + D.rk.km + ' · ' + D.loc.lat.toFixed(5) + ', ' + D.loc.lng.toFixed(5),
      'Kendaraan: ' + VEHICLE.name + ' · ' + VEHICLE.plate + ' (rekaan) · ' + VEHICLE.gol,
      'Petugas: ' + PIC.name + ' · ' + PIC.unit, 'Kronologi:'].concat(D.timeline.map(r => '- ' + r[0] + ' ' + r[1]));
    if (D.amb) lines.push('RS tujuan: ' + DEST.rs.label + ' · Triase: ' + triText() + ' · Biaya: sesuai ketentuan');
    else if (D.mcs) lines.push('Penanganan MCS: ' + mcsInfo().act + ' (ilustrasi) · tanpa derek · Biaya: cek ketentuan terbaru Jasa Marga');
    else lines.push('Derek: ' + DEST[D.destKey].label + ' · ± ' + D.f.km + ' km · ' + D.f.text + (state.fareAt != null ? ' · disetujui ' + hhmm(simDate(state.fareAt)) : ''));
    return lines.join('\n');
  }
  function docPdf() {
    plainToast('🖨️', 'Simpan sebagai PDF', 'Di jendela cetak, pilih "Simpan sebagai PDF" sebagai printer.');
    setTimeout(() => window.print(), 400);
  }
  async function docShare() {
    const text = docText();
    if (navigator.share) {
      try { await navigator.share({ title: 'Laporan kejadian ' + state.ticket, text }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(text); plainToast('📋', 'Ringkasan laporan disalin', 'Tempel ke chat atau email ke pihak asuransi.'); }
    catch (e) { plainToast('ℹ️', 'Tidak bisa membagikan', 'Pakai Unduh PDF lalu kirim file-nya.'); }
  }

  /* ---------------- Survey ---------------- */
  const STAR_TXT = ['Ketuk bintang', 'Sangat kurang', 'Kurang', 'Cukup', 'Baik', 'Sangat baik'];
  function renderSurvey() {
    $$('[data-ticket]').forEach(el => { el.textContent = state.ticket; });
    $('#surveySummary').textContent = PIC.name + ' tiba sekitar ' + Math.round(T.travelEnd / 60) + ' menit setelah laporan dibuat.';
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
      ...(isAmb()
        ? [['Layanan', 'Emergency · ambulans'], ['Dibawa ke', DEST.rs.label], ['Biaya', 'Sesuai ketentuan']]
        : isMcs() ? [['Layanan', 'Support · MCS Jasa Marga'], ['Penanganan', mcsInfo().act + ' (ilustrasi)'], ['Biaya', 'Cek ketentuan terbaru Jasa Marga']]
        : [['Tujuan derek', state.dest ? DEST[state.dest].label + ' · ' + fareInfo(state.dest).text : '-']]),
      ['Waktu tunggu', '± ' + Math.round(T.travelEnd / 60) + ' menit'], ['Penilaian', '★'.repeat(state.rating) + '☆'.repeat(5 - state.rating)]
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
  const DEST = {
    gerbang: { label: 'Gerbang tol terdekat', short: 'gerbang tol terdekat', free: true },
    bengkel: { label: 'Bengkel mitra terdekat', short: 'bengkel mitra' },
    rumah: { label: 'Rumah, Tangerang', short: 'rumah di Tangerang' },
    rs: { label: 'RS Mitra Sehat Tangerang (ilustrasi)', short: 'RS Mitra Sehat (ilustrasi)', free: true }
  };
  const SAFETY_DEREK_SHORT = ['Nyalakan lampu hazard.', 'Keluar lewat pintu kiri, lalu tunggu di balik pagar pembatas.', 'Jangan berdiri di depan atau di belakang kendaraan.'];
  const SAFETY_AMB_SHORT = ['Nyalakan lampu hazard.', 'Tunggu di balik pagar pembatas, jauh dari lajur.', 'Jangan pindahkan korban kecuali ada bahaya, misalnya api.', 'Ikuti arahan petugas medis dan operator.'];
  const SAFETY_DEREK_LONG = [
    '<b>Nyalakan lampu hazard</b> agar kendaraan terlihat dari jauh, terutama malam hari.',
    '<b>Keluar lewat pintu kiri</b> (sisi bahu jalan), jangan lewat sisi lajur.',
    '<b>Tunggu di balik pagar pembatas</b> (guardrail), jauh dari arus kendaraan.',
    '<b>Pasang segitiga pengaman</b> di belakang kendaraan hanya kalau situasinya aman.',
    '<b>Jangan memperbaiki kendaraan sendiri</b> di lajur jalan.',
    '<b>Jaga HP tetap aktif</b> supaya petugas bisa menghubungimu.'];
  const SAFETY_AMB_LONG = [
    '<b>Nyalakan lampu hazard</b> supaya lokasi kejadian terlihat dan ambulans mudah menemukanmu.',
    '<b>Tunggu di balik pagar pembatas</b> (guardrail), jauh dari arus kendaraan.',
    '<b>Jangan memindahkan korban</b> kecuali ada bahaya langsung, misalnya api atau kendaraan yang bisa tertabrak.',
    '<b>Ajak korban bicara</b> dan temani sampai petugas datang, tanpa memberi makan atau minum.',
    '<b>Ikuti arahan petugas medis</b> dan operator call center.',
    '<b>Jaga HP tetap aktif</b> supaya tim medis bisa menghubungimu.'];
  // Tarif derek Golongan I (sedan, jip, pikap): Rp100.000 awal + Rp8.000/km (info publik, dikirim Rifqi)
  const FARE = { base: 100000, perKm: 8000 };
  const rp = n => 'Rp' + Math.round(n).toLocaleString('id-ID');
  function destKm(key) {
    if (!TOW[key]) return 0;
    if (state.towRoute && state.towFor === key) {
      let m = 0; for (let i = 1; i < state.towRoute.length; i++) m += hav(state.towRoute[i - 1], state.towRoute[i]);
      return Math.max(1, Math.ceil(m / 1000));
    }
    const from = state.loc || { lat: -6.2, lng: 106.6 }, o = TOW[key].off;
    return Math.max(1, Math.ceil(hav([from.lat, from.lng], [from.lat + o[0], from.lng + o[1]]) * 1.3 / 1000));
  }
  function fareInfo(key) {
    const d = DEST[key] || DEST.gerbang;
    if (d.free) return { amount: 0, text: 'Gratis', km: destKm(key), formula: 'Derek sampai gerbang tol terdekat tanpa biaya.' };
    const km = destKm(key), amount = FARE.base + FARE.perKm * km;
    return { amount, text: rp(amount), km, formula: rp(FARE.base) + ' tarif awal + ' + km + ' km × ' + rp(FARE.perKm) + ' = ' + rp(amount) + '.' };
  }
  function renderFareOpts() {
    $$('#fareOpts .fare-opt').forEach(b => {
      const k = b.dataset.dest, f = fareInfo(k), sm = b.querySelector('small'), pr = b.querySelector('.fo-price');
      if (k === 'gerbang') return;
      if (sm) sm.textContent = '± ' + f.km + ' km · ' + rp(FARE.base) + ' + ' + rp(FARE.perKm) + '/km';
      if (pr) pr.textContent = 'Est. ' + f.text;
    });
  }
  let fareEdit = false;
  function pickDest(key) {
    if (!DEST[key] || !state.active || state.fareOk) return;
    state.dest = key; state.towRoute = null; state.towM = null; fareEdit = false; save();
    plainToast('🚚', 'Tujuan derek: ' + DEST[key].label, key === 'gerbang' ? 'Gratis, sesuai layanan Travoy saat ini.' : 'Est. ' + fareInfo(key).text + ' (± ' + fareInfo(key).km + ' km). Tarif final dikonfirmasi saat petugas tiba.');
    ensureTowRoute(); tick(true);
  }
  function approveFare() {
    if (VIEWER || !state.active || state.fareOk) return;
    if (!state.dest) state.dest = 'gerbang';
    const e = elapsed();
    state.fareOk = true;
    state.fareAt = Math.round(Math.max(e, T.travelEnd));
    state.elapsedBase = e; state.segStart = Date.now();
    notify({ id: 'fareok', icon: '🧾', title: 'Tarif disetujui', body: DEST[state.dest].label + ' · ' + fareInfo(state.dest).text + '. Petugas menaikkan kendaraanmu ke derek.' }, true);
    save(); ensureTowRoute(); tick(true);
  }
  function renderFare(si) {
    const card = $('#fareCard'), conf = $('#fareConfirm');
    if (!card) return;
    if (VIEWER || state.done || state.fareOk || isAmb() || isMcs()) { card.hidden = true; conf.hidden = true; return; }
    const atSite = si >= 3;
    const choosing = !atSite || fareEdit || !state.dest;
    card.hidden = !choosing;
    conf.hidden = choosing || !atSite;
    $('#fareTitle').textContent = !atSite ? 'Mau diderek ke mana?' : state.dest ? 'Ganti tujuan derek' : 'Pilih tujuan derek dulu';
    $$('#fareOpts .fare-opt').forEach(b => b.classList.toggle('on', b.dataset.dest === state.dest));
    if (!card.hidden) renderFareOpts();
    if (!conf.hidden) {
      const d = DEST[state.dest], f = fareInfo(state.dest);
      if (!d.free && !(state.towRoute && state.towFor === state.dest)) ensureTowRoute();
      $('#fareDest').textContent = d.label + (d.free ? '' : ' · ' + f.km + ' km');
      $('#fareAmount').textContent = f.text;
      $('#fareNote').textContent = PIC.name + ' sudah memeriksa kendaraanmu. ' + f.formula + ' Derek dimulai setelah kamu setuju.';
    }
  }
  function skipWait() {
    if (VIEWER || !state.active || state.done) return;
    const e = elapsed();
    if (e < T.travelEnd) { rebase(); state.elapsedBase += T.travelEnd - e; save(); tick(true); }
    else if (state.fareOk && e >= T.travelEnd && e < towStart()) { rebase(); state.elapsedBase += towStart() - e; save(); tick(true); }
    else if (state.fareOk && e >= towStart() && e < towEnd()) { rebase(); state.elapsedBase += towEnd() - e; save(); tick(true); }
  }
  function skip() {
    if (VIEWER) return;
    if (!state.active) {
      if (state.view === 'home' || state.view === 'choose') { if (state.view === 'home') state.svc = 'derek'; show('report'); return; }
      if (state.view === 'report') {
        if (!state.issue) state.issue = 'Mobil harus diderek';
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
    if (!state.fareOk && e >= T.travelEnd) { approveFare(); closeModal(); return; }
    const tr = T.travelEnd - T.travelStart;
    const marks = [T.assign, T.depart, T.travelStart, T.travelStart + tr * 0.5, T.travelStart + tr * 0.86, T.travelEnd, towStart(), (towStart() + towEnd()) / 2, towEnd(), finishAt()];
    const next = marks.find(m => m > e + 0.5);
    if (next != null) { state.elapsedBase += next - e; save(); }
    if (state.view !== 'track') show('track'); else tick(true);
    closeModal();
  }
  function reset() {
    const keepSpeed = speed;
    localStorage.removeItem(KEY);
    if (VIEWER) { location.href = location.pathname; return; }
    state = freshState(); speed = keepSpeed; pendingLoc = null; stepsMode = null;
    clearAttachments();
    clearTowLayers();
    if (routeLine) { [routeLine, remainLine, postMk, towMk, userMk].forEach(l => map.removeLayer(l)); routeLine = remainLine = postMk = towMk = userMk = null; }
    if (tow2Mk && map) { map.removeLayer(tow2Mk); tow2Mk = null; }
    $('#toasts').innerHTML = '';
    renderBadges();
    show('home');
  }

  // Reset demo dari strip kuning: tutup semua, hapus tiket, pilihan, lampiran, survei, timer, dan penyimpanan
  function fullReset() {
    closeModal();
    localStorage.removeItem('travoyHelpSurveys');
    localStorage.removeItem(KEY);
    if (VIEWER) { location.href = location.pathname; return; }
    reset();
    plainToast('↺', 'Demo diulang dari awal', 'Semua tiket, pilihan, lampiran, dan survei sudah dihapus.');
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
    if (t.classList.contains('sos')) { show(state.active && !state.done ? 'track' : 'choose'); return; }
    if (d.svc) {
      if (state.active && !state.done) { show('track'); return; }
      state.svc = d.svc === 'ambulans' ? 'ambulans' : 'derek';
      if (state.svc === 'derek') state.needTow = false;
      save(); show('report'); return;
    }
    if (d.tri) {
      const was = state.tri[d.tri] === d.val;
      state.tri[d.tri] = was ? null : d.val;
      $$('[data-tri="' + d.tri + '"]').forEach(c => c.classList.toggle('on', !was && c === t));
      save(); infoUpdated(); return;
    }
    if (d.go) { show(d.go); return; }
    if (d.open) { openModal(d.open); return; }
    if (d.close !== undefined) { closeModal(); return; }
    if (d.speed) { setSpeed(Number(d.speed)); return; }
    if (d.soon !== undefined) { plainToast('🧪', 'Belum ada di prototype', 'Fitur ini di luar cakupan uji konsep Travoy Help.'); return; }
    if (d.issue) {
      state.issue = d.issue;
      $$('[data-issue]').forEach(c => c.classList.toggle('on', c === t));
      $('#crashNote').hidden = isAmb() || d.issue !== 'Kecelakaan';
      renderUnitHint();
      updateSendBtn(); save(); infoUpdated(); return;
    }
    if (d.lane) { state.lane = d.lane; $$('#laneChips .chip').forEach(c => c.classList.toggle('on', c === t)); save(); infoUpdated(); return; }
    if (d.step) { state.pax = Math.min(9, Math.max(1, state.pax + Number(d.step))); $('#paxOut').textContent = state.pax; save(); infoUpdated(); return; }
    if (d.star) { state.rating = Number(d.star); paintStars(); save(); return; }
    if (t.closest('#likeChips')) {
      const txt = t.textContent; t.classList.toggle('on');
      state.likes = t.classList.contains('on') ? state.likes.concat(txt) : state.likes.filter(x => x !== txt);
      save(); return;
    }
    if (t.closest('#quickReplies')) { sendChat(t.textContent); return; }
    if (d.dest) { pickDest(d.dest); return; }
    if (d.rm !== undefined) { const i = Number(d.rm); const x = attachments[i]; if (x) { URL.revokeObjectURL(x.url); attachments.splice(i, 1); renderThumbs(); infoUpdated(); } return; }
    if (t.id === 'sendBtn' || t.id === 'ambSendBtn') { sendReport(); return; }
    if (t.id === 'submitSurvey') { submitSurvey(); return; }
    switch (d.action) {
      case 'retry-gps': requestLocation(); break;
      case 'use-sim': useSim('Dipilih manual.'); break;
      case 'track-back': show('home'); break;
      case 'recenter': follow = true; if (map && towPhaseShown && state.towRoute) fitMap(state.towRoute, { animate: true }); else if (map && state.route) fitMap(state.route, { animate: true }); break;
      case 'share': openModal('share'); break;
      case 'copy': copyLink(); break;
      case 'share-native': nativeShare(); break;
      case 'share-wa': window.open('https://wa.me/?text=' + encodeURIComponent(shareText() + ' ' + shareUrl()), '_blank', 'noopener'); break;
      case 'family': openFamily(); break;
      case 'skip': skip(); break;
      case 'skip-wait': skipWait(); break;
      case 'info-done': infoDone(); break;
      case 'info-edit': infoEdit(); break;
      case 'fare-ok': approveFare(); break;
      case 'fare-change': fareEdit = true; tick(true); break;
      case 'call-retry': startCall(); break;
      case 'call-done': finishCall(); break;
      case 'reset': reset(); break;
      case 'laporan-back': show(state.active ? (laporanBack === 'laporan' ? 'track' : laporanBack) : 'home'); break;
      case 'doc-pdf': docPdf(); break;
      case 'doc-share': docShare(); break;
      case 'reset-all': fullReset(); break;
      case 'cancel': cancelReq(); break;
      case 'skip-survey': reset(); break;
    }
  });
  $('#overlay').addEventListener('click', () => closeModal());
  $('#vulnerable').addEventListener('change', e => { state.vulnerable = e.target.checked; save(); infoUpdated(); });
  $('#needTow').addEventListener('change', e => {
    state.needTow = e.target.checked;
    if (state.active && state.needTow) state.tow2At = Math.max(0, Math.round(elapsed()));
    save(); infoUpdated();
  });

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
