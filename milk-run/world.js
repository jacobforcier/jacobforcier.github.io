/* Milk Run, part 1: fetch real streets and turn them into a 3D world.
   Units are metres. x is east, z is south, y is up. */
'use strict';
const MR = {};
(() => {
const T = THREE;
const MAX_KM = 20;

/* ---------- small helpers ---------- */
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const hashStr = s => { let h = 7; for (const c of s) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return h; };
MR.rng = rng; MR.clamp = clamp;

async function getJSON(url, opt = {}, ms = 20000) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
  try { const r = await fetch(url, { ...opt, signal: ac.signal }); if (!r.ok) throw Error('HTTP ' + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}

/* ---------- search ---------- */
const nice = (name, rest) => ({ name: name.slice(0, 60), rest: rest.filter(Boolean).join(', ') });
async function nominatim(q, near) {
  let u = 'https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&q=' + encodeURIComponent(q);
  if (near) u += `&viewbox=${near.lon - .25},${near.lat + .2},${near.lon + .25},${near.lat - .2}`;
  return (await getJSON(u)).map(r => {
    const a = r.address || {}, st = [a.house_number, a.road].filter(Boolean).join(' ');
    const town = a.city || a.town || a.village || a.hamlet;
    return { lat: +r.lat, lon: +r.lon, ...nice(r.name || st || r.display_name.split(',')[0], [r.name ? st : '', town, a.state]) };
  });
}
async function photon(q, near) {
  let u = 'https://photon.komoot.io/api/?limit=6&q=' + encodeURIComponent(q);
  if (near) u += `&lat=${near.lat}&lon=${near.lon}&zoom=12`;
  return (await getJSON(u)).features.map(f => {
    const p = f.properties, st = [p.housenumber, p.street].filter(Boolean).join(' ');
    return { lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], ...nice(p.name || st || p.city || 'Spot', [p.name ? st : '', p.city || p.county, p.state]) };
  });
}
MR.search = async (q, near) => {
  const m = q.match(/^\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*$/);
  if (m) return [{ lat: +m[1], lon: +m[2], name: 'Dropped pin', rest: q }];
  const order = /^\s*\d/.test(q) ? [nominatim, photon] : [photon, nominatim];
  let err;
  for (const f of order) try { const r = await f(q, near); if (r.length) return r; } catch (e) { err = e; }
  if (err) throw err;
  return [];
};

/* ---------- download a route and everything beside it ---------- */
const havKm = (a, b) => { const k = Math.PI / 180, x = (b.lon - a.lon) * k * Math.cos((a.lat + b.lat) / 2 * k), y = (b.lat - a.lat) * k; return Math.hypot(x, y) * 6371; };
MR.havKm = havKm;
async function fetchRoute(a, b) {
  const path = `/route/v1/driving/${a.lon.toFixed(6)},${a.lat.toFixed(6)};${b.lon.toFixed(6)},${b.lat.toFixed(6)}?overview=full&geometries=geojson&steps=true`;
  let j, err;
  for (const h of ['https://router.project-osrm.org', 'https://routing.openstreetmap.de/routed-car']) try { j = await getJSON(h + path); break; } catch (e) { err = e; }
  if (!j) throw Error('The free directions service didn’t answer. Try again in a minute.');
  if (!j.routes || !j.routes.length) throw Error('There’s no driving route between those two places.');
  const r = j.routes[0];
  return { coords: r.geometry.coordinates, duration: r.duration, distance: r.distance,
    steps: r.legs[0].steps.map(s => ({ name: s.name || s.ref || '', d: s.distance, type: s.maneuver.type, mod: s.maneuver.modifier || 'straight' })) };
}
function thin(coords, tol) { // Douglas-Peucker, degrees
  const keep = new Set([0, coords.length - 1]), st = [[0, coords.length - 1]], cx = Math.cos(coords[0][1] * Math.PI / 180);
  while (st.length) { const [i, j] = st.pop(); let m = 0, k = -1; const A = coords[i], B = coords[j], dx = (B[0] - A[0]) * cx, dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1e-9;
    for (let n = i + 1; n < j; n++) { const px = (coords[n][0] - A[0]) * cx, py = coords[n][1] - A[1], t = clamp((px * dx + py * dy) / L / L, 0, 1), d = Math.hypot(px - t * dx, py - t * dy); if (d > m) { m = d; k = n; } }
    if (m > tol) { keep.add(k); st.push([i, k], [k, j]); } }
  return [...keep].sort((a, b) => a - b).map(i => coords[i]);
}
async function fetchOSM(coords) {
  let tol = .00012, l = thin(coords, tol); while (l.length > 110) l = thin(coords, tol *= 1.5);
  const L = l.map(c => c[1].toFixed(5) + ',' + c[0].toFixed(5)).join(',');
  const q = `[out:json][timeout:45];
way[highway~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$"](around:230,${L});out geom;
way[building](around:95,${L});out geom;
(way[natural~"^(water|wood)$"](around:160,${L});way[landuse~"^(forest|cemetery|recreation_ground)$"](around:160,${L});way[leisure~"^(park|pitch|golf_course)$"](around:160,${L});way[amenity=parking](around:90,${L});relation[natural=water](around:160,${L}););out geom;
(node[highway~"^(traffic_signals|stop)$"](around:25,${L});node[name][shop](around:70,${L});node[name][amenity~"^(restaurant|fast_food|cafe|bank|fuel|pharmacy|pub|bar|school|library|place_of_worship|ice_cream)$"](around:70,${L}););out;`;
  let err;
  for (const h of ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter']) try {
    const j = await getJSON(h, { method: 'POST', body: new URLSearchParams({ data: q }) }, 50000);
    if (j.elements && j.elements.some(e => e.tags && e.tags.highway)) return j.elements;
    err = Error(j.remark || 'empty');
  } catch (e) { err = e; }
  throw err;
}
/* ---------- streets and buildings from OpenFreeMap vector tiles ---------- */
function readTile(buf) { // just enough of the Mapbox Vector Tile format
  const B = new Uint8Array(buf), V = new DataView(buf), td = new TextDecoder(), zz = n => (n >>> 1) ^ -(n & 1);
  const vi = o => { let r = 0, m = 1, b; do { b = B[o.p++]; r += (b & 127) * m; m *= 128; } while (b & 128); return r; };
  const each = (p, e, f) => { const o = { p }; while (o.p < e) { const k = vi(o), t = k & 7; let a, z; if (t === 0) a = vi(o); else if (t === 2) { const l = vi(o); a = o.p; z = o.p += l; } else { a = o.p; o.p += t === 1 ? 8 : 4; } f(k >>> 3, a, z); } };
  const out = {};
  each(0, B.length, (f, a, z) => { if (f !== 3) return; let name, ext = 4096; const keys = [], vals = [], fs = [];
    each(a, z, (f, a, z) => { if (f === 1) name = td.decode(B.subarray(a, z)); else if (f === 2) fs.push([a, z]); else if (f === 3) keys.push(td.decode(B.subarray(a, z))); else if (f === 5) ext = a; else if (f === 4) each(a, z, (f, a, z) => vals.push(f === 1 ? td.decode(B.subarray(a, z)) : f === 2 ? V.getFloat32(a, true) : f === 3 ? V.getFloat64(a, true) : f === 6 ? (a % 2 ? -(a + 1) / 2 : a / 2) : f === 7 ? !!a : a)); });
    out[name] = fs.map(([a, z]) => { const t = {}, g = []; let type = 0; each(a, z, (f, a, z) => { if (f === 3) type = a; else if (f === 2) { const o = { p: a }; while (o.p < z) { const k = keys[vi(o)]; t[k] = vals[vi(o)]; } } else if (f === 4) { const o = { p: a }; let x = 0, y = 0, c; while (o.p < z) { const h = vi(o), id = h & 7; for (let n = h >>> 3; n--;) { if (id === 7) { if (c) c.push(c[0].slice()); continue; } x += zz(vi(o)); y += zz(vi(o)); if (id === 1) g.push(c = []); c.push([x * 4096 / ext, y * 4096 / ext]); } } } }); return { t, g, type }; }); });
  return out;
}
const clipSeg = (a, b) => { let t0 = 0, t1 = 1; const dx = b[0] - a[0], dy = b[1] - a[1]; for (const [p, q] of [[-dx, a[0]], [dx, 4096 - a[0]], [-dy, a[1]], [dy, 4096 - a[1]]]) { if (!p) { if (q < 0) return null; continue; } const r = q / p; if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; } } return [[a[0] + dx * t0, a[1] + dy * t0], [a[0] + dx * t1, a[1] + dy * t1]]; };
const POI = /^(shop|grocery|restaurant|fast_food|cafe|bank|fuel|pharmacy|bar|beer|school|college|library|place_of_worship|ice_cream|clothing_store|hospital|post|town_hall|fire_station|bakery|cinema|museum|alcohol_shop|stadium|car|lodging)$/;
async function fetchTiles(coords) {
  const url = (await getJSON('https://tiles.openfreemap.org/planet')).tiles[0], n = 16384, U = n * 4096, lat0 = coords[0][1] * Math.PI / 180, mpu = 40075016 * Math.cos(lat0) / U;
  const gx = lon => (lon + 180) / 360 * U, gy = lat => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * U; }, ll = ([x, y]) => ({ lon: x / U * 360 - 180, lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * y / U))) * 180 / Math.PI });
  const rt = [], pad = 240 / mpu, need = new Set(), HS = 300 / mpu, near = new Map();
  for (let i = 0; i < coords.length; i++) { const q = [gx(coords[i][0]), gy(coords[i][1])], p = rt.length ? rt[rt.length - 1] : q, k = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) * mpu / 25); for (let j = 1; j <= Math.max(1, k); j++) rt.push([p[0] + (q[0] - p[0]) * j / Math.max(1, k), p[1] + (q[1] - p[1]) * j / Math.max(1, k)]); }
  for (const q of rt) { for (const a of [-1, 1]) for (const b of [-1, 1]) need.add(Math.floor((q[0] + a * pad) / 4096) + '/' + Math.floor((q[1] + b * pad) / 4096)); const k = Math.floor(q[0] / HS) + ',' + Math.floor(q[1] / HS); near.has(k) ? near.get(k).push(q) : near.set(k, [q]); }
  const dist = (x, y) => { let d = 1e9; const i = Math.floor(x / HS), j = Math.floor(y / HS); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const q of near.get(a + ',' + b) || []) d = Math.min(d, (q[0] - x) ** 2 + (q[1] - y) ** 2); return Math.sqrt(d) * mpu; };
  const list = [...need], out = [], names = [], lines = []; let id = 1;
  const work = async () => { while (list.length) { const k = list.pop(), [tx, ty] = k.split('/').map(Number), res = await fetch(url.replace('{z}', 14).replace('{x}', tx).replace('{y}', ty)); if (res.status === 204 || res.status === 404) continue; if (!res.ok) throw Error('HTTP ' + res.status); const buf = await res.arrayBuffer(); if (!buf.byteLength) continue;
    const L = readTile(buf), G = p => [p[0] + tx * 4096, p[1] + ty * 4096], ext = r => { let a = 0; for (let i = 0; i < r.length - 1; i++) a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return a > 0; };
    for (const f of L.transportation || []) { const c = f.t.class; if (f.type !== 2 || !/^(motorway|trunk|primary|secondary|tertiary|minor|service)$/.test(c) || f.t.brunnel === 'tunnel') continue;
      for (const g of f.g) { let cur = null; const push = () => { if (cur && cur.length > 1 && cur.some(q => dist(...q) < 250)) lines.push({ c, t: f.t, p: cur }); cur = null; }; for (let i = 0; i < g.length - 1; i++) { const s = clipSeg(g[i], g[i + 1]); if (!s) { push(); continue; } const a = G(s[0]).map(Math.round), b = G(s[1]).map(Math.round); if (!cur) cur = [a]; if (b[0] !== a[0] || b[1] !== a[1]) cur.push(b); if (s[1][0] !== g[i + 1][0] || s[1][1] !== g[i + 1][1]) push(); } push(); } }
    for (const f of L.transportation_name || []) if (f.type === 2 && (f.t.name || f.t.ref)) for (const g of f.g) for (let i = 0; i < g.length - 1; i++) { const a = G(g[i]), b = G(g[i + 1]); names.push({ x1: a[0], z1: a[1], x2: b[0], z2: b[1], n: f.t.name || f.t.ref }); }
    for (const f of L.building || []) if (f.type === 3 && !f.t.hide_3d) for (const g of f.g) { if (g.length < 4 || !ext(g)) continue; let cx = 0, cy = 0; for (const q of g) { cx += q[0] / g.length; cy += q[1] / g.length; } if (cx < 0 || cy < 0 || cx >= 4096 || cy >= 4096 || dist(cx + tx * 4096, cy + ty * 4096) > 120) continue; const h = f.t.render_height; out.push({ type: 'way', id: id++, tags: { building: 'yes', ...(h > 6 ? { height: '' + h } : {}) }, geometry: g.map(q => ll(G(q))) }); }
    for (const f of L.water || []) if (f.type === 3 && f.t.brunnel !== 'tunnel') out.push({ type: 'poly', tags: { natural: 'water' }, rings: f.g.map(g => g.map(q => ll(G(q)))) });
    for (const f of [...(L.landcover || []), ...(L.landuse || [])]) { const c = f.t.class, tag = c === 'wood' ? { natural: 'wood' } : /^(grass|cemetery|pitch|playground|stadium)$/.test(c) ? { leisure: 'park' } : null; if (tag && f.type === 3) for (const g of f.g) if (g.length > 3 && ext(g)) out.push({ type: 'way', id: id++, tags: tag, geometry: g.map(q => ll(G(q))) }); }
    for (const f of L.poi || []) if (f.type === 1 && f.t.name && POI.test(f.t.class)) { const q = G(f.g[0][0]); if (dist(...q) < 80) out.push({ type: 'node', id: id++, tags: { name: f.t.name, shop: f.t.class }, ...ll(q) }); }
  } };
  await Promise.all([1, 2, 3, 4].map(work)); // their terms allow at most 4 downloads at once
  for (const l of lines) { const i = (l.p.length - 1) >> 1, mx = (l.p[i][0] + l.p[i + 1][0]) / 2, my = (l.p[i][1] + l.p[i + 1][1]) / 2, dx = l.p[i + 1][0] - l.p[i][0], dy = l.p[i + 1][1] - l.p[i][1], dl = Math.hypot(dx, dy) || 1; let best = '', bd = 7 / mpu; if (l.c !== 'service') for (const s of names) { if (Math.min(s.x1, s.x2) > mx + bd || Math.max(s.x1, s.x2) < mx - bd || Math.min(s.z1, s.z2) > my + bd || Math.max(s.z1, s.z2) < my - bd) continue; const par = Math.abs((s.x2 - s.x1) * dx + (s.z2 - s.z1) * dy) / dl / (Math.hypot(s.x2 - s.x1, s.z2 - s.z1) || 1); if (par < .8) continue; const d = segDist(mx, my, s).d; if (d < bd) { bd = d; best = s.n; } }
    out.push({ type: 'way', id: id++, tags: { highway: (l.c === 'minor' ? 'residential' : l.c) + (l.t.ramp && l.c !== 'service' && l.c !== 'minor' ? '_link' : ''), name: best, ...(l.t.oneway ? { oneway: 'yes' } : {}), ...(l.t.brunnel === 'bridge' ? { bridge: 'yes' } : {}) }, nodes: l.p.map(q => q.join()), geometry: l.p.map(ll) }); }
  if (!lines.length) throw Error('empty'); return out;
}
/* lights, stop signs and car parks are only in the slower server; nice to have */
async function fetchExtras(coords) { let tol = .00012, l = thin(coords, tol); while (l.length > 110) l = thin(coords, tol *= 1.5); const L = l.map(c => c[1].toFixed(5) + ',' + c[0].toFixed(5)).join(',');
  const j = await getJSON('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: `[out:json][timeout:12];node[highway~"^(traffic_signals|stop)$"](around:25,${L});out;way[amenity=parking](around:90,${L});out geom;` }) }, 12000); return j.elements || []; }
function loadImg(u) { return new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = no; i.src = u; }); }
async function fetchHills(bb) { // returns sampler(lon,lat) -> metres
  const tx = (lon, n) => (lon + 180) / 360 * n, ty = (lat, n) => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n; };
  let z = 14, n, x0, x1, y0, y1;
  for (; ; z--) { n = 2 ** z; x0 = Math.floor(tx(bb[0], n)); x1 = Math.floor(tx(bb[2], n)); y0 = Math.floor(ty(bb[3], n)); y1 = Math.floor(ty(bb[1], n)); if ((x1 - x0 + 1) * (y1 - y0 + 1) <= 42) break; }
  const W = (x1 - x0 + 1) * 256, H = (y1 - y0 + 1) * 256, E = new Float32Array(W * H), cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d', { willReadFrequently: true }), jobs = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) jobs.push(loadImg(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`).then(im => {
    g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, 256, 256).data;
    for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const k = (j * 256 + i) * 4; E[((y - y0) * 256 + j) * W + (x - x0) * 256 + i] = d[k] * 256 + d[k + 1] + d[k + 2] / 256 - 32768; }
  }));
  await Promise.all(jobs);
  return (lon, lat) => { const u = clamp((tx(lon, n) - x0) * 256 - .5, 0, W - 1.01), v = clamp((ty(lat, n) - y0) * 256 - .5, 0, H - 1.01), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * W + i;
    return (E[k] * (1 - a) + E[k + 1] * a) * (1 - b) + (E[k + W] * (1 - a) + E[k + W + 1] * a) * b; };
}
const proj = (lat0, lon0) => { const kx = 111320 * Math.cos(lat0 * Math.PI / 180), ky = 110540; return { lat0, lon0, kx, ky, x: lon => (lon - lon0) * kx, z: lat => -(lat - lat0) * ky, lon: x => x / kx + lon0, lat: z => -z / ky + lat0 }; };

