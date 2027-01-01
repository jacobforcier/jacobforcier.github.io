// The match engine. Side 0 is always you, near the camera (y < 0). Side 1 is the rival (y > 0).
// You steer one of your two kids (M.act) and tap the far court to hit. The other kid and the rivals run themselves.
// Whoever hits the ball decides where it goes; whoever receives it decides whether they got there.
// That split is what lets online play work without the two phones having to agree on timing.
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, m => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[m]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rr = (a, b) => a + Math.random() * (b - a), pickOf = a => a[Math.random() * a.length | 0];
const PACE = {chill: 1.25, regular: 1, zippy: .82};
const DIFF = {easy: {q: [.25, .78], miss: .15, buf: .8}, medium: {q: [.5, .92], miss: .055, buf: .55, run: 1.1}, hard: {q: [.7, 1], miss: .02, buf: .4, run: 1.28}};
let M = null, cam = null, bg = null, lastVenue = '';

function startMatch(o) { // {teams:[{n,c,m},{..}], pairs:[[id,id],[id,id]], venue, to, pace, diff, online, host, energy, final, done}
  Talk.stop();
  M = {...o, act: 0, dest: null, stick: null, sw: null, lob: false, now: 0, score: [0, 0], server: o.online ? (o.host ? 0 : 1) : Math.random() < .5 ? 0 : 1, phase: 'intro', t: 0, rally: 0, floats: [], parts: [], aim: null, run: [0, 0], stats: {winners: {}, longest: 0, aces: [0, 0]}, points: 0, saidWake: false, paused: false, pc: PACE[o.pace] || 1,
    P: o.pairs.map((p, s) => p.map((id, i) => ({k: KID[id], x: i ? 5 : -5, y: s ? 20 : -20, swing: 0, mood: '', juice: o.energy?.[id] ?? 100})))};
  for (const s of [0, 1]) { $('t' + s).innerHTML = emblem(M.teams[s], 30) + `<span>${esc(M.teams[s].n)}</span>`; $('t' + s).style.background = COLOR[M.teams[s].c].hex; }
  $('ui').hidden = true; $('match').hidden = false; lastVenue = ''; drawScore(); shots(); hint('');
  intro();
}
const the = n => /^the /i.test(n) ? n : 'the ' + n;
const tv = (s, x = {}) => ({T: the(M.teams[s].n), O: the(M.teams[1 - s].n), sayT: sayTeam(M.teams[s]), sayO: sayTeam(M.teams[1 - s]), C: COLOR[M.teams[s].c].name, V: VENUES[M.venue].name, S: scoreSay(s), W: M.to, N: M.rally, ...x});
const scoreSay = s => `${M.score[s]} to ${M.score[1 - s]}`;
const leadSay = () => scoreSay(M.score[0] >= M.score[1] ? 0 : 1);

function intro() {
  const side = s => `<div style="background:${COLOR[M.teams[s].c].hex}"><div><canvas data-k="${M.pairs[s][0]}" data-s="${s}"></canvas><canvas data-k="${M.pairs[s][1]}" data-s="${s}"></canvas></div><p>${esc(M.teams[s].n)}<br><span style="font-weight:700;font-size:15px">${M.pairs[s].map(id => first(KID[id])).join(' and ')}</span></p></div>`;
  dialog(`<h2 style="text-align:center">${esc(VENUES[M.venue].name.replace(/^the/, 'The'))}</h2><div class="vs">${side(0)}${side(1)}</div><p style="text-align:center;font-weight:700">First to ${M.to}, win by two</p><button class="go" id="d-go">Play ball</button>`);
  $('dlg').querySelectorAll('canvas').forEach(cv => portrait(cv, KID[cv.dataset.k], COLOR[M.teams[cv.dataset.s].c].hex, {mood: 'happy', t: 1}));
  $('d-go').onclick = () => { Sfx.wake(); closeDialog(); beginPlay(); };
  const a = M.host === false ? 1 : 0, b = 1 - a, mt = s => { const n = MASCOT[M.teams[s].m].name; return M.teams[s].n.toLowerCase().includes(n.toLowerCase()) && MASCOT_TALK[n]; };
  const both = s => { Talk.say('pair', {K: first(KID[M.pairs[s][0]])}); Talk.say('pair2', {K: first(KID[M.pairs[s][1]])}); Talk.say(KID_TALK[pickOf(M.pairs[s])]); };
  Talk.say('hello', tv(0), 2); Talk.say('teamA', tv(a)); Talk.say(mt(a) && Math.random() < .6 ? MASCOT_TALK[MASCOT[M.teams[a].m].name] : COLOR_TALK[M.teams[a].c]);
  both(a);
  Talk.say('teamB', tv(b)); if (mt(b)) Talk.say(MASCOT_TALK[MASCOT[M.teams[b].m].name]); both(b); Talk.say('go', tv(a));
}
function beginPlay() { if (!M || M.phase !== 'intro') return; if (Talk.q.length > 1) { Talk.stop(); Talk.say('go', tv(0), 2); } startPoint(); }

// ---- stats with quirks applied
const has = (s, i, q) => M.P[s][i].k.q === q;
const gameAt = s => { const a = M.score[s], b = M.score[1 - s]; return a >= M.to - 1 && a > b; };
const anyGamePoint = () => gameAt(0) || gameAt(1);
function stat(s, i, n) { const p = M.P[s][i]; let v = p.k[n]; if (p.k.q === 'wake' && anyGamePoint()) v = 10; if (has(s, 1 - i, 'coach')) v += 2; if (p.juice < 40) v -= 1.5; return clamp(v, 1, 12); }
function speed(s, i) { return (1.95 + stat(s, i, 'fee') * .29) * (has(s, i, 'zoom') && M.rally >= 4 ? 1.5 : 1) * (s ? DIFF[M.diff]?.run || 1 : 1) / M.pc; }

