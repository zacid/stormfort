// Bots run on the host's computer only and obey the same rules as players: same speed, same rifle, no seeing through hills.
// Thinking (who do I see, where do I go) happens five times a second, spread out so no frame has to think for everyone.
import { height, clamp, inland, lerp } from './land.js';
import { move, clear, FLY } from './rules.js';
import { GUNS, FLASK } from './guns.js';
const N = 104, CELL = 2, at = i => (i - N / 2 + .5) * CELL, cell = v => clamp(Math.floor(v / CELL + N / 2), 0, N - 1);
export function makeNav(solids) {                          // the island as squares, and which neighbour each one can be walked to
  const H = new Float32Array(N * N), open = new Uint8Array(N * N), links = new Uint8Array(N * N), D = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = at(i), z = at(j), h = H[j * N + i] = height(x, z); open[j * N + i] = h > -.5 && !solids.some(s => Math.hypot(s.x - x, s.z - z) < s.r + .55) ? 1 : 0; }
  const passable = (x, z, X, Z) => { const n = Math.ceil(Math.hypot(X - x, Z - z) / .4); let h = height(x, z); for (let k = 1; k <= n; k++) { const u = height(x + (X - x) * k / n, z + (Z - z) * k / n); if (u - h > .42 || u < -.7) return false; h = u; } return true; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (open[j * N + i]) D.forEach(([a, b], k) => { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= N || v >= N || !open[v * N + u] || (a && b && (!open[j * N + u] || !open[v * N + i]))) return; if (passable(at(i), at(j), at(u), at(v))) links[j * N + i] |= 1 << k; });
  const G = new Float32Array(N * N), from = new Int32Array(N * N), mark = new Int32Array(N * N), done = new Int32Array(N * N), heap = [], F = new Float32Array(N * N); let run = 0;
  const up = n => { let i = heap.length; heap.push(n); while (i) { const p = i - 1 >> 1; if (F[heap[p]] <= F[n]) break; heap[i] = heap[p]; i = p; } heap[i] = n; }, pop = () => { const t = heap[0], n = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && F[heap[c + 1]] < F[heap[c]]) c++; if (F[heap[c]] >= F[n]) break; heap[i] = heap[c]; i = c; } heap[i] = n; } return t; };
  const near = (x, z) => { const i = cell(x), j = cell(z); if (open[j * N + i]) return j * N + i; for (let r = 1; r < 6; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const u = i + a, v = j + b; if (u >= 0 && v >= 0 && u < N && v < N && open[v * N + u]) return v * N + u; } return -1; };
  return { passable, open: (x, z) => !!open[cell(z) * N + cell(x)],
    find(x, z, X, Z, limit = 6000) {                       // shortest way; if there is none, the way to the closest place that can be reached
      const s = near(x, z), g = near(X, Z); if (s < 0 || g < 0) return []; run++; heap.length = 0; const gi = g % N, gj = g / N | 0, h = n => { const a = Math.abs(n % N - gi), b = Math.abs((n / N | 0) - gj); return Math.max(a, b) + .414 * Math.min(a, b); }; G[s] = 0; F[s] = h(s); mark[s] = run; from[s] = -1; up(s); let best = s, bh = F[s], count = 0;
      while (heap.length && count++ < limit) { const n = pop(); if (done[n] === run) continue; done[n] = run; const e = h(n); if (e < bh) { bh = e; best = n; } if (n === g) { best = n; break; } const i = n % N, j = n / N | 0, L = links[n]; for (let k = 0; k < 8; k++) if (L & 1 << k) { const m = (j + D[k][1]) * N + i + D[k][0], c = G[n] + (k > 3 ? 1.414 : 1) + Math.max(0, H[m] - H[n]) * .35; if (mark[m] !== run || c < G[m]) { mark[m] = run; G[m] = c; F[m] = c + h(m); from[m] = n; up(m); } } }
      const out = []; for (let n = best; n >= 0 && n !== s; n = from[n]) out.push([at(n % N), at(n / N | 0)]); if (s !== cell(z) * N + cell(x)) out.push([at(s % N), at(s / N | 0)]); out.reverse(); if (best === g && open[cell(Z) * N + cell(X)]) out.push([X, Z]); return out; } };
}
const turn = (a, b) => ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI, wrap = a => ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
// world = { solids, nav, plan, list (all fighters), pickups, R (random), shoot(bot, target, hit, head), drank(bot) }
export function makeBot(me, W, skill) {
  const R = W.R, f = me.f, B = { path: [], step: 0, goal: null, foe: null, saw: -9, last: null, aim: 0, burst: 0, wait: 0, side: 1, sideT: 0, think: R() * .2, stuck: 0, was: [0, 0], cool: 0, ammo: GUNS[0].mag, lift: 0, crouch: false, noticed: 0, repath: 0, jump: false, blame: null };
  const react = lerp(.75, .32, skill), hold = lerp(.13, .045, skill);
  // choose where to land: somewhere on land within gliding distance of the ferry's line
  { const F = W.plan; let best = null; for (let n = 0; n < 60 && !best; n++) { const x = -96 + R() * 110, z = -92 + R() * 184; if (inland(x, z) < 5 || !W.nav.open(x, z)) continue; let d = 1e9, when = 0; for (let t = F.doors; t < F.end; t += .5) { const p = F.ferry(t), e = Math.hypot(p.x - x, p.z - z); if (e < d) { d = e; when = t; } } if (d < 40) best = { x, z, when: Math.max(F.doors + R() * .8, when - 1.6 + R() * 1.2) }; } B.land = best ?? { x: -20, z: 0, when: F.doors + 5 + R() * 6 }; }
  const gun = () => GUNS[f.k], rank = o => [0, 3, 2.6, 2.4, 2.8][o.k] + o.tier * .8;
  if (R() < .6) { const c = W.loot.chests.filter(c => { for (let t = W.plan.doors; t < W.plan.end; t += 1) { const p = W.plan.ferry(t); if (Math.hypot(p.x - c.x, p.z - c.z) < 36) return true; } return false; }); if (c.length) { const o = c[Math.floor(R() * c.length)], F = W.plan; let d = 1e9, when = 0; for (let t = F.doors; t < F.end; t += .5) { const p = F.ferry(t), e = Math.hypot(p.x - o.x, p.z - o.z); if (e < d) { d = e; when = t; } } B.land = { x: o.x + Math.sin(o.yaw) * 1.6, z: o.z + Math.cos(o.yaw) * 1.6, when: Math.max(F.doors + R() * .8, when - 1.6 + R() * 1.2) }; } }
  // something worth walking to: a gun on the ground, or a chest nobody has opened
  function want(Z) { let best = null, d = f.k ? 14 : 60; for (const o of W.loot.items) if (o.on && o.k !== FLASK && rank(o) > rank(f) + .3) { const e = Math.hypot(o.x - f.pos.x, o.z - f.pos.z); if (e < d && Math.hypot(o.x - Z.x, o.z - Z.z) < Z.r - 3) { d = e; best = { id: o.id, x: o.x, z: o.z, y: o.y }; } } if (f.k < 1 || f.tier < 1) W.loot.chests.forEach((o, c) => { if (o.open) return; const e = Math.hypot(o.x - f.pos.x, o.z - f.pos.z) + (f.k ? 26 : 0); if (e < d && Math.hypot(o.x - Z.x, o.z - Z.z) < Z.r - 3) { d = e; best = { c, x: o.x + Math.sin(o.yaw) * 1.1, z: o.z + Math.cos(o.yaw) * 1.1, y: o.y }; } }); return best; }
  function reach(o, t) { if (Math.hypot(o.x - f.pos.x, o.z - f.pos.z) > 1.7 || Math.abs(o.y - f.pos.y) > 2) { B.lift = 0; if (t > B.repath || !B.path.length || !B.goal || Math.hypot(B.goal[0] - o.x, B.goal[1] - o.z) > .5) go(o.x, o.z, t); return; } B.path = []; if (o.c !== undefined) { if ((B.lift += .2) < .8) return; W.lift(me, o.c); } else if (W.grab(me, o.id)) { B.ammo = gun().mag; B.reload = 0; f.reload = 0; } B.lift = 0; B.repath = 0; }
  function look(t) {                                       // nearest enemy that is really in view
    let best = null, bd = Math.max(40, gun().range); for (const o of W.list) { if (o.team === me.team || !o.f.alive || o.f.fly === FLY.ferry) continue; const dx = o.f.pos.x - f.pos.x, dz = o.f.pos.z - f.pos.z, dy = o.f.pos.y - f.pos.y, d = Math.hypot(dx, dz, dy) * (o === B.foe ? .75 : 1) * (o === B.blame ? .6 : 1); if (d >= bd) continue; if (d > 9 && o !== B.foe && o !== B.blame && Math.abs(turn(f.yaw, Math.atan2(dx, dz))) > 1.35) continue; if (clear(f.pos.x, f.pos.y + (f.crouch ? 1.1 : 1.5), f.pos.z, o.f.pos.x, o.f.pos.y + (o.f.crouch ? .75 : 1.15), o.f.pos.z, W.solids)) { best = o; bd = d; } }
    if (best) { if (best !== B.foe || t - B.saw > 1.5) B.noticed = t; B.foe = best; B.saw = t; B.last = { x: best.f.pos.x, z: best.f.pos.z }; B.inView = true; } else { B.inView = false; if (B.foe && (!B.foe.f.alive || t - B.saw > 5)) B.foe = null; }
  }
  function go(x, z, t) { B.goal = [x, z]; B.path = W.nav.find(f.pos.x, f.pos.z, x, z); B.step = 0; B.repath = t + 2.5 + R() * 1.5; }
  function decide(t) {
    look(t); const Z = W.plan.zone(t), out = Math.hypot(f.pos.x - Z.x, f.pos.z - Z.z) - Z.r, far = Math.hypot(f.pos.x - Z.next.x, f.pos.z - Z.next.z) - Z.next.r; const rush = out > -3 || (far > 0 && (Z.moving || Z.left < 4 + far / 5));
    if (rush && (!B.fleeing || t > B.repath)) { const a = R() * 6.28, d = Z.next.r * .55 * Math.sqrt(R()); go(Z.next.x + Math.cos(a) * d, Z.next.z + Math.sin(a) * d, t); } B.fleeing = rush; if (rush) return;
    if (B.inView) { B.path = []; return; } if (f.sh < 55 && f.tonics > 0 && t - B.saw > 1.6 && f.drink <= 0 && t - (B.hurtAt ?? -9) > 1.6) { f.drink = .0001; f.item = 'tonic'; return; }
    const o = t - B.saw > 2 || !f.k ? want(Z) : null; if (o) return reach(o, t);
    if (B.foe && B.last && t > B.repath) { go(B.last.x + (R() - .5) * 5, B.last.z + (R() - .5) * 5, t); return; }
    if (t < B.repath && B.step < B.path.length) return; if (f.tonics < 3) { let p = null, d = 34; for (const k of W.pickups) if (k.on) { const e = Math.hypot(k.x - f.pos.x, k.z - f.pos.z); if (e < d && Math.hypot(k.x - Z.x, k.z - Z.z) < Z.r - 4) { d = e; p = k; } } if (p) { go(p.x, p.z, t); return; } }
    for (let n = 0; n < 12; n++) { const a = R() * 6.28, d = Math.sqrt(R()) * Math.min(Z.next.r || Z.r, 48), x = Z.next.x + Math.cos(a) * d, z = Z.next.z + Math.sin(a) * d; if (inland(x, z) > 4 && Math.abs(x) < 100 && Math.abs(z) < 100 && W.nav.open(x, z)) { go(x, z, t); return; } } B.repath = t + 1;
  }
  const inp = { f: 0, r: 0, sprint: false, crouch: false, jump: false, slow: false }, steer = (x, z, dt, rate = 7) => { const w = Math.atan2(x - f.pos.x, z - f.pos.z); f.yaw = wrap(f.yaw + clamp(turn(f.yaw, w), -rate * dt, rate * dt)); return Math.abs(turn(f.yaw, w)); };
  return { hurt(by, t) { B.blame = by; B.hurtAt = t; if (!B.inView && by) { B.last = { x: by.f.pos.x, z: by.f.pos.z }; B.foe = by; B.saw = Math.max(B.saw, t - 2); B.repath = 0; } if (f.drink > 0 && f.drink < .5) { f.drink = 0; f.item = 'gun'; } }, state: B,
    update(dt, t) {
      if (f.fly === FLY.ferry) { if (t < B.land.when && t < W.plan.end) return; const p = W.plan.ferry(t); f.pos.x = p.x; f.pos.y = p.y - 1; f.pos.z = p.z; f.yaw = wrap(p.yaw); f.fly = FLY.dive; f.vy = -2; f.vf = 6; f.vr = 0; }
      inp.f = inp.r = 0; inp.sprint = inp.crouch = inp.jump = inp.slow = false;
      if (f.fly) { const d = Math.hypot(B.land.x - f.pos.x, B.land.z - f.pos.z); steer(B.land.x, B.land.z, dt, 3); inp.f = d > 2 ? Math.min(1, d / 6) : 0; f.pitch = d < 12 ? .8 : .1; move(f, inp, dt, W.solids); if (!f.fly) B.repath = 0; return; }
      if ((B.think -= dt) <= 0) { B.think += .2; decide(t); }
      const foe = B.foe, see = B.inView && foe?.f.alive; f.zoom = 0;
      if (f.drink > 0) { f.drink += dt / 2.1; inp.slow = true; if (f.drink >= .84 && !B.sipped) { B.sipped = true; f.tonics--; W.drank(me); } if (f.drink >= 1) { f.drink = 0; f.item = 'gun'; B.sipped = false; } }
      if (B.reload > 0) { B.reload -= dt; f.reload = clamp(1 - B.reload / gun().reload, .01, 1); if (B.reload <= 0) { f.reload = 0; B.ammo = gun().mag; } }
      if (B.step < B.path.length) {                        // follow the path, cutting corners where the ground allows
        while (B.step < B.path.length - 1) { const [x, z] = B.path[B.step], e = Math.hypot(x - f.pos.x, z - f.pos.z), [X, Z] = B.path[B.step + 1]; if (e < .45 || e < 1.6 && W.nav.passable(f.pos.x, f.pos.z, X, Z)) B.step++; else break; } const p = B.path[B.step], d = Math.hypot(p[0] - f.pos.x, p[1] - f.pos.z); if (B.step === B.path.length - 1 && d < .6) B.path = [];
        else if (see && B.fleeing) { const w = Math.atan2(p[0] - f.pos.x, p[1] - f.pos.z), a = steer(foe.f.pos.x, foe.f.pos.z, dt), r = turn(f.yaw, w); inp.f = Math.cos(r); inp.r = -Math.sin(r); void a; } else { const off = steer(p[0], p[1], dt); inp.f = off < 1.2 ? 1 : .2; inp.sprint = off < .5 && f.drink <= 0; f.pitch = lerp(f.pitch, .03, dt * 4); }
        B.stuck += dt; if (B.stuck > .8) { if (Math.hypot(f.pos.x - B.was[0], f.pos.z - B.was[1]) < .5) { inp.jump = true; B.tries = (B.tries ?? 0) + 1; if (B.tries > 1) { B.repath = 0; B.path = []; B.dodge = .6; B.side = -B.side; } } else B.tries = 0; B.stuck = 0; B.was = [f.pos.x, f.pos.z]; }
      }
      if (B.dodge > 0) { B.dodge -= dt; inp.r = B.side; inp.f = -.4; }
      if (see) {
        const dx = foe.f.pos.x - f.pos.x, dz = foe.f.pos.z - f.pos.z, dy = foe.f.pos.y + (foe.f.crouch ? .8 : 1.2) - f.pos.y - 1.45, d = Math.hypot(dx, dz), off = steer(foe.f.pos.x, foe.f.pos.z, dt, lerp(5, 9, skill)); f.pitch = lerp(f.pitch, -Math.atan2(dy, d), Math.min(1, dt * 10));
        if (!B.fleeing) { if ((B.sideT -= dt) <= 0) { B.sideT = .45 + R() * 1.1; B.side = R() < .5 ? -1 : 1; if (R() < .16) B.side = 0; B.crouch = d > 12 && R() < .22; if (R() < .07) inp.jump = true; } inp.r = B.side; inp.f = d > gun().want[1] ? 1 : d < gun().want[0] ? -.8 : 0; if (inp.f === 1 && d > 12 && gun().pellets) inp.sprint = true; inp.crouch = B.crouch; inp.slow = d > 14 && !gun().pellets; f.zoom = inp.slow ? 1 : 0; }
        if ((B.cool -= dt) <= 0 && f.drink <= 0 && !(B.reload > 0) && off < .18 && t - B.noticed > react) {
          const G = gun(); if (B.ammo <= 0) B.reload = G.reload; else if (d > G.range) B.cool = .2; else if (B.burst <= 0) { B.burst = G.auto ? 3 + Math.floor(R() * 4) : G.scope || G.pellets ? 1 : 2 + Math.floor(R() * 3); B.cool = lerp(.95, .45, skill) * (.7 + R() * .6) * (G.scope ? 1.8 : 1); }
          else { B.burst--; B.ammo--; B.cool = G.gap * 1.25; f.shots = f.shots + 1 & 255; const speed = Math.hypot(foe.f.vf, foe.f.vr), miss = hold * (G.scope ? .6 : 1) * (1 + speed * .16 + Math.hypot(f.vf, f.vr) * .07 + (foe.f.air ? .5 : 0)), wide = d * miss, p = clamp(.42 / Math.max(.3, wide), .03, .8), hit = R() < p, w = R(); W.shoot(me, foe, hit, w < .1 ? 0 : w < .75 ? 1 : 2, d, G.pellets ? .35 + R() * .4 : 1); } }
      } else if (f.item === 'gun' && B.ammo < gun().mag * .4 && !(B.reload > 0)) B.reload = gun().reload;
      move(f, inp, dt, W.solids);
    } };
}
