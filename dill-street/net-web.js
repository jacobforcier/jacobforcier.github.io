// Online play on a plain website, no account needed. Two people share a short code; each page sends its own
// state to everyone with that code through two free public MQTT relays (the same ones Rubble Row uses).
// It offers the same calls as Claude's "room", so the rest of the game can't tell the difference.
// Only team names and moves are sent. Anyone who guesses a code could join, so nothing received is trusted.
const RELAYS = window.__relays || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
function webRoom(code) {
  const base = 'dill-street-v1/' + code + '/', me = Math.random().toString(36).slice(2, 12), seen = {}; // peer id -> {peer, n, at}
  const self = {peer: me, sameTab: true, isMe: true, kind: 'viewer', presence: {}}; let heard = () => {}, n = 0, timer = null, last = 0, shut = false;
  const links = RELAYS.map(url => {
    const c = mqtt.connect(url, {clientId: 'dill' + me + Math.random().toString(36).slice(2, 6), keepalive: 20, reconnectPeriod: 2500, connectTimeout: 8000});
    c.on('connect', () => { c.subscribe(base + '+', () => push()); heard(); }); c.on('reconnect', () => heard()); c.on('close', () => heard()); c.on('error', () => {});
    c.on('message', (topic, data) => {
      const id = topic.slice(base.length); if (id === me || !/^[a-z0-9]{1,12}$/.test(id) || data.length > 6000) return;
      let m; try { m = JSON.parse(data.toString()); } catch { return; } if (!m || typeof m.n !== 'number' || !m.p || typeof m.p !== 'object') return;
      const o = seen[id]; if (o && m.n < o.n) return; // an older copy from the slower relay
      if (!o && Object.keys(seen).length > 7) return;
      const fresh = !o; if (o && m.n === o.n) { o.at = Date.now(); return; }
      seen[id] = {n: m.n, at: Date.now(), peer: {peer: id, sameTab: false, isMe: false, kind: 'viewer', presence: m.p}}; if (fresh) push(); heard();
    });
    return c;
  });
  const push = () => { if (shut) return; last = Date.now(); clearTimeout(timer); timer = null; const s = JSON.stringify({n: ++n, p: self.presence}); for (const c of links) if (c.connected) c.publish(base + me, s); };
  // Moves go out at once; kids' positions are bunched. A steady repeat covers anything a relay drops.
  const beat = setInterval(() => { if (Date.now() - last > 1200) push(); const t = Date.now(); let gone = false; for (const id in seen) if (t - seen[id].at > 10000) { delete seen[id]; gone = true; } if (gone) heard(); }, 600);
  return {
    code, up: () => links.some(c => c.connected), peers: () => [self, ...Object.values(seen).map(o => o.peer)], onPeers(f) { heard = () => f(); f(); },
    async presence(p) { Object.assign(self.presence, p); if (Object.keys(p).join() === 'p') timer ??= setTimeout(push, Math.max(0, 200 - (Date.now() - last))); else push(); },
    close() { push(); shut = true; clearInterval(beat); clearTimeout(timer); heard = () => {}; setTimeout(() => links.forEach(c => c.end(true)), 400); },
  };
}
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), b => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('');
