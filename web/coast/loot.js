// What lies on the island: chests in fixed places, and what is in them this match. No drawing here (see chest.js).
// Contents follow from the match's seed, so opening a chest is one short message.
import { height, inland, path, rng, water, CABINS, within } from './land.js';
import { GUNS, FLASK } from './guns.js';
const CHESTS = 32, FLOOR = 14, EACH = 2; export const RING = FLOOR + CHESTS * EACH, DROPS = 40, ITEMS = RING + DROPS, REACH = 2.1;
const FIRST = [[11.4, -7.2], [-1.2, -11.2], [-7.6, -20.4], [15.2, 13.4], [-16.5, -2.5], ...CABINS.map(c => within(c, 1.55, -1.05))];   // by the crates, under the hut, on the first cliff, on the beach, and one in every cabin
let spots = null;
// call once, after the scenery and before the bots' map: chests are things you bump into
export function chestSpots(solids) {
  if (spots) return spots; const R = rng(9041), out = [], flat = (x, z) => Math.abs(height(x + 1.2, z) - height(x - 1.2, z)) + Math.abs(height(x, z + 1.2) - height(x, z - 1.2)) < .55, free = (x, z, r) => !solids.some(s => Math.hypot(s.x - x, s.z - z) < s.r + r);
  const put = (x, z) => { if (inland(x, z) < 4 || water(x, z) > -9 || x < -97 || !flat(x, z) || path(x, z) > .85 || !free(x, z, .75)) return false; for (let n = 0, a = R() * 6.28; n < 12; n++, a += .5236) { const X = x + Math.sin(a) * 1.4, Z = z + Math.cos(a) * 1.4; if (free(X, Z, .8) && Math.abs(height(X, Z) - height(x, z)) < .3) { out.push({ x, z, y: height(x, z), yaw: a }); return true; } } return false; };
  for (const [x, z] of FIRST) for (let n = 0; n < 60 && !put(x + (R() - .5) * n * .15, z + (R() - .5) * n * .15); n++);
  for (let i = 0; i < 9000 && out.length < CHESTS; i++) { const x = -90 + R() * 106, z = -88 + R() * 176; if (out.some(o => Math.hypot(o.x - x, o.z - z) < 17)) continue; put(x, z); }
  for (const c of out) solids.push({ x: c.x, z: c.z, r: .46, top: c.y + .62 }); return spots = out;
}
const pick = (R, w) => { let r = R() * w.reduce((a, b) => a + b); return w.findIndex(v => (r -= v) < 0); };
export function makeLoot(seed, solids) {
  const R = rng(seed ^ 0x3c6e), chests = chestSpots(solids).map(c => ({ ...c, open: false })), items = Array.from({ length: ITEMS }, (_, id) => ({ id, k: 0, tier: 0, ammo: 0, x: 0, y: -50, z: 0, on: false, from: null })); let next = 0;
  const gun = (o, w, t) => { o.k = pick(R, w); o.tier = pick(R, t); o.ammo = GUNS[o.k].mag; }, at = (o, x, z) => { o.x = x; o.z = z; o.y = Math.max(0, height(x, z)); };
  for (let i = 0, n = 0; n < 6000 && i < FLOOR; n++) { const x = -90 + R() * 106, z = -88 + R() * 176; if (inland(x, z) < 5 || water(x, z) > -9 || solids.some(s => Math.hypot(s.x - x, s.z - z) < s.r + 1) || Math.abs(height(x + 1, z) - height(x - 1, z)) > .7 || items.slice(0, i).some(o => Math.hypot(o.x - x, o.z - z) < 22)) continue; const o = items[i++]; gun(o, [0, 38, 24, 28, 10], [72, 25, 3]); at(o, x, z); o.on = true; }
  chests.forEach((c, i) => { const [a, b] = items.slice(FLOOR + i * EACH), out = (o, d) => { at(o, c.x + Math.sin(c.yaw + d) * 1.45, c.z + Math.cos(c.yaw + d) * 1.45); o.from = i; }; gun(a, [0, 34, 24, 24, 18], [30, 45, 25]); out(a, -.42); b.k = FLASK; b.none = R() < .35; out(b, .42); });
  return { chests, items,
    open(c) { const o = chests[c]; if (!o || o.open) return false; o.open = true; for (let n = 0; n < EACH; n++) { const i = items[FLOOR + c * EACH + n]; i.on = !i.none; } return true; },
    drop(k, tier, ammo, x, z, id = RING + next++ % DROPS) { const o = items[id]; if (!o) return -1; Object.assign(o, { k, tier, ammo, on: true, from: null }); at(o, x, z); return id; },
    take(id) { const o = items[id]; if (!o?.on) return null; o.on = false; return o; },
    // for someone who comes back into a running match
    state() { return [chests.flatMap((c, i) => c.open ? i : []), items.flatMap(o => o.id < RING && !o.on && (o.from === null || chests[o.from].open) ? o.id : [])]; }, restore([open, gone]) { open.forEach(c => this.open(c)); gone.forEach(i => { if (items[i]) items[i].on = false; }); } };
}
