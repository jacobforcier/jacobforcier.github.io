/* Milk Run, online: the public leaderboard, and seeing each other in free drive.
   Nothing here ever sends an address or a real route: only a name you type, your car, and numbers about the run. */
'use strict';
(() => {
/* ---------- leaderboard ---------- */
/* this key is meant to be public; the database only accepts checked runs through these three functions */
const API = 'https://jkgsytjstauxstiabhwz.supabase.co/rest/v1/rpc/', PUB = 'sb_publishable_8tMMA62gAvl-WVYMpUx8xA_neqW2WTR';
const mine = () => { let k = null; try { k = localStorage.getItem('milkrun-key'); if (!k) { k = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem('milkrun-key', k); } } catch { k = 'nostoragenostorage'; } return k; };
const call = async (fn, body) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 12000); try { const r = await fetch(API + fn, { method: 'POST', headers: { apikey: PUB, 'content-type': 'application/json' }, body: JSON.stringify(body), signal: c.signal }); if (!r.ok) throw Error('HTTP ' + r.status); return await r.json(); } finally { clearTimeout(t); } };
MR.board = { get: () => call('mr_board', { p_key: mine() }), post: p => call('mr_post', { p, p_key: mine() }), remove: id => call('mr_remove', { p_id: id, p_key: mine() }) };

/* ---------- everyone in town ---------- */
/* each car tells everyone else where it is, ten times a second, through two free public relays.
   Anyone can talk on them, so nothing that comes in is trusted. */
const RELAYS = window.__relays || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'], BASE = 'milk-run-v1/creamery-corners/', MAX = 16;
let lib = null; const load = () => lib = lib || new Promise((y, n) => { const s = document.createElement('script'); s.src = 'mqtt.min.js'; s.onload = y; s.onerror = () => { lib = null; n(Error('relay')); }; document.head.append(s); });
const num = (v, lo, hi) => typeof v === 'number' && v >= lo && v <= hi, clean = s => String(s).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14);
MR.room = heard => { const me = Math.random().toString(36).slice(2, 12), seen = new Map(); let links = [], shut = false, n = 0;
  load().then(() => { if (shut) return; links = RELAYS.map(url => { const c = mqtt.connect(url, { clientId: 'milk' + me + Math.random().toString(36).slice(2, 6), keepalive: 20, reconnectPeriod: 3000, connectTimeout: 8000 }); c.on('connect', () => c.subscribe(BASE + '+')); c.on('error', () => {});
    c.on('message', (topic, data) => { const id = topic.slice(BASE.length); if (id === me || !/^[a-z0-9]{1,12}$/.test(id) || data.length > 600) return; let m; try { m = JSON.parse(data.toString()); } catch { return; } if (!m || !num(m.n, 0, 1e9)) return;
      let o = seen.get(id); if (o && m.n <= o.n) return; if (m.bye) { if (o) { seen.delete(id); heard && heard(); } return; } const s = m.s, c2 = m.c; if (!Array.isArray(s) || s.length !== 8 || !s.every(v => num(v, -1000, 1000)) || !c2 || !MR.BODY[c2[0]] || !/^#[0-9a-f]{6}$/i.test(c2[1])) return;
      if (!o) { if (seen.size >= MAX) return; seen.set(id, o = { id, fresh: true }); } const nw = !o.at; Object.assign(o, { n: m.n, at: performance.now(), s, who: clean(m.w || 'Someone') || 'Someone', body: c2[0], color: c2[1], plate: String(c2[2] || '').replace(/[^A-Z0-9 -]/gi, '').slice(0, 8), milk: num(m.m, 0, 99) ? m.m | 0 : 0, honk: num(m.k, 0, 1e6) ? m.k | 0 : 0 }); if (nw) heard && heard(); });
    return c; }); }).catch(() => {});
  const sweep = setInterval(() => { const t = performance.now(); let gone = false; for (const [id, o] of seen) if (t - o.at > 7000) { seen.delete(id); gone = true; } if (gone) heard && heard(); }, 1000);
  const put = o => { const t = JSON.stringify({ n: ++n, ...o }); for (const c of links) if (c.connected) c.publish(BASE + me, t); };
  return { seen, up: () => links.some(c => c.connected), send: put, bye: () => put({ bye: 1 }), close() { if (shut) return; put({ bye: 1 }); shut = true; clearInterval(sweep); seen.clear(); const l = links; setTimeout(() => l.forEach(c => c.end(true)), 400); } }; };
})();
