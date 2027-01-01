/* Milk Run, part 2: garage, driving, ghosts and the receipt. */
'use strict';
(() => {
const T = THREE, $ = id => document.getElementById(id), { clamp } = MR;
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('milkrun-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('milkrun-' + k, JSON.stringify(v)); } catch {} }, del(k) { try { localStorage.removeItem('milkrun-' + k); } catch {} } };
/* downloaded maps are big, so they live in IndexedDB */
const db = (() => { const open = () => new Promise((ok, no) => { const r = indexedDB.open('milkrun', 1); r.onupgradeneeded = () => r.result.createObjectStore('maps'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const run = (mode, f) => open().then(d => new Promise((ok, no) => { const t = d.transaction('maps', mode), q = f(t.objectStore('maps')); t.oncomplete = () => { d.close(); ok(q.result); }; t.onerror = t.onabort = () => { d.close(); no(t.error); }; }));
  return { get: k => run('readonly', s => s.get(k)).catch(() => null), put: (k, v) => run('readwrite', s => s.put(v, k)).catch(() => {}), del: k => run('readwrite', s => s.delete(k)).catch(() => {}) }; })();

let R, no3D = false; try { R = new T.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); }
catch { no3D = true; const nop = () => {}; R = { shadowMap: {}, capabilities: { maxTextureSize: 2048 }, info: { render: {} }, setPixelRatio: nop, setSize: nop, setViewport: nop, setScissor: nop, setScissorTest: nop, setClearColor: nop, clear: nop, render: nop }; }
R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
let pr = Math.min(devicePixelRatio || 1, 1.75); const touch = matchMedia('(pointer:coarse)').matches; MR.maxTex = Math.min(R.capabilities.maxTextureSize, touch ? 2048 : 4096); document.body.classList.toggle('touch', touch);
const cam = new T.PerspectiveCamera(62, 1, .6, 1400);
const size = () => { R.setPixelRatio(pr); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = innerWidth < innerHeight ? 74 : 60; cam.updateProjectionMatrix(); }; addEventListener('resize', size); size();

/* ---------- cars: [front x, height] profiles, front of the car is +x ---------- */
const BODY = {
  minivan: { n: 'Minivan', L: 5.1, W: 1.98, drag: 1.12, grip: .95, low: [[-2.5, .45], [2.45, .4], [2.52, .72], [2.35, .93], [1.55, 1.08], [-2.5, 1.12]], top: [[1.62, 1.05], [.55, 1.68], [.2, 1.75], [-2.2, 1.73], [-2.46, 1.08]], ax: [1.55, -1.5], r: .34 },
  sedan: { n: 'Sedan', L: 4.8, W: 1.82, drag: 1, grip: 1, low: [[-2.38, .42], [2.35, .38], [2.42, .66], [2.25, .82], [1.1, .96], [-1.6, 1.02], [-2.36, .98]], top: [[1.15, .93], [.35, 1.42], [-.75, 1.45], [-1.75, 1]], ax: [1.48, -1.35], r: .33 },
  suv: { n: 'SUV', L: 4.7, W: 1.92, drag: 1.2, grip: .96, low: [[-2.3, .56], [2.28, .52], [2.36, .85], [2.2, 1.06], [1.1, 1.16], [-2.32, 1.2]], top: [[1.15, 1.13], [.5, 1.7], [-2, 1.72], [-2.28, 1.17]], ax: [1.45, -1.4], r: .38 },
  pickup: { n: 'Pickup', L: 5.5, W: 1.98, drag: 1.25, grip: .9, low: [[-2.72, .6], [2.68, .55], [2.75, .9], [2.6, 1.1], [1.45, 1.2], [-2.74, 1.18]], top: [[1.5, 1.17], [.9, 1.8], [-.55, 1.82], [-.8, 1.17]], ax: [1.75, -1.65], r: .4, bed: true },
  hatch: { n: 'Hatchback', L: 4.1, W: 1.76, drag: 1.02, grip: 1.04, low: [[-2, .42], [2, .38], [2.07, .68], [1.9, .84], [1.05, .98], [-2.03, 1.02]], top: [[1.1, .95], [.35, 1.46], [-1.45, 1.47], [-1.98, .99]], ax: [1.28, -1.25], r: .32 },
  wagon: { n: 'Wagon', L: 4.8, W: 1.82, drag: 1.04, grip: 1, low: [[-2.38, .44], [2.35, .4], [2.42, .68], [2.25, .84], [1.1, .98], [-2.38, 1.03]], top: [[1.15, .95], [.4, 1.47], [-2, 1.48], [-2.34, 1]], ax: [1.45, -1.4], r: .33 } };
const ext = (pts, w, bev) => { const s = new T.Shape(pts.map(p => new T.Vector2(p[0], p[1]))); return new T.ExtrudeGeometry(s, { depth: w - bev * 2, bevelEnabled: bev > 0, bevelSize: bev * .6, bevelThickness: bev, bevelSegments: 2, curveSegments: 1 }).translate(0, 0, -(w - bev * 2) / 2).rotateY(Math.PI / 2); };
function carMesh(c, ghost) {
  const b = BODY[c.body] || BODY.sedan, g = new T.Group(), mk = (o, x = {}) => ghost ? new T.MeshBasicMaterial({ color: '#bfe0ff', transparent: true, opacity: .3, depthWrite: false }) : new T.MeshStandardMaterial({ color: o, roughness: .42, metalness: 0, ...x });
  const paint = mk(c.color), glass = mk('#2b3b4d', { roughness: .2 }), blk = mk('#17181a', { roughness: .9, metalness: 0 }), add = (geo, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = !ghost; g.add(o); return o; };
  add(ext(b.low, b.W, .08), paint); add(ext(b.top, b.W - .3, .05), glass);
  const tp = b.top, ys = Math.max(...tp.map(p => p[1])), rf = tp.filter(p => p[1] > ys - .12), xf = rf[0][0], xr = rf[rf.length - 1][0]; // roof and pillars
  add(ext([[xf + .1, ys - .05], [xf, ys + .05], [xr, ys + .05], [xr - .08, ys - .05]], b.W - .24, .04), paint);
  for (const x of [(xf + xr) / 2 + .05, xr + .05]) add(new T.BoxGeometry(b.W - .22, ys - 1, .09), paint, 0, (ys + 1) / 2, -x);
  if (b.bed) add(new T.BoxGeometry(b.W - .35, .08, 1.75), blk, 0, 1.25, 1.75);
  const Lf = b.low, xf0 = Lf[2][0], xr0 = Lf[0][0];
  const hl = ghost ? mk() : new T.MeshStandardMaterial({ color: '#fff', emissive: '#fff3d0', emissiveIntensity: 1.1 }), tl = ghost ? mk() : new T.MeshStandardMaterial({ color: '#a01612', emissive: '#ff2a1c', emissiveIntensity: .35 });
  for (const s of [-1, 1]) { add(new T.BoxGeometry(.38, .15, .12), hl, s * (b.W / 2 - .3), Lf[2][1] + .02, -xf0 - .0); add(new T.BoxGeometry(.26, .24, .1), tl, s * (b.W / 2 - .24), Lf[Lf.length - 1][1] - .16, -xr0 + .05); add(new T.BoxGeometry(.2, .14, .16), paint, s * (b.W / 2 + .06), tp[0][1] + .12, -tp[0][0] + .32); }
  add(new T.BoxGeometry(b.W * .46, .16, .08), blk, 0, Lf[2][1] - .2, -xf0 - .01); add(new T.BoxGeometry(.5, .15, .05), mk('#eef0ea'), 0, .72, -xr0 + .09);
  const wg = new T.CylinderGeometry(b.r, b.r, .24, 18).rotateZ(Math.PI / 2), hg = new T.CylinderGeometry(b.r * .6, b.r * .6, .26, 10).rotateZ(Math.PI / 2), wheels = [], rim = mk('#b9bec4', { roughness: .3 });
  for (const [i, x] of b.ax.entries()) for (const s of [-1, 1]) { const w = new T.Group(); const t = new T.Mesh(wg, blk), q = new T.Mesh(hg, rim); t.castShadow = !ghost; w.add(t, q); w.position.set(s * (b.W / 2 - .1), b.r, -x); w.rotation.order = 'YXZ'; g.add(w); wheels.push({ w, front: !i }); }
  g.userData = { wheels, tl, b }; return g;
}
const DEF = [{ name: 'The Minivan', body: 'minivan', color: '#8d9299', hp: 248, lb: 4560 }, { name: 'The Hybrid Sedan', body: 'sedan', color: '#3c6e9e', hp: 187, lb: 3680 }, { name: 'Old Pickup', body: 'pickup', color: '#9c2f26', hp: 285, lb: 4900 }];
let cars = store.get('cars', DEF), ci = clamp(store.get('car', 0), 0, cars.length - 1), cond = store.get('cond', 'clear');

/* ---------- garage ---------- */
const gs = new T.Scene(); gs.background = new T.Color('#1b49ad'); gs.add(new T.HemisphereLight('#ffffff', '#3d63b8', 2.2)); const gl = new T.DirectionalLight('#fff', 3); gl.position.set(4, 7, 3); gl.castShadow = true; gl.shadow.mapSize.set(1024, 1024); gs.add(gl);
const floor = new T.Mesh(new T.CylinderGeometry(3.7, 3.7, .2, 48), new T.MeshStandardMaterial({ color: '#2f62cf', roughness: .8 })); floor.position.y = -.1; floor.receiveShadow = true; gs.add(floor);
const gcam = new T.PerspectiveCamera(30, 1, .1, 60); let show;
function showCar() { const c = cars[ci]; if (show) gs.remove(show); show = carMesh(c); gs.add(show); $('carName').textContent = c.name; $('carSpec').textContent = `${BODY[c.body].n}, ${c.hp} hp, ${(+c.lb).toLocaleString()} lb`; store.set('car', ci); }
$('carPrev').onclick = () => { ci = (ci + cars.length - 1) % cars.length; showCar(); }; $('carNext').onclick = () => { ci = (ci + 1) % cars.length; showCar(); };
let editing = -1; const dlg = $('carDlg');
const openCar = i => { editing = i; const c = cars[i] || { name: '', body: 'sedan', color: '#c8342b', hp: 180, lb: 3400 }; $('cName').value = c.name; $('cBody').value = c.body; $('cColor').value = c.color; $('cHp').value = c.hp; $('cLb').value = c.lb; $('cDel').hidden = i < 0 || cars.length < 2; dlg.showModal(); };
$('carEdit').onclick = () => openCar(ci); $('carAdd').onclick = () => openCar(-1); $('cCancel').onclick = () => dlg.close();
$('cDel').onclick = () => { cars.splice(editing, 1); ci = 0; store.set('cars', cars); showCar(); dlg.close(); };
$('carForm').onsubmit = () => { const c = { name: $('cName').value.trim() || 'My car', body: $('cBody').value, color: $('cColor').value, hp: clamp(+$('cHp').value || 150, 40, 900), lb: clamp(+$('cLb').value || 3400, 1200, 9000) }; if (editing < 0) { cars.push(c); ci = cars.length - 1; } else cars[ci = editing] = c; store.set('cars', cars); showCar(); };
const setCond = c => { cond = c; store.set('cond', c); for (const b of $('cond').children) { b.classList.toggle('on', b.dataset.c === c); b.setAttribute('aria-pressed', b.dataset.c === c); } }; for (const b of $('cond').children) b.onclick = () => setCond(b.dataset.c); setCond(cond);

/* ---------- picking a route ---------- */
const place = { from: null, to: null };
const setPlace = (k, p) => { place[k] = p; $(k).value = p ? p.name : ''; $(k).classList.toggle('set', !!p); $(k + 'R').innerHTML = ''; $('go').disabled = !(place.from && place.to); };
for (const k of ['from', 'to']) { const box = $(k + 'R'); $(k).oninput = () => { place[k] = null; $(k).classList.remove('set'); $('go').disabled = true; };
  $(k + 'F').onsubmit = async e => { e.preventDefault(); const q = $(k).value.trim(); if (!q) return; $(k).blur(); box.innerHTML = '<p>Searching…</p>'; const near = place[k === 'to' ? 'from' : 'to'];
    try { let r = await MR.search(q, near); if (near) r = r.sort((a, b) => MR.havKm(near, a) - MR.havKm(near, b)); if (!r.length) { box.innerHTML = '<p>Nothing found. Try adding the town, like “Elm Street, Concord NH”.</p>'; return; }
      box.innerHTML = ''; for (const p of r.slice(0, 5)) { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `${esc(p.name)}<small>${esc(p.rest)}${near ? `, ${(MR.havKm(near, p) * .621).toFixed(1)} mi away` : ''}</small>`; b.onclick = () => setPlace(k, p); box.append(b); } }
    catch { box.innerHTML = '<p>The address search didn’t answer. Try again, or paste map coordinates: in Google Maps, press and hold a spot and copy the numbers.</p>'; } }; }
$('here').onclick = () => { $('fromR').innerHTML = '<p>Finding you…</p>'; if (!navigator.geolocation) { $('fromR').innerHTML = '<p>This browser can’t share its location.</p>'; return; } navigator.geolocation.getCurrentPosition(p => setPlace('from', { lat: p.coords.latitude, lon: p.coords.longitude, name: 'Home', rest: '' }), () => $('fromR').innerHTML = '<p>Location is off for this site. Type the address instead.</p>', { enableHighAccuracy: true, timeout: 12000 }); };
const rid = (a, b) => [a.lat, a.lon, b.lat, b.lon].map(v => (+v).toFixed(4)).join('_');
const fmt = (s, d = 1) => { s = Math.max(0, s); const k = 10 ** d, n = Math.round(s * k), m = Math.floor(n / (60 * k)); return m + ':' + ((n - m * 60 * k) / k).toFixed(d).padStart(d ? 3 + d : 2, '0'); };
function listSaved() { const l = store.get('routes', []); $('savedWrap').hidden = !l.length; $('saved').innerHTML = ''; for (const r of l) { const d = document.createElement('div'); d.className = 'rt'; const best = (store.get('best-' + r.id, {})[cond] || [])[0];
  d.innerHTML = `<button class="r"><strong>${esc(r.a.name)} to ${esc(r.b.name)}</strong><span>${(r.dist / 1609).toFixed(1)} mi, GPS ${fmt(r.gps, 0)}${best ? `, best ${fmt(best.t)} (${esc(best.who || best.car)})` : ''}</span></button><button class="x">Remove</button>`;
  d.children[0].onclick = () => start(r.a, r.b); d.children[1].onclick = () => { store.set('routes', store.get('routes', []).filter(q => q.id !== r.id)); store.del('best-' + r.id); for (const c of ['clear', 'night', 'snow']) store.del('ghost-' + r.id + c); db.del(r.id); listSaved(); }; $('saved').append(d); } }
$('cond').addEventListener('click', listSaved);
$('go').onclick = () => start(place.from, place.to); $('demo').onclick = () => start(null);

let data, world, id, mode = 'menu';
const say = (t, f) => { $('loadMsg').textContent = t; $('bar').style.width = f * 100 + '%'; }, tick = () => new Promise(r => setTimeout(r, 40));
async function start(a, b) { initSound(); $('msg').textContent = ''; $('load').hidden = false; $('menu').hidden = true; mode = 'load';
  try { if (!a) { id = 'sample'; data = MR.sampleTown(); } else { id = rid(a, b); say('Opening your route', .05); data = await db.get(id);
      if (!data) { data = await MR.download(a, b, say); if (!data.note) await db.put(id, data); }
      const l = store.get('routes', []).filter(r => r.id !== id); l.unshift({ id, a: data.a, b: data.b, dist: data.route.distance, gps: data.route.duration }); store.set('routes', l.slice(0, 20)); }
    say('Planting trees and painting lines', .85); await tick(); makeWorld(); say('', 1); $('load').hidden = true; if (location.hash === '#check') { check(); return; } if (no3D) { menu(); $('msg').textContent = 'This browser can’t draw 3D graphics. Try Safari or Chrome on your phone.'; return; } begin(); }
  catch (e) { console.error(e); menu(); $('msg').textContent = e.message && !/HTTP|fetch|abort|undefined|null/i.test(e.message) ? e.message : 'That route didn’t load. Check your connection and try again in a minute.'; } }
function makeWorld() { if (world) world.dispose(); world = MR.build(data, cond); }
function menu() { mode = 'menu'; $('menu').hidden = false; for (const k of ['load', 'hud', 'pause', 'done']) $(k).hidden = true; listSaved(); hush(); }

/* milk-run/#check : builds a route, sends the robot driver down it and shows a flat map with the numbers */
function check() { begin(); mode = 'check'; P.auto = true; const W = world, path = [], t0 = performance.now(); let n = 0, stuck = 0, maxStep = 0, y = P.y; mode = 'race'; while (mode === 'race' && n++ < 120 * 1500) { step(1 / 120); maxStep = Math.max(maxStep, Math.abs(P.y - y)); y = P.y; if (n % 30 === 0) path.push([P.x, P.z]); stuck = Math.abs(P.f || 0) < .5 && P.t > 2 ? stuck + 1 : 0; if (stuck > 600) { reset(); stuck = 0; path.resets = (path.resets || 0) + 1; } }
  const L = W.line, xs = L.map(q => q.x), zs = L.map(q => q.z), a = Math.min(...xs) - 150, b = Math.min(...zs) - 150, s = 560 / Math.max(Math.max(...xs) - a + 150, Math.max(...zs) - b + 150), c = document.createElement('canvas'); c.width = c.height = 560; c.style.cssText = 'position:fixed;left:0;top:0;z-index:9;background:#dfe8cf'; const g = c.getContext('2d'); g.setTransform(s, 0, 0, s, -a * s, -b * s);
  g.fillStyle = '#5b9bd0'; for (const r of W.area.water) { g.beginPath(); for (const p of r) p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.fill('evenodd'); } const all = h => new Set([...h.m.values()].flat());
  for (const q of all(W.segs)) { g.lineWidth = q.w; g.strokeStyle = q.r.bridge ? '#d08020' : '#777'; g.beginPath(); g.moveTo(q.x1, q.z1); g.lineTo(q.x2, q.z2); g.stroke(); } g.lineWidth = 2; g.strokeStyle = '#a33'; g.beginPath(); for (const q of all(W.walls)) { g.moveTo(q.x1, q.z1); g.lineTo(q.x2, q.z2); } g.stroke(); g.strokeStyle = '#06f'; g.lineWidth = 5; g.beginPath(); path.forEach(q => g.lineTo(...q)); g.stroke(); document.body.append(c);
  const ys = L.map(q => q.y), d = document.createElement('pre'); d.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:9;background:#fff;color:#000;padding:8px;font-size:13px;white-space:pre-wrap'; d.textContent = JSON.stringify({ result: mode, drive: +P.t.toFixed(1), gps: W.gpsTime, metres: W.dist, ...W.count, hits: P.hits, resets: path.resets || 0, climb: [Math.min(...ys).toFixed(0), Math.max(...ys).toFixed(0)], biggestStep: +maxStep.toFixed(2), simMs: Math.round(performance.now() - t0), note: data.note, steps: W.steps.map(q => q.name) }); document.body.append(d); mode = 'check'; }

/* ---------- race ---------- */
let P, me, ghost, gRec, best, traffic, fx, snowP, tSkip = 0, view = store.get('view', 0), mini, holdMsg = 0;
const COND = { clear: 1, night: 1, snow: .52 };
function begin() {
  const W = world, L = W.line, c = cars[ci], q = L[0]; for (const o of [me, ghost, fx, snowP, ...(traffic || []).map(t => t.m)]) if (o) o.parent && o.parent.remove(o);
  me = carMesh(c); W.scene.add(me); me.rotation.order = 'YXZ';
  P = { x: q.x - q.dz * q.off, z: q.z + q.dx * q.off, y: q.y, vy: 0, h: Math.atan2(q.dx, -q.dz), vx: 0, vz: 0, steer: 0, i: 0, max: 0, t: 0, cd: 3.6, rec: [], sp: [], hits: 0, top: 0, c, b: BODY[c.body], m: c.lb * .4536, kw: c.hp * 745.7, roll: 0, pit: 0, slip: 0, spin: 0, air: 0 };
  gRec = store.get('ghost-' + id + cond, null); best = gRec && gRec.sp; if (gRec) { ghost = carMesh(gRec.car, true); ghost.rotation.order = 'YXZ'; W.scene.add(ghost); } else ghost = null;
  if (cond === 'night') { const s = new T.SpotLight('#fff1cf', 260, 75, .55, .6, 1.3); s.position.set(0, 1.1, -1.6); s.target.position.set(0, -.6, -18); me.add(s, s.target); }
  const r = MR.rng(99), total = (L.length - 1) * W.ST; traffic = []; const n = Math.min(26, Math.floor(total / 170)), cols = ['#d8dadd', '#2b2f36', '#8b1f22', '#2f4a72', '#6f7377', '#f1f1ee', '#3f5b45'], ks = Object.keys(BODY);
  for (let i = 0; i < n; i++) { const m = carMesh({ body: ks[r() * ks.length | 0], color: cols[r() * cols.length | 0] }); m.rotation.order = 'YXZ'; const t = { s: 90 + (total - 130) * (i + r() * .7) / n, dir: i % 3 ? -1 : 1, m, v: 0, y: 0, hit: 0 }; t.y = L[t.s / W.ST | 0].y; W.scene.add(m); traffic.push(t); }
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(new Float32Array(90 * 3), 3)); fx = new T.Points(sg, new T.PointsMaterial({ color: cond === 'snow' ? '#fff' : '#d9d4c8', size: .7, transparent: true, opacity: .45, depthWrite: false })); fx.frustumCulled = false; fx.userData.p = Array.from({ length: 90 }, () => ({ l: 0, x: 0, y: -99, z: 0 })); fx.userData.k = 0; W.scene.add(fx);
  snowP = null; if (cond === 'snow') { const g = new T.BufferGeometry(), a = new Float32Array(900 * 3); for (let i = 0; i < 900; i++) { a[i * 3] = (r() - .5) * 60; a[i * 3 + 1] = r() * 24; a[i * 3 + 2] = (r() - .5) * 60; } g.setAttribute('position', new T.BufferAttribute(a, 3)); snowP = new T.Points(g, new T.PointsMaterial({ color: '#fff', size: .16 })); snowP.frustumCulled = false; W.scene.add(snowP); }
  mini = null; drawMini(); camPos = null; for (const k of ['menu', 'pause', 'done']) $(k).hidden = true; $('hud').hidden = false; $('delta').textContent = ''; mode = 'race'; last = 0; if (data.note) { holdMsg = 1; $('street').textContent = data.note; }
}
const keys = {}, inp = { steer: 0, gas: 0, brake: 0, drift: 0 };
const KM = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 'h' };
addEventListener('keydown', e => { if (mode !== 'race') { if (e.code === 'Escape' && mode === 'pause') resume(); return; } const k = KM[e.code]; if (k) { keys[k] = 1; e.preventDefault(); } else if (!e.repeat) { if (e.code === 'KeyR') reset(); if (e.code === 'KeyC') nextView(); if (e.code === 'Escape' || e.code === 'KeyP') pause(); } });
addEventListener('keyup', e => { const k = KM[e.code]; if (k) keys[k] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; letGo(); });
const letGo = () => { inp.steer = inp.gas = inp.brake = inp.drift = 0; $('knob').style.transform = ''; for (const b of $('pedals').children) b.classList.remove('on'); };
{ const s = $('steer'); let pid = null; const mv = e => { const r = s.getBoundingClientRect(), w = r.width / 2 - 34, d = clamp((e.clientX - r.left - r.width / 2) / w, -1, 1); inp.steer = Math.sign(d) * Math.abs(d) ** 1.35; $('knob').style.transform = `translateX(${d * w}px)`; }; s.onpointerdown = e => { pid = e.pointerId; s.setPointerCapture(pid); mv(e); }; s.onpointermove = e => { if (e.pointerId === pid) mv(e); }; s.onpointerup = s.onpointercancel = e => { if (e.pointerId === pid) { pid = null; inp.steer = 0; $('knob').style.transform = ''; } };
  for (const [b, k] of [['pGas', 'gas'], ['pBrake', 'brake'], ['pDrift', 'drift']]) { const el = $(b), off = () => { inp[k] = 0; el.classList.remove('on'); }; el.onpointerdown = e => { el.setPointerCapture(e.pointerId); inp[k] = 1; el.classList.add('on'); }; el.onpointerup = el.onpointercancel = off; el.oncontextmenu = e => e.preventDefault(); } }
const nextView = () => { view = (view + 1) % 3; store.set('view', view); camPos = null; };
const reset = () => { if (!P) return; const q = world.line[P.i]; P.x = q.x - q.dz * q.off; P.z = q.z + q.dx * q.off; P.y = q.y; P.h = Math.atan2(q.dx, -q.dz); P.vx = P.vz = P.vy = 0; camPos = null; for (const t of traffic) if (Math.hypot(t.m.position.x - P.x, t.m.position.z - P.z) < 18) clearCar(t); };
const clearCar = t => { const total = (world.line.length - 1) * world.ST; t.s = 30 + (t.s + total * .45) % Math.max(1, total - 70); t.hit = 0; t.v = 0; };
const pause = () => { if (mode !== 'race') return; mode = 'pause'; $('pause').hidden = false; letGo(); hush(); }, resume = () => { mode = 'race'; $('pause').hidden = true; last = 0; };
$('bPause').onclick = pause; $('bCam').onclick = nextView; $('bReset').onclick = reset; $('resume').onclick = resume; $('restart').onclick = $('again').onclick = begin; $('quit').onclick = $('quit2').onclick = menu;
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
$('swap').onclick = () => { if (id === 'sample') { menu(); return; } start(data.b, data.a); };

function auto() { // a robot driver, used to test routes
  const L = world.line, v = Math.hypot(P.vx, P.vz), ST = world.ST, a = L[Math.min(L.length - 1, P.i + Math.round((5 + v * .5) / ST))], tx = a.x - a.dz * a.off, tz = a.z + a.dx * a.off; let d = Math.atan2(tx - P.x, -(tz - P.z)) - P.h; d = Math.atan2(Math.sin(d), Math.cos(d)); let vm = 40; const A = 10 * COND[cond];
  for (let k = 2; k < 30 && P.i + k + 3 < L.length; k++) { const p = L[P.i + k - 2], q = L[P.i + k + 3], cr = Math.acos(clamp(p.dx * q.dx + p.dz * q.dz, -1, 1)) / (5 * ST), vc = Math.sqrt(A / Math.max(.003, cr)) * .85; vm = Math.min(vm, Math.sqrt(vc * vc + 2 * 6 * COND[cond] * Math.max(0, k - 3) * ST)); }
  return { steer: clamp(d * 2.4, -1, 1), gas: v < vm ? 1 : 0, brake: v > vm + 1.5 ? 1 : 0, drift: 0 }; }

function step(dt) {
  const W = world, L = W.line; if (P.cd > 0) { P.cd -= dt; const n = Math.ceil(P.cd - .6); if (n !== P.cn) { P.cn = n; $('big').textContent = n > 0 ? n : 'Go!'; beep(n > 0 ? 440 : 880); } if (P.cd > 0 && P.cd > .6) { settle(dt); return; } if (P.cd <= 0) $('big').textContent = ''; }
  P.t += dt; const I = P.auto ? auto() : { steer: clamp(inp.steer + (keys.r ? 1 : 0) - (keys.l ? 1 : 0), -1, 1), gas: inp.gas || keys.u ? 1 : 0, brake: inp.brake || keys.d ? 1 : 0, drift: inp.drift || keys.h ? 1 : 0 };
  const sx = Math.sin(P.h), sz = -Math.cos(P.h); let f = P.vx * sx + P.vz * sz, s = -P.vx * sz + P.vz * sx; const av = Math.abs(f), paved = W.paved(P.x, P.z), mu = COND[cond] * (paved ? 1 : .6) * P.b.grip;
  P.steer += (I.steer - P.steer) * Math.min(1, dt * (Math.abs(I.steer) > Math.abs(P.steer) ? 7 : 11));
  const gy = (W.ground(P.x + sx * 1.5, P.z + sz * 1.5, P.y + .5) - W.ground(P.x - sx * 1.5, P.z - sz * 1.5, P.y + .5)) / 3, grade = clamp(gy, -.35, .35);
  let a = 0; if (I.gas) a += f < -.5 ? 11 * mu : Math.min(6.2 * mu, 1.35 * P.kw / (P.m * Math.max(3, av))); if (I.brake) a += f > .6 ? -12 * mu : (f > -9 ? -4 * mu : 0);
  a -= 8 * grade + Math.sign(f) * (.25 + P.b.drag * .00125 * f * f + (paved ? 0 : .22 * av)); if (I.drift && av > 2) a -= Math.sign(f) * 3 * mu;
  f += a * dt; if (!I.gas && !I.brake && Math.abs(f) < .25 && Math.abs(grade) < .06) f = 0;
  const lat = 13.5 * mu * (I.drift ? 1.35 : 1), want = f * P.steer * .62 / (2.8 + av * .03), lim = lat / Math.max(3, av), yaw = clamp(want, -lim, lim) * (I.drift && av > 5 ? 1.3 : 1); P.h += yaw * dt;
  const nx = Math.sin(P.h), nz = -Math.cos(P.h), ox = sx * f + -sz * s, oz = sz * f + sx * s; f = ox * nx + oz * nz; s = -ox * nz + oz * nx; const hold = I.drift ? 1.5 : 8 * mu; s *= Math.exp(-hold * dt); P.slip = Math.abs(s) + Math.max(0, Math.abs(want) - lim) * 3 * (av > 6 ? 1 : 0);
  P.vx = nx * f - nz * s; P.vz = nz * f + nx * s; P.x += P.vx * dt; P.z += P.vz * dt; P.f = f; P.spin += f * dt / P.b.r; P.gas = I.gas; P.brk = I.brake; P.top = Math.max(P.top, av);
  /* walls, trunks, other cars */
  const bump = (nx, nz, pen, e) => { P.x += nx * pen; P.z += nz * pen; const vn = P.vx * nx + P.vz * nz; if (vn < 0) { P.vx -= nx * vn * (1 + e); P.vz -= nz * vn * (1 + e); P.vx *= .985; P.vz *= .985; if (vn < -2.5) { thud(-vn); P.hits++; } } };
  for (const o of [1.35, -1.35]) { const cx = P.x + nx * o, cz = P.z + nz * o; for (const w of W.walls.get(cx, cz)) { if (w.y !== undefined && Math.abs(w.y - P.y) > 3) continue; const q = MR.segDist(cx, cz, w); if (q.d < 1 && q.d > .001) bump((cx - q.px) / q.d, (cz - q.pz) / q.d, 1 - q.d, .25); } for (const t of W.trunks.get(cx, cz)) { const d = Math.hypot(cx - t.x, cz - t.z); if (d < 1.15 && d > .001) bump((cx - t.x) / d, (cz - t.z) / d, 1.15 - d, .2); } }
  for (const t of traffic) { const total = (L.length - 1) * W.ST, i = clamp(Math.round(t.s / W.ST), 0, L.length - 1), q = L[i]; let v = q.v * .447 * .85; const dx = P.x - t.m.position.x, dz = P.z - t.m.position.z, d = Math.hypot(dx, dz), ahead = (dx * q.dx + dz * q.dz) * t.dir; t.jam = d < 9 && Math.abs(P.f || 0) < 3 ? (t.jam || 0) + dt : 0; if (t.jam > 2) { t.jam = 0; clearCar(t); } if (d < 14 && ahead > 0) v = 0; if (t.hit > 0) { t.hit -= dt; v = 0; } t.v += clamp(v - t.v, -9 * dt, 3 * dt); t.s += t.v * t.dir * dt; if (t.s > total - 30) t.s = 20; if (t.s < 20) t.s = total - 40;
    const k = clamp(t.s / W.ST, 0, L.length - 1.01), n = k | 0, u = k - n, A = L[n], B = L[n + 1], o = A.one ? 0 : t.dir * A.off, hx = A.dx + (B.dx - A.dx) * u, hz = A.dz + (B.dz - A.dz) * u; t.y = A.y + (B.y - A.y) * u; t.m.position.set(A.x + (B.x - A.x) * u - hz * o, t.y, A.z + (B.z - A.z) * u + hx * o); t.m.rotation.y = -Math.atan2(hx * t.dir, -hz * t.dir); t.m.rotation.x = Math.atan((B.y - A.y) / W.ST) * t.dir; t.m.visible = d < 500 && !(A.one && t.dir < 0);
    if (d < 5 && t.m.visible && Math.abs(t.y - P.y) < 2.5) for (const o1 of [1.3, -1.3]) for (const o2 of [1.3, -1.3]) { const ax = P.x + nx * o1 - t.m.position.x - hx * o2, az = P.z + nz * o1 - t.m.position.z - hz * o2, r = Math.hypot(ax, az); if (r < 1.85 && r > .001) { bump(ax / r, az / r, 1.85 - r, .35); t.hit = .4; } } }
  settle(dt);
  if (W.wet(P.x, P.z) && P.y < W.terr(P.x, P.z) + 1) { flash('Splash!'); reset(); }
  /* progress along the route */
  let bi = P.i, bd = 1e9; const scan = (a, b, k = 1) => { for (let i = Math.max(0, a); i < Math.min(L.length, b); i += k) { const d = (L[i].x - P.x) ** 2 + (L[i].z - P.z) ** 2; if (d < bd) { bd = d; bi = i; } } }; scan(P.i - 15, P.i + 40); if (bd > 1600) { bd = 1e9; scan(0, L.length, 2); } P.i = bi; P.off = Math.sqrt(bd);
  if (bi > P.max && bd < 900) { for (let k = P.max + 1; k <= bi; k++) P.sp[k] = +P.t.toFixed(2); P.max = bi; }
  if (P.off > 330) { flash('Back to the route'); reset(); }
  if (P.rec.length < P.t * 8) P.rec.push([+P.x.toFixed(1), +P.y.toFixed(1), +P.z.toFixed(1), +P.h.toFixed(2)]);
  const F = L[L.length - 1], left = (F.x - P.x) * F.dx + (F.z - P.z) * F.dz; if ((left < 1 && Math.hypot(F.x - P.x, F.z - P.z) < 16) && P.t > 3) finish();
}
function settle(dt) { const g = world.ground(P.x, P.z, P.y); if (P.y > g + .05) { P.vy -= 14 * dt; P.y += P.vy * dt; if (P.y <= g) { if (P.vy < -4) thud(3); P.y = g; P.vy = 0; } } else { const v = (g - P.y) / dt; P.y = g > P.y ? Math.min(g, P.y + dt * (4 + Math.abs(P.f || 0) * .5)) : g; P.vy = clamp(v * .6, -6, 5); } }
let flT; const flash = t => { $('big').textContent = t; clearTimeout(flT); flT = setTimeout(() => { if (P.cd <= 0) $('big').textContent = ''; }, 1100); };

/* ---------- drawing ---------- */
let camPos = null; const cl = new T.Vector3();
function draw(dt) { const W = world, sx = Math.sin(P.h), sz = -Math.cos(P.h), v = P.f || 0, y = P.y, gf = W.ground(P.x + sx * 1.5, P.z + sz * 1.5, y + .6), gb = W.ground(P.x - sx * 1.5, P.z - sz * 1.5, y + .6), gr = W.ground(P.x - sz * .8, P.z + sx * .8, y + .6), gl2 = W.ground(P.x + sz * .8, P.z - sx * .8, y + .6);
  const k = Math.min(1, dt * 12); P.pit += (Math.atan((gf - gb) / 3) + (P.gas ? .012 : 0) - (P.brk && v > 1 ? .025 : 0) - P.pit) * k; P.roll += (Math.atan((gl2 - gr) / 1.6) + P.steer * Math.min(1, v / 18) * .06 - P.roll) * k;
  me.position.set(P.x, y, P.z); me.rotation.set(P.pit, -P.h, P.roll); for (const { w, front } of me.userData.wheels) { w.rotation.y = front ? -P.steer * .45 : 0; w.rotation.x = -P.spin; } me.userData.tl.emissiveIntensity = P.brk ? 2.6 : cond === 'night' ? .8 : .35;
  me.visible = view !== 2;
  if (ghost) { const r = gRec.rec, t = P.t * 8, i = Math.min(r.length - 2, t | 0), u = clamp(t - i, 0, 1), a = r[i], b = r[i + 1]; if (a && b) { ghost.position.set(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u); ghost.rotation.y = -(a[3] + (b[3] - a[3]) * u); ghost.visible = ghost.position.distanceTo(me.position) > 3.5; } }
  /* camera */
  const D = [[6.8, 2.5, 1.2], [11, 4.6, 1.1]][view]; if (D) { const sp = Math.hypot(P.vx, P.vz), lx = sp > 3 && v > 0 ? P.vx / sp * .4 + sx * .6 : sx, lz = sp > 3 && v > 0 ? P.vz / sp * .4 + sz * .6 : sz, tx = P.x - lx * D[0], tz = P.z - lz * D[0]; if (!camPos) camPos = new T.Vector3(tx, y + D[1], tz); const q = 1 - Math.exp(-dt * 9); camPos.x += P.vx * dt * .94 + (tx - camPos.x - P.vx * dt * .94) * q; camPos.z += P.vz * dt * .94 + (tz - camPos.z - P.vz * dt * .94) * q; camPos.y += (Math.max(y + D[1], W.terr(camPos.x, camPos.z) + 1.2) - camPos.y) * (1 - Math.exp(-dt * 7)); cam.position.copy(camPos); cl.set(P.x + sx * 5, y + D[2], P.z + sz * 5); cam.up.set(0, 1, 0); cam.lookAt(cl); }
  else { cam.position.set(P.x + sx * .6, y + 1.35, P.z + sz * .6); cl.set(P.x + sx * 20, y + 1.3 + Math.sin(P.pit) * 20, P.z + sz * 20); cam.up.set(sz * P.roll, 1, -sx * P.roll).normalize(); cam.lookAt(cl); }
  W.sun.position.set(P.x + 70, y + 120, P.z + 55); W.sun.target.position.set(P.x, y, P.z);
  /* dust and smoke */
  const U = fx.userData, pa = fx.geometry.attributes.position; if (mode === 'race' && Math.abs(v) > 4 && (P.slip > 2.2 || !W.paved(P.x, P.z))) { const q = U.p[U.k = (U.k + 1) % 90], e = U.k % 2 ? .8 : -.8; Object.assign(q, { l: .9, x: P.x - sx * 1.6 - sz * e, y: y + .25, z: P.z - sz * 1.6 + sx * e }); } U.p.forEach((q, i) => { if (q.l > 0) { q.l -= dt; q.y += dt * .8; } else q.y = -99; pa.setXYZ(i, q.x, q.y, q.z); }); pa.needsUpdate = true;
  if (snowP) { const a = snowP.geometry.attributes.position; for (let i = 0; i < a.count; i++) { let yy = a.getY(i) - dt * 3.2; if (yy < -3) yy += 24; a.setY(i, yy); } a.needsUpdate = true; const g = 60; snowP.position.set(Math.round(cam.position.x / 4) * 4, cam.position.y - 6, Math.round(cam.position.z / 4) * 4); void g; }
  hud(); R.setScissorTest(false); R.setViewport(0, 0, innerWidth, innerHeight); R.render(W.scene, cam); }
const ROT = { 'straight': 0, 'slight right': 40, 'right': 90, 'sharp right': 135, 'uturn': 180, 'sharp left': -135, 'left': -90, 'slight left': -40 }; let hudN = 0;
function hud() { if (hudN++ % 3) return; const W = world; $('mph').textContent = Math.round(Math.abs(P.f || 0) * 2.237); $('time').textContent = fmt(P.t);
  if (best && P.max > 3 && best[P.max] != null && P.sp[P.max] != null) { const d = P.sp[P.max] - best[P.max]; $('delta').textContent = (d < 0 ? '−' : '+') + Math.abs(d).toFixed(1); $('delta').className = d < 0 ? 'up' : 'down'; } else $('delta').textContent = 'GPS says ' + fmt(W.gpsTime, 0);
  const S = W.steps.find((s, i) => i && s.i > P.i + 1) || W.steps[W.steps.length - 1], m = Math.max(0, (S.i - P.i) * W.ST), ft = m * 3.281; $('tDist').textContent = P.off > 45 ? 'Off route' : ft > 1000 ? (m / 1609).toFixed(1) + ' mi' : Math.round(ft / 50) * 50 + ' ft'; $('tName').textContent = S.type === 'arrive' ? data.b.name : S.name || 'Keep going'; $('arrow').style.transform = `rotate(${S.type === 'arrive' ? 0 : ROT[S.mod] ?? 0}deg)`;
  if (P.t > 7) holdMsg = 0; if (!holdMsg) { const n = W.near(P.x, P.z); $('street').textContent = n.s && n.d < 2 ? n.s.r.name : ''; } drawMini(); }
function drawMini() { const c = $('mini'), g = c.getContext('2d'), L = world.line; if (!mini) { let a = 1e9, b = 1e9, d = -1e9, e = -1e9; for (const q of L) { a = Math.min(a, q.x); d = Math.max(d, q.x); b = Math.min(b, q.z); e = Math.max(e, q.z); } const s = 180 / Math.max(d - a, e - b, 1); mini = { s, x: 110 - (a + d) / 2 * s, z: 110 - (b + e) / 2 * s }; }
  const p = (x, z) => [x * mini.s + mini.x, z * mini.s + mini.z], dot = (x, z, col, r) => { g.fillStyle = col; g.beginPath(); g.arc(...p(x, z), r, 0, 7); g.fill(); }; g.clearRect(0, 0, 220, 220); g.lineWidth = 9; g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#fff'; g.beginPath(); L.forEach((q, i) => i % 3 && i < L.length - 1 || g.lineTo(...p(q.x, q.z))); g.stroke(); const F = L[L.length - 1]; dot(F.x, F.z, '#e5322d', 11); if (ghost) dot(ghost.position.x, ghost.position.z, '#9fd0ff', 9); dot(P.x, P.z, '#ffd23e', 12); }

/* ---------- the receipt ---------- */
function medal(t, g) { const r = t / g; return r < .5 ? ['Express lane', '#1d7a46'] : r < .65 ? ['Fresh', '#1b49ad'] : r < .85 ? ['Before the ice cream melts', '#9a5b00'] : r < 1 ? ['Beat the GPS', '#555'] : ['GPS wins', '#a3211d']; }
function finish() { mode = 'done'; hush(); beep(988); const W = world, t = P.t, lines = []; P.sp[W.line.length - 1] = +t.toFixed(2);
  const at = i => { for (let k = i; k < W.line.length; k++) if (P.sp[k] != null) return P.sp[k]; return t; }; W.steps.forEach((s, i) => { const n = W.steps[i + 1]; if (!n) return; const d = at(n.i) - at(s.i || 1), nm = s.name || 'Side street', l = lines[lines.length - 1]; if (n.i - s.i < 4 && lines.length) { l.d += d; return; } if (l && l.nm === nm) l.d += d; else lines.push({ nm, d }); });
  let show = lines; if (lines.length > 9) { const keep = new Set([...lines].sort((a, b) => b.d - a.d).slice(0, 8)), rest = lines.filter(l => !keep.has(l)); show = lines.filter(l => keep.has(l)); show.push({ nm: `${rest.length} short streets`, d: rest.reduce((s, l) => s + l.d, 0) }); }
  const all = store.get('best-' + id, {}), L = all[cond] = all[cond] || [], prev = L[0] && L[0].t, e = { t: +t.toFixed(2), car: P.c.name, who: store.get('who', '') }; L.push(e); L.sort((a, b) => a.t - b.t); L.splice(8); const save = () => store.set('best-' + id, all); save(); const rec = L[0] === e; if (rec) store.set('ghost-' + id + cond, { t: e.t, rec: P.rec, sp: P.sp, car: P.c });
  const g = W.gpsTime, [mn, mc] = medal(t, g), ln = (a, b, c = '') => `<div class="l ${c}"><span>${esc(a)}</span><span>${b}</span></div>`;
  const board = () => L.map((r, i) => ln(`${i + 1}. ${r.who || r.car}${r === e ? ' ◂' : ''}`, fmt(r.t))).join('');
  $('receipt').innerHTML = `<h2>Milk Run</h2><p class="c">${esc(data.a.name)} to ${esc(data.b.name)}<br>${esc(P.c.name)}, ${(W.dist / 1609).toFixed(1)} mi, ${cond}</p><hr>${show.map(l => ln(l.nm, fmt(l.d))).join('')}<hr>${ln('GPS price', fmt(g))}${ln(t < g ? 'You saved' : 'Over by', fmt(Math.abs(g - t)))}${ln('TOTAL', fmt(t), 't')}<span class="stamp" style="color:${mc}">${mn}</span><hr>${ln('Top speed', Math.round(P.top * 2.237) + ' mph')}${ln('Dents', P.hits)}${rec ? ln('New record', prev ? '−' + (prev - t).toFixed(1) + 's' : 'first run') : ln('Record', '+' + (t - prev).toFixed(1) + 's')}<hr><div class="l"><label for="who">Driver</label><input id="who" maxlength="14" placeholder="Your name" value="${esc(e.who)}"></div><div id="board">${board()}</div>`;
  $('who').oninput = ev => { e.who = ev.target.value.trim(); store.set('who', e.who); save(); $('board').innerHTML = board(); }; $('swap').hidden = id === 'sample'; $('hud').hidden = true; $('done').hidden = false; $('done').scrollTop = 0; }

/* ---------- sound ---------- */
let ac, eng, eg, sk, muted = store.get('mute', false);
function initSound() { if (ac) { ac.resume(); return; } try { ac = new (window.AudioContext || webkitAudioContext)(); eg = ac.createGain(); eg.gain.value = 0; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; eng = [1, 2.01, .5].map((k, i) => { const o = ac.createOscillator(); o.type = i ? 'triangle' : 'sawtooth'; o.connect(f); o.start(); return [o, k]; }); f.connect(eg).connect(ac.destination);
  const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const n = ac.createBufferSource(); n.buffer = b; n.loop = true; const bf = ac.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 1100; bf.Q.value = 2; sk = ac.createGain(); sk.gain.value = 0; n.connect(bf).connect(sk).connect(ac.destination); n.start(); } catch { ac = null; } }
const hush = () => { if (ac && eg) { eg.gain.setTargetAtTime(0, ac.currentTime, .05); sk.gain.setTargetAtTime(0, ac.currentTime, .05); } };
function sound() { if (!ac) return; const v = Math.abs(P.f || 0), gear = [0, 7, 13, 20, 29, 40, 99].findIndex((x, i, a) => v < a[i + 1]), lo = [0, 7, 13, 20, 29, 40][gear] || 0, hi = [7, 13, 20, 29, 40, 60][gear] || 60, rpm = .35 + (v - lo) / (hi - lo) * .5 + (gear ? .12 : 0), t = ac.currentTime; for (const [o, k] of eng) o.frequency.setTargetAtTime((45 + rpm * 95) * k, t, .05); eg.gain.setTargetAtTime(muted ? 0 : .03 + (P.gas ? .05 : 0), t, .06); sk.gain.setTargetAtTime(muted ? 0 : clamp((P.slip - 2) * .03, 0, .12) * (cond === 'snow' ? .3 : 1), t, .05); }
function beep(f) { if (!ac || muted) return; const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.12, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + .3); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + .3); }
let thT = 0; function thud(v) { if (!ac || muted || ac.currentTime - thT < .12) return; thT = ac.currentTime; const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(130, thT); o.frequency.exponentialRampToValueAtTime(35, thT + .2); g.gain.setValueAtTime(clamp(v * .05, .08, .5), thT); g.gain.exponentialRampToValueAtTime(.001, thT + .25); o.connect(g).connect(ac.destination); o.start(); o.stop(thT + .26); }
const mt = () => $('mute').textContent = 'Sound: ' + (muted ? 'off' : 'on'); $('mute').onclick = () => { muted = !muted; store.set('mute', muted); mt(); }; mt();

/* ---------- loop ---------- */
let last = 0, acc = 0, slow = 0, frames = 0;
function loop(now) { requestAnimationFrame(loop); const dt = last ? Math.min(.1, (now - last) / 1000) : 1 / 60; last = now;
  if (mode === 'menu') { const r = $('stage').getBoundingClientRect(); R.setScissorTest(false); R.setViewport(0, 0, innerWidth, innerHeight); R.setClearColor('#1b49ad'); R.clear(); if (show && r.bottom > 0) { show.rotation.y = now / 2600; const y = innerHeight - r.bottom; R.setViewport(r.left, y, r.width, r.height); R.setScissor(r.left, y, r.width, r.height); R.setScissorTest(true); gcam.aspect = r.width / r.height; const d = r.width / r.height > 1.9 ? 13 : 16; gcam.position.set(0, d * .27, d); gcam.lookAt(0, .55, 0); gcam.updateProjectionMatrix(); const tm = R.toneMapping; R.toneMapping = T.NoToneMapping; R.render(gs, gcam); R.toneMapping = tm; } return; }
  if (mode === 'race') { acc += dt; while (acc > 1 / 120 && mode === 'race') { step(1 / 120); acc -= 1 / 120; } if (mode !== 'race') return; draw(dt); sound(); if (++frames > 60) { slow = dt > 1 / 38 ? slow + 1 : Math.max(0, slow - 1); if (slow > 70) { slow = 0; frames = 0; if (pr > 1) { pr = Math.max(1, pr - .35); size(); } else if (R.shadowMap.enabled) { R.shadowMap.enabled = false; world.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); } } } } }
MR.test = { get P() { return P; }, get world() { return world; }, get mode() { return mode; }, step, draw, start, setCond, info: () => R.info.render, R, cam };
showCar(); listSaved(); requestAnimationFrame(loop);
})();