/* data = everything needed to rebuild the world offline */
MR.download = async (a, b, say) => {
  if (havKm(a, b) > MAX_KM) throw Error('That’s too far for one race. Pick two places within about 12 miles.');
  say('Asking for directions', .1);
  const route = await fetchRoute(a, b);
  if (route.distance > MAX_KM * 1000) throw Error('That drive is over 12 miles. Pick somewhere closer.');
  if (route.distance < 150) throw Error('Those two places are right on top of each other. Pick somewhere a bit farther.');
  say('Downloading every street and building along the way. This can take a few seconds.', .3);
  let osm, note = '', hillFail = false;
  const osmP = Promise.all([fetchTiles(route.coords), fetchExtras(route.coords).catch(() => [])]).then(([a, b]) => a.concat(b)).catch(e => { console.warn('tiles', e); return fetchOSM(route.coords); }).catch(() => null);
  const lons = route.coords.map(c => c[0]), lats = route.coords.map(c => c[1]), pad = .0075;
  const bb = [Math.min(...lons) - pad, Math.min(...lats) - pad, Math.max(...lons) + pad, Math.max(...lats) + pad];
  const hillP = fetchHills(bb).catch(() => { hillFail = true; return () => 0; });
  osm = await osmP; say('Shaping the hills', .7); const hill = await hillP;
  const P = proj((bb[1] + bb[3]) / 2, (bb[0] + bb[2]) / 2);
  if (!osm) { osm = streetsFromRoute(route); note = 'The map server was busy, so this is only your route without side streets. Try again later for the full version.'; }
  else if (hillFail) note = 'The hills didn’t load, so this version is flat.';
  return { a, b, route, osm, grid: makeGrid(P, bb, hill), note };
};
function streetsFromRoute(r) { // fallback: just the drive itself
  const out = []; let i = 0, acc = 0, goal = 0; const C = r.coords;
  const km = (p, q) => havKm({ lon: p[0], lat: p[1] }, { lon: q[0], lat: q[1] }) * 1000;
  for (const s of r.steps) { goal += s.d; const g = [C[i]]; while (i < C.length - 1 && acc < goal - .5) { acc += km(C[i], C[i + 1]); g.push(C[++i]); }
    if (g.length > 1) out.push({ type: 'way', id: out.length, tags: { highway: 'residential', name: s.name }, nodes: g.map((_, k) => 'r' + (i - g.length + 1 + k)), geometry: g.map(c => ({ lon: c[0], lat: c[1] })) }); }
  return out;
}
function makeGrid(P, bb, hill) {
  const x0 = P.x(bb[0]), x1 = P.x(bb[2]), z0 = P.z(bb[3]), z1 = P.z(bb[1]);
  const cell = Math.max(16, Math.sqrt((x1 - x0) * (z1 - z0) / 110000)), nx = Math.ceil((x1 - x0) / cell) + 1, nz = Math.ceil((z1 - z0) / cell) + 1;
  let h = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) h[j * nx + i] = hill(P.lon(x0 + i * cell), P.lat(z0 + j * cell));
  for (let n = 0; n < 2; n++) { const o = h.slice(); for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; o[k] = (h[k] * 4 + (h[k - 1] + h[k + 1] + h[k - nx] + h[k + nx]) * 2 + h[k - nx - 1] + h[k - nx + 1] + h[k + nx - 1] + h[k + nx + 1]) / 16; } h = o; }
  return { lat0: P.lat0, lon0: P.lon0, x0, z0, cell, nx, nz, h };
}

