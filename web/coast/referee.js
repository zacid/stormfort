// The match itself: who is alive, who hit whom, pickups, storm, winner. Runs on one computer only, the host's, and draws nothing.
import { height, rng, inland, water } from './land.js';
import { plan, fighter, clear, FLY, HP } from './rules.js';
import { GUNS, FLASK, damage as worth } from './guns.js';
import { makeLoot, RING, REACH } from './loot.js';
import { makeBot, LEVELS } from './bots.js';
import { struck, spread, scatter } from './aim.js';
const NAMES = ['Squall', 'Basalt', 'Kelp', 'Ember', 'Marlin', 'Tansy', 'Slate', 'Rook', 'Wren', 'Pike', 'Juno', 'Cobb', 'Dune', 'Fern', 'Cinder', 'Harpoon', 'Brine', 'Otter', 'Gale', 'Flint', 'Moss', 'Heron', 'Sable', 'Teak', 'Pebble', 'Thorn', 'Cove', 'Rust', 'Skerry', 'Quill', 'Birch', 'Comet', 'Ridge', 'Tarn', 'Briar', 'Lark', 'Shale', 'Drift', 'Onyx', 'Maple'];
export const BASE = 22, DROPS = 10;                        // pickups: fixed places, then a ring of places for what the fallen leave behind
const FIRST = [[12.6, 3.2], [2.6, -17.6], [-7.4, -17.5], [10.2, -24.5], [-19, -8], [14, -42]];
export function pickupSpots(seed, solids) { const R = rng(seed ^ 0x5bd1), out = [...FIRST]; for (let i = 0; i < 4000 && out.length < BASE; i++) { const x = -92 + R() * 106, z = -92 + R() * 184; if (inland(x, z) < 4 || water(x, z) > -9 || Math.abs(height(x + 1, z) - height(x - 1, z)) + Math.abs(height(x, z + 1) - height(x, z - 1)) > 1.2 || out.some(o => Math.hypot(o[0] - x, o[1] - z) < 19) || solids.some(s => Math.hypot(s.x - x, s.z - z) < s.r + 1.2)) continue; out.push([x, z]); } return out.map(([x, z]) => ({ x, z, y: height(x, z), on: true })).concat(Array.from({ length: BASE + DROPS - out.length }, () => ({ x: 0, y: -50, z: 0, on: false }))); }
export function roster({ seed, bots, mode, humans }) {     // the same list on both computers: people first, then bots
  const R = rng(seed ^ 0x77), names = [...NAMES].sort(() => R() - .5), duo = mode === 'together' && humans.length > 1; const list = humans.map((h, i) => ({ id: i, name: h.name || 'Ranger', look: h.look, team: duo ? 0 : i, human: true }));
  for (let i = 0; i < bots; i++) list.push({ id: humans.length + i, name: names[i % names.length], look: 'bot' + Math.floor(R() * 8), team: duo ? 1 + (i >> 1) : humans.length + i, human: false }); return list.map(e => ({ ...e, f: fighter({ id: e.id, fly: FLY.ferry, sh: 50 }) }));
}
export function makeReferee(setup, { solids, nav, tell }) {
  const list = roster(setup), P = plan(setup.seed), R = rng(setup.seed ^ 0x1234), pickups = pickupSpots(setup.seed, solids), history = [], loot = makeLoot(setup.seed, solids); let t = 0, stamp = 0, over = false, drop = 0, lastHurt = 0;
  const W = { solids, nav, plan: P, list, pickups, loot, R, drank: e => shield(e), lift: (e, c) => lift(e, c), grab: (e, id) => grab(e, id), fire: (e, yaw, pitch) => fire(e, yaw, pitch) }, level = LEVELS[setup.skill] ?? LEVELS.normal, bots = list.filter(e => !e.human).map(e => { const b = makeBot(e, W, level.skill[0] + R() * (level.skill[1] - level.skill[0])); e.bot = b; return [e, b]; });
  // a bot pulls the trigger: real bullets along the line of its gun, stopped by hills, trunks and walls, and by whoever is first in the way
  // (among themselves bots hurt each other less, least of all early on, so that a match has time to grow)
  function fire(e, yaw, pitch) {
    const f = e.f, g = GUNS[f.k], o = { x: f.pos.x, y: f.pos.y + (f.crouch ? 1.1 : 1.5), z: f.pos.z }, cone = spread(f.k, f), hurt = new Map(), seen = new Map(), lines = [], spin = R() * 6.28;
    for (let n = 0; n < (g.pellets ?? 1); n++) { const [a, w] = scatter(f.k, n, spin, R), y = yaw + Math.cos(a) * w * cone, p = pitch + Math.sin(a) * w * cone, d = { x: Math.sin(y) * Math.cos(p), y: -Math.sin(p), z: Math.cos(y) * Math.cos(p) }; let who = null, best = null;
      for (const v of list) { if (v.team === e.team || !v.f.alive || v.f.fly === FLY.ferry) continue; const h = struck(o, d, best?.d ?? 120, v.f); if (h) { best = h; who = v; } }
      if (who) { if (!seen.has(who)) { const l = Math.max(0, best.d - .35); seen.set(who, clear(o.x, o.y, o.z, o.x + d.x * l, o.y + d.y * l, o.z + d.z * l, solids)); } if (seen.get(who)) { const h = hurt.get(who) ?? hurt.set(who, { sum: 0, head: false }).get(who); h.sum += worth(f.k, f.tier, best.zone, best.d); h.head ||= best.zone === 0; } else who = null; }
      if (lines.length < 5) lines.push(d.x, d.y, d.z, who ? best.d : 0); }
    e.fired = (e.fired ?? 0) + 1; if (hurt.size) e.struck = (e.struck ?? 0) + 1; tell('aim', e.id, lines); for (const [v, h] of hurt) damage(v, h.sum * (v.human ? level.harm : t < 60 ? .13 : t < 130 ? .18 : .27), e, h.head); loud(e);
  }
  let loudT = 0; const loud = e => { if (t < loudT) return; loudT = t + .15; for (const [b, x] of bots) if (b !== e && b.f.alive && !b.f.fly) x.heard(e, t); };
  // chests and guns: first come, first served, and it is the referee's clock that says who was first
  const near = (e, o) => Math.hypot(e.f.pos.x - o.x, e.f.pos.z - o.z) < REACH + 1.4 && Math.abs(e.f.pos.y - o.y) < 2.6;
  function lift(e, c) { const o = loot.chests[c]; if (!o || !e.f.alive || e.f.fly || !near(e, o) || !loot.open(c)) return false; tell('open', c, e.id); return true; }
  function grab(e, id) { const o = loot.items[id]; if (!o?.on || !e.f.alive || e.f.fly || !near(e, o)) return false; loot.take(id); if (!e.human && o.k !== FLASK) { const old = e.bot.state.take(o.k, o.tier); if (old) leave(e, old.k, old.tier, old.ammo); } tell('took', id, e.id); return true; }
  function leave(e, k, tier, ammo) { if (!GUNS[k] || k === 0) return; const a = R() * 6.28, id = loot.drop(k, Math.min(2, tier | 0), Math.max(0, Math.min(GUNS[k].mag, ammo | 0)), e.f.pos.x + Math.sin(a) * .7, e.f.pos.z + Math.cos(a) * .7), o = loot.items[id]; tell('item', id, o.k, o.tier, o.ammo, +o.x.toFixed(2), +o.z.toFixed(2)); }
  const standing = e => list.find(o => o.human && o !== e && o.team === e.team && o.f.alive && !o.f.down && o.f.fly !== FLY.ferry);
  const shield = e => { e.f.sh = Math.min(100, e.f.sh + 50); };
  function damage(e, n, by, head) {
    const f = e.f; if (!f.alive || over || f.fly === FLY.ferry) return; const a = Math.min(f.sh, n); f.sh -= a; f.hp -= n - a; e.bot?.hurt(by, t); if (by || t - lastHurt > .9 || f.hp <= 0) { if (e.human) tell('hurt', e.id, n, by?.id ?? -1); }
    if (f.hp > 0) return;
    // two people together: the first fall is not the end. You crawl, and your friend can help you up.
    if (e.human && !f.down && standing(e)) { Object.assign(f, { down: true, hp: 100, sh: 0, drink: 0, reload: 0 }); e.help = 0; e.downBy = by; tell('knock', e.id, by?.id ?? -1); return; }
    if (f.down) { by ??= e.downBy; f.down = false; } f.hp = 0; f.alive = false; f.vf = f.vr = 0; const teams = new Set(list.filter(o => o.f.alive).map(o => o.team)); e.place = teams.size + (teams.has(e.team) ? 0 : 1); if (by) { by.outs = (by.outs ?? 0) + 1; if (by.human && by.f.alive && !by.f.down) { const h = Math.min(25, 100 - by.f.hp); by.f.hp += h; by.f.sh = Math.min(100, by.f.sh + 25 - h); } } tell('down', e.id, by?.id ?? -1, e.place, head ? 1 : 0, by ? by.f.k : -1); if (f.k) leave(e, f.k, f.tier, GUNS[f.k].mag); { const o = e.bag?.(); if (o?.k) leave(e, o.k, o.tier, GUNS[o.k].mag); }
    if (f.tonics > 0 || e.human || R() < .6) { const i = BASE + drop++ % DROPS, k = pickups[i]; k.x = f.pos.x; k.z = f.pos.z; k.y = Math.max(0, height(k.x, k.z)); k.on = true; tell('drop', i, +k.x.toFixed(2), +k.z.toFixed(2)); }
    if (teams.size <= 1) { over = true; tell('over', [...teams][0] ?? e.team); }
  }
  return { list, plan: P, pickups, history, damage, shield, get t() { return t; }, set t(v) { t = v; }, get over() { return over; }, set stamp(v) { if (v < stamp) history.length = 0; stamp = v; },   // stamp: the same moment on the line's clock
    get mask() { let m = 0; pickups.forEach((k, i) => { if (k.on) m |= 1 << i; }); return m >>> 0; }, get left() { return list.reduce((n, e) => n + (e.f.alive ? 1 : 0), 0); },
    // a person's shot, judged on their own screen. Checked here against where the target was at the moment they were looking at.
    // zones: how many bullets went to the head, body and legs. A pump gun lands several at once.
    claim(by, id, zones, moment, x, y, z, k, tier, dist) {
      const e = list[id], b = list[by], g = GUNS[k]; if (!e || !b || !g || !(tier in [0, 0, 0]) || !b.f.alive && t - (b.outAt ?? 0) > .5 || b.f.down || e.team === b.team) return false; const n = zones.reduce((a, v) => a + (v | 0), 0); if (n < 1 || n > (g.pellets ?? 1) || zones.some(v => !(v >= 0))) return false;
      if (t - (b.shotT ?? -9) < g.gap * .5 && (b.quick = (b.quick ?? 0) + 1) > (g.auto ? 6 : 2)) return false; if (t - (b.shotT ?? -9) >= g.gap * .5) b.quick = 0; b.shotT = t; loud(b);
      if (moment !== null) { const h = history.reduce((a, c) => !a || Math.abs(c.m - moment) < Math.abs(a.m - moment) ? c : a, null); if (!h || Math.abs(h.m - moment) > 120) return false; const p = h.at, o = id * 3; if (Math.hypot(p[o] - x, p[o + 2] - z) > 1.3 || y < p[o + 1] - .6 || y > p[o + 1] + 2.6) return false; const real = Math.hypot(p[o] - b.f.pos.x, p[o + 2] - b.f.pos.z); dist = Math.max(dist, real - 3); }
      damage(e, zones.reduce((a, v, zone) => a + v * worth(k, tier, zone, dist), 0), b, zones[0] > 0); return true; },
    loot, lift, grab, leave,
    out(id) { const e = list[id]; if (e?.f.alive) { const f = e.f; f.fly = 0; f.sh = 0; damage(e, 999, null); } },
    step(dt) {
      t += dt; if (over) return; const Z = P.zone(t); for (const [e, b] of bots) if (e.f.alive) b.update(dt, t);
      if (t - lastHurt >= 1) { lastHurt = t; for (const e of list) if (e.f.alive && !e.f.fly && Math.hypot(e.f.pos.x - Z.x, e.f.pos.z - Z.z) > Z.r) damage(e, Z.dmg, null); }
      for (const e of list) if (e.f.down && e.f.alive) { const o = standing(e); if (!o) { damage(e, 9999, null); continue; } const close = o.helping && Math.hypot(o.f.pos.x - e.f.pos.x, o.f.pos.z - e.f.pos.z) < 2.6 && Math.abs(o.f.pos.y - e.f.pos.y) < 2; e.help = close ? e.help + dt / 3.5 : 0; if (e.help >= 1) { e.f.down = false; e.f.hp = 30; o.helping = false; tell('up', e.id, o.id); } else if (!close && (e.f.hp -= dt * 2.6) <= 0) damage(e, 9999, null); }
      for (let i = 0; i < pickups.length; i++) { const k = pickups[i]; if (k.on) for (const e of list) { const f = e.f; if (!f.alive || f.down || f.fly || Math.abs(f.pos.x - k.x) > 1.05 || Math.abs(f.pos.z - k.z) > 1.05 || Math.abs(f.pos.y - k.y) > 1.6 || (!e.human && f.tonics >= 4)) continue; k.on = false; if (!e.human) f.tonics++; tell('got', e.id, i); break; } }
      const at = new Float32Array(list.length * 3); list.forEach((e, i) => { at[i * 3] = e.f.pos.x; at[i * 3 + 1] = e.f.pos.y; at[i * 3 + 2] = e.f.pos.z; }); for (const o of loot.items) if (o.on && o.k === FLASK) for (const e of list) if (e.f.alive && !e.f.fly && e.f.tonics < 4 && Math.abs(e.f.pos.x - o.x) < 1.05 && Math.abs(e.f.pos.z - o.z) < 1.05 && Math.abs(e.f.pos.y - o.y) < 1.6 && grab(e, o.id)) { if (!e.human) e.f.tonics++; break; }
      history.push({ t, m: stamp, at }); while (history[0].t < t - 1.2) history.shift();
    } };
}
