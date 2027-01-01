/* Milk Run, free drive: Creamery Corners, a town nobody lives in. Everything here is made up, so there is no one's
   address in it, and it is built from numbers alone, so every player gets exactly the same streets. */
'use strict';
MR.town = () => {
  const R = MR.rng(77), LAT = 30, LON = -45, KX = 111320 * Math.cos(LAT * Math.PI / 180), KY = 110540, EDGE = 292;
  const lon = x => LON + x / KX, lat = z => LAT - z / KY, ll = q => ({ lon: lon(q[0]), lat: lat(q[1]) });
  /* plans are drawn on a square grid, then bent a little so no street is ruler straight */
  const W = (x, z) => [x + 15 * Math.sin(z / 92) + 5 * Math.sin(x / 61), z + 13 * Math.sin(x / 101 + .8) + 4 * Math.sin(z / 57)], turn = (x, z) => { const a = W(x - 2, z), b = W(x + 2, z); return Math.atan2(b[1] - a[1], b[0] - a[0]); };
  const box = (x, z, w, d, rot = 0) => { const c = W(x, z), a = turn(x, z) + rot, C = Math.cos(a), S = Math.sin(a); return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(q => [c[0] + q[0] * C - q[1] * S, c[1] + q[0] * S + q[1] * C]); };
  const osm = []; let id = 1; const way = (tags, p) => osm.push({ type: 'way', id: 't' + id++, tags, geometry: p.map(ll) }), ring = p => [...p, p[0]];

  /* ---- streets ---- */
  const G = [-240, -120, 0, 120, 240], NX = ['Cream Line Drive', 'Cow Path', 'Dairy Road', 'Two Percent Lane', 'Heavy Cream Way'], NZ = ['Butterfly Road', 'Half Pint Street', 'Skim Street', 'Curds Avenue', 'Whey Street'], street = [], key = (i, j) => i + '_' + j;
  const seg = (i, j, i2, j2) => { const p = [], n = []; for (let k = 0; k <= 12; k++) { const t = k / 12; p.push(W(G[i] + (G[i2] - G[i]) * t, G[j] + (G[j2] - G[j]) * t)); n.push(k === 0 ? key(i, j) : k === 12 ? key(i2, j2) : `${i}${j}${i2}${j2}-${k}`); } return { p, n }; };
  const skip = new Set(['1_0v', '3_3v', '3_1h']); /* the park, the market and the dirt field each take two blocks */
  const road = (name, big, l) => { let run = null; const end = () => { if (run) { street.push({ name, p: run.p, w: big ? 9.5 : 7.5 }); osm.push({ type: 'way', id: 't' + id++, tags: { highway: big ? 'secondary' : 'residential', name, maxspeed: big ? '35 mph' : '25 mph' }, nodes: run.n, geometry: run.p.map(ll) }); } run = null; }; for (const s of l) { if (!s) { end(); continue; } if (!run) run = { p: [s.p[0]], n: [s.n[0]] }; run.p.push(...s.p.slice(1)); run.n.push(...s.n.slice(1)); } end(); };
  for (let i = 0; i < 5; i++) road(NX[i], i === 2, [0, 1, 2, 3].map(j => skip.has(`${i}_${j}v`) ? null : seg(i, j, i, j + 1)));
  for (let j = 0; j < 5; j++) road(NZ[j], j === 2, [0, 1, 2, 3].map(i => skip.has(`${i}_${j}h`) ? null : seg(i, j, i + 1, j)));
  for (const [x, z] of [[0, 0], [0, 120]]) { const c = W(x, z); osm.push({ type: 'node', id: id++, tags: { highway: 'traffic_signals' }, ...ll(c) }); }
  for (const [x, z] of [[-120, 0], [120, 0], [-120, 120], [120, -120]]) for (const s of [-1, 1]) osm.push({ type: 'node', id: id++, tags: { highway: 'stop' }, ...ll(W(x + s * 6, z)) });

  /* ---- what goes on the ground, in the order it is painted ---- */
  const paint = [], trees = [], cars = [], milk = [], solid = [], tree = (x, z, cr, pn = R() < .22, c = W(x, z)) => trees.push({ x: c[0], z: c[1], cr, pn, k: R() }), stall = (x, z, rot) => { const c = W(x, z); cars.push({ x: c[0], z: c[1], a: -(turn(x, z) + rot) + (R() < .5 ? Math.PI : 0), k: R(), t: R() }); };
  const COL = ['#eeebe1', '#dfd2b0', '#8fa2b1', '#9aa98d', '#86584e', '#bda98a', '#6f7c88', '#e6dcc4', '#a7b4ad', '#f1eee4', '#76828c', '#c7bda6', '#7d9aa8', '#d6c08a'], SD = ['Vinyl Siding', 'Clapboard', 'Clapboard', 'Wood Shingle', 'Brick Veneer'], FC = ['vinyl', 'vinyl', 'wood'];
  const house = (x, z, rot) => { /* rot points the front at the street: 0 faces -z */
    const C = Math.cos(rot), S = Math.sin(rot), at = (u, v) => [x + u * C - v * S, z + u * S + v * C], w = 10.5 + R() * 3.5, d = 8 + R() * 1.6, r1 = R(), side = R() < .5 ? 1 : -1, st = [1, 1.5, 2, 2, 2.5][R() * 5 | 0], sd = SD[R() * 5 | 0];
    way({ building: 'house', occ: 'Single Family Dwelling', h: { st, side: sd, color: sd === 'Brick Veneer' ? ['#c98a76', '#b87863', '#d09a86'][R() * 3 | 0] : COL[R() * COL.length | 0], porch: ['none', 'small', 'small', 'full'][R() * 4 | 0], garage: w > 12.2 && R() < .5 ? 1 : 0, ridge: R() < .35 ? 'front' : 'side', roof: R() < .12 ? 'Hip' : 'Gable/Hip' } }, ring(box(x, z, w, d, rot)));
    const du = side * (w / 2 + 2.6), dv = at(du, -6.5), p = box(dv[0], dv[1], 3.4, 15, rot); way({ driveway: 1 }, ring(p)); paint.push({ k: 'drive', p }); if (r1 < .7) { const q = at(du, -5 - R() * 4); stall(q[0], q[1], rot); }
    if (r1 > .45) { const q = at(du, 6.4); way({ building: 'garage', occ: 'Outbuilding', h: { out: 1, peak: 4.3, side: sd, color: '#e6e2d6' } }, ring(box(q[0], q[1], 5.6, 6.4, rot))); }
    { const a = at(0, -d / 2 - 5), q = box(a[0], a[1], 1.3, 9, rot); paint.push({ k: 'walk', p: q }); }
    if (R() < .55) { const k = FC[R() * 3 | 0], a = at(-11.5, d / 2), b = at(-11.5, 19), c = at(11.5, 19), e = at(11.5, d / 2 + 6); way({ fence: 'fence', kind: k }, [a, b, c, e].map(q => W(...q))); }
    if (R() < .16) { const q = at(-side * 4, 13); way({ pool: 1 }, ring(box(q[0], q[1], 8, 4.4, rot))); }
    for (const [u, v, k] of [[-side * 8.5, -7.5, .75], [-side * 9, 9.5, .7], [side * 2, 14.5, .6], [-side * 3, 17, .45]]) if (R() < k) { const q = at(u + (R() - .5) * 3, v + (R() - .5) * 3); tree(q[0], q[1], 1.9 + R() * 2.6); } };
  const block = (i, j, sides = 'nsew') => { const x = G[i], z = G[j]; if (sides.includes('n')) for (const u of [17, 45, 74, 103]) house(x + u, z + 21, 0); if (sides.includes('s')) for (const u of [17, 45, 74, 103]) house(x + u, z + 99, Math.PI); if (sides.includes('e')) house(x + 99, z + 60, Math.PI / 2); if (sides.includes('w')) house(x + 21, z + 60, -Math.PI / 2); for (let k = 0; k < 7; k++) tree(x + 38 + R() * 44, z + 48 + R() * 24, 2.4 + R() * 2.6); };
  for (const q of [[0, 1], [1, 1], [0, 2], [1, 2], [1, 3], [2, 0], [3, 2]]) block(...q);
  const signs = [], sign = (name, x, z, w, h, c) => { const q = W(x, z); signs.push({ t: name, x: q[0], z: q[1], a: turn(x, z), w, h, c }); };
  const shop = (name, x, z, w, d, rot, c) => { sign(name, x, z, Math.min(w - 4, 20), 5.4, c); way({ building: 'retail', occ: 'Retail Trade', name, height: '5.4', h: { color: c } }, ring(box(x, z, w, d, rot))); };

  /* Skim Street: the little downtown */
  const SH = [['Moo Moo Diner', '#b2584a'], ['Udder Hardware', '#7c8b6a'], ['Curds & Way Books', '#c4b7a3'], ['The Pasteurizer Gym', '#8796a0'], ['Half & Half Barber', '#d6d2c8'], ['Spilled Milk Dry Cleaners', '#94695a']];
  SH.slice(0, 3).forEach((s, i) => shop(s[0], 22 + i * 31, -24, 27, 17, 0, s[1])); SH.slice(3).forEach((s, i) => shop(s[0], 22 + i * 31, 24, 27, 17, 0, s[1])); house(21, -60, -Math.PI / 2); house(99, -60, Math.PI / 2); for (const u of [17, 45, 74, 103]) house(u, -99, 0);
  for (const [z0, z1] of [[-13, -5], [5, 13]]) paint.push({ k: 'slab', p: [W(8, z0), W(58, z0), W(112, z0), W(112, z1), W(58, z1), W(8, z1)] }); { const p = box(60, 72, 92, 62); way({ amenity: 'parking' }, ring(p)); paint.push({ k: 'lot', p, c: W(60, 72), a: turn(60, 72), w: 92, d: 62 }); for (const z of [50, 66, 78, 94]) for (let u = 20; u < 102; u += 2.9) if (R() < .4) stall(u, z, 0); }

  /* Milk Mart takes the whole south east corner */
  sign('Milk Mart', 160, 212, 34, 8.5, '#1b49ad'); way({ building: 'retail', occ: 'Retail Trade', name: 'Milk Mart', height: '8.5', h: { color: '#e7e2d4' } }, ring(box(160, 212, 104, 30))); shop('Cheese Wheel Tires', 32, 212, 30, 22, 0, '#b9b4ab'); { const p = box(122, 164, 212, 56); way({ amenity: 'parking' }, ring(p)); paint.push({ k: 'lot', p, c: W(122, 164), a: turn(122, 164), w: 212, d: 56 }); for (const z of [146, 161, 167, 182]) for (let u = 64; u < 220; u += 2.9) if (R() < .24) stall(u, z, 0); }
  for (const u of [70, 106, 142, 178, 214]) tree(u, 134, 2.3, false);

  /* Cloverfield Park and its pond */
  const PP = [[-226, -226], [-14, -226], [-14, -134], [-226, -134]].map(q => W(...q)); paint.push({ k: 'park', p: PP }); { const p = Array.from({ length: 30 }, (_, i) => { const a = i / 30 * Math.PI * 2, r = 1 + .13 * Math.sin(a * 3 + 1); return W(-172 + Math.cos(a) * 30 * r, -182 + Math.sin(a) * 19 * r); }); way({ natural: 'water' }, ring(p)); paint.push({ k: 'shore', p }); }
  paint.push({ k: 'path', l: Array.from({ length: 41 }, (_, i) => { const a = i / 40 * Math.PI * 2; return W(-172 + Math.cos(a) * 41, -182 + Math.sin(a) * 29); }) }, { k: 'path', l: Array.from({ length: 12 }, (_, i) => W(-131 + i * 10.6, -182 + 12 * Math.sin(i / 2))) });
  for (let k = 0; k < 62; k++) { const x = -222 + R() * 204, z = -222 + R() * 84; if (Math.hypot((x + 172) / 47, (z + 182) / 35) < 1 || Math.abs(z + 182 - 12 * Math.sin((x + 131) / 21.2)) < 5 && x > -131) continue; if (Math.hypot(x + 62, z + 178) < 30) continue; tree(x, z, 2.6 + R() * 2.6); }

  /* Whole Milk School and the ball field */
  sign('Whole Milk School', -180, 218, 30, 7, '#7b2f28'); way({ building: 'school', occ: 'Education', name: 'Whole Milk School', height: '7', h: { color: '#a4705c' } }, ring(box(-180, 218, 76, 18))); { const c = [-178, 166]; paint.push({ k: 'ball', c: W(...c), a: turn(...c) }); way({ fence: 'fence', kind: 'link' }, [[-214, 200], [-214, 140], [-140, 140], [-140, 186]].map(q => W(...q))); }

  /* the dirt field: jumps */
  const DP = [[134, -226], [226, -226], [226, -14], [134, -14]].map(q => W(...q)); paint.push({ k: 'dirt', p: DP }); const ramps = [[180, -196, 0, 3.1, 11], [180, -150, 0, 2.5, 9], [180, -112, 0, 2.5, 9], [180, -60, Math.PI, 3.4, 12], [152, -172, .6, 1.7, 8], [208, -90, 2.6, 1.7, 8], [152, -40, 1.57, 2, 9]];
  const hump = ramps.map(([x, z, a, h, l]) => { const c = W(x, z), t = turn(x, z) + a; return { x: c[0], z: c[1], dx: -Math.sin(t) * -1, dz: Math.cos(t) * -1, h, l, w: 7 }; });
  const PONDC = W(-172, -182), BIG = W(-62, -178);
  const height = (x, z) => { let y = 20 + 4.2 * Math.sin(x / 118 + .5) * Math.cos(z / 141) + 2.6 * Math.sin(z / 83 + x / 210); y += 7.5 * Math.exp(-((x - BIG[0]) ** 2 + (z - BIG[1]) ** 2) / 420); const d = Math.hypot((x - PONDC[0]) / 36, (z - PONDC[1]) / 25); if (d < 1) y -= 1.1 * (1 - d * d); let j = 0; for (const q of hump) { const ex = x - q.x, ez = z - q.z, u = ex * q.dx + ez * q.dz, v = Math.abs(-ex * q.dz + ez * q.dx); if (v > q.w + 3 || Math.abs(u) > q.l + 6) continue; const s = u < 0 ? Math.max(0, 1 + u / q.l) : Math.max(0, 1 - u / (q.l * .55)); j = Math.max(j, q.h * s * Math.min(1, (q.w + 3 - v) / 3)); } return y + j; };
  /* woods all round the edge, and a fence you can't get past */
  for (let k = 0; k < 420; k++) { const a = R() * Math.PI * 2, s = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), r = (262 + R() * 62) / s, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.max(Math.abs(x), Math.abs(z)) > 335) continue; tree(x, z, 2.8 + R() * 2.8, R() < .4); }

  /* milk bottles to find: [x, z, height above the ground] */
  for (const [x, z, y] of [[180, -190, 4.6], [180, -146, 4], [180, -66, 4.8], [152, -43, 3], [-62, -178, .9], [-172, -226, .9], [-131, -182, .9], [-222, -140, .9], [160, 190, .9], [214, 148, .9], [30, 192, .9], [60, 72, .9], [60, -62, .9], [-60, -60, .9], [-180, -60, .9], [-60, 62, .9], [-180, 58, .9], [-60, 180, .9], [-178, 166, .9], [-228, 228, .9], [60, -182, .9], [180, 60, .9], [0, -240, .9], [240, 0, .9], [240, 240, .9], [-240, 0, .9], [0, 60, .9], [-120, 180, .9], [120, 60, .9], [232, -232, .9]]) { const c = W(x, z); milk.push([c[0], c[1], y]); }

  /* ---- terrain grid ---- */
  const X0 = -352, N = 177, cell = 4, h = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) h[j * N + i] = height(X0 + i * cell, X0 + j * cell);
  /* a tour of the town: lights, people and power lines follow it */
  const tour = [[2, 4], [3, 4], [4, 4], [4, 3], [4, 2], [4, 1], [4, 0], [3, 0], [2, 0], [1, 0], [0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [1, 4], [2, 4], [2, 3], [2, 2], [2, 1], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3], [1, 2], [1, 1], [2, 1]], co = []; for (let k = 0; k < tour.length - 1; k++) { const [i, j] = tour[k], [a, b] = tour[k + 1], s = seg(i, j, a, b).p; co.push(...(k ? s.slice(1) : s)); } let dist = 0; for (let k = 1; k < co.length; k++) dist += Math.hypot(co[k][0] - co[k - 1][0], co[k][1] - co[k - 1][1]);

  /* ---- the ground itself, painted at any size ---- */
  let noise = null; const mkNoise = () => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), d = g.createImageData(256, 256), Q = MR.rng(5); for (let i = 0; i < 65536; i++) { const v = Q() < .5 ? 0 : 255; d.data.set([v, v, v, Q() * 26 | 0], i * 4); } g.putImageData(d, 0, 0); return c; };
  const art = (ax, az, bx, bz, w, hh) => { noise = noise || mkNoise(); const c = document.createElement('canvas'); c.width = w; c.height = hh; const g = c.getContext('2d'), s = w / (bx - ax), sz = hh / (bz - az), T0 = () => g.setTransform(s, 0, 0, sz, -ax * s, -az * sz), poly = p => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.closePath(); };
    T0(); g.fillStyle = '#748455'; g.fillRect(ax, az, bx - ax, bz - az); { const Q = MR.rng(9); for (let i = 0; i < 900; i++) { const x = -350 + Q() * 700, z = -350 + Q() * 700, r = 5 + Q() * 16, t = Q(); if (x + r < ax || x - r > bx || z + r < az || z - r > bz) continue; const q = g.createRadialGradient(x, z, 0, x, z, r); q.addColorStop(0, t < .5 ? 'rgba(104,136,62,.5)' : 'rgba(160,166,92,.38)'); q.addColorStop(1, 'rgba(128,150,80,0)'); g.fillStyle = q; g.fillRect(x - r, z - r, r * 2, r * 2); } }
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const Q = (i * 7 + j * 3) % 4; g.save(); poly([[G[i], G[j]], [G[i + 1], G[j]], [G[i + 1], G[j + 1]], [G[i], G[j + 1]]].map(q => W(...q))); g.clip(); g.strokeStyle = 'rgba(66,86,44,.13)'; g.lineWidth = 1.5; const c0 = W(G[i] + 60, G[j] + 60); g.translate(...c0); g.rotate(Q * .8); g.beginPath(); for (let u = -96; u < 96; u += 3) { g.moveTo(u, -96); g.lineTo(u, 96); } g.stroke(); g.restore(); }
    for (const o of paint) { g.save();
      if (o.k === 'park') { poly(o.p); g.fillStyle = '#6b7d4a'; g.fill(); } else if (o.k === 'shore') { poly(o.p); g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = '#a79a72'; g.stroke(); g.fillStyle = '#4b6b70'; g.fill(); } else if (o.k === 'path') { g.lineWidth = 2.6; g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#b9aa88'; g.beginPath(); o.l.forEach(q => g.lineTo(...q)); g.stroke(); }
      else if (o.k === 'dirt') { poly(o.p); g.fillStyle = '#9a7a52'; g.fill(); g.clip(); const Q = MR.rng(21); for (let i = 0; i < 260; i++) { const x = 120 + Q() * 125, z = -235 + Q() * 230, c1 = W(x, z); g.fillStyle = Q() < .5 ? 'rgba(122,92,58,.35)' : 'rgba(184,154,112,.3)'; g.beginPath(); g.ellipse(c1[0], c1[1], 2 + Q() * 8, 1 + Q() * 3, Q() * 3, 0, 7); g.fill(); } g.strokeStyle = 'rgba(92,68,42,.35)'; g.lineWidth = .34; for (let k = 0; k < 9; k++) { g.beginPath(); for (let z = -226; z < -10; z += 6) g.lineTo(...W(168 + k * 3 + 5 * Math.sin(z / 30 + k), z)); g.stroke(); } for (const q of hump) { g.save(); g.translate(q.x, q.z); g.rotate(Math.atan2(q.dx, -q.dz)); g.fillStyle = '#b08d5e'; g.fillRect(-q.w, -q.l * .55, q.w * 2, q.l * 1.55); g.fillStyle = '#8a6a44'; g.fillRect(-q.w, -q.l * .55, q.w * 2, q.l * .55); g.fillStyle = '#f2efe6'; g.fillRect(-q.w, -.3, q.w * 2, .6); g.restore(); } }
      else if (o.k === 'lot') { poly(o.p); g.fillStyle = '#77787a'; g.fill(); g.translate(...o.c); g.rotate(o.a); g.strokeStyle = '#ecece6'; g.lineWidth = .3; const rows = o.w > 150 ? [-18, 0, 18] : [-22, -3, 22], x0 = -o.w / 2 + 5; g.beginPath(); for (const z of rows) { for (let u = x0; u < o.w / 2 - 4; u += 2.9) { const both = z === rows[1]; g.moveTo(u, z - (both || z > 0 ? 5 : 0)); g.lineTo(u, z + (both || z < 0 ? 5 : 0)); } g.moveTo(x0, z); g.lineTo(o.w / 2 - 4, z); } g.stroke(); }
      else if (o.k === 'ball') { g.translate(...o.c); g.rotate(o.a); g.fillStyle = '#6a7f48'; g.beginPath(); g.moveTo(-34, 30); g.arc(-34, 30, 66, -Math.PI / 2, 0); g.fill(); g.fillStyle = '#b08a5c'; g.beginPath(); g.moveTo(-34, 30); g.arc(-34, 30, 31, -Math.PI / 2, 0); g.fill(); g.fillStyle = '#6a7f48'; g.save(); g.translate(-34 + 2.5, 30 - 2.5); g.fillRect(0, -18, 18, 18); g.restore(); g.fillStyle = '#b08a5c'; g.beginPath(); g.arc(-34 + 11, 30 - 11, 2.6, 0, 7); g.fill(); g.beginPath(); g.arc(-34, 30, 4, 0, 7); g.fill(); g.strokeStyle = '#f2f0e8'; g.lineWidth = .22; g.beginPath(); g.moveTo(-34, -34); g.lineTo(-34, 30); g.lineTo(30, 30); g.stroke(); }
      else { poly(o.p); g.fillStyle = { drive: '#6f7072', walk: '#b4b0a6', slab: '#aeaaa1' }[o.k]; g.fill(); } g.restore(); }
    T0(); { const q = g.createPattern(noise, 'repeat'); q.setTransform(new DOMMatrix().scale(.16)); g.fillStyle = q; g.fillRect(ax, az, bx - ax, bz - az); } return c; };

  const spawn = Array.from({ length: 12 }, (_, i) => { const c = W(74 + i * 12, 154), t = turn(74 + i * 12, 154); return { x: c[0], z: c[1], h: t + (i % 2 ? .25 : -.25) }; });
  const c0 = co.map(q => [lon(q[0]), lat(q[1])]);
  return { v: 7, us: false, free: true, town: 5, a: { name: 'Creamery Corners' }, b: { name: 'Milk Mart' }, note: '', osm, art, trees, cars, milk, signs, spawn, street, EDGE, bound: [-310, 310], route: { coords: c0, duration: 600, distance: dist, steps: [{ name: 'Creamery Corners', d: dist, type: 'depart', mod: 'straight' }, { name: 'Milk Mart', d: 0, type: 'arrive', mod: 'straight' }] }, grid: { lat0: LAT, lon0: LON, nx: N, nz: N, cell, x0: X0, z0: X0, h } };
};