/* ---------- a made-up town in the same format, for playing without a download ---------- */
MR.sampleTown = () => {
  const P = proj(43.2, -71.5), osm = []; let id = 1;
  const ll = ([x, z]) => ({ lon: P.lon(x), lat: P.lat(z) }), nid = p => 'n' + p[0].toFixed(0) + '_' + p[1].toFixed(0);
  const way = (pts, tags) => osm.push({ type: 'way', id: id++, tags, nodes: pts.map(nid), geometry: pts.map(ll) });
  const curve = (a, b, bend, n = 10) => { const o = [], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); for (let i = 0; i <= n; i++) { const t = i / n, s = Math.sin(t * Math.PI) * bend; o.push([a[0] + dx * t - dz / L * s, a[1] + dz * t + dx / L * s]); } return o; };
  const A = [-900, 500], B = [-880, 160], C = [-380, 60], D = [-330, -330], E = [180, -380], F = [420, -380], G = [640, -60], H = [1010, -30];
  const legs = [[curve(A, B, 30), 'residential', 'Clothesline Lane', 25], [curve(B, C, -45), 'tertiary', 'Mill Pond Road', 35], [curve(C, D, 25), 'residential', 'Snowplow Street', 30], [curve(D, E, 30), 'secondary', 'Old Granite Road', 40], [curve(E, F, 0, 2), 'secondary', 'Old Granite Road', 40, 1], [curve(F, G, 50), 'secondary', 'Old Granite Road', 40], [curve(G, H, -12), 'primary', 'Main Street', 35]];
  for (const [p, c, n, m, br] of legs) way(p, { highway: c, name: n, maxspeed: m + ' mph', ...(br ? { bridge: 'yes' } : {}) });
  const side = [[B, [-960, -250], 'Woodpile Road'], [A, [-960, 760], 'Clothesline Lane'], [C, [-60, 220], 'Mill Pond Road'], [D, [-520, -560], 'Snowplow Street'], [D, [-620, -290], 'Old Granite Road'], [E, [140, -640], 'Cannery Street'], [G, [560, 260], 'Firehouse Lane'], [H, [1320, -60], 'Main Street'], [legs[1][0][5], [-560, 420], 'Thimble Court'], [legs[3][0][4], [-60, -640], 'Porch Street'], [legs[6][0][5], [840, -320], 'Library Lane']];
  for (const [a, b, n] of side) way(curve(a, b, 20, 7), { highway: 'residential', name: n });
  const sq = (x, z, w, d) => [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2], [x - w / 2, z - d / 2]];
  way(sq(960, -100, 100, 46), { building: 'retail', name: 'Pantry Barn', shop: 'supermarket' }); way(sq(1000, -62, 130, 26), { amenity: 'parking' });
  way(sq(720, 0, 30, 24), { building: 'retail', name: 'Two Eggs Diner' }); way(sq(800, -95, 26, 30), { building: 'commercial', name: 'Hardware' });
  const river = []; for (let z = -1100; z <= 1100; z += 80) river.push([300 + Math.sin(z / 260) * 45 - 65, z]); for (let z = 1100; z >= -1100; z -= 80) river.push([300 + Math.sin(z / 260) * 45 + 65, z]); river.push(river[0]);
  way(river, { natural: 'water' });
  way([[-800, -300], [-420, -260], [-440, -40], [-820, 40], [-800, -300]], { natural: 'wood' }); way([[-250, -320], [160, -360], [120, -120], [-240, -60], [-250, -320]], { natural: 'wood' });
  for (const p of [D, G]) osm.push({ type: 'node', id: id++, tags: { highway: 'traffic_signals' }, ...{ lat: ll(p).lat, lon: ll(p).lon } });
  for (const p of [B, C]) osm.push({ type: 'node', id: id++, tags: { highway: 'stop' }, lat: ll(p).lat, lon: ll(p).lon });
  const pts = []; for (const l of legs) for (const p of l[0]) if (!pts.length || nid(pts[pts.length - 1]) !== nid(p)) pts.push(p);
  const len = p => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
  const steps = [['depart', 'straight', [0]], ['turn', 'right', [1]], ['turn', 'left', [2]], ['turn', 'right', [3, 4, 5]], ['turn', 'left', [6]], ['arrive', 'right', []]].map(([type, mod, ix]) => ({ type, mod, name: ix.length ? legs[ix[0]][2] : '', d: ix.reduce((s, i) => s + len(legs[i][0]), 0) }));
  const dist = len(pts);
  const hill = (lon, lat) => { const x = P.x(lon), z = P.z(lat), r = Math.exp(-(((x - 300 - Math.sin(z / 260) * 45) / 120) ** 2)); return 60 + 13 * Math.sin(x / 310 + 1) + 9 * Math.cos(z / 240) - r * 13; };
  const bb = [P.lon(-1700), P.lat(1200), P.lon(1900), P.lat(-1200)];
  return { a: { name: 'Clothesline Lane' }, b: { name: 'Pantry Barn' }, route: { coords: pts.map(p => [ll(p).lon, ll(p).lat]), duration: dist / 11.2, distance: dist, steps }, osm, grid: makeGrid(P, bb, hill), note: '' };
};

