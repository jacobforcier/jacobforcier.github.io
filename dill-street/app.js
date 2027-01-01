// Screens, drafting, the tournament, and online play.
const store = {get(k, d) { try { return JSON.parse(localStorage.getItem('dill-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { v == null ? localStorage.removeItem('dill-' + k) : localStorage.setItem('dill-' + k, JSON.stringify(v)); } catch {} }};
const S = Object.assign({diff: 'easy', pace: 'chill', to: 7, voices: true, auto: false, sfx: true}, store.get('settings', {}));
let team = Object.assign({n: 'Maple Street Pickles', c: 'pickle', m: 'pickles'}, store.get('team', {}));
if (!COLOR[team.c]) team.c = 'pickle'; if (!MASCOT[team.m]) team.m = 'pickles';
let tour = store.get('tour', null);
const applyS = () => { Talk.voice = S.voices; if (S.voices) Talk.load(['common']); Talk.sfx = S.sfx; store.set('settings', S); }; applyS();
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
function rivals(n) { const cs = shuffle(COLORS.filter(c => c.id !== team.c)); return shuffle(RIVALS.filter(r => r.m !== team.m)).slice(0, n).map((r, i) => ({...r, c: cs[i].id})); }
const total = k => k.pow + k.tou + k.fee + k.ner;

// ---- screen plumbing
let screen = 'title', live = [];
function show(name, html) {
  screen = name; live = []; $('title').hidden = name !== 'title'; $('title').style.display = name === 'title' ? '' : 'none'; $('match').hidden = true; M = null; Talk.stop();
  const u = $('ui'); u.hidden = name === 'title'; if (html != null) { u.innerHTML = `<div class="wrap">${html}</div>`; u.scrollTop = 0; }
  if (name === 'title') $('b-resume').hidden = !tour;
}
const dialog = h => { $('dlg').innerHTML = `<div class="card">${h}</div>`; $('dlg').hidden = false; };
const closeDialog = () => { $('dlg').hidden = true; $('dlg').innerHTML = ''; };
const on = (id, f) => { const e = $(id); if (e) e.onclick = ev => { Sfx.wake(); Sfx.tap(); f(ev); }; };
const plate = t => `<div class="nameplate" style="background:${COLOR[t.c].hex}">${emblem(t, 48)}<span>${esc(t.n)}</span></div>`;
const seg = (id, opts, cur) => `<div class="seg" id="${id}">${opts.map(([v, n]) => `<button data-v="${v}" aria-pressed="${String(v) === String(cur)}">${n}</button>`).join('')}</div>`;
const segOn = (id, f) => { $(id).onclick = e => { const b = e.target.closest('button'); if (!b) return; Sfx.wake(); Sfx.tap(); $(id).querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); f(b.dataset.v); }; };
const statBars = k => [['Power', 'pow'], ['Touch', 'tou'], ['Speed', 'fee'], ['Nerve', 'ner']].map(([n, s]) => `<div class="stat">${n}<div><u style="width:${k[s] * 10}%"></u></div>${k[s]}</div>`).join('');
const kidDetail = (k, c) => `<div class="detail"><canvas id="dt"></canvas><div style="display:grid;gap:7px"><h2 style="font-size:24px">${k.name}</h2><p style="font-weight:700">"${k.nick}"</p>${statBars(k)}</div><p style="grid-column:1/-1">${k.bio}</p><p class="quirk"><b>${k.quirk}.</b> ${k.qd}</p></div>`;
const showDetail = (k, c) => { live = live.filter(l => l.id !== 'dt'); live.push({id: 'dt', k, c, o: {mood: 'happy'}}); };
const kidGrid = (gone = {}, sel) => `<div class="kids" id="grid">${KIDS.map(k => `<button class="kid ${gone[k.id] ? 'gone' : ''}" data-id="${k.id}" aria-pressed="${sel === k.id}"><canvas data-p="${k.id}"></canvas>${gone[k.id] ? `<i style="background:${COLOR[gone[k.id].c].hex}">${esc(gone[k.id].n)}</i>` : ''}<b${first(k).length > 8 ? ' style="font-size:13px;padding-block:7px 4px"' : ''}>${first(k)}</b></button>`).join('')}</div>`;
const paintGrid = () => document.querySelectorAll('#ui canvas[data-p]').forEach(cv => portrait(cv, KID[cv.dataset.p], cv.dataset.c || COLOR[team.c].hex, {bust: 1, t: 1}));

// ---- title, settings, roster
const goTitle = () => { Net.leave(); show('title'); };
on('b-tour', () => tour ? askNew() : teamScreen('tour')); on('b-resume', () => standings()); on('b-quick', () => teamScreen('quick')); on('b-online', () => teamScreen('online')); on('b-kids', () => roster()); on('b-set', () => settings());
function askNew() { dialog('<h2>Start a new tournament?</h2><p>Your current one will be thrown out.</p><div class="row"><button class="grow" id="d-no">Keep it</button><button class="grow hot" id="d-yes">Start over</button></div>'); on('d-no', () => { closeDialog(); standings(); }); on('d-yes', () => { closeDialog(); tour = null; store.set('tour', null); teamScreen('tour'); }); }
function settingsBody() {
  return `<div class="f">Rivals${seg('s-diff', [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], S.diff)}</div><div class="f">Ball speed${seg('s-pace', [['chill', 'Chill'], ['regular', 'Regular'], ['zippy', 'Zippy']], S.pace)}</div><div class="f">Play to${seg('s-to', [[5, '5'], [7, '7'], [11, '11']], S.to)}</div><div class="f">Running${seg('s-auto', [[false, 'I run'], [true, 'Help me run']], S.auto)}</div>${voiceBody()}`;
}
const voiceBody = () => `<div class="f">Announcer voices${seg('s-voice', [[true, 'On'], [false, 'Words only']], S.voices)}</div><div class="f">Sound effects${seg('s-sfx', [[true, 'On'], [false, 'Off']], S.sfx)}</div>`;
function bindVoice() { segOn('s-voice', v => { S.voices = v === 'true'; applyS(); Talk.stop(); if (S.voices) setTimeout(() => Talk.say('test', {}, 2), 400); }); segOn('s-sfx', v => { S.sfx = v === 'true'; applyS(); }); }
function settings() { show('settings', `<div class="card"><h2>Settings</h2>${settingsBody()}</div><button id="back" class="go">Done</button>`); for (const k of ['diff', 'pace']) segOn('s-' + k, v => { S[k] = v; applyS(); }); segOn('s-to', v => { S.to = +v; applyS(); }); segOn('s-auto', v => { S.auto = v === 'true'; applyS(); }); bindVoice(); on('back', goTitle); }
function roster(sel = 'gus') {
  show('roster', `<h2 style="text-align:center">The Dill Street kids</h2><div class="card" id="det"></div>${kidGrid({}, sel)}<button id="back" class="go stick">Back</button>`);
  const pickK = id => { $('det').innerHTML = kidDetail(KID[id]); showDetail(KID[id], COLOR[team.c].hex); $('grid').querySelectorAll('.kid').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === id)); };
  $('grid').onclick = e => { const b = e.target.closest('.kid'); if (b) { Sfx.wake(); Sfx.tap(); pickK(b.dataset.id); $('ui').scrollTo({top: 0, behavior: 'smooth'}); } }; pickK(sel); paintGrid(); on('back', goTitle);
}

// ---- name your team
function teamScreen(mode) {
  show('team', `<h2 style="text-align:center">Name your team</h2><div id="pl"></div><div class="card"><label class="f" for="tn">Team name<input type="text" id="tn" maxlength="24" autocomplete="off" spellcheck="false"></label><button id="roll">Surprise me</button>
  <div class="f">Color<div class="sw" id="sw">${COLORS.map(c => `<button data-v="${c.id}" aria-label="${c.name}" style="background:${c.hex}"></button>`).join('')}</div></div>
  <div class="f">Mascot<div class="mas" id="ms">${MASCOTS.map(m => `<button data-v="${m.id}">${emblem({c: 'pool', m: m.id}, 44)}${m.name}</button>`).join('')}</div></div></div>
  <div class="row stick"><button id="back">Back</button><button id="next" class="go grow">${mode === 'online' ? 'Find your buddy' : 'To the draft'}</button></div>`);
  const clean = s => s.replace(/[^\p{L}\p{N} '&.!-]/gu, '').replace(/\s+/g, ' ').slice(0, 24), tn = $('tn'); tn.value = team.n;
  const sync = () => { $('pl').innerHTML = plate({...team, n: team.n.trim() || 'Team With No Name'}); $('sw').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === team.c)); $('ms').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === team.m)); store.set('team', team); };
  tn.oninput = () => { const v = clean(tn.value); if (v !== tn.value) tn.value = v; team.n = v; sync(); };
  // picking a mascot updates the name while it still ends in the old mascot's name
  $('ms').onclick = e => { const b = e.target.closest('button'); if (!b) return; Sfx.wake(); Sfx.tap(); const old = MASCOT[team.m].name; team.m = b.dataset.v; if (team.n.endsWith(old)) { team.n = clean(team.n.slice(0, -old.length) + MASCOT[team.m].name); tn.value = team.n; } sync(); };
  $('sw').onclick = e => { const b = e.target.closest('button'); if (b) { Sfx.wake(); Sfx.tap(); team.c = b.dataset.v; sync(); } };
  on('roll', () => { const m = pickOf(MASCOTS); team.m = m.id; team.c = pickOf(COLORS).id; const fit = PLACES.filter(p => (p + ' ' + m.name).length <= 24); team.n = pickOf(fit) + ' ' + m.name; tn.value = team.n; sync(); });
  on('back', goTitle); on('next', () => { team.n = team.n.trim() || 'Team With No Name'; store.set('team', team); mode === 'online' ? lobby() : startDraft(mode); }); sync();
}

