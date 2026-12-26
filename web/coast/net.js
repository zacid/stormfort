// Browser to browser. The public PeerJS matchmaker only introduces the two; after that everything goes straight between them.
// Every page opens its own game with a code. Following a friend's link (#CODE) joins theirs instead.
// Two channels: a reliable one for the lobby, and a fast one that never resends, for positions later. The fast one is measured all the time.
import { makeRoom, VERSION } from './room.js';
const PREFIX = 'stormfort-game-', LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', LONG = 18000;
// address finders only: PeerJS's own free relays are gone (checked Dec 2026), so there is no relay to fall back on yet
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
export const cleanCode = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
const random = n => Array.from(crypto.getRandomValues(new Uint32Array(n)), v => LETTERS[v % LETTERS.length]).join('');
const keep = { get: k => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch {} } };
const tabId = keep.get('sf-id') ?? random(20); keep.set('sf-id', tabId);

// one open connection to the other browser: messages, heartbeat, and how good the line is
let slow = null; { const k = new URLSearchParams(location.search).get('lag'); if (k) import('./lag.js').then(m => { if (m.LINES[k]) slow = seed => m.line(m.LINES[k], seed); }); }
function makeWire(conn, { onMessage, onClose, onQuality }) {
  const pc = conn.peerConnection, sent = new Map(), times = []; let n = 0, lost = 0, answered = 0, heard = performance.now(), began = 0, route = null, over = false, ticks = 0;
  const fast = pc.createDataChannel('fast', { negotiated: true, id: 200, ordered: false, maxRetransmits: 0 }); fast.binaryType = 'arraybuffer'; let raw = null, path = null;
  const push = b => { if (fast.readyState !== 'open' || fast.bufferedAmount > 40000) return; if (!slow) return fast.send(b); path ??= slow(Math.random() * 1e6 | 0); const now = performance.now(), at = path(now); if (at !== null) setTimeout(() => { if (fast.readyState === 'open') fast.send(b); }, at - now); };
  fast.onmessage = e => { heard = performance.now(); if (typeof e.data !== 'string') { raw?.(e.data); return; } let m; try { m = JSON.parse(e.data); } catch { return; } if (m?.p !== undefined ) push(JSON.stringify({ q: m.p })); const t = sent.get(m?.q); if (t !== undefined) { sent.delete(m.q); began ||= heard; answered++; times.push(heard - t); if (times.length > 200) times.shift(); } };
  conn.on('data', d => { heard = performance.now(); if (typeof d !== 'string' || d.length > 2000) return; let m; try { m = JSON.parse(d); } catch { return; } onMessage(m); });
  const end = why => { if (over) return; over = true; clearInterval(timer); conn.close(); onClose(why); }; conn.on('close', () => end()); conn.on('error', () => end());
  async function look() {                                  // which way the line runs: straight, inside one network, or through a relay
    const all = new Map(); (await pc.getStats()).forEach(s => all.set(s.id, s)); let pair; for (const s of all.values()) if (s.type === 'transport' && s.selectedCandidatePairId) pair = all.get(s.selectedCandidatePairId);
    pair ??= [...all.values()].find(s => s.type === 'candidate-pair' && s.state === 'succeeded' && (s.selected || s.nominated)); const a = all.get(pair?.localCandidateId)?.candidateType, b = all.get(pair?.remoteCandidateId)?.candidateType; if (a && b) route = a === 'relay' || b === 'relay' ? 'relay' : a === 'host' && b === 'host' ? 'home' : 'direct';
  }
  const timer = setInterval(() => {
    const now = performance.now(); if (now - heard > 12000) return end(); if (fast.readyState === 'open') { sent.set(n, now); push(JSON.stringify({ p: n++ })); }
    for (const [k, t] of sent) if (now - t > 2000) { sent.delete(k); if (began) lost++; }
    if (++ticks % 10 === 0) { if (ticks % 50 === 10) look().catch(() => {}); if (times.length > 4) { const s = [...times].sort((a, b) => a - b); onQuality({ route, ms: s[s.length >> 1], worst: s[Math.floor(s.length * .95)], lost: lost / (lost + answered) * 100, secs: (now - began) / 1000 }); } }
  }, 100);
  return { send: m => { if (conn.open) conn.send(JSON.stringify(m)); }, end, raw: { send: push, set onData(f) { raw = f; } } };
}
// why a line could not be made: how many ways in each side offered. Counts only, never addresses.
async function explain(pc) { const c = { 'local-candidate': {}, 'remote-candidate': {} }; try { (await pc.getStats()).forEach(s => { if (c[s.type]) c[s.type][s.candidateType] = (c[s.type][s.candidateType] ?? 0) + 1; }); } catch {} const f = o => ['host', 'srflx', 'prflx', 'relay'].map(k => `${k} ${o[k] ?? 0}`).join(', '); return `state ${pc?.iceConnectionState}; mine: ${f(c['local-candidate'])}; theirs: ${f(c['remote-candidate'])}`; }