// ---- points
function home(s, i, y) { const p = M.P[s][i], sg = s ? 1 : -1; p.hx = p.lane * 5; p.hy = sg * y; }
function startPoint() {
  M.phase = 'serve'; M.t = 0; M.rally = 0; M.ball = null; M.aim = null; M.used = {}; M.slime = null; M.last = null; M.points++;
  const sv = M.server, even = M.score[sv] % 2 === 0;
  for (const s of [0, 1]) M.P[s].forEach((p, i) => { p.lane = i ? 1 : -1; p.mood = ''; p.dive = 0; p.goal = null; home(s, i, s === sv ? 20 : 19.5); });
  // the server stands on their own right when their score is even
  const right = sv ? -1 : 1, lane = even ? right : -right;
  M.who = M.P[sv].findIndex(p => p.lane === lane); const sp = M.P[sv][M.who]; sp.hy = (sv ? 1 : -1) * 23.2; sp.hx = lane * 4.5;
  M.box = -lane; // x sign of the service box
  for (const s of [0, 1]) for (const p of M.P[s]) if (M.points === 1) { p.x = p.hx; p.y = p.hy; }
  M.dest = null; M.sw = null; M.missed = false; M.lob = false; M.act = sv ? M.P[0].findIndex(p => Math.sign(p.lane) === M.box) : M.who;
  M.turn = sv; M.aiAt = 1.5 + Math.random() * .7;
  shots(); hint(sv === 0 ? 'Tap the glowing box to serve there. Tap when the ring is tight.' : ''); drawScore();
  const v = tv(sv, {K: first(sp.k), S: cap(leadSay())}), r = Math.random();
  if (sp.k.q === 'wake' || M.P.flat().some(p => p.k.q === 'wake')) if (anyGamePoint() && !M.saidWake) { M.saidWake = true; Talk.say('wake', v, 1); return; }
  if (r < .4) Talk.say('serve', v, 0); else if (r < .55) Talk.say('idle', v, 0); else if (r < .68) Talk.say(KID_TALK[pickOf(M.P.flat()).k.id], v, 0);
}
const cap = s => s[0].toUpperCase() + s.slice(1);

const landZ = {serve: 0, dink: 0, drive: 0, lob: 0, smash: 0};
// Works out a shot. q is timing quality, 0 to 1.
function makeShot(s, i, type, aim, q, from, stretch) {
  const sg = s ? -1 : 1, p = M.P[s][i], tou = stat(s, i, 'tou'), pow = stat(s, i, 'pow');
  const hard = {serve: .45, dink: .7, drive: .95, lob: .8, smash: .75}[type], deep = Math.max(0, Math.abs(from.y) - 9);
  let err = (1 - q) * 4.6 * hard + (10 - Math.min(10, tou)) * .2 * hard + stretch * 1.8 + (type === 'dink' ? deep * .07 : 0);
  if (M.slime === s) { err += 1.3; M.slime = null; }
  if (p.k.q === 'calc') err *= .55; if (p.k.q === 'lasso' && type === 'lob') err *= .4;
  const R = {serve: [9, 20.5], dink: [1.8, 6], drive: [8.5, 20.3], lob: [16.5, 20.5], smash: [7, 20]}[type];
  let ty = clamp(Math.abs(aim.y), R[0], R[1]), tx = clamp(aim.x, -9.2, 9.2);
  if (type === 'serve') tx = M.box * clamp(Math.abs(aim.x) * (Math.sign(aim.x) === M.box ? 1 : 0), 1, 9);
  const g = () => (Math.random() + Math.random() - 1);
  let L = {x: tx + g() * err * .9, y: ty + g() * err * (type === 'dink' ? .6 : 1)};
  let net = (1 - q) ** 2 * .3 * hard + stretch * .07 + (type === 'dink' ? .03 + deep * .005 : .02) - tou * .004; if (type === 'lob') net *= .3; if (type === 'smash') net *= .6;
  let fault = Math.random() < clamp(net, .004, .4) || L.y < .6 ? 'net' : null;
  if (!fault && (Math.abs(L.x) > 10.15 || L.y > 22.15 || (type === 'serve' && (L.y < 7 || Math.sign(L.x) !== M.box)))) fault = 'out';
  let pop = type === 'dink' ? .04 + (1 - q) * .75 + stretch * .3 - tou * .025 : type === 'drive' ? (1 - q) * .45 + stretch * .2 - tou * .012 : type === 'lob' ? (L.y < 15.5 ? .8 : 0) : 0;
  if (p.k.q === 'soft' && type === 'dink') pop = 0;
  const T = {serve: 1.9 - pow * .03, dink: 1.7, drive: 1.78 - pow * .065, lob: 2.7, smash: (1.25 - pow * .045) * (p.k.q === 'super' ? .67 : 1)}[type];
  const isPop = !fault && Math.random() < pop;
  return {type, who: i, from: {x: from.x, y: from.y, z: from.z}, L: {x: L.x, y: L.y * sg}, T: isPop ? Math.max(T, 1.9) : T, fault, pop: isPop, q, stretch, dive: p.diving ? 1 : 0};
}

