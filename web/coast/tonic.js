// Stormglass: a six-sided flask of bottled storm in a brass cage. Drinking one gives 50 shield.
// Also the storm crystals that take it away again.
import * as T from 'three';
import { Kit } from './kit.js';
import { toon, time } from './toon.js';
import { height } from './land.js';
export const SHIELD = 50, CARRY = 4, DRINK = 2.1;
const once = {}, shared = (k, f) => once[k] ??= f();
export function makeFlask() {
  const g = new T.Group(), brass = '#f2b13c', dark = '#33244a', add = (name, k, m) => { const x = new T.Mesh(shared(name, () => k().geometry()), shared(name + '-m', m)); x.castShadow = true; x.frustumCulled = false; g.add(x); return x; };
  add('cage', () => { const k = new Kit(5, .0015); k.cyl(.034, .034, .115, 6, '#2c6f7c', { p: [0, 0, 0], vary: 0 }).cyl(.017, .032, .030, 6, '#8fd8d4', { p: [0, .072, 0], vary: 0 }).cyl(.017, .017, .045, 6, '#8fd8d4', { p: [0, .107, 0], vary: 0 }).cyl(.023, .023, .013, 6, brass, { p: [0, .126, 0] });
  k.cyl(.043, .046, .020, 6, brass, { p: [0, -.062, 0] }).cyl(.043, .043, .012, 6, brass, { p: [0, .054, 0] }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; k.box(.008, .118, .008, brass, { p: [Math.sin(a) * .040, -.003, Math.cos(a) * .040], r: [0, a, 0] }); }
  k.box(.010, .030, .006, brass, { p: [-.007, .010, .0365], r: [0, 0, -.5] }).box(.010, .030, .006, brass, { p: [.007, -.012, .0365], r: [0, 0, -.5] }).rope([.02, .092, 0], [.055, .045, .01], .01, '#f2553a', .005); return k; }, () => toon({ vertexColors: true, side: T.DoubleSide, fill: .25 }));
  const liquid = add('storm', () => new Kit(6, 0).cyl(.0362, .0362, .1, 6, '#5ff0e0', { p: [0, .05, 0], vary: 0 }), () => new T.MeshBasicMaterial({ color: '#69f5e6' })); liquid.position.y = -.054; liquid.castShadow = false;
  const cork = add('cork', () => new Kit(7, .001).cyl(.018, .014, .032, 6, '#b9713f').cyl(.021, .021, .010, 6, dark, { p: [0, .018, 0] }), () => toon({ vertexColors: true })); cork.position.y = .142;
  return { group: g, cork, level(v) { liquid.scale.y = Math.max(.001, v); liquid.visible = v > .01; } };
}
export function makePickups(scene, count = 32) {
  const spots = [[12.6, 3.2], [2.6, -17.6], [-7.4, -17.5], [10.2, -24.5], [-19, -8], [14, -42]], ring = new T.CylinderGeometry(.42, .42, .035, 6, 1, true);
  const list = Array.from({ length: count }, (_, i) => { const [x, z] = spots[i] ?? [0, 0]; const f = makeFlask(), y = height(x, z), r = new T.Mesh(ring, shared('ring', () => new T.MeshBasicMaterial({ color: '#69f5e6', side: T.DoubleSide }))); f.group.scale.setScalar(2.1); r.position.set(x, y + .06, z); scene.add(f.group, r); f.group.visible = r.visible = i < spots.length; return { x, y, z, f, r, wait: 0, i, off: i >= spots.length }; });
  const float = p => { p.f.group.position.set(p.x, p.y + .62 + Math.sin(time.value * 2 + p.i) * .07, p.z); p.f.group.rotation.set(.18, time.value * 1.4 + p.i, 0); p.r.position.set(p.x, p.y + .06, p.z); p.r.scale.setScalar(1 + Math.sin(time.value * 3 + p.i) * .06); };
  return { list, show(k, from) { list.forEach((p, i) => { const s = k?.[i], on = !!s?.on && Math.hypot(s.x - from.x, s.z - from.z) < 75; p.f.group.visible = p.r.visible = on; if (on) { p.x = s.x; p.y = s.y; p.z = s.z; float(p); } }); }, reset() { list.forEach((p, i) => { p.wait = 0; if (spots[i]) { [p.x, p.z] = spots[i]; p.y = height(p.x, p.z); } p.f.group.visible = p.r.visible = !p.off; }); },
    update(dt, P, take) { for (const p of list) { if (p.off) continue; if (p.wait > 0) { p.wait -= dt; p.f.group.visible = p.r.visible = p.wait <= 0; continue; } float(p); if (Math.hypot(P.pos.x - p.x, P.pos.z - p.z) < 1.05 && Math.abs(P.pos.y - p.y) < 1.6 && take()) { p.wait = 20; p.f.group.visible = p.r.visible = false; } } } };
}
export function makeCrystals(scene, solids) {
  const list = [[18.2, -14.5], [-1.5, -23.2]].map(([x, z], n) => { const k = new Kit(90 + n, .03), y = height(x, z), c = ['#8a4be0', '#b07cff', '#6a35bd', '#d3b0ff'];
    for (let i = 0; i < 7; i++) { const a = i * 2.4, r = i ? .20 + (i % 3) * .10 : 0, h = i ? .55 + (i * 37 % 5) * .16 : 1.75; k.cyl(.0, i ? .13 : .22, h, 5, c[i % 4], { p: [Math.cos(a) * r, h * .45, Math.sin(a) * r], r: [Math.sin(a) * r * 1.3, a, -Math.cos(a) * r * 1.3] }); }
    const m = new T.Mesh(k.geometry(), toon({ vertexColors: true, fill: .55 })); m.position.set(x, y - .1, z); m.castShadow = true; scene.add(m); solids.push({ x, z, r: .42, top: y + 1.6 }); return { x, y, z, m, wait: 0 }; });
  return { meshes: list.map(c => c.m), update(dt, P, zap) { for (const c of list) { c.wait -= dt; const d = Math.hypot(P.pos.x - c.x, P.pos.z - c.z); if (d < 3.4 && Math.abs(P.pos.y - c.y) < 2.5 && c.wait <= 0) { c.wait = .7; zap(new T.Vector3(c.x, c.y + 1.45, c.z)); } } } };
}
