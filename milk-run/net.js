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

/* ---------- challenge links ---------- */
/* a run is packed and scrambled here before it leaves. The link carries the only key, in the part after #, which browsers never send.
   So the database holds something nobody can read, and only people with the link can open the run. */
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }, un64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), flow = async (u, s) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(s)).arrayBuffer());
MR.link = { async make(o) { let u = new TextEncoder().encode(JSON.stringify(o)), z = 0; if (typeof CompressionStream !== 'undefined') try { u = await flow(u, new CompressionStream('gzip')); z = 1; } catch {} const raw = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), id = b64(crypto.getRandomValues(new Uint8Array(12))), k = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']), e = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, u)), all = new Uint8Array(13 + e.length); all[0] = z; all.set(iv, 1); all.set(e, 13); await call('mr_ghost_put', { p_id: id, p_body: b64(all), p_key: mine() }); return location.origin + location.pathname + '#g=' + id + '.' + b64(raw); },
  async open(hash) { const m = /^#g=([\w-]{16})\.([\w-]{22})$/.exec(hash); if (!m) return null; const body = await call('mr_ghost_get', { p_id: m[1] }); if (!body) throw Error('gone'); const all = un64(body), k = await crypto.subtle.importKey('raw', un64(m[2]), 'AES-GCM', false, ['decrypt']); let u = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(1, 13) }, k, all.slice(13))); if (all[0]) u = await flow(u, new DecompressionStream('gzip')); return JSON.parse(new TextDecoder().decode(u)); } };

/* ---------- everyone in town ---------- */
/* each car tells everyone else where it is, ten times a second, through two free public relays.
   Anyone can talk on them, so nothing that comes in is trusted. */
const RELAYS = window.__relays || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'], BASE = 'milk-run-v3/mht/', MAX = 16;
let lib = null; const load = () => lib = lib || new Promise((y, n) => { const s = document.createElement('script'); s.src = 'mqtt.min.js'; s.onload = y; s.onerror = () => { lib = null; n(Error('relay')); }; document.head.append(s); });
const num = (v, lo, hi) => typeof v === 'number' && v >= lo && v <= hi, clean = s => String(s).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14);
/* the extras: shared traffic, crashes into it, and whatever game is on */
const ID = /^[a-z0-9]{1,12}$/, nums = (a, n, lo, hi) => Array.isArray(a) && a.length <= n && a.every(v => num(v, lo, hi));
const game = g => { if (!Array.isArray(g) || !num(g[0], 1, 1e6) || !ID.test(g[1]) || !num(g[4], 0, 1e7) || !g[3] || typeof g[3] !== 'object') return null; const d = g[3]; if (g[2] === 't') { if (!ID.test(d.it) || !num(d.since, 0, 1e7)) return null; const tot = {}; for (const k of Object.keys(d.tot || {}).slice(0, MAX + 4)) if (ID.test(k) && num(d.tot[k], 0, 1e7)) tot[k] = d.tot[k]; return { v: g[0], by: g[1], k: 't', d: { it: d.it, since: d.since, tot }, e: g[4] }; } if (g[2] === 'r') return [d.x, d.z, d.sx, d.sz].every(v => num(v, -1000, 1000)) ? { v: g[0], by: g[1], k: 'r', d: { x: d.x, z: d.z, sx: d.sx, sz: d.sz }, e: g[4] } : null; return g[2] === 'x' ? { v: g[0], by: g[1], k: 'x', d: {}, e: g[4] } : null; };
MR.room = heard => { const me = Math.random().toString(36).slice(2, 12), seen = new Map(); let links = [], shut = false, n = 0;
  load().then(() => { if (shut) return; links = RELAYS.map(url => { const c = mqtt.connect(url, { clientId: 'milk' + me + Math.random().toString(36).slice(2, 6), keepalive: 20, reconnectPeriod: 3000, connectTimeout: 8000 }); c.on('connect', () => c.subscribe(BASE + '+')); c.on('error', () => {});
    c.on('message', (topic, data) => { const id = topic.slice(BASE.length); if (id === me || !/^[a-z0-9]{1,12}$/.test(id) || data.length > 2200) return; let m; try { m = JSON.parse(data.toString()); } catch { return; } if (!m || !num(m.n, 0, 1e9)) return;
      let o = seen.get(id); if (o && m.n <= o.n) return; if (m.bye) { if (o) { seen.delete(id); heard && heard(); } return; } const s = m.s, c2 = m.c; if (!Array.isArray(s) || s.length !== 8 || !s.every(v => num(v, -1000, 1000)) || !c2 || !MR.BODY[c2[0]] || !/^#[0-9a-f]{6}$/i.test(c2[1])) return;
      if (!o) { if (seen.size >= MAX) return; seen.set(id, o = { id, fresh: true }); } const nw = !o.at; Object.assign(o, { n: m.n, at: performance.now(), s, who: clean(m.w || 'Someone') || 'Someone', body: c2[0], color: c2[1], plate: String(c2[2] || '').replace(/[^A-Z0-9 -]/gi, '').slice(0, 8), milk: num(m.m, 0, 99) ? m.m | 0 : 0, honk: num(m.k, 0, 1e6) ? m.k | 0 : 0, join: num(m.j, 0, 1e13) ? m.j : 1e13, sig: num(m.q, 0, 1e10) ? m.q : -1, idle: !!m.p, game: game(m.g), race: nums(m.R, 3, 0, 1e7) ? m.R : null, hits: Array.isArray(m.H) ? m.H.slice(0, 8).filter(h => nums(h, 6, -1e7, 1e7) && h.length === 6) : [] }); o.cops = nums(m.K, 21, -1000, 1000) ? m.K : []; if (nums(m.T, 256, -1e7, 1e7)) { o.T = m.T; o.Tn = m.n; } if (nw) heard && heard(); });
    return c; }); }).catch(() => {});
  const sweep = setInterval(() => { const t = performance.now(); let gone = false; for (const [id, o] of seen) if (t - o.at > 7000) { seen.delete(id); gone = true; } if (gone) heard && heard(); }, 1000);
  const put = o => { const t = JSON.stringify({ n: ++n, ...o }); for (const c of links) if (c.connected) c.publish(BASE + me, t); };
  return { me, seen, up: () => links.some(c => c.connected), send: put, bye: () => put({ bye: 1 }), close() { if (shut) return; put({ bye: 1 }); shut = true; clearInterval(sweep); seen.clear(); const l = links; setTimeout(() => l.forEach(c => c.end(true)), 400); } }; };
})();