// Puts a shot in the air, whoever hit it.
function launch(s, h, fromNet) {
  const p = M.P[s][h.who], pc = M.pc, dir = s ? -1 : 1, from = h.from;
  if (fromNet) { p.x = from.x - 1.6; p.y = from.y + dir * -1; }
  p.swing = .001; p.goal = null;
  if (h.type === 'serve') M.phase = 'rally';
  const B = M.ball = {...h, side: s, t0: M.now, T: h.T * pc};
  let L = h.L; if (h.fault === 'net') L = {x: from.x + (L.x - from.x) * (from.y / (from.y - L.y)), y: 0};
  B.L = L; const un = clamp((0 - from.y) / ((L.y || dir) - from.y), .05, .95);
  const base = {serve: 4, dink: 2.4, drive: 1.5, lob: 15, smash: .2}[h.type]; B.arc = h.pop ? 9 : base;
  if (h.fault !== 'net') B.arc = Math.max(B.arc, (3.6 - from.z * (1 - un)) / (4 * un * (1 - un)));
  const len = Math.hypot(L.x - from.x, L.y - from.y) || 1, ux = (L.x - from.x) / len, uy = (L.y - from.y) / len;
  const kitch = h.pop && Math.abs(L.y) < 7.4; B.kitch = kitch;
  const quick = has(s, h.who, 'puddle') && h.type === 'dink' ? .5 : 1;
  B.Tb = (kitch ? 1.1 : {serve: .9, dink: .8, drive: .8, lob: 1.05, smash: .55}[h.type] * quick) * pc;
  const d = kitch ? 2 : {serve: 5, dink: 2.3, drive: 5.5, lob: 3.5, smash: 8}[h.type] * quick; B.bz = kitch ? 5 : {lob: 6, smash: 4}[h.type] || 3.4 * (quick < 1 ? .6 : 1);
  B.end = {x: L.x + ux * d, y: L.y + uy * d};
  if (h.pop && !kitch) { B.volley = .84; B.tc = B.t0 + B.T * .84; } else B.tc = B.t0 + B.T + B.Tb * .62;
  B.C = ballAt(B.tc); B.wob = has(s, h.who, 'buzz');
  M.rally++; M.last = {side: s, who: h.who, type: h.type}; M.stats.longest = Math.max(M.stats.longest, M.rally);
  const loud = h.type === 'smash'; loud ? Sfx.smash() : Sfx.hit(h.type === 'drive' ? .8 : .2); if (loud) burst(from, 12);
  if (has(s, h.who, 'slime')) M.slime = 1 - s;
  if (h.dive) { p.dive = 1; Talk.say('dive', tv(s, {K: first(p.k)}), 1); } p.diving = 0;
  if (h.type === 'smash' && h.kok) Talk.say('kitchenok', tv(s, {K: first(p.k)}), 0);
  // the hitting team moves up behind a good shot; the serving team waits a beat
  if (M.rally > 1) M.P[s].forEach((q, i) => home(s, i, h.type === 'lob' || h.type === 'dink' || h.type === 'drive' || h.type === 'smash' ? 9 : 20));
  M.turn = 1 - s; M.sw = null; M.missed = false; M.aiAt = null; if (!s) { M.lob = false; M.dest = null; } M.recv = null;
  if (!h.fault || (s && h.fault === 'out')) chooseReceiver(1 - s);
  else { M.P[1 - s].forEach(q => q.goal = null); if (h.fault === 'out' && !s) float(h.type === 'serve' ? 'Serve is off!' : 'Going long!', L, '#fff'); }
  if (M.rally > 3) hint('');
  if ([7, 12, 18].includes(M.rally)) Talk.say('midrally', tv(s), 0);
  if (!M.turn) {
    M.aim = null;
    if (h.fault === 'out' && M.diff === 'easy') setTimeout(() => M && M.ball === B && float('Might be out!', {x: 0, y: -8}, '#fff'), 500);
    if (h.fault !== 'net') hint(M.points < 6 ? (M.rally === 1 ? 'Run to the circle. Let it bounce, then tap where to hit it.' : 'Run to the ball, then tap the far court where you want it.') : '');
  }
  shots();
}

// Ball position at time t
function ballAt(t) {
  const B = M.ball, u = (t - B.t0) / B.T, f = B.from, wob = B.wob ? Math.sin(t * 9) * .7 * clamp(u * 3, 0, 1) * clamp((1 - u) * 3, 0, 1) : 0;
  if (u <= 1) return {x: f.x + (B.L.x - f.x) * u + wob, y: f.y + (B.L.y - f.y) * u, z: f.z * (1 - u) + 4 * B.arc * u * (1 - u) + (B.fault === 'net' ? u * 2 : 0)};
  if (B.fault === 'net') return {x: B.L.x, y: -Math.sign(B.L.y - f.y || 1) * .4 + (f.y < 0 ? -.4 : .4), z: Math.max(.2, 2 - (t - B.t0 - B.T) * 7)};
  const v = (t - B.t0 - B.T) / B.Tb, e = B.end; if (v <= 1.35) return {x: B.L.x + (e.x - B.L.x) * v, y: B.L.y + (e.y - B.L.y) * v, z: Math.max(.3, B.bz * 4 * v * (1.35 - v) / 1.82)};
  const w = 1.35 + (1 - Math.exp(-(v - 1.35))) * 1.2; return {x: B.L.x + (e.x - B.L.x) * w, y: B.L.y + (e.y - B.L.y) * w, z: .3 + Math.abs(Math.sin((v - 1.35) * 3)) * 1.2 * Math.exp(-(v - 1.35))};
}

function chooseReceiver(s) {
  const B = M.ball, C = B.C, avail = B.tc - M.now, sg = s ? 1 : -1; let best = null;
  M.P[s].forEach((p, i) => {
    if (B.type === 'serve' && Math.sign(p.lane) !== M.box) return;
    const dx = C.x - p.x, fwd = Math.abs(C.y) < Math.abs(p.y), dy = (C.y - p.y) / (fwd ? 1.55 : 1);
    const need = Math.max(0, Math.hypot(dx, dy) - 3.1 - (p.k.q === 'reach' ? 2.2 : 0)) / speed(s, i), ratio = need / Math.max(.3, avail);
    if (!best || ratio < best.ratio) best = {i, ratio};
  });
  const p = M.P[s][best.i]; let far = best.ratio > 1.15, stretch = clamp((best.ratio - .55) / .6, 0, 1); p.diving = 0;
  if (!s) { // yours: hand you the nearest kid and let you run
    if (M.act !== best.i) { M.act = best.i; if (!drag) M.dest = null; }
    M.recv = {i: best.i, stretch: 0, s}; return;
  }
  if (B.type === 'serve') { far = best.ratio > 1.6; }
  if (far && p.k.q === 'dive' && !M.used[s + 'd'] && best.ratio < 2.2) { far = false; stretch = .9; p.diving = 1; M.used[s + 'd'] = 1; }
  p.goal = {x0: p.x, y0: p.y, x: C.x - 1.7, y: C.y + sg * .8, t0: M.now, t1: far ? M.now + avail * best.ratio : M.now + Math.max(.35, avail * Math.min(1, best.ratio + .15))};
  M.recv = {i: best.i, far, stretch, s};
}

