// Backend Culture Admin (Netlify Function).
// Aplikasi -> fungsi ini -> API nxr_admin di server FiveM. Secret FiveM TIDAK PERNAH ada di aplikasi.
const crypto = require('crypto');

const { FIVEM_URL = '', FIVEM_SECRET = '', JWT_SECRET = '', ADMINS = '[]', DONATION_URL = '', SERVER_NAME = 'CR ROLEPLAY' } = process.env;

// Level minimum per fitur (samakan dengan Config.Perms di nxr_admin)
const NEED = {
  overview: 1, players: 1, player: 1, heal: 1, revive: 1, freeze: 1, kick: 1, message: 1,
  reports: 1, report: 1, report_reply: 1, report_close: 1,
  inventory: 2, ban_player: 2, bans: 2, ban: 2, logs: 2, shield_events: 2, coin: 2,
  unban: 3, shield: 3, coin_set: 3,
};
const POST_ONLY = new Set(['heal', 'revive', 'freeze', 'kick', 'ban_player', 'message', 'report_reply', 'report_close', 'unban', 'coin_set']);

const TIERS = [
  { id: 'supporter', name: 'Supporter', price: 50000, perks: 'Badge Discord • Role supporter', icon: 'heart' },
  { id: 'vip', name: 'VIP Citizen', price: 150000, perks: 'Antrean prioritas • Badge VIP', icon: 'crown' },
  { id: 'elite', name: 'CR Elite', price: 300000, perks: 'Semua benefit VIP • Pelat spesial', icon: 'gem' },
];

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};
const reply = (code, body) => ({ statusCode: code, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, body: JSON.stringify(body) });

// ---------- JWT HS256 (tanpa dependency) ----------
const b64 = (b) => Buffer.from(b).toString('base64url');
function sign(payload) {
  const h = b64(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const p = b64(JSON.stringify(payload));
  const s = crypto.createHmac('sha256', JWT_SECRET).update(h + '.' + p).digest('base64url');
  return `${h}.${p}.${s}`;
}
function verify(token) {
  const [h, p, s] = String(token || '').split('.');
  if (!h || !p || !s) return null;
  const good = crypto.createHmac('sha256', JWT_SECRET).update(h + '.' + p).digest('base64url');
  const a = Buffer.from(s), b = Buffer.from(good);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const d = JSON.parse(Buffer.from(p, 'base64url').toString());
    return d.exp > Date.now() / 1000 ? d : null;
  } catch { return null; }
}

// ---------- login (rate limit sederhana per IP) ----------
const tries = new Map();
function limited(ip) {
  const now = Date.now();
  const t = (tries.get(ip) || []).filter((x) => now - x < 10 * 60 * 1000);
  tries.set(ip, t);
  return t.length >= 8;
}
function findAdmin(u, p) {
  let list = [];
  try { list = JSON.parse(ADMINS); } catch { return null; }
  const a = list.find((x) => String(x.u).toLowerCase() === String(u || '').toLowerCase());
  // hash dihitung juga bila user tidak ada, supaya waktu respons sama
  const salt = a ? a.salt : 'x'.repeat(16);
  const h = crypto.scryptSync(String(p || ''), salt, 32);
  if (!a) return null;
  const want = Buffer.from(a.hash, 'hex');
  return want.length === h.length && crypto.timingSafeEqual(want, h) ? a : null;
}