// on(message) gets lobby messages; onState(state) whenever something about the connection changed
export function makeNet({ offline, hello, onMessage, onState }) {
  const local = location.hostname === '127.0.0.1' && new URLSearchParams(location.search).get('peer'), opts = { debug: 0, config: ICE, ...(local ? { host: '127.0.0.1', port: +local, path: '/', secure: false, config: { iceServers: [] } } : {}) };
  const state = { role: 'host', code: '', link: 'wait', quality: null, why: '' }; let peer, room, me, wire, run = 0, again, tries = 0;
  const set = o => { Object.assign(state, o); onState(state); }, join = () => ({ t: 'join', v: VERSION, id: tabId, ...hello() });
  function stop() { run++; clearTimeout(again); const p = peer, w = wire; peer = wire = null; w?.end('stop'); p?.destroy(); state.quality = null; }
  function open(id, then, fail) {                          // reach the matchmaker, and stay reachable
    const r = run, p = peer = new Peer(id, opts); let wait = 1000; const live = () => r === run;
    p.on('open', () => { if (live()) { wait = 1000; then(p); } }); p.on('error', e => { if (live()) fail(e.type, p); });
    p.on('disconnected', () => { if (!live() || p.destroyed) return; setTimeout(() => { if (live() && !p.destroyed && p.disconnected) { try { p.reconnect(); } catch {} } }, wait); wait = Math.min(wait * 2, 30000); });
  }
  // ---- hosting: the room lives here, and this player is its first client
  function host() {
    stop(); const r = run, code = keep.get('sf-code') ?? random(6); keep.set('sf-code', code); room = makeRoom(); me = { host: true, send: m => queueMicrotask(() => r === run && onMessage(m)), close() {} }; set({ role: 'host', code, link: offline ? 'off' : 'wait', why: '' }); room.receive(me, join()); if (offline) return; tries = 0; reach();
    function reach() { open(PREFIX + code, p => { tries = 0; set({ link: 'open' }); p.off('connection'); p.on('connection', guest); }, type => {
      if (type === 'unavailable-id' && ++tries > 4) { keep.set('sf-code', random(6)); return host(); }   // someone else holds this code
      if (['peer-unavailable', 'webrtc'].includes(type) || wire) return; if (type === 'browser-incompatible') return set({ link: 'old-browser' });
      set({ link: type === 'unavailable-id' ? 'wait' : 'nomatch' }); clearTimeout(again); again = setTimeout(() => { if (r !== run) return; const p = peer; p?.removeAllListeners(); p?.destroy(); reach(); }, 3000); }); }
    function guest(conn) {
      const late = setTimeout(async () => { if (r === run && !conn.open) { set({ why: await explain(conn.peerConnection) }); conn.close(); } }, LONG);
      conn.on('open', () => { clearTimeout(late); if (r !== run) return conn.close(); const client = { send: m => w.send(m), close: why => { w.send({ t: 'bye', why }); setTimeout(() => w.end(why), 400); } };
        const w = makeWire(conn, { onMessage: m => { room.receive(client, m); }, onClose: () => { room.leave(client); if (wire === w) { wire = null; set({ quality: null }); } }, onQuality: quality => { if (r === run && wire === w) set({ quality }); } });
        const seat = client.send; client.send = m => { if (m.t === 'lobby') wire = w; seat(m); }; state.why = ''; });
    }
  }
  // ---- joining a friend's game
  function follow(code) {
    stop(); const r = run; room = me = null; set({ role: 'guest', code, link: 'looking', why: '' }); const retry = (link, ms, why = '') => { if (r !== run) return; stop(); set({ link, why }); again = setTimeout(() => follow2(code, link), ms); };
    open(undefined, p => { if (wire || p.sf) return; const conn = p.sf = p.connect(PREFIX + code, { serialization: 'raw', reliable: true }); let bye = '';
      const fail = async () => { const why = await explain(conn.peerConnection); retry('blocked', 12000, why); }, late = setTimeout(() => r === run && !conn.open && fail(), LONG);
      conn.on('iceStateChanged', s => { if (r !== run || conn.open) return; if (s === 'checking') set({ link: 'linking' }); if (s === 'failed') { clearTimeout(late); fail(); } });
      conn.on('open', () => { clearTimeout(late); if (r !== run) return; const w = wire = makeWire(conn, { onMessage: m => { if (r !== run) return; if (m.t === 'bye') { bye = m.why; return; } if (m.t === 'lobby') set({ link: 'on', why: '' }); onMessage(m); }, onClose: why => { if (r !== run || why === 'stop') return; if (bye === 'moved' || bye === 'old') { stop(); return set({ link: bye }); } retry(bye === 'full' ? 'full' : 'lost', bye ? 4000 : 1500); }, onQuality: quality => { if (r === run) set({ quality }); } }); w.send(join()); });
    }, type => { if (wire) return; if (type === 'browser-incompatible') return set({ link: 'old-browser' }); if (type === 'webrtc') return; retry(type === 'peer-unavailable' ? 'nogame' : 'nomatch', 3500); });
  }
  const follow2 = (code, was) => { follow(code); if (state.link === 'looking' && was !== 'lost') set({ link: was }); };   // keep the last message up while trying again
  const start = () => { const code = cleanCode(location.hash.slice(1)); if (code.length === 6 && !offline) follow(code); else host(); };
  addEventListener('hashchange', start); addEventListener('pagehide', () => { wire?.end('stop'); peer?.destroy(); });
  return { state, start, drop() { wire?.end('test'); }, get wire() { return wire?.raw ?? null; }, send: m => { if (room) room.receive(me, m); else wire?.send(m); }, get invite() { return location.origin + location.pathname + '#' + state.code; } };
}
