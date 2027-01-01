// The announcers' booth: picks lines from lines.js and plays the recorded clips.
// Recordings sit in voice/*.mp3, many clips per file; voice/index.json says where each one starts.
const Talk = {
  voice: true, q: [], cur: null, bag: {}, sfx: true, onLine: () => {}, idx: null, banks: {}, src: [],
  async init() { try { this.idx = await (await fetch('voice/index.json')).json(); this.load(['common']); } catch { this.idx = null; } },
  load(names) { if (!this.idx || !this.voice) return; for (const n of names) this.banks[n] ??= fetch(`voice/${n}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => this.banks[n] = b).catch(() => { delete this.banks[n]; }); },
  // pick without repeats until the bag is empty
  pick(ev) { const all = LINES[ev]; let b = this.bag[ev]; if (!b?.length) b = this.bag[ev] = all.map((_, i) => i).sort(() => Math.random() - .5); return all[b.pop()]; },
  // prio 0: only if quiet. 1: queue. 2: cut in.
  say(ev, v = {}, prio = 1) {
    if (prio === 0 && this.busy()) return; if (prio === 2) this.stop();
    for (const s of Array.isArray(ev) ? ev : this.pick(ev)) { const tpl = s.slice(2); this.q.push({who: s[0], text: tpl.replace(/\{(\w)\}/g, (m, k) => v[k] ?? ''), clips: pieces(tpl, v)}); }
    if (!this.cur) this.next();
  },
  busy() { return !!this.cur || this.q.length > 0; },
  stop() { this.q = []; this.token = {}; this.cur = null; clearTimeout(this.tm); for (const s of this.src) try { s.stop(); } catch {} this.src = []; },
  async buffers(l) {
    const c = Sfx.ctx; if (!this.voice || !this.idx || !c || c.state !== 'running') return null;
    const out = []; for (const t of l.clips) { const e = this.idx[clipId(l.who, t)], b = e && this.banks[e[0]]; if (!(b instanceof ArrayBuffer)) return null; out.push(await c.decodeAudioData(b.slice(e[1], e[1] + e[2]))); } return out;
  },
  async next() {
    const l = this.cur = this.q.shift() || null; clearTimeout(this.tm); this.onLine(l); if (!l) return;
    const tk = this.token = {}, done = () => { if (this.token === tk) this.next(); };
    let bufs = null; try { bufs = await this.buffers(l); } catch {} if (this.token !== tk) return;
    if (!bufs) { this.tm = setTimeout(done, 900 + l.text.length * 48); return; }
    const c = Sfx.ctx; let t = c.currentTime + .02; this.src = [];
    for (const b of bufs) { const s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(t); this.src.push(s); t += b.duration - .05; }
    this.tm = setTimeout(done, (t - c.currentTime) * 1000 + 140);
  },
};

// Little synthesized sounds
const Sfx = {
  ctx: null,
  wake() { try { this.ctx ??= new (window.AudioContext || webkitAudioContext)(); if (this.ctx.state === 'suspended') this.ctx.resume(); } catch {} },
  tone(f, f2, d, type = 'sine', g = .2, at = 0) { if (!this.ctx || !Talk.sfx) return; const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + d); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(a).connect(c.destination); o.start(t); o.stop(t + d); },
  noise(d, f, g, at = 0) { if (!this.ctx || !Talk.sfx) return; const c = this.ctx, n = c.sampleRate * d, b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n); const s = c.createBufferSource(), fl = c.createBiquadFilter(), a = c.createGain(); s.buffer = b; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = .7; a.gain.value = g; s.connect(fl).connect(a).connect(c.destination); s.start(c.currentTime + at); },
  hit(p = .5) { this.tone(820 + p * 300, 360, .09, 'triangle', .35); this.noise(.04, 2400, .3); },
  smash() { this.tone(500, 110, .2, 'square', .16); this.noise(.12, 1500, .5); },
  bounce() { this.tone(330, 210, .07, 'sine', .22); },
  net() { this.noise(.2, 500, .3); },
  whiff() { this.noise(.22, 900, .22); },
  cheer(big) { for (let i = 0; i < (big ? 5 : 2); i++) this.noise(big ? 1.1 : .7, 900 + Math.random() * 900, .13, i * .13); if (big) [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, .22, 'square', .06, i * .13)); },
  aww() { this.tone(330, 190, .5, 'triangle', .1); },
  tap() { this.tone(600, 760, .05, 'square', .05); },
};
