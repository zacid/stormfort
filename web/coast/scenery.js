import * as T from 'three';
import { Kit } from './kit.js';
import { toon } from './toon.js';
import { batch, M4 } from './batch.js';
import { mountain, makeWild, puffs } from './wild.js';
import { makeHomes } from './homes.js';
import { near as posts, vents } from './rules.js';
import { SIZE, height, path, steep, inland, edge1, edge2, edge3, noise, rng, clamp, lerp, water, cliffs, clearing, woods, riverZ, LEVEL, LAKE, WIDE } from './land.js';
export const solids = [];                                  // round things you cannot walk through (see near() in rules.js)
const TILE = 26, wetland = (x, z, y) => Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 1.8 && y < LAKE.y + .16 || x > LAKE.x && x < 20 && Math.abs(z - riverZ(x)) < WIDE * 1.7 && y < LEVEL(x) + .12;
function ground(scene, quality) {
  const n = quality === 'low' ? 236 : 372, step = SIZE / n, R = rng(5), P = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = i * step - SIZE / 2 + (R() - .5) * step * .55, z = j * step - SIZE / 2 + (R() - .5) * step * .55; P.push([x, height(x, z), z]); }
  const pos = [], col = [], C = h => new T.Color(h), c = new T.Color();
  const sand = C('#f0c896'), wet = C('#b98a72'), grass = [C('#a9b52e'), C('#8fa42c'), C('#c4bd3a'), C('#7a962f')], dirt = C('#cf9a6a'), rock = C('#6d4353'), floor = [C('#6f7f35'), C('#7f7a34'), C('#5f7438')], mud = C('#8d6a55'), scree = C('#8a5a66');
  const tri = (a, b, d) => {
    const x = (a[0] + b[0] + d[0]) / 3, z = (a[2] + b[2] + d[2]) / 3, y = (a[1] + b[1] + d[1]) / 3, dd = inland(x, z);
    if (y < -5.5 || x < -127) return;
    const nrm = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new T.Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2])).normalize();
    const verge = dd + (noise(x * .35, z * .35) - .5) * 5;
    if (nrm.y < .68) c.copy(rock); else if (y < .16) c.copy(wet); else if (wetland(x, z, y)) c.copy(mud); else if (x < -99 && y > 21) c.copy(scree); else if (woods(x, z) > .30 + (noise(x * .5, z * .5) - .5) * .3) c.copy(floor[Math.floor(noise(x * .2 + 9, z * .2) * 2.99)]); else if (verge < 8.2) c.copy(sand);
    else { c.copy(grass[Math.floor(noise(x * .11 + 40, z * .11) * 3.99)]); }
    const p = path(x, z); if (p > .5 && y > .16 && verge > 7) c.copy(dirt);
    c.multiplyScalar(.96 + R() * .08);
    pos.push(...a, ...b, ...d); for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = P[j * (n + 1) + i], b = P[j * (n + 1) + i + 1], d = P[(j + 1) * (n + 1) + i], e = P[(j + 1) * (n + 1) + i + 1]; tri(a, d, b); tri(b, d, e); }
  // in tiles, so that neither the picture nor the shadows draw land that is out of view
  const tiles = new Map(); for (let i = 0; i < pos.length; i += 9) { const k = Math.floor(pos[i] / TILE) + ',' + Math.floor(pos[i + 2] / TILE); let l = tiles.get(k); if (!l) tiles.set(k, l = []); l.push(i); }
  const mat = toon({ vertexColors: true, ink: .5 }); for (const l of tiles.values()) { const p = new Float32Array(l.length * 9), q = new Float32Array(l.length * 9); l.forEach((i, n) => { for (let k = 0; k < 9; k++) { p[n * 9 + k] = pos[i + k]; q[n * 9 + k] = col[i + k]; } }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(q, 3)); g.computeVertexNormals(); const m = new T.Mesh(g, mat); m.receiveShadow = m.castShadow = true; scene.add(m); }
}
// Basalt: six-sided columns packed along every cliff, and heaped into stacks out at sea
const inRiver = (x, z, m) => x < 24 && x > LAKE.x && Math.abs(z - riverZ(x)) < WIDE + m;
export function outcrops() { const R = rng(404), out = []; for (let i = 0; i < 4000 && out.length < 58; i++) { const x = -99 + R() * 115, z = -99 + R() * 198, d = inland(x, z); if (d < 9 || steep(x, z) > .45 || path(x, z) > .05 || Math.hypot(x - 14, z - 5) < 13 || Math.hypot(x + 4, z + 14) < 8 || water(x, z) > -9 || inRiver(x, z, 2.5) || clearing(x, z, 2) || Math.hypot(x - LAKE.x, z - LAKE.z) < 15 || out.some(o => Math.hypot(o[0] - x, o[1] - z) < 11.5)) continue; out.push([x, z, 3 + Math.floor(R() * 6)]); } return out; }
function basalt(scene) {
  const R = rng(11), body = [], cap = [], bc = [], cc = [], tone = ['#7b4a5c', '#8c5560', '#6a4058', '#9a6263', '#5c3a55'].map(h => new T.Color(h)), moss = ['#a9b52e', '#93a62d', '#c4bd3a'].map(h => new T.Color(h)), bare = ['#b67a70', '#a56b6a'].map(h => new T.Color(h));
  const put = (x, z, top, r, green, bottom) => {
    const h = top - bottom, ry = R() * .12; body.push(M4(x, bottom + h / 2, z, ry, [r, h, r], (R() - .5) * .03, (R() - .5) * .03)); bc.push(tone[Math.floor(R() * tone.length)]);
    cap.push(M4(x, top + .03 + Math.abs(x * 7.13 + z * 3.77) % 1 * .016, z, ry, [r * 1.05, green ? .22 : .1, r * 1.05])); cc.push(green ? moss[Math.floor(R() * 3)] : bare[Math.floor(R() * 2)]);
  };
  const r = .62, dx = r * 1.74, dz = r * 1.5;
  for (let j = -80; j < 80; j++) for (let i = -90; i < 26; i++) {
    const z = j * dz, x = (i + (j & 1) * .5) * dx, d = inland(x, z); if (d < 6) continue;
    const near = cliffs(x, z), k = near.findIndex(v => v > -1.35 && v < .75); if (k < 0) continue;
    const front = height(x + 1.1, z), back = height(x - 1.5, z); if (back - front < 1.7) continue;
    if (path(x, z) > .2 || clearing(x, z, 1.2)) continue; const wetWall = inRiver(x, z, .5), wall = top => { if (top > height(x, z) + .3 || top > front + .5) solids.push({ x, z, r: r * .92, top }); };
    const t = near[k] > -.45 ? 1 - R() * .06 : near[k] > -.95 ? .55 + R() * .4 : .15 + R() * .45;
    if (wetWall && near[k] < -.35) continue; if (wetWall) { const up = Math.min(back, lerp(front, back, t)) - .5; put(x, z, up, r, false, front - .8); wall(up); continue; }
    const up = lerp(front, back, t) + (t > .9 ? .08 + R() * .28 : 0); put(x, z, up, r, t > .85, front - .8); wall(up);
  }
  // outcrops: small heaps of columns all over the island, to fight and hide behind
  for (const [x0, z0, n] of outcrops()) for (let i = 0; i < n; i++) { const a = i * 2.4 + z0, q = .72, ring = i ? 1.32 * q * (1 + (i > 6 ? 1 : 0)) : 0, x = x0 + Math.cos(Math.round(a / 1.0472) * 1.0472) * ring + (R() - .5) * .3, z = z0 + Math.sin(Math.round(a / 1.0472) * 1.0472) * ring + (R() - .5) * .3, h = height(x, z), up = i ? .75 + R() * 1.5 : 1.7 + R() * 1.1; if (path(x, z) > .15) continue; put(x, z, h + up, q, up > 1.5, h - 1.2); solids.push({ x, z, r: q * .92, top: h + up }); }
  mountain(put, solids, R);
  const stacks = [[43, -34, 5.5, 13], [50, -40, 3.4, 7], [66, -92, 9, 24], [80, -84, 5, 12], [34, -118, 7, 16], [118, -170, 15, 36], [142, -158, 8, 17], [48, 26, 4, 8], [92, -30, 6, 11], [210, -330, 26, 52], [176, -345, 14, 28], [20, -230, 18, 40], [44, -222, 9, 17]];
  for (const [sx, sz, rad, H] of stacks) {
    const q = Math.max(.75, rad / 7), qx = q * 1.74, qz = q * 1.5, n = Math.ceil(rad / qz) + 1;
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      const x = (i + (j & 1) * .5) * qx, z = j * qz, d = Math.hypot(x, z * 1.15) / rad; if (d > 1 + R() * .12) continue;
      const lvl = Math.pow(1 - d * .82, .55), top = H * (d < .35 ? .92 + R() * .08 : lvl * (.62 + R() * .5)); put(sx + x, sz + z, Math.max(.5, top), q, d < .62, -5); if (Math.abs(sx + x) < 106 && Math.abs(sz + z) < 106) solids.push({ x: sx + x, z: sz + z, r: q * .92, top: Math.max(.5, top) });
    }
  }
  const hex = new T.CylinderGeometry(1, 1.04, 1, 6, 1).toNonIndexed(); hex.computeVertexNormals();
  const stone = toon({ color: '#ffffff' });
  return { stacks, meshes: batch(scene, hex, stone, body.concat(cap), { colors: bc.concat(cc), kind: 'rock', tile: 44 }) };
}
function palmGeometry(seed) {
  const k = new Kit(seed, .04), R = k.r, H = 6.2 + R() * 1.8, lean = 1.4 + R() * 1.2, n = 9, at = t => [lean * t * t, H * t, .3 * Math.sin(t * 3)];
  const sw = y => Math.pow(clamp(y / H), 2) * .22;
  for (let i = 0; i < n; i++) { const a = new T.Vector3(...at(i / n)), b = new T.Vector3(...at((i + 1) / n)), d = b.clone().sub(a), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()), 'YXZ'), w = .30 - .015 * i, mid = a.clone().add(b).multiplyScalar(.5);
    k.cyl(w * 1.18, w * .86, d.length() + .04, 7, i % 2 ? '#a8623f' : '#94523c', { p: mid.toArray(), r: [e.x, e.y, e.z], sway: () => sw(mid.y) }); }
  const top = new T.Vector3(...at(1));
  for (let i = 0; i < 4; i++) k.add(new T.IcosahedronGeometry(.2, 0), '#7a3f2c', { p: [top.x + Math.cos(i * 1.6) * .28, top.y - .18, top.z + Math.sin(i * 1.6) * .28], sway: () => .22 });
  const count = 11;
  for (let f = 0; f < count; f++) {                        // each frond is a folded, drooping blade with cut edges
    const L = 2.9 + R() * .9, up = .35 + R() * .75, seg = 7, pos = [], pt = (t, side) => { const x = L * t * (1 - .12 * t), y = up * Math.sin(t * 2.1) * .95 - 1.9 * t * t * (1.15 - up * .5), w = .56 * Math.sin(Math.PI * Math.min(1, t * .88 + .1)); return [x, y - Math.abs(side) * w * .5, side * w]; };
    for (let s = 0; s < seg; s++) for (const side of [-1, 1]) { const a = pt(s / seg, 0), b = pt((s + 1) / seg, 0), c = pt((s + .15) / seg, side), d = pt((s + .82) / seg, side * .82); const o = side > 0 ? [a, c, d, a, d, b] : [a, d, c, a, b, d]; for (const v of o) pos.push(...v); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    k.add(g, ['#5f9a3a', '#7fae37', '#4b8640', '#a3b83a'][f % 4], { p: top.toArray(), r: [0, f / count * Math.PI * 2 + R() * .4, 0], rough: 0, sway: x => .22 + Math.pow(clamp(x / L), 1.5) * .9 });
  }
  return k.geometry();
}
function palms(scene, stacks) {
  const spots = [[13.5, -9], [15, -11.5], [4.5, 14], [21.5, 2], [11, -34], [14, -38], [4, 3], [-2, 9], [-3, -34], [-17, -22], [-20, -13], [-15, 6], [-24, 4], [9, -52], [12, -58], [-6, -48], [-32, -20], [-36, 6], [17, 24], [10, 30], [2, -70], [8, -82], [-26, -40], [-12, -62]];
  { const Q = rng(818); for (let i = 0; i < 3000 && spots.length < 62; i++) { const x = -98 + Q() * 112, z = -98 + Q() * 196; if (inland(x, z) < 5 || inland(x, z) > 38 || woods(x, z) > .5 || clearing(x, z, 2) || steep(x, z) > .5 || path(x, z) > .05 || Math.hypot(x - 14, z - 5) < 14 || spots.some(s => Math.hypot(s[0] - x, s[1] - z) < 9) || posts(solids, x, z).some(s => Math.hypot(s.x - x, s.z - z) < s.r + 1.2)) continue; spots.push([x, z]); } }
  const R = rng(21), lists = [[], [], []];
  spots.forEach(([x, z], i) => { const s = .85 + R() * .4; if (path(x, z) > .3) x -= 3; if (water(x, z) > -9 || inRiver(x, z, 1.5) || clearing(x, z, 1.5)) return; lists[i % 3].push(M4(x, height(x, z) - .15, z, R() * 6.28, s)); solids.push({ x, z, r: .38 * s, top: 99 }); });
  for (const [x, z, rad, H] of stacks) if (rad > 5) for (let i = 0; i < 3; i++) lists[i].push(M4(x + (R() - .5) * rad * .5, H * .9, z + (R() - .5) * rad * .5, R() * 6.28, .7 + rad * .05));
  const mat = toon({ vertexColors: true, side: T.DoubleSide, sway: 1, ink: 1 });
  return lists.flatMap((l, i) => batch(scene, palmGeometry(31 + i * 7), mat, l));
}
function meadow(scene, quality) {
  const R = rng(77), pos = [], sw = [], col = [], up = [], ix = [], N = 6;    // one tuft: six bent blades
  for (let b = 0; b < N; b++) { const a = b / N * 6.28 + R(), h = .34 + R() * .34, w = .045 + R() * .03, l = .1 + R() * .16, bx = Math.cos(a) * .1, bz = Math.sin(a) * .1, px = -Math.sin(a) * w, pz = Math.cos(a) * w;
    const v = [[bx - px, 0, bz - pz], [bx + px, 0, bz + pz], [bx + Math.cos(a) * l * .4 + px * .7, h * .6, bz + Math.sin(a) * l * .4 + pz * .7], [bx + Math.cos(a) * l * .4 - px * .7, h * .6, bz + Math.sin(a) * l * .4 - pz * .7], [bx + Math.cos(a) * l, h, bz + Math.sin(a) * l]];
    ix.push(...[0, 1, 2, 0, 2, 3, 3, 2, 4].map(i => b * 5 + i)); for (let i = 0; i < 5; i++) { pos.push(...v[i]); up.push(0, 1, 0); const t = v[i][1] / h; sw.push(t * t * .22); const s = .72 + t * .5; col.push(s, s, s * .9); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('sway', new T.Float32BufferAttribute(sw, 1)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(up, 3)); g.setIndex(ix);
  const list = [], cs = [], tones = ['#b3bd35', '#93a82e', '#cfc53f', '#7f9b30', '#dfae3e'].map(h => new T.Color(h)), low = quality === 'low', want = low ? 13000 : 50000;
  for (let i = 0; i < want * 4 && list.length < want; i++) {
    const near = i % 3 === 0, x = near ? -12 + (R() - .5) * 52 : -41 + (R() - .5) * 118, z = near ? -14 + (R() - .5) * 60 : (R() - .5) * 206, d = inland(x, z) + (noise(x * .35, z * .35) - .5) * 5;
    if (d < 8.4 || path(x, z) > .25 || steep(x, z) > .7 || noise(x * .16, z * .16 + 30) < .34 + R() * .16 || water(x, z) > -9 || clearing(x, z, -.3) || vents.some(v => Math.abs(v.x - x) < 2.3 && Math.abs(v.z - z) < 2.3) || woods(x, z) > .35 && R() < .7) continue;
    list.push(M4(x, height(x, z) - .03, z, R() * 6.28, .6 + R() * .6)); cs.push(tones[Math.floor(noise(x * .2, z * .2 + 60) * 4.4 + R() * .55)] ?? tones[0]);
  }
  // most tufts are only there near the eye and shrink into the ground further off; every fourth is seen from afar
  for (const [pick, far, tile] of [[i => i % 4 > 0, low ? 24 : 36, 22], [i => i % 4 === 0, low ? 45 : 85, 44]]) batch(scene, g, toon({ vertexColors: true, side: T.DoubleSide, sway: 1, ink: 0, fade: far }), list.filter((_, i) => pick(i)), { cast: false, colors: cs.filter((_, i) => pick(i)), tile, far });
  // low broad-leaved shrubs break up the edges of the paths and cliffs
  const k = new Kit(9, .03); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28, q = new T.BufferGeometry(), L = .62 + k.r() * .3, p = [[0, 0, 0], [L * .45, .30, .17], [L, .20 + k.r() * .2, 0], [0, 0, 0], [L, .26, 0], [L * .45, .30, -.17]]; q.setAttribute('position', new T.Float32BufferAttribute(p.flat(), 3)); q.computeVertexNormals(); k.add(q, ['#4c7f3e', '#639440', '#3d6d43'][i % 3], { r: [0, a, .12], rough: 0, sway: x => x * .12 }); }
  const sh = []; for (let i = 0; i < 3600 && sh.length < 420; i++) { const wide = i % 3 > 0, x = wide ? -41 + (R() - .5) * 116 : -18 + (R() - .5) * 70, z = wide ? (R() - .5) * 200 : -18 + (R() - .5) * 90, d = inland(x, z); if (d < 9 || water(x, z) > -9 || clearing(x, z, .3) || vents.some(v => Math.abs(v.x - x) < 2.6 && Math.abs(v.z - z) < 2.6) || steep(x, z) > .6 || path(x, z) > .1) continue; const pe = path(x + 1.4, z) + path(x - 1.4, z) + path(x, z + 1.4); if (pe < .2 && R() > .3) continue; sh.push(M4(x, height(x, z), z, R() * 6, .7 + R() * .9)); }
  batch(scene, k.geometry(), toon({ vertexColors: true, side: T.DoubleSide, sway: 1, fade: 95 }), sh, { far: 95, tile: 50 });
  const peb = [], pc = [], stone = ['#a86f66', '#8a5862', '#c58d74'].map(h => new T.Color(h)); for (let i = 0; i < 700 && peb.length < 230; i++) { const x = 8 + (R() - .5) * 60, z = -14 + (R() - .5) * 100, d = inland(x, z); if (d < -1.5 || steep(x, z) > .7 || water(x, z) > -9 || clearing(x, z, .8)) continue; const s = R() < .08 ? .5 + R() * .5 : .07 + R() * .2; if (path(x, z) > .3 && s > .25) continue; peb.push(M4(x, height(x, z) + s * .15, z, R() * 6, [s * 1.3, s * .8, s], R(), R())); pc.push(stone[Math.floor(R() * 3)]); if (s > .5) solids.push({ x, z, r: s, top: height(x, z) + s }); }
  // wet stones along the river
  for (let i = 0; i < 1500 && peb.length < 480; i++) { const x = -76 + R() * 98, z = riverZ(x) + (R() < .5 ? -1 : 1) * (WIDE * .75 + R() * 2.2), s = R() < .14 ? .4 + R() * .35 : .12 + R() * .22; if (steep(x, z) > .9 || path(x, z) > .2 || clearing(x, z, .5)) continue; peb.push(M4(x, height(x, z) + s * .15, z, R() * 6, [s * 1.3, s * .85, s], R(), R())); pc.push(stone[Math.floor(R() * 3)]); if (s > .5) solids.push({ x, z, r: s, top: height(x, z) + s * .8 }); }
  batch(scene, new T.IcosahedronGeometry(1, 0), toon({ color: '#fff' }), peb, { colors: pc, far: 80, tile: 50 });
}
// steam vents: a ring of stones with a white plume, on the nearest clear, level spot to each of these places
function steam(scene, solids, low) {
  const at = [[-19, -36], [-45, 44], [6, -58], [-86, -22], [-70, 72], [2, 56], [-46, -62]], ok = (x, z) => inland(x, z) > 9 && steep(x, z) < .4 && path(x, z) < .3 && water(x, z) < -9 && !clearing(x, z, 2.5) && !solids.some(s => Math.hypot(s.x - x, s.z - z) < s.r + 2.2);
  for (const [x, z] of at) { search: for (let r = 0; r < 14; r++) for (let i = 0; i < 8; i++) { const X = x + Math.cos(i * .785) * r, Z = z + Math.sin(i * .785) * r; if (ok(X, Z)) { vents.push({ x: X, y: height(X, Z), z: Z }); break search; } } }
  const k = new Kit(77, .06); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; k.cyl(.20, .30, .34 + k.r() * .16, 6, i % 2 ? '#8a5862' : '#a86f66', { p: [Math.cos(a) * 1.12, .10, Math.sin(a) * 1.12] }); } k.cyl(1.0, 1.05, .10, 9, '#bff0e6', { p: [0, .05, 0], rough: .02 });
  batch(scene, k.geometry(), toon({ vertexColors: true, side: T.DoubleSide }), vents.map(v => M4(v.x, v.y, v.z)), { tile: 60, kind: 'rock' }); puffs(scene, vents.map(v => [v.x, v.y + .1, v.z, .42, .42, 6.5, .30, .62]), '#e9fbf6', low ? 14 : 34);
}
export const HUT = { x: -4.2, z: -13.5, ry: .42 };
function lookout(scene) {
  const { x, z, ry } = HUT, y0 = height(x, z), k = new Kit(3, .045).at(x, y0, z, ry), F = 3.1, W = 2.1, D = 1.8;   // local +x looks out to sea
  const wood = ['#b9713f', '#a4602f', '#c98349', '#8f5230'], pick = i => wood[(i * 7 + 3) % 4], iron = '#5a5470', rust = '#b5532f', ropeC = '#e6c07f';
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const px = sx * (W - .15), pz = sz * (D - .15); k.beam([px * 1.16, -1.2, pz * 1.16], [px, F, pz], .15, '#7d472c', 7); k.beam([px, F, pz], [px * .97, F + 2.35, pz * .97], .11, '#7d472c', 7);
    for (const h of [.9, F - .35]) { const f = 1.16 - .16 * (h + 1.2) / (F + 1.2); for (let i = 0; i < 3; i++) k.cyl(.19, .19, .055, 8, ropeC, { p: [px * f, h + i * .06, pz * f], rough: .01 }); }
    const c = Math.cos(ry), s = Math.sin(ry), qx = px * 1.13, qz = pz * 1.13; solids.push({ x: x + qx * c + qz * s, z: z - qx * s + qz * c, r: .3, top: 99 });
  }
  k.beam([-W * 1.1, .3, -D * 1.1], [W, F - .5, -D], .07, '#8f5230').beam([W * 1.1, .3, -D * 1.1], [-W, F - .5, -D], .07, '#a4602f').beam([-W * 1.1, .3, -D * 1.1], [-W, F - .5, D], .07, '#8f5230').beam([W * 1.1, .3, D * 1.1], [W, F - .5, -D], .07, '#a4602f');
  for (const s of [-1, 1]) k.box(W * 2 + .7, .2, .2, '#7d472c', { p: [0, F - .08, s * (D - .2)] });
  for (let i = 0; i < 11; i++) k.box(W * 2 + .5 + (i % 3) * .14, .1, .35, pick(i), { p: [0, F + .08, -D - .05 + i * .37], r: [0, (k.r() - .5) * .03, 0] });
  // half walls: uneven planks, open window band above; a hatch gap on the seaward side
  const wall = (n, w, f) => { for (let i = 0; i < n; i++) f(i, -w + (i + .5) * (2 * w / n), .95 + k.r() * .16); };
  wall(9, W, (i, t, h) => k.box(.43, h, .09, pick(i + 1), { p: [t, F + .13 + h / 2, -D], r: [0, 0, (k.r() - .5) * .05] })); wall(9, W, (i, t, h) => i !== 4 && i !== 5 && k.box(.43, h, .09, pick(i + 4), { p: [t, F + .13 + h / 2, D], r: [0, 0, (k.r() - .5) * .05] }));
  wall(8, D, (i, t, h) => k.box(.09, h, .41, pick(i + 2), { p: [W, F + .13 + h / 2, t], r: [(k.r() - .5) * .05, 0, 0] })); wall(8, D, (i, t) => k.box(.09, 2.1, .41, pick(i), { p: [-W, F + 1.18, t], r: [(k.r() - .5) * .03, 0, 0] }));
  k.box(W * 2 + .25, .1, .2, '#c98349', { p: [0, F + 1.2, -D] }).box(.2, .1, D * 2 + .25, '#c98349', { p: [W, F + 1.2, 0] });
  // patched metal: riveted plates over the wood
  const plate = (p, r, w, h, c) => { k.box(w, h, .05, c, { p, r, rough: .03 }); const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(...r, 'YXZ')); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const v = new T.Vector3(a * (w / 2 - .08), b * (h / 2 - .08), .04).applyMatrix4(m); k.box(.055, .055, .055, '#e8b45a', { p: [p[0] + v.x, p[1] + v.y, p[2] + v.z], r, rough: 0 }); } };
  plate([W + .08, F + .62, .5], [0, Math.PI / 2, .06], 1.05, .72, iron); plate([W + .1, F + .5, -.75], [0, Math.PI / 2, -.09], .72, .6, rust); plate([.75, F + .62, D + .08], [0, 0, -.05], .9, .7, rust); plate([-1.3, F + .58, D + .08], [0, 0, .08], .8, .62, iron);
  // pitched roof of mismatched sheets
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const c = [rust, '#c8693a', iron, '#9c4530', '#d98a45', '#6b5f7c'][(i * 2 + (s > 0 ? 1 : 0)) % 6]; k.box(.88, .07, 2.55 + k.r() * .2, c, { p: [-W - .05 + i * .84, F + 2.72 + (i % 2) * .035, s * 1.13], r: [s * .5, 0, 0], rough: .06 }); for (const u of [-.28, 0, .28]) k.box(.05, .06, 2.4, c, { p: [-W - .05 + i * .84 + u, F + 2.77 + (i % 2) * .035, s * 1.13], r: [s * .5, 0, 0], rough: .02 }); }
  k.beam([-W - .6, F + 3.36, 0], [W + .55, F + 3.36, 0], .1, '#7d472c', 6); for (const e of [-1, 1]) for (const s of [-1, 1]) k.beam([e * W, F + 2.3, s * D * 1.2], [e * W, F + 3.35, 0], .07, '#7d472c', 5);
  for (let i = 0; i < 9; i++) k.box(.62, .07, .2, pick(i), { p: [-.02, .25 + i * .35, D + 1.5 - i * .165] }); k.beam([-.33, -.3, D + 1.74], [-.33, F + .5, D - .05], .055, '#7d472c').beam([.29, -.3, D + 1.74], [.29, F + .5, D - .05], .055, '#7d472c');
  k.rope([W + .1, F + 2.2, -D], [W + .1, F + 2.2, D], .35, ropeC).rope([-W, F + 2.25, D + .1], [W, F + 2.2, D + .1], .42, ropeC); k.rope([W, F + 3.3, 0], [W + 4.2, -.2, 2.6], .3, ropeC).cyl(.09, .12, .8, 6, '#7d472c', { p: [W + 4.2, .05, 2.6], r: [0, 0, -.3] });
  const cols = ['#ffb52e', '#28b5a6', '#f25c3d', '#f6e3b8']; for (let i = 0; i < 9; i++) { const t = (i + .7) / 10, g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, 0, -.17, 0, -.42, 0, 0, 0, .17], 3)); g.computeVertexNormals(); k.add(g, cols[i % 4], { p: [W + 4.2 * t, F + 3.3 - (F + 3.5) * t - Math.sin(t * Math.PI) * .3, 2.6 * t], r: [0, -.55 + Math.PI / 2, 0], rough: 0, sway: (a, b) => -b * .5 }); }
  k.box(.3, .1, .3, '#3a3050', { p: [W - .1, F + 1.95, D - .1] }).box(.2, .26, .2, '#ffd36b', { p: [W - .1, F + 1.78, D - .1], vary: 0 }).box(.26, .06, .26, '#3a3050', { p: [W - .1, F + 1.62, D - .1] });
  const m = new T.Mesh(k.geometry(), toon({ vertexColors: true, side: T.DoubleSide, sway: 1 })); m.castShadow = m.receiveShadow = true; scene.add(m);
  // our mark on a flag: a hexagon split by a bolt
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160; const g = cv.getContext('2d'); g.fillStyle = '#2b1746'; g.fillRect(0, 0, 256, 160); g.fillStyle = '#ffb52e'; g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(128 + 58 * Math.cos(i * Math.PI / 3), 80 + 58 * Math.sin(i * Math.PI / 3)); g.fill(); g.fillStyle = '#2b1746'; g.beginPath(); [[142, 18], [102, 88], [126, 88], [110, 144], [156, 70], [131, 70], [150, 18]].forEach(p => g.lineTo(...p)); g.fill();
  const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; const fg = new T.PlaneGeometry(1.9, 1.15, 10, 3); fg.translate(.95, 0, 0); fg.setAttribute('sway', new T.Float32BufferAttribute(Array.from({ length: fg.attributes.position.count }, (_, i) => fg.attributes.position.getX(i) * .32), 1));
  const flag = new T.Mesh(fg, toon({ map: tx, side: T.DoubleSide, sway: 1 })); const pole = new T.Vector3(-W, 0, 0).applyAxisAngle(new T.Vector3(0, 1, 0), ry); flag.position.set(x + pole.x, y0 + F + 5.3, z + pole.z); flag.rotation.y = 2.75; flag.castShadow = true; scene.add(flag);
  const pk = new Kit(4, .02).beam([0, 0, 0], [0, 3.3, 0], .06, '#7d472c', 6).add(new T.IcosahedronGeometry(.13, 0), '#ffb52e', { p: [0, 3.35, 0] }); const pm = new T.Mesh(pk.geometry(), m.material); pm.position.set(flag.position.x, y0 + F + 2.7, flag.position.z); pm.castShadow = true; scene.add(pm);
  return m;
}
function crateGeometry(seed, tint) {
  const k = new Kit(seed, .03), w = ['#c98349', '#b9713f', '#d79255']; k.box(.92, .82, .92, '#7d472c', { p: [0, .45, 0] });
  for (const a of [0, 1, 2, 3]) { k.at(0, 0, 0, a * Math.PI / 2); for (let i = 0; i < 4; i++) k.box(.22, .8, .06, w[(i + a) % 3], { p: [-.345 + i * .23, .45, .47], rough: .02 }); k.box(1.06, .13, .08, tint, { p: [0, .12, .5] }).box(1.06, .13, .08, tint, { p: [0, .8, .5] }); for (const s of [-1, 1]) for (const h of [.12, .8]) k.box(.06, .06, .05, '#e8b45a', { p: [s * .44, h, .55], rough: 0 }); }
  k.at(); for (let i = 0; i < 4; i++) k.box(1, .06, .23, w[i % 3], { p: [0, .9, -.37 + i * .245], rough: .02 }); return k.geometry();
}
function supplies(scene) {
  const mat = toon({ vertexColors: true, side: T.DoubleSide }), groups = [[], []], put = (g, x, z, ry, up = 0, s = 1) => { const y = height(x, z) - .04 + up; groups[g].push(M4(x, y, z, ry, s)); if (!up) solids.push({ x, z, r: .62 * s, top: y + .95 * s }); };
  put(0, 5.6, -3.6, .3); put(1, 6.7, -4.4, .9); put(0, 6.1, -4.0, .55, .93, .85); put(1, -7.6, -10.2, .2); put(0, -6.4, -9.6, 1.1, 0, .8); put(0, 12.5, -20, .4); put(1, 11.6, -20.9, 1.2, 0, 1.15); put(1, 1.8, -24.2, .7);
  const a = groups.map((l, i) => batch(scene, crateGeometry(51 + i, i ? '#28a99b' : '#f0672f'), mat, l, { tile: 200 })).flat();
  const b = new Kit(61, .02); b.cyl(.36, .36, .95, 12, '#a4602f', { p: [0, .48, 0] }).cyl(.42, .42, .3, 12, '#b9713f', { p: [0, .48, 0] }); for (const h of [.14, .33, .64, .84]) b.cyl(.415, .415, .07, 12, '#5a5470', { p: [0, h, 0], rough: 0 }); b.cyl(.31, .31, .05, 12, '#7d472c', { p: [0, .97, 0] });
  const bl = [[7.9, -3.5, 0], [-8.6, -11.2, 1], [-1.4, -16.8, 2], [13.6, -19.4, 1]].map(([x, z, r]) => { solids.push({ x, z, r: .45, top: height(x, z) + .97 }); return M4(x, height(x, z) - .03, z, r); }); a.push(...batch(scene, b.geometry(), mat, bl, { tile: 200 }));
  // a rowing boat pulled up on the sand
  const k = new Kit(71, .03), L = 2.1, ring = (t, y) => { const w = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t), 2.6))) * (.55 + y * .5); return [t * L * (1 + y * .1), y * .72 + Math.pow(Math.abs(t), 3) * .3 * y, w]; };
  for (const s of [-1, 1]) for (let j = 0; j < 3; j++) { const pos = []; for (let i = 0; i < 10; i++) { const p = (q, y) => { const v = ring(-1 + q / 5, y); return [v[0], v[1], v[2] * s]; }, a1 = p(i, j / 3), b1 = p(i + 1, j / 3), c1 = p(i, (j + 1) / 3 + .04), d1 = p(i + 1, (j + 1) / 3 + .04); pos.push(...a1, ...b1, ...c1, ...b1, ...d1, ...c1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); k.add(g, ['#28a99b', '#f6e3b8', '#f0672f'][j], { rough: 0, vary: .02 }); }
  for (const t of [-.45, .1, .55]) k.box(.3, .06, 1.35 * Math.sqrt(1 - t * t), '#c98349', { p: [t * L, .5, 0] }); k.box(3.2, .07, .16, '#7d472c', { p: [0, .02, 0] }).beam([-1.4, .55, .3], [1.7, .85, .75], .035, '#c98349').box(.5, .04, .2, '#c98349', { p: [1.85, .87, .78], r: [0, -.15, .1] });
  const boat = new T.Mesh(k.geometry(), mat), bx = 15.6, bz = -1.5; boat.position.set(bx, height(bx, bz) + .02, bz); boat.rotation.set(.16, .75, .05, 'YXZ'); boat.castShadow = boat.receiveShadow = true; scene.add(boat); solids.push({ x: bx, z: bz, r: 1.15, top: 1.6 }, { x: bx + 1, z: bz - 1, r: .8, top: 1.6 }, { x: bx - 1, z: bz + 1, r: .8, top: 1.6 }); a.push(boat);
  return a;
}
// practice targets: hinged boards that fall when hit and stand up again
function targets(scene) {
  const mat = toon({ vertexColors: true, side: T.DoubleSide });
  return [[4.6, -20.5], [-9.5, -21.5], [-15.5, -13], [12.5, -28.5], [-1, -30.5]].map(([x, z], i) => {
    const k = new Kit(80 + i, .02); k.box(.09, 1.0, .07, '#7d472c', { p: [-.2, .5, 0] }).box(.09, 1.0, .07, '#7d472c', { p: [.2, .5, 0] });
    const hex = (r, c, z0) => k.cyl(r, r, .07, 6, c, { p: [0, 1.35, z0], r: [Math.PI / 2, 0, 0], rough: .015 }); hex(.52, '#2b1746', 0); hex(.40, '#f6e3b8', .035); hex(.26, '#f25c3d', .07); hex(.11, '#ffb52e', .105);
    const m = new T.Mesh(k.geometry(), mat); m.castShadow = m.receiveShadow = true; const g = new T.Group(); g.add(m); g.position.set(x, height(x, z) - .05, z); g.rotation.y = Math.atan2(9 - x, 6 - z); scene.add(g); return { group: g, mesh: m, down: 0, tilt: 0, hp: 60 };
  });
}
function gulls(scene) {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, 0, .25, 0, 0, -.3, 1.2, 0, -.12, 0, 0, -.3, 0, 0, .25, -1.2, 0, -.12], 3)); g.computeVertexNormals();
  const m = new T.MeshBasicMaterial({ color: '#2b1433', side: T.DoubleSide }), list = Array.from({ length: 9 }, (_, i) => { const b = new T.Mesh(g.clone(), m); b.userData = { r: 26 + i * 7, s: .1 + (i % 4) * .025, p: i * 1.9, h: 15 + (i % 5) * 4 }; b.frustumCulled = false; scene.add(b); return b; });
  return t => { for (const b of list) { const u = b.userData, a = u.p + t * u.s; b.position.set(38 + Math.cos(a) * u.r, u.h + Math.sin(t * .6 + u.p) * 1.5, -45 + Math.sin(a) * u.r); b.rotation.y = -a; const f = Math.sin(t * 5 + u.p * 3) * (Math.sin(t * .7 + u.p) > -.2 ? .5 : .08), q = b.geometry.attributes.position; q.setY(2, f); q.setY(5, f); q.needsUpdate = true; } };
}
export function build(scene, quality) {
  const low = quality === 'low'; ground(scene, quality); const hut = lookout(scene), homes = makeHomes(scene, solids, low, HUT), rock = basalt(scene), trees = palms(scene, rock.stacks), props = supplies(scene), tg = targets(scene), wild = makeWild(scene, solids, low); steam(scene, solids, low); meadow(scene, quality); const birds = gulls(scene);
  return { fires: homes.fires, stacks: rock.stacks, targets: tg, wild, hittable: [hut, ...props, ...rock.meshes, ...trees, ...homes.hits, ...wild.hits], update(t, eye) { birds(t); homes.update(); wild.update(eye); } };
}
