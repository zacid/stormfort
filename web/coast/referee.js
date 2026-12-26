// The match itself: who is alive, who hit whom, pickups, storm, winner. Runs on one computer only, the host's, and draws nothing.
import { height, rng, inland, water } from './land.js';
import { plan, fighter, FLY, HP } from './rules.js';
import { GUNS, FLASK, damage as worth } from './guns.js';
import { makeLoot, RING, REACH } from './loot.js';
import { makeBot } from './bots.js';
const NAMES = ['Squall', 'Basalt', 'Kelp', 'Ember', 'Marlin', 'Tansy', 'Slate', 'Rook', 'Wren', 'Pike', 'Juno', 'Cobb', 'Dune', 'Fern', 'Cinder', 'Harpoon', 'Brine', 'Otter'];
export const BASE = 22, DROPS = 10;                        // pickups: fixed places, then a ring of places for what the fallen leave behind
const FIRST = [[12.6, 3.2], [2.6, -17.6], [-7.4, -17.5], [10.2, -24.5], [-19, -8], [14, -42]];
export function pickupSpots(seed, solids) { const R = rng(seed ^ 0x5bd1), out = [...FIRST]; for (let i = 0; i < 4000 && out.length < BASE; i++) { const x = -92 + R() * 106, z = -92 + R() * 184; if (inland(x, z) < 4 || water(x, z) > -9 || Math.abs(height(x + 1, z) - height(x - 1, z)) + Math.abs(height(x, z + 1) - height(x, z - 1)) > 1.2 || out.some(o => Math.hypot(o[0] - x, o[1] - z) < 19) || solids.some(s => Math.hypot(s.x - x, s.z - z) < s.r + 1.2)) continue; out.push([x, z]); } return out.map(([x, z]) => ({ x, z, y: height(x, z), on: true })).concat(Array.from({ length: BASE + DROPS - out.length }, () => ({ x: 0, y: -50, z: 0, on: false }))); }
export function roster({ seed, bots, mode, humans }) {     // the same list on both computers: people first, then bots
  const R = rng(seed ^ 0x77), names = [...NAMES].sort(() => R() - .5), duo = mode === 'together' && humans.length > 1; const list = humans.map((h, i) => ({ id: i, name: h.name || 'Ranger', look: h.look, team: duo ? 0 : i, human: true }));
  for (let i = 0; i < bots; i++) list.push({ id: humans.length + i, name: names[i % names.length], look: 'bot' + Math.floor(R() * 8), team: duo ? 1 + (i >> 1) : humans.length + i, human: false }); return list.map(e => ({ ...e, f: fighter({ id: e.id, fly: FLY.ferry, sh: 50 }) }));
}
export function makeReferee(setup, { solids, nav, tell }) {
  const list = roster(setup), P = plan(setup.seed), R = rng(setup.seed ^ 0x1234), pickups = pickupSpots(setup.seed, solids), history = [], loot = makeLoot(setup.seed, solids); let t = 0, stamp = 0, over = false, drop = 0, lastHurt = 0;
  const W = { solids, nav, plan: P, list, pickups, loot, R, drank: e => shield(e), lift: (e, c) => lift(e, c), grab: (e, id) => grab(e, id), shoot: (from, to, hit, zone, dist, share) => { tell('aim', from.id, to.id, hit); if (hit) { const g = GUNS[from.f.k]; damage(to, worth(from.f.k, from.f.tier, zone, dist) * (g.pellets ?? 1) * share * (to.human ? .53 : .32), from, zone === 0); } } }, bots = list.filter(e => !e.human).map(e => { const b = makeBot(e, W, .15 + R() * .8); e.bot = b; return [e, b]; });
  // chests and guns: first come, first served, and it is the referee's clock that says who was first
  const near = (e, o) => Math.hypot(e.f.pos.x - o.x, e.f.pos.z - o.z) < REACH + 1.4 && Math.abs(e.f.pos.y - o.y) < 2.6;
  function lift(e, c) { const o = loot.chests[c]; if (!o || !e.f.alive || e.f.fly || !near(e, o) || !loot.open(c)) return false; tell('open', c, e.id); return true; }
  function grab(e, id) { const o = loot.items[id]; if (!o?.on || !e.f.alive || e.f.fly || !near(e, o)) return false; loot.take(id); if (!e.human && o.k !== FLASK) { if (e.f.k) leave(e, e.f.k, e.f.tier, GUNS[e.f.k].mag); e.f.k = o.k; e.f.tier = o.tier; } tell('took', id, e.id); return true; }
  function leave(e, k, tier, ammo) { if (!GUNS[k] || k === 0) return; const a = R() * 6.28, id = loot.drop(k, Math.min(2, tier | 0), Math.max(0, Math.min(GUNS[k].mag, ammo | 0)), e.f.pos.x + Math.sin(a) * .7, e.f.pos.z + Math.cos(a) * .7), o = loot.items[id]; tell('item', id, o.k, o.tier, o.ammo, +o.x.toFixed(2), +o.z.toFixed(2)); }
  const shield = e => { e.f.sh = Math.min(100, e.f.sh + 50); };
  function damage(e, n, by, head) {
    const f = e.f; if (!f.alive || over || f.fly === FLY.ferry) return; const a = Math.min(f.sh, n); f.sh -= a; f.hp -= n - a; e.bot?.hurt(by, t); if (by || t - lastHurt > .9 || f.hp <= 0) { if (e.human) tell('hurt', e.id, n, by?.id ?? -1); }
    if (f.hp > 0) return; f.hp = 0; f.alive = false; f.vf = f.vr = 0; const teams = new Set(list.filter(o => o.f.alive).map(o => o.team)); e.place = teams.size + (teams.has(e.team) ? 0 : 1); if (by) by.outs = (by.outs ?? 0) + 1; tell('down', e.id, by?.id ?? -1, e.place, head ? 1 : 0, by ? by.f.k : -1); if (f.k) leave(e, f.k, f.tier, GUNS[f.k].mag);
    if (f.tonics > 0 || e.human || R() < .6) { const i = BASE + drop++ % DROPS, k = pickups[i]; k.x = f.pos.x; k.z = f.pos.z; k.y = Math.max(0, height(k.x, k.z)); k.on = true; tell('drop', i, +k.x.toFixed(2), +k.z.toFixed(2)); }
    if (teams.size <= 1) { over = true; tell('over', [...teams][0] ?? e.team); }
  }
  return { list, plan: P, pickups, history, damage, shield, get t() { return t; }, set t(v) { t = v; }, get over() { return over; }, set stamp(v) { if (v < stamp) history.length = 0; stamp = v; },   // stamp: the same moment on the line's clock
    get mask() { let m = 0; pickups.forEach((k, i) => { if (k.on) m |= 1 << i; }); return m >>> 0; }, get left() { return list.reduce((n, e) => n + (e.f.alive ? 1 : 0), 0); },
    // a person's shot, judged on their own screen. Checked here against where the target was at the moment they were looking at.
    // zones: how many bullets went to the head, body and legs. A pump gun lands several at once.
    claim(by, id, zones, moment, x, y, z, k, tier, dist) {
      const e = list[id], b = list[by], g = GUNS[k]; if (!e || !b || !g || !(tier in [0, 0, 0]) || !b.f.alive && t - (b.outAt ?? 0) > .5 || e.team === b.team) return false; const n = zones.reduce((a, v) => a + (v | 0), 0); if (n < 1 || n > (g.pellets ?? 1) || zones.some(v => !(v >= 0))) return false;
      if (t - (b.shotT ?? -9) < g.gap * .5 && (b.quick = (b.quick ?? 0) + 1) > (g.auto ? 6 : 2)) return false; if (t - (b.shotT ?? -9) >= g.gap * .5) b.quick = 0; b.shotT = t;
      if (moment !== null) { const h = history.reduce((a, c) => !a || Math.abs(c.m - moment) < Math.abs(a.m - moment) ? c : a, null); if (!h || Math.abs(h.m - moment) > 120) return false; const p = h.at, o = id * 3; if (Math.hypot(p[o] - x, p[o + 2] - z) > 1.3 || y < p[o + 1] - .6 || y > p[o + 1] + 2.6) return false; const real = Math.hypot(p[o] - b.f.pos.x, p[o + 2] - b.f.pos.z); dist = Math.max(dist, real - 3); }
      damage(e, zones.reduce((a, v, zone) => a + v * worth(k, tier, zone, dist), 0), b, zones[0] > 0); return true; },
    loot, lift, grab, leave,
    out(id) { const e = list[id]; if (e?.f.alive) { const f = e.f; f.fly = 0; f.sh = 0; damage(e, 999, null); } },
    step(dt) {
      t += dt; if (over) return; const Z = P.zone(t); for (const [e, b] of bots) if (e.f.alive) b.update(dt, t);
      if (t - lastHurt >= 1) { lastHurt = t; for (const e of list) if (e.f.alive && !e.f.fly && Math.hypot(e.f.pos.x - Z.x, e.f.pos.z - Z.z) > Z.r) damage(e, Z.dmg, null); }
      for (let i = 0; i < pickups.length; i++) { const k = pickups[i]; if (k.on) for (const e of list) { const f = e.f; if (!f.alive || f.fly || Math.abs(f.pos.x - k.x) > 1.05 || Math.abs(f.pos.z - k.z) > 1.05 || Math.abs(f.pos.y - k.y) > 1.6 || (!e.human && f.tonics >= 4)) continue; k.on = false; if (!e.human) f.tonics++; tell('got', e.id, i); break; } }
      const at = new Float32Array(list.length * 3); list.forEach((e, i) => { at[i * 3] = e.f.pos.x; at[i * 3 + 1] = e.f.pos.y; at[i * 3 + 2] = e.f.pos.z; }); for (const o of loot.items) if (o.on && o.k === FLASK) for (const e of list) if (e.f.alive && !e.f.fly && e.f.tonics < 4 && Math.abs(e.f.pos.x - o.x) < 1.05 && Math.abs(e.f.pos.z - o.z) < 1.05 && Math.abs(e.f.pos.y - o.y) < 1.6 && grab(e, o.id)) { if (!e.human) e.f.tonics++; break; }
      history.push({ t, m: stamp, at }); while (history[0].t < t - 1.2) history.shift();
    } };
}
