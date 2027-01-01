// The Dill Street kids: stats, quirks and how each one is drawn.
// Stats run 1-10. q is the quirk id the match engine looks for.
const KIDS = [
  {id:'gus',name:'Gus Tuttle',nick:'The Sandwich',pow:9,tou:4,fee:3,ner:6,h:1.05,w:1.3,skin:'#f6c9a0',hair:'#a8562a',hs:'bowl',shorts:'#6b4a2f',ex:'sandwich',q:'kitchen',
   quirk:'Kitchen pass',qd:'May smash from the kitchen. His mom owns it.',bio:'Has never been seen without a sandwich. Has never been seen with the same sandwich twice.'},
  {id:'winnie',name:'Winnie Oduya',nick:'Zoom',pow:2,tou:5,fee:10,ner:6,h:.76,w:.9,skin:'#7a4a2c',hair:'#1f1512',hs:'puffs',shorts:'#ff7bb0',ex:'bow',q:'zoom',
   quirk:'Zoomies',qd:'Gets even faster after the fourth hit of a rally.',bio:'Five and three quarters. Ran here. Ran home for a snack. Ran back.'},
  {id:'des',name:'Desmond Abara',nick:'The Professor',pow:4,tou:9,fee:4,ner:6,h:1,w:.9,skin:'#5d3a24',hair:'#17110f',hs:'flat',shorts:'#3c5a8c',ex:'glasses',q:'calc',
   quirk:'Calculated',qd:'His shots land much closer to where you aim.',bio:'Did the math on this court. The court is wrong by two inches. He wrote it a letter.'},
  {id:'mabel',name:'Mabel Kowalczyk',nick:'Grandma',pow:2,tou:10,fee:2,ner:9,h:.92,w:1,skin:'#fbd7bd',hair:'#d9d4e2',hs:'bun',shorts:'#8a6fb0',ex:'bigglasses',q:'soft',
   quirk:'Back in my day',qd:'Her dinks never pop up.',bio:'Nine years old. Owns four cardigans and a strong opinion about soup.'},
  {id:'theo',name:'Theo Bright',nick:'Five More Minutes',pow:4,tou:4,fee:3,ner:3,h:.98,w:1,skin:'#f0b98c',hair:'#5a3a22',hs:'messy',shorts:'#7fb2e5',ex:'sleepmask',q:'wake',
   quirk:'Wide awake',qd:'At game point, every stat becomes a 10.',bio:'Plays most matches asleep. Nobody wants to be there when he wakes up.'},
  {id:'roz',name:'Roz Vega',nick:'Stitches',pow:7,tou:3,fee:7,ner:8,h:1,w:1,skin:'#d99a6c',hair:'#2b1b14',hs:'pony',shorts:'#2b2b38',ex:'bandage',q:'dive',
   quirk:'Diver',qd:'Once a rally, she can dive for a ball nobody should reach.',bio:'Has a cast, and a plan to get a matching one.'},
  {id:'tibbs',name:'Tiberius Finch',nick:'Captain Amazing',pow:8,tou:4,fee:6,ner:5,h:.9,w:.95,skin:'#ffdcc4',hair:'#e0a526',hs:'swoop',shorts:'#d8342f',ex:'cape',q:'super',
   quirk:'Super smash',qd:'His smashes come down a third faster.',bio:'Secretly a superhero. Tells everybody within ten minutes of meeting them.'},
  {id:'priya',name:'Priya Raman',nick:'Backbeat',pow:5,tou:7,fee:6,ner:6,h:1.02,w:.9,skin:'#a9693f',hair:'#1a1216',hs:'long',shorts:'#222a5c',ex:'phones',q:'beat',
   quirk:'On the beat',qd:'Her timing gets easier the longer a rally lasts.',bio:'Hears a drum solo in everything. The dishwasher is her favorite album.'},
  {id:'wes',name:'Wes Birdsong',nick:'Who?',pow:5,tou:6,fee:7,ner:4,h:.95,w:.85,skin:'#c98d62',hair:'#241a17',hs:'fringe',shorts:'#59665a',ex:'hood',q:'sneak',
   quirk:'Sneaky',qd:'Nobody notices him hit it, so rivals get a smaller timing window.',bio:'Has been on the team since spring. The team found out in August.'},
  {id:'clem',name:'Clementine Fox',nick:'Coach',pow:4,tou:6,fee:5,ner:8,h:.9,w:.95,skin:'#fcd3b6',hair:'#d9541e',hs:'pigtails',shorts:'#27573c',ex:'whistle',q:'coach',
   quirk:'Listen up!',qd:'Her partner gets +2 to every stat.',bio:'Has a clipboard. Has a whistle. Has notes on how you are reading this.'},
  {id:'hank',name:'Hank Dubois',nick:'Sheriff',pow:6,tou:5,fee:4,ner:7,h:1.06,w:1,skin:'#e9b184',hair:'#8a5a2b',hs:'short',shorts:'#3f5f93',ex:'cowboy',q:'lasso',
   quirk:'Lasso lob',qd:'His lobs land deep, every time.',bio:'Moved here from another street. Calls it "out west."'},
  {id:'juni',name:'Juniper Sato',nick:'Puddles',pow:3,tou:8,fee:6,ner:6,h:.86,w:.95,skin:'#f5cfa6',hair:'#231a1e',hs:'bob',shorts:'#f2b71c',ex:'rainhat',q:'puddle',
   quirk:'Splash down',qd:'Her dinks barely bounce, so they are harder to reach.',bio:'Wears rain boots every day. It is going to rain one of these days.'},
  {id:'moose',name:'Marcus Bell',nick:'Moose',pow:8,tou:3,fee:4,ner:5,h:1.3,w:1.05,skin:'#6d442b',hair:'#1b1310',hs:'buzz',shorts:'#a3312d',ex:'',q:'reach',
   quirk:'Long arms',qd:'Reaches balls a good two steps farther away.',bio:'Ten years old. Gets asked to buy lottery tickets for people.'},
  {id:'pip',name:'Pip Lindqvist',nick:'Blah Blah',pow:5,tou:5,fee:7,ner:7,h:.84,w:.9,skin:'#ffe0cb',hair:'#f0d26a',hs:'spiky',shorts:'#2f8f9d',ex:'freckles',q:'chatter',
   quirk:'Chatterbox',qd:'Talks the whole point. The rival timing ring shakes.',bio:'Is currently talking. Will be talking when you come back.'},
  {id:'iggy',name:'Iggy Romano',nick:'Goop',pow:6,tou:5,fee:5,ner:4,h:.96,w:1.05,skin:'#edbd92',hair:'#3a2618',hs:'mohawk',shorts:'#4b4b57',ex:'goggles',q:'slime',
   quirk:'Slime ball',qd:'Rivals have worse aim on the shot after his.',bio:'It is not clear what is on the ball. He will not say. He is smiling.'},
  {id:'bea',name:'Bea Plunkett',nick:'Honey',pow:5,tou:7,fee:6,ner:7,h:.94,w:1,skin:'#8d5a38',hair:'#2a1a13',hs:'curly',shorts:'#e29a16',ex:'beehat',q:'buzz',
   quirk:'Buzz off',qd:'Her shots wobble in the air like a bee.',bio:'Keeps forty thousand bees and knows most of them by name.'},
];
const KID = Object.fromEntries(KIDS.map(k => [k.id, k]));
const first = k => k.name.split(' ')[0];

