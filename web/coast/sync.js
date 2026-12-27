// Talking about moving things over a line that is late, uneven and drops packets.
// Every packet is complete in itself, so a lost one costs nothing but a moment. Things that must arrive (a hit, a win)
// ride along in every packet until the other side says it has them: faster than waiting for a channel that resends.
import { FLY } from './rules.js';
const TAU = Math.PI * 2, SIZE = 18, HEAD = 29, q = (v, k, m) => Math.max(-m - 1, Math.min(m, Math.round(v * k))), after = (a, b) => ((a - b) & 0xffff) < 0x8000 && a !== b;
function put(d, o, e) { d.setUint8(o, e.id); d.setInt16(o + 1, q(e.pos.x, 200, 32767)); d.setInt16(o + 3, q(e.pos.y, 200, 32767)); d.setInt16(o + 5, q(e.pos.z, 200, 32767)); d.setUint16(o + 7, Math.round(((e.yaw % TAU) + TAU) % TAU / TAU * 65535)); d.setInt8(o + 9, q(e.pitch, 100, 127)); d.setInt8(o + 10, q(e.vf, 8, 127)); d.setInt8(o + 11, q(e.vr, 8, 127));
  d.setUint16(o + 12, (e.sprint && 1) | (e.crouch && 2) | (e.air && 4) | (e.item === 'tonic' && 8) | (e.reload > 0 && 16) | (e.alive && 32) | (e.zoom > .5 && 64) | (e.drink > 0 && 128) | e.fly << 8 | Math.min(7, e.tonics) << 10 | (e.down ? 8192 : 0)); d.setUint8(o + 14, e.shots & 255); d.setUint8(o + 15, Math.ceil(Math.max(0, e.hp))); d.setUint8(o + 16, Math.ceil(Math.max(0, e.sh))); d.setUint8(o + 17, (e.k ?? 0) | (e.tier ?? 0) << 3); }
function get(d, o) { const f = d.getUint16(o + 12), yaw = d.getUint16(o + 7) / 65535 * TAU, vf = d.getInt8(o + 10) / 8, vr = d.getInt8(o + 11) / 8; return { id: d.getUint8(o), x: d.getInt16(o + 1) / 200, y: d.getInt16(o + 3) / 200, z: d.getInt16(o + 5) / 200, yaw, pitch: d.getInt8(o + 9) / 100, vf, vr, vx: Math.sin(yaw) * vf - Math.cos(yaw) * vr, vz: Math.cos(yaw) * vf + Math.sin(yaw) * vr, sprint: !!(f & 1), crouch: !!(f & 2), air: !!(f & 4), item: f & 8 ? 'tonic' : 'gun', reloading: !!(f & 16), alive: !!(f & 32), zoom: f & 64 ? 1 : 0, drinking: !!(f & 128), fly: f >> 8 & 3, tonics: f >> 10 & 7, down: !!(f & 8192), shots: d.getUint8(o + 14), hp: d.getUint8(o + 15), sh: d.getUint8(o + 16), k: Math.min(4, d.getUint8(o + 17) & 7), tier: Math.min(2, d.getUint8(o + 17) >> 3 & 3) }; }