// ---- the draft. order is a list of team indexes; ctl[i] says who picks for team i.
let D = null;
function startDraft(mode, o = {}) {
  const ts = o.teams || [{...team}, ...rivals(mode === 'tour' ? 3 : 1)], n = ts.length, per = mode === 'tour' ? 4 : 2;
  let order = o.order; if (!order) { const f = shuffle([...ts.keys()]); order = []; for (let r = 0; r < per; r++) order.push(...(r % 2 ? [...f].reverse() : f)); }
  D = {mode, ts, order, at: 0, picks: ts.map(() => []), gone: {}, sel: null, per, o, wait: 1.6};
  show('draft', `<div class="card" style="padding:10px 10px"><h2 id="dh" style="font-size:24px"></h2><div class="teams" id="dt-teams"></div></div><div class="card" id="det" hidden></div><div id="gh">${kidGrid()}</div><div class="row stick" id="dbtn"></div>`);
  Talk.load(KIDS.map(k => 'k-' + k.id)); Talk.load(ts.map(t => 't-' + t.m)); Talk.say('draftgo', {}, 2); drawDraft();
}
function drawDraft() {
  const d = D, cur = d.order[d.at], mine = cur === 0, all = d.at >= d.order.length;
  $('dh').textContent = all ? 'Teams are set!' : mine ? `Your pick (${d.picks[0].length + 1} of ${d.per})` : `${d.ts[cur].n} are picking...`;
  $('dt-teams').innerHTML = d.ts.map((t, i) => `<div class="trow ${i === cur && !all ? 'on' : ''}">${emblem(t, 30)}<span>${esc(t.n)}</span>${Array.from({length: d.per}, (_, j) => d.picks[i][j] ? `<canvas data-p="${d.picks[i][j]}" data-c="${COLOR[t.c].hex}"></canvas>` : '<em></em>').join('')}</div>`).join('');
  $('gh').innerHTML = kidGrid(d.gone, d.sel); paintGrid();
  $('grid').onclick = e => { const b = e.target.closest('.kid'); if (!b) return; Sfx.wake(); Sfx.tap(); d.sel = b.dataset.id; drawDraft(); $('det').hidden = false; $('det').innerHTML = kidDetail(KID[d.sel]); showDetail(KID[d.sel], COLOR[team.c].hex); $('ui').scrollTo({top: $('det').offsetTop - 8, behavior: 'smooth'}); };
  const s = d.sel && KID[d.sel], can = mine && s && !d.gone[d.sel] && !all;
  $('dbtn').innerHTML = all ? '<button id="dgo" class="go grow">Play</button>' : `<button id="dq">Quit</button><button id="dpick" class="go grow" ${can ? '' : 'disabled'}>${!mine ? 'Hang on...' : s ? (d.gone[d.sel] ? `${first(s)} is taken` : `Pick ${first(s)}`) : 'Tap a kid'}</button>`;
  on('dq', () => { D = null; goTitle(); }); on('dpick', () => { if (d.mode === 'online') Net.send({k: 'd', id: d.sel}); draftPick(d.sel); }); on('dgo', draftDone);
}
function draftPick(id) {
  const d = D, i = d.order[d.at]; if (i == null || d.gone[id] || !KID[id]) return; d.picks[i].push(id); d.gone[id] = d.ts[i]; d.at++; d.wait = 1.7; d.sel = null; $('det').hidden = true; live = [];
  Talk.say('draft', {K: first(KID[id])}, d.ts.length > 2 ? 0 : 1); drawDraft(); if (i === 0) $('ui').scrollTo({top: 0, behavior: 'smooth'});
}
function draftTick(dt) {
  const d = D, cur = d.order[d.at]; if (cur == null || cur === 0) return;
  if (d.mode === 'online') { const e = Net.queue[0]; if (e) { Net.queue.shift(); if (e.k === 'd') draftPick(String(e.id)); } return; }
  if ((d.wait -= dt) > 0) return;
  const left = KIDS.filter(k => !d.gone[k.id]), has = d.picks[cur].map(id => KID[id]), need = s => has.length && has.every(k => k[s] < 6) ? 3 : 0;
  draftPick(left.map(k => [total(k) + Math.max(k.pow, k.tou, k.fee) * .6 + (k.pow > 6 ? need('pow') : 0) + (k.tou > 6 ? need('tou') : 0) + rr(0, 8), k.id]).sort((a, b) => b[0] - a[0])[0][1]);
}
function draftDone() {
  const d = D; D = null;
  if (d.mode === 'tour') { tour = {teams: d.ts.map((t, i) => ({...t, kids: d.picks[i], w: 0, l: 0, pd: 0})), round: 0, juice: Object.fromEntries(KIDS.map(k => [k.id, 100])), diff: S.diff}; store.set('tour', tour); standings(); return; }
  if (d.mode === 'online') { startMatch({teams: d.ts, pairs: d.picks, ...d.o.set, diff: 'medium', online: true, host: d.o.host, done: result}); return; }
  const again = () => startMatch({teams: d.ts, pairs: d.picks, venue: pickOf(Object.keys(VENUES)), to: S.to, pace: S.pace, diff: S.diff, done: r => result(r, again)}); again();
}

