// Bots run on the host's computer only and obey the same rules as players: same speed, same rifle, no seeing through hills.
// Thinking (who do I see, where do I go) happens five times a second, spread out so no frame has to think for everyone.
import { height, clamp, inland, lerp } from './land.js';
import { move, clear, near as posts, FLY } from './rules.js';
import { GUNS, FLASK } from './guns.js';
import { heat, cool } from './aim.js';
const N = 104, CELL = 2, at = i => (i - N / 2 + .5) * CELL, cell = v => clamp(Math.floor(v / CELL + N / 2), 0, N - 1);
export function makeNav(solids) {                          // the island as squares, and which neighbour each one can be walked to
  const H = new Float32Array(N * N), open = new Uint8Array(N * N), links = new Uint8Array(N * N), D = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = at(i), z = at(j), h = H[j * N + i] = height(x, z); open[j * N + i] = h > -.5 && !posts(solids, x, z).some(s => Math.hypot(s.x - x, s.z - z) < s.r + .55 && !(s.low > h + 1.5)) ? 1 : 0; }
  const passable = (x, z, X, Z) => { const n = Math.ceil(Math.hypot(X - x, Z - z) / .4); let h = height(x, z); for (let k = 1; k <= n; k++) { const u = height(x + (X - x) * k / n, z + (Z - z) * k / n); if (u - h > .42 || u < -.7) return false; h = u; const px = x + (X - x) * k / n, pz = z + (Z - z) * k / n; for (const o of posts(solids, px, pz)) if (o.top > h + .3 && !(o.low > h + 1.5) && Math.hypot(o.x - px, o.z - pz) < o.r + .34) return false; } return true; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (open[j * N + i]) D.forEach(([a, b], k) => { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= N || v >= N || !open[v * N + u] || (a && b && (!open[j * N + u] || !open[v * N + i]))) return; if (passable(at(i), at(j), at(u), at(v))) links[j * N + i] |= 1 << k; });
  // free: squares from which one can walk to the beach. The rest are pockets between rocks: nobody is sent there, and who falls into one gets out by the shortest hop.
  const free = new Uint8Array(N * N); { const q = [cell(10) * N + cell(15.5)]; free[q[0]] = 1; while (q.length) { const n = q.pop(), i = n % N, j = n / N | 0; D.forEach(([a, b], k) => { const u = i - a, v = j - b, m = v * N + u; if (u >= 0 && v >= 0 && u < N && v < N && !free[m] && links[m] & 1 << k) { free[m] = 1; q.push(m); } }); } }
  const G = new Float32Array(N * N), from = new Int32Array(N * N), mark = new Int32Array(N * N), done = new Int32Array(N * N), heap = [], F = new Float32Array(N * N); let run = 0;
  const up = n => { let i = heap.length; heap.push(n); while (i) { const p = i - 1 >> 1; if (F[heap[p]] <= F[n]) break; heap[i] = heap[p]; i = p; } heap[i] = n; }, pop = () => { const t = heap[0], n = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && F[heap[c + 1]] < F[heap[c]]) c++; if (F[heap[c]] >= F[n]) break; heap[i] = heap[c]; i = c; } heap[i] = n; } return t; };
  const near = (x, z) => { const i = cell(x), j = cell(z); if (free[j * N + i]) return j * N + i; let best = -1, d = 1e9; for (let r = 1; r < 7 && d > (r - 1) * CELL; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const u = i + a, v = j + b; if (Math.max(Math.abs(a), Math.abs(b)) !== r || u < 0 || v < 0 || u >= N || v >= N || !free[v * N + u]) continue; const e = Math.hypot(at(u) - x, at(v) - z) + (passable(x, z, at(u), at(v)) ? 0 : 3) + Math.max(0, H[v * N + u] - height(x, z)) * 4; if (e < d) { d = e; best = v * N + u; } } return best; };
  return { passable, open: (x, z) => !!free[cell(z) * N + cell(x)],
    find(x, z, X, Z, limit = 6000) {                       // shortest way; if there is none, the way to the closest place that can be reached
      const s = near(x, z), g = near(X, Z); if (s < 0 || g < 0) return []; run++; heap.length = 0; const gi = g % N, gj = g / N | 0, h = n => { const a = Math.abs(n % N - gi), b = Math.abs((n / N | 0) - gj); return Math.max(a, b) + .414 * Math.min(a, b); }; G[s] = 0; F[s] = h(s); mark[s] = run; from[s] = -1; up(s); let best = s, bh = F[s], count = 0;
      while (heap.length && count++ < limit) { const n = pop(); if (done[n] === run) continue; done[n] = run; const e = h(n); if (e < bh) { bh = e; best = n; } if (n === g) { best = n; break; } const i = n % N, j = n / N | 0, L = links[n]; for (let k = 0; k < 8; k++) if (L & 1 << k) { const m = (j + D[k][1]) * N + i + D[k][0], c = G[n] + (k > 3 ? 1.414 : 1) + Math.max(0, H[m] - H[n]) * .35; if (mark[m] !== run || c < G[m]) { mark[m] = run; G[m] = c; F[m] = c + h(m); from[m] = n; up(m); } } }
      const out = []; for (let n = best; n >= 0 && n !== s; n = from[n]) out.push([at(n % N), at(n / N | 0)]); if (s !== cell(z) * N + cell(x)) out.push([at(s % N), at(s / N | 0)]); out.reverse(); if (best === g && (free[cell(Z) * N + cell(X)] || passable(at(g % N), at(g / N | 0), X, Z))) out.push([X, Z]); return out; } };
}
const turn = (a, b) => ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI, wrap = a => ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
// How good the bots are. skill 0..1 sets how quickly they react, how steadily they aim and how cleverly they move; harm is what their bullets do to people.
export const LEVELS = { easy: { skill: [.05, .35], harm: .5 }, normal: { skill: [.35, .75], harm: .75 }, hard: { skill: [.7, 1], harm: 1 } };
// world = { solids, nav, plan, list (all fighters), pickups, loot, R (random), fire(bot, yaw, pitch), drank(bot), lift, grab }
export function makeBot(me, W, skill) {
  const R = W.R, f = me.f, near2 = (o, x = f.pos.x, z = f.pos.z) => Math.hypot(o.x - x, o.z - z), seed = me.id * 7.13;
  const B = { path: [], step: 0, goal: null, foe: null, saw: -9, last: null, burst: 0, side: 1, sideT: 0, think: R() * .2, stuck: 0, was: [0, 0], cool: 0, ammo: GUNS[0].mag, bag: null, lift: 0, crouch: false, noticed: 0, repath: 0, blame: null, hurtAt: -9, mode: '', until: 0, coverT: 0, heardT: -9, holdT: 0, slideT: 0, x: 0, z: 0, vx: 0, vz: 0, high: false, skip: new Set() };   // bag: the second gun. skip: things that turned out to be out of reach
  me.bag = () => B.bag; const react = lerp(.62, .20, skill), lag = lerp(.26, .09, skill), shaky = lerp(.62, .17, skill), settle = lerp(1.1, .40, skill);
  // choose where to land: a chest if one is near the ferry's line, or else open ground
  const when = o => { const F = W.plan; let d = 1e9, w = 0; for (let t = F.doors; t < F.end; t += .5) { const p = F.ferry(t), e = Math.hypot(p.x - o.x, p.z - o.z); if (e < d) { d = e; w = t; } } return [d, Math.max(F.doors + R() * .8, w - 1.6 + R() * 1.2)]; };
  { let best = null; if (R() < .72) { const c = W.loot.chests.map(o => [o, when(o)]).filter(([, w]) => w[0] < 38); if (c.length) { const [o, w] = c[Math.floor(R() * c.length)]; best = { x: o.x + Math.sin(o.yaw) * 1.6, z: o.z + Math.cos(o.yaw) * 1.6, when: w[1] }; } }
    for (let n = 0; n < 60 && !best; n++) { const x = -96 + R() * 110, z = -92 + R() * 184; if (inland(x, z) < 5 || !W.nav.open(x, z)) continue; const w = when({ x, z }); if (w[0] < 40) best = { x, z, when: w[1] }; } B.land = best ?? { x: -20, z: 0, when: W.plan.doors + 5 + R() * 6 }; }
  const gun = () => GUNS[f.k], rank = o => [0, 3, 2.6, 2.4, 2.8][o.k] + o.tier * .8, geared = () => f.k > 0 && B.bag && f.tonics >= 2, life = o => o.f.hp + o.f.sh;
  // ---- the two guns: the one that suits the distance is in hand
  const suits = (k, d) => { const [a, b] = GUNS[k].want; return d > GUNS[k].range ? -5 : d < a ? -.4 * (a - d) / a : d > b ? -(d - b) / b * 1.6 : k === 2 ? .8 : k === 4 ? .3 : k ? .2 : -.8; };
  function pick(d) { if (!B.bag || f.drink > 0) return; const now = suits(f.k, d) - (B.ammo <= 0 || B.reload > 0 ? 1.2 : 0), then = suits(B.bag.k, d) - (B.bag.ammo <= 0 ? 1.2 : 0); if (then <= now + .35) return; const o = { k: f.k, tier: f.tier, ammo: B.ammo }; f.k = B.bag.k; f.tier = B.bag.tier; B.ammo = B.bag.ammo; B.bag = o; B.reload = f.reload = 0; B.burst = 0; B.cool = Math.max(B.cool, .38); }
  B.take = (k, tier) => { const o = { k: f.k, tier: f.tier, ammo: B.ammo }; let left = null; if (!f.k) { if (B.bag) left = null; } else if (!B.bag) B.bag = o; else if (rank(B.bag) < rank(f)) { left = B.bag; B.bag = o; } else left = o; f.k = k; f.tier = tier; B.ammo = GUNS[k].mag; B.reload = f.reload = 0; return left; };   // returns the gun left behind
  // something worth walking to: a gun, a flask, or a chest nobody has opened
  function want(Z) {
    const full = geared(), worst = B.bag ? Math.min(rank(f), rank(B.bag)) : f.k ? 0 : -1; let best = null, d = full ? 16 : 62; const inside = o => Math.hypot(o.x - Z.x, o.z - Z.z) < Z.r - 3;
    for (const o of W.loot.items) if (o.on && o.k !== FLASK && !B.skip.has(o.id) && rank(o) > worst + .3 && (o.k !== f.k || o.tier > f.tier) && (o.k !== B.bag?.k || o.tier > B.bag.tier)) { const e = near2(o); if (e < d && inside(o)) { d = e; best = { id: o.id, x: o.x, z: o.z, y: o.y }; } }
    if (!full) W.loot.chests.forEach((o, c) => { if (o.open || B.skip.has('c' + c)) return; const e = near2(o) + (f.k && B.bag ? 18 : 0); if (e < d && inside(o)) { d = e; best = { c, x: o.x + Math.sin(o.yaw) * 1.1, z: o.z + Math.cos(o.yaw) * 1.1, y: o.y }; } }); return best;
  }
  function reach(o, t) { const e = near2(o), key = o.c === undefined ? o.id : 'c' + o.c; if (e < 1.7 && Math.abs(o.y - f.pos.y) > 2) { B.skip.add(key); return; } if (e > 1.7 || Math.abs(o.y - f.pos.y) > 2) { B.lift = 0; if (t > B.repath || !B.path.length || !B.goal || Math.hypot(B.goal[0] - o.x, B.goal[1] - o.z) > .5) { go(o.x, o.z, t); const p = B.path.at(-1); if (!p || Math.hypot(p[0] - o.x, p[1] - o.z) > 1.6) B.skip.add(key); } return; } B.path = []; if (o.c !== undefined) { if ((B.lift += .2) < .8) return; W.lift(me, o.c); } else if (!W.grab(me, o.id)) B.skip.add(key); B.lift = 0; B.repath = 0; }
  const eye = o => o.pos.y + (o.crouch ? 1.1 : 1.5), sees = o => clear(f.pos.x, eye(f), f.pos.z, o.f.pos.x, o.f.pos.y + (o.f.crouch ? .75 : 1.15), o.f.pos.z, W.solids) || clear(f.pos.x, eye(f), f.pos.z, o.f.pos.x, o.f.pos.y + (o.f.crouch ? 1.2 : 1.6), o.f.pos.z, W.solids);
  function look(t) {                                       // nearest enemy that is really in view; who hurt us and who is nearly beaten count as nearer
    const reachable = !f.k && t - B.hurtAt > 4 ? 13 : Math.max(44, gun().range, B.bag ? GUNS[B.bag.k].range : 0), l = []; for (const o of W.list) { if (o.team === me.team || !o.f.alive || o.f.down || o.f.fly === FLY.ferry) continue; const dx = o.f.pos.x - f.pos.x, dz = o.f.pos.z - f.pos.z, real = Math.hypot(dx, dz, o.f.pos.y - f.pos.y); if (real > reachable) continue; const known = o === B.foe || o === B.blame; if (real > 9 && !known && Math.abs(turn(f.yaw, Math.atan2(dx, dz))) > 1.35) continue; if (o.f.crouch && !known && real > 26 && f.shots % 3) continue; l.push([real * (o === B.foe ? .72 : 1) * (o === B.blame ? .6 : 1) * (life(o) < 60 ? .8 : 1), o]); }
    l.sort((a, b) => a[0] - b[0]); let best = null; for (const [, o] of l.slice(0, 5)) if (sees(o)) { best = o; break; }
    if (best) { if (best !== B.foe || t - B.saw > 1.5) { B.noticed = t; B.x = best.f.pos.x; B.z = best.f.pos.z; B.vx = B.vz = 0; B.high = R() < skill * .45; } B.foe = best; B.saw = t; B.last = { x: best.f.pos.x, z: best.f.pos.z, y: best.f.pos.y }; if (!B.inView) B.holdT = t + .5 + R() * 1.4 * skill; B.inView = true; } else { B.inView = false; if (B.foe && (!B.foe.f.alive || B.foe.f.down || t - B.saw > 7)) { B.foe = null; B.last = null; } }
  }
  function go(x, z, t) { B.goal = [x, z]; B.path = W.nav.find(f.pos.x, f.pos.z, x, z); B.step = 0; B.repath = t + 2.5 + R() * 1.5; }
  // a spot close by that the enemy cannot see
  function hide(foe, Z) { let best = null, cost = 1e9; const e = foe.f.pos; for (let n = 0; n < 16; n++) { const a = R() * 6.283, d = 2.5 + R() * 11, x = f.pos.x + Math.cos(a) * d, z = f.pos.z + Math.sin(a) * d; if (!W.nav.open(x, z) || Math.hypot(x - Z.x, z - Z.z) > Z.r - 2) continue; const c = d + Math.max(0, near2(e) - near2(e, x, z)) * 1.6; if (c < cost && !clear(e.x, eye(foe.f), e.z, x, height(x, z) + 1.1, z, W.solids)) { cost = c; best = [x, z]; } } return best; }
  // come at a place from the side
  function flank(p, t) { const a = Math.atan2(f.pos.x - p.x, f.pos.z - p.z); for (let n = 0; n < 8; n++) { const b = a + (R() < .5 ? -1 : 1) * (.5 + R() * .9), d = 6 + R() * 8, x = p.x + Math.sin(b) * d, z = p.z + Math.cos(b) * d; if (W.nav.open(x, z) && inland(x, z) > 3) return go(x, z, t); } go(p.x, p.z, t); }
  const sip = () => { f.drink = .0001; f.item = 'tonic'; B.path = []; }, dry = () => B.ammo < gun().mag * .5 && !(B.reload > 0);
  function decide(t) {
    look(t); const Z = W.plan.zone(t), out = Math.hypot(f.pos.x - Z.x, f.pos.z - Z.z) - Z.r, far = Math.hypot(f.pos.x - Z.next.x, f.pos.z - Z.next.z) - Z.next.r, rush = out > -3 || (far > 0 && (Z.moving || Z.left < 5 + far / 5)); if (B.inView) pick(near2(B.foe.f.pos));
    if (rush && (!B.fleeing || t > B.repath)) { const a = R() * 6.28, d = Z.next.r * .55 * Math.sqrt(R()); go(Z.next.x + Math.cos(a) * d, Z.next.z + Math.sin(a) * d, t); B.mode = ''; } B.fleeing = rush; if (rush) return; const calmFor = t - Math.max(B.hurtAt, B.inView ? t : B.saw);
    // behind cover: drink, reload, then come out somewhere else
    if (B.mode === 'cover') { if (B.path.length) return; if (B.inView || t > B.until + 5) B.mode = ''; else { if (f.drink > 0 || B.reload > 0) return; if (f.sh <= 50 && f.tonics > 0) return sip(); if (dry()) { B.reload = gun().reload; return; } if (t < B.until) return; B.mode = ''; if (B.last && t - B.saw < 7) return life(me) > 80 ? flank(B.last, t) : go(B.last.x, B.last.z, t); } }
    if (B.inView) {
      const d = near2(B.foe.f.pos), beaten = life(B.foe) < life(me) - 40; if (d > 5 && t > B.coverT && !beaten && (life(me) < 85 && t - B.hurtAt < 2 || B.reload > .8) && R() < .35 + skill * .6) { B.coverT = t + 2.2; const c = hide(B.foe, Z); if (c) { go(c[0], c[1], t); B.mode = 'cover'; B.until = t + 1 + R() * 1.6; return; } }
      B.push = beaten || !!gun().pellets || (d > gun().want[1] * .8 && skill > .5); B.path = []; return; }
    if (f.sh <= 50 && f.tonics > 0 && calmFor > 1.4 && f.drink <= 0) return sip(); if (dry() && calmFor > .8) B.reload = gun().reload;
    if (B.foe && B.last && t < B.holdT) { B.path = []; return; }                    // wait a moment with the gun on the spot where they went
    const o = t - B.saw > 2 || !f.k ? want(Z) : null; if (o && !(B.foe && f.k && near2(o) > 12)) return reach(o, t);
    if (B.foe && B.last && t > B.repath) return skill > .4 && R() < .65 ? flank(B.last, t) : go(B.last.x, B.last.z, t);
    if (t < B.repath && B.step < B.path.length) return; if (f.tonics < 3) { let p = null, d = 34; for (const k of W.pickups) if (k.on) { const e = near2(k); if (e < d && Math.hypot(k.x - Z.x, k.z - Z.z) < Z.r - 4) { d = e; p = k; } } if (p) return go(p.x, p.z, t); }
    const mate = W.list.find(o => o !== me && o.team === me.team && o.f.alive && !o.f.fly); if (mate && near2(mate.f.pos) > 16) return go(mate.f.pos.x + R() * 6 - 3, mate.f.pos.z + R() * 6 - 3, t);
    for (let n = 0; n < 12; n++) { const a = R() * 6.28, d = Math.sqrt(R()) * Math.min(Z.next.r || Z.r, 48), x = Z.next.x + Math.cos(a) * d, z = Z.next.z + Math.sin(a) * d; if (inland(x, z) > 4 && Math.abs(x) < 100 && Math.abs(z) < 100 && W.nav.open(x, z)) return go(x, z, t); } B.repath = t + 1;
  }
  // ---- aiming. A bot sees a little late, reckons with how fast you were going, and its hand is never quite still. It turns the gun, and the bullet goes where the gun points.
  function aim(foe, dt, t) {
    const q = foe.f.pos, k = 1 - Math.exp(-dt / lag), ox = B.x, oz = B.z; B.x += (q.x - B.x) * k; B.z += (q.z - B.z) * k; const j = 1 - Math.exp(-dt / .22); B.vx += ((B.x - ox) / dt - B.vx) * j; B.vz += ((B.z - oz) / dt - B.vz) * j;
    const X = B.x + B.vx * lag - f.pos.x, Z = B.z + B.vz * lag - f.pos.z, d = Math.hypot(X, Z), y = q.y + (foe.f.crouch ? B.high ? 1.25 : .85 : B.high ? 1.58 : 1.18) - eye(f), n = (a, b, c) => Math.sin(t * a + seed) + Math.sin(t * b + seed * 2.3) * .7 + Math.sin(t * c + seed * 5.1) * .35;
    const wild = shaky * (gun().scope ? .6 : 1) * (1 + 2.2 * Math.exp(-(t - B.noticed) / settle)) * clamp(d / 22, .45, 2.4) * (1 + Math.hypot(f.vf, f.vr) * .07 + (foe.f.air ? .35 : 0) + (foe.f.slide > 0 ? .5 : 0)), w = Math.atan2(X, Z) + n(2.3, 3.9, 7.1) * wild * .5 / Math.max(2, d), p = -Math.atan2(y + n(2.9, 4.7, 6.3) * wild * .30, d), off = turn(f.yaw, w), rate = lerp(5, 11, skill);
    f.yaw = wrap(f.yaw + clamp(off * Math.min(1, dt * lerp(9, 20, skill)), -rate * dt, rate * dt)); f.pitch = lerp(f.pitch, clamp(p, -.95, .95), Math.min(1, dt * 14)); return Math.abs(off) - .25 / Math.max(2, d);
  }
  const inp = { f: 0, r: 0, sprint: false, crouch: false, jump: false, slow: false }, steer = (x, z, dt, rate = 7) => { const w = Math.atan2(x - f.pos.x, z - f.pos.z); f.yaw = wrap(f.yaw + clamp(turn(f.yaw, w), -rate * dt, rate * dt)); return Math.abs(turn(f.yaw, w)); };
  return { state: B, hurt(by, t) { B.blame = by; B.hurtAt = t; B.sideT = Math.min(B.sideT, .12); if (!B.inView && by) { B.last = { x: by.f.pos.x, z: by.f.pos.z, y: by.f.pos.y }; B.foe = by; B.saw = Math.max(B.saw, t - 2); B.repath = 0; B.holdT = 0; if (skill > .3) B.think = Math.min(B.think, react * .5); } if (f.drink > 0 && f.drink < .5) { f.drink = 0; f.item = 'gun'; } },
    // gunfire somewhere: the well equipped go and have a look
    heard(who, t) { if (B.foe || !f.k || t - B.heardT < 9 || who.team === me.team || life(me) < 110 || near2(who.f.pos) > 52) return; B.heardT = t; if (R() > .22 + skill * .3) return; flank(who.f.pos, t); B.repath = t + 6; },
    update(dt, t) {
      if (f.fly === FLY.ferry) { if (t < B.land.when && t < W.plan.end) return; const p = W.plan.ferry(t); f.pos.x = p.x; f.pos.y = p.y - 1; f.pos.z = p.z; f.yaw = wrap(p.yaw); f.fly = FLY.dive; f.vy = -2; f.vf = 6; f.vr = 0; }
      inp.f = inp.r = 0; inp.sprint = inp.crouch = inp.jump = inp.slow = false; cool(f, f.k, dt);
      if (f.fly) { const d = near2(B.land); steer(B.land.x, B.land.z, dt, 3); inp.f = d > 2 ? Math.min(1, d / 6) : 0; f.pitch = d < 12 ? .8 : .1; move(f, inp, dt, W.solids); if (!f.fly) B.repath = 0; return; }
      if ((B.think -= dt) <= 0) { B.think += .2; decide(t); }
      const foe = B.foe, see = B.inView && foe?.f.alive && !foe.f.down; f.zoom = 0;
      if (f.drink > 0) { f.drink += dt / 2.1; inp.slow = true; if (f.drink >= .84 && !B.sipped) { B.sipped = true; f.tonics--; W.drank(me); } if (f.drink >= 1) { f.drink = 0; f.item = 'gun'; B.sipped = false; } }
      if (B.reload > 0) { B.reload -= dt; f.reload = clamp(1 - B.reload / gun().reload, .01, 1); if (B.reload <= 0) { f.reload = 0; B.ammo = gun().mag; } }
      const along = B.step < B.path.length; if (along) {   // follow the path, cutting corners where the ground allows
        while (B.step < B.path.length - 1) { const [x, z] = B.path[B.step], e = Math.hypot(x - f.pos.x, z - f.pos.z), [X, Z] = B.path[B.step + 1]; if (e < .45 || e < 1.6 && W.nav.passable(f.pos.x, f.pos.z, X, Z)) B.step++; else break; } const p = B.path[B.step], d = Math.hypot(p[0] - f.pos.x, p[1] - f.pos.z); if (B.step === B.path.length - 1 && d < .6) B.path = [];
        else if (see && (B.fleeing || B.mode === 'cover' && !(B.reload > 0) && near2(foe.f.pos) < 16)) { const r = turn(f.yaw, Math.atan2(p[0] - f.pos.x, p[1] - f.pos.z)); inp.f = Math.cos(r); inp.r = -Math.sin(r); }      // go, but keep the gun on them
        else { const off = steer(p[0], p[1], dt, 9); inp.f = off < 1.2 ? 1 : .2; inp.sprint = off < .5 && f.drink <= 0; f.pitch = lerp(f.pitch, .03, dt * 4); if (f.slide > 0) inp.crouch = true; else if (inp.sprint && f.sprint && t - B.hurtAt < 1.2 && (B.slideT -= dt) <= 0 && skill > .25) { inp.crouch = true; B.slideT = 1.6 + R() * 2; } }
        B.stuck += dt; if (B.stuck > .8) { if (Math.hypot(f.pos.x - B.was[0], f.pos.z - B.was[1]) < .5) { inp.jump = true; B.tries = (B.tries ?? 0) + 1; if (B.tries > 1) { B.repath = 0; B.path = []; B.dodge = .6; B.side = -B.side; } } else B.tries = 0; B.stuck = 0; B.was = [f.pos.x, f.pos.z]; }
      }
      if (B.dodge > 0) { B.dodge -= dt; inp.r = B.side; inp.f = -.4; }
      if (see && !inp.sprint) {
        const d = near2(foe.f.pos), off = aim(foe, dt, t), G = gun();
        if (!B.fleeing && B.mode !== 'cover') {            // in the open: never stand still, change direction without a rhythm
          if ((B.sideT -= dt) <= 0) { B.sideT = lerp(.75, .28, skill) + R() * .8; B.side = R() < .5 ? -1 : 1; if (R() < .12 * (1 - skill)) B.side = 0; B.crouch = d > 14 && R() < .25; if (R() < (d < 9 ? .28 : .06) * (.4 + skill)) inp.jump = true; }
          inp.r = B.side; inp.f = d > G.want[1] || B.push && d > Math.max(3, G.want[0]) ? 1 : d < G.want[0] ? -.8 : 0; if (G.pellets && d > 13) { inp.sprint = true; inp.r *= .5; } inp.crouch = B.crouch; inp.slow = d > 16 && !G.pellets && f.drink <= 0 && !B.push; f.zoom = inp.slow || d > 22 ? 1 : 0; }
        if ((B.cool -= dt) <= 0 && f.drink <= 0 && !(B.reload > 0) && t - B.noticed > react && !f.sprint) {
          if (B.ammo <= 0) { if (B.bag?.ammo > 0 && d < 14) { pick(d); if (B.ammo <= 0) B.reload = G.reload; } else B.reload = G.reload; } else if (d > G.range + 4) B.cool = .2; else if (off > lerp(.07, .025, skill)) B.cool = 0;
          else if (B.burst <= 0) { B.burst = G.auto ? Math.round((d < 12 ? 9 : 5) + R() * 4) : G.scope || G.pellets ? 1 : 3 + Math.floor(R() * 4); B.cool = (G.auto || !G.gap ? lerp(.42, .12, skill) : lerp(.35, .06, skill)) * (.6 + R() * .8); }
          else { B.burst--; B.ammo--; B.cool = G.gap * (G.auto ? 1.08 : lerp(1.9, 1.15, skill)); f.shots = f.shots + 1 & 255; W.fire(me, f.yaw, f.pitch); heat(f, f.k); } }
      } else if (!along && B.foe && B.last && t < B.holdT) { steer(B.last.x, B.last.z, dt); f.zoom = 1; inp.slow = true; if (skill > .5) inp.r = B.side * .6; }
      move(f, inp, dt, W.solids);
    } };
}
