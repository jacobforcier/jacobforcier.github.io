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
/* every US building over 450 sq ft, from FEMA's public USA Structures inventory */
async function fetchFema(coords) { const kx = 111320 * Math.cos(coords[0][1] * Math.PI / 180), px = 230 / kx, py = 230 / 110540, boxes = []; let b = null, run = 0;
  coords.forEach((c, i) => { if (!b) b = [c[0], c[1], c[0], c[1]]; b = [Math.min(b[0], c[0]), Math.min(b[1], c[1]), Math.max(b[2], c[0]), Math.max(b[3], c[1])]; if (i) run += havKm({ lon: coords[i - 1][0], lat: coords[i - 1][1] }, { lon: c[0], lat: c[1] }); if (run > .9 || i === coords.length - 1) { boxes.push(b); b = [c[0], c[1], c[0], c[1]]; run = 0; } });
  const seen = new Set(), out = []; const one = async b => { const q = new URLSearchParams({ where: '1=1', geometry: [b[0] - px, b[1] - py, b[2] + px, b[3] + py].map(v => v.toFixed(6)).join(), geometryType: 'esriGeometryEnvelope', inSR: '4326', spatialRel: 'esriSpatialRelIntersects', outFields: 'OBJECTID,PRIM_OCC,HEIGHT', outSR: '4326', geometryPrecision: '6', f: 'json' });
    const j = await getJSON('https://services2.arcgis.com/FiaPA4ga0iQKduv3/arcgis/rest/services/USA_Structures_View/FeatureServer/0/query?' + q, {}, 25000); if (j.error) throw Error('HTTP fema');
    for (const f of j.features) { const a = f.attributes; if (seen.has(a.OBJECTID) || !f.geometry) continue; seen.add(a.OBJECTID); out.push({ type: 'way', id: 'f' + a.OBJECTID, tags: { building: 'yes', occ: a.PRIM_OCC || '', ...(a.HEIGHT > 2 ? { height: '' + a.HEIGHT } : {}) }, geometry: f.geometry.rings[0].map(p => ({ lon: p[0], lat: p[1] })) }); } };
  const q = boxes.slice(); await Promise.all([1, 2, 3].map(async () => { while (q.length) await one(q.shift()); })); return out; }
/* lights, stop signs and car parks are only in the slower server; nice to have */
async function fetchExtras(coords) { let tol = .00012, l = thin(coords, tol); while (l.length > 110) l = thin(coords, tol *= 1.5); const L = l.map(c => c[1].toFixed(5) + ',' + c[0].toFixed(5)).join(',');
  const j = await getJSON('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: `[out:json][timeout:12];node[highway~"^(traffic_signals|stop)$"](around:25,${L});out;way[amenity=parking](around:90,${L});out geom;` }) }, 12000); return j.elements || []; }
function loadImg(u) { return new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = no; i.src = u; }); }
async function fetchHills(bb) { // returns sampler(lon,lat) -> metres
  const tx = (lon, n) => (lon + 180) / 360 * n, ty = (lat, n) => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n; };
  let z = 15, n, x0, x1, y0, y1;
  for (; ; z--) { n = 2 ** z; x0 = Math.floor(tx(bb[0], n)); x1 = Math.floor(tx(bb[2], n)); y0 = Math.floor(ty(bb[3], n)); y1 = Math.floor(ty(bb[1], n)); if ((x1 - x0 + 1) * (y1 - y0 + 1) <= 64) break; }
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

const inUS = p => p.lat > 24 && p.lat < 49.5 && p.lon > -125 && p.lon < -66.5;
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
  const US = inUS(a) && inUS(b), femaP = US ? fetchFema(route.coords).catch(() => []) : Promise.resolve([]);
  const lons = route.coords.map(c => c[0]), lats = route.coords.map(c => c[1]), pad = .0075;
  const bb = [Math.min(...lons) - pad, Math.min(...lats) - pad, Math.max(...lons) + pad, Math.max(...lats) + pad];
  const hillP = fetchHills(bb).catch(() => { hillFail = true; return () => 0; });
  osm = await osmP; const fema = await femaP; if (osm && fema.length) osm = osm.filter(e => !(e.tags && e.tags.building)).concat(fema); say('Shaping the hills', .7); const hill = await hillP;
  const P = proj((bb[1] + bb[3]) / 2, (bb[0] + bb[2]) / 2);
  if (!osm) { osm = streetsFromRoute(route); note = 'The map server was busy, so this is only your route without side streets. Try again later for the full version.'; }
  else if (hillFail) note = 'The hills didn’t load, so this version is flat.';
  return { v: 2, us: US, a, b, route, osm, grid: makeGrid(P, bb, hill), note };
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
  const cell = Math.max(8, Math.sqrt((x1 - x0) * (z1 - z0) / 260000)), nx = Math.ceil((x1 - x0) / cell) + 1, nz = Math.ceil((z1 - z0) / cell) + 1;
  let h = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) h[j * nx + i] = hill(P.lon(x0 + i * cell), P.lat(z0 + j * cell));
  for (let n = 0; n < 1; n++) { const o = h.slice(); for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; o[k] = (h[k] * 4 + (h[k - 1] + h[k + 1] + h[k - nx] + h[k + nx]) * 2 + h[k - nx - 1] + h[k - nx + 1] + h[k + nx - 1] + h[k + nx + 1]) / 16; } h = o; }
  return { lat0: P.lat0, lon0: P.lon0, x0, z0, cell, nx, nz, h };
}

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


function canvasTex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; }
const C = h => new T.Color(h);
const mergeGeo = gs => { const o = new T.BufferGeometry(), p = [], n = [], c = [], u = []; for (const [g, col] of gs) { const e = g.index ? g.toNonIndexed() : g; p.push(...e.attributes.position.array); n.push(...e.attributes.normal.array); u.push(...e.attributes.uv.array); for (let i = 0; i < e.attributes.position.count; i++) c.push(col.r, col.g, col.b); } o.setAttribute('position', new T.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); o.setAttribute('color', new T.Float32BufferAttribute(c, 3)); o.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); return o; };
MR.mergeGeo = mergeGeo; MR.canvasTex = canvasTex;

/* ---------- light and sky for each condition ---------- */
const LOOK = {
  clear: { top: '#2f6fc4', low: '#bcd6ea', sun: '#fff1d8', sunI: 3.1, hemi: ['#d6e6fb', '#7f7f66', 1.9], dir: [30, 95, 62], fog: [260, 1900], cloud: .55, glow: .5 },
  sunset: { top: '#39487f', low: '#f3a566', sun: '#ffb066', sunI: 3.6, hemi: ['#b9a9c9', '#5d5044', 1.25], dir: [-88, 30, 34], fog: [180, 1700], cloud: .6, glow: 1.6 },
  night: { top: '#070c1c', low: '#1d2740', sun: '#9db4f0', sunI: 1, hemi: ['#6076b0', '#262c3c', 1.5], dir: [40, 90, 50], fog: [90, 900], cloud: .3, glow: 0 },
  snow: { top: '#8e9dae', low: '#d5dce3', sun: '#eef3ff', sunI: 1.5, hemi: ['#dfe8f4', '#aab3bf', 2], dir: [35, 85, 55], fog: [70, 620], cloud: 1, glow: 0 } };
MR.LOOK = LOOK;
MR.sky = L => { const d = new T.Vector3(...L.dir).normalize(); const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: C(L.top) }, low: { value: C(L.low) }, sun: { value: C(L.sun) }, dir: { value: d }, cl: { value: L.cloud }, glow: { value: L.glow } },
  vertexShader: 'varying vec3 v;void main(){v=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
  fragmentShader: `varying vec3 v;uniform vec3 top,low,sun,dir;uniform float cl,glow;
float h(vec2 p){p=fract(p*vec2(.1031,.103));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
void main(){vec3 d=normalize(v);float y=max(d.y,0.);vec3 c=mix(low,top,pow(smoothstep(0.,.75,y),.6));float s=max(dot(d,dir),0.);c+=sun*(pow(s,900.)*14.*step(.01,glow)+pow(s,18.)*.28*glow+pow(s,4.)*.12*glow);
if(d.y>.015){vec2 q=d.xz/(d.y+.12)*1.5;float a=fb(q),b=fb(q+dir.xz*.18);float k=smoothstep(.62-cl*.22,.92-cl*.15,a);vec3 cc=mix(low*.8+.12*sun,low*.55+sun*.62,clamp(.5+(a-b)*3.,0.,1.));c=mix(c,cc,k*smoothstep(.015,.16,d.y)*min(1.,.35+glow+.45*cl));}
gl_FragColor=vec4(c,1.);}` }); const o = new T.Mesh(new T.SphereGeometry(10, 32, 20), m); o.frustumCulled = false; o.renderOrder = -10; return o; };