// ---------- panggilan ke server FiveM ----------
async function fv(path, { method = 'GET', params = {}, actor } = {}) {
  if (!FIVEM_URL || !FIVEM_SECRET) return { ok: false, error: 'FIVEM_URL / FIVEM_SECRET belum diisi di Netlify' };
  const base = FIVEM_URL.replace(/\/$/, '') + '/' + path;
  const data = { ...params };
  if (actor) data.actor = actor;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8000);
  try {
    let res;
    if (method === 'GET') {
      const qs = new URLSearchParams(Object.entries(data).filter(([, v]) => v !== undefined && v !== '')).toString();
      res = await fetch(base + (qs ? '?' + qs : ''), { headers: { 'X-Secret': FIVEM_SECRET }, signal: ctl.signal });
    } else {
      res = await fetch(base, { method: 'POST', headers: { 'X-Secret': FIVEM_SECRET, 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal: ctl.signal });
    }
    const txt = await res.text();
    try { return JSON.parse(txt); } catch { return { ok: false, error: 'Respon server FiveM tidak valid' }; }
  } catch (e) {
    return { ok: false, error: e.name === 'AbortError' ? 'Server FiveM tidak merespon (timeout)' : 'Server FiveM tidak bisa dihubungi' };
  } finally { clearTimeout(timer); }
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: CORS, body: '' };
  if (!JWT_SECRET || JWT_SECRET.length < 24) return reply(500, { ok: false, error: 'JWT_SECRET belum diisi (min 24 karakter)' });

  const route = (event.path || '').replace(/^.*?\/api\//, '').replace(/\/+$/, '');
  const q = event.queryStringParameters || {};
  let body = {};
  if (event.body) { try { body = JSON.parse(event.body); } catch { return reply(400, { ok: false, error: 'Body bukan JSON' }); } }
  const ip = (event.headers['x-nf-client-connection-ip'] || event.headers['x-forwarded-for'] || '?').split(',')[0].trim();

  // ---- publik ----
  if (route === 'donation/tiers') return reply(200, { ok: true, tiers: TIERS, url: DONATION_URL, server: SERVER_NAME });
  if (route === 'login') {
    if (event.httpMethod !== 'POST') return reply(405, { ok: false, error: 'Gunakan POST' });
    if (limited(ip)) return reply(429, { ok: false, error: 'Terlalu banyak percobaan, coba lagi 10 menit lagi' });
    const a = findAdmin(body.u, body.p);
    if (!a) { tries.get(ip).push(Date.now()); return reply(401, { ok: false, error: 'Username atau password salah' }); }
    const user = { u: a.u, name: a.name || a.u, level: Number(a.level) || 1 };
    console.log(`[login] ${user.name} (lv ${user.level}) dari ${ip}`);
    return reply(200, { ok: true, token: sign({ ...user, exp: Math.floor(Date.now() / 1000) + 12 * 3600 }), user: { ...user, server: SERVER_NAME } });
  }

  // ---- wajib login ----
  const me = verify((event.headers.authorization || event.headers.Authorization || '').replace(/^Bearer\s+/i, ''));
  if (!me) return reply(401, { ok: false, error: 'Belum login / sesi habis' });
  if (route === 'me') return reply(200, { ok: true, user: { u: me.u, name: me.name, level: me.level, server: SERVER_NAME } });

  if (route === 'overview') {
    const t0 = Date.now();
    const status = await fv('status');
    const latency = Date.now() - t0;
    if (!status.ok) return reply(502, { ok: false, error: status.error || 'Server FiveM offline' });
    const rep = await fv('reports');
    return reply(200, {
      ok: true, latency, server: SERVER_NAME, status,
      reports: rep.ok ? { aktif: rep.aktif.slice(0, 20) } : { aktif: [], error: rep.error },
    });
  }

  if (!(route in NEED)) return reply(404, { ok: false, error: 'Endpoint tidak ada' });
  if (me.level < NEED[route]) return reply(403, { ok: false, error: `Butuh level ${NEED[route]} (levelmu ${me.level})` });
  const isPost = POST_ONLY.has(route);
  if (isPost && event.httpMethod !== 'POST') return reply(405, { ok: false, error: 'Gunakan POST' });

  // parameter yang boleh diteruskan (whitelist)
  const ALLOW = ['id', 'q', 'page', 'cat', 'license', 'reason', 'hours', 'text', 'mode', 'amt'];
  const params = {};
  for (const k of ALLOW) {
    const v = isPost ? body[k] : q[k];
    if (v !== undefined && v !== null) params[k] = String(v).slice(0, 300);
  }
  if (route === 'ban_player' && me.level < 2) return reply(403, { ok: false, error: 'Tidak diizinkan' });

  const out = await fv(route, { method: isPost ? 'POST' : 'GET', params, actor: isPost ? me.name : undefined });
  if (isPost) console.log(`[aksi] ${me.name} -> ${route} ${JSON.stringify({ id: params.id, reason: params.reason })} => ${out.ok === false ? 'GAGAL ' + out.error : 'ok'}`);
  return reply(out.ok === false ? 400 : 200, out);
};