// ---- hitting
const reachOf = p => 3.3 + stat(0, M.P[0].indexOf(p), 'ner') * .05 + (p.k.q === 'reach' ? 2 : 0);
const gap = (p, b) => Math.hypot(b.x - p.x - 1.1, b.y - p.y) + Math.max(0, b.z - 7.5) * 1.5;
const myBall = () => M.phase === 'rally' && M.turn === 0 && M.ball && M.ball.fault !== 'net';
// A tap on the far court: serve there, or swing and send the ball there.
function tapFar(g) {
  if (!M || M.paused) return; Sfx.wake();
  if (M.phase === 'serve' && M.turn === 0) { doHit(0, 'serve', g, clamp(1 - Math.abs(ringPhase()) * 1.15, 0, 1)); return; }
  M.aim = g; if (!myBall()) return;
  const B = M.ball, p = M.P[0][M.act], R = reachOf(p), buf = DIFF[M.diff]?.buf || .55;
  let near = 99; for (let t = 0; t <= buf; t += .05) near = Math.min(near, gap(p, ballAt(M.now + t)));
  if (near < R + 1) { M.sw = {t: M.now, aim: g, last: 99}; return; }
  if (near < R + 5.5 && p.k.q === 'dive' && !M.used.d0 && !tooSoon()) { M.used.d0 = 1; p.diving = 1; M.sw = {t: M.now, aim: g, last: 99, dive: 5}; return; }
  if (near < R + 5) { p.swing = .001; M.missed = true; Sfx.whiff(); float('Get closer!', p, '#ffb3a8'); }
}
const inAir = () => M.now < M.ball.t0 + M.ball.T;
const tooSoon = () => inAir() && M.rally <= 2; // the serve and the return both have to bounce
function trySwing() {
  const w = M.sw, p = M.P[0][M.act], i = M.act, R = reachOf(p) + (w.dive || 0), b = ballAt(M.now), d = gap(p, b), age = M.now - w.t, buf = DIFF[M.diff]?.buf || .55;
  if (age > buf + .1) { M.sw = null; p.swing = .001; M.missed = true; Sfx.whiff(); return; }
  if (d > R) { w.last = d; return; }
  if (tooSoon()) { if (!w.told) { w.told = 1; float('Let it bounce!', p, '#fff'); } if (age > buf) M.sw = null; return; }
  if (!(d > w.last || d < 1 || age > buf * .8)) { w.last = d; return; }
  let kok = 0;
  if (inAir() && p.y > -7) {
    if (p.k.q === 'kitchen') kok = 1;
    else if (M.diff === 'easy' && !M.online) { if (!w.told) { w.told = 1; float('Kitchen! Let it bounce', p, '#fff'); } w.t = Math.max(w.t, M.now - buf * .7); w.last = 99; return; }
    else { M.sw = null; p.swing = .001; Sfx.smash(); if (M.online) Net.send({k: 'e', why: 'kitchen', who: i}); endPoint(1, 'kitchen', 0, i); return; }
  }
  const high = b.z > 4.2, type = M.lob ? 'lob' : high ? 'smash' : w.aim.y < 8 ? 'dink' : 'drive', st = clamp((d - 2.1) / (R - 2), 0, 1);
  const q = clamp(1 - .4 * clamp((d - 1) / (R - 1), 0, 1) - (p.run > .5 ? .14 : 0) - (b.z < .8 ? .22 : 0) + (stat(0, i, 'ner') - 5) * .015 + (p.k.q === 'beat' ? Math.min(.2, M.rally * .03) : 0), .05, 1);
  M.recv = {i, stretch: st * .6, s: 0}; M.sw = null; float(q > .9 ? 'Perfect!' : q > .72 ? 'Nice!' : st > .5 ? 'Stretch!' : 'Okay!', p, q > .9 ? '#ffd23f' : q > .72 ? '#b8f59b' : '#fff');
  doHit(0, type, w.aim, q, kok);
}
const ringPhase = () => { const c = 1.7 * M.pc, u = (M.t % c) / c; return u < .5 ? 1 - u * 2 : (u - .5) * 2; }; // 0 is tight
function doHit(s, type, aim, q, ok) {
  const i = type === 'serve' ? M.who : M.recv.i, p = M.P[s][i]; let from, kok = ok || 0;
  if (type === 'serve') from = {x: p.hx + 1.7, y: p.hy, z: 2.6};
  else {
    from = ballAt(M.now); from.z = Math.max(1.2, from.z);
    if (s && type === 'smash' && M.ball.kitch) { if (p.k.q === 'kitchen') kok = 1; else { p.swing = .001; Sfx.smash(); if (M.online) Net.send({k: 'e', why: 'kitchen', who: i}); endPoint(1 - s, 'kitchen', s, i); return; } }
  }
  const h = makeShot(s, i, type, aim, q, from, type === 'serve' ? 0 : M.recv.stretch); h.kok = kok;
  if (M.online && !s) Net.send({k: 'h', h});
  launch(s, h);
}

function ai() {
  const B = M.ball, r = M.recv, D = DIFF[M.diff] || DIFF.medium, me = M.P[1][r.i], foes = M.P[0], dn = Math.abs(me.y);
  const yav = (Math.abs(foes[0].y) + Math.abs(foes[1].y)) / 2; let type;
  if (Math.random() < D.miss * (.35 + r.stretch * 2.2)) { me.swing = .001; Sfx.whiff(); endPoint(0, 'whiff', 1, r.i); return; }
  if (B.pop && !B.kitch) type = Math.random() < .92 ? 'smash' : 'drive';
  else if (B.kitch && (me.k.q === 'kitchen' || Math.random() < .07)) type = 'smash';
  else {
    const w = {dink: stat(1, r.i, 'tou') / 10 * (yav > 14 ? 1.5 : .95) * (dn > 16 ? .55 : 1.1), drive: stat(1, r.i, 'pow') / 10 * (yav < 13 ? 1.1 : .8), lob: (yav < 11.5 ? .4 : .1) * (me.k.q === 'lasso' ? 2.4 : 1) + (r.stretch > .7 ? .4 : 0)};
    let x = Math.random() * (w.dink + w.drive + w.lob); type = (x -= w.dink) < 0 ? 'dink' : (x -= w.drive) < 0 ? 'drive' : 'lob';
  }
  let best = -1, ax = 0; for (let i = 0; i < 7; i++) { const x = rr(-8.3, 8.3), d = Math.min(...foes.map(f => Math.abs(f.x - x))) + rr(0, 4); if (d > best) { best = d; ax = x; } }
  const o = (foes.some(f => f.k.q === 'chatter') ? .1 : 0) + (foes[B.who].k.q === 'sneak' ? .08 : 0);
  doHit(1, type, {x: ax, y: -rr(type === 'dink' ? 2 : 12, type === 'dink' ? 6 : 20)}, clamp(rr(...D.q) - r.stretch * .15 - o, 0, 1));
}

