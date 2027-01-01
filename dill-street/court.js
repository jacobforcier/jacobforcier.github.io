// Camera and scenery. World units are feet: x across, y away from the camera (net at 0), z up.
const VENUES = {
  yard: {name: "Tuttle's Backyard", sky: ['#58bdf0', '#d6f3ff'], ground: '#7cc242', stripe: '#70b539', court: '#3f93cf', kitchen: '#f2a03d', line: '#fff', fence: '#d79a5b'},
  cul: {name: 'the Cul-de-Sac', sky: ['#ffb36b', '#ffe9b8'], ground: '#9a95a3', stripe: '#948f9d', court: '#85808f', kitchen: '#d9789f', line: '#fff7d6', fence: null},
  night: {name: 'Firefly Field', sky: ['#241a52', '#8a4f96'], ground: '#2f7350', stripe: '#2a6948', court: '#3d4bb0', kitchen: '#8a47c4', line: '#fff3b0', fence: '#6b4468', dark: 1},
};

// Fits the court to the canvas: near baseline at nearF of the height, far baseline at farF.
function makeCam(W, H, nearF = .87, farF = .33) {
  const yc = -46, cx = W / 2; let lo = 6, hi = 90, cam;
  const wide = Math.min(W * .88, H * 1.25);
  for (let i = 0; i < 30; i++) {
    const zc = (lo + hi) / 2, th = Math.atan(zc / 46), s = Math.sin(th), co = Math.cos(th);
    const fw = (y, z) => (y - yc) * co - (z - zc) * s, up = (y, z) => (y - yc) * s + (z - zc) * co;
    const f = wide / 20.5 * fw(-22, 0), cy = H * nearF + f * up(-22, 0) / fw(-22, 0);
    const P = (x, y, z = 0) => { const d = Math.max(4, fw(y, z)); return {x: cx + f * x / d, y: cy - f * up(y, z) / d, s: f / d}; };
    const ground = (sx, sy) => { const r = (cy - sy) / f, den = s - r * co; if (Math.abs(den) < 1e-4) return {x: 0, y: 99}; const y = zc * (co + r * s) / den, d = y * co + zc * s; return y < -60 || d < 1 ? {x: 0, y: 99} : {x: (sx - cx) * d / f, y: y + yc}; };
    cam = {P, ground, W, H};
    if (P(0, 22).y > H * farF) lo = zc; else hi = zc;
  }
  return cam;
}

