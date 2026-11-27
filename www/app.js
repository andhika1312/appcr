(() => {
'use strict';
const CFG = window.APP_CONFIG || {};
const API = (CFG.API_BASE || '').replace(/\/$/, '') + '/api/';
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }, del: (k) => { try { localStorage.removeItem(k); } catch {} } };
const state = { token: LS.get('ca_token'), user: JSON.parse(LS.get('ca_user') || 'null'), timer: null, stack: [], msg: { mode: 'personal', to: null }, rtab: 'baru', ptab: 'online', baru: 0 };
const ROLE = { 1: 'Helper', 2: 'Admin', 3: 'Head Admin' };
const lv = () => (state.user ? state.user.level : 0);

// ---------- ikon ----------
const P = {
  home: '<path d="M3 11l9-8 9 8v10H3z"/><path d="M9 21v-6h6v6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-6 6.5-6s6.5 2.5 6.5 6"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.4c2 .8 3.5 2.7 3.5 5.6"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>',
  heart: '<path d="M12 20.5S3.5 15.5 3.5 9.5A4.5 4.5 0 0 1 12 7.3a4.5 4.5 0 0 1 8.5 2.2c0 6-8.5 11-8.5 11z"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', pulse: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
  send: '<path d="M21.5 2.5L10.5 13.5M21.5 2.5l-7 19-4-8.5-8.5-4z"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>', back: '<path d="M15 5l-7 7 7 7"/>', chev: '<path d="M9 5l7 7-7 7"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>', filter: '<path d="M4 7h16M7 12h10M10 17h4"/>',
  snow: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/>', kick: '<path d="M9 4H5v16h4M14 8l4 4-4 4M18 12H9"/>',
  crown: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>', gem: '<path d="M6.5 3h11L22 9l-10 12L2 9z"/><path d="M2 9h20"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>', log: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h7"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M14.5 9.2c-.6-.8-1.6-1.2-2.6-1.2-1.4 0-2.4.8-2.4 2s1 1.7 2.5 2 2.5.8 2.5 2-1 2-2.6 2c-1.1 0-2.1-.5-2.7-1.3M12 6.5V8M12 16v1.5"/>',
  bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>', out: '<path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', server: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>',
};
const ic = (n, c = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="${c ? 'color:' + c : ''}">${P[n] || ''}</svg>`;

// ---------- util ----------
const dur = (s) => { s = Math.max(0, s | 0); const h = (s / 3600) | 0, m = ((s % 3600) / 60) | 0; return h ? `${h}j ${String(m).padStart(2, '0')}m` : `${m} mnt`; };
const ts = (t) => (t > 1e12 ? t / 1000 : t);
const ago = (t) => { if (!t) return '-'; const d = Date.now() / 1000 - ts(t); return d < 60 ? 'baru saja' : d < 3600 ? ((d / 60) | 0) + ' mnt lalu' : d < 86400 ? ((d / 3600) | 0) + ' jam lalu' : ((d / 86400) | 0) + ' hari lalu'; };
const dt = (t) => (t ? new Date(ts(t) * 1000).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-');
const dtt = (t) => (t ? new Date(ts(t) * 1000).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-');
const rp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID');
const qs = (o) => { const s = new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v != null)).toString(); return s ? '?' + s : ''; };
const pingCls = (p) => (p > 120 ? 'bad' : p > 70 ? 'mid' : '');
let toastT;
function toast(msg, bad) { const t = $('#toast'); t.textContent = msg; t.className = 'show' + (bad ? ' bad' : ''); clearTimeout(toastT); toastT = setTimeout(() => (t.className = ''), 2800); }

async function api(path, body) {
  const h = { 'Content-Type': 'application/json' };
  if (state.token) h.Authorization = 'Bearer ' + state.token;
  let r;
  try { r = await fetch(API + path, { method: body ? 'POST' : 'GET', headers: h, body: body ? JSON.stringify(body) : undefined }); }
  catch { throw new Error('Tidak bisa terhubung ke backend'); }
  const j = await r.json().catch(() => ({ ok: false, error: 'Respon tidak valid' }));
  if (r.status === 401 && state.token) { logout(); throw new Error('Sesi habis, silakan login lagi'); }
  if (!j.ok) throw new Error(j.error || j.msg || 'Gagal');
  return j;
}
function poll(fn, ms) { clearInterval(state.timer); fn(); state.timer = setInterval(() => { if (!document.hidden) fn(); }, ms); }
const alive = (id) => !!$(id);
const paint = (id, html) => { const e = $(id); if (e) e.innerHTML = html; };
const errBox = (e) => `<div class="err">${esc(e.message || e)}</div>`;

// ---------- router ----------
const TABS = [['home', 'Beranda', 'home'], ['players', 'Player', 'users'], ['reports', 'Laporan', 'alert'], ['donasi', 'Donasi', 'heart'], ['more', 'Lainnya', 'grid']];
function go(r, p = {}, replace) {
  if (TABS.some((t) => t[0] === r)) state.stack = [{ r, p }];
  else if (replace) state.stack[state.stack.length - 1] = { r, p };
  else state.stack.push({ r, p });
  render();
}
function back() { if (state.stack.length > 1) state.stack.pop(); else state.stack = [{ r: state.token ? 'home' : 'login', p: {} }]; render(); }
function logout() { state.token = null; state.user = null; LS.del('ca_token'); LS.del('ca_user'); state.stack = [{ r: 'login', p: {} }]; render(); }
function mount(inner, tab) {
  const bar = state.token ? `<nav class="tabbar">${TABS.map(([k, l, i]) => `<button data-a="tab" data-r="${k}" class="${k === tab ? 'on' : ''}">${ic(i)}${l}${k === 'reports' ? `<span class="dot" id="rdot" ${state.baru ? '' : 'hidden'}>${state.baru}</span>` : ''}</button>`).join('')}</nav>` : '';
  $('#app').innerHTML = `<div class="scr">${inner}</div>${bar}`;
  window.scrollTo(0, 0);
}
const hdrBack = (title, tag) => `<div class="hdr"><div class="back"><button data-a="back">${ic('back')}</button>${esc(title)}</div><span class="tag">${tag || ''}</span></div>`;
function setBadge(n) { state.baru = n; const d = $('#rdot'); if (d) { d.textContent = n; d.hidden = !n; } }

function render() {
  clearInterval(state.timer);
  document.querySelectorAll('.sheetbg').forEach((s) => s.remove());
  if (!state.stack.length) state.stack = [{ r: state.token ? 'home' : 'login', p: {} }];
  let { r, p } = state.stack[state.stack.length - 1];
  if (!state.token && r !== 'login' && r !== 'donasi') { state.stack = [{ r: 'login', p: {} }]; r = 'login'; p = {}; }
  (S[r] || S.home)(p);
}

// ---------- sheet & picker ----------
function sheet(html) {
  const bg = document.createElement('div');
  bg.className = 'sheetbg';
  bg.innerHTML = `<div class="sheet">${html}</div>`;
  bg.addEventListener('click', (e) => { if (e.target === bg) bg.remove(); });
  document.body.appendChild(bg);
  return bg;
}
const closeSheet = () => document.querySelectorAll('.sheetbg').forEach((s) => s.remove());

const playerRow = (p, extra = '') => `<button class="item" data-a="${extra || 'openPlayer'}" data-id="${p.id}"><div class="idb">${p.id}</div><div class="t"><b>${esc(p.ic || p.name)}</b><small>${esc(p.job || '')} • ${dur(p.session)}</small></div><span class="ping ${pingCls(p.ping)}">${p.ping} ms</span><span style="color:var(--mut);width:18px">${ic('chev')}</span></button>`;

async function pickPlayer(title, cb) {
  const bg = sheet(`<h3>${esc(title)}</h3><div class="search">${ic('search')}<input id="pk" placeholder="Cari nama, ID, atau Steam…"></div><div id="pkl"><div class="empty">Memuat…</div></div>`);
  let list = [];
  const draw = () => {
    const q = ($('#pk', bg).value || '').toLowerCase();
    const rows = list.filter((p) => !q || `${p.id} ${p.ic} ${p.name} ${p.steam || ''}`.toLowerCase().includes(q)).slice(0, 60);
    $('#pkl', bg).innerHTML = rows.length ? rows.map((p) => playerRow(p, 'pick')).join('') : '<div class="empty">Tidak ada player</div>';
  };
  try { list = (await api('players')).players; draw(); } catch (e) { $('#pkl', bg).innerHTML = errBox(e); }
  $('#pk', bg).addEventListener('input', draw);
  bg.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a="pick"]'); if (!b) return;
    e.stopPropagation();
    const p = list.find((x) => String(x.id) === b.dataset.id);
    bg.remove(); if (p) cb(p);
  });
}

async function quick(path, p, label) {
  try { const r = await api(path, { id: p.id }); toast(r.msg || label); } catch (e) { toast(e.message, true); }
}

function modSheet(kind, p, done) {
  const ban = kind === 'ban';
  const bg = sheet(`<h3>${ban ? 'Ban' : 'Kick'} ${esc(p.ic || p.name)} <small style="color:var(--mut)">#${p.id}</small></h3>
    <span class="lbl" style="margin-top:0">Alasan wajib diisi (tercatat di audit)</span>
    <textarea id="rs" rows="3" maxlength="150" placeholder="Contoh: RDM berulang setelah peringatan"></textarea>
    ${ban ? `<span class="lbl">Durasi</span><select id="hr" class="inp"><option value="1">1 jam</option><option value="24">1 hari</option><option value="72" selected>3 hari</option><option value="168">7 hari</option><option value="720">30 hari</option><option value="0">Permanen</option></select>` : ''}
    <div style="height:16px"></div><button class="btn red" id="go">${ic(ban ? 'ban' : 'kick')} ${ban ? 'Ban player' : 'Kick player'}</button>`);
  $('#go', bg).onclick = async () => {
    const reason = $('#rs', bg).value.trim();
    if (reason.length < 3) return toast('Alasan minimal 3 huruf', true);
    $('#go', bg).disabled = true;
    try {
      const r = await api(ban ? 'ban_player' : 'kick', { id: p.id, reason, hours: ban ? $('#hr', bg).value : undefined });
      toast(r.msg); bg.remove(); if (done) done();
    } catch (e) { toast(e.message, true); $('#go', bg).disabled = false; }
  };
}

// ---------- layar ----------
const S = {};

S.login = () => {
  mount(`<div class="login"><img src="img/logo.gif" alt="CR"><h2 style="text-align:center">Culture Admin</h2><p class="sub" style="text-align:center">Masuk untuk mengelola kota.</p>
    <input class="inp" id="u" placeholder="Username" autocapitalize="none" autocomplete="username">
    <input class="inp" id="p" type="password" placeholder="Password" autocomplete="current-password">
    <div id="le"></div><button class="btn" id="lb">Masuk</button>
    <p style="text-align:center;margin-top:22px"><button class="lnk" data-a="tab" data-r="donasi">Dukung server lewat donasi</button></p></div>`);
  const submit = async () => {
    $('#lb').disabled = true; paint('#le', '');
    try {
      const r = await api('login', { u: $('#u').value.trim(), p: $('#p').value });
      state.token = r.token; state.user = r.user; LS.set('ca_token', r.token); LS.set('ca_user', JSON.stringify(r.user));
      state.stack = [{ r: 'home', p: {} }]; render();
    } catch (e) { paint('#le', errBox(e)); const b = $('#lb'); if (b) b.disabled = false; }
  };
  $('#lb').onclick = submit; $('#p').onkeydown = (e) => { if (e.key === 'Enter') submit(); };
};

S.home = () => {
  const u = state.user, h = new Date().getHours();
  const sapa = h < 4 ? 'malam' : h < 11 ? 'pagi' : h < 15 ? 'siang' : h < 18 ? 'sore' : 'malam';
  const lvl = lv();
  mount(`<div class="hdr"><div class="brand"><img src="img/logo.gif" alt=""><div><b>CR GROUP</b><small>SERVER CONTROL</small></div></div></div>
    <p class="hi">Selamat ${sapa}, ${esc(u.name)}</p><h1>Kota dalam kendalimu.</h1>
    <div class="card srv" id="srv"><div class="empty">Menghubungkan ke server…</div></div>
    <div class="stats" id="stats"></div>
    <h3>Akses cepat</h3>
    <div class="quick">
      <button class="qb" data-a="qHeal">${ic('plus', 'var(--gr)')}Heal</button>
      <button class="qb" data-a="qRevive">${ic('pulse', 'var(--cy)')}Revive</button>
      <button class="qb" data-a="qMsg">${ic('send', 'var(--pu)')}Pesan</button>
      <button class="qb" data-a="${lvl >= 2 ? 'qBan' : 'qKick'}">${ic(lvl >= 2 ? 'ban' : 'kick', 'var(--rd)')}${lvl >= 2 ? 'Ban' : 'Kick'}</button>
    </div>
    <div class="row" style="margin:22px 0 10px"><h3 style="margin:0">Perlu ditangani</h3><button class="lnk" data-a="tab" data-r="reports">Lihat semua</button></div>
    <div id="todo"></div>
    <button class="item" data-a="qBroadcast" style="background:#1a1830;border-color:#2c2850"><div class="t"><small style="color:var(--pu)">PENGUMUMAN WARGA</small><b style="white-space:normal">Kirim pengumuman ke semua warga</b></div><span style="color:var(--pu);width:18px">${ic('chev')}</span></button>`, 'home');
  poll(async () => {
    try {
      const o = await api('overview'); if (!alive('#srv')) return;
      const s = o.status, hist = (s.history || []).slice(-24), mx = Math.max(1, ...hist, s.players);
      const baru = (o.reports.aktif || []).filter((x) => x.status === 'baru');
      setBadge(baru.length);
      paint('#srv', `<span class="live"><i></i>LIVE SERVER</span><div class="spark">${hist.map((n) => `<i style="height:${Math.max(6, (n / mx) * 48)}px"></i>`).join('')}</div>
        <h2>${esc(o.server)}</h2><div class="loc">Los Santos • Indonesia</div>
        <div class="srvrow"><div class="big">${s.players}<small>/ ${s.slots} warga online</small></div><span class="up">↗ aktif ${dur(s.uptime)}</span></div>`);
      paint('#stats', `<div class="stat"><b style="color:var(--gr)">${o.latency} ms</b><small>Latensi server</small></div><div class="stat"><b style="color:var(--am)">${String(baru.length).padStart(2, '0')}</b><small>Laporan baru</small></div><div class="stat"><b style="color:var(--pu)">${String(s.staff_online).padStart(2, '0')}</b><small>Admin aktif</small></div>`);
      paint('#todo', baru.length ? baru.slice(0, 2).map(reportCard).join('') : '<div class="empty" style="padding:10px 0 18px">Tidak ada laporan baru 🎉</div>');
    } catch (e) { paint('#srv', `<span class="live off"><i></i>OFFLINE</span><p style="margin:14px 0 0">${esc(e.message)}</p>`); paint('#stats', ''); }
  }, 3000);
};

const reportCard = (r) => `<button class="item" data-a="openReport" data-id="${r.id}" style="align-items:flex-start"><div class="ico" style="color:var(--am)">${ic('alert')}</div><div class="t"><b>${esc(String(r.teks || '').slice(0, 60)) || '(kosong)'}</b><small>#RPT-${String(r.id).padStart(3, '0')} • ${esc(r.nama)} • ID ${r.pid}</small></div><span class="badge ${r.status === 'baru' ? 'b-new' : 'b-hi'}">${r.status === 'baru' ? 'BARU' : 'DIPROSES'}</span></button>`;

S.players = () => {
  let list = [];
  mount(`<div class="hdr"><div class="back">Database player</div><span class="tag">ADMIN</span></div>
    <div class="search">${ic('search')}<input id="q" placeholder="Cari nama, ID, atau Steam…"></div>
    <div class="chips"><button class="chip ${state.ptab === 'online' ? 'on' : ''}" data-a="ptab" data-t="online" id="c1">Online</button><button class="chip ${state.ptab === 'staff' ? 'on' : ''}" data-a="ptab" data-t="staff" id="c2">Staff</button></div>
    <div class="row"><h3 style="margin:0" id="ptt">Warga di server</h3><small style="color:var(--gr)">Live • tiap 3 dtk</small></div><div style="height:12px"></div><div id="pl"><div class="empty">Memuat…</div></div>`, 'players');
  const draw = () => {
    if (!alive('#pl')) return;
    const q = ($('#q').value || '').toLowerCase();
    const rows = list.filter((p) => (state.ptab === 'online' || p.staff) && (!q || `${p.id} ${p.ic} ${p.name} ${p.steam || ''}`.toLowerCase().includes(q)));
    paint('#ptt', `${state.ptab === 'staff' ? 'Staff' : 'Warga'} di server (${rows.length})`);
    paint('#pl', rows.length ? rows.map((p) => playerRow(p)).join('') : '<div class="empty">Tidak ada player</div>');
  };
  S._pdraw = draw;
  $('#q').addEventListener('input', draw);
  poll(async () => { try { list = (await api('players')).players; draw(); } catch (e) { paint('#pl', errBox(e)); } }, 3000);
};

S.player = ({ id }) => {
  let p = null;
  mount(`${hdrBack('Detail player', 'ADMIN')}<div id="pd"><div class="empty">Memuat…</div></div>`, 'players');
  const bar = (name, ico, val, col) => `<div class="bar"><small><span style="display:flex;gap:6px;align-items:center;color:${col}">${ic(ico)}${name}</span><span style="color:${col}">${val}%</span></small><i><u style="width:${val}%;background:${col}"></u></i></div>`;
  const draw = () => {
    if (!alive('#pd') || !p) return;
    const c = p.coords || {};
    paint('#pd', `<div class="card"><div class="row" style="justify-content:flex-start;gap:14px"><div class="idb" style="width:58px;height:58px;font-size:22px">${p.id}</div><div><h2 style="margin:0">${esc(p.ic)}</h2><small style="color:var(--mut)">ID #${p.id} • ${esc(p.steam || p.license || '-')}</small><div class="pill" style="margin-top:4px"><i></i>Online${p.dead ? ' • <span style="color:var(--rd)">pingsan/mati</span>' : ''}</div></div></div>
      <div class="hline"><span>${esc(p.job)}${p.grade ? ' / grade ' + esc(p.grade) : ''}</span><span>${esc(p.name)}</span></div></div>
      <div class="card stat3" style="margin-top:10px"><div><small>Waktu bermain</small><b>${dur(p.session)}</b></div><div><small>Ping</small><b class="ping ${pingCls(p.ping)}" style="font-size:17px;color:var(--txt)">${p.ping} ms</b></div><div><small>Lokasi (x, y)</small><b style="font-size:14px">${c.x ?? '-'}, ${c.y ?? '-'}</b></div></div>
      <div class="card bars" style="margin-top:10px">${bar('Health', 'heart', p.hp, 'var(--gr)')}${bar(p.vest ? 'Armor (pakai vest)' : 'Armor (tanpa vest)', 'shield', p.armor, 'var(--cy)')}</div>
      <div class="row" style="margin-top:10px;color:var(--mut);font-size:13px"><span>Cash ${rp(p.cash)}</span><span>Bank ${rp(p.bank)}</span></div>
      <h3>Kontrol admin</h3><div class="grid2">
        <button class="act" data-a="pHeal"><div class="ico" style="color:var(--gr)">${ic('plus')}</div><b>Heal player</b><small>Pulihkan health</small></button>
        <button class="act" data-a="pRevive"><div class="ico" style="color:var(--cy)">${ic('pulse')}</div><b>Revive player</b><small>Bangkitkan player</small></button>
        <button class="act" data-a="pMsg"><div class="ico" style="color:var(--pu)">${ic('send')}</div><b>Kirim pesan</b><small>Pesan personal</small></button>
        <button class="act" data-a="pFreeze"><div class="ico" style="color:var(--am)">${ic('snow')}</div><b>Freeze player</b><small>Hentikan gerakan</small></button>
        ${lv() >= 2 ? `<button class="act" data-a="pInv"><div class="ico" style="color:var(--cy)">${ic('bag')}</div><b>Inventory</b><small>Lihat isi tas</small></button>` : ''}</div>
      <div class="mod"><b>Tindakan moderasi</b><small>Alasan wajib diisi sebelum melanjutkan.</small><div class="grid2"><button class="btn ghost" data-a="pKick">${ic('kick')} Kick player</button>${lv() >= 2 ? `<button class="btn red" data-a="pBan">${ic('ban')} Ban player</button>` : ''}</div></div>`);
  };
  S._pctx = { get: () => p, id };
  poll(async () => { try { p = await api('player' + qs({ id })); draw(); } catch (e) { paint('#pd', errBox(e) + '<button class="btn ghost" data-a="back">Kembali</button>'); clearInterval(state.timer); } }, 3000);
};

S.msg = () => {
  const m = state.msg, max = 300;
  const tpl = { 'Panggilan admin': 'Halo, mohon segera ke lokasi untuk klarifikasi. Admin sudah menunggu. Terima kasih.', Peringatan: 'Ini peringatan dari admin. Mohon patuhi peraturan server.', 'Bantuan sedang menuju lokasi': 'Bantuan admin sedang menuju lokasi kamu. Mohon tunggu.' };
  mount(`${hdrBack('Pesan warga', 'ADMIN')}<h2>Sampaikan dengan jelas.</h2><p class="sub">Pesan langsung ke warga di dalam server.</p>
    <div class="seg"><button data-a="mmode" data-m="personal" class="${m.mode === 'personal' ? 'on' : ''}">Personal</button><button data-a="mmode" data-m="all" class="${m.mode === 'all' ? 'on' : ''}">Broadcast</button></div>
    ${m.mode === 'personal' ? `<span class="lbl" style="margin-top:0">Penerima</span><div class="card row">${m.to ? `<div class="row" style="gap:12px"><div class="idb">${m.to.id}</div><div><b>${esc(m.to.ic || m.to.name)}</b><br><small style="color:var(--gr)">ID #${m.to.id} • Online</small></div></div>` : '<span style="color:var(--mut)">Belum dipilih</span>'}<button class="lnk" data-a="mpick">${m.to ? 'Ubah' : 'Pilih'}</button></div>` : '<div class="card" style="color:var(--mut)">Tampil sebagai pengumuman ke seluruh warga online.</div>'}
    <span class="lbl">Isi pesan</span><textarea id="mt" rows="6" maxlength="${max}" placeholder="Tulis pesan…"></textarea><div class="cnt" id="mc">0 / ${max} karakter</div>
    <span class="lbl">Template cepat</span><div class="chips" style="flex-wrap:wrap">${Object.keys(tpl).map((k) => `<button class="chip" data-a="mtpl" data-k="${esc(k)}">${esc(k)}</button>`).join('')}</div>
    <div style="height:10px"></div><button class="btn" id="ms">${ic('send')} Kirim pesan</button><p style="text-align:center;color:var(--mut);font-size:12px">Pesan tercatat dengan identitas admin.</p>`, 'more');
  S._tpl = tpl;
  const t = $('#mt'); t.oninput = () => paint('#mc', `${t.value.length} / ${max} karakter`);
  $('#ms').onclick = async () => {
    const text = t.value.trim();
    if (text.length < 2) return toast('Isi pesan dulu', true);
    if (m.mode === 'personal' && !m.to) return toast('Pilih penerima dulu', true);
    $('#ms').disabled = true;
    try { const r = await api('message', { id: m.mode === 'all' ? 'all' : m.to.id, text }); toast(r.msg); t.value = ''; paint('#mc', `0 / ${max} karakter`); } catch (e) { toast(e.message, true); }
    const b = $('#ms'); if (b) b.disabled = false;
  };
};

S.reports = () => {
  let data = { aktif: [], selesai: [] };
  mount(`<div class="hdr"><div class="back">Laporan warga</div><span class="tag">ADMIN</span></div><div class="chips" id="rt"></div><h3 style="margin-top:6px" id="rh">Antrean laporan</h3><div id="rl"><div class="empty">Memuat…</div></div><p class="empty" style="font-size:12px">Laporan yang ditutup disimpan di riwayat (50 terakhir).</p>`, 'reports');
  const draw = () => {
    if (!alive('#rl')) return;
    const b = data.aktif.filter((r) => r.status === 'baru'), d = data.aktif.filter((r) => r.status !== 'baru'), s = data.selesai;
    setBadge(b.length);
    paint('#rt', [['baru', 'Baru', b.length], ['proses', 'Diproses', d.length], ['selesai', 'Selesai', s.length]].map(([k, l, n]) => `<button class="chip ${state.rtab === k ? 'on' : ''}" data-a="rtab" data-t="${k}">${l}  ${n}</button>`).join(''));
    const rows = state.rtab === 'baru' ? b : state.rtab === 'proses' ? d : s;
    paint('#rl', rows.length ? rows.map(reportCard2).join('') : '<div class="empty">Tidak ada laporan</div>');
  };
  S._rdraw = draw;
  poll(async () => { try { data = await api('reports'); draw(); } catch (e) { paint('#rl', errBox(e)); } }, 3000);
};
const reportCard2 = (r) => `<div class="card" style="margin-bottom:10px"><div class="row"><small style="color:var(--mut)">#RPT-${String(r.id).padStart(3, '0')}</small><span class="badge ${r.status === 'baru' ? 'b-new' : r.status === 'selesai' ? 'b-ok' : 'b-hi'}">${r.status === 'baru' ? 'BARU' : r.status === 'selesai' ? 'SELESAI' : 'DIPROSES'}</span></div>
  <b style="display:block;margin:6px 0 2px">${esc(String(r.teks || '').slice(0, 80)) || '(kosong)'}</b><small style="color:var(--pu)">${esc(r.nama)} • ID #${r.pid}</small>
  <div class="row" style="margin-top:10px"><small style="color:var(--mut)">${ago(r.dibuat)} • ${r.jumlah} pesan</small><button class="lnk" data-a="openReport" data-id="${r.id}">Baca laporan ›</button></div></div>`;

S.report = ({ id }) => {
  let n = -1;
  mount(`${hdrBack('Report #' + id, 'ADMIN')}<div id="rd"><div class="empty">Memuat…</div></div>`, 'reports');
  poll(async () => {
    try {
      const r = await api('report' + qs({ id })); if (!alive('#rd')) return;
      if (!$('#rchat')) {
        paint('#rd', `<div class="card row"><div><b>${esc(r.nama)}</b><br><small style="color:var(--mut)">ID #${r.pid} • ${ago(r.dibuat)}</small></div><span class="badge ${r.aktif ? (r.status === 'baru' ? 'b-new' : 'b-hi') : 'b-ok'}">${r.aktif ? (r.status === 'baru' ? 'BARU' : 'DIPROSES') : 'SELESAI'}</span></div>
          <div class="chat" id="rchat"></div>
          ${r.aktif ? `<div class="compose"><input class="inp" id="rr" maxlength="300" placeholder="Balas sebagai admin…"><button class="btn sm" id="rs">${ic('send')}</button></div>
          <div class="grid2" style="margin-top:6px"><button class="btn ghost" data-a="rPlayer" data-pid="${r.pid}">${ic('users')} Lihat player</button><button class="btn red" data-a="rClose" data-id="${r.id}">${ic('check')} Tutup report</button></div>` : `<p class="empty">Report ditutup oleh ${esc(r.oleh || '-')} • ${dtt(r.ditutup)}</p>`}`);
        const send = async () => { const i = $('#rr'), text = i.value.trim(); if (!text) return; i.value = ''; try { await api('report_reply', { id, text }); n = -1; S._rrefresh(); } catch (e) { toast(e.message, true); } };
        if ($('#rs')) { $('#rs').onclick = send; $('#rr').onkeydown = (e) => { if (e.key === 'Enter') send(); }; }
      }
      if (r.pesan.length !== n) {
        n = r.pesan.length;
        paint('#rchat', r.pesan.map((m) => `<div class="msg ${m.peran === 'admin' ? 'adm' : m.peran === 'sistem' ? 'sys' : ''}"><small>${esc(m.dari)} • ${esc(m.waktu)}</small>${esc(m.teks)}</div>`).join(''));
        window.scrollTo(0, document.body.scrollHeight);
      }
    } catch (e) { paint('#rd', errBox(e)); clearInterval(state.timer); }
  }, 3000);
  S._rrefresh = () => { n = -1; };
};

S.donasi = async () => {
  mount(`${state.token ? '' : hdrBack('Donasi', 'WARGA')}${state.token ? '<div class="hdr"><div class="back">Donasi</div><span class="tag">WARGA</span></div>' : ''}<div id="dn"><div class="empty">Memuat…</div></div>`, 'donasi');
  try {
    const d = await api('donation/tiers'); if (!alive('#dn')) return;
    let sel = 'vip';
    const draw = () => {
      const t = d.tiers.find((x) => x.id === sel);
      paint('#dn', `<div class="hero"><div><span class="tag2">${esc(d.server)} COMMUNITY</span><h2>Kota ini tumbuh karena kamu.</h2><p>Dukung server. Nikmati benefit spesial.</p></div><div class="ico">${ic('crown')}</div></div>
        <h3>Pilih dukunganmu</h3><p class="sub" style="margin-top:-6px">Benefit aktif selama 30 hari.</p>
        ${d.tiers.map((x) => `<button class="tier ${x.id === sel ? 'on' : ''}" data-a="tier" data-id="${x.id}"><div class="ico" style="color:${x.id === 'elite' ? 'var(--am)' : x.id === 'vip' ? 'var(--pu)' : 'var(--cy)'}">${ic(x.icon)}</div><div style="flex:1"><b>${esc(x.name)}</b><div class="p" style="color:${x.id === 'elite' ? 'var(--am)' : x.id === 'vip' ? 'var(--pu)' : 'var(--cy)'}">${rp(x.price)}</div><small style="color:var(--mut)">${esc(x.perks)}</small></div><div class="radio">${x.id === sel ? ic('check') : ''}</div></button>`).join('')}
        <p class="sub" style="font-size:13px">Donasi bersifat sukarela, bukan kekebalan aturan.</p>
        <button class="btn" id="dgo">Lanjut • ${rp(t.price)} →</button><p style="text-align:center;color:var(--mut);font-size:12px">QRIS • E-wallet • Transfer bank</p>`);
      $('#dgo').onclick = () => { if (!d.url) return toast('Link donasi belum diatur oleh admin', true); window.open(d.url + (d.url.includes('?') ? '&' : '?') + 'tier=' + encodeURIComponent(t.id), '_blank'); };
    };
    S._tier = (id) => { sel = id; draw(); };
    draw();
  } catch (e) { paint('#dn', errBox(e)); }
};

S.more = () => {
  const L = lv();
  const it = (a, i, col, t, s) => `<button class="item" data-a="${a}"><div class="ico" style="color:${col}">${ic(i)}</div><div class="t"><b>${t}</b><small>${s}</small></div><span style="color:var(--mut);width:18px">${ic('chev')}</span></button>`;
  mount(`<div class="hdr"><div class="back">Lainnya</div><span class="tag">ADMIN</span></div>
    <div class="card row" style="margin-bottom:16px"><div><b>${esc(state.user.name)}</b><br><small style="color:var(--mut)">${ROLE[L] || 'Admin'} • level ${L}</small></div><span class="badge b-pu">${esc(state.user.server || '')}</span></div><div class="menu">
    ${it('goMsg', 'send', 'var(--pu)', 'Pesan warga', 'Personal & broadcast')}
    ${L >= 2 ? it('goBans', 'ban', 'var(--rd)', 'Daftar ban', 'Riwayat pelanggaran & unban') : ''}
    ${L >= 2 ? it('goShield', 'shield', 'var(--cy)', 'Anti cheat', 'Deteksi NXR Shield') : ''}
    ${L >= 2 ? it('goLogs', 'log', 'var(--am)', 'Log admin', 'Admin, player, uang, item, dll') : ''}
    ${L >= 2 ? it('goCoin', 'coin', 'var(--gr)', 'Koin donasi', 'Cek & atur saldo CR') : ''}
    ${it('logout', 'out', 'var(--mut)', 'Keluar', 'Akhiri sesi di perangkat ini')}</div>`, 'more');
};

S.bans = () => {
  let rows = [], total = 0, page = 1, q = '';
  mount(`${hdrBack('Daftar ban', 'ADMIN')}<div class="stats" id="bs"></div><div class="search" style="margin-top:12px">${ic('search')}<input id="bq" placeholder="Cari nama, lisensi, atau ID ban…"></div><h3 style="margin-top:6px">Riwayat pelanggaran</h3><div id="bl"><div class="empty">Memuat…</div></div><div id="bm"></div>`, 'more');
  const draw = () => {
    const perm = rows.filter((b) => b.permanent).length;
    paint('#bs', `<div class="stat"><b style="color:var(--rd)">${total}</b><small>Ban aktif</small></div><div class="stat"><b style="color:var(--am)">${String(rows.length - perm).padStart(2, '0')}</b><small>Sementara</small></div><div class="stat"><b style="color:var(--pu)">${perm}</b><small>Permanen</small></div>`);
    paint('#bl', rows.length ? rows.map((b) => {
      const hrs = b.expires ? Math.round((ts(b.expires) - ts(b.created)) / 3600) : 0;
      const lab = b.permanent ? 'PERMANEN' : hrs >= 24 ? Math.round(hrs / 24) + ' HARI' : hrs + ' JAM';
      return `<button class="item" data-a="banDetail" data-id="${esc(b.id)}" style="flex-direction:column;align-items:stretch"><div class="row"><b style="display:flex;gap:8px;align-items:center"><span style="color:${b.permanent ? 'var(--rd)' : 'var(--am)'};width:18px">${ic('ban')}</span>${esc(b.name)}</b><span class="badge ${b.permanent ? 'b-bad' : 'b-hi'}">${lab}</span></div>
        <small style="color:var(--mut)">#${esc(b.id)} • ${esc(b.kind)}</small><span>${esc(b.detection ? 'Anti cheat: ' + b.detection.label : b.reason)}</span><small style="color:var(--mut)">Oleh ${esc(b.by)} • ${dt(b.created)}</small>
        <div class="row"><small style="color:${b.permanent ? 'var(--rd)' : 'var(--am)'}">${b.permanent ? 'Tidak ada batas waktu' : 'Berakhir ' + dt(b.expires)}</small><span class="lnk">Detail ›</span></div></button>`;
    }).join('') : '<div class="empty">Tidak ada ban</div>');
    paint('#bm', rows.length < total ? '<button class="btn ghost" data-a="bmore">Muat lagi</button>' : '');
  };
  const load = async (reset) => {
    if (reset) { page = 1; rows = []; }
    try { const r = await api('bans' + qs({ q, page })); total = r.total; rows = rows.concat(r.bans); draw(); } catch (e) { paint('#bl', errBox(e)); }
  };
  S._bmore = () => { page++; load(); };
  let tm; $('#bq').oninput = (e) => { clearTimeout(tm); tm = setTimeout(() => { q = e.target.value.trim(); load(true); }, 350); };
  load(true);
};

S.shield = () => {
  let tab = 'ev';
  mount(`${hdrBack('Anti cheat', 'NXR SHIELD')}<div class="seg"><button data-a="stab" data-t="ev" class="on" id="s1">Deteksi</button><button data-a="stab" data-t="cfg" id="s2">Pengaturan</button></div><div id="sl"><div class="empty">Memuat…</div></div>`, 'more');
  const ev = async () => { try { const r = await api('shield_events'); paint('#sl', `<p class="sub">${r.total} deteksi tercatat</p>` + (r.events.length ? r.events.map((e) => `<div class="card" style="margin-bottom:10px"><div class="row"><b>${esc(e.label)}</b><span class="badge ${e.ban ? 'b-bad' : e.punish === 'kick' ? 'b-hi' : 'b-new'}">${e.ban ? esc(e.ban) : esc((e.punish || 'alert').toUpperCase())}</span></div><div style="margin:4px 0">${esc(e.name)}</div><small style="color:var(--mut)">${esc(e.detail || '')}</small><div style="color:var(--mut);font-size:12px;margin-top:6px">${dtt(e.t)}</div></div>`).join('') : '<div class="empty">Belum ada deteksi</div>')); } catch (e) { paint('#sl', errBox(e)); } };
  const cfg = async () => {
    if (lv() < 3) return paint('#sl', '<div class="empty">Butuh level 3 (Head Admin)</div>');
    try { const r = await api('shield'); paint('#sl', `<div class="card row" style="margin-bottom:12px"><b>Shield utama</b><span class="badge ${r.master ? 'b-ok' : 'b-bad'}">${r.master ? 'AKTIF' : 'MATI'}</span></div>` + r.detections.map((d) => `<div class="item"><div class="t"><b>${esc(d.label)}</b><small>${esc(d.desc)}</small></div><span class="badge ${d.enabled ? 'b-ok' : 'b-bad'}">${d.enabled ? esc(d.punish.toUpperCase()) : 'OFF'}</span></div>`).join('') + '<p class="empty" style="font-size:12px">Ubah pengaturan lewat panel in-game (/nxr) — level Developer ke atas.</p>'); } catch (e) { paint('#sl', errBox(e)); }
  };
  S._stab = (t) => { tab = t; $('#s1').className = t === 'ev' ? 'on' : ''; $('#s2').className = t === 'cfg' ? 'on' : ''; paint('#sl', '<div class="empty">Memuat…</div>'); clearInterval(state.timer); if (t === 'ev') poll(ev, 5000); else cfg(); };
  poll(ev, 5000);
};

S.logs = () => {
  const cats = ['admin', 'player', 'joinleave', 'shield', 'ban', 'money', 'item', 'vehicle', 'job', 'stats', 'coin'];
  let cat = 'admin', q = '', page = 1, rows = [], total = 0;
  mount(`${hdrBack('Log admin', 'ADMIN')}<div class="chips" id="lc"></div><div class="search">${ic('search')}<input id="lq" placeholder="Cari log…"></div><div id="ll"><div class="empty">Memuat…</div></div><div id="lm"></div>`, 'more');
  const chips = () => paint('#lc', cats.map((c) => `<button class="chip ${c === cat ? 'on' : ''}" data-a="lcat" data-c="${c}">${c}</button>`).join(''));
  const load = async (reset) => {
    if (reset) { page = 1; rows = []; chips(); paint('#ll', '<div class="empty">Memuat…</div>'); }
    try { const r = await api('logs' + qs({ cat, q, page })); total = r.total; rows = rows.concat(r.rows);
      paint('#ll', rows.length ? rows.map((e) => `<div class="card" style="margin-bottom:8px"><div class="row"><b>${esc(e.title)}</b><small style="color:var(--mut)">${dtt(e.t)}</small></div><small style="color:var(--mut);word-break:break-word">${esc(e.text)}</small>${e.actor && e.actor.name ? `<div style="font-size:12px;color:var(--pu);margin-top:4px">${esc(e.actor.name)}</div>` : ''}</div>`).join('') : '<div class="empty">Tidak ada log</div>');
      paint('#lm', rows.length < total ? '<button class="btn ghost" data-a="lmore">Muat lagi</button>' : ''); } catch (e) { paint('#ll', errBox(e)); }
  };
  S._lcat = (c) => { cat = c; load(true); }; S._lmore = () => { page++; load(); };
  let tm; $('#lq').oninput = (e) => { clearTimeout(tm); tm = setTimeout(() => { q = e.target.value.trim(); load(true); }, 350); };
  chips(); load(true);
};

S.coin = () => {
  mount(`${hdrBack('Koin donasi', 'ADMIN')}<span class="lbl" style="margin-top:0">License pemain</span><input class="inp" id="cl" placeholder="license:xxxxxxxx…"><div style="height:10px"></div><button class="btn" id="cs">Cek saldo</button><div id="cr"></div>`, 'more');
  const check = async () => {
    const l = $('#cl').value.trim();
    try {
      const r = await api('coin' + qs({ license: l }));
      paint('#cr', `<div class="card" style="margin-top:16px"><div class="kv"><span>Saldo</span><span style="color:var(--gr);font-weight:700">${r.bal} CR</span></div><div class="kv"><span>Status</span><span>${r.locked ? '<b style="color:var(--rd)">TERKUNCI (data dimanipulasi)</b>' : 'Normal'}</span></div></div>
        ${lv() >= 3 ? `<span class="lbl">Ubah saldo</span><select id="cm" class="inp"><option value="add">Tambah</option><option value="rem">Kurangi</option><option value="set">Set saldo</option></select><div style="height:8px"></div><input class="inp" id="ca" type="number" min="0" placeholder="Jumlah"><div style="height:8px"></div><input class="inp" id="cn" placeholder="Alasan (wajib)"><div style="height:12px"></div><button class="btn" id="cg">Simpan</button>` : ''}`);
      const g = $('#cg'); if (g) g.onclick = async () => { g.disabled = true; try { const o = await api('coin_set', { license: l, mode: $('#cm').value, amt: $('#ca').value, reason: $('#cn').value }); toast(o.msg || 'Tersimpan'); check(); } catch (e) { toast(e.message, true); g.disabled = false; } };
    } catch (e) { paint('#cr', '<div style="height:12px"></div>' + errBox(e)); }
  };
  $('#cs').onclick = check;
};

// ---------- aksi (delegasi klik) ----------
const A = {
  back, logout,
  tab: (el) => go(el.dataset.r),
  openPlayer: (el) => go('player', { id: el.dataset.id }),
  openReport: (el) => go('report', { id: el.dataset.id }),
  ptab: (el) => { state.ptab = el.dataset.t; $('#c1').className = 'chip' + (state.ptab === 'online' ? ' on' : ''); $('#c2').className = 'chip' + (state.ptab === 'staff' ? ' on' : ''); S._pdraw && S._pdraw(); },
  rtab: (el) => { state.rtab = el.dataset.t; S._rdraw && S._rdraw(); },
  qHeal: () => pickPlayer('Heal siapa?', (p) => quick('heal', p)),
  qRevive: () => pickPlayer('Revive siapa?', (p) => quick('revive', p)),
  qBan: () => pickPlayer('Ban siapa?', (p) => modSheet('ban', p)),
  qKick: () => pickPlayer('Kick siapa?', (p) => modSheet('kick', p)),
  qMsg: () => { state.msg = { mode: 'personal', to: null }; go('msg'); },
  qBroadcast: () => { state.msg = { mode: 'all', to: null }; go('msg'); },
  goMsg: () => A.qMsg(),
  goBans: () => go('bans'), goShield: () => go('shield'), goLogs: () => go('logs'), goCoin: () => go('coin'),
  pHeal: () => quick('heal', { id: S._pctx.id }), pRevive: () => quick('revive', { id: S._pctx.id }), pFreeze: () => quick('freeze', { id: S._pctx.id }),
  pMsg: () => { const p = S._pctx.get(); state.msg = { mode: 'personal', to: p ? { id: p.id, ic: p.ic, name: p.name } : null }; go('msg'); },
  pKick: () => { const p = S._pctx.get(); if (p) modSheet('kick', p); },
  pBan: () => { const p = S._pctx.get(); if (p) modSheet('ban', p); },
  pInv: async () => {
    const bg = sheet('<h3>Inventory</h3><div class="empty">Memuat…</div>');
    try { const r = await api('inventory' + qs({ id: S._pctx.id })); bg.querySelector('.sheet').innerHTML = `<h3>Inventory ${esc(r.ic)}</h3>${r.items.length ? r.items.map((i) => `<div class="kv"><span>${esc(i.label)}</span><span>×${i.count}</span></div>`).join('') : '<div class="empty">Kosong</div>'}`; }
    catch (e) { bg.querySelector('.sheet').innerHTML = '<h3>Inventory</h3>' + errBox(e); }
  },
  mmode: (el) => { state.msg.mode = el.dataset.m; S.msg(); },
  mpick: () => pickPlayer('Pilih penerima', (p) => { state.msg.to = { id: p.id, ic: p.ic, name: p.name }; S.msg(); }),
  mtpl: (el) => { const t = $('#mt'); t.value = S._tpl[el.dataset.k]; t.dispatchEvent(new Event('input')); },
  rPlayer: (el) => go('player', { id: el.dataset.pid }),
  rClose: async (el) => { if (!confirm('Tutup report ini?')) return; try { const r = await api('report_close', { id: el.dataset.id }); toast(r.msg); back(); } catch (e) { toast(e.message, true); } },
  tier: (el) => S._tier(el.dataset.id),
  bmore: () => S._bmore(),
  stab: (el) => S._stab(el.dataset.t),
  lcat: (el) => S._lcat(el.dataset.c), lmore: () => S._lmore(),
  banDetail: async (el) => {
    const bg = sheet('<h3>Detail ban</h3><div class="empty">Memuat…</div>');
    try {
      const r = await api('ban' + qs({ id: el.dataset.id })), b = r.ban, box = bg.querySelector('.sheet');
      box.innerHTML = `<h3>${esc(b.name)} <small style="color:var(--mut)">#${esc(b.id)}</small></h3>
        <div class="kv"><span>Alasan</span><span>${esc(b.reason)}</span></div><div class="kv"><span>Oleh</span><span>${esc(b.by)}</span></div><div class="kv"><span>Sumber</span><span>${esc(b.kind)}</span></div>
        <div class="kv"><span>Dibuat</span><span>${dtt(b.created)}</span></div><div class="kv"><span>Berakhir</span><span>${b.permanent ? 'Permanen' : dtt(b.expires)}</span></div>
        <div class="kv"><span>License</span><span class="mono">${esc(b.license || '-')}</span></div>
        ${b.detection ? `<div class="kv"><span>Deteksi</span><span>${esc(b.detection.label)}<br><small style="color:var(--mut)">${esc(b.detection.detail || '')}</small></span></div>` : ''}
        ${(r.events || []).length ? `<h3>Riwayat deteksi</h3>${r.events.slice(0, 5).map((e) => `<div class="kv"><span>${esc(e.label)}</span><span>${dtt(e.t)}</span></div>`).join('')}` : ''}
        ${lv() >= 3 ? `<span class="lbl">Unban (alasan wajib)</span><input class="inp" id="ur" maxlength="150" placeholder="Alasan unban"><div style="height:12px"></div><button class="btn red" id="ug">Unban player</button>` : ''}`;
      const g = $('#ug', bg); if (g) g.onclick = async () => { g.disabled = true; try { const o = await api('unban', { id: b.id, reason: $('#ur', bg).value }); toast(o.msg); bg.remove(); S.bans(); } catch (e) { toast(e.message, true); g.disabled = false; } };
    } catch (e) { bg.querySelector('.sheet').innerHTML = '<h3>Detail ban</h3>' + errBox(e); }
  },
};
document.addEventListener('click', (e) => { const el = e.target.closest('[data-a]'); if (el && A[el.dataset.a]) A[el.dataset.a](el, e); });

if (state.token && state.user) { state.stack = [{ r: 'home', p: {} }]; api('me').then((r) => { state.user = r.user; LS.set('ca_user', JSON.stringify(r.user)); }).catch(() => {}); }
else state.stack = [{ r: 'login', p: {} }];
render();
})();