function endPoint(w, why, s, i) { // w wins; kid i on side s did it
  if (M.phase !== 'rally' && M.phase !== 'serve') return;
  M.phase = 'dead'; M.t = 0; const before = [...M.score], p = M.P[s][i], L = M.last;
  M.score[w]++; M.server = w; M.run[w]++; M.run[1 - w] = 0;
  for (const q of M.P[w]) q.mood = 'happy'; for (const q of M.P[1 - w]) { q.mood = 'sad'; }
  if (L && L.side === w && ['reach', 'whiff'].includes(why)) { const id = M.P[w][L.who].k.id; M.stats.winners[w + id] = (M.stats.winners[w + id] || 0) + 1; if (L.type === 'serve') M.stats.aces[w]++; }
  float(w === 0 ? 'Point!' : why === 'kitchen' ? 'Kitchen!' : why === 'whiff' ? 'Missed!' : why === 'double' ? 'Two bounces!' : why === 'net' ? 'Net!' : why === 'out' ? 'Out!' : 'Too far!', {x: 0, y: w ? 6 : -6}, w === 0 ? '#ffd23f' : '#ffb3a8', 1.5);
  w === 0 ? Sfx.cheer() : Sfx.aww(); drawScore(); shots(); hint('');
  const a = M.score[0], b = M.score[1], top = Math.max(a, b), over = (top >= M.to && Math.abs(a - b) >= 2) || top >= M.to + 6;
  const low = why === 'reach' && L && L.type !== 'serve' && L.type !== 'smash' && Math.random() < .35, hitter = why === 'reach' && L && !low ? first(M.P[L.side][L.who].k) : first(p.k), v = tv(w, {K: hitter});
  const ev = low ? 'miss' : why === 'reach' ? (L.type === 'serve' ? 'ace' : L.type) : (why === 'net' || why === 'out') && L?.type === 'serve' ? 'servefault' : why;
  if (ev === 'drive' && M.rally >= 8 || M.rally >= 11) Talk.say('rally', v, 2), Talk.say(ev, v); else Talk.say(ev, v, 2);
  if (over) { M.over = w; return; }
  const say = s => ({S: scoreSay(s), sayS: scoreSay(s) + '!'}), lead = a === b ? null : a > b ? 0 : 1, was = before[0] === before[1] ? null : before[0] > before[1] ? 0 : 1, V = s => tv(s, say(s)), r = Math.random();
  if (gameAt(0) || gameAt(1)) Talk.say('gamepoint', V(gameAt(0) ? 0 : 1));
  else if (a === b) Talk.say('tie', {...V(0), S: `${a} to ${a}`, sayS: `${a} to ${a}!`});
  else if (lead !== was && was !== null || (was === null && a + b > 2 && r < .7)) Talk.say('lead', V(lead));
  else if (Math.abs(a - b) >= 5 && r < .5) Talk.say('blowout', V(lead));
  else if (M.run[w] >= 3 && lead !== w && r < .7) Talk.say('comeback', {...V(w), S: leadSay(), sayS: leadSay() + '!'});
  else if (r < .45) Talk.say('point', {...V(w), S: leadSay(), sayS: leadSay() + '!'});
  else if (r < .55) Talk.say('trail', V(lead));
}

function finish() {
  const w = M.over; M.phase = 'over'; const v = tv(w, {sayS: scoreSay(w) + '!'});
  Talk.say(M.final ? 'champ' : 'win', v, 1); if (M.final && w) Talk.say('lostfinal', v);
  if (w === 0) Sfx.cheer(true);
  const res = {win: w === 0, score: [...M.score], stats: M.stats, teams: M.teams, pairs: M.pairs, final: M.final}; M.done(res);
}