// ---- tournament
const SCHED = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]], TV = ['yard', 'cul', 'yard'];
const rank = () => tour.teams.map((t, i) => i).sort((a, b) => tour.teams[b].w - tour.teams[a].w || tour.teams[b].pd - tour.teams[a].pd);
function standings() {
  const r = rank(), T = tour, last = T.round > 2, inFinal = r.indexOf(0) < 2, opp = last ? r.find((x, i) => i < 2 && x !== 0) : SCHED[T.round][0][1], o = T.teams[opp];
  let foot;
  if (T.champ != null) foot = `<div class="card" style="background:var(--sun);text-align:center"><h2>${T.champ === 0 ? 'You won the Golden Pickle!' : `${esc(T.teams[T.champ].n)} won the Golden Pickle`}</h2></div><button id="new" class="go">New tournament</button>`;
  else if (last && !inFinal) foot = `<div class="card"><h2>So close</h2><p>The top two teams play for the Golden Pickle. You finished ${['', '', 'third', 'fourth'][r.indexOf(0)]}.</p></div><button id="new" class="go">New tournament</button>`;
  else foot = `<div class="card"><h2>${last ? 'The Golden Pickle final' : `Game ${T.round + 1} of 3`}</h2>${plate(o)}<p>At ${last ? VENUES.night.name : VENUES[TV[T.round]].name}. First to ${last ? Math.max(9, S.to) : S.to}.</p></div><h3>Who is playing?</h3><div class="kids" id="line"></div><p style="font-size:15px">Kids lose juice when they play and get it back on the bench. Below 40, their stats drop.</p><button id="play" class="go stick" disabled>Pick two kids</button>`;
  show('standings', `<h2 style="text-align:center">Dill Street Tournament</h2><div class="card" style="padding:8px 10px"><table><thead><tr><th>Team</th><th>Won</th><th>Lost</th><th>Points</th></tr></thead><tbody>${r.map(i => { const t = T.teams[i]; return `<tr class="${i ? '' : 'me'}"><td><span class="row" style="gap:7px;flex-wrap:nowrap">${emblem(t, 26)}<span>${esc(t.n)}</span></span></td><td>${t.w}</td><td>${t.l}</td><td>${t.pd > 0 ? '+' : ''}${t.pd}</td></tr>`; }).join('')}</tbody></table></div>${foot}<button id="home2" class="plain">Save and go to the menu</button>`);
  on('home2', goTitle); on('new', () => { tour = null; store.set('tour', null); teamScreen('tour'); });
  const line = $('line'); if (!line) return; const sel = [];
  line.innerHTML = T.teams[0].kids.map(id => `<button class="kid" data-id="${id}" aria-pressed="false"><canvas data-p="${id}"></canvas><b>${first(KID[id])}</b><div class="juice" role="img" aria-label="${Math.round(T.juice[id])} percent juice"><u style="width:${T.juice[id]}%;${T.juice[id] < 40 ? 'background:#e23b2e' : ''}"></u></div></button>`).join(''); paintGrid();
  line.onclick = e => { const b = e.target.closest('.kid'); if (!b) return; Sfx.wake(); Sfx.tap(); const id = b.dataset.id, at = sel.indexOf(id); at >= 0 ? sel.splice(at, 1) : (sel.length > 1 && sel.shift(), sel.push(id)); line.querySelectorAll('.kid').forEach(x => x.setAttribute('aria-pressed', sel.includes(x.dataset.id))); $('play').disabled = sel.length < 2; $('play').textContent = sel.length < 2 ? 'Pick two kids' : `Play ${sel.map(x => first(KID[x])).join(' and ')}`; };
  on('play', () => {
    const op = [...o.kids].sort((a, b) => total(KID[b]) + T.juice[b] * .2 - total(KID[a]) - T.juice[a] * .2).slice(0, 2);
    startMatch({teams: [T.teams[0], o], pairs: [[...sel], op], venue: last ? 'night' : TV[T.round], to: last ? Math.max(9, S.to) : S.to, pace: S.pace, diff: T.diff, energy: {...T.juice}, final: last, done: res => tourDone(res, opp, [...sel, ...op])});
  });
}
function tourDone(res, opp, played) {
  const T = tour, bump = (a, b, x, y) => { const A = T.teams[a], B = T.teams[b]; x > y ? (A.w++, B.l++) : (B.w++, A.l++); A.pd += x - y; B.pd += y - x; };
  for (const id in T.juice) T.juice[id] = clamp(T.juice[id] + (played.includes(id) ? -35 : 30), 10, 100);
  if (T.round > 2) T.champ = res.win ? 0 : opp;
  else { bump(0, opp, ...res.score); const [a, b] = SCHED[T.round][1], st = i => T.teams[i].kids.reduce((s, k) => s + total(KID[k]), 0) + rr(-22, 22), lo = rr(1, S.to - 1.5) | 0; st(a) > st(b) ? bump(a, b, S.to, lo) : bump(a, b, lo, S.to); T.round++; }
  store.set('tour', tour); result(res, null, standings);
}

