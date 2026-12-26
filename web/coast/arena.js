// A running match on this computer: joins the referee (when we host), the line to the other player, and everything drawn.
// We always move ourselves at once, without asking anyone. Others are shown from what the line last told us (sync.js).
import { keyName } from './settings.js';
import * as T from 'three';
import { height, clamp, lerp, inland } from './land.js';
import { FLY, HP } from './rules.js';
import { GUNS, FLASK, title } from './guns.js';
import { makeLoot, RING } from './loot.js';
import { allGuns } from './rifle.js';
import { makeReferee, roster, pickupSpots } from './referee.js';
import { plan } from './rules.js';
import { Link } from './sync.js';
import { makeRanger, outfit, LOOKS, BOTS } from './ranger.js';
import { form } from './body.js';
import { makeFerry, makeCurtain } from './craft.js';
import { play, wind } from './sound.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), $ = s => document.querySelector(s);
export function makeArena({ scene, cam, solids, nav, fx, pickups, chests, levels, onToast, onHurt }) {
  const ferry = makeFerry(scene), curtain = makeCurtain(scene), pool = new Map(), eyes = new T.Frustum(), M4 = new T.Matrix4(), ball = new T.Sphere(V(), 2.2); let A = null;
  const take = look => { const l = pool.get(look); if (l?.length) return l.pop(); return makeRanger(scene, outfit(look), levels); }, give = (look, r) => { r.root.visible = false; if (!pool.has(look)) pool.set(look, []); pool.get(look).push(r); };
  const name = id => A.list[id]?.name ?? '', feed = (html) => { const e = document.createElement('div'); for (const [t, c] of html) { const b = document.createElement(c ? 'b' : 'span'); b.textContent = t; if (c) b.className = c; e.append(b); } $('#feed').prepend(e); while ($('#feed').children.length > 5) $('#feed').lastChild.remove(); setTimeout(() => e.remove(), 6000); };
  const cls = id => id === A.me ? 'me' : A.list[id].team === A.list[A.me].team ? 'mate' : 'foe';
  let bannerT; const banner = (big, small = '', secs = 2.6) => { const e = $('#banner'); e.querySelector('b').textContent = big; e.querySelector('span').textContent = small; e.classList.add('on'); clearTimeout(bannerT); bannerT = setTimeout(() => e.classList.remove('on'), secs * 1000); };

  // what the referee (here or across the line) says
  function heard(e) {
    if (!A) return; const [k, a, b, c, d, w] = e, P = A.P;
    if (k === 'hurt') { if (a === A.me) { onHurt(b, c >= 0 ? A.views[c]?.s.pos ?? null : null); play.ouch(); } }
    else if (k === 'down') { const v = A.list[a], x = v.f; v.place = c; A.gone.add(a); const at = a === A.me ? P.pos : A.views[a].s.pos, look = outfit(v.look); fx.burst(V(at.x, at.y, at.z), look.coat ?? '#1fa3a6', look.scarf ?? '#ff5a3c'); feed(b >= 0 ? [[name(b), cls(b)], [d ? ' headshot ' : ' took out '], [name(a), cls(a)], ...(GUNS[w] ? [[` with ${GUNS[w].name}`]] : [])] : [[name(a), cls(a)], [' was lost to the storm']]); x.alive = false;
      if (b === A.me) { A.outs++; play.out(); banner(`You took out ${name(a)}`, '', 1.8); } if (a === A.me) { P.alive = false; P.fly = 0; P.hp = 0; P.sh = 0; A.killer = b; A.outT = A.t; play.gone(); const mate = A.list.find(o => o.team === v.team && o.id !== a && !A.gone.has(o.id)); banner('You are out', b >= 0 ? `by ${name(b)}` : 'lost to the storm', 3); if (!mate) finish(false, c); } else if (cls(a) === 'mate' && !P.alive) finish(false, c); }
    else if (k === 'drop') { const p = A.pickups[a]; if (p) { p.x = b; p.z = c; p.y = Math.max(0, height(b, c)); p.on = true; } }
    else if (k === 'got') { if (a === A.me) { const more = P.tonics < 4; if (more) P.tonics++; P.rounds(); play.pick(); onToast(more ? 'Stormglass and ammo' : 'Ammo'); } }
    else if (k === 'open') { const o = A.loot.chests[a]; A.loot.open(a); const d = o ? Math.hypot(o.x - P.pos.x, o.z - P.pos.z) : 99; if (d < 30) play.chest(1 - d / 30); if (d < 60) fx.shield({ clone: () => V(o.x, o.y, o.z) }); }
    else if (k === 'took') { const o = A.loot.items[a]; A.loot.take(a); if (o && b === A.me) P.give(o, a < RING); }
    else if (k === 'item') { if (!A.host) A.loot.drop(b, c, d, w, e[6], a); } else if (k === 'loot') A.loot.restore([a, b]);
    else if (k === 'over') { A.over = true; if (A.list[A.me].team === a) finish(true, 1); else if (!A.done) finish(false, A.list[A.me].place ?? 2); }
    else if (k === 'start') { A.go = true; } else if (k === 'aim') { const v = A.views[a]; if (v) v.aim = [b, c]; }
  }
  function finish(won, place) { if (A.done) return; A.done = true; setTimeout(() => { if (!A) return; const e = $('#result'); e.querySelector('h2').textContent = won ? 'Last ones standing'.replace('ones', A.list.filter(o => o.team === A.list[A.me].team).length > 1 ? 'ones' : 'one') : `Finished ${place}${['th', 'st', 'nd', 'rd'][place % 100 > 10 && place % 100 < 14 ? 0 : place % 10] ?? 'th'}`; const n = A.outs; e.querySelector('p').textContent = `${n === 0 ? 'No one' : n} taken out by you, out of ${A.list.length - 1} others.`; e.hidden = false; $('#again').hidden = !A.solo; if (won) play.win(); document.body.classList.add('finished'); onToast(''); A.free?.(); }, won ? 1600 : 2600); }

  function start(setup, P, wire, free) {
    stop(); const host = setup.me === 0; A = { ...setup, P, free, host, me: setup.me, t: -1, outs: 0, gone: new Set(), views: [], done: false, over: false, waited: 0, solo: !!setup.solo, shotN: 0, adopt: !!setup.resume };
    if (host) { A.ref = makeReferee(setup, { solids, nav, tell: (...e) => { if (e[0] !== 'aim') A.link?.event(...e); heard(e); } }); A.list = A.ref.list; A.plan = A.ref.plan; A.pickups = A.ref.pickups; A.loot = A.ref.loot; } else { A.loot = makeLoot(setup.seed, solids); A.list = roster(setup); A.plan = plan(setup.seed); A.pickups = pickupSpots(setup.seed, solids); }
    const f = A.list[A.me].f; Object.assign(P, { fly: FLY.ferry, vy: 0, vf: 0, vr: 0, hp: HP, sh: 50, tonics: 1, alive: true, item: 'gun', reload: 0, drink: 0, quick: false, air: false, shots: 0, hurt: 0, pitch: .12, zoom: 0 }); P.kit(0); P.yaw = A.plan.ferry(0).yaw; if (host) { A.list[A.me].f = P; P.id = A.me; }
    A.views = A.list.map(e => { if (e.id === A.me) return null; const r = take(e.look), s = { pos: V(0, -50, 0), yaw: 0, pitch: 0, vf: 0, vr: 0, sprint: false, crouch: false, air: false, fly: 1, item: 'gun', drink: 0, reload: 0, tonics: 1, zoom: 0, lag: e.id * 3.7 }; return { e, r, s, shots: null, off: V(), last: null, acc: 0, n: e.id }; });
    for (const id of ['#result', '#swim']) { const e = $(id); if (e) e.hidden = true; } $('#feed').textContent = ''; document.body.classList.add('match'); document.body.classList.remove('finished'); $('#mate').hidden = true; if (wire) join(wire); if (A.solo) { A.t = 0; A.go = true; } void f; return A;
  }
  function join(wire) { if (!A || A.solo) return; const now = () => performance.now(); A.link = new Link({ now, send: b => wire.send(b), onEvent: e => { if (!A) return; if (A.host) { const peer = 1; if (e[0] === 'here') { if (!A.go) begin(); else A.link.event('start'); if (A.go) A.pickups.forEach((p, i) => { if (i >= 22 && p.on) A.link.event('drop', i, p.x, p.z); }); if (A.go) { A.link.event('loot', ...A.loot.state()); for (const o of A.loot.items) if (o.id >= RING && o.on) A.link.event('item', o.id, o.k, o.tier, o.ammo, o.x, o.z); } if (A.go) A.list.forEach(o => { if (!o.f.alive) A.link.event('was', o.id, o.place); }); } else if (e[0] === 'hit') A.ref.claim(peer, e[1], e[2], e[3], e[4], e[5], e[6], e[7], e[8], e[9]); else if (e[0] === 'lift') A.ref.lift(A.list[peer], e[1]); else if (e[0] === 'grab') A.ref.grab(A.list[peer], e[1]); else if (e[0] === 'leave') A.ref.leave(A.list[peer], e[1], e[2], e[3]); else if (e[0] === 'drank') { const o = A.list[peer]; if (o.f.alive) A.ref.shield(o); } } else if (e[0] === 'was') { A.gone.add(e[1]); A.list[e[1]].f.alive = false; A.list[e[1]].place = e[2]; } else heard(e); } }); wire.onData = b => A?.link?.receive(b); if (!A.host) A.link.event('here'); A.lost = 0; }
  function begin() { A.go = true; A.t = 0; A.link?.event('start'); }
  function stop() { if (!A) return; for (const v of A.views) if (v) give(v.e.look, v.r); ferry.group.visible = false; curtain.set(null); pickups.reset(); wind(0); document.body.classList.remove('match', 'finished', 'outside', 'out', 'riding'); $('#result').hidden = true; $('#mate').hidden = true; $('#banner').classList.remove('on'); $('#hint').textContent = ''; A = null; }

  // one of the others, this frame
  const HEADQ = V(), a1 = V();
  function show(v, dt) {
    const e = v.e, s = v.s, mine = A.host && !e.human; let q; if (mine) { q = e.f; } else { q = A.link?.track.at(e.id); if (!q) { v.r.root.visible = false; return; } }
    const alive = !A.gone.has(e.id), riding = q.fly === FLY.ferry; if (!alive) { v.r.root.visible = false; return; }
    if (riding) { if (A.t > A.plan.end + 3) { v.r.root.visible = false; return; } ferry.seat(e.id, s.pos); s.yaw = A.plan.ferry(0).yaw + Math.sin(e.id * 2.3) * .5; s.vf = s.vr = 0; s.air = false; s.fly = 0; s.pitch = 0; s.riding = true; v.last = null; }
    else {
      const x = mine ? q.pos.x : q.x, y = mine ? q.pos.y : q.y, z = mine ? q.pos.z : q.z; if (!mine) { if (v.last && v.guess && !q.guess) { const dx = v.last.x - x + q.vx * dt, dz = v.last.z - z + q.vz * dt; if (Math.hypot(dx, dz) < 3) { v.off.x += dx; v.off.z += dz; } } v.guess = q.guess; v.last = { x, z }; v.off.multiplyScalar(Math.exp(-dt * 14)); } if (s.riding) { s.riding = false; v.off.set(0, 0, 0); }
      s.pos.set(x + v.off.x, y, z + v.off.z); s.yaw = q.yaw; s.pitch = q.pitch; s.vf = q.vf; s.vr = q.vr; s.sprint = q.sprint; s.crouch = q.crouch; s.air = q.air; s.fly = q.fly; s.item = q.item; s.k = q.k; s.tier = q.tier; s.zoom = q.zoom; s.tonics = q.tonics;
      if (mine) { s.drink = q.drink; s.reload = q.reload; } else { s.drink = q.drinking ? Math.min(.99, s.drink + dt / 2.1) : 0; s.reload = q.reloading ? Math.min(.99, s.reload + dt / GUNS[q.k].reload) : 0; }
    }
    // draw only what can be seen, and spend less on what is small
    const d = cam.position.distanceTo(s.pos), zoom = 62 / cam.fov, size = d / zoom; ball.center.copy(s.pos); ball.center.y += 1.2; ball.radius = s.fly === 3 ? 3.4 : 1.7; const seen = eyes.intersectsSphere(ball), near = d < 14; v.r.root.visible = seen || near; v.acc += dt; v.d = d; v.seen = seen;
    if (v.r.root.visible) { const want = size < 7 ? 0 : size < 20 ? 1 : size < 45 ? 2 : 3, cur = v.r.body.level; if (want > cur || size < [0, 6, 18, 41][cur]) v.r.body.detail(want); if (size < 32 || (A.frame + v.n) % (size < 70 ? 2 : 3) === 0) { v.r.update(Math.min(v.acc, .1), s); v.acc = 0; } A.drawn++; } 
    const n = q.shots; if (v.shots === null) v.shots = n; let more = (n - v.shots) & 255; v.shots = n; if (more > 0 && more < 20) { more = Math.min(more, 2); v.r.fire(); const vol = clamp(1.15 - d / 95, 0, .85) ** 1.5; const G = GUNS[s.k ?? 0]; if (vol > .02) play.shot(vol, s.k ?? 0); if (G.pellets) more = 4; if (d < 120) for (let i = 0; i < more; i++) { const from = seen ? v.r.gun.userData.tip.getWorldPosition(V()) : V(s.pos.x, s.pos.y + 1.4, s.pos.z), w = .012 + (G.pellets ? .09 : 0), yaw = s.yaw + (Math.random() - .5) * w, pi = s.pitch + (Math.random() - .5) * w, dir = V(Math.sin(yaw) * Math.cos(pi), -Math.sin(pi), Math.cos(yaw) * Math.cos(pi)); let end; const hit = v.aim; if (mine && hit) { const t = hit[0] === A.me ? A.P.pos : A.views[hit[0]]?.s.pos; if (t) { end = V(t.x, t.y + 1.1, t.z); if (!hit[1]) end.add(V((Math.random() - .5) * 1.6, Math.random() * .9 - .1, (Math.random() - .5) * 1.6)); dir.copy(end).sub(from).normalize(); if (G.pellets) end.add(V((Math.random() - .5) * .9, (Math.random() - .5) * .9, (Math.random() - .5) * .9)); if (!hit[1]) end.addScaledVector(dir, 8); } } end ??= ground(from, dir); fx.shot(from, dir, end, d); if (!hit?.[1] || !mine) if (end.distanceTo(cam.position) < 45) fx.hit(end, V(0, 1, 0), 'sand'); } v.aim = null; }
  }
  const ground = (o, d) => { for (let t = 1; t < 110; t += 1 + t * .04) { const x = o.x + d.x * t, z = o.z + d.z * t; if (o.y + d.y * t < height(x, z)) return V(x, Math.max(0, height(x, z)), z); } return o.clone().addScaledVector(d, 110); };

  // Everything a match shows for the first time is shaped and sent to the graphics card while the page loads, so nothing stutters later.
  function warm(draw) {
    levels.forEach(form); allGuns(); const all = [...BOTS.map((_, i) => 'bot' + i), ...Object.keys(LOOKS)].map((look, i) => [look, take(look).ready(), i]), d = cam.getWorldDirection(V()), s = { pos: V(), yaw: 0, pitch: 0, vf: 0, vr: 0, fly: 3, item: 'gun', drink: 0, reload: 0, tonics: 1, zoom: 0 };
    ferry.group.visible = true; ferry.group.position.copy(cam.position).addScaledVector(d, 14); curtain.set({ x: cam.position.x, z: cam.position.z, r: 20 });
    for (let l = 0; l < levels.length; l++) { for (const [, r, i] of all) { s.pos.copy(cam.position).addScaledVector(d, 6); s.pos.x += i * .1; r.root.visible = true; r.body.detail(l); r.update(.016, s); } draw(); }
    for (const [look, r] of all) { r.body.detail(0); give(look, r); } ferry.group.visible = false; curtain.set(null);
  }
  return { warm, get on() { return !!A; }, get state() { return A; }, ferry, start, stop, join, begin, banner,
    // our own bullet: which of the others does the ray meet first? Heads are balls, bodies are capsules, exactly where they are drawn.
    ray(o, d, far) { let best = null; for (const v of A.views) { if (!v || A.gone.has(v.e.id) || v.e.team === A.list[A.me].team || v.s.riding) continue; const s = v.s, rx = s.pos.x - o.x, rz = s.pos.z - o.z, along = rx * d.x + (s.pos.y + 1 - o.y) * d.y + rz * d.z; if (along < 0 || along > far + 2) continue; const drawn = v.r.root.visible && v.r.head; HEADQ.copy(drawn && v.d < 32 ? v.r.head() : a1.set(s.pos.x + Math.sin(s.yaw) * (s.crouch ? .22 : .08), s.pos.y + (s.crouch ? 1.30 : 1.62), s.pos.z + Math.cos(s.yaw) * (s.crouch ? .22 : .08)));
        const ball = (cx, cy, cz, r) => { const x = o.x - cx, y = o.y - cy, z = o.z - cz, b = x * d.x + y * d.y + z * d.z, c = x * x + y * y + z * z - r * r, q = b * b - c; return q < 0 ? Infinity : -b - Math.sqrt(q); }; let t = ball(HEADQ.x, HEADQ.y, HEADQ.z, .20), zone = 0; const top = s.crouch ? .95 : 1.32; for (let k = 0; k <= 5; k++) { const u = ball(s.pos.x, s.pos.y + .25 + (top - .25) * k / 5, s.pos.z, .27); if (u < t - .02) { t = u; zone = o.y + d.y * u < s.pos.y + (s.crouch ? .42 : .80) && !s.fly ? 2 : 1; } } if (t > 0 && t < far && (!best || t < best.d)) best = { d: t, id: v.e.id, zone }; } return best; },
    // our bullets landed: h = { id, zones: [head, body, legs], p: where, dist }
    hit(h, k, tier) { if (A.host) return A.ref.claim(A.me, h.id, h.zones, null, 0, 0, 0, k, tier, h.dist); const L = A.link; if (!L) return false; L.event('hit', h.id, h.zones, Math.round(L.track.head), +h.p.x.toFixed(2), +h.p.y.toFixed(2), +h.p.z.toFixed(2), k, tier, +h.dist.toFixed(1)); return true; },
    lift(c) { if (A.host) A.ref.lift(A.list[A.me], c); else A.link?.event('lift', c); }, grab(id) { if (A.host) A.ref.grab(A.list[A.me], id); else A.link?.event('grab', id); }, putDown(k, tier, ammo) { if (A.host) A.ref.leave(A.list[A.me], k, tier, ammo); else A.link?.event('leave', k, tier, ammo); },
    drank() { if (A.host) A.ref.shield(A.list[A.me]); else A.link?.event('drank'); },
    update(dt) {
      if (!A) return; const P = A.P, L = A.link; A.frame = (A.frame ?? 0) + 1; A.drawn = 0;
      if (A.host) { if (!A.go) { A.waited += dt; if (A.waited > 9) begin(); } else { if (L) A.ref.stamp = L.now() - L.zero; for (let left = dt; left > 0; left -= .034) A.ref.step(Math.min(.034, left)); A.t = A.ref.t; } }
      else if (L && A.go && L.track.newest) { const n = L.track.newest, t = n.clock + Math.max(0, L.there() - n.t) / 1000; A.t = A.t < 0 || Math.abs(t - A.t) > .4 ? t : A.t + dt + clamp(t - A.t - dt, -dt * .1, dt * .1); }
      const t = Math.max(0, A.t); if (L) {
        L.track.advance(L.now(), dt); const N = L.track.newest, quiet = N ? L.now() - L.gotAt : 0; if (A.host) { const o = A.list[1], n = N?.ents.get(1); if (n && o.f.alive) { Object.assign(o.f.pos, { x: n.x, y: n.y, z: n.z }); const { vf, vr, yaw, pitch, crouch, air, fly, tonics, k, tier } = n; Object.assign(o.f, { vf, vr, yaw, pitch, crouch, air, fly, tonics, k, tier }); if (quiet > 1500) o.f.vf = o.f.vr = 0; if (quiet > 45000) A.ref.out(1); } }
        else if (N) { const n = N.ents.get(A.me); if (n) { if (A.adopt) { A.adopt = false; if (n.fly !== FLY.ferry) { P.pos.set(n.x, n.y, n.z); P.fly = n.fly; P.tonics = n.tonics; } P.recall(A.seed); if (!n.alive) P.alive = false; } if (P.alive) { P.hp = n.hp; P.sh = n.sh; } } A.pickups.forEach((p, i) => p.on = !!(N.mask >>> i & 1)); } A.quiet = quiet;
        A.sendT = (A.sendT ?? 0) + dt; if (A.sendT >= 1 / 62) { A.sendT = Math.min(A.sendT - 1 / 62, 1 / 62); if (A.host) L.send(A.list.map(e => e.f), A.ref.mask, L.now(), Math.max(0, A.t)); else { P.id = A.me; L.send(A.adopt ? [] : [P]); } }
      }
      const F = A.plan.ferry(t); ferry.place(F, t); ferry.group.updateMatrixWorld(true); if (P.fly === FLY.ferry && P.alive) { ferry.seat(A.me, P.pos); P.vf = P.vr = 0; P.air = false; }
      cam.updateMatrixWorld(); eyes.setFromProjectionMatrix(M4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const v of A.views) if (v) show(v, dt);
      const Z = A.plan.zone(t); A.zone = Z; curtain.set(t > A.plan.end - 4 ? Z : null); pickups.show(A.pickups, P.alive ? P.pos : cam.position); chests.update(dt, A.loot, P.alive ? P.pos : cam.position); const outside = P.alive && !P.fly && Math.hypot(P.pos.x - Z.x, P.pos.z - Z.z) > Z.r; document.body.classList.toggle('outside', outside); document.body.classList.toggle('out', !P.alive); document.body.classList.toggle('riding', P.fly > 0 && P.alive);
      const mate = A.views.find(v => v && v.e.team === A.list[A.me].team), tag = $('#mate'); if (mate && !A.gone.has(mate.e.id) && P.alive) { a1.copy(mate.s.pos); a1.y += 2.15; const d = Math.round(a1.distanceTo(cam.position)); a1.project(cam); const on = a1.z < 1 && Math.abs(a1.x) < 1 && Math.abs(a1.y) < 1; tag.hidden = !on; if (on) { tag.style.transform = `translate(${((a1.x * .5 + .5) * innerWidth).toFixed(1)}px,${((-a1.y * .5 + .5) * innerHeight).toFixed(1)}px) translate(-50%,-100%)`; const s = d > 12 ? `${mate.e.name}  ${d} m` : mate.e.name; if (tag.textContent !== s) tag.textContent = s; } } else tag.hidden = true;
      const hint = !A.go && A.host || A.t < 0 ? 'Waiting for your friend' : P.fly === FLY.ferry ? t < A.plan.doors ? 'Hold on' : keyName('Space') + ' to jump' : P.fly === FLY.dive ? keyName('Space') + ' opens your kite' : A.quiet > 1500 && !A.solo ? 'The connection is quiet' : !P.alive ? '' : outside ? 'You are in the storm' : ''; if ($('#hint').textContent !== hint) $('#hint').textContent = hint;
      wind(P.fly === FLY.dive ? .9 : P.fly === FLY.glide ? .4 : P.fly === FLY.ferry ? .18 : 0, P.fly === FLY.ferry ? 1 : clamp(1 - V(F.x, F.y, F.z).distanceTo(P.pos) / 90) * (F.gone ? 0 : 1));
    },
    // before we move: leaving the ferry
    leap(jump) { const P = A.P, t = Math.max(0, A.t); if (P.fly !== FLY.ferry || t < A.plan.doors || (!jump && t < A.plan.end)) return false; const p = A.plan.ferry(t); P.pos.y -= 1.6; P.fly = FLY.dive; P.vy = -3; P.vf = 8; P.vr = 0; void p; play.kite(); return true; },
    get left() { return A.list.length - A.gone.size; }, get watching() { const mate = A.views.find(v => v && v.e.team === A.list[A.me].team && !A.gone.has(v.e.id)); const k = mate ?? (A.killer >= 0 && !A.gone.has(A.killer) ? A.views[A.killer] : null) ?? A.views.find(v => v && !A.gone.has(v.e.id)); return k ?? null; } };
}