// ---- per-frame update
const RUN = 1.68; // you run faster than the computer does, since it never has to react
function update(dt) {
  if (!M || M.paused) return;
  M.now += dt; M.t += dt;
  for (const s of [0, 1]) M.P[s].forEach((p, i) => {
    if (p.swing) { p.swing += dt / .42; if (p.swing >= 1) p.swing = 0; }
    if (p.dive) p.dive = Math.max(0, p.dive - dt * .8);
    const ox = p.x, oy = p.y, g = p.goal, you = !s && i === M.act && (M.phase === 'rally' || (M.phase === 'serve' && M.turn === 1));
    const go = (x, y, v) => { const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy); if (d > .05) { const k = Math.min(1, v * dt / d); p.x += dx * k; p.y += dy * k; } return d; };
    if (you && (M.stick || M.dest || (M.turn === 0 && M.phase === 'rally'))) {
      const v = speed(0, i) * RUN;
      if (M.stick) { p.x += M.stick.x * v * dt; p.y += M.stick.y * v * dt; M.dest = null; }
      else if (M.dest) { if (go(M.dest.x - .8, M.dest.y, v) < .15 && !drag) M.dest = null; }
      else if (S.auto && myBall()) go(M.ball.C.x - 1.1, M.ball.C.y, v * .8);
      p.x = clamp(p.x, -16, 16); p.y = clamp(p.y, -29, -.9);
    } else if (s && M.online && Net.pos && M.phase !== 'dead') go(Net.pos[i * 2], Net.pos[i * 2 + 1], 11);
    else if (g) { const u = clamp((M.now - g.t0) / (g.t1 - g.t0), 0, 1); p.x = g.x0 + (g.x - g.x0) * u; p.y = g.y0 + (g.y - g.y0) * u; }
    else if (M.phase !== 'dead' && M.phase !== 'over') go(p.hx, p.hy, speed(s, i) * (M.phase === 'serve' ? 4 : 1.25));
    const mv = Math.hypot(p.x - ox, p.y - oy) / Math.max(dt, .001); p.run = (p.run || 0) * .8 + (mv > .6 ? .2 : 0);
  });
  const nq = M.online ? Net.queue : null;
  if (M.phase === 'serve' && M.turn === 1) {
    if (nq) { if (nq.length) remote(nq.shift()); } else if (M.t > M.aiAt && !(M.t < 5 && Talk.busy())) doHit(1, 'serve', {x: M.box * rr(1.5, 8.5), y: -rr(10, 20)}, rr(...(DIFF[M.diff]?.q || [.5, .9])) * .5 + .5);
  } else if (M.phase === 'rally') {
    const B = M.ball, n = M.now;
    if (!B.bn && n > B.t0 + B.T && !B.volley) { B.bn = 1; B.fault === 'net' ? Sfx.net() : Sfx.bounce(); }
    if (B.fault && !(B.side && B.fault === 'out') && !(nq && B.fault === 'out')) { if (n > B.t0 + B.T + .25) endPoint(1 - B.side, B.fault, B.side, B.who); }
    else if (M.turn === 0) {
      if (M.sw) trySwing();
      if (M.phase === 'rally' && M.turn === 0 && M.ball === B) {
        if (B.fault === 'out' && n > B.t0 + B.T + .2) { if (M.online) Net.send({k: 'e', why: 'out', who: B.who}); endPoint(0, 'out', 1, B.who); }
        else if (n > B.t0 + B.T + B.Tb * 1.35) { const why = M.missed ? 'whiff' : 'reach'; if (M.online) Net.send({k: 'e', why, who: M.act}); endPoint(1, why, 0, M.act); }
      }
    } else if (nq) { if (nq.length) remote(nq.shift()); }
    else if (n >= B.tc) { if (M.recv.far) endPoint(0, 'reach', 1, M.recv.i); else ai(); }
    if (M?.online) Net.sendPos();
  } else if (M.phase === 'dead') {
    const ready = M.t > 1.9 && (!Talk.busy() || M.t > 8);
    if (M.over != null) { if (M.t > 2.2 && (!Talk.busy() || M.t > 6)) finish(); }
    else if (ready || (nq?.length && M.t > 1.1)) startPoint();
  }
}
function skip() { if (M?.phase === 'dead' && M.over == null && M.t > .7) startPoint(); }

// A shot or a miss that came from the other player. Flip it to our side of the net and sanity-check it.
function remote(e) {
  const num = (v, a, b) => clamp(Number(v) || 0, a, b), i = e.who === 1 || e.h?.who === 1 ? 1 : 0;
  if (e.k === 'e') { if (M.phase === 'rally' && M.turn === 1 && e.why === 'out') endPoint(1, 'out', 0, M.ball.who); else if (M.phase === 'rally' && M.turn === 1) endPoint(0, ['reach', 'whiff', 'kitchen'].includes(e.why) ? e.why : 'whiff', 1, i); return; }
  const h = e.h; if (!h || !['serve', 'dink', 'drive', 'lob', 'smash'].includes(h.type)) return;
  if (h.type === 'serve' && M.phase !== 'serve') return;
  launch(1, {type: h.type, who: i, from: {x: -num(h.from?.x, -30, 30), y: Math.max(.5, -num(h.from?.y, -40, 0)), z: num(h.from?.z, .5, 9)}, L: {x: -num(h.L?.x, -30, 30), y: -num(h.L?.y, .1, 40)}, T: num(h.T, .5, 4), fault: h.fault === 'net' || h.fault === 'out' ? h.fault : null, pop: !!h.pop, dive: h.dive ? 1 : 0, kok: h.kok ? 1 : 0}, true);
}