/* ---------- tree art: clusters of painted leaves on cards ---------- */
let treeKit = null;
function trees() { if (treeKit) return treeKit; const R = rng(77);
  const leafT = needle => { const t = canvasTex(512, 512, (g, w) => { g.clearRect(0, 0, w, w); g.scale(2, 2); if (needle) { for (let k = 0; k < 34; k++) { const y0 = 20 + R() * 190, side = k % 2 ? 1 : -1, L = 40 + R() * 80, x0 = 128; for (let i = 0; i < 70; i++) { const t = i / 70, x = x0 + side * L * t, y = y0 + t * t * 26 + R() * 5, l = 90 + R() * 110 | 0; g.strokeStyle = `rgb(${l},${l},${l})`; g.lineWidth = 1.7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + side * (4 + R() * 9), y + 6 + R() * 13); g.stroke(); } } } else for (let i = 0; i < 1900; i++) { const a = R() * 6.283, d = Math.sqrt(R()) * 108 * (.8 + .1 * Math.sin(a * 3 + 1) + .1 * Math.sin(a * 7 + 2)), x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, l = 95 + (1 - y / 256) * 60 + R() * 95 | 0; g.fillStyle = `rgb(${l},${l},${l})`; g.save(); g.translate(x, y); g.rotate(R() * 6.3); g.beginPath(); g.ellipse(0, 0, 4.2 + R() * 2.6, 2 + R() * 1.4, 0, 0, 6.3); g.fill(); g.restore(); } }); return bleed(t); };
  const bleed = t => { const c = t.image, d = c.getContext('2d').getImageData(0, 0, c.width, c.height); let m = 0, k = 0; for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 3] > 200) { m += d.data[i + 1]; k++; } m = m / k | 0; for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 3] < 120) d.data[i] = d.data[i + 1] = d.data[i + 2] = m; const o = new T.DataTexture(new Uint8Array(d.data.buffer), c.width, c.height); o.colorSpace = T.SRGBColorSpace; o.magFilter = T.LinearFilter; o.minFilter = T.LinearMipmapLinearFilter; o.generateMipmaps = true; o.flipY = true; o.anisotropy = 2; o.needsUpdate = true; return o; };
  const cards = (list) => { const p = [], n = [], u = [], c = []; for (const { x, y, z, s, sy, yaw, tilt, nx, ny, nz, l } of list) { const M = new T.Matrix4().makeRotationFromEuler(new T.Euler(tilt, yaw, 0, 'YXZ')), q = [[-s, -sy], [s, -sy], [s, sy], [-s, sy]].map(([a, b]) => new T.Vector3(a, b, 0).applyMatrix4(M)); for (const k of [0, 1, 2, 0, 2, 3]) { p.push(x + q[k].x, y + q[k].y, z + q[k].z); const v = new T.Vector3(nx + q[k].x * .35, ny + q[k].y * .35, nz + q[k].z * .35).normalize(); n.push(v.x, v.y, v.z); u.push(k === 0 || k === 3 ? 0 : 1, k < 2 ? 0 : 1); c.push(l, l, l); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g; };
  /* unit tree: crown radius 1, height 1 (scaled per tree) */
  const broad = N => { const l = []; for (let i = 0; i < N; i++) { const f = (i + .5) / N, ph = Math.acos(1 - 1.75 * f), a = i * 2.39996, r = N > 12 ? .74 + R() * .16 : .5, x = Math.sin(ph) * Math.cos(a), y = Math.cos(ph), z = Math.sin(ph) * Math.sin(a), s = N > 12 ? .44 + R() * .14 : .74; l.push({ x: x * r, y: .61 + y * .285, z: z * r, s, sy: s * .36, yaw: Math.atan2(x, z) + (R() - .5) * .9, tilt: -y * .7 + (R() - .5) * .5, nx: x, ny: y * .9 + .25, nz: z, l: .62 + .38 * clamp(y * .5 + .6, 0, 1) }); } if (N > 12) for (let i = 0; i < 4; i++) l.push({ x: 0, y: .5 + i * .07, z: 0, s: .75, sy: .24, yaw: i * .8, tilt: 0, nx: 0, ny: .6, nz: 0, l: .38 }); return cards(l); };
  const lobed = seed => { const Q = rng(seed), l = [], lobes = [[0, .8, 0, .62]]; const nL = 5; for (let i = 0; i < nL; i++) { const a = i / nL * 6.283 + Q() * .8; lobes.push([Math.cos(a) * (.42 + Q() * .16), .5 + Q() * .2, Math.sin(a) * (.42 + Q() * .16), .46 + Q() * .16]); }
    for (const [cx, cy, cz, rr] of lobes) for (let i = 0; i < 9; i++) { const ph = Math.acos(1 - 1.7 * (i + .5) / 9), a = i * 2.39996 + cx * 9, x = Math.sin(ph) * Math.cos(a), y = Math.cos(ph), z = Math.sin(ph) * Math.sin(a), s = rr * (.52 + Q() * .2); l.push({ x: cx + x * rr * .72, y: cy + y * rr * .27, z: cz + z * rr * .72, s, sy: s * .37, yaw: Math.atan2(x, z) + (Q() - .5) * 1.1, tilt: -y * .7 + (Q() - .5) * .6, nx: x + cx * .7, ny: y * .9 + (cy - .55) * 1.4 + .2, nz: z + cz * .7, l: clamp(.48 + .36 * (y * .5 + .5) + (cy - .45) * .9, .35, 1.05) }); } for (let i = 0; i < 6; i++) l.push({ x: 0, y: .5 + (i % 3) * .09, z: 0, s: .62, sy: .15, yaw: i * .55, tilt: (i % 2 - .5) * .5, nx: 0, ny: .7, nz: 0, l: .36 }); return cards(l); };
  const pineG = N => { const l = [], rows = N > 12 ? 7 : 4, per = N > 12 ? 5 : 3; for (let j = 0; j < rows; j++) for (let i = 0; i < per; i++) { const f = j / (rows - 1), a = i / per * 6.283 + j * 1.1, rr = (1 - f) * .58 + .04, s = (1 - f) * .6 + .2, x = Math.cos(a), z = Math.sin(a); l.push({ x: x * rr, y: .2 + f * .72, z: z * rr, s, sy: .15 + (1 - f) * .02, yaw: Math.atan2(x, z) + 1.57 * (i % 2 ? .35 : -.3), tilt: 0, nx: x, ny: .5, nz: z, l: .6 + f * .4 }); } return cards(l); };
  const trunk = new T.CylinderGeometry(.022, .05, .54, 6, 1, true).translate(0, .25, 0);
  const blade = bleed(canvasTex(256, 128, g => { for (let i = 0; i < 150; i++) { const x = 6 + R() * 244, h = 40 + R() * 80, b = (R() - .5) * 34, l = 110 + R() * 110 | 0; g.fillStyle = `rgb(${l},${l},${l})`; g.beginPath(); g.moveTo(x - 2.4, 128); g.quadraticCurveTo(x + b * .3, 128 - h * .6, x + b, 128 - h); g.quadraticCurveTo(x + b * .3 + 3, 128 - h * .5, x + 2.4, 128); g.fill(); } }));
  const tuft = cards([0, 1, 2].map(i => ({ x: 0, y: .5, z: 0, s: 1, sy: .5, yaw: i * 1.05, tilt: 0, nx: 0, ny: 4, nz: 0, l: 1 })));
  const twig = bleed(canvasTex(512, 512, g => { const br = (x, y, a, L, w, k) => { const X = x + Math.cos(a) * L, Y = y + Math.sin(a) * L, l = 90 + R() * 70 | 0; g.strokeStyle = `rgb(${l},${l},${l})`; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); if (k) for (let i = 0; i < 3; i++) br(x + (X - x) * (.45 + i * .27), y + (Y - y) * (.45 + i * .27), a + (R() - .5) * 1.7, L * (.58 + R() * .2), w * .62, k - 1); }; for (let i = 0; i < 5; i++) br(256, 500, -1.57 + (i - 2) * .36, 130 + R() * 40, 8, 5); }));
  return treeKit = { twig, blade, tuft, lob: [lobed(3), lobed(11), lobed(23)], broad: [broad(26), broad(8)], pine: [pineG(30), pineG(8)], trunk, leaf: leafT(false), needle: leafT(true) }; }