// ---- after a match
function result(r, again, next) {
  $('match').hidden = false; const mvp = Object.entries(r.stats.winners).sort((a, b) => b[1] - a[1])[0], id = mvp?.[0].slice(1), side = mvp ? +mvp[0][0] : 0, on2 = M?.online;
  dialog(`<h2 style="text-align:center">${r.win ? (r.final ? 'Golden Pickle champions!' : 'You win!') : r.final ? 'Silver Pickle' : 'Good game'}</h2><div class="big">${r.score[0]} - ${r.score[1]}</div>${mvp ? `<div class="row" style="flex-wrap:nowrap"><canvas id="mvp" style="width:110px;height:140px;flex:none"></canvas><p><b>Kid of the game: ${KID[id].name}</b><br>${mvp[1]} ${mvp[1] === 1 ? 'winner' : 'winners'} for ${esc(r.teams[side].n)}.</p></div>` : ''}<p>Longest rally: ${r.stats.longest} hits. Aces: ${r.stats.aces[0]} for you, ${r.stats.aces[1]} for them.</p><div class="row">${again ? '<button id="r-again" class="grow">Rematch</button>' : ''}<button id="r-next" class="go grow">${next ? 'Standings' : on2 ? 'Back to the lobby' : 'Menu'}</button></div>`);
  if (id) live = [{id: 'mvp', k: KID[id], c: COLOR[r.teams[side].c].hex, o: {mood: 'happy'}}];
  on('r-again', () => { closeDialog(); again(); }); on('r-next', () => { closeDialog(); next ? next() : on2 ? lobby() : goTitle(); });
}
$('quit').onclick = () => {
  if (!M || M.phase === 'intro' || M.phase === 'over') return; const o = M.online; if (!o) M.paused = true; Talk.stop();
  dialog(`<h2>${o ? 'Menu' : 'Time out'}</h2>${voiceBody()}<button id="p-go" class="go">Back to the game</button><button id="p-quit" class="hot">Quit this game</button>${tour && M.final !== undefined ? '<p style="font-size:15px">Your tournament is saved. This game will start over.</p>' : ''}`); bindVoice();
  on('p-go', () => { closeDialog(); if (M) M.paused = false; }); on('p-quit', () => { const t = M.final !== undefined; closeDialog(); t ? standings() : o ? lobby() : goTitle(); });
};