// ---- drawing
const float = (txt, at, col, k = 1) => M.floats.push({txt, x: at.x, y: at.y, t: 0, col, k});
function burst(at, n) { for (let i = 0; i < n; i++) { const a = rr(0, 6.28); M.parts.push({x: at.x, y: at.y, z: at.z, a: Math.cos(a) * rr(3, 9), b: Math.sin(a) * rr(3, 9), t: 0, c: pickOf(['#ffd23f', '#fff', '#ff6a5c'])}); } }
function render(dt) {
  const cv = $('court'), d = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return;
  const c = cv.getContext('2d');
  if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d) || lastVenue !== M.venue) {
    cv.width = Math.round(W * d); cv.height = Math.round(H * d); cam = makeCam(W, H); lastVenue = M.venue;
    bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height; const b = bg.getContext('2d'); b.scale(d, d); drawScene(b, cam, M.venue);
  }
  c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(bg, 0, 0); c.setTransform(d, 0, 0, d, 0, 0);
  const t = M.now, P = cam.P, quad = (f, x1, y1, x2, y2) => { c.beginPath(); for (const [i, [x, y]] of [[x1, y1], [x2, y1], [x2, y2], [x1, y2]].entries()) { const p = P(x, y); i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y); } c.closePath(); c.fillStyle = f; c.fill(); };
  drawPress(c, cam, t, Talk.cur?.who); drawDog(c, cam, t);
  const mine = M.phase === 'serve' && M.turn === 0, recv = myBall();
  if (mine) quad(`rgba(255,226,92,${.35 + Math.sin(t * 5) * .15})`, M.box < 0 ? -10 : 0, 7, M.box < 0 ? 0 : 10, 22);
  const a = M.sw?.aim || M.hover || M.aim;
  if (a && (mine || M.phase === 'rally')) { const p = P(a.x, Math.max(1, a.y)), r = 1.25 * p.s * (1 + Math.sin(t * 6) * .08); for (const q of [0, 1]) { c.lineWidth = q ? 3.5 : 7; c.strokeStyle = q ? '#ffd23f' : INK; c.beginPath(); c.ellipse(p.x, p.y, r, r * .6, 0, 0, 7); c.moveTo(p.x - r * 1.4, p.y); c.lineTo(p.x + r * 1.4, p.y); c.moveTo(p.x, p.y - r * .9); c.lineTo(p.x, p.y + r * .9); c.stroke(); } }
  if (recv && !(M.P[1][M.ball.who].k.q === 'sneak' && t - M.ball.t0 < .6)) { // where it will land, and where to stand
    const B = M.ball, j = M.P[1].some(k => k.k.q === 'chatter') ? .5 : 0, C = {x: B.C.x + Math.sin(t * 19) * j, y: B.C.y + Math.cos(t * 23) * j}, near = clamp((B.tc - t) / 2, 0, 1);
    if (inAir() && !B.volley) { const l = P(B.L.x, B.L.y), r = .7 * l.s; c.lineWidth = 4; c.strokeStyle = 'rgba(43,29,51,.6)'; c.beginPath(); c.moveTo(l.x - r, l.y - r * .6); c.lineTo(l.x + r, l.y + r * .6); c.moveTo(l.x + r, l.y - r * .6); c.lineTo(l.x - r, l.y + r * .6); c.stroke(); }
    if (M.diff !== 'hard') { const q = P(C.x, C.y); c.beginPath(); c.ellipse(q.x, q.y, 1.9 * q.s, 1.1 * q.s, 0, 0, 7); c.fillStyle = 'rgba(255,255,255,.28)'; c.fill(); c.lineWidth = 4; c.strokeStyle = B.pop ? '#ff8a3d' : '#fff'; c.stroke(); c.beginPath(); c.ellipse(q.x, q.y, (1.9 + near * 3) * q.s, (1.1 + near * 1.75) * q.s, 0, 0, 7); c.lineWidth = 2.5; c.stroke(); }
  }
  if (M.dest && !M.stick) { const q = P(M.dest.x, M.dest.y); c.fillStyle = COLOR[M.teams[0].c].hex; c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(q.x, q.y, .55 * q.s, .34 * q.s, 0, 0, 7); c.fill(); c.stroke(); }
  if (M.phase === 'rally' || M.phase === 'serve') { const k = M.P[0][M.act], q = P(k.x, k.y); c.lineWidth = 4; c.strokeStyle = '#ffd23f'; c.beginPath(); c.ellipse(q.x, q.y, 1.7 * q.s, .95 * q.s, 0, 0, 7); c.stroke(); }
  const kid = (s, i) => { const p = M.P[s][i], q = P(p.x, p.y); c.fillStyle = 'rgba(30,20,40,.25)'; c.beginPath(); c.ellipse(q.x, q.y, 1.5 * q.s * p.k.w, .55 * q.s, 0, 0, 7); c.fill(); const s2 = q.s * .063; drawKid(c, p.k, {x: q.x, y: q.y, s: s2, color: COLOR[M.teams[s].c].hex, back: !s && M.phase !== 'dead' && M.phase !== 'over', run: p.run > .5 ? 1 : 0, t: t + i * 2 + s * 5, swing: p.swing, mood: p.mood, dive: p.dive || 0, talk: p.k.q === 'chatter' && Math.sin(t * .7) > -.4}); };
  const ball = () => {
    let b;
    if (M.phase === 'serve') { const p = M.P[M.turn][M.who]; b = {x: p.x + 1.7, y: p.y, z: 2.3 + Math.abs(Math.sin(t * 3)) * .9}; }
    else if (M.ball) { let n = M.now; b = ballAt(n); } else return;
    const g = P(b.x, b.y), q = P(b.x, b.y, b.z), r = Math.max(4, .58 * q.s);
    c.fillStyle = 'rgba(30,20,40,.35)'; c.beginPath(); c.ellipse(g.x, g.y, r * .95, r * .45, 0, 0, 7); c.fill();
    if (recv && !tooSoon() && gap(M.P[0][M.act], b) < reachOf(M.P[0][M.act])) { c.beginPath(); c.arc(q.x, q.y, r + 7, 0, 7); c.lineWidth = 5; c.strokeStyle = '#7dff5a'; c.stroke(); }
    c.fillStyle = M.ball?.pop ? '#ff8a3d' : '#e9ff3a'; c.strokeStyle = INK; c.lineWidth = 2.2; c.beginPath(); c.arc(q.x, q.y, r, 0, 7); c.fill(); c.stroke();
    c.fillStyle = 'rgba(43,29,51,.55)'; for (let i = 0; i < 4; i++) { const a = t * 6 + i * 1.57; c.beginPath(); c.arc(q.x + Math.cos(a) * r * .5, q.y + Math.sin(a) * r * .5, r * .14, 0, 7); c.fill(); }
    M.bp = q;
  };
  const by = M.phase === 'serve' ? (M.turn ? 1 : -1) * 20 : M.ball ? ballAt(M.now).y : 0;
  const order = M.P.flatMap((a, s) => a.map((p, i) => [p.y, () => kid(s, i)])); order.push([0, () => drawNet(c, cam)], [by - .5, ball]); order.sort((a, b) => b[0] - a[0]).forEach(o => o[1]());
  // timing ring
  if (mine) {
    const R = 23, k = M.P[0][M.who], p = P(k.x + 1.7, k.y, 2.6), u = ringPhase(), ring = (r, w, col) => { c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.lineWidth = w + 4; c.strokeStyle = INK; c.stroke(); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
    p.y = Math.min(p.y, H - 30); ring(R, 3, '#fff'); ring(R + u * 58, 5, u < .25 ? '#7dff5a' : '#ffd23f');
  }
  if (M.phase === 'rally' || M.phase === 'serve') { const k = M.P[0][M.act], q = P(k.x, k.y, 7.6 * k.k.h + 1.2), y = q.y + Math.sin(t * 6) * 3; c.beginPath(); c.moveTo(q.x - 10, y - 12); c.lineTo(q.x + 10, y - 12); c.lineTo(q.x, y); c.closePath(); c.fillStyle = '#ffd23f'; c.strokeStyle = INK; c.lineWidth = 3; c.lineJoin = 'round'; c.stroke(); c.fill(); }
  M.parts = M.parts.filter(p => (p.t += dt) < .5); for (const p of M.parts) { const q = P(p.x + p.a * p.t, p.y, p.z + p.b * p.t); c.fillStyle = p.c; c.beginPath(); c.arc(q.x, q.y, (1 - p.t * 2) * 6, 0, 7); c.fill(); }
  M.floats = M.floats.filter(f => (f.t += dt) < 1.3); c.textAlign = 'center'; c.lineJoin = 'round';
  for (const f of M.floats) { const q = P(f.x, f.y, 7 + f.t * 2), z = Math.min(1, f.t * 9) * f.k * 27; c.globalAlpha = Math.min(1, (1.3 - f.t) * 4); c.font = `900 ${z}px Grandstander,sans-serif`; const x = clamp(q.x, 74, W - 74), y = clamp(q.y, 70, H - 14); c.lineWidth = 7; c.strokeStyle = INK; c.strokeText(f.txt, x, y); c.fillStyle = f.col; c.fillText(f.txt, x, y); } c.globalAlpha = 1;
  if (VENUES[M.venue].dark) for (let i = 0; i < 14; i++) { const x = (Math.sin(t * .23 + i * 2.1) * .5 + .5) * W, y = H * (.25 + .6 * (Math.sin(t * .31 + i * 1.3) * .5 + .5)), a = Math.max(0, Math.sin(t * 1.6 + i)); c.fillStyle = `rgba(230,255,120,${a * .25})`; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); c.fillStyle = `rgba(240,255,150,${a})`; c.beginPath(); c.arc(x, y, 2, 0, 7); c.fill(); }
  if (M.online && M.phase === 'rally' && M.turn === 1 && M.now > M.ball.tc + 3.5) hint('Waiting for your buddy...');
}
const booth = t => { portrait($('f0'), MARLO, '#f5821f', {bust: 1, t, talk: Talk.cur?.who === 'M', mood: 'happy', look: 1}); portrait($('f1'), EDIE, '#1f8fe0', {bust: 1, t: t + 2, talk: Talk.cur?.who === 'E', look: -1}); };