function drawScene(c, cam, id) {
  const v = VENUES[id], {P, W, H} = cam, Y = 34, b = P(0, Y), u = b.s, hz = b.y;
  const X = x => W / 2 + x * u, Z = z => hz - z * u;
  const poly = (f, ...p) => { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); c.closePath(); c.fillStyle = f; c.fill(); };
  const circ = (x, y, r, f) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = f; c.fill(); };
  const rect = (x, z, w, h, f) => { c.fillStyle = f; c.fillRect(X(x), Z(z + h), w * u, h * u); };
  const g = c.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, v.sky[0]); g.addColorStop(1, v.sky[1]); c.fillStyle = g; c.fillRect(0, 0, W, hz + 2);
  let sd = 7; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  const half = W / 2 / u + 2;
  if (v.dark) { for (let i = 0; i < 70; i++) circ(rnd() * W, rnd() * hz * .8, rnd() * 1.5 + .4, '#fff6c8'); circ(W * .8, hz * .22, 20, '#fff3c4'); circ(W * .8 - 8, hz * .22 - 4, 18, '#4a3370'); }
  else {
    circ(W * .86, hz * .2, 26, 'rgba(255,246,190,.9)');
    for (const [x, y, r] of [[.16, .22, 15], [.56, .12, 12]]) { for (const [dx, dy, k] of [[-1.3, .2, .8], [0, -.2, 1.15], [1.3, .15, .85], [.3, .35, 1]]) circ(W * x + dx * r, hz * y + dy * r, r * k, 'rgba(255,255,255,.92)'); }
  }
  // distant tree line
  const far = v.dark ? '#3b3168' : id === 'cul' ? '#c9a35e' : '#9fd3a0';
  for (let x = -half; x < half; x += 4) circ(X(x), Z(4 + rnd() * 2), (4 + rnd() * 2) * u, far);
  const house = (x, w, h, wall, roof) => {
    rect(x, 0, w, h, wall); c.fillStyle = 'rgba(43,29,51,.14)'; c.fillRect(X(x + w * .7), Z(h), w * .3 * u, h * u);
    c.beginPath(); c.moveTo(X(x - 1), Z(h)); c.lineTo(X(x + w / 2), Z(h + w * .42)); c.lineTo(X(x + w + 1), Z(h)); c.closePath(); c.fillStyle = roof; c.fill();
    const win = v.dark ? '#ffd66b' : '#dff5ff'; for (const wx of [.14, .6]) { rect(x + w * wx - .3, h * .5 - .3, w * .24 + .6, h * .32 + .6, '#fff'); rect(x + w * wx, h * .5, w * .24, h * .32, win); rect(x + w * (wx + .11), h * .5, .25, h * .32, '#fff'); }
  };
  const tree = (x, h, r, col) => { rect(x - r * .16, 0, r * .32, h, v.dark ? '#4a2f45' : '#8a5a35'); for (const [dx, dy, k] of [[-.6, 0, .75], [.6, .05, .75], [0, .5, .9]]) circ(X(x + dx * r), Z(h + dy * r), r * k * u, shade(col, -.15)); for (const [dx, dy, k] of [[-.7, .15, .6], [.45, .2, .6], [-.1, .7, .72]]) circ(X(x + dx * r), Z(h + dy * r), r * k * u, col); };
  const leaf = v.dark ? '#2f6e58' : id === 'cul' ? '#e0892f' : '#58a636';
  if (id === 'cul') {
    house(-half + 1, 15, 9, '#f3d9b0', '#a5452f'); house(-7, 14, 8, '#9cc7d9', '#4c5a7a'); house(half - 15, 15, 9.500, '#f0a8a0', '#6b3f54');
    tree(-half + 19, 8, 4, leaf); tree(half - 18.500, 9, 4.500, '#d1622a');
    for (const x of [-half, -9, 10]) rect(x, 0, 30, .9, '#7fb84a');
  } else {
    house(half - 17, 17, 11, v.dark ? '#5d4a80' : '#fbe3a6', v.dark ? '#3a2c5c' : '#c2452f');
    tree(-half + 7, 11, 6.500, leaf); tree(2, 9, 4.500, shade(leaf, .12));
    // treehouse
    const tx = -half + 3; rect(tx, 8, 8, .7, '#7a4a28'); rect(tx + .7, 8.700, 6.600, 5, '#c98a4b'); rect(tx + 2.700, 9.700, 2.600, 2.500, v.dark ? '#ffd66b' : '#4a2c1a'); c.beginPath(); c.moveTo(X(tx), Z(13.5)); c.lineTo(X(tx + 4), Z(16.5)); c.lineTo(X(tx + 8), Z(13.5)); c.closePath(); c.fillStyle = '#d8342f'; c.fill();
    for (let z = .5; z < 8; z += 1.3) rect(tx + 5.500, z, 1.800, .3, '#7a4a28');
    for (let x = -Math.ceil(half / 1.5) * 1.5; x < half; x += 1.5) { const h = 5.600 + (rnd() - .5) * .5; c.fillStyle = shade(v.fence, (rnd() - .5) * .16); c.beginPath(); c.moveTo(X(x), Z(0)); c.lineTo(X(x), Z(h)); c.lineTo(X(x + .7), Z(h + .7)); c.lineTo(X(x + 1.4), Z(h)); c.lineTo(X(x + 1.4), Z(0)); c.fill(); }
    rect(-half, 1.3, half * 2, .5, shade(v.fence, -.22)); rect(-half, 4, half * 2, .5, shade(v.fence, -.22));
  }
  // ground
  const gg = c.createLinearGradient(0, hz, 0, H); gg.addColorStop(0, shade(v.ground, -.08)); gg.addColorStop(1, v.ground); c.fillStyle = gg; c.fillRect(0, hz, W, H - hz);
  for (let y = -34; y < Y; y += 8) poly(v.stripe, P(-90, y), P(90, y), P(90, y + 4), P(-90, y + 4));
  if (id === 'cul') { c.strokeStyle = 'rgba(43,29,51,.18)'; c.lineWidth = 2; c.beginPath(); let p = P(-20, 8); c.moveTo(p.x, p.y); for (const [x, y] of [[-15, 4], [-16, -3], [-12, -8]]) { p = P(x, y); c.lineTo(p.x, p.y); } c.stroke(); }
  else for (let i = 0; i < 60; i++) { const x = (rnd() - .5) * 70, y = -28 + rnd() * 58; if (Math.abs(x) < 13 && Math.abs(y) < 25) continue; const p = P(x, y); circ(p.x, p.y, .28 * p.s, ['#fff', '#ffd23f', '#ff9ec4'][i % 3]); }
  // court
  poly('rgba(43,29,51,.16)', P(-11.5, -23.5), P(11.5, -23.5), P(11.5, 23.5), P(-11.5, 23.5));
  poly(v.court, P(-10, -22), P(10, -22), P(10, 22), P(-10, 22));
  poly(v.kitchen, P(-10, -7), P(10, -7), P(10, 7), P(-10, 7));
  const ln = (x1, y1, x2, y2) => { const w = .14, a = x1 === x2; poly(v.line, a ? P(x1 - w, y1) : P(x1, y1 - w), a ? P(x1 + w, y1) : P(x2, y2 - w), a ? P(x2 + w, y2) : P(x2, y2 + w), a ? P(x2 - w, y2) : P(x1, y1 + w)); };
  for (const y of [-22, -7, 7, 22]) ln(-10.1, y, 10.1, y); for (const x of [-10, 10]) ln(x, -22.1, x, 22.1); ln(0, -22, 0, -7); ln(0, 7, 0, 22);
  c.save(); const k = P(0, -3.6); c.translate(k.x, k.y); c.scale(1, .5); c.fillStyle = 'rgba(255,255,255,.75)'; c.font = `900 ${2.6 * k.s}px Grandstander,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('KITCHEN', 0, 0); c.restore();
  // cooler and wagon
  const box = (x, y, w, h, f) => { const p = P(x, y), s = p.s; c.fillStyle = 'rgba(43,29,51,.2)'; c.beginPath(); c.ellipse(p.x + w * s * .55, p.y, w * s * .62, .5 * s, 0, 0, 7); c.fill(); c.fillStyle = f; c.strokeStyle = INK; c.lineWidth = Math.max(1.5, .14 * s); c.beginPath(); c.roundRect(p.x, p.y - h * s, w * s, h * s, .3 * s); c.fill(); c.stroke(); return p; };
  let p = box(12.800, 9, 2.800, 1.900, '#e23b2e'); c.fillStyle = '#fff'; c.fillRect(p.x + .15 * p.s, p.y - 1.9 * p.s, 2.5 * p.s, .55 * p.s);
  if (v.dark) { c.strokeStyle = '#1b1338'; c.lineWidth = 2; for (const k of [0, 1]) { c.beginPath(); c.moveTo(0, hz * (.3 + k * .28)); c.quadraticCurveTo(W / 2, hz * (.62 + k * .3), W, hz * (.26 + k * .3)); c.stroke(); } for (let i = 1; i < 12; i++) for (const k of [0, 1]) { const t = (i + k * .5) / 12.5, y0 = hz * (.3 + k * .28), y1 = hz * (.62 + k * .3), y2 = hz * (.26 + k * .3), y = (1 - t) ** 2 * y0 + 2 * t * (1 - t) * y1 + t * t * y2; circ(t * W, y + 4, 9, 'rgba(255,220,120,.28)'); circ(t * W, y + 4, 4, ['#ffe07a', '#ff9d6b', '#9be0ff'][i % 3]); } }
}

// The refrigerator-box announcer booth beside the far court.
function drawPress(c, cam, t, who) {
  const p = cam.P(-16.5, 15), s = p.s;
  c.save(); c.translate(p.x, p.y); c.scale(s, s); c.lineJoin = 'round';
  c.fillStyle = 'rgba(43,29,51,.22)'; c.beginPath(); c.ellipse(0, 0, 4, .8, 0, 0, 7); c.fill();
  c.fillStyle = '#b98a55'; c.strokeStyle = INK; c.lineWidth = .22; c.fillRect(-3.6, -8.6, 7.2, 8.6); c.fillStyle = '#5a3c22'; c.fillRect(-3, -8, 6, 4.1);
  c.save(); c.beginPath(); c.rect(-3, -8.9, 6, 5); c.clip(); const k = .05;
  drawKid(c, MARLO, {x: -1.45, y: -1.5, s: k, t, bust: 1, noPaddle: 1, color: '#f5821f', talk: who === 'M', mood: 'happy'}); drawKid(c, EDIE, {x: 1.5, y: -1.5, s: k, t: t + 2, bust: 1, noPaddle: 1, color: '#1f8fe0', talk: who === 'E'}); c.restore();
  c.strokeStyle = INK; c.lineWidth = .22; c.strokeRect(-3.6, -8.6, 7.2, 8.6); c.fillStyle = '#d0a06a'; c.fillRect(-3.9, -4.2, 7.8, .8); c.strokeRect(-3.9, -4.2, 7.8, .8);
  c.fillStyle = INK; c.font = '900 2px Grandstander,sans-serif'; c.textAlign = 'center'; c.fillText('PRESS', 0, -1.2); c.restore();
}

function drawDog(c, cam, t) {
  const p = cam.P(14.5, -3), s = p.s * .9; c.save(); c.translate(p.x, p.y); c.scale(s, s); c.strokeStyle = INK; c.lineWidth = .2; c.lineJoin = c.lineCap = 'round';
  c.beginPath(); c.moveTo(1.9, -1); c.quadraticCurveTo(3, -1.6 + Math.sin(t * 9) * .5, 3, -2.4 + Math.sin(t * 9) * .6); c.lineWidth = .7; c.stroke(); c.strokeStyle = '#f3e2c4'; c.lineWidth = .35; c.stroke(); c.strokeStyle = INK; c.lineWidth = .2;
  const e = (x, y, rx, ry, f) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fillStyle = f; c.fill(); c.stroke(); };
  e(.6, -1, 1.9, 1, '#f3e2c4'); e(1, -1.3, .8, .5, '#9a6238'); e(-1.3, -1.7, 1.1, 1, '#f3e2c4'); e(-.5, -1.9, .4, .9, '#9a6238'); e(-2.2, -1.4, .55, .45, '#f3e2c4'); c.fillStyle = INK; c.beginPath(); c.arc(-2.6, -1.6, .2, 0, 7); c.arc(-1.6, -2, .15, 0, 7); c.fill(); c.restore();
}

function drawNet(c, cam) {
  const A = cam.P(-11, 0), B = cam.P(11, 0), At = cam.P(-11, 0, 3), Bt = cam.P(11, 0, 3), Mt = cam.P(0, 0, 2.83);
  c.save(); c.fillStyle = 'rgba(43,29,51,.18)'; c.fillRect(A.x, A.y, B.x - A.x, 3);
  c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(At.x, At.y); c.quadraticCurveTo(Mt.x, Mt.y * 2 - At.y, Bt.x, Bt.y); c.lineTo(B.x, B.y); c.closePath(); c.fillStyle = 'rgba(30,22,44,.38)'; c.fill(); c.save(); c.clip(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1; c.beginPath();
  for (let x = A.x; x < B.x; x += 6) { c.moveTo(x, A.y); c.lineTo(x, At.y - 2); } for (let y = At.y; y < A.y; y += 6) { c.moveTo(A.x, y); c.lineTo(B.x, y); } c.stroke(); c.restore();
  c.beginPath(); c.moveTo(At.x, At.y); c.quadraticCurveTo(Mt.x, Mt.y * 2 - At.y, Bt.x, Bt.y); c.lineWidth = 5; c.strokeStyle = '#fff'; c.stroke();
  c.lineWidth = 5; c.strokeStyle = INK; for (const [p, q] of [[A, At], [B, Bt]]) { c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y - 3); c.stroke(); } c.restore();
}