// ---- online. Each page publishes its own state, including its last few moves; the other page reads them in order.
// Nothing here is trusted: names are escaped, ids and numbers are checked.
const Net = {
  room: null, me: null, tried: false, st: 'off', inv: null, foe: null, g: 0, n: 0, log: [], exp: 1, queue: [], lastG: {}, goneAt: 0,
  web: !window.claude?.use, // on a plain website, people meet with a code instead
  async init() { if (!this.web) try { this.attach(await window.claude.use('room')); } catch {} this.tried = true; this.sync(); },
  attach(r) { this.room = r ?? null; this.room?.onPeers(() => this.sync(), () => { this.room = null; this.sync(); }); },
  join(code) { this.drop(); this.me = null; this.attach(webRoom(code)); this.enter(); drawLobby(); },
  drop() { if (this.web && this.room) { this.room.close(); this.room = null; } },
  pub() { this.room?.presence({v: 1, st: this.st, team: {n: team.n, c: team.c, m: team.m}, inv: this.inv, g: this.g, log: this.log, set: {to: S.to, pace: S.pace, venue: this.venue || 'yard'}}).catch(() => {}); },
  enter() { this.st = 'lobby'; this.inv = null; this.foe = null; this.log = []; this.n = 0; this.queue = []; this.venue = pickOf(Object.keys(VENUES)); this.pub(); },
  leave() { if (this.st === 'off') return; this.st = 'off'; this.inv = null; this.foe = null; this.log = []; this.queue = []; this.pub(); this.drop(); },
  pos: null, lastPos: 0,
  sendPos() { const n = Date.now(); if (n - this.lastPos < 130) return; this.lastPos = n; this.room?.presence({p: M.P[0].flatMap(p => [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10])}).catch(() => {}); },
  send(e) { this.n++; this.log = [...this.log, {n: this.n, ...round(e)}].slice(-8); this.pub(); },
  others() { return (this.room?.peers() || []).filter(p => !p.sameTab && p.kind === 'viewer' && p.presence?.v === 1); },
  teamOf(p) { const t = p.presence.team || {}; return {n: String(t.n || 'Mystery Team').slice(0, 24), c: COLOR[t.c] ? t.c : 'pool', m: MASCOT[t.m] ? t.m : 'comets'}; },
  sync() {
    const my = this.room?.peers().find(p => p.sameTab); if (my) this.me = my.peer;
    if (this.st === 'lobby') {
      if (this.inv) { const p = this.others().find(p => p.peer === this.inv); if (!p || p.presence.st === 'off') { this.inv = null; this.pub(); } else if (this.me && p.presence.inv === this.me && (p.presence.st === 'lobby' || (p.presence.st === 'match' && p.presence.g !== this.lastG[p.peer]))) { this.begin(p); return; } }
      if (screen === 'lobby') drawLobby();
    } else if (this.st === 'match') {
      const p = this.others().find(p => p.peer === this.foe);
      if (!p || p.presence.st !== 'match') { if (this.seen) this.goneAt ||= Date.now(); return; } this.goneAt = 0; this.seen = true; this.lastG[p.peer] = p.presence.g;
      const q = p.presence.p; if (Array.isArray(q) && q.length === 4) this.pos = q.map((v, i) => i % 2 ? clamp(-Number(v) || 0, .5, 30) : clamp(-Number(v) || 0, -17, 17));
      const l = Array.isArray(p.presence.log) ? p.presence.log : []; for (const e of l) if (e && e.n === this.exp) { this.exp++; this.queue.push(e); }
    }
  },
  begin(p) {
    this.st = 'match'; this.foe = p.peer; this.g = Math.random() * 1e9 | 0; this.log = []; this.n = 0; this.exp = 1; this.queue = []; this.goneAt = 0; this.seen = false; this.pos = null; this.pub();
    const host = this.me < p.peer, s = (host ? {to: S.to, pace: S.pace, venue: this.venue} : p.presence.set) || {}, them = this.teamOf(p);
    const set = {to: [5, 7, 11].includes(s.to) ? s.to : 7, pace: PACE[s.pace] ? s.pace : 'chill', venue: VENUES[s.venue] ? s.venue : 'yard'};
    if (them.c === team.c && !host) { /* each screen recolors only the rival, so both players keep the color they chose */ }
    if (them.c === team.c) them.c = COLORS.find(c => c.id !== team.c && c.id !== 'licorice').id;
    startDraft('online', {teams: [{...team}, them], order: host ? [0, 1, 1, 0] : [1, 0, 0, 1], host, set}); this.sync();
  },
};
const round = e => JSON.parse(JSON.stringify(e, (k, v) => typeof v === 'number' ? Math.round(v * 1000) / 1000 : v));
function lobby() { show('lobby', `<h2 style="text-align:center">Play a buddy</h2>${plate(team)}<div class="card" id="lb"></div><button id="back">Back</button>`); on('back', goTitle); if (!Net.web || Net.room) Net.enter(); else if (invited) { const c = invited; invited = null; Net.join(c); } drawLobby(); }
let invited = /^#join-([A-Z0-9]{5})$/i.exec(location.hash)?.[1].toUpperCase() || null; // opened from an invite link
function drawLobby() {
  const el = $('lb'); if (!el) return;
  if (Net.web && !Net.room) { // no code yet
    if (el.dataset.h === 'code') return; el.dataset.h = 'code'; el.onclick = null;
    el.innerHTML = '<button id="mk" class="go">Start a game and get a code</button><label class="f" for="cd">Or type your buddy\'s code<input type="text" id="cd" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false"></label><button id="jn">Join</button>';
    on('mk', () => Net.join(newCode())); const go = () => { const c = $('cd').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length === 5) Net.join(c); else $('cd').focus(); }; on('jn', go); $('cd').onkeydown = e => { if (e.key === 'Enter') go(); }; return;
  }
  const off = Net.tried && !Net.room, ps = Net.others().filter(p => p.presence.st !== 'off');
  const html = off ? '<h3>Online play is not available here</h3><p>Open this game at its own link while signed in to Claude, and have your buddy do the same.</p>' : !Net.tried ? '<p>Looking for the neighborhood...</p>' :
    (ps.length ? `<h3>Out on the street</h3>${ps.map(p => { const t = Net.teamOf(p), them = p.presence.inv === Net.me && Net.me, mine = Net.inv === p.peer, busy = p.presence.st === 'match'; return `<div class="row">${emblem(t, 40)}<b class="grow">${esc(t.n)}</b><button data-peer="${esc(p.peer)}" class="${them ? 'hot' : 'go'}" ${busy ? 'disabled' : ''}>${busy ? 'Playing' : them ? 'Accept!' : mine ? 'Waiting...' : 'Challenge'}</button></div>`; }).join('')}` : `<h3>Nobody is out yet</h3><p>${Net.web ? 'Send your buddy the link or the code. They will show up right here.' : 'Your buddy needs to open this same game and tap Play a buddy. They will show up right here.'}</p>`) +
    (Net.web ? `<p>Code: <b style="font-size:30px;letter-spacing:3px;user-select:text;-webkit-user-select:text">${Net.room.code}</b></p>${Net.room.up() ? '' : '<p>Connecting...</p>'}<div class="row"><button id="inv" class="grow">Send invite link</button><button id="uncode">Leave</button></div>` : '<p style="font-size:15px">To invite someone, share this game with them from the Share menu. They need to be signed in to Claude.</p><claude-share></claude-share>');
  if (html === el.dataset.h) return; el.dataset.h = html; el.innerHTML = html;
  on('uncode', () => { Net.leave(); history.replaceState(null, '', location.pathname); drawLobby(); });
  on('inv', async () => { const url = location.href.split('#')[0] + '#join-' + Net.room.code; try { if (navigator.share) { await navigator.share({title: 'Dill Street Pickleball', text: 'Play me in pickleball! Code ' + Net.room.code, url}); return; } } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(url); $('inv').textContent = 'Link copied'; } catch { $('inv').textContent = 'Share the code above'; } });
  el.onclick = e => { const b = e.target.closest('[data-peer]'); if (!b) return; Sfx.wake(); Sfx.tap(); Net.inv = Net.inv === b.dataset.peer ? null : b.dataset.peer; Net.pub(); Net.sync(); };
}
function buddyGone() {
  const playing = !!M; Net.goneAt = 0; Net.seen = false; if (M?.phase === 'over' || M?.over != null) return;
  dialog(`<h2>Your buddy went home</h2><p>Their page closed or lost its connection.</p>${playing ? '<button id="g-ai" class="go">Let the computer take over</button>' : ''}<button id="g-lob">Back to the lobby</button>`);
  on('g-ai', () => { closeDialog(); M.online = false; if (M.turn === 1 && M.ball) chooseReceiver(1); M.diff = 'medium'; M.paused = false; M.aiAt ??= M.t + 1; if (M.phase === 'intro') beginPlay(); }); on('g-lob', () => { closeDialog(); D = null; lobby(); });
}