// When to show what arrived. Shown too early, the next packet may not be here yet and things stutter; too late is needless lag.
// So the wait is measured: the quickest packets give the line's base time, the spread of the rest says how much to keep in hand.
export class Track {
  constructor(o = {}) { this.o = { fixed: null, keep: .8, spare: 3, reach: 110, curve: true, ...o }; this.list = []; this.late = []; this.delay = null; this.head = 0; this.gap = 33; this.starved = 0; this.frames = 0; }
  push(t, at, ents, mask, clock = 0) {
    const L = this.list; if (L.length && t <= L[0].t) return; let i = L.length; while (i && L[i - 1].t > t) i--; if (i && L[i - 1].t === t) return; if (i && i === L.length) this.gap += (Math.min(120, t - L[i - 1].t) - this.gap) * .05; L.splice(i, 0, { t, mask, clock, ents: new Map(ents.map(e => [e.id, e])) }); while (L.length > 90) L.shift();
    this.late.push([at, at - t]); while (this.late.length > 12 && at - this.late[0][0] > 4000) this.late.shift();
  }
  advance(now, dt) {
    if (!this.list.length) return; let base = Infinity; for (const l of this.late) base = Math.min(base, l[1]); this.base = base; const recent = this.late.slice(-120).map(l => l[1] - base).sort((a, b) => a - b), spread = recent[Math.min(recent.length - 1, Math.floor(recent.length * this.o.keep))]; this.spread = spread;
    const want = base + (this.o.fixed ?? this.gap + spread + this.o.spare), diff = this.delay === null ? 0 : want - this.delay; if (this.delay === null || Math.abs(diff) > 400) this.delay = want; else this.delay += Math.max(-dt * 40, Math.min(dt * 140, diff * Math.min(1, dt * 6)));   // time is stretched a few percent, never jumped
    this.head = Math.max(this.head, now - this.delay); this.frames++; if (this.head > this.list.at(-1).t) this.starved++; const L = this.list; while (L.length > 2 && L[1].t < this.head - 1000) L.shift();
  }
  at(id, t = this.head) {                                  // where something was at that moment; past the newest packet it is carried on a little
    const L = this.list; if (!L.length) return null; let b = L.length - 1; while (b > 0 && L[b - 1].t >= t) b--; const B = L[b]?.ents.get(id), A = b ? L[b - 1].ents.get(id) : B; if (!B) return null;
    if (t >= L[b].t || !A || A === B) { const s = Math.max(0, Math.min(t - L[b].t, this.o.reach)) / 1000; return { ...B, x: B.x + B.vx * s, z: B.z + B.vz * s, y: B.fly ? B.y + this.fall(b, id) * s : B.y, guess: s > 0 }; }
    const T = (L[b].t - L[b - 1].t) / 1000, k = Math.max(0, (t - L[b - 1].t) / 1000 / T), k2 = k * k, k3 = k2 * k, turn = ((B.yaw - A.yaw + Math.PI * 3) % TAU) - Math.PI, far = Math.hypot(B.x - A.x, B.z - A.z) > 6 + 30 * T, src = k < .5 ? A : B, mix = (a, b) => a + (b - a) * k;
    const c = (p, q, u, v) => this.o.curve && !far ? (2 * k3 - 3 * k2 + 1) * p + (k3 - 2 * k2 + k) * T * u + (3 * k2 - 2 * k3) * q + (k3 - k2) * T * v : far ? (k < .5 ? p : q) : p + (q - p) * k;
    return { ...src, x: c(A.x, B.x, A.vx, B.vx), z: c(A.z, B.z, A.vz, B.vz), y: far ? src.y : mix(A.y, B.y), yaw: A.yaw + turn * k, pitch: mix(A.pitch, B.pitch), vf: mix(A.vf, B.vf), vr: mix(A.vr, B.vr), shots: A.shots, hp: A.hp, sh: A.sh, alive: A.alive, guess: false };
  }
  fall(b, id) { const A = this.list[b - 1]?.ents.get(id), B = this.list[b].ents.get(id); return A ? (B.y - A.y) / Math.max(.01, (this.list[b].t - this.list[b - 1].t) / 1000) : 0; }
  get newest() { return this.list.at(-1); }
}
// Both ends of the line use one of these. now() is this computer's clock in ms.
export class Link {
  constructor({ now, send, onEvent, track }) { Object.assign(this, { now, sendRaw: send, onEvent }); this.track = new Track(track); this.seq = 0; this.got = null; this.gotAt = 0; this.out = []; this.evN = 0; this.evGot = 0; this.rtts = []; this.seen = new Set(); this.recent = []; this.bytes = 0; this.zero = now(); }
  event(...e) { this.out.push([++this.evN, e]); }
  send(ents, mask = 0, moment = this.now(), clock = 0) {   // moment: when these positions were true, which is not quite when they are sent; clock: match time then, in seconds
    const now = this.now(), tail = this.out.length ? new TextEncoder().encode(JSON.stringify(this.out.slice(0, 12))) : null, buf = new ArrayBuffer(HEAD + ents.length * SIZE + (tail?.length ?? 0)), d = new DataView(buf), seq = this.seq = this.seq + 1 & 0xffff;
    d.setUint8(0, 7); d.setUint16(1, seq); d.setUint32(3, Math.round(now - this.zero)); d.setUint32(7, this.gotT ?? 0); d.setUint16(11, this.got === null ? 65535 : Math.min(65534, Math.round((now - this.gotAt) * 8))); d.setUint16(13, this.evGot); d.setUint8(15, ents.length); d.setUint32(16, mask >>> 0); d.setUint32(20, Math.max(0, Math.round((moment - this.zero) * 4))); d.setUint32(24, Math.max(0, Math.round(clock * 4000)));
    ents.forEach((e, i) => put(d, HEAD + i * SIZE, e)); if (tail) new Uint8Array(buf, HEAD + ents.length * SIZE).set(tail); this.bytes += buf.byteLength; this.sendRaw(buf);
  }
  receive(buf) {
    if (!(buf instanceof ArrayBuffer) || buf.byteLength < HEAD) return false; const d = new DataView(buf); if (d.getUint8(0) !== 7) return false; const now = this.now(), seq = d.getUint16(1), t = d.getUint32(3), n = d.getUint8(15); if (buf.byteLength < HEAD + n * SIZE || this.seen.has(seq)) return true; this.seen.add(seq); this.recent.push(seq); if (this.recent.length > 200) this.seen.delete(this.recent.shift());
    if (this.got === null || after(seq, this.got)) { this.got = seq; this.gotAt = now; this.gotT = t; } const hold = d.getUint16(11); if (hold !== 65535) { this.rtts.push(Math.max(0, now - this.zero - d.getUint32(7) - hold / 8)); if (this.rtts.length > 90) this.rtts.shift(); }
    const ack = d.getUint16(13); while (this.out.length && !after(this.out[0][0] & 0xffff, ack)) this.out.shift();
    if (n) { const e = []; for (let i = 0; i < n; i++) e.push(get(d, HEAD + i * SIZE)); this.track.push(d.getUint32(20) / 4, now, e, d.getUint32(16), d.getUint32(24) / 4000); }
    if (buf.byteLength > HEAD + n * SIZE) { let l; try { l = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, HEAD + n * SIZE))); } catch { return true; } if (Array.isArray(l)) for (const [i, e] of l) if (i === this.evGot + 1) { this.evGot = i; if (Array.isArray(e)) this.onEvent(e); } } return true;
  }
  get rtt() { const s = [...this.rtts].sort((a, b) => a - b); return s[s.length >> 1] ?? 0; }
  get loss() { if (this.recent.length < 20) return 0; const l = this.recent, a = l[0]; let hi = 0; for (const s of l) { const v = (s - a) & 0xffff; if (v < 0x8000) hi = Math.max(hi, v); } return Math.max(0, 1 - l.length / (hi + 1)); }
  // the other side's clock at this moment, as best we know: its packets' times, less the way here
  there() { return this.now() - (this.track.base ?? 0) + this.rtt / 2; }
}
