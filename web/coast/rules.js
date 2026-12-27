// What every player and bot obeys, on whichever computer it runs: walking, falling, gliding, the ferry's route and the storm circle.
// Plain numbers only (no drawing), so the same code also runs in the network laboratory.
import { height, inland, path, water, clearing, clamp, lerp, rng } from './land.js';
// ---- things in the way. solids are posts: { x, z, r, top, low } (low: they hang in the air above that height).
// They are looked up by squares, so a forest costs no more than a lawn. The lookup rebuilds itself when posts are added.
const SQ = 4, EDGE = 140, SIDE = EDGE * 2 / SQ, NONE = [], maps = new WeakMap(), MARGIN = .95;
export function near(solids, x, z) {
  let m = maps.get(solids); if (!m || m.n !== solids.length) { m = { n: solids.length, at: [] }; maps.set(solids, m); for (const o of solids) { const c = v => clamp(Math.floor((v + EDGE) / SQ), 0, SIDE - 1), R = o.r + MARGIN; for (let j = c(o.z - R); j <= c(o.z + R); j++) for (let i = c(o.x - R); i <= c(o.x + R); i++) (m.at[j * SIDE + i] ??= []).push(o); } }
  const i = Math.floor((x + EDGE) / SQ), j = Math.floor((z + EDGE) / SQ); return i < 0 || j < 0 || i >= SIDE || j >= SIDE ? NONE : m.at[j * SIDE + i] ?? NONE;
}
// ---- floors above the ground: bridges, porches, stairs, roofs. A tilted board: middle x, y, z, turned by ry, half sizes w and d, rising gx and gz per metre.
// You land on them from above and can walk underneath.
export const decks = []; export const deck = (x, y, z, ry, w, d, gx = 0, gz = 0) => decks.push({ x, y, z, c: Math.cos(ry), s: Math.sin(ry), w, d, gx, gz, R: Math.hypot(w, d) });
const over = (o, x, z, m = 0) => { const dx = x - o.x, dz = z - o.z; if (Math.abs(dx) > o.R + m || Math.abs(dz) > o.R + m) return NaN; const a = dx * o.c - dz * o.s, b = dx * o.s + dz * o.c; return Math.abs(a) > o.w + m || Math.abs(b) > o.d + m ? NaN : o.y + a * o.gx + b * o.gz; };
const STEP = .42;
export function floorAt(x, z, y) { let f = -99; for (const o of decks) { const h = over(o, x, z, .12); if (h > f && h <= y + STEP) f = h; } return f; }   // the highest board that feet at height y can stand on
// steam vents: whoever steps on one is thrown up and opens the kite at the top. Filled in by scenery.js, the same on every computer.
export const vents = [], SLIDE = 1;
export function footing(p) { const h = height(p.x, p.z), w = water(p.x, p.z), d = inland(p.x, p.z); return p.y < Math.max(.02, w) ? 'water' : floorAt(p.x, p.z, p.y + .1) > h + .05 || clearing(p.x, p.z, -.6) ? 'wood' : p.y > h + .3 ? 'rock' : d < 8 ? 'sand' : path(p.x, p.z) > .5 ? 'dirt' : 'grass'; }
export function pierced(ax, ay, az, bx, by, bz) {          // does the line go through a board?
  for (const o of decks) { const mx = Math.min(ax, bx), Mx = Math.max(ax, bx), mz = Math.min(az, bz), Mz = Math.max(az, bz); if (o.x + o.R < mx || o.x - o.R > Mx || o.z + o.R < mz || o.z - o.R > Mz) continue; const side = (x, y, z) => { const dx = x - o.x, dz = z - o.z; return y - o.y - (dx * o.c - dz * o.s) * o.gx - (dx * o.s + dz * o.c) * o.gz; }, a = side(ax, ay, az), b = side(bx, by, bz); if (a > 0 === b > 0) continue; const t = a / (a - b); if (!Number.isNaN(over(o, ax + (bx - ax) * t, az + (bz - az) * t))) return true; } return false;
}
export const HP = 100, REACH = 104, FLY = { no: 0, ferry: 1, dive: 2, glide: 3 };
export const fighter = o => ({ pos: { x: 0, y: 0, z: 0 }, vy: 0, yaw: 0, pitch: 0, vf: 0, vr: 0, air: false, crouch: false, sprint: false, fly: 0, hp: HP, sh: 0, alive: true, down: false, item: 'gun', k: 0, tier: 0, reload: 0, drink: 0, tonics: 1, shots: 0, zoom: 0, ...o });
const ease = (r, dt) => 1 - Math.exp(-dt * r);
// i = { f, r, sprint, crouch, jump, slow }. Returns what happened, for sound and dust: 'jump' | 'land' | 'open' | ''
export function move(P, i, dt, solids) {
  const p = P.pos, l = Math.hypot(i.f, i.r) || 1, s = Math.sin(P.yaw), c = Math.cos(P.yaw), here = height(p.x, p.z); let said = '';
  if (P.fly >= FLY.dive) {                                 // in the air after the drop: dive fast, or hang from the kite
    const up = p.y - Math.max(here, 0), dive = P.fly === FLY.dive; if (dive && (up < 15 || i.jump)) { P.fly = FLY.glide; said = 'open'; }
    const steep = clamp(P.pitch, -.2, 1), top = P.fly === FLY.dive ? 13 - 6 * steep : 9.5; P.vf = lerp(P.vf, i.f / l * top, ease(2.6, dt)); P.vr = lerp(P.vr, i.r / l * top * .8, ease(2.6, dt)); P.vy = lerp(P.vy, P.fly === FLY.dive ? -21 - 13 * steep : -4.6, ease(P.fly === FLY.dive ? 1.4 : 3.2, dt));
    let vx = s * P.vf - c * P.vr, vz = c * P.vf + s * P.vr; const wet = 5 - inland(p.x, p.z); if (wet > 0) vx -= Math.min(11, wet * .8);   // the sea wind always carries you ashore
    p.x = clamp(p.x + vx * dt, -REACH + 2, REACH - 2); p.z = clamp(p.z + vz * dt, -REACH + 2, REACH - 2); p.y += P.vy * dt; P.air = true; P.crouch = P.sprint = false;
    for (const o of near(solids, p.x, p.z)) { if (o.top > 50 || p.y > o.top - .9 || o.low !== undefined && p.y < o.low - 1.5) continue; const ox = p.x - o.x, oz = p.z - o.z, d = Math.hypot(ox, oz), R = o.r + .35; if (d < R) { const k = (R - d) / (d || 1); p.x += ox * k; p.z += oz * k; } }
    let floor = Math.max(height(p.x, p.z), floorAt(p.x, p.z, p.y - P.vy * dt)); for (const o of near(solids, p.x, p.z)) if (p.y > o.top - .9 && o.top < 50 && Math.hypot(p.x - o.x, p.z - o.z) < o.r + .1) floor = Math.max(floor, o.top);
    if (p.y <= Math.max(floor, -.6)) { if (floor < -.9) p.y = -.6; else { p.y = floor; P.fly = FLY.no; P.air = false; P.vy = 0; said = 'land'; } } return said;
  }
  if (P.vent && P.vy < 1.5) { P.vent = false; if (P.air) { P.fly = FLY.glide; return 'open'; } }
  if (i.vents && !P.air) for (const v of vents) if (Math.abs(p.x - v.x) < .95 && Math.abs(p.z - v.z) < .95 && Math.abs(p.y - v.y) < .7) { P.vy = 27; P.air = P.vent = true; P.slide = 0; p.y += .05; return 'vent'; }
  if (i.crouch && !P.ducked && P.sprint && !P.air && P.vf > 5) { P.slide = SLIDE; said = 'slide'; } P.ducked = !!i.crouch; P.slide = i.crouch && !P.air ? Math.max(0, (P.slide ?? 0) - dt) : 0;
  if (i.jump && !P.air) { P.vy = 6.2; P.air = true; said = 'jump'; }
  P.crouch = !!i.crouch; P.sprint = !!i.sprint && i.f > 0 && !i.crouch && !i.slow; const sp = (P.sprint ? 6.8 : P.crouch ? 1.9 : i.slow ? 2.3 : 4.3) * (here < -.35 || p.y < 60 && water(p.x, p.z) - p.y > .4 ? .6 : 1), ac = ease(P.air ? 3 : 13, dt); P.vf = lerp(P.vf, i.f / l * sp, ac); P.vr = lerp(P.vr, i.r / l * sp, ac); if (P.slide > 0) { P.vf = lerp(3.2, 9.8, P.slide / SLIDE); P.vr *= .8; }
  const px = p.x, pz = p.z, dx = (s * P.vf - c * P.vr) * dt, dz = (c * P.vf + s * P.vr) * dt, step = Math.max(.09, Math.hypot(dx, dz) * 1.25), base = Math.max(p.y, here), free = (x, z) => { const h = height(x, z); return (h > -1.05 || p.y > .4 || h > here) && Math.abs(x) < REACH && Math.abs(z) < REACH && h - base < step; };
  if (dx || dz) { if (free(p.x + dx, p.z + dz)) { p.x += dx; p.z += dz; } else if (free(p.x + dx, p.z)) p.x += dx; else if (free(p.x, p.z + dz)) p.z += dz; }
  let floor = Math.max(height(p.x, p.z), -1.1, floorAt(p.x, p.z, p.y + Math.hypot(dx, dz) * 2.6)); 
  const inside = (x, z) => { let deep = 0; for (const o of near(solids, x, z)) if (!(o.low !== undefined && p.y + 1.5 < o.low) && p.y <= o.top - .25) deep = Math.max(deep, o.r + .3 - Math.hypot(x - o.x, z - o.z)); return deep; };   // how far into something solid
  for (let pass = 0; pass < 3; pass++) for (const o of near(solids, p.x, p.z)) { if (o.low !== undefined && p.y + 1.5 < o.low) continue; const ox = p.x - o.x, oz = p.z - o.z, R = o.r + .3; if (Math.abs(ox) >= R || Math.abs(oz) >= R) continue; const d = Math.hypot(ox, oz); if (d >= R) continue; if (p.y > o.top - .25) { if (d < o.r + .1) floor = Math.max(floor, o.top); continue; } const k = (R - d) / (d || 1); if (height(p.x + ox * k, p.z + oz * k) - Math.max(floor, p.y) < .5) { p.x += ox * k; p.z += oz * k; } }
  if (inside(p.x, p.z) > Math.max(.08, inside(px, pz))) { p.x = px; p.z = pz; }
  P.vy -= 17 * dt; p.y += P.vy * dt; if (p.y <= floor || (!P.air && p.y - floor < .35)) { if (P.air && P.vy < -3) said = 'land'; p.y = floor; P.vy = 0; P.air = false; } else if (p.y - floor > .35) P.air = true; return said;
}
// can a see b? The ground by marching, trunks and crates as posts. Cheap enough for every bot.
export function clear(ax, ay, az, bx, by, bz, solids) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dz) || 1, n = Math.ceil(L / 1.6); let last = null;
  for (let i = 1; i < n; i++) { const t = i / n, x = ax + dx * t, z = az + dz * t; if (height(x, z) > ay + dy * t) return false; const l = near(solids, x, z); if (l === last) continue; last = l; for (const o of l) { const t = clamp(((o.x - ax) * dx + (o.z - az) * dz) / (L * L)); if (t > .02 && t < .98 && Math.hypot(ax + dx * t - o.x, az + dz * t - o.z) < o.r && ay + dy * t < o.top && !(ay + dy * t < o.low)) return false; } }
  return !pierced(ax, ay, az, bx, by, bz);
}
// ---- the plan of a match follows from its seed, so both computers work it out alike and nothing about it is sent
const FERRY = 21, DOORS = 3.2, HIGH = 58, HALF = 128, SHRINK = [[40, 28, 58, 2], [24, 24, 30, 4], [20, 20, 13, 7], [16, 26, 0, 10]];   // wait, shrink, radius, damage a second
export function plan(seed) {
  const R = rng(seed), a = (R() - .5) * 1.1 + (R() < .5 ? 0 : Math.PI), cx = -26 + (R() - .5) * 14, cz = -6 + (R() - .5) * 26, zones = [{ x: -22, z: -6, r: 125 }]; let t = FERRY + 4; const times = [];
  for (const [wait, shrink, r, dmg] of SHRINK) { const o = zones.at(-1); let x, z, n = 0; do { const w = R() * 6.283, d = Math.sqrt(R()) * Math.max(0, Math.min(o.r - r, 52)); x = o.x + Math.cos(w) * d; z = o.z + Math.sin(w) * d; } while (++n < 40 && (inland(x, z) < 6 || Math.abs(z) > 80 || x < -80)); zones.push({ x, z, r }); times.push({ from: t + wait, to: t + wait + shrink, dmg }); t += wait + shrink; }
  return { seed, doors: DOORS, end: FERRY,
    ferry(t) { const k = t / FERRY * 2 - 1; return { x: cx + Math.sin(a) * HALF * k, y: HIGH + Math.sin(t * .9) * .5, z: cz + Math.cos(a) * HALF * k, yaw: a, gone: t > FERRY + 6 }; },
    zone(t) { let i = 0; while (i < times.length - 1 && t > times[i].to) i++; const w = times[i], A = zones[i], B = zones[i + 1], k = clamp((t - w.from) / (w.to - w.from)); return { x: lerp(A.x, B.x, k), z: lerp(A.z, B.z, k), r: lerp(A.r, B.r, k), next: B, moving: k > 0 && k < 1, left: Math.max(0, k > 0 ? w.to - t : w.from - t), dmg: w.dmg }; } };
}
