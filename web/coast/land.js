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
export function height(x, z) {
  const d = inland(x, z);
  if (d < 0) return Math.max(-7, d * 0.2 - Math.max(0, -d - 14) * 0.15);
  let h = Math.min(d, 11) * 0.12;
  const w1 = lerp(0.7, 11, ramp1(z)), w2 = lerp(0.7, 13, ramp2(z)), w3 = lerp(0.7, 17, ramp3(z)), e1 = edge1(z), e2 = edge2(z), e3 = edge3(z);
  h += 3.4 * smooth(e1 - w1, e1 + w1 * 0.3, d) + 4.6 * smooth(e2 - w2, e2 + w2 * 0.3, d) + 8 * smooth(e3 - w3, e3 + w3 * 0.3 + 0.1, d);
  return h + (noise(x * 0.16, z * 0.16) - 0.5) * 0.55 * smooth(3, 14, d) + Math.max(0, d - 70) * 0.12 * noise(x * 0.04, z * 0.04);
}
// 0..1: how much this spot is trodden path (beach -> ramp -> hut -> second ramp)
const PATH = [[17, 16], [13.5, 2], [9, -12], [4, -27], [-6, -27], [-9, -16], [-13, -5], [-30, -4], [-44, -10]];
export function path(x, z) {
  let best = 1e9;
  for (let i = 0; i < PATH.length - 1; i++) {
    const [ax, az] = PATH[i], [bx, bz] = PATH[i + 1], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return 1 - smooth(0.9, 2.1, best + (noise(x * 0.8, z * 0.8) - 0.5) * 1.3);
}
export const steep = (x, z) => Math.hypot(height(x + .4, z) - height(x - .4, z), height(x, z + .4) - height(x, z - .4)) / .8;