/* ---------- building walls ---------- */
let wallKit = null;
function walls3() { if (wallKit) return wallKit; const R = rng(4);
  const house = lit => (g, w, h) => { const S = 256; for (let bx = 0; bx < 2; bx++) for (let by = 0; by < 2; by++) { const X = bx * S, Y = by * S; g.fillStyle = lit ? '#000' : '#fff'; g.fillRect(X, Y, S, S); if (!lit) for (let y = 0; y < S; y += 11) { g.fillStyle = 'rgba(0,0,0,.17)'; g.fillRect(X, Y + y, S, 1.6); g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(X, Y + y + 1.6, S, 3); }
      const x = X + 92, y = Y + 66, ww = 72, wh = 112; if (lit) { if ((bx + by) % 2) { const q = g.createLinearGradient(0, y, 0, y + wh); q.addColorStop(0, '#ffd9a0'); q.addColorStop(1, '#c98a45'); g.fillStyle = q; g.fillRect(x, y, ww, wh); } continue; }
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x - 9, y - 7, ww + 22, wh + 22); if (bx) { g.fillStyle = '#3a4450'; for (const s of [x - 37, x + ww + 11]) { g.fillRect(s, y - 4, 26, wh + 8); g.fillStyle = '#2c343e'; for (let k = 0; k < wh; k += 7) g.fillRect(s + 3, y + k, 20, 2); g.fillStyle = '#3a4450'; } }
      g.fillStyle = '#fbfbf8'; g.fillRect(x - 10, y - 10, ww + 20, wh + 20); const q = g.createLinearGradient(x, y, x + ww, y + wh); q.addColorStop(0, '#7e97ad'); q.addColorStop(.45, '#3b4b5b'); q.addColorStop(1, '#222d38'); g.fillStyle = q; g.fillRect(x, y, ww, wh); g.fillStyle = 'rgba(240,238,228,.5)'; if (by) { g.fillRect(x, y, 14, wh); g.fillRect(x + ww - 14, y, 14, wh); } else g.fillRect(x, y, ww, 30); g.fillStyle = '#f4f4f0'; g.fillRect(x, y + wh / 2 - 3, ww, 6); g.fillRect(x + ww / 2 - 1.5, y, 3, wh); } };
  const shop = lit => (g, w, h) => { g.fillStyle = lit ? '#000' : '#fff'; g.fillRect(0, 0, w, h); if (!lit) { for (let y = 0; y < h; y += 16) for (let x = (y / 16 % 2) * 16; x < w; x += 32) { const l = 214 + R() * 40 | 0; g.fillStyle = `rgb(${l},${l},${l})`; g.fillRect(x, y, 31, 15); } g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(0, 0, w, 9); }
      for (let i = 0; i < 2; i++) { const x = i * 256 + 26, y = 210, ww = 204, wh = 210; if (lit) { g.fillStyle = i ? '#f6e2b8' : '#40361f'; g.fillRect(x, y, ww, wh); continue; } g.fillStyle = '#2c2f33'; g.fillRect(x - 6, y - 6, ww + 12, wh + 12); const q = g.createLinearGradient(x, y, x + ww, y + wh); q.addColorStop(0, '#8fa9bb'); q.addColorStop(.5, '#3e505e'); q.addColorStop(1, '#25313b'); g.fillStyle = q; g.fillRect(x, y, ww, wh); g.fillStyle = '#2c2f33'; for (let k = 1; k < 3; k++) g.fillRect(x + ww * k / 3 - 3, y, 6, wh); g.fillRect(x, y + 50, ww, 6); } };
  const metal = lit => (g, w, h) => { g.fillStyle = lit ? '#000' : '#fff'; g.fillRect(0, 0, w, h); if (lit) return; for (let x = 0; x < w; x += 16) { g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(x + 3, 0, 5, h); } g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, h - 60, w, 60); g.fillStyle = '#c9ced2'; g.fillRect(300, 250, 150, 262); for (let y = 250; y < 512; y += 30) { g.fillStyle = '#9aa1a7'; g.fillRect(300, y, 150, 2); } g.fillStyle = '#39434d'; g.fillRect(60, 150, 110, 60); };
  const gloss = boxes => { const t = canvasTex(512, 512, (g, w, h) => { g.fillStyle = 'rgb(0,225,0)'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgb(0,18,215)'; for (const b of boxes) g.fillRect(...b); }, true); t.colorSpace = T.NoColorSpace; return t; };
  const f = (d, boxes) => [canvasTex(512, 512, d(false), true), canvasTex(512, 512, d(true), true), gloss(boxes)];
  return wallKit = { house: f(house, [0, 1].flatMap(i => [0, 1].flatMap(j => [[i * 256 + 92, j * 256 + 66, 72, 53], [i * 256 + 92, j * 256 + 125, 72, 53]]))), shop: f(shop, [0, 1].flatMap(i => [0, 1, 2].map(k => [i * 256 + 29 + k * 68, 216, 62, 204]))), metal: f(metal, [[60, 150, 110, 60]]) }; }

/* ---------- build ---------- */
const merc = (lon, lat) => [lon * 111319.4908, Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * 6378137];
const NOISE = 'float hh(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}\nfloat nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}\n';
const BUMP = (amp, f) => `#include <normal_fragment_maps>
{float bd=length(vWp-cameraPosition),bk=exp(-bd*.07);if(bk>.03){vec2 bq=vWp.xz*${f};float b0=nn(bq)+.5*nn(bq*2.7),bx=nn(bq+vec2(.35,0.))+.5*nn(bq*2.7+vec2(.35,0.)),bz=nn(bq+vec2(0.,.35))+.5*nn(bq*2.7+vec2(0.,.35));normal=normalize(normal+(viewMatrix*vec4(b0-bx,0.,b0-bz,0.)).xyz*${amp}*bk);}}`;
const WP = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;'); };
MR.build = async (data, cond, say) => {
  const scene = new T.Scene(), G = data.grid, P = proj(G.lat0, G.lon0), snow = cond === 'snow', night = cond === 'night', L = LOOK[cond], R = rng(hashStr(data.a.name + data.b.name) | 1), kill = [];
  scene.fog = new T.Fog(C(L.low), ...L.fog); const sky = MR.sky(L); scene.add(sky);
  scene.add(new T.HemisphereLight(...L.hemi)); const sun = new T.DirectionalLight(L.sun, L.sunI); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 10, far: 420 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .12; scene.add(sun, sun.target);

  /* ground height: exactly the surface of the terrain triangles */
  const { nx, nz, cell, x0, z0, h } = G, W = (nx - 1) * cell, D = (nz - 1) * cell;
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

  /* roads: real asphalt with soft edges, so the photo shows through at the shoulder */
  const LIFT = .09, segs = new Hash(25), decks = new Hash(25), walls = new Hash(25), flat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  const ribs = new Map(), mark = new Bucket(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, transparent: true, depthWrite: false, opacity: .9 })), solid = new Bucket(flat);
  const asphalt = new T.MeshStandardMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, roughness: .8, envMapIntensity: .22 }), deckM = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .8, envMapIntensity: .22 });
  for (const m of [asphalt, deckM]) { m.defines = { USE_UV: '' }; m.onBeforeCompile = s => { WP(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;' + NOISE).replace('#include <map_fragment>', `float e=abs(vUv.x),d=length(vWp-cameraPosition);vec2 q=vWp.xz;float gr=nn(q*26.)*.5+nn(q*61.)*.5,bl=nn(q*.45),b2=nn(q*.07+9.);
vec3 a=mix(vec3(.155,.157,.163),vec3(.25,.248,.244),b2*.7+bl*.3);a*=1.+(gr-.5)*.55*exp(-d*.045);
float tr=smoothstep(.16,.0,abs(e-.28))+smoothstep(.14,.0,abs(e-.72));a*=1.-.13*tr;a*=1.-.1*smoothstep(.1,.0,abs(e-.5))*nn(vec2(vUv.y*.3,3.));
float ck=abs(nn(q*.55+nn(q*1.7)*.9)-.5);a*=1.-.22*smoothstep(.009,.0,ck)*smoothstep(.5,.62,bl)*exp(-d*.03);
${snow ? 'float sn=smoothstep(.35,.75,nn(q*.6)*.5+nn(q*3.)*.25+.5*smoothstep(.0,.22,min(abs(e-.28),abs(e-.72))));a=mix(a*.8,vec3(.78,.82,.88),sn*.85);' : ''}
diffuseColor.rgb=a;${m === asphalt ? 'diffuseColor.a=.96*(1.-smoothstep(.9,1.02,e+(nn(q*1.9)-.5)*.1));' : ''}`).replace('#include <normal_fragment_maps>', BUMP('.5', '17.')).replace('#include <roughnessmap_fragment>', `float roughnessFactor=roughness-.2*${snow ? '0.' : '1.'}*smoothstep(.16,.0,abs(abs(vUv.x)-.28))+.12*(nn(vWp.xz*.8)-.5);`); }; m.customProgramCacheKey = () => (m === asphalt ? 'a' : 'd') + snow; }
  const dense = p => { const o = []; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 4)); for (let k = 0; k < n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } o.push(p[p.length - 1]); return o.filter((q, i) => !i || Math.hypot(q[0] - o[i - 1][0], q[1] - o[i - 1][1]) > .05); };
  const norms = p => p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], d1x = q[0] - a[0], d1z = q[1] - a[1], d2x = b[0] - q[0], d2z = b[1] - q[1], l1 = Math.hypot(d1x, d1z) || 1, l2 = Math.hypot(d2x, d2z) || 1; let tx = (i ? d1x / l1 : 0) + (i < p.length - 1 ? d2x / l2 : 0), tz = (i ? d1z / l1 : 0) + (i < p.length - 1 ? d2z / l2 : 0); const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; const ux = d2x / l2 || d1x / l1, uz = d2z / l2 || d1z / l1, m = clamp(1 / Math.max(.5, tx * ux + tz * uz), 1, 1.6); return [-tz * m, tx * m, tx, tz]; });
  const ribbon = (B, p, N, off, w, lift, col, yf, from = 0, to = p.length - 1) => { for (let i = from; i < to; i++) { const q = [i, i + 1].map(k => [-1, 1].map(s => { const o = off + s * w / 2, x = p[k][0] + N[k][0] * o, z = p[k][1] + N[k][1] * o; return [x, (yf ? yf[k] : terr(x, z)) + lift, z]; })); B.quad(p[i][0], p[i][1], q[0][0], q[0][1], q[1][1], q[1][0], col); } };
  const rib = (deck, v) => { const k = (deck ? 'd' : 'a') + Math.floor(v[0][0][0] / CH) + ',' + Math.floor(v[0][0][2] / CH); let o = ribs.get(k); if (!o) ribs.set(k, o = { p: [], u: [], deck }); return o; };
  const lane = (p, N, w, yf, deck) => { const ks = [-1, -.5, 0, .5, 1]; let s = 0, prev = null; p.forEach((q, i) => { if (i) s += Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]); const row = ks.map(k => { const o = k * (w / 2 + (deck ? 0 : .35)), x = q[0] + N[i][0] * o, z = q[1] + N[i][1] * o; return [[x, (yf ? yf[i] : terr(x, z)) + LIFT, z], [k, s]]; }); if (prev) { const B = rib(deck, row); for (let k = 0; k < 4; k++) for (const v of [prev[k], prev[k + 1], row[k + 1], prev[k], row[k + 1], row[k]]) { B.p.push(...v[0]); B.u.push(...v[1]); } } prev = row; }); };
  const cap = (q, r) => { const f = (a, k) => { const x = q[0] + Math.cos(a) * r * k, z = q[1] + Math.sin(a) * r * k; return [[x, terr(x, z) + LIFT, z], [k, 0]]; }, c = [[q[0], terr(...q) + LIFT, q[1]], [0, 0]], B = rib(false, [c]); for (let i = 0; i < 14; i++) { const a = i * Math.PI / 7, b = a + Math.PI / 7; for (const v of [c, f(a, 1), f(b, 1)]) { B.p.push(...v[0]); B.u.push(...v[1]); } } };
  const cY = C('#c9961c'), cW = C('#cfcfca'), cDeck = C('#8d8b85');
  for (const r of roads) for (let i = 0; i < r.p.length - 1; i++) { const s = { x1: r.p[i][0], z1: r.p[i][1], x2: r.p[i + 1][0], z2: r.p[i + 1][1], w: r.w, r }; segs.add(s, Math.min(s.x1, s.x2) - 16, Math.min(s.z1, s.z2) - 16, Math.max(s.x1, s.x2) + 16, Math.max(s.z1, s.z2) + 16); }
  const near = (x, z, skip) => { let b = null, bd = 1e9; for (const s of segs.get(x, z)) { if (s.r === skip) continue; const d = segDist(x, z, s).d - s.w / 2; if (d < bd) { bd = d; b = s; } } return { d: bd, s: b }; };
  const big = (x, z) => { let bd = 1e9, b = null; for (const s of segs.get(x, z)) { if (s.r.drive) continue; const d = segDist(x, z, s).d - s.w / 2; if (d < bd) { bd = d; b = s; } } return { d: bd, s: b }; };
  const J = new Hash(40), jset = new Map(); for (const r of roads) if (!r.drive) r.p.forEach((q, i) => { const k = r.n.length ? r.n[i] : q.join(); const o = jset.get(k) || { q, n: 0 }; o.n += (i === 0 || i === r.p.length - 1) ? 1 : 2; jset.set(k, o); }); for (const o of jset.values()) if (o.n > 2) J.add(o.q, o.q[0] - 12, o.q[1] - 12, o.q[0] + 12, o.q[1] + 12);
  const clearJ = q => J.get(q[0], q[1]).every(j => Math.hypot(j[0] - q[0], j[1] - q[1]) > 9.5);
  for (const r of roads) { if (r.drive && !r.bridge && data.us) continue; const p = dense(r.p), N = norms(p); let yf = null;
    if (r.bridge) { const a = ny.get(key(r, 0)).y, b = ny.get(key(r, 1)).y, L = len(p); let s = 0; yf = p.map((q, i) => { if (i) s += Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]); return Math.max(a + (b - a) * s / L, terr(...q)); });
      for (let i = 0; i < p.length - 1; i++) { const d = { x1: p[i][0], z1: p[i][1], x2: p[i + 1][0], z2: p[i + 1][1], y1: yf[i], y2: yf[i + 1], w: r.w }; decks.add(d, Math.min(d.x1, d.x2) - 9, Math.min(d.z1, d.z2) - 9, Math.max(d.x1, d.x2) + 9, Math.max(d.z1, d.z2) + 9);
        for (const s of [-1, 1]) { const o = s * (r.w / 2 + .2), e = k => [p[k][0] + N[k][0] * o, p[k][1] + N[k][1] * o], A = e(i), B = e(i + 1), A1 = [A[0], yf[i] + .9, A[1]], B1 = [B[0], yf[i + 1] + .9, B[1]], A0 = [A[0], yf[i] - 1.1, A[1]], B0 = [B[0], yf[i + 1] - 1.1, B[1]];
          if (near(...A, r).d < .5 || near(...B, r).d < .5 || i < 1 || i > p.length - 3) continue; solid.quad(A[0], A[1], A0, B0, B1, A1, cDeck); walls.add({ x1: A[0], z1: A[1], x2: B[0], z2: B[1], y: yf[i] }, Math.min(A[0], B[0]) - 3, Math.min(A[1], B[1]) - 3, Math.max(A[0], B[0]) + 3, Math.max(A[1], B[1]) + 3); } } }
    lane(p, N, r.w, yf, r.bridge); if (!r.bridge) for (const q of [p[0], p[p.length - 1]]) cap(q, r.w / 2);
    if (r.drive || snow) continue; const major = /motorway|trunk|primary|secondary|tertiary/.test(r.c);
    for (let i = 0; i < p.length - 1; i++) if (clearJ(p[i]) && clearJ(p[i + 1])) { if (!r.one && major) for (const o of [-.15, .15]) ribbon(mark, p, N, o, .11, LIFT + .012, cY, yf, i, i + 1); if (major) for (const o of [-r.w / 2 + .55, r.w / 2 - .55]) ribbon(mark, p, N, o, .11, LIFT + .012, cW, yf, i, i + 1); }
  }
  for (const o of ribs.values()) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(o.p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(o.u, 2)); g.computeVertexNormals(); const m = new T.Mesh(g, o.deck ? deckM : asphalt); m.receiveShadow = true; m.renderOrder = o.deck ? 0 : 1; scene.add(m); }
  mark.build(scene, false, true, 2); solid.build(scene, true, true);
  const ground = (x, z, y) => { let b = terr(x, z) + LIFT; for (const d of decks.get(x, z)) { const q = segDist(x, z, d); if (q.d < d.w / 2 + .6) { const v = d.y1 + (d.y2 - d.y1) * q.t + LIFT; if (v > b && v < y + .8) b = v; } } return b; };

  /* the race line, sampled every 4 m */
  const raw = data.route.coords.map(c => [P.x(c[0]), P.z(c[1])]), line = [], ST = 4; { let acc = 0; for (let i = 0; i < raw.length - 1; i++) { const a = raw[i], b = raw[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); while (acc < L) { line.push({ x: a[0] + (b[0] - a[0]) * acc / L, z: a[1] + (b[1] - a[1]) * acc / L }); acc += ST; } acc -= L; } const e = raw[raw.length - 1]; line.push({ x: e[0], z: e[1] }); }
  let y = terr(line[0].x, line[0].z) + LIFT;
  line.forEach((q, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], L = Math.hypot(b.x - a.x, b.z - a.z) || 1; q.dx = (b.x - a.x) / L; q.dz = (b.z - a.z) / L; y = q.y = ground(q.x, q.z, y);
    let best = null, bs = 1e9; for (const s of segs.get(q.x, q.z)) { const d = segDist(q.x, q.z, s), sl = Math.hypot(s.x2 - s.x1, s.z2 - s.z1) || 1, par = Math.abs((s.x2 - s.x1) * q.dx + (s.z2 - s.z1) * q.dz) / sl, sc = d.d + (1 - par) * 6; if (sc < bs) { bs = sc; best = s; } }
    const r = best && bs < 9 ? best.r : null; q.w = r ? r.w : 7; q.one = r ? r.one : false; q.v = r ? r.v : 25; q.off = q.one ? 0 : Math.min(2.2, q.w / 4); });
  const steps = []; { let s = 0; for (const t of data.route.steps) { steps.push({ i: Math.min(line.length - 1, Math.round(s / ST)), name: t.name, type: t.type, mod: t.mod }); s += t.d; } }

  /* the photo: one wide shot of the whole area, then sharp squares along the way */
  const exportUrl = (ax, az, bx, bz, w, hh) => { const a = merc(P.lon(ax), P.lat(bz)), b = merc(P.lon(bx), P.lat(az)); return `https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage?bbox=${[...a, ...b].map(v => v.toFixed(2)).join()}&bboxSR=3857&imageSR=3857&size=${w},${hh}&format=jpg&f=image`; };
  const blobs = new Map(), getImg = async u => { for (let k = 0; ; k++) try { if (!blobs.has(u)) { const ac = new AbortController(), t = setTimeout(() => ac.abort(), 30000), r = await fetch(u, { signal: ac.signal }); clearTimeout(t); const b = await r.blob(); if (!r.ok || !/^image/.test(b.type)) throw Error('HTTP image'); blobs.set(u, b); } return await createImageBitmap(blobs.get(u)); } catch (e) { if (k > 1) throw e; await new Promise(r => setTimeout(r, 700 * (k + 1))); } };
  const mkTex = im => { const t = new T.Texture(im); t.colorSpace = T.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; t.needsUpdate = true; return t; };
  let baseIm = null, photo = false; const bsz = Math.min(2048, MR.maxTex || 2048), bsc = bsz / Math.max(W, D), bw = Math.round(W * bsc), bhh = Math.round(D * bsc);
  if (data.us) try { say && say('Loading aerial photos of your streets', .6); baseIm = await getImg(exportUrl(x0, z0, x0 + W, z0 + D, bw, bhh)); photo = true; } catch (e) { console.warn('photo', e); }
  if (!photo) { const c = document.createElement('canvas'); c.width = bw; c.height = bhh; const g = c.getContext('2d'); g.fillStyle = '#7d8a5c'; g.fillRect(0, 0, bw, bhh); g.setTransform(bsc, 0, 0, bsc, -x0 * bsc, -z0 * bsc); const fill = (rings, c) => { g.fillStyle = c; g.beginPath(); for (const r of rings) r.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.fill('evenodd'); }; for (const p of area.park) fill([p], '#7a9a58'); for (const p of area.wood) fill([p], '#4c5b3a'); for (const p of area.parking) fill([p], '#777'); for (const r of area.water) fill(r, '#3f6076'); for (const r of roads) if (r.drive) { g.strokeStyle = '#777'; g.lineWidth = r.w; g.beginPath(); r.p.forEach(q => g.lineTo(...q)); g.stroke(); } baseIm = c; }
  const baseT = mkTex(baseIm); kill.push(baseT);
  const blank = new T.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); blank.needsUpdate = true;
  const CKn = Math.max(4, Math.round(192 / cell)), S = CKn * cell, chunks = new Map(), SZ = MR.small ? 640 : 896;
  const groundMat = ck => { const m = new T.MeshLambertMaterial({ side: T.DoubleSide }); m.userData.u = { uHi: { value: blank }, uHas: { value: 0 }, uB: { value: baseT }, uO: { value: new T.Vector4(ck.x, ck.z, S, 0) }, uBO: { value: new T.Vector4(x0, z0, W, D) } };
    m.onBeforeCompile = s => { WP(s); Object.assign(s.uniforms, m.userData.u); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;uniform sampler2D uHi,uB;uniform float uHas;uniform vec4 uO,uBO;' + NOISE).replace('#include <map_fragment>', `float gy=0.;vec2 q=vWp.xz;vec2 hu=(q-uO.xy)/uO.z;bool inH=uHas>.5&&hu.x>-.002&&hu.y>-.002&&hu.x<1.002&&hu.y<1.002;vec3 hc=texture2D(uHi,hu).rgb,bc=texture2D(uB,(q-uBO.xy)/uBO.zw).rgb;vec3 a=inH?hc:bc;
${photo ? 'a=max(a-.014,0.)*1.1;float l=dot(a,vec3(.3,.59,.11));a=mix(vec3(l),a,1.15);gy=(1.-smoothstep(.035,.13,max(a.r,max(a.g,a.b))-min(a.r,min(a.g,a.b))))*smoothstep(.12,.36,l);a*=mix(.84,.42,gy);' : ''}float gn=smoothstep(.0,.035,a.g-max(a.r,a.b)),d=length(vWp-cameraPosition),k=exp(-d*.03);
float f=nn(q*9.)*.45+nn(q*23.)*.35+nn(q*57.)*.2;a*=1.+(f-.5)*(.35+.75*gn)*k;a*=1.+(nn(q*.8)-.5)*.16;
${snow ? 'float sn=smoothstep(.05,.2,vWp.y*0.+.35+nn(q*.3)*.4);a=mix(a*.7,vec3(.8,.84,.9),sn*.86*(1.-.25*smoothstep(.02,.0,l)));' : ''}float pv=(1.-gn)*gy*k;a*=1.+(nn(q*44.)-.5)*.5*pv;${''}diffuseColor.rgb=a;`).replace('#include <normal_fragment_maps>', BUMP('1.5', '5.')); }; m.customProgramCacheKey = () => 'g' + snow + photo; return m; };
  const nearI = new Map(); line.forEach((q, i) => { for (let a = Math.floor((q.x - 125 - x0) / S); a <= Math.floor((q.x + 125 - x0) / S); a++) for (let b = Math.floor((q.z - 125 - z0) / S); b <= Math.floor((q.z + 125 - z0) / S); b++) { const k = a + ',' + b; if (!nearI.has(k)) nearI.set(k, [i, i]); nearI.get(k)[1] = i; } });
  const distLine = new Hash(200); line.forEach((q, i) => { if (i % 6 === 0) distLine.add(q, q.x - 900, q.z - 900, q.x + 900, q.z + 900); });
  const lineD = (x, z) => { let d = 1e9; for (const q of distLine.get(x, z)) d = Math.min(d, (q.x - x) ** 2 + (q.z - z) ** 2); return Math.sqrt(d); };
  for (let Jz = 0; Jz * CKn < nz - 1; Jz++) for (let I = 0; I * CKn < nx - 1; I++) { const ck = { k: I + ',' + Jz, x: x0 + I * S, z: z0 + Jz * S, near: nearI.get(I + ',' + Jz), hi: false, busy: false, far: [], mesh: [], trees: [] }; const mid = lineD(ck.x + S / 2, ck.z + S / 2); if (mid > 850) continue; ck.d = mid;
    const pos = [], idx = [], w = Math.min(CKn, nx - 1 - I * CKn), d = Math.min(CKn, nz - 1 - Jz * CKn), st = ck.near || mid < 320 ? 1 : Math.max(1, Math.min(CKn, Math.round(24 / cell)));
    const xs = [], zs = []; for (let i = 0; i < w; i += st) xs.push(i); xs.push(w); for (let j = 0; j < d; j += st) zs.push(j); zs.push(d);
    for (const j of zs) for (const i of xs) { const k = (Jz * CKn + j) * nx + I * CKn + i; pos.push(ck.x + i * cell, h[k], ck.z + j * cell); } const n = xs.length; for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, e = c + 1; idx.push(a, c, b, b, c, e); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); ck.mat = groundMat(ck); const m = new T.Mesh(g, ck.mat); m.receiveShadow = true; scene.add(m); chunks.set(ck.k, ck); }
  const chunkAt = (x, z) => chunks.get(Math.floor((x - x0) / S) + ',' + Math.floor((z - z0) / S));

  /* buildings, roofed with the real photo */
  const WK = walls3(), wmat = {}; for (const k in WK) { wmat[k] = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, map: WK[k][0], roughness: 1, metalness: 1, roughnessMap: WK[k][2], metalnessMap: WK[k][2], envMapIntensity: night ? .5 : .75, ...(night || cond === 'sunset' ? { emissive: C('#ffffff'), emissiveIntensity: night ? 1.1 : .5, emissiveMap: WK[k][1] } : {}) }); }
  const wb = {}; for (const k in wmat) wb[k] = new Bucket(wmat[k], true); const trim = new Bucket(flat), bh = new Hash(40), roofs = new Map();
  const roofTri = (ck, ...v) => { if (!ck) return; let a = roofs.get(ck); if (!a) roofs.set(ck, a = []); for (const q of v) a.push(...q); };
  const HC = ['#f1eee4', '#f1eee4', '#e8e4d8', '#cfd4d6', '#dfd2b0', '#8fa2b1', '#9aa98d', '#7d4d44', '#bda98a', '#6f7c88', '#e6dcc4', '#a7b4ad', '#d8cfc0'].map(C), BC = ['#a4705c', '#c4b7a3', '#b9b4ab', '#d6d2c8', '#94695a', '#c9cdd0'].map(C), IC = ['#c9cdd0', '#b7bec4', '#d8d4c6', '#9fb0bc', '#c2bba9'].map(C), white = C('#eceae4'), stone = C('#85827b');
  const inset = (p, d) => p.map((q, i) => { const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length], l1 = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, l2 = Math.hypot(b[0] - q[0], b[1] - q[1]) || 1, n1 = [-(q[1] - a[1]) / l1, (q[0] - a[0]) / l1], n2 = [-(b[1] - q[1]) / l2, (b[0] - q[0]) / l2], dot = 1 + n1[0] * n2[0] + n1[1] * n2[1], k = d / Math.max(.35, dot); return [q[0] + (n1[0] + n2[0]) * k, q[1] + (n1[1] + n2[1]) * k]; });
  const simplify = p => { for (let go = true; go && p.length > 4;) { go = false; for (let i = 0; i < p.length; i++) { const a = p[(i + p.length - 1) % p.length], q = p[i], b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d = Math.abs((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) / L; if (d < .45 || Math.hypot(q[0] - a[0], q[1] - a[1]) < .5) { p.splice(i, 1); go = true; break; } } } return p; };
  const addB = (p0, t) => { let p = p0.slice(); if (Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < .1) p.pop(); p = simplify(p); if (p.length < 3) return; let A = 0, cx = 0, cz = 0; p.forEach((q, i) => { const n = p[(i + 1) % p.length]; A += q[0] * n[1] - n[0] * q[1]; cx += q[0] / p.length; cz += q[1] / p.length; }); A /= 2; if (A < 0) { p.reverse(); A = -A; } if (A < 10) return; if (big(cx, cz).d < 0) return;
    const occ = (t.occ || t.building || '').toLowerCase(), res = /famil|resid|house|dwell|apart|mobile|manuf/.test(occ) && !/nursing|industr/.test(occ), house = A < 420 && (res || occ === 'yes' || !t.occ && !/retail|commercial|industrial|school|church/.test(occ)), ind = /light|heavy|industr|wareh|storage|garage/.test(occ), multi = /multi|apart/.test(occ);
    let peri = 0, long = 0; p.forEach((q, i) => { const n = p[(i + 1) % p.length], l = Math.hypot(n[0] - q[0], n[1] - q[1]); peri += l; long = Math.max(long, l); }); const slim = 4 * Math.PI * A / peri / peri, r0 = R();
    const fl = multi ? (A < 320 ? 3 : 3) : A < 45 ? 1 : slim < .68 && A > 110 && r0 < .75 ? 1 : 2, ht = parseFloat(t.height) || (parseFloat(t['building:levels']) * 3) || (house ? fl * 2.75 + .5 : multi ? 9 : ind ? 6.5 : A < 600 ? 4.2 : A < 4000 ? 5.5 : 8);
    const ys = p.map(q => terr(...q)), base = Math.min(...ys), top = Math.max(...ys) * .6 + base * .4 + Math.min(ht, 90), col = (house || multi ? HC : ind ? IC : BC)[R() * (house || multi ? HC : ind ? IC : BC).length | 0].clone().offsetHSL(0, 0, (R() - .5) * .05), kind = house || multi || res ? 'house' : ind ? 'metal' : 'shop', bay = kind === 'house' ? 3.4 : 6, fh = kind === 'house' ? 2.8 : ht;
    const o = { x: cx, z: cz, p, r: Math.sqrt(A) / 1.6 }, ex = Math.max(...p.map(q => Math.hypot(q[0] - cx, q[1] - cz))) + 3; bh.add(o, cx - ex, cz - ex, cx + ex, cz + ex); const ck = chunkAt(cx, cz), B = wb[kind];
    const fr = big(cx, cz).s ? segDist(cx, cz, big(cx, cz).s) : null; let door = -1, ds = 1e9;
    p.forEach((a, i) => { const b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / bay), v1 = (top - base + 2) / fh, tb = Math.max(1, n); const u = L < bay * .6 ? [[.02, .02], [.02, .02], [.02, .02], [.02, .02]] : kind === 'house' ? [[tb / 2, -v1 / 2], [0, -v1 / 2], [0, 0], [tb / 2, 0]] : [[tb / 2, 1 - v1], [0, 1 - v1], [0, 1], [tb / 2, 1]]; B.quad(cx, cz, [b[0], base - 2, b[1]], [a[0], base - 2, a[1]], [a[0], top, a[1]], [b[0], top, b[1]], col, u);
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, nxo = (b[1] - a[1]) / (L || 1), nzo = -(b[0] - a[0]) / (L || 1); if (big(mx, mz).d > .3) walls.add({ x1: a[0], z1: a[1], x2: b[0], z2: b[1] }, Math.min(a[0], b[0]) - 3, Math.min(a[1], b[1]) - 3, Math.max(a[0], b[0]) + 3, Math.max(a[1], b[1]) + 3);
      if (kind === 'house') { const e = .03, yf = Math.max(terr(...a), terr(...b)) + .35; trim.quad(cx, cz, [b[0] + nxo * e, base - 2, b[1] + nzo * e], [a[0] + nxo * e, base - 2, a[1] + nzo * e], [a[0] + nxo * e, yf, a[1] + nzo * e], [b[0] + nxo * e, yf, b[1] + nzo * e], stone); }
      if (fr && L > 3.5) { const d = Math.hypot(mx - fr.px, mz - fr.pz) - L * .15; if (d < ds) { ds = d; door = i; } } });
    if (kind === 'house' && door >= 0 && A > 45) { const a = p[door], b = p[(door + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L, ox = tz, oz = -tx, m = L / bay < 2 ? L * .2 + .6 : Math.floor(L / bay / 2) * (L / Math.max(1, Math.round(L / bay))), q = (s, o, y) => [a[0] + tx * s + ox * o, y, a[1] + tz * s + oz * o], g0 = terr(a[0] + tx * m, a[1] + tz * m) + .45, dc = C(['#7c2420', '#24405f', '#2f4a35', '#1f2226', '#f2f0ea'][R() * 5 | 0]);
      const pan = (s0, s1, y0, y1, o, c) => trim.quad(cx, cz, q(s0, o, y0), q(s1, o, y0), q(s1, o, y1), q(s0, o, y1), c); pan(m - .65, m + .65, g0 - .05, g0 + 2.25, .05, white); pan(m - .48, m + .48, g0, g0 + 2.1, .07, dc);
      for (const [o0, o1, yy] of [[0, 1.3, g0], [1.3, 1.7, g0 - .2], [1.7, 2.1, g0 - .4]]) { trim.quad(cx, cz, q(m - .9, o0, yy), q(m + .9, o0, yy), q(m + .9, o1, yy), q(m - .9, o1, yy), stone); trim.quad(cx, cz, q(m - .9, o1, yy - .8), q(m + .9, o1, yy - .8), q(m + .9, o1, yy), q(m - .9, o1, yy), stone); } if (r0 < .5) { const yy = g0 + 2.5; trim.quad(cx, cz, q(m - 1.1, 0, yy + .35), q(m + 1.1, 0, yy + .35), q(m + 1.1, 1.5, yy), q(m - 1.1, 1.5, yy), C('#4a4745')); for (const s of [-1, 1]) trim.quad(cx, cz, q(m + s, 1.4, g0 - .6), q(m + s + .12, 1.4, g0 - .6), q(m + s + .12, 1.4, yy), q(m + s, 1.4, yy), white); } }
    const fascia = (e, yy) => e.forEach((a, i) => { const b = e[(i + 1) % e.length]; trim.quad(cx, cz, [b[0], yy - .22, b[1]], [a[0], yy - .22, a[1]], [a[0], yy, a[1]], [b[0], yy, b[1]], white); });
    if (kind === 'house' && A < 900 && ht < 12 && A > 12) { const e = inset(p, -.38), ey = top - .05; fascia(e, ey);
      if (p.length === 4) { const L1 = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]), L2 = Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]), q = L1 < L2 ? [1, 2, 3, 0] : [0, 1, 2, 3], W2 = Math.min(L1, L2), ry = top + W2 * (.3 + r0 * .14), E2 = q.map(i => e[i]), P2 = q.map(i => p[i]), mid = (a, b, yy) => [(a[0] + b[0]) / 2, yy, (a[1] + b[1]) / 2], m1 = mid(E2[1], E2[2], ry), m0 = mid(E2[3], E2[0], ry), v = E2.map(a => [a[0], ey, a[1]]);
        roofTri(ck, v[0], m1, v[1]); roofTri(ck, v[0], m0, m1); roofTri(ck, v[2], m0, v[3]); roofTri(ck, v[2], m1, m0); for (const [a, b] of [[P2[1], P2[2]], [P2[3], P2[0]]]) { const m = mid(a, b, ry - .12); B.tri(cx, cz, [a[0], top - .05, a[1]], [b[0], top - .05, b[1]], m, col); }
        for (const [a, b, m] of [[v[1], v[2], m1], [v[3], v[0], m0]]) for (const s of [a, b]) trim.quad(cx, cz, s, m, [m[0], m[1] - .24, m[2]], [s[0], s[1] - .24, s[2]], white);
        if (A > 60 && r0 > .35) { const t = .25 + r0 * .5, x = m0[0] + (m1[0] - m0[0]) * t, z = m0[2] + (m1[2] - m0[2]) * t, w = .4, br = C('#7d4a3c'); for (const [a, b] of [[[-w, -w], [w, -w]], [[w, -w], [w, w]], [[w, w], [-w, w]], [[-w, w], [-w, -w]]]) trim.quad(cx, cz, [x + a[0], ry - 1, z + a[1]], [x + b[0], ry - 1, z + b[1]], [x + b[0], ry + 1.1, z + b[1]], [x + a[0], ry + 1.1, z + a[1]], br); } }
      else { const dd = Math.min(3.2, A / peri * .8), q = inset(e, dd), ry = ey + dd * .62; e.forEach((a, i) => { const j = (i + 1) % e.length, b = e[j]; roofTri(ck, [a[0], ey, a[1]], [q[i][0], ry, q[i][1]], [q[j][0], ry, q[j][1]]); roofTri(ck, [a[0], ey, a[1]], [q[j][0], ry, q[j][1]], [b[0], ey, b[1]]); }); for (const f of T.ShapeUtils.triangulateShape(q.map(a => new T.Vector2(a[0], a[1])), [])) roofTri(ck, ...f.reverse().map(i => [q[i][0], ry, q[i][1]])); } }
    else { for (const f of T.ShapeUtils.triangulateShape(p.map(q => new T.Vector2(q[0], q[1])), [])) roofTri(ck, ...f.reverse().map(i => [p[i][0], top - .3, p[i][1]])); const e = inset(p, -.12); fascia(e, top + .15); }
    if (t.name) pois.push({ x: cx, z: cz, name: t.name }); };
  for (const b of bld) addB(b.p, b.t);
  for (const k in wb) wb[k].build(scene, true, true); trim.build(scene, true, true);
  for (const [ck, a] of roofs) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); g.computeVertexNormals(); const m = new T.Mesh(g, ck.mat); m.castShadow = m.receiveShadow = true; scene.add(m); } roofs.clear();
  const inB = (x, z, m = 0) => bh.get(x, z).some(b => inPoly(x, z, b.p) || (m && b.p.some((q, i) => segDist(x, z, { x1: q[0], z1: q[1], x2: b.p[(i + 1) % b.p.length][0], z2: b.p[(i + 1) % b.p.length][1] }).d < m)));
  const inAny = (x, z, L) => L.some(p => inPoly(x, z, p)), wet = (x, z) => area.water.some(r => r.reduce((c, p) => c !== inPoly(x, z, p), false));

  /* trees: found in the photo, planted where they really stand */
  const TK = trees(), trunks = new Hash(25), wind = { value: 0 }, tm = {}; for (const k of ['leaf', 'needle', 'blade']) { const m = tm[k] = new T.MeshLambertMaterial({ map: snow && k === 'leaf' ? TK.twig : TK[k], vertexColors: true, alphaTest: .36, side: T.DoubleSide, emissive: C(night ? '#000' : snow ? '#111' : '#10140a') }); m.onBeforeCompile = s => { s.uniforms.uT = wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph=instanceMatrix[3].x*.3+instanceMatrix[3].z*.2;transformed.x+=sin(uT*1.6+ph+position.y*5.)*.025*position.y;transformed.z+=cos(uT*1.3+ph+position.x*6.)*.02*position.y;'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;') + ''; }; }
  const bark = new T.MeshLambertMaterial({ color: '#4b3d31' }), M4 = new T.Matrix4(), Q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), V1 = new T.Vector3(), V2 = new T.Vector3();
  const inst = (geo, mat, l, cast) => { if (!l.length) return null; const m = new T.InstancedMesh(geo, mat, l.length); l.forEach((o, i) => { m.setMatrixAt(i, M4.compose(V1.set(o.x, o.y, o.z), Q.setFromAxisAngle(UP, o.a || 0), V2.set(o.sx || 1, o.sy || 1, o.sx || 1))); if (o.c) m.setColorAt(i, o.c); }); m.castShadow = cast; m.receiveShadow = false; m.computeBoundingSphere(); scene.add(m); return m; };
  const findTrees = (im, ck, size, mpp, sparse) => { const n = Math.round(size / mpp), c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); if (sparse) g.drawImage(im, (ck.x - x0) * bsc, (ck.z - z0) * bsc, S * bsc, S * bsc, 0, 0, n, n); else g.drawImage(im, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data, lum = new Float32Array(n * n), can = new Uint8Array(n * n);
    for (let i = 0; i < n * n; i++) lum[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
    const rr = Math.max(1, Math.round(1.2 / mpp)); for (let j = rr; j < n - rr; j++) for (let i = rr; i < n - rr; i++) { let s = 0, s2 = 0, G1 = 0, k = 0; for (let b = -rr; b <= rr; b++) for (let a = -rr; a <= rr; a++) { const q = (j + b) * n + i + a, v = lum[q]; s += v; s2 += v * v; G1 += d[q * 4 + 1] - (d[q * 4] + d[q * 4 + 2]) / 2; k++; } s /= k; G1 /= k; const sd = Math.sqrt(Math.max(0, s2 / k - s * s)); can[j * n + i] = (G1 > 5 && s < 118 && sd > (sparse ? 2.5 : 5)) || (G1 > 4 && s < 88) || (G1 > 2 && s < 60 && sd > 3) ? 1 : 0; }
    /* distance to the edge of the canopy gives crown size */
    const dt = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; dt[k] = can[k] ? Math.min(i ? dt[k - 1] + 1 : 9, j ? dt[k - n] + 1 : 9, i && j ? dt[k - n - 1] + 1.41 : 9, j && i < n - 1 ? dt[k - n + 1] + 1.41 : 9) : 0; } for (let j = n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) { const k = j * n + i; if (can[k]) dt[k] = Math.min(dt[k], i < n - 1 ? dt[k + 1] + 1 : 9, j < n - 1 ? dt[k + n] + 1 : 9, i < n - 1 && j < n - 1 ? dt[k + n + 1] + 1.41 : 9, j < n - 1 && i ? dt[k + n - 1] + 1.41 : 9); }
    const cand = [], r = rng(hashStr(ck.k) | 1); for (let k = 0; k < n * n; k++) if (dt[k] * mpp > (sparse ? 1.6 : .9)) cand.push([Math.min(dt[k] * mpp, 4.6) + r() * 1.1, k]); cand.sort((a, b) => b[0] - a[0]); const got = new Hash(8), out = [];
    for (const [q, k] of cand) { const x = ck.x + (k % n + .5) * mpp, z = ck.z + ((k / n | 0) + .5) * mpp, cr = clamp(q * (sparse ? 1.35 : 1.02) + .5, 1.3, sparse ? 7 : 5.6); if (got.get(x, z).some(o => Math.hypot(o.x - x, o.z - z) < (o.cr + cr) * (sparse ? .8 : .62))) continue; const nr = big(x, z); if (nr.d < 1.3 || near(x, z).d < .4 || inB(x, z, 1)) continue; let R1 = 0, G1 = 0, B1 = 0, kk = 0; const w = Math.max(1, Math.round(cr * .5 / mpp)), ci = k % n, cj = k / n | 0; for (let b = -w; b <= w; b++) for (let a = -w; a <= w; a++) { const ii = ci + a, jj = cj + b; if (ii < 0 || jj < 0 || ii >= n || jj >= n) continue; const q = (jj * n + ii) * 4; R1 += d[q]; G1 += d[q + 1]; B1 += d[q + 2]; kk++; }
      const c = new T.Color().setRGB(R1 / kk / 255, G1 / kk / 255, B1 / kk / 255, T.SRGBColorSpace), hs = {}; c.getHSL(hs); const pn = r() < (hs.h > .3 ? .5 : .14) && cr > 1.8; snow && !pn ? c.setHSL(.07, .1, .42 + r() * .1) : c.setHSL(clamp(hs.h, .2, .36) + (r() - .5) * .02, clamp(hs.s * 1.7, .2, .36), clamp(hs.l * 1.25, .36, .52) + (r() - .5) * .05);
      const H = cr < 1.7 ? cr * 1.7 + r() : clamp(cr * 1.9 + 2.6 + r() * 3, 4, Math.min(15, cr * 2.5 + 2.4)), o = { x, z, cr, y: terr(x, z) - .1 * H * (cr < 1.7 ? 2 : .3), sx: cr * (pn ? .85 : 1.12), sy: H * (pn ? 1.15 : 1), a: r() * 6.3, c, pn }; got.add(o, x - 9, z - 9, x + 9, z + 9); out.push(o); if (out.length > (sparse ? 420 : 900)) break; }
    if (!sparse && !snow) { out.grass = []; for (let t = 0; t < 40000 && out.grass.length < (MR.small ? 3200 : 7000); t++) { const i = 1 + r() * (n - 2) | 0, j = 1 + r() * (n - 2) | 0, k = j * n + i; if (can[k]) continue; const q = k * 4, g1 = d[q + 1] - (d[q] + d[q + 2]) / 2; if (g1 < 7 || lum[k] < 60) continue; const x = ck.x + (i + r()) * mpp, z = ck.z + (j + r()) * mpp, e = big(x, z).d; if (e < .55 || e > 20 || r() * 20 < e - 2 || near(x, z).d < .3 || inB(x, z)) continue; const c = new T.Color().setRGB(d[q] / 255, d[q + 1] / 255, d[q + 2] / 255, T.SRGBColorSpace), tall = r() < .07; c.multiplyScalar(1.9 + r() * .9); out.grass.push({ x, z, y: terr(x, z) - .03, sx: .2 + r() * .24, sy: tall ? .4 + r() * .35 : .1 + r() * .12, a: r() * 6.3, c }); } }
    return out; };
  const plant = (ck, list, lo) => { const b = list.filter(o => !o.pn), p = list.filter(o => o.pn), add = (lod, a) => a.filter(Boolean).forEach(m => { m.userData.lod = lod; ck.trees.push(m); }); if (!lo) { add(0, [...[0, 1, 2].map(v => inst(TK.lob[v], tm.leaf, b.filter((_, i) => i % 3 === v), true)), inst(TK.pine[0], tm.needle, p, true), inst(TK.trunk, bark, list.filter(o => o.cr > 1.7).map(o => ({ ...o, sx: o.cr * .9, c: null })), true)]); for (const o of list) if (o.cr > 1.7) trunks.add(o, o.x - 2, o.z - 2, o.x + 2, o.z + 2); } add(1, [inst(TK.broad[1], tm.leaf, b, false), inst(TK.pine[1], tm.needle, p, false)]); };
  const findCars = (im, ck) => { const n = 480, mp = S / n, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data, N1 = n + 1, IL = new Float64Array(N1 * N1), IC = new Float64Array(N1 * N1), lum = new Float32Array(n * n), sat = new Float32Array(n * n), grn = new Float32Array(n * n);
    for (let j = 0; j < n; j++) { let a = 0, b = 0; for (let i = 0; i < n; i++) { const k = j * n + i, q = k * 4, R1 = d[q], G1 = d[q + 1], B1 = d[q + 2], l = lum[k] = R1 * .3 + G1 * .59 + B1 * .11; sat[k] = Math.max(R1, G1, B1) - Math.min(R1, G1, B1); grn[k] = G1 - (R1 + B1) / 2; const pv = sat[k] < 26 && l > 112 && l < 212 ? 1 : 0; a += pv * l; b += pv; const t = (j + 1) * N1 + i + 1; IL[t] = IL[t - N1] + a; IC[t] = IC[t - N1] + b; } }
    const rr = Math.round(3.2 / mp), box = (I, i, j) => { const x1 = Math.max(0, i - rr), x2 = Math.min(n, i + rr + 1), y1 = Math.max(0, j - rr), y2 = Math.min(n, j + rr + 1); return [I[y2 * N1 + x2] - I[y1 * N1 + x2] - I[y2 * N1 + x1] + I[y1 * N1 + x1], (x2 - x1) * (y2 - y1)]; }, on = new Uint8Array(n * n);
    for (let j = 2; j < n - 2; j++) for (let i = 2; i < n - 2; i++) { const k = j * n + i, [cn, ar] = box(IC, i, j); if (cn / ar < .3) continue; const bg = box(IL, i, j)[0] / cn; if (grn[k] > 7 && sat[k] < 60) continue; const df = lum[k] - bg; on[k] = Math.abs(df) > 46 || sat[k] > 62 ? 3 : Math.abs(df) > 30 || sat[k] > 46 ? 2 : df > 15 || df < -22 ? 1 : 0; }
    const out = [], r = rng(hashStr('c' + ck.k) | 1); for (const lv of [2, 3, 1]) { const seen = new Uint8Array(n * n); for (let k0 = 0; k0 < n * n; k0++) { if (on[k0] < lv || seen[k0]) continue; const st = [k0], px = []; seen[k0] = 1; while (st.length) { const k = st.pop(); px.push(k); for (const t of [k - 1, k + 1, k - n, k + n]) if (on[t] >= lv && !seen[t]) { seen[t] = 1; st.push(t); } } const A = px.length * mp * mp; if (A < 4 || A > 17) continue; let mx = 0, my = 0; for (const k of px) { mx += k % n; my += k / n | 0; } mx /= px.length; my /= px.length; let xx = 0, yy = 0, xy = 0; for (const k of px) { const a = k % n - mx, b = (k / n | 0) - my; xx += a * a; yy += b * b; xy += a * b; } const th = .5 * Math.atan2(2 * xy, xx - yy), ct = Math.cos(th), sn = Math.sin(th); let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const k of px) { const a = k % n - mx, b = (k / n | 0) - my, u = a * ct + b * sn, v = -a * sn + b * ct; a0 = Math.min(a0, u); a1 = Math.max(a1, u); b0 = Math.min(b0, v); b1 = Math.max(b1, v); } const L = (a1 - a0 + 1) * mp, Wd = (b1 - b0 + 1) * mp; if (L < 3.3 || L > 6.6 || Wd < 1.3 || Wd > 3.3 || L / Wd < 1.35 || A / (L * Wd) < .55) continue;
      const x = ck.x + (mx + .5) * mp, z = ck.z + (my + .5) * mp; if (out.some(o => Math.hypot(o.x - x, o.z - z) < 2.1)) continue; if (big(x, z).d < 1.2 || inB(x, z, .8) || wet(x, z)) continue; const br = px.slice().sort((a, b) => lum[b] - lum[a]).slice(0, Math.max(6, px.length * .45 | 0)); let R1 = 0, G1 = 0, B1 = 0; for (const k of br) { R1 += d[k * 4]; G1 += d[k * 4 + 1]; B1 += d[k * 4 + 2]; } const m = br.length * 255, c = new T.Color().setRGB(R1 / m, G1 / m, B1 / m, T.SRGBColorSpace), hs = {}; c.getHSL(hs); if (hs.h > .42 && hs.h < .6 && hs.s > .1 && hs.l > .5) continue; /* that's a pool */ c.setHSL(hs.h, hs.s < .22 ? hs.s * .35 : clamp(hs.s * 1.7, 0, .8), clamp((hs.l - .18) * 1.25, .015, .85)); const kinds = L > 5.3 ? ['pickup', 'suv'] : L < 4.2 ? ['hatch', 'sedan'] : ['sedan', 'suv', 'suv', 'minivan', 'wagon']; out.push({ x, z, y: terr(x, z) + .02, a: -(th + Math.PI / 2) + (r() < .5 ? Math.PI : 0), c, kind: kinds[r() * kinds.length | 0] }); if (out.length > 260) break; } } return out; };
  const carM = new T.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: .25, envMapIntensity: .9 }), restM = new T.MeshStandardMaterial({ vertexColors: true, roughness: .25, metalness: .4, side: T.DoubleSide, envMapIntensity: .9 });
  const park = (ck, l) => { ck.cars = l.length; for (const k of new Set(l.map(o => o.kind))) { const q = l.filter(o => o.kind === k), G2 = MR.parkedGeo(k); for (const m of [inst(G2[0], carM, q, true), inst(G2[1], restM, q.map(o => ({ ...o, c: null })), false)]) if (m) { m.userData.lod = 2; ck.trees.push(m); } } for (const o of l) for (const s of [-1.1, 1.1]) { const t = { x: o.x + Math.sin(o.a) * s, z: o.z + Math.cos(o.a) * s, cr: 1 }; trunks.add(t, t.x - 2, t.z - 2, t.x + 2, t.z + 2); } };
  const sow = (ck, l) => { const m = inst(TK.tuft, tm.blade, l, false); if (m) { m.receiveShadow = true; m.userData.lod = 2; ck.trees.push(m); } };
  { const mb = []; for (const b of bld) { const o = (b.t.occ || '').toLowerCase(); if (!/single/.test(o)) continue; const q = b.p[0], s = big(q[0], q[1]); if (!s.s || s.d > 32 || s.d < 3) continue; const e = segDist(q[0], q[1], s.s), dx = (q[0] - e.px) / (e.d || 1), dz = (q[1] - e.pz) / (e.d || 1), k = s.s.w / 2 + .9, x = e.px + dx * k, z = e.pz + dz * k; if (near(x, z).d < .5 || inB(x, z, .5)) continue; mb.push({ x, z, y: terr(x, z), a: Math.atan2(-dx, -dz), c: C(['#ffffff', '#33373b', '#33373b', '#6f7a80'][Math.abs(hashStr(b.p.join())) % 4]) }); }
    const m = inst(mergeGeo([[new T.BoxGeometry(.1, 1.1, .1).translate(0, .55, 0), C('#7a6a55')], [new T.BoxGeometry(.2, .16, .48).translate(0, 1.15, .08), C('#ffffff')], [new T.CylinderGeometry(.1, .1, .48, 10).rotateX(Math.PI / 2).translate(0, 1.23, .08), C('#ffffff')]]), new T.MeshLambertMaterial({ vertexColors: true }), mb, true); void m; }
  const clearTrees = ck => { for (const m of ck.trees) { scene.remove(m); m.dispose(); } ck.trees = []; };
  if (photo && bsc > .22) { let n = 0; for (const ck of chunks.values()) { if (ck.d > (MR.small ? 420 : 640)) continue; plant(ck, findTrees(baseIm, ck, S, 1.6, true), true); if (++n % 12 === 0) { say && say('Finding the trees in the photo', .7 + .1 * n / chunks.size); await new Promise(r => setTimeout(r)); } } }
  else if (!photo) { const L1 = new Map(), put = (x, z, cr) => { const ck = chunkAt(x, z); if (!ck || near(x, z).d < 2 || inB(x, z, 1) || wet(x, z)) return; const H = cr * 2.1 + 3 + R() * 4, pn = R() < .3; if (!L1.has(ck)) L1.set(ck, []); L1.get(ck).push({ x, z, cr, y: terr(x, z) - .3, sx: cr, sy: H, a: R() * 6, c: C('#5f7d3d').offsetHSL((R() - .5) * .04, 0, (R() - .5) * .08), pn }); }; for (let i = 0; i < line.length; i += 2) { const q = line[i]; for (const s of [-1, 1]) { const o = s * (q.w / 2 + 5 + R() * 40), x = q.x - q.dz * o, z = q.z + q.dx * o; if (R() < .5) put(x, z, 2.5 + R() * 2.5); for (let k = 0; k < 7; k++) { const o2 = s * (q.w / 2 + 3 + R() * 80), a = q.x - q.dz * o2 + R() * 8, b = q.z + q.dx * o2 + R() * 8; if (inAny(a, b, area.wood)) put(a, b, 2.6 + R() * 2.4); } } } for (const [ck, l] of L1) { ck.hi = true; plant(ck, l, false); } }

  /* poles and wires, signals, street signs */
  const poles = [], wire = []; let prev = null; for (let i = 3; i < line.length - 3; i += 10) { const q = line[i]; let c = null; for (const s of [-1, 1]) { const o = s * (q.w / 2 + 1.5), x = q.x - q.dz * o, z = q.z + q.dx * o; if (near(x, z).d > .9 && !inB(x, z, .5) && !wet(x, z)) { c = { x, z, y: terr(x, z), a: -Math.atan2(q.dz, q.dx), q }; break; } } if (!c) { prev = null; continue; } poles.push(c); if (prev && Math.hypot(c.x - prev.x, c.z - prev.z) < 60) for (const [hh, s] of [[9.9, -.95], [9.9, 0], [9.9, .95], [7.4, 0], [6.9, .1], [6.5, 0]]) { let L = null; for (let k = 0; k <= 6; k++) { const t = k / 6, u = [prev.x + (c.x - prev.x) * t - q.dz * s, prev.y + (c.y - prev.y) * t + hh - Math.sin(t * Math.PI) * (hh > 9 ? .7 : 1.1), prev.z + (c.z - prev.z) * t + q.dx * s]; if (L) wire.push(...L, ...u); L = u; } } prev = c; }
  const vc = new T.MeshLambertMaterial({ vertexColors: true }), box = (a, b, c, x, yy, z) => new T.BoxGeometry(a, b, c).translate(x, yy, z), pc = C('#5d5146');
  inst(mergeGeo([[new T.CylinderGeometry(.12, .17, 11.4, 7).translate(0, 4.7, 0), pc], [box(.11, .13, 2.3, 0, 9.75, 0), pc], [box(.07, .2, .07, 0, 9.95, -.95), C('#777')], [box(.07, .2, .07, 0, 9.95, .95), C('#777')]]), vc, poles, true);
  inst(mergeGeo([[new T.CylinderGeometry(.26, .26, .95, 10).translate(.1, 8.4, .42), C('#8c9196')]]), vc, poles.filter((_, i) => i % 3 === 1), true);
  const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(wire, 3)); scene.add(new T.LineSegments(wg, new T.LineBasicMaterial({ color: '#17191c', transparent: true, opacity: .75 })));
  if (night) { const lamps = poles.filter((_, i) => i % 2 === 0); inst(mergeGeo([[box(.08, .08, 2.2, 0, 7.9, 1.3), C('#777')]]), vc, lamps.map(o => ({ ...o, a: o.a + ((o.q.x - o.x) * -o.q.dz + (o.q.z - o.z) * o.q.dx > 0 ? 0 : Math.PI) })), false);
    const gl = canvasTex(128, 128, g => { const q = g.createRadialGradient(64, 64, 2, 64, 64, 64); q.addColorStop(0, 'rgba(255,214,150,.9)'); q.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }), gm = new T.MeshBasicMaterial({ map: gl, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .34 }), pg = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); const gi = inst(pg, gm, lamps.map(o => ({ x: o.q.x * .75 + o.x * .25, z: o.q.z * .75 + o.z * .25, y: o.q.y + .1, sx: 24 })), false); if (gi) gi.renderOrder = 4;
    const sp = new T.BufferGeometry(); sp.setAttribute('position', new T.Float32BufferAttribute(lamps.flatMap(o => [o.x + (o.q.x - o.x) * .5, o.y + 7.85, o.z + (o.q.z - o.z) * .5]), 3)); scene.add(new T.Points(sp, new T.PointsMaterial({ map: gl, size: 2.6, color: '#ffe0b0', transparent: true, depthWrite: false, blending: T.AdditiveBlending }))); }
  const side = o => { const s = big(o.x, o.z).s; if (!s) return null; const L = Math.hypot(s.x2 - s.x1, s.z2 - s.z1) || 1, dx = (s.x2 - s.x1) / L, dz = (s.z2 - s.z1) / L, k = s.w / 2 + 1.2, x = o.x - dz * k, z = o.z + dx * k; return { x, z, y: terr(x, z), a: -Math.atan2(dz, dx) }; };
  inst(mergeGeo([[new T.CylinderGeometry(.09, .12, 6.4, 8).translate(0, 3.2, 0), C('#4a4f54')], [box(.1, .1, 4.4, 0, 6.2, -2.1), C('#4a4f54')], ...[-3.9, -1.9].flatMap(z => [[box(.34, 1.15, .4, 0, 5.6, z), C('#c9951c')], [box(.38, .24, .24, 0, 5.95, z), C('#e03327')], [box(.38, .24, .24, 0, 5.6, z), C('#54430f')], [box(.38, .24, .24, 0, 5.25, z), C('#1b4f30')]])]), vc, sig.map(side).filter(Boolean), true);
  inst(mergeGeo([[new T.CylinderGeometry(.04, .04, 2.4, 6).translate(0, 1.2, 0), C('#8b8f93')], [new T.CylinderGeometry(.42, .42, .04, 8).rotateY(Math.PI / 8).rotateZ(Math.PI / 2).translate(0, 2.4, 0), C('#b81c1b')]]), vc, stops.map(side).filter(Boolean), true);
  const sign = (text, bg, w, hh, x, z, yy, ang, legs) => { const t = canvasTex(512, 512 * hh / w | 0, (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = '#fff'; g.lineWidth = H * .05; g.strokeRect(H * .06, H * .06, W - H * .12, H - H * .12); let s = H * .6; do g.font = `800 ${s}px Figtree,system-ui,sans-serif`; while (g.measureText(text).width > W - H * .5 && (s *= .93) > 12); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H * .54); }), G1 = new T.Group(), m = new T.MeshLambertMaterial({ map: t, emissive: C('#ffffff'), emissiveMap: t, emissiveIntensity: night ? .7 : .12 }); for (const r of [0, Math.PI]) { const q = new T.Mesh(new T.PlaneGeometry(w, hh), m); q.rotation.y = r; q.position.set(0, yy, r ? -.05 : .05); q.castShadow = true; G1.add(q); } for (const l of legs) { const q = new T.Mesh(new T.BoxGeometry(.12, yy, .08), new T.MeshLambertMaterial({ color: '#555a5f' })); q.position.set(l, yy / 2, 0); G1.add(q); } G1.position.set(x, terr(x, z), z); G1.rotation.y = ang; scene.add(G1); };
  for (const t of steps.slice(1, -1)) if (t.name) { const q = line[t.i]; for (const k of [1, -1]) { const x = q.x - q.dz * k * (q.w / 2 + 2) + q.dx * 5, z = q.z + q.dx * k * (q.w / 2 + 2) + q.dz * 5; if (big(x, z).d < .5 || inB(x, z)) continue; const p = line[Math.max(0, t.i - 4)]; sign(t.name, '#0c6b3f', 2.6, .5, x, z, 3, Math.atan2(-p.dx, -p.dz), [0]); break; } }
  const seen = new Set(); let nS = 0; for (const p of pois.sort((a, b) => lineD(a.x, a.z) - lineD(b.x, b.z))) { if (nS > 60 || seen.has(p.name)) continue; let bd = 1e9, bq = null; for (const q of distLine.get(p.x, p.z)) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; bq = q; } } if (!bq || bd > 130) continue; const s = ((p.x - bq.x) * -bq.dz + (p.z - bq.z) * bq.dx) > 0 ? 1 : -1, o = s * (bq.w / 2 + 5), x = bq.x - bq.dz * o, z = bq.z + bq.dx * o; if (near(x, z).d < 1 || inB(x, z, 2)) continue; seen.add(p.name); nS++; sign(p.name, ['#1d3f72', '#7a1f1f', '#2b2d31', '#1f5a3c'][Math.abs(hashStr(p.name)) % 4], 3.6, 1.1, x, z, 3.3, Math.atan2(-bq.dx, -bq.dz) + s * .3, [-1.3, 1.3]); }

  /* guide line and finish */
  const gps = new Bucket(new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: night || cond === 'sunset' ? .1 : .26, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending })); const lp = line.map(q => [q.x - q.dz * q.off, q.z + q.dx * q.off]); ribbon(gps, lp, norms(lp), 0, .26, .03, C('#3f9dff'), line.map(q => q.y)); gps.build(scene, false, false, 3);
  const F = line[line.length - 1], fin = new T.Group(), chk = canvasTex(256, 32, g => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(i * 16, j * 16, 16, 16); } }), fw = Math.max(9, F.w + 2);
  const ban = new T.Mesh(new T.BoxGeometry(fw, 1.1, .2), new T.MeshLambertMaterial({ map: chk })); ban.position.y = 5.4; ban.castShadow = true; fin.add(ban); for (const s of [-1, 1]) { const m = new T.Mesh(new T.CylinderGeometry(.16, .16, 6), new T.MeshLambertMaterial({ color: '#d9261f' })); m.position.set(s * fw / 2, 3, 0); m.castShadow = true; fin.add(m); } fin.position.set(F.x, F.y, F.z); fin.rotation.y = -Math.atan2(F.dx, -F.dz); scene.add(fin);

  /* stream sharp photo squares in ahead of the car, drop them behind */
  const order = [...chunks.values()].filter(c => c.near).sort((a, b) => a.near[0] - b.near[0]); let busy = 0, dead = false, lastI = 0; const AH = Math.round(1100 / ST), BK = Math.round(450 / ST);
  const loadCk = async ck => { ck.busy = true; busy++; try { const im = await getImg(exportUrl(ck.x, ck.z, ck.x + S, ck.z + S, SZ, SZ)); if (dead) return; const u = ck.mat.userData.u; u.uHi.value = mkTex(im); u.uHas.value = 1; ck.hi = true; if (!ck.planted) { const l = findTrees(im, ck, S, .8, false); clearTrees(ck); plant(ck, l, false); sow(ck, l.grass || []); park(ck, findCars(im, ck)); ck.planted = true; } } catch (e) { ck.fail = (ck.fail || 0) + 1; } ck.busy = false; busy--; pump(); };
  const pump = () => { if (!photo || dead) return; for (const ck of order) { const inW = ck.near[1] > lastI - BK && ck.near[0] < lastI + AH; if (inW && !ck.hi && !ck.busy && busy < 4 && !(ck.fail > 1)) loadCk(ck); else if (!inW && ck.hi) { const u = ck.mat.userData.u; u.uHi.value.image.close && u.uHi.value.image.close(); u.uHi.value.dispose(); u.uHi.value = blank; u.uHas.value = 0; ck.hi = false; } } };
  const ready = async i => { lastI = i; pump(); for (let t = 0; t < 250; t++) { const need = order.filter(c => c.near[0] < i + 70 && c.near[1] >= i); const ok = need.filter(c => c.hi || c.fail > 1).length; if (!photo || ok >= need.length) return; say && say('Loading sharp photos of your streets', .8 + .2 * ok / need.length); await new Promise(r => setTimeout(r, 120)); } };
  const tick = (i, cam, t) => { wind.value = t; sky.position.copy(cam); if (Math.abs(i - lastI) > 8) { lastI = i; pump(); } for (const ck of chunks.values()) { if (!ck.trees.length) continue; const d = Math.hypot(ck.x + S / 2 - cam.x, ck.z + S / 2 - cam.z), nearL = d < (MR.small ? 150 : 210); let has0 = false; for (const m of ck.trees) if (m.userData.lod === 0) has0 = true; for (const m of ck.trees) m.visible = m.userData.lod === 2 ? d < S * .71 + 85 : m.userData.lod === 0 ? nearL : (!nearL || !has0); } };

  return { scene, sun, sunDir: new T.Vector3(...L.dir), sky, line, steps, terr, ground, near, segs, walls, trunks, ST, ready, tick, photo, chunks, paved: (x, z) => near(x, z).d < 1.6 || inAny(x, z, area.parking), area, wet, cond, gpsTime: data.route.duration, dist: data.route.distance, count: { roads: roads.length, buildings: bld.length, photo, chunks: order.length, get cars() { let n = 0; for (const c of chunks.values()) n += c.cars || 0; return n; }, get trees() { let n = 0; for (const c of chunks.values()) for (const m of c.trees) if (m.userData.lod === 1) n += m.count; return n; } },
    dispose() { dead = true; for (const t of kill) t.dispose(); scene.traverse(o => { if (o.geometry && !Object.values(treeKit).flat().includes(o.geometry)) o.geometry.dispose(); if (o.material) { const u = o.material.userData.u; if (u && u.uHi.value !== blank) u.uHi.value.dispose(); o.material.dispose(); } }); blobs.clear(); } };
};
})();