/* ---------- geometry bucket: merges triangles by map square ---------- */
const CH = 320;
class Bucket {
  constructor(mat, uv) { this.m = new Map(); this.mat = mat; this.uv = uv; }
  at(x, z) { const k = Math.floor(x / CH) + ',' + Math.floor(z / CH); let b = this.m.get(k); if (!b) this.m.set(k, b = { p: [], c: [], u: [] }); return b; }
  tri(x, z, a, b, c, col, ua, ub, uc) { const B = this.at(x, z); B.p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) B.c.push(col.r, col.g, col.b); if (this.uv) B.u.push(...(ua || [.02, .02]), ...(ub || [.02, .02]), ...(uc || [.02, .02])); }
  quad(x, z, a, b, c, d, col, u) { this.tri(x, z, a, b, c, col, u && u[0], u && u[1], u && u[2]); this.tri(x, z, a, c, d, col, u && u[0], u && u[2], u && u[3]); }
  build(scene, cast, recv, order = 0) { for (const b of this.m.values()) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(b.c, 3)); if (this.uv) g.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2)); g.computeVertexNormals(); const m = new T.Mesh(g, this.mat); m.castShadow = cast; m.receiveShadow = recv; m.renderOrder = order; scene.add(m); } this.m = null; }
}
class Hash {
  constructor(s) { this.s = s; this.m = new Map(); }
  add(o, x0, z0, x1, z1) { const s = this.s; for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i++) for (let j = Math.floor(z0 / s); j <= Math.floor(z1 / s); j++) { const k = i * 100003 + j; const a = this.m.get(k); a ? a.push(o) : this.m.set(k, [o]); } }
  get(x, z) { return this.m.get(Math.floor(x / this.s) * 100003 + Math.floor(z / this.s)) || []; }
}
const inPoly = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
function segDist(x, z, s) { const dx = s.x2 - s.x1, dz = s.z2 - s.z1, L = dx * dx + dz * dz || 1e-9, t = clamp(((x - s.x1) * dx + (z - s.z1) * dz) / L, 0, 1), px = s.x1 + dx * t, pz = s.z1 + dz * t; return { d: Math.hypot(x - px, z - pz), t, px, pz }; }
MR.segDist = segDist;
function joinRings(ways) { // stitch a big lake or river together from its pieces
  const left = ways.filter(w => w.length > 1).map(w => w.slice()), out = [], same = (a, b) => Math.abs(a[0] - b[0]) < .5 && Math.abs(a[1] - b[1]) < .5;
  while (left.length) { const r = left.pop(); for (let go = true; go && !same(r[0], r[r.length - 1]);) { go = false; for (let i = 0; i < left.length; i++) { const w = left[i], e = r[r.length - 1]; if (same(w[0], e)) r.push(...w.slice(1)); else if (same(w[w.length - 1], e)) r.push(...w.reverse().slice(1)); else continue; left.splice(i, 1); go = true; break; } } out.push(r); }
  return out;
}
const WIDTH = { motorway: 11, trunk: 11, primary: 10.5, secondary: 9.5, tertiary: 8.5, unclassified: 7.5, residential: 7.5, living_street: 6.5, service: 4.6 };
const SPEED = { motorway: 65, trunk: 50, primary: 40, secondary: 35, tertiary: 30, residential: 25, unclassified: 30, service: 12 };

function canvasTex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; }
function label(text, bg, fg = '#fff') {
  const tex = canvasTex(512, 128, (g, w, h) => { g.fillStyle = bg; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 18); g.fill(); g.strokeStyle = fg; g.lineWidth = 6; g.stroke(); let s = 64; do g.font = `800 ${s}px Figtree,system-ui,sans-serif`; while (g.measureText(text).width > w - 50 && (s -= 4) > 22); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 3, w - 40); });
  return new T.Sprite(new T.SpriteMaterial({ map: tex, fog: true }));
}

