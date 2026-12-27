// How guns behave, for people and bots alike: how far bullets stray, how the view kicks, and what a bullet meets on its way.
import { GUNS, HEAD, BODY, LEGS } from './guns.js';
import { clamp, lerp } from './land.js';
// The cone in which the next bullet lands, as an angle. The crosshair shows exactly this.
// Aiming, standing still and rested, the first bullet goes dead straight.
export function spread(k, P) {
  const g = GUNS[k], z = P.zoom ?? 0, v = Math.hypot(P.vf, P.vr), hot = P.bloom ?? 0; if (!g.pellets && z > .9 && v < .6 && !P.air && hot < .06) return 0;
  return lerp(g.hip, g.aim, z) * (1 + v * lerp(.13, .06, z)) * (P.air ? g.pellets ? 1.15 : 1.9 : P.crouch ? .78 : 1) + hot * g.bloom * lerp(1, .55, z);
}
// where in the cone each pellet goes: one in the middle, three round it, the rest in an outer ring, so a well aimed blast is never bad luck
export function scatter(k, n, turn, R) { const g = GUNS[k]; if (!g.pellets) return [R() * 6.283, Math.sqrt(R())]; if (!n) return [0, 0]; const inner = n < 4; return [turn + (inner ? n * 2.094 : n * 1.047 + .5) + (R() - .5) * .3, inner ? .42 : .86 + R() * .12]; }
// sideways part of the kick: the same dance every time, so that it can be learned
export const sideKick = (k, n, R) => { const l = GUNS[k].dance; return l ? l[n % l.length] + (R() - .5) * .16 : (R() - .5) * .7; };

// ---- what does a ray (origin o, unit direction d) meet? Distances along the ray, Infinity for a miss.
const ball = (o, d, c, r) => { const x = o.x - c.x, y = o.y - c.y, z = o.z - c.z, b = x * d.x + y * d.y + z * d.z, e = b * b - (x * x + y * y + z * z - r * r); return e < 0 ? Infinity : -b - Math.sqrt(e); };
export function rod(o, d, a, b, r) {                       // a capsule from a to b
  const bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z, x = o.x - a.x, y = o.y - a.y, z = o.z - a.z, bb = bx * bx + by * by + bz * bz, bd = bx * d.x + by * d.y + bz * d.z, bo = bx * x + by * y + bz * z, od = x * d.x + y * d.y + z * d.z, oo = x * x + y * y + z * z, A = bb - bd * bd, B = bb * od - bo * bd, C = bb * oo - bo * bo - r * r * bb, h = B * B - A * C;
  if (h < 0) return Infinity; if (A > 1e-6) { const t = (-B - Math.sqrt(h)) / A, s = bo + t * bd; if (s > 0 && s < bb) return t; } return Math.min(ball(o, d, a, r), ball(o, d, b, r));
}
const a = { x: 0, y: 0, z: 0 }, b = { x: 0, y: 0, z: 0 }, put = (p, x, y, z) => { p.x = x; p.y = y; p.z = z; return p; };
// s: { pos, yaw, crouch, fly }. bones: the drawn joints, when the figure is close enough to be drawn in full; otherwise a plain stand-in.
export function struck(o, d, far, s, bones = null) {
  const p = s.pos, X = p.x - o.x, Y = p.y + 1 - o.y, Z = p.z - o.z, along = X * d.x + Y * d.y + Z * d.z; if (along < -1 || along > far + 2) return null; if (X * X + Y * Y + Z * Z - along * along > 2.2) return null;
  let t = Infinity, zone = BODY; const see = (u, w) => { if (u < t && u > 0) { t = u; zone = w; } };
  if (bones) { see(rod(o, d, bones.hips, bones.neck, .205), BODY); for (const [u, v] of bones.arms) see(rod(o, d, u, v, .085), BODY); for (const [u, v] of bones.legs) see(rod(o, d, u, v, .105), LEGS); see(ball(o, d, bones.head, .195), HEAD); }
  else { const c = s.crouch, f = c ? .22 : .08, sx = Math.sin(s.yaw) * f, sz = Math.cos(s.yaw) * f; see(rod(o, d, put(a, p.x, p.y + (c ? .5 : .95), p.z), put(b, p.x + sx * .6, p.y + (c ? .95 : 1.38), p.z + sz * .6), .24), BODY); if (!s.fly) see(rod(o, d, put(a, p.x, p.y + .12, p.z), put(b, p.x, p.y + (c ? .4 : .8), p.z), .19), LEGS); see(ball(o, d, put(a, p.x + sx, p.y + (c ? 1.30 : 1.62), p.z + sz), .195), HEAD); }
  return t < far ? { d: t, zone } : null;
}
export const heat = (P, k) => { P.bloom = Math.min(1, (P.bloom ?? 0) + GUNS[k].heat); }, cool = (P, k, dt) => { P.bloom = clamp((P.bloom ?? 0) - dt * GUNS[k].calm); };