const MARLO = {id:'marlo',name:'Marlo',h:1,w:1,skin:'#b9774a',hair:'#20140f',hs:'afro',shorts:'#333',ex:'headset'};
const EDIE = {id:'edie',name:'Edie',h:1,w:1,skin:'#fcd9c2',hair:'#7b3b1d',hs:'bob',shorts:'#333',ex:'headset2'};

const COLORS = [
  {id:'tomato',name:'tomato red',hex:'#e23b2e'},{id:'tang',name:'tangerine orange',hex:'#f5821f'},
  {id:'mustard',name:'mustard yellow',hex:'#f2b90c'},{id:'pickle',name:'pickle green',hex:'#4c9a2a'},
  {id:'pool',name:'swimming pool blue',hex:'#1f8fe0'},{id:'grape',name:'grape soda purple',hex:'#8447c4'},
  {id:'gum',name:'bubblegum pink',hex:'#ef5da0'},{id:'licorice',name:'licorice black',hex:'#3a3544'},
];
const COLOR = Object.fromEntries(COLORS.map(c => [c.id, c]));

// Mascot emblems, drawn in a 40 x 40 box.
const MASCOTS = [
  {id:'pickles',name:'Pickles',svg:'<rect x="13" y="4" width="14" height="32" rx="7" fill="#5fae35" transform="rotate(18 20 20)"/><g fill="#3c7a1e"><circle cx="17" cy="13" r="1.5"/><circle cx="24" cy="26" r="1.5"/><circle cx="16" cy="28" r="1.5"/></g><circle cx="19" cy="18" r="1.8" fill="#221"/><circle cx="25" cy="19" r="1.8" fill="#221"/><path d="M18 23q3 3 6 .5" fill="none" stroke="#221" stroke-width="1.6"/>'},
  {id:'possums',name:'Possums',svg:'<circle cx="10" cy="12" r="5" fill="#555"/><circle cx="30" cy="12" r="5" fill="#555"/><path d="M6 17Q20 2 34 17Q31 30 20 37Q9 30 6 17Z" fill="#dcd8d2"/><circle cx="14.500" cy="19" r="2.600" fill="#221"/><circle cx="25.500" cy="19" r="2.600" fill="#221"/><circle cx="20" cy="34" r="3" fill="#f08ca0"/>'},
  {id:'comets',name:'Comets',svg:'<path d="M2 34Q14 12 30 8L33 16Q18 20 2 34Z" fill="#ffb02e"/><circle cx="28" cy="13" r="9" fill="#ff6a3d"/><circle cx="25" cy="12" r="1.700" fill="#221"/><circle cx="31" cy="12" r="1.700" fill="#221"/><path d="M25 16q3 3 6 0" fill="none" stroke="#221" stroke-width="1.600"/>'},
  {id:'meatballs',name:'Meatballs',svg:'<ellipse cx="20" cy="33" rx="16" ry="5" fill="#f3d27a"/><circle cx="20" cy="20" r="13" fill="#8a4a28"/><path d="M8 15Q12 5 21 7Q31 7 32 16Q28 21 25 16Q21 22 18 15Q13 21 8 15Z" fill="#dd3a26"/><circle cx="15" cy="23" r="2" fill="#fff"/><circle cx="25" cy="23" r="2" fill="#fff"/><path d="M15 28h10" stroke="#3a1a0c" stroke-width="1.800"/>'},
  {id:'geese',name:'Geese',svg:'<path d="M15 38Q13 24 16 14Q18 4 26 6Q31 8 30 14Q24 20 26 38Z" fill="#fff"/><path d="M29 9L39 13L29 15Z" fill="#f5821f"/><circle cx="25" cy="10.500" r="1.900" fill="#221"/><path d="M21 7l6 1.500" stroke="#221" stroke-width="1.800"/>'},
  {id:'socks',name:'Socks',svg:'<path d="M13 3H27V21L35 28Q37 36 28 36H22Q13 34 13 25Z" fill="#fff"/><path d="M13 7H27M13 12H27" stroke="#e23b2e" stroke-width="3"/><path d="M28 36Q37 36 35 28L31 25Q27 29 28 36Z" fill="#1f8fe0"/>'},
  {id:'lizards',name:'Lawn Lizards',svg:'<path d="M5 30Q5 14 20 12Q36 12 36 22Q36 30 22 29Q14 29 12 36Z" fill="#7cc23c"/><path d="M12 15l3-5 3 4 3-5 3 4 3-4 2 5" fill="#f2b90c"/><circle cx="28" cy="19" r="3.200" fill="#fff"/><circle cx="29" cy="19" r="1.500" fill="#221"/><path d="M24 26q6 1 10-2" fill="none" stroke="#2f5d10" stroke-width="1.600"/>'},
  {id:'thunder',name:'Thunder Muffins',svg:'<path d="M10 22H30L27 37H13Z" fill="#c98a4b"/><path d="M6 22Q4 12 13 12Q16 4 24 8Q34 8 34 18Q36 22 32 23H8Z" fill="#8a5a2b"/><path d="M22 2L14 17H20L17 28L28 13H21Z" fill="#ffd93b" stroke="#221" stroke-width="1"/>'},
];
const MASCOT = Object.fromEntries(MASCOTS.map(m => [m.id, m]));
const emblem = (t, size) => `<svg viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="${COLOR[t.c].hex}"/><g transform="translate(4 4) scale(.8)">${MASCOT[t.m].svg}</g></svg>`;

