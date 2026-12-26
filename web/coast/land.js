// The shape of the coast. Everything (mesh, water, minimap, walking, bullets) asks height() here.
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (x, z) => { let n = Math.imul(x, 374761393) + Math.imul(z, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z); let fx = x - ix, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz);
  return lerp(lerp(hash(ix, iz), hash(ix + 1, iz), fx), lerp(hash(ix, iz + 1), hash(ix + 1, iz + 1), fx), fz);
}
export const SIZE = 260;                                   // metres each way, centred on 0,0
export const shore = z => 19 + 6 * Math.sin(z * 0.045) + 2.5 * Math.sin(z * 0.13 + 1);
export const inland = (x, z) => shore(z) - x;              // metres from the waterline, positive on land
export const edge1 = z => 13 + 5 * noise(z * 0.09, 3.3);
export const edge2 = z => 36 + 9 * noise(z * 0.06, 9.1);
export const edge3 = z => 62 + 14 * noise(z * 0.05, 5.7);
const RAMP1 = -27, RAMP2 = -4;
const bump = (z, at, w) => Math.exp(-(((z - at) / w) ** 2));   // the slopes that lead up each cliff; the first of each is the one by the hut
const ramp1 = z => bump(z, RAMP1, 5.5) + bump(z, 46, 6) + bump(z, -76, 6), ramp2 = z => bump(z, RAMP2, 6) + bump(z, 58, 6.5) + bump(z, -60, 6.5), ramp3 = z => bump(z, 26, 7) + bump(z, -38, 7) + bump(z, 82, 6);
// ---- the river: comes down the mountain into the lake, crosses the high plain and falls over all three cliffs into the sea
export const LAKE = { x: -88, z: 5, r: 11, y: 17.02 }, WIDE = 2.75;
const COURSE = [[26, 31], [14, 29.5], [6, 27], [-6, 23], [-20, 17], [-34, 10], [-46, 5], [-62, 1], [-78, 4], [-90, 5]];
export function riverZ(x) { let i = 0; while (i < COURSE.length - 2 && x < COURSE[i + 1][0]) i++; const [a, b] = COURSE[i], [c, d] = COURSE[i + 1], [, p] = COURSE[Math.max(0, i - 1)], [, q] = COURSE[Math.min(COURSE.length - 1, i + 2)], t = clamp((x - a) / (c - a)), m = (d - p) / 2, n = (q - b) / 2; return b + t * m + t * t * (3 * (d - b) - 2 * m - n) + t * t * t * (2 * (b - d) + m + n); }
const cross = e => { for (let x = 20; x > -80; x -= .1) { const z = riverZ(x); if (inland(x, z) > e(z)) return x; } };
const EDGES = [cross(edge1), cross(edge2), cross(edge3)], STEP = [3.4, 4.6, 8];
const bankAt = x => { let y = Math.max(0, Math.min(shore(riverZ(x)) - x, 11)) * .12; for (let i = 0; i < 3; i++) y += STEP[i] * smooth(-.25, .35, EDGES[i] - x); return y; };
export const LEVEL = x => bankAt(x) - .3;                  // the river's surface
// where water falls: x of the lip, z, how high, and the surface it lands on
export const FALLS = EDGES.map(e => ({ x: e + .35, z: riverZ(e), top: LEVEL(e - .6), foot: LEVEL(e + 1), w: WIDE })).concat({ x: -101.5, z: 5, top: 39, foot: LAKE.y, w: 3.4 });
// how far inside each cliff's edge a spot is. Near the river the edges bend to meet the lip of the waterfall.
export function cliffs(x, z, s = shore(z), e = [edge1(z), edge2(z), edge3(z)], r = riverZ(x)) { const n = e.map(v => s - x - v), c = Math.abs(z - r); if (x < LAKE.x || c > 7) return n; const t = smooth(3.5, 7, c); return n.map((v, i) => lerp(EDGES[i] - x, v, t)); }
const swell = x => { let v = 0; for (const e of EDGES) { const t = x - e; if (t > -.4 && t < 9) v = Math.max(v, smooth(-.4, 1.5, t) * (1 - smooth(4.5, 9, t))); } return v; };
export function water(x, z) {                              // height of fresh water here, or -99
  if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 2 && height(x, z) < LAKE.y) return LAKE.y; if (x < LAKE.x || x > 22) return -99; const y = LEVEL(x); return y > .05 && Math.abs(z - riverZ(x)) < WIDE * 1.7 && height(x, z) < y ? y : -99;
}
// levelled ground for buildings: x, z, radius
export const PADS = [];
const NORTH = 118, seaside = (x, z) => Math.max(-x, Math.abs(z)) + (noise(x * .09 + 7, z * .09) - .5) * 9;
function natural(d, z, w, e, x) {
  if (d < 0) return Math.max(-7, d * 0.2 - Math.max(0, -d - 14) * 0.15);
  let h = Math.min(d, 11) * 0.12 + 3.4 * smooth(e[0] - w[0], e[0] + w[0] * 0.3, d) + 4.6 * smooth(e[1] - w[1], e[1] + w[1] * 0.3, d) + 8 * smooth(e[2] - w[2], e[2] + w[2] * 0.3 + 0.1, d);
  h += (noise(x * 0.16, z * 0.16) - 0.5) * 0.55 * smooth(3, 14, d) + Math.max(0, d - 70) * 0.12 * noise(x * 0.04, z * 0.04);
  const far = -x + (noise(z * .07, 2.2) - .5) * 7; if (far > 98) h += smooth(99, 116, far) * (11 + 17 * noise(z * .055 + 3, 4.4) + 12 * Math.exp(-(((z - 5) / 20) ** 2)));      // the mountain behind the lake
  return h;
}
function shape(x, z, row) {
  let h = natural(row.s - x, z, row.w, row.e, x);
  const l = Math.hypot(x - LAKE.x, (z - LAKE.z) * .92); if (l < LAKE.r + 9 && x > -101) { const bed = LAKE.y + .3 - 1.75 * (1 - smooth(LAKE.r - 4.5, LAKE.r + .8, l)); h = lerp(bed, h, smooth(LAKE.r + 1, LAKE.r + 9, l)); }
  if (x > LAKE.x + 6 && x < 27) { const c = Math.abs(z - row.r(x)); if (c < 10.5) { let b = Math.max(0, Math.min(row.s - x, 11)) * .12; cliffs(x, z, row.s, row.e, row.r(x)).forEach((v, i) => b += STEP[i] * smooth(-.25, .35, v)); const k = 1 + .75 * swell(x), bed = b - (.95 + .35 * (k - 1)) * (1 - smooth(1.5 * k, 3.7 * k, c)), t = smooth(4.6 * k, 10.5, c); h = Math.min(lerp(bed, h, t), x > 18 ? h + .3 : 99); } }
  for (const p of PADS) { const e = Math.max(Math.abs(x - p.x) - p.hx, Math.abs(z - p.z) - p.hz); if (e < 4) h = lerp(p.y, h, smooth(.4, 4, e)); }
  const out = seaside(x, z); if (out > 106) h = lerp(h, -7, smooth(NORTH - 5, NORTH + 8, out)); return h;
}
// Everything asks for the height of the ground all the time, so it is worked out once, every half metre, and read between the points.
const CELL = .5, W = SIZE / CELL + 1, HALF = SIZE / 2, FIELD = new Float32Array(W * W); let ready = false;
function level(hx) { return (x, z) => { const row = rowAt(z); PADS.push({ x, z, hx: hx[0], hz: hx[1], y: Math.min(natural(row.s - x, z, row.w, row.e, x), Math.hypot(x - LAKE.x, z - LAKE.z) < 34 ? LAKE.y + 1.1 : 99) }); }; }
const rowAt = z => ({ s: shore(z), e: [edge1(z), edge2(z), edge3(z)], w: [lerp(0.7, 11, ramp1(z)), lerp(0.7, 13, ramp2(z)), lerp(0.7, 17, ramp3(z))], r: riverZ });
function survey() { const R = Array.from({ length: W }, (_, i) => riverZ(i * CELL - HALF)), r = x => R[Math.round((x + HALF) / CELL)]; for (const [x, z, hx, hz] of SITES) level([hx, hz])(x, z); for (let j = 0; j < W; j++) { const z = j * CELL - HALF, row = { ...rowAt(z), r }; for (let i = 0; i < W; i++) FIELD[j * W + i] = shape(i * CELL - HALF, z, row); } ready = true; }
export function height(x, z) {
  if (!ready) survey(); const u = (x + HALF) / CELL, v = (z + HALF) / CELL; if (!(u >= 0 && v >= 0 && u < W - 1 && v < W - 1)) return -7;
  const i = u | 0, j = v | 0, a = u - i, b = v - j, n = j * W + i, p = FIELD[n] + (FIELD[n + 1] - FIELD[n]) * a, q = FIELD[n + W] + (FIELD[n + W + 1] - FIELD[n + W]) * a; return p + (q - p) * b;
}
// ---- places. Cabins stand on odd metres and square to the map, so that a door lies in the middle of one of the bots' squares.
// kind, x, z, which way the door looks (0 +z, 1 +x, 2 -z, 3 -x)
export const CABINS = [['lake', -75, 21, 2], ['lake', -89, 25, 2], ['lake', -65, 29, 3], ['mill', -5, 29, 1], ['wood', -71, -41, 1], ['wood', -81, -53, 0], ['north', -29, -69, 1], ['fisher', 11, 67, 1], ['south', -29, 83, 0], ['ridge', -33, -21, 3]];
// a spot in a cabin's own directions (x to the side, z towards the door), in the world's
export const within = ([, x, z, d], a, b) => { const c = [1, 0, -1, 0][d], s = [0, 1, 0, -1][d]; return [x + a * c + b * s, z - a * s + b * c]; };
export const TOWERS = [[-57, -13], [-53, 63]], JETTY = { x: 17, z: 74, n: 11 };
const SITES = [...CABINS.map(([, x, z, d]) => [x + (d % 2 ? (d === 1 ? 1 : -1) : 0), z + (d % 2 ? 0 : d === 0 ? 1 : -1), d % 2 ? 4.4 : 3.6, d % 2 ? 3.6 : 4.4]), ...TOWERS.map(([x, z]) => [x, z, 2.6, 2.6])];
// bridges: x along the river
export const BRIDGES = [11, -11, -31, -64];
// 0..1: how much this spot is trodden path
const PATHS = [[[17, 16], [13.5, 2], [9, -12], [4, -27], [-6, -27], [-9, -16], [-13, -5], [-30, -4], [-44, -10]], [[17, 16], [11, 23], [11, 35], [13, 44], [4, 46], [-6, 47], [1, 37], [1, 29]], [[13, 44], [14, 58], [15, 68], [17, 74]], [[-6, 47], [-9, 57], [-24, 58], [-32, 52], [-32, 34], [-31, 16], [-31, 4], [-30, -4]], [[-32, 34], [-36, 26], [-54, 26], [-64, 20], [-64, 8], [-64, -4], [-60, -12], [-60, -26], [-66, -40], [-78, -50]], [[-54, 26], [-61, 29], [-70, 24], [-75, 17], [-80, 17], [-88, 20]], [[-30, -4], [-28, -21], [-37, -22]], [[-37, -22], [-34, -38], [-56, -38], [-66, -40]], [[-24, 58], [-29, 70], [-29, 79]], [[-28, -21], [-24, -44], [-22, -60], [-24, -69]]];
const LEGS = PATHS.flatMap(l => l.slice(1).map((b, i) => [l[i][0], l[i][1], b[0], b[1]]));
const LOT = 8, lots = new Map(); for (const l of LEGS) for (let i = Math.floor((Math.min(l[0], l[2]) - 3.5) / LOT); i * LOT <= Math.max(l[0], l[2]) + 3.5; i++) for (let j = Math.floor((Math.min(l[1], l[3]) - 3.5) / LOT); j * LOT <= Math.max(l[1], l[3]) + 3.5; j++) { const k = i * 1000 + j; (lots.get(k) ?? lots.set(k, []).get(k)).push(l); }
export function path(x, z) {
  const legs = lots.get(Math.floor(x / LOT) * 1000 + Math.floor(z / LOT)); if (!legs) return 0; let best = 1e9; for (const [ax, az, bx, bz] of legs) { if (x < Math.min(ax, bx) - 3.5 || x > Math.max(ax, bx) + 3.5 || z < Math.min(az, bz) - 3.5 || z > Math.max(az, bz) + 3.5) continue; const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t)); }
  return best > 4 ? 0 : 1 - smooth(0.9, 2.1, best + (noise(x * 0.8, z * 0.8) - 0.5) * 1.3);
}
// how wooded a place is, 0..1: thick on the high plain in the north and south, open round the lake, the paths and the buildings
export function woods(x, z) { const d = inland(x, z); if (d < 24) return 0; let v = smooth(24, 58, d) * .55 + (noise(x * .045 + 11, z * .045 + 5) - .42) * 1.5; v -= 1.2 * (1 - smooth(15, 25, Math.hypot(x - LAKE.x, z - LAKE.z))) + .9 * (1 - smooth(5, 10, Math.abs(z - riverZ(clamp(x, -90, 26))))); return clamp(v); }
export const clearing = (x, z, m = 0) => SITES.some(([a, b, hx, hz]) => Math.abs(x - a) < hx + m && Math.abs(z - b) < hz + m);
export const steep = (x, z) => Math.hypot(height(x + .4, z) - height(x - .4, z), height(x, z + .4) - height(x, z - .4)) / .8;