// ---- the title picture
let homeBg = null, homeKey = '';
function drawHome(t) {
  const cv = $('home'), d = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight, c = cv.getContext('2d'), key = [W, H].join(); if (!W) return;
  if (key !== homeKey) { homeKey = key; cv.width = W * d; cv.height = H * d; homeBg = document.createElement('canvas'); homeBg.width = cv.width; homeBg.height = cv.height; const b = homeBg.getContext('2d'); b.scale(d, d); const cam = makeCam(W, H, 1.02, W > H ? .58 : .5); homeCam = cam; drawScene(b, cam, 'yard'); }
  c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(homeBg, 0, 0); if (screen !== 'title') { c.fillStyle = 'rgba(127,208,245,.55)'; c.fillRect(0, 0, cv.width, cv.height); return; }
  c.setTransform(d, 0, 0, d, 0, 0); drawNet(c, homeCam);
  const ids = W > 760 ? ['hank', 'priya', 'moose', 'tibbs', 'winnie', 'gus', 'clem', 'roz', 'juni'] : ['hank', 'moose', 'winnie', 'gus', 'juni'], n = ids.length, sp = Math.min(W / (n + .1), 120), s = sp / 68, cols = ['#e23b2e', '#1f8fe0', '#f2b90c', '#8447c4', '#4c9a2a'];
  const y = H * (W > H ? .72 : .6); ids.forEach((id, i) => { const x = W / 2 + (i - (n - 1) / 2) * sp; c.fillStyle = 'rgba(30,20,40,.22)'; c.beginPath(); c.ellipse(x, y, 26 * s, 7 * s, 0, 0, 7); c.fill(); drawKid(c, KID[id], {x, y: y - Math.max(0, Math.sin(t * 2 + i * 1.3) - .86) * 90, s, color: cols[i % 5], t: t + i, mood: i % 2 ? 'happy' : ''}); });
}
let homeCam = null, prev = 0;
function frame(ms) {
  const t = ms / 1000, dt = Math.min(.05, t - prev || 0); prev = t;
  try {
    if (M) { update(dt); if (M) { render(dt); booth(t); } } else drawHome(t);
    if (D) draftTick(dt);
    for (const l of live) { const cv = $(l.id); if (cv) portrait(cv, l.k, l.c, {...l.o, t}); }
    if (Net.goneAt && Date.now() - Net.goneAt > 8000 && Net.st === 'match') buddyGone();
  } catch (e) { console.error(e); }
  requestAnimationFrame(frame);
}
show('title'); requestAnimationFrame(frame); Net.init(); if (invited && Net.web) teamScreen('online');
Talk.init();
document.fonts?.ready.then(() => { homeKey = ''; lastVenue = ''; });