const INK = '#2b1d33';
const shade = (hex, f) => { // f<0 darker, f>0 lighter
  const n = parseInt(hex.slice(1), 16), m = f < 0 ? 0 : 255, a = Math.abs(f);
  return '#' + [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(v + (m - v) * a).toString(16).padStart(2, '0')).join('');
};

// Draws a kid with feet at (x, y). About 118 units tall at scale 1.
// o: {x,y,s,color,back,run,t,swing(0-1),mood,talk,bust,noPaddle}
function drawKid(c, k, o) {
  const t = o.t || 0, run = o.run || 0, col = o.color || '#1f8fe0', back = !!o.back;
  const ell = (x, y, rx, ry, f, st = 1, r = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, r, 0, 7); c.fillStyle = f; c.fill(); if (st) c.stroke(); };
  const line = (w, s, ...p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.lineWidth = w; c.strokeStyle = s; c.stroke(); };
  const limb = (w, s, ...p) => { line(w + 5, INK, ...p); line(w, s, ...p); c.lineWidth = 3; c.strokeStyle = INK; };
  const path = (f, d, st = 1) => { const p = new Path2D(d); c.fillStyle = f; c.fill(p); if (st) c.stroke(p); };
  c.save(); c.translate(o.x, o.y); c.scale(o.s, o.s);
  c.lineJoin = c.lineCap = 'round';
  if (o.dive) { c.translate(0, -12); c.rotate(o.dive * 1.15); }
  const H = k.h, W = k.w, legL = 24 * H, torL = 32 * (.6 + H * .4);
  const bob = run ? Math.abs(Math.sin(t * 11)) * 4 : Math.sin(t * 2.4 + H * 9) * 1.2;
  const hip = -legL - bob, sh = hip - torL, hy = sh - 25;
  c.lineWidth = 3; c.strokeStyle = INK;
  if (k.ex === 'cape' && !back) path('#d8342f', `M${-15 * W} ${sh + 4}Q${-34 * W - run * 12} ${hip - 6} ${-27 * W - run * 16} ${hip + 16}L${27 * W} ${hip + 16}Q${34 * W} ${hip - 6} ${15 * W} ${sh + 4}Z`);
  if (!o.bust) {
    const sw = run ? Math.sin(t * 11) * 9 : 0;
    for (const s of [-1, 1]) {
      const fx = s * 9 * W + sw * s * .5, fy = run ? -Math.max(0, Math.sin(t * 11 * 1 + (s > 0 ? 3.14 : 0))) * 9 : 0;
      limb(8, k.skin, s * 8 * W, hip, fx, fy - 5);
      const boot = k.id === 'juni';
      if (boot) limb(11, '#e8433a', fx, fy - 12, fx, fy - 4);
      ell(fx + (back ? 0 : s * 2), fy - 2, 8.5, 5.5, boot ? '#e8433a' : '#fff');
    }
  }
  // shorts, shirt
  path(k.shorts, `M${-15 * W} ${hip - 8}H${15 * W}L${18 * W} ${hip + 9}H${2}L0 ${hip + 3}L-2 ${hip + 9}H${-18 * W}Z`);
  const handL = [-24 * W, hip - 4 + (run ? Math.sin(t * 11) * 8 : 0)];
  limb(8, k.skin, -15 * W, sh + 9, handL[0], handL[1]);
  if (k.id === 'roz') limb(11, '#fbfbf5', -19 * W, sh + 18, handL[0], handL[1]);
  path(col, `M${-16 * W} ${sh + 3}Q0 ${sh - 5} ${16 * W} ${sh + 3}L${18 * W} ${hip - 2}Q0 ${hip + 4} ${-18 * W} ${hip - 2}Z`);
  c.save(); c.globalAlpha = .18; c.fillStyle = '#000'; c.fill(new Path2D(`M${6 * W} ${sh}L${16 * W} ${sh + 3}L${18 * W} ${hip - 2}L${7 * W} ${hip + 1}Z`)); c.restore();
  if (back) { c.fillStyle = '#fff'; c.font = '900 17px Grandstander,sans-serif'; c.textAlign = 'center'; c.fillText(KIDS.indexOf(KID[k.id]) + 1 || '', 0, sh + 23); }
  else if (!o.bust || k.ex.startsWith('head')) { c.fillStyle = '#fff'; c.fillRect(-16 * W, sh + 15, 32.5 * W, 4); }
  if (k.ex === 'cape' && back) path('#d8342f', `M${-15 * W} ${sh + 2}H${15 * W}L${25 * W + run * 8} ${hip + 18 + run * 4}Q0 ${hip + 9} ${-25 * W - run * 8} ${hip + 18}Z`);
  if (k.ex === 'whistle' && !back) { line(2, '#fff', -8, sh, 0, sh + 16, 8, sh); c.strokeStyle = INK; c.lineWidth = 2; ell(0, sh + 18, 4, 3.4, '#f2b90c'); c.lineWidth = 3; }
  // paddle arm
  if (!o.noPaddle) {
    const u = o.swing || 0, sgn = back ? 1 : -1, e = u ? Math.sin(u * Math.PI) : 0;
    const a = u ? 1.1 - u * 2.9 : .55 + Math.sin(t * 2.4) * .05;
    const ax = 15 * W, ay = sh + 9, hx = ax + Math.cos(a) * 20, hyy = ay + Math.sin(a) * 20 - e * 8;
    c.save(); if (sgn < 0) c.scale(1, 1);
    limb(8, k.skin, ax, ay, hx, hyy);
    c.translate(hx, hyy); c.rotate(a + .25 + (u ? 0 : -.9));
    line(8, INK, 0, 0, 12, 0); line(4, '#f6e6c8', 0, 0, 12, 0);
    c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.roundRect(10, -11, 27, 22, 8); c.fillStyle = shade(col, .45); c.fill(); c.stroke();
    c.beginPath(); c.roundRect(14, -7.5, 19, 15, 5); c.fillStyle = shade(col, -.1); c.fill();
    c.restore(); c.lineWidth = 3; c.strokeStyle = INK;
  }
  if (k.ex === 'sandwich' && !back) { const [x, y] = handL; path('#f0cf92', `M${x - 9} ${y - 2}L${x + 7} ${y - 9}L${x + 7} ${y + 5}Z`); line(2.5, '#5fae35', x - 6, y - 1, x + 6, y - 2); c.strokeStyle = INK; c.lineWidth = 3; }
  // head
  c.translate(0, hy); if (!run) c.rotate(Math.sin(t * 1.6 + H * 5) * .035);
  const hc = k.hair, R = 27;
  const blob = (f, pts, r) => { c.fillStyle = f; c.beginPath(); pts.forEach(([x, y]) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); }); c.stroke(); c.fill(); };
  // hair behind
  const B = {
    afro: () => blob(hc, [[-20, -14], [0, -24], [20, -14], [-25, 2], [25, 2], [-10, -22], [10, -22]], 17),
    curly: () => blob(hc, [[-22, -12], [-26, 4], [-22, 18], [22, -12], [26, 4], [22, 18], [0, -22], [-12, -20], [12, -20]], 12),
    long: () => path(hc, 'M-29 -4Q-32 -32 0 -32Q32 -32 29 -4L32 38Q0 46 -32 38Z'),
    bob: () => path(hc, 'M-31 2Q-32 -32 0 -32Q32 -32 31 2L31 18Q24 26 0 24Q-24 26 -31 18Z'),
    pigtails: () => { ell(-35, 8, 10, 17, hc, 1, .35); ell(35, 8, 10, 17, hc, 1, -.35); },
    puffs: () => { ell(-24, -22, 14, 14, hc); ell(24, -22, 14, 14, hc); },
    bun: () => ell(0, -34, 13, 11, hc),
    pony: () => path(hc, 'M14 -24Q46 -30 40 14Q36 24 30 14Q34 -8 14 -10Z'),
    messy: () => blob(hc, [[-20, -14], [-8, -24], [8, -23], [21, -13], [-26, 0], [26, 0]], 9),
  };
  c.lineWidth = 6; if (!back || ['afro', 'curly', 'pigtails', 'puffs', 'bun', 'pony', 'messy'].includes(k.hs)) { if (['long', 'bob', 'pony', 'pigtails', 'puffs', 'bun'].includes(k.hs)) c.lineWidth = 3; B[k.hs]?.(); }
  c.lineWidth = 3;
  ell(-R + 1, 3, 5, 6, k.skin); ell(R - 1, 3, 5, 6, k.skin);
  ell(0, 0, R, 25, k.skin);
  if (back) {
    if (k.hs === 'buzz' || k.hs === 'short' || k.hs === 'flat') path(hc, 'M-27 2Q-28 -27 0 -27Q28 -27 27 2Q20 14 0 13Q-20 14 -27 2Z');
    else if (k.hs === 'long') path(hc, 'M-29 -4Q-32 -32 0 -32Q32 -32 29 -4L30 34Q0 42 -30 34Z');
    else if (k.hs === 'bob' || k.hs === 'bowl') path(hc, 'M-31 2Q-32 -32 0 -32Q32 -32 31 2L30 16Q0 26 -30 16Z');
    else if (k.hs === 'mohawk') { path(shade(k.skin, -.15), 'M-26 0Q-26 -25 0 -25Q26 -25 26 0Q14 12 0 12Q-14 12 -26 0Z', 0); path('#6fd03c', 'M-7 14L-9 -28L0 -42L9 -28L7 14Z'); }
    else path(hc, 'M-27 4Q-29 -28 0 -28Q29 -28 27 4Q18 21 0 19Q-18 21 -27 4Z');
  } else {
    // face
    const blink = ((t + H * 7) % 3.7) < .12, sleepy = k.id === 'theo' && o.mood !== 'happy';
    c.fillStyle = shade(k.skin, -.12); c.globalAlpha = .7; c.beginPath(); c.arc(-15, 9, 4.5, 0, 7); c.arc(15, 9, 4.5, 0, 7); c.fill(); c.globalAlpha = 1;
    for (const s of [-1, 1]) {
      if (blink || sleepy) { c.beginPath(); c.arc(s * 9.5, 0, 5, .2, 2.94); c.lineWidth = 2.6; c.stroke(); continue; }
      c.lineWidth = 2; ell(s * 9.5, -1, 6.4, 8, '#fff'); c.fillStyle = INK; c.beginPath(); c.arc(s * 9.5 + (o.look || 0) * 2.5 - s, .5, 3.1, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(s * 9.5 - s + 1.2, -.8, 1.1, 0, 7); c.fill();
    }
    c.lineWidth = 2.8; const bw = o.mood === 'sad' ? 3 : o.mood === 'happy' ? -1 : ({clem: -4, roz: -4, moose: -2}[k.id] || 0);
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 15, -12 + bw); c.lineTo(s * 5, -12 - bw * .7); c.stroke(); }
    c.beginPath(); c.arc(0, 6, 2.6, .3, 2.84); c.lineWidth = 2.2; c.stroke();
    if (o.talk) { const m = 2 + Math.abs(Math.sin(t * 13)) * 5; c.lineWidth = 2.2; ell(0, 14.500, 6.5, m, '#8c2338'); }
    else if (o.mood === 'happy') { path('#8c2338', 'M-9 11H9Q8 21 0 21Q-8 21 -9 11Z'); c.fillStyle = '#fff'; c.fillRect(-6.5, 11.5, 13, 3); }
    else if (o.mood === 'sad') { c.beginPath(); c.arc(0, 19, 6, 3.5, 5.9); c.stroke(); }
    else { c.beginPath(); c.arc(0, 9, 7.5, .35, 2.8); c.stroke(); if (k.id === 'winnie' || k.id === 'pip') { c.fillStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.rect(-2.5, 15.5, 5, 4.5); c.fill(); c.stroke(); } }
    c.lineWidth = 3;
    // hair in front
    const F = {
      afro: () => path(hc, 'M-26 -4Q-22 -18 0 -17Q22 -18 26 -4Q28 -29 0 -30Q-28 -29 -26 -4Z', 0),
      curly: () => blobF([[-17, -16], [-6, -20], [6, -20], [17, -16]], 8),
      long: () => path(hc, 'M-27 2Q-28 -28 0 -28Q28 -28 27 2Q24 -12 3 -19Q-20 -14 -27 2Z'),
      bob: () => path(hc, 'M-27 -2Q-27 -28 0 -28Q27 -28 27 -2Q24 -13 14 -14H-14Q-24 -13 -27 -2Z'),
      pigtails: () => path(hc, 'M-27 -1Q-27 -28 0 -28Q27 -28 27 -1Q20 -15 0 -20Q-20 -15 -27 -1Z'),
      puffs: () => path(hc, 'M-27 -3Q-26 -27 0 -27Q26 -27 27 -3Q18 -18 0 -19Q-18 -18 -27 -3Z'),
      bun: () => path(hc, 'M-27 -1Q-28 -28 0 -28Q28 -28 27 -1Q18 -19 0 -15Q-18 -19 -27 -1Z'),
      pony: () => path(hc, 'M-27 -2Q-27 -28 0 -28Q27 -28 27 -2Q14 -20 -6 -17Q-20 -14 -27 -2Z'),
      messy: () => path(hc, 'M-28 0L-25 -20L-30 -24L-15 -27L-12 -36L-1 -28L10 -37L13 -27L29 -26L25 -16L28 0Q20 -13 11 -12L6 -17L-1 -10L-8 -17L-14 -11Q-24 -10 -28 0Z'),
      bowl: () => path(hc, 'M-29 2Q-32 -31 0 -31Q32 -31 29 2L24 -9Q0 -14 -24 -9Z'),
      flat: () => path(hc, 'M-26 -4L-27 -31Q0 -39 27 -31L26 -4Q20 -16 0 -17Q-20 -16 -26 -4Z'),
      swoop: () => path(hc, 'M-27 -1Q-31 -28 -4 -30Q12 -44 31 -29Q24 -28 27 -2Q20 -14 6 -16Q-18 -18 -27 -1Z'),
      fringe: () => path(hc, 'M-28 4Q-30 -30 0 -30Q30 -30 28 4Q24 -6 18 -7Q8 -4 -2 -3Q-16 -2 -28 4Z'),
      short: () => path(hc, 'M-27 -1Q-28 -28 0 -28Q28 -28 27 -1L22 -13H-22Z'),
      buzz: () => path(hc, 'M-26 -6Q-24 -26 0 -26Q24 -26 26 -6Q16 -19 0 -19Q-16 -19 -26 -6Z'),
      spiky: () => path(hc, 'M-27 -2L-31 -20L-20 -20L-21 -36L-8 -27L0 -42L8 -27L21 -36L20 -20L31 -20L27 -2Q18 -16 0 -16Q-18 -16 -27 -2Z'),
      mohawk: () => path('#6fd03c', 'M-8 -17L-14 -36L-5 -33L0 -47L5 -33L14 -36L8 -17Z'),
    };
    const blobF = (p, r) => { blob(hc, p, r); };
    F[k.hs]?.(); c.lineWidth = 3;
  }
  // things kids wear
  const X = {
    glasses: () => { if (back) return; c.lineWidth = 3; for (const s of [-1, 1]) { c.beginPath(); c.roundRect(s * 10 - 9, -9, 18, 16, 4); c.stroke(); } line(3, INK, -1, -2, 1, -2); },
    bigglasses: () => { if (back) return; c.lineWidth = 3; c.strokeStyle = '#b0338a'; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 11, -1, 11, 0, 7); c.stroke(); } },
    sleepmask: () => path('#5b4bb5', 'M-27 -12Q0 -20 27 -12L26 -21Q0 -31 -26 -21Z'),
    bow: () => path('#ffd23f', 'M0 -26L-13 -34V-18ZM0 -26L13 -34V-18Z'),
    bandage: () => { if (back) return; c.save(); c.translate(13, 8); c.rotate(-.5); c.lineWidth = 1.5; c.fillStyle = '#f7e0c0'; c.beginPath(); c.roundRect(-7, -3, 14, 6, 3); c.fill(); c.stroke(); c.restore(); path('#d8342f', 'M-28 -11Q0 -24 28 -11L27 -18Q0 -32 -27 -18Z'); },
    phones: () => { c.lineWidth = 9; c.beginPath(); c.arc(0, -2, 29, 3.3, 6.12); c.stroke(); c.lineWidth = 4; c.strokeStyle = '#ff6a3d'; c.stroke(); c.strokeStyle = INK; c.lineWidth = 3; for (const s of [-1, 1]) { c.beginPath(); c.roundRect(s * 29 - 6, -6, 12, 20, 5); c.fillStyle = '#ff6a3d'; c.fill(); c.stroke(); } },
    hood: () => back ? path('#7c8f7d', 'M-32 12Q-35 -36 0 -36Q35 -36 32 12Q24 28 0 27Q-24 28 -32 12Z') : (c.fillStyle = '#7c8f7d', c.beginPath(), c.ellipse(0, -3, 35, 34, 0, 0, 7), c.ellipse(0, 1, 25, 23, 0, 0, 7), c.fill('evenodd'), c.stroke()),
    cowboy: () => { path('#a66a34', 'M-17 -20L-13 -42Q-5 -47 0 -41Q5 -47 13 -42L17 -20Z'); path('#a66a34', 'M-42 -25Q-24 -14 0 -14Q24 -14 42 -25Q34 -10 0 -9Q-34 -10 -42 -25Z'); line(4, '#e8433a', -16, -21, 16, -21); },
    rainhat: () => { path('#ffd23f', 'M-25 -13Q-25 -39 0 -39Q25 -39 25 -13Z'); path('#ffd23f', 'M-38 -8Q-26 -18 0 -18Q26 -18 38 -8Q20 -9 0 -9Q-20 -9 -38 -8Z'); },
    goggles: () => { line(8, INK, -27, -13, 27, -13); line(4, '#6fd03c', -27, -13, 27, -13); c.strokeStyle = INK; c.lineWidth = 3; if (!back) { ell(-10, -14, 9, 8, '#bff0ff'); ell(10, -14, 9, 8, '#bff0ff'); } },
    beehat: () => { path('#fff6dc', 'M-20 -18Q-19 -42 0 -42Q19 -42 20 -18Z'); path('#fff6dc', 'M-40 -14Q-20 -24 0 -24Q20 -24 40 -14Q20 -8 0 -8Q-20 -8 -40 -14Z'); line(4, '#e29a16', -19, -24, 19, -24); const a = t * 3, x = Math.cos(a) * 36, y = -28 + Math.sin(a * 1.7) * 9; c.lineWidth = 1.5; c.strokeStyle = INK; ell(x - 1, y - 4, 3, 4, '#fff'); ell(x, y, 5, 3.5, '#ffd23f'); line(1.8, INK, x, y - 3, x, y + 3); },
    headset: () => { c.lineWidth = 5; c.strokeStyle = '#ffd23f'; c.beginPath(); c.arc(0, -4, 34, 3.5, 5.9); c.stroke(); c.strokeStyle = INK; c.lineWidth = 3; ell(-29, 3, 7, 10, '#ffd23f'); ell(29, 3, 7, 10, '#ffd23f'); line(3, INK, -28, 12, -14, 21); ell(-12, 21, 4, 3, INK); },
    headset2: () => { c.lineWidth = 5; c.strokeStyle = '#1f8fe0'; c.beginPath(); c.arc(0, -4, 31, 3.5, 5.9); c.stroke(); c.strokeStyle = INK; c.lineWidth = 3; ell(-29, 3, 7, 10, '#1f8fe0'); ell(29, 3, 7, 10, '#1f8fe0'); line(3, INK, 28, 12, 14, 21); ell(12, 21, 4, 3, INK); },
    freckles: () => { if (back) return; c.fillStyle = '#d98a5c'; for (const s of [-1, 1]) for (const [x, y] of [[13, 7], [17, 9], [14, 11]]) { c.beginPath(); c.arc(s * x, y, 1.2, 0, 7); c.fill(); } },
  };
  X[k.ex]?.();
  c.restore();
}

// Portrait into a <canvas>. bust crops to head and shoulders.
function portrait(cv, k, color, opt = {}) {
  const d = Math.min(2.5, devicePixelRatio || 1), w = cv.clientWidth || 80, h = cv.clientHeight || 80;
  if (cv.width !== Math.round(w * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
  const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h);
  if (opt.bust) { const s = h / 84; drawKid(c, k, {x: w / 2, y: h + (24 * k.h + 32 * (.6 + k.h * .4) + 25 - 46) * s, s, color, bust: 1, noPaddle: 1, ...opt}); }
  else { const s = Math.min(h / 156, w / 106); drawKid(c, k, {x: w / 2 - 17 * s, y: h - 7 * s, s, color, ...opt}); }
}