// ---- controls and HUD
function drawScore() { $('nums').textContent = `${M.score[0]} - ${M.score[1]}`; }
function hint(s) { const h = $('hint'); if (h.textContent !== s) h.textContent = s; h.hidden = !s; }
function shots() { $('lob').setAttribute('aria-pressed', !!M?.lob); }

// ---- controls: near court or thumb pad runs, far court hits
let drag = null; const keys = {};
const spot = e => { const r = $('court').getBoundingClientRect(), g = cam.ground(e.clientX - r.left, e.clientY - r.top); return {x: clamp(g.x, -15, 15), y: clamp(g.y, -28, 40)}; };
const far = g => ({x: clamp(g.x, -9.5, 9.5), y: clamp(g.y, 1.5, 21)});
$('court').addEventListener('pointerdown', e => {
  Sfx.wake(); if (!M || !cam) return; if (M.phase === 'dead') return skip(); const g = spot(e);
  if (g.y > .4) { tapFar(far(g)); return; }
  if (M.phase === 'serve' && M.turn === 0) return;
  const o = M.P[0][1 - M.act]; // tap your other kid to switch, except when only one may return the serve
  if (M.phase === 'rally' && !(M.ball.type === 'serve' && M.rally === 1) && Math.hypot(g.x - o.x, g.y - o.y - 1) < 2.3) { M.act = 1 - M.act; M.dest = null; M.sw = null; Sfx.tap(); return; }
  drag = e.pointerId; M.dest = {x: g.x, y: Math.min(g.y, -.9)}; try { $('court').setPointerCapture(e.pointerId); } catch {}
});
$('court').addEventListener('pointermove', e => { if (!M || !cam) return; const g = spot(e); if (e.pointerId === drag) M.dest = {x: g.x, y: Math.min(g.y, -.9)}; else if (e.pointerType === 'mouse') M.hover = g.y > .4 ? far(g) : null; });
for (const n of ['pointerup', 'pointercancel']) $('court').addEventListener(n, e => { if (e.pointerId === drag) drag = null; });
let padId = null;
const padMove = e => { const r = $('pad').getBoundingClientRect(), m = 34, x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, d = Math.hypot(x, y), k = Math.min(1, m / (d || 1)); $('knob').style.transform = `translate(${x * k}px,${y * k}px)`; if (M) M.stick = d < 7 ? null : {x: x * k / m, y: -y * k / m}; };
const padEnd = e => { if (e.pointerId !== padId) return; padId = null; $('knob').style.transform = ''; if (M) M.stick = null; };
$('pad').addEventListener('pointerdown', e => { Sfx.wake(); e.preventDefault(); if (M?.phase === 'dead') skip(); padId = e.pointerId; $('pad').setPointerCapture(padId); padMove(e); });
$('pad').addEventListener('pointermove', e => { if (e.pointerId === padId) padMove(e); }); for (const n of ['pointerup', 'pointercancel']) $('pad').addEventListener(n, padEnd);
const lobToggle = () => { if (!M) return; Sfx.wake(); Sfx.tap(); M.lob = !M.lob; shots(); };
$('lob').addEventListener('pointerdown', e => { e.preventDefault(); lobToggle(); }); $('lob').addEventListener('click', e => { if (e.detail === 0) lobToggle(); });
const KEYS = {w: [0, 1], arrowup: [0, 1], s: [0, -1], arrowdown: [0, -1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0]};
const keyStick = () => { let x = 0, y = 0; for (const k in keys) if (keys[k]) { x += KEYS[k][0]; y += KEYS[k][1]; } const d = Math.hypot(x, y); if (M) M.stick = d ? {x: x / d, y: y / d} : null; };
addEventListener('keydown', e => {
  if (!M || $('match').hidden || !$('dlg').hidden) return; const k = e.key.toLowerCase();
  if (KEYS[k]) { keys[k] = 1; keyStick(); e.preventDefault(); } else if (e.repeat) return;
  else if (k === ' ' || k === 'enter') { e.preventDefault(); M.phase === 'dead' ? skip() : tapFar(M.hover || M.aim || (M.phase === 'serve' ? {x: M.box * 5, y: 15} : {x: rr(-7, 7), y: 15})); } else if (k === 'l' || k === 'shift') lobToggle();
  else if (k === 'e' && M.phase === 'rally' && M.rally > 1) { M.act = 1 - M.act; M.dest = null; }
});
addEventListener('keyup', e => { const k = e.key.toLowerCase(); if (KEYS[k]) { keys[k] = 0; keyStick(); } });
addEventListener('blur', () => { for (const k in keys) keys[k] = 0; keyStick(); });
Talk.onLine = l => { if (l) { $('say').textContent = l.text; $('say').style.fontSize = l.text.length > 68 ? '14px' : ''; } };