/* ---------- build ---------- */
MR.build = (data, cond) => {
  const scene = new T.Scene(), G = data.grid, P = proj(G.lat0, G.lon0), snow = cond === 'snow', night = cond === 'night', R = rng(hashStr(data.a.name + data.b.name) | 1);
  const C = h => new T.Color(h), sky = C(night ? '#10182f' : snow ? '#c9d2da' : '#a9cdea');
  scene.background = sky; scene.fog = new T.Fog(sky, snow ? 60 : 160, snow ? 480 : night ? 650 : 950);
  scene.add(new T.HemisphereLight(night ? '#5a6ea8' : '#dcebff', night ? '#1b2230' : snow ? '#aab4c0' : '#77704f', night ? 1.3 : 2.3));
  const sun = new T.DirectionalLight(night ? '#9db4ff' : snow ? '#e8eef8' : '#fff0d2', night ? .7 : snow ? 1.3 : 2.5); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 320 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05; scene.add(sun, sun.target);

  /* ground height: exactly the surface of the terrain triangles */
  const { nx, nz, cell, x0, z0, h } = G;
  const terr = (x, z) => { const u = clamp((x - x0) / cell, 0, nx - 1.001), v = clamp((z - z0) / cell, 0, nz - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * nx + i, A = h[k], B = h[k + 1], D = h[k + nx], E = h[k + nx + 1]; return a + b <= 1 ? A + (B - A) * a + (D - A) * b : E + (D - E) * (1 - a) + (B - E) * (1 - b); };

  /* sort the raw map data */
  const roads = [], bld = [], area = { water: [], wood: [], park: [], parking: [] }, pois = [], sig = [], stops = [];
  const pts = g => (g || []).filter(Boolean).map(p => [P.x(p.lon), P.z(p.lat)]);
  for (const e of data.osm) { const t = e.tags || {};
    if (e.type === 'node') { const o = { x: P.x(e.lon), z: P.z(e.lat), name: t.name }; if (t.highway === 'traffic_signals') sig.push(o); else if (t.highway === 'stop') stops.push(o); else if (t.name) pois.push(o); continue; }
    if (e.type === 'relation') { if (t.natural === 'water') area.water.push(joinRings((e.members || []).filter(m => m.geometry).map(m => pts(m.geometry)))); continue; }
    if (e.type === 'poly') { area.water.push(e.rings.map(pts)); continue; }
    const p = pts(e.geometry); if (p.length < 2) continue;
    if (t.highway) { if (t.tunnel === 'yes' || t.area === 'yes') continue; const c = t.highway.replace('_link', ''), one = t.oneway === 'yes' || t.oneway === '-1' || c === 'motorway' || t.junction === 'roundabout', ln = parseInt(t.lanes) || 0;
      let w = WIDTH[c] || 7; if (ln) w = Math.max(w * (one ? .6 : 1), ln * 3.3 + 1); else if (one && c !== 'service') w = Math.max(5, w * .7);
      roads.push({ p, n: e.nodes || [], c, one, w, name: t.name || t.ref || '', bridge: !!t.bridge && t.bridge !== 'no', v: (parseInt(t.maxspeed) * (/mph/.test(t.maxspeed) ? 1 : .621)) || SPEED[c] || 25, drive: c === 'service' });
    } else if (t.building) bld.push({ p, t });
    else if (t.natural === 'water') area.water.push([p]); else if (t.natural === 'wood' || t.landuse === 'forest') area.wood.push(p); else if (t.amenity === 'parking') area.parking.push(p); else area.park.push(p);
  }

  /* bridges: hold the deck straight between solid ground at each end */
  const use = new Map(); for (const r of roads) r.n.forEach((n, i) => { const o = use.get(n) || { k: 0, solid: false }; o.k += (i === 0 || i === r.n.length - 1) ? 1 : 2; if (!r.bridge) o.solid = true; use.set(n, o); });
  const br = roads.filter(r => r.bridge), ny = new Map(), len = p => { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s; };
  const key = (r, e) => r.n.length ? r.n[e ? r.n.length - 1 : 0] : r.p[e ? r.p.length - 1 : 0].join();
  for (const r of br) for (const e of [0, 1]) { const k = key(r, e), q = r.p[e ? r.p.length - 1 : 0]; if (!ny.has(k)) ny.set(k, { y: terr(...q), free: false, l: [] }); ny.get(k).l.push([key(r, 1 - e), 1 / Math.max(5, len(r.p))]); }
  for (const [k, o] of ny) o.free = o.l.length > 1 && !(use.get(k) || {}).solid;
  for (let i = 0; i < 300; i++) for (const o of ny.values()) if (o.free) { let s = 0, w = 0; for (const [k, q] of o.l) { s += ny.get(k).y * q; w += q; } o.y = s / w; }

  /* road ribbons */
  const segs = new Hash(25), decks = new Hash(25), walls = new Hash(25), flat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  const asph = new Bucket(flat), paint = new Bucket(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, color: night ? '#8890a0' : '#ffffff' }));
  const cRoad = C(snow ? '#8f969e' : '#4b4e54'), cDrive = C(snow ? '#a6adb5' : '#66676a'), cWalk = C(snow ? '#dde3e8' : '#a9a69d'), cY = C('#e8b62c'), cW = C('#e9e9e4'), cDeck = C('#8d8b85');
  const dense = p => { const o = []; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 6)); for (let k = 0; k < n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } o.push(p[p.length - 1]); return o.filter((q, i) => !i || Math.hypot(q[0] - o[i - 1][0], q[1] - o[i - 1][1]) > .05); };
  const norms = p => p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], d1x = q[0] - a[0], d1z = q[1] - a[1], d2x = b[0] - q[0], d2z = b[1] - q[1], l1 = Math.hypot(d1x, d1z) || 1, l2 = Math.hypot(d2x, d2z) || 1; let tx = (i ? d1x / l1 : 0) + (i < p.length - 1 ? d2x / l2 : 0), tz = (i ? d1z / l1 : 0) + (i < p.length - 1 ? d2z / l2 : 0); const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; const ux = d2x / l2 || d1x / l1, uz = d2z / l2 || d1z / l1, m = clamp(1 / Math.max(.5, tx * ux + tz * uz), 1, 1.6); return [-tz * m, tx * m, tx, tz]; });
  const ribbon = (B, p, N, off, w, lift, col, yf, from = 0, to = p.length - 1) => { for (let i = from; i < to; i++) { const q = [i, i + 1].map(k => [-1, 0, 1].map(s => { const o = off + s * w / 2, x = p[k][0] + N[k][0] * o, z = p[k][1] + N[k][1] * o; return [x, (yf ? yf[k] : terr(x, z)) + lift, z]; })); for (let s = 0; s < 2; s++) B.quad(p[i][0], p[i][1], q[0][s], q[0][s + 1], q[1][s + 1], q[1][s], col); } };
  const disc = (B, x, z, r, lift, col, y) => { for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, b = a + Math.PI / 6, f = (u) => { const X = x + Math.cos(u) * r, Z = z + Math.sin(u) * r; return [X, (y ?? terr(X, Z)) + lift, Z]; }; B.tri(x, z, [x, (y ?? terr(x, z)) + lift, z], f(b), f(a), col); } };
  for (const r of roads) { 
    for (let i = 0; i < r.p.length - 1; i++) { const s = { x1: r.p[i][0], z1: r.p[i][1], x2: r.p[i + 1][0], z2: r.p[i + 1][1], w: r.w, r }; segs.add(s, Math.min(s.x1, s.x2) - 16, Math.min(s.z1, s.z2) - 16, Math.max(s.x1, s.x2) + 16, Math.max(s.z1, s.z2) + 16); } }
  const near = (x, z, skip) => { let b = null, bd = 1e9; for (const s of segs.get(x, z)) { if (s.r === skip) continue; const d = segDist(x, z, s).d - s.w / 2; if (d < bd) { bd = d; b = s; } } return { d: bd, s: b }; };
  const junction = r => r.n.length ? r.p.filter((_, i) => (use.get(r.n[i]) || {}).k > 2 || ((i === 0 || i === r.p.length - 1) && (use.get(r.n[i]) || {}).k > 2)) : [];
  for (const r of roads) { const p = dense(r.p), N = norms(p); let yf = null;
    if (r.bridge) { const a = ny.get(key(r, 0)).y, b = ny.get(key(r, 1)).y, L = len(p); let s = 0; yf = p.map((q, i) => { if (i) s += Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]); return Math.max(a + (b - a) * s / L, terr(...q)); });
      for (let i = 0; i < p.length - 1; i++) { const d = { x1: p[i][0], z1: p[i][1], x2: p[i + 1][0], z2: p[i + 1][1], y1: yf[i], y2: yf[i + 1], w: r.w }; decks.add(d, Math.min(d.x1, d.x2) - 9, Math.min(d.z1, d.z2) - 9, Math.max(d.x1, d.x2) + 9, Math.max(d.z1, d.z2) + 9);
        for (const s of [-1, 1]) { const o = s * (r.w / 2 + .2), e = k => [p[k][0] + N[k][0] * o, p[k][1] + N[k][1] * o], A = e(i), B = e(i + 1), A1 = [A[0], yf[i] + .9, A[1]], B1 = [B[0], yf[i + 1] + .9, B[1]], A0 = [A[0], yf[i] - 1.1, A[1]], B0 = [B[0], yf[i + 1] - 1.1, B[1]];
          if (near(...A, r).d < .5 || near(...B, r).d < .5 || i < 1 || i > p.length - 3) continue; asph.quad(A[0], A[1], A0, B0, B1, A1, cDeck); walls.add({ x1: A[0], z1: A[1], x2: B[0], z2: B[1], y: yf[i] }, Math.min(A[0], B[0]) - 3, Math.min(A[1], B[1]) - 3, Math.max(A[0], B[0]) + 3, Math.max(A[1], B[1]) + 3); } } }
    const town = !r.drive && !r.bridge && /residential|tertiary|secondary|primary|living/.test(r.c);
    if (town) ribbon(asph, p, N, 0, r.w + 3.2, .1, cWalk, yf);
    const lift = r.drive ? .14 : .2, col = r.drive ? cDrive : cRoad; ribbon(asph, p, N, 0, r.w, lift, col, yf);
    for (const e of [0, p.length - 1]) if (!r.bridge) disc(asph, p[e][0], p[e][1], r.w / 2, lift - .01, col);
    if (!r.drive && !snow) { const J = junction(r), clear = q => J.every(j => Math.hypot(j[0] - q[0], j[1] - q[1]) > 9); const major = /motorway|trunk|primary|secondary|tertiary/.test(r.c);
      for (let i = 0; i < p.length - 1; i++) if (clear(p[i]) && clear(p[i + 1])) { if (!r.one && (major || r.c === 'unclassified')) for (const o of [-.16, .16]) ribbon(paint, p, N, o, .12, lift + .05, cY, yf, i, i + 1); if (major) for (const o of [-r.w / 2 + .5, r.w / 2 - .5]) ribbon(paint, p, N, o, .12, lift + .05, cW, yf, i, i + 1); } }
  }
  const ground = (x, z, y) => { let b = terr(x, z) + .2; for (const d of decks.get(x, z)) { const q = segDist(x, z, d); if (q.d < d.w / 2 + .6) { const v = d.y1 + (d.y2 - d.y1) * q.t + .2; if (v > b && v < y + 1.6) b = v; } } return b; };

  /* the race line, sampled every 4 m */
  const raw = data.route.coords.map(c => [P.x(c[0]), P.z(c[1])]), line = [], ST = 4; { let acc = 0; for (let i = 0; i < raw.length - 1; i++) { const a = raw[i], b = raw[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); while (acc < L) { line.push({ x: a[0] + (b[0] - a[0]) * acc / L, z: a[1] + (b[1] - a[1]) * acc / L }); acc += ST; } acc -= L; } const e = raw[raw.length - 1]; line.push({ x: e[0], z: e[1] }); }
  let y = terr(line[0].x, line[0].z) + .2;
  line.forEach((q, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], L = Math.hypot(b.x - a.x, b.z - a.z) || 1; q.dx = (b.x - a.x) / L; q.dz = (b.z - a.z) / L; y = q.y = ground(q.x, q.z, y);
    let best = null, bs = 1e9; for (const s of segs.get(q.x, q.z)) { const d = segDist(q.x, q.z, s), sl = Math.hypot(s.x2 - s.x1, s.z2 - s.z1) || 1, par = Math.abs((s.x2 - s.x1) * q.dx + (s.z2 - s.z1) * q.dz) / sl, sc = d.d + (1 - par) * 6; if (sc < bs) { bs = sc; best = s; } }
    const r = best && bs < 9 ? best.r : null; q.w = r ? r.w : 7; q.one = r ? r.one : false; q.v = r ? r.v : 25; q.off = q.one ? 0 : Math.min(2.2, q.w / 4); });
  const steps = []; { let s = 0; for (const t of data.route.steps) { steps.push({ i: Math.min(line.length - 1, Math.round(s / ST)), name: t.name, type: t.type, mod: t.mod }); s += t.d; } }

  /* painted ground: grass, woods, water, car parks */
  const W = (nx - 1) * cell, D = (nz - 1) * cell, TS = Math.min(4096, MR.maxTex || 2048), sc = TS / Math.max(W, D), cw = Math.ceil(W * sc), chh = Math.ceil(D * sc);
  const gtex = canvasTex(cw, chh, g => { g.fillStyle = snow ? '#eef2f5' : night ? '#4a5b3c' : '#86a058'; g.fillRect(0, 0, cw, chh); g.setTransform(sc, 0, 0, sc, -x0 * sc, -z0 * sc);
    const fill = (rings, c) => { g.fillStyle = c; g.beginPath(); for (const r of rings) r.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.fill('evenodd'); };
    for (const p of area.park) fill([p], snow ? '#f6f9fb' : '#7aae55'); for (const p of area.wood) fill([p], snow ? '#d5dcda' : '#5c7440'); for (const p of area.parking) fill([p], snow ? '#b3bac1' : '#65676b'); for (const r of area.water) fill(r, snow ? '#9db3c4' : night ? '#1d3354' : '#3f7fae'); });
  gtex.flipY = false; gtex.generateMipmaps = true;
  const gmat = new T.MeshLambertMaterial({ map: gtex }); gmat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nfloat hh(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}\nfloat nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}').replace('#include <map_fragment>', `#include <map_fragment>\nvec2 wp=vMapUv*vec2(${W.toFixed(1)},${D.toFixed(1)});diffuseColor.rgb*=${snow ? '.94+.1' : '.8+.26'}*nn(wp*.7)+.14*nn(wp*.09);`); };
  const nearR = new Uint8Array(nx * nz), rad = Math.ceil(560 / cell); for (let i = 0; i < line.length; i += 8) { const ci = Math.round((line[i].x - x0) / cell), cj = Math.round((line[i].z - z0) / cell); for (let j = Math.max(0, cj - rad); j <= Math.min(nz - 1, cj + rad); j++) for (let k = Math.max(0, ci - rad); k <= Math.min(nx - 1, ci + rad); k++) if ((j - cj) ** 2 + (k - ci) ** 2 <= rad * rad) nearR[j * nx + k] = 1; }
  const CK = 24; for (let J = 0; J < nz - 1; J += CK) for (let I = 0; I < nx - 1; I += CK) { const pos = [], uv = [], idx = [], w = Math.min(CK, nx - 1 - I), d = Math.min(CK, nz - 1 - J); let any = false;
    for (let j = 0; j <= d; j++) for (let i = 0; i <= w; i++) { const k = (J + j) * nx + I + i; pos.push(x0 + (I + i) * cell, h[k], z0 + (J + j) * cell); uv.push((I + i) * cell / W, (J + j) * cell / D); }
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) if (nearR[(J + j) * nx + I + i]) { any = true; const a = j * (w + 1) + i, b = a + 1, c = a + w + 1, e = c + 1; idx.push(a, c, b, b, c, e); }
    if (!any) continue; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const m = new T.Mesh(g, gmat); m.receiveShadow = true; scene.add(m); }

  /* buildings */
  const bayDraw = lit => (g, w, hh) => { g.fillStyle = lit ? '#000' : '#fff'; g.fillRect(0, 0, w, hh); if (!lit) { g.strokeStyle = '#0001'; g.lineWidth = 2; for (let i = 0; i < hh; i += 8) { g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } } for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const x = i * 128 + 38, yy = j * 128 + 32; if (lit) { if ((i + j) % 2) continue; g.fillStyle = '#ffca70'; g.fillRect(x, yy, 52, 64); continue; } g.fillStyle = '#fff'; g.fillRect(x - 6, yy - 6, 64, 76); g.fillStyle = '#42566e'; g.fillRect(x, yy, 52, 64); g.fillStyle = '#6f88a3'; g.fillRect(x, yy, 52, 20); g.fillStyle = '#fff'; g.fillRect(x + 24, yy, 4, 64); g.fillRect(x, yy + 30, 52, 4); } };
  const wm = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, map: canvasTex(256, 256, bayDraw(false), true) }); if (night) { wm.emissive = C('#ffffff'); wm.emissiveMap = canvasTex(256, 256, bayDraw(true), true); }
  const wall = new Bucket(wm, true), roof = new Bucket(flat), bh = new Hash(40);
  const HC = ['#f4f1e8', '#f4f1e8', '#d9dde0', '#e9dcb9', '#9db0bf', '#a9b79a', '#9a3b32', '#c9b79c', '#7f8a96', '#efe6d0'].map(C), BC = ['#a8624d', '#c9bda9', '#b5a48d', '#d8d3c8', '#8e5a48'].map(C), RC = (snow ? ['#f3f6f8', '#e6ebef'] : ['#4c4a4c', '#5b4d45', '#3e444d', '#6a5f57']).map(C);
  const addB = (p0, t) => { let p = p0.slice(); if (Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < .1) p.pop(); if (p.length < 3) return; let A = 0, cx = 0, cz = 0; p.forEach((q, i) => { const n = p[(i + 1) % p.length]; A += q[0] * n[1] - n[0] * q[1]; cx += q[0] / p.length; cz += q[1] / p.length; }); A /= 2; if (A < 0) { p.reverse(); A = -A; } if (A < 8) return;
    const house = A < 320 && !/retail|commercial|industrial|school|church|garage/.test(t.building), ht = parseFloat(t.height) || (parseFloat(t['building:levels']) * 3.1) || (A < 45 ? 2.8 : house ? 5.8 : A < 1500 ? 5.2 : 7), base = Math.min(...p.map(q => terr(...q))), top = Math.max(...p.map(q => terr(...q))) * .5 + base * .5 + Math.min(ht, 90), col = (house ? HC : BC)[R() * (house ? HC : BC).length | 0], rc = RC[R() * RC.length | 0];
    bh.add({ x: cx, z: cz, r: Math.sqrt(A) / 1.6 }, cx - 45, cz - 45, cx + 45, cz + 45);
    for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 3.6)), v0 = (base - 2 - top) / 3 / 2; wall.quad(cx, cz, [b[0], base - 2, b[1]], [a[0], base - 2, a[1]], [a[0], top, a[1]], [b[0], top, b[1]], col, L < 2 ? null : [[n / 2, v0], [0, v0], [0, 0], [n / 2, 0]]);
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; if (near(mx, mz).d > .3) walls.add({ x1: a[0], z1: a[1], x2: b[0], z2: b[1] }, Math.min(a[0], b[0]) - 3, Math.min(a[1], b[1]) - 3, Math.max(a[0], b[0]) + 3, Math.max(a[1], b[1]) + 3); }
    if (p.length === 4 && A < 420 && ht < 12) { const L1 = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]), L2 = Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]); if (L1 < L2) p = [p[1], p[2], p[3], p[0]]; const W2 = Math.min(L1, L2), ry = top + W2 * .36, mid = (a, b) => [(a[0] + b[0]) / 2, ry, (a[1] + b[1]) / 2], r1 = mid(p[1], p[2]), r0 = mid(p[3], p[0]), q = p.map(v => [v[0] + (v[0] - cx) * .06, top - .15, v[1] + (v[1] - cz) * .06]);
      roof.quad(cx, cz, q[0], r0, r1, q[1], rc); roof.quad(cx, cz, q[2], r1, r0, q[3], rc); wall.tri(cx, cz, [p[1][0], top, p[1][1]], [p[2][0], top, p[2][1]], r1, col); wall.tri(cx, cz, [p[3][0], top, p[3][1]], [p[0][0], top, p[0][1]], r0, col); }
    else { const v = p.map(q => new T.Vector2(q[0], q[1])); for (const f of T.ShapeUtils.triangulateShape(v, [])) roof.tri(cx, cz, ...f.reverse().map(i => [p[i][0], top, p[i][1]]), rc); }
    if (t.name) pois.push({ x: cx, z: cz, name: t.name, y: top + 2.5 }); };
  for (const b of bld) addB(b.p, b.t);
  /* fill gaps the map doesn't cover with ordinary houses */
  const inAny = (x, z, L) => L.some(p => inPoly(x, z, p)), wet = (x, z) => area.water.some(r => r.reduce((c, p) => c !== inPoly(x, z, p), false)), open = (x, z) => !inAny(x, z, area.wood) && !inAny(x, z, area.parking) && !inAny(x, z, area.park) && !wet(x, z);
  const inGrid = (x, z) => { const i = Math.round((x - x0) / cell), j = Math.round((z - z0) / cell); return i >= 0 && j >= 0 && i < nx && j < nz; };
  let extra = 0; for (const r of roads) { const pr = { residential: .8, living_street: .8, tertiary: .5, unclassified: .25, secondary: .25 }[r.c]; if (!pr || r.bridge) continue; const p = dense(r.p), N = norms(p); for (let i = 2; i < p.length - 2; i += 4) for (const s of [-1, 1]) { if (extra > 900 || R() > pr) continue; const o = s * (r.w / 2 + 11 + R() * 5), x = p[i][0] + N[i][0] * o, z = p[i][1] + N[i][1] * o; if (!inGrid(x, z) || near(x, z).d < 7.5 || bh.get(x, z).some(b => Math.hypot(b.x - x, b.z - z) < 30 && !b.mine || Math.hypot(b.x - x, b.z - z) < 21) || !open(x, z)) continue;
    const tx = N[i][2], tz = N[i][3], a = 5 + R() * 2.5, b = 4 + R() * 1.5, f = (u, v) => [x + tx * u - tz * v, z + tz * u + tx * v]; addB([f(-a, -b), f(a, -b), f(a, b), f(-a, b)], { building: 'house' }); for (const q of bh.get(x, z)) if (Math.hypot(q.x - x, q.z - z) < 1) q.mine = true; extra++; } }
  wall.build(scene, true, true); roof.build(scene, true, false);

  /* trees, poles, lights, signs */
  const inst = (geo, mat, list, cast = true) => { const by = new Map(); for (const o of list) { const k = Math.floor(o.x / CH) + ',' + Math.floor(o.z / CH); by.has(k) ? by.get(k).push(o) : by.set(k, [o]); } const M = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0); for (const l of by.values()) { const m = new T.InstancedMesh(geo, mat, l.length); l.forEach((o, i) => { m.setMatrixAt(i, M.compose(new T.Vector3(o.x, o.y ?? terr(o.x, o.z), o.z), q.setFromAxisAngle(up, o.a || 0), new T.Vector3(o.s || 1, o.sy || o.s || 1, o.s || 1))); if (o.c) m.setColorAt(i, o.c); }); m.castShadow = cast; m.computeBoundingSphere(); scene.add(m); } };
  const pine = [], leaf = [], trunks = new Hash(25), plant = (x, z, w) => { if (!inGrid(x, z) || near(x, z).d < 3 || bh.get(x, z).some(b => Math.hypot(b.x - x, b.z - z) < b.r + 2.5) || wet(x, z) || inAny(x, z, area.parking)) return; const s = .75 + R() * .7, o = { x, z, s, sy: s * (.85 + R() * .4), a: R() * 6, c: null }; const pn = R() < (w ? .55 : .3); o.c = pn ? C(snow ? '#8fa396' : '#35563a').offsetHSL(0, 0, (R() - .5) * .07) : C(snow ? '#9a9088' : ['#5f8a3a', '#6f9a42', '#547d37', '#88a548'][R() * 4 | 0]).offsetHSL(0, 0, (R() - .5) * .05); (pn ? pine : leaf).push(o); trunks.add(o, x - 2, z - 2, x + 2, z + 2); };
  for (let i = 0; i < line.length; i += 3) { const q = line[i]; for (const s of [-1, 1]) { const lush = inAny(q.x - q.dz * s * 25, q.z + q.dx * s * 25, area.wood); for (let k = 0; k < (lush ? 9 : 1); k++) { if (!lush && R() > .8) continue; const o = s * (q.w / 2 + 4.5 + R() * (lush ? 55 : 26)); plant(q.x - q.dz * o + (R() - .5) * 12, q.z + q.dx * o + (R() - .5) * 12, lush); } } }
  for (const r of roads) if (!r.drive) for (const q of dense(r.p)) if (R() < .12 && pine.length + leaf.length < 9000) { const a = R() * 7, d = r.w / 2 + 6 + R() * 22; plant(q[0] + Math.cos(a) * d, q[1] + Math.sin(a) * d); }
  const merge = gs => { const o = new T.BufferGeometry(), p = [], n = [], c = []; for (const [g, col] of gs) { const e = g.index ? g.toNonIndexed() : g; p.push(...e.attributes.position.array); n.push(...e.attributes.normal.array); for (let i = 0; i < e.attributes.position.count; i++) c.push(col.r, col.g, col.b); } o.setAttribute('position', new T.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); o.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return o; };
  const w1 = C('#fff'), bark = C('#6b5442'), tmat = new T.MeshLambertMaterial({ vertexColors: true }), cone = (r, hh, yy) => new T.ConeGeometry(r, hh, 7).translate(0, yy, 0);
  inst(merge([[new T.CylinderGeometry(.18, .25, 2, 5).translate(0, .8, 0), bark], [cone(2.3, 4, 3.4), w1], [cone(1.8, 3.4, 5.4), w1], [cone(1.2, 2.8, 7.3), w1]]), tmat, pine);
  inst(snow ? merge([[new T.CylinderGeometry(.08, .22, 4, 5).translate(0, 2, 0), w1], ...[0, 1, 2, 3, 4, 5].map(i => [new T.CylinderGeometry(.02, .08, 3, 4).translate(0, 1.5, 0).rotateZ(.6).rotateY(i * 1.05).translate(0, 2.2 + i * .3, 0), w1])]) : merge([[new T.CylinderGeometry(.16, .26, 3, 5).translate(0, 1.4, 0), bark], [new T.IcosahedronGeometry(2.3, 1).translate(0, 4.6, 0), w1], [new T.IcosahedronGeometry(1.6, 1).translate(1.1, 3.9, .6), w1], [new T.IcosahedronGeometry(1.5, 1).translate(-1, 5.6, -.5), w1]]), tmat, leaf);
  const poles = [], wire = []; let prev = null; for (let i = 3; i < line.length - 3; i += 10) { const q = line[i], o = -(q.w / 2 + 2.4), x = q.x - q.dz * o, z = q.z + q.dx * o; if (near(x, z).d < 1.2 || bh.get(x, z).some(b => Math.hypot(b.x - x, b.z - z) < b.r) || wet(x, z)) { prev = null; continue; } const c = { x, z, y: terr(x, z), a: -Math.atan2(q.dz, q.dx) }; poles.push(c); if (prev) for (const [hh, s] of [[8.2, -.8], [8.2, .8], [6.6, 0]]) { let L = null; for (let k = 0; k <= 5; k++) { const t = k / 5, u = [prev.x + (x - prev.x) * t - q.dz * s, prev.y + (c.y - prev.y) * t + hh - Math.sin(t * Math.PI) * .9, prev.z + (z - prev.z) * t + q.dx * s]; if (L) wire.push(...L, ...u); L = u; } } prev = c; }
  inst(merge([[new T.CylinderGeometry(.13, .17, 9.4, 6).translate(0, 4.2, 0), bark], [new T.BoxGeometry(.12, .14, 2).translate(0, 8.1, 0), bark]]), tmat, poles);
  const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(wire, 3)); scene.add(new T.LineSegments(wg, new T.LineBasicMaterial({ color: '#23262b' })));
  const road = o => { const s = near(o.x, o.z).s; if (!s) return null; const L = Math.hypot(s.x2 - s.x1, s.z2 - s.z1) || 1, dx = (s.x2 - s.x1) / L, dz = (s.z2 - s.z1) / L, k = s.w / 2 + 1.3; return { x: o.x - dz * k, z: o.z + dx * k, a: -Math.atan2(dz, dx) }; };
  inst(merge([[new T.CylinderGeometry(.09, .11, 5.4, 6).translate(0, 2.7, 0), C('#3c4145')], [new T.BoxGeometry(.4, 1.15, .4).translate(0, 4.9, 0), C('#d9a520')], [new T.BoxGeometry(.44, .26, .26).translate(0, 5.25, 0), C('#e03327')], [new T.BoxGeometry(.44, .26, .26).translate(0, 4.9, 0), C('#6b5216')], [new T.BoxGeometry(.44, .26, .26).translate(0, 4.55, 0), C('#1d5b35')]]), tmat, sig.map(road).filter(Boolean));
  inst(merge([[new T.CylinderGeometry(.04, .04, 2.3, 5).translate(0, 1.15, 0), C('#8b8f93')], [new T.CylinderGeometry(.42, .42, .05, 8).rotateY(Math.PI / 8).rotateZ(Math.PI / 2).translate(0, 2.4, 0), C('#c8201f')]]), tmat, stops.map(road).filter(Boolean));
  const seen = new Set(); let nS = 0; for (const p of pois) { if (nS > 70 || seen.has(p.name) || p.name === data.b.name) continue; seen.add(p.name); nS++; const s = label(p.name, '#1b3566'); s.scale.set(8, 2, 1); s.position.set(p.x, p.y ?? terr(p.x, p.z) + 8.5, p.z); scene.add(s); }
  for (const t of steps.slice(1, -1)) if (t.name) { const q = line[t.i], s = label(t.name, '#0c6b3f'); s.scale.set(5.4, 1.35, 1); s.position.set(q.x + q.dz * (q.w / 2 + 2.5), q.y + 3.6, q.z - q.dx * (q.w / 2 + 2.5)); scene.add(s); }

  /* the blue line, and the finish */
  const gps = new Bucket(new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .62, depthWrite: false, side: T.DoubleSide })); const lp = line.map(q => [q.x - q.dz * q.off, q.z + q.dx * q.off]), blue = C('#2f7bff'); ribbon(gps, lp, norms(lp), 0, 1.1, .1, blue, line.map(q => q.y)); gps.build(scene, false, false, 3);
  asph.build(scene, false, true); paint.build(scene, false, false);
  const F = line[line.length - 1], fin = new T.Group(), chk = canvasTex(256, 32, g => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(i * 16, j * 16, 16, 16); } }), fw = Math.max(9, F.w + 2);
  const ban = new T.Mesh(new T.BoxGeometry(fw, 1.3, .2), new T.MeshLambertMaterial({ map: chk })); ban.position.y = 5; fin.add(ban); for (const s of [-1, 1]) { const m = new T.Mesh(new T.CylinderGeometry(.13, .13, 5.6), new T.MeshLambertMaterial({ color: '#e5322d' })); m.position.set(s * fw / 2, 2.8, 0); fin.add(m); }
  const fl = label(data.b.name, '#e5322d'); fl.scale.set(10, 2.5, 1); fl.position.y = 7.4; fin.add(fl); fin.position.set(F.x, F.y, F.z); fin.rotation.y = -Math.atan2(F.dx, -F.dz); scene.add(fin);

  return { scene, sun, line, steps, terr, ground, near, segs, walls, trunks, ST, paved: (x, z) => near(x, z).d < 1.6 || inAny(x, z, area.parking), area, wet, cond, gpsTime: data.route.duration, dist: data.route.distance, count: { roads: roads.length, buildings: bld.length, extra, trees: pine.length + leaf.length },
    dispose() { scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { for (const k of ['map', 'emissiveMap']) if (o.material[k]) o.material[k].dispose(); o.material.dispose(); } }); } };
};
})();
