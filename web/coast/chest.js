// What you see of the loot: storm chests that swing open, and guns and flasks turning above the ground on a ring in the colour of their worth.
import * as T from 'three';
import { Kit } from './kit.js';
import { toon, time } from './toon.js';
import { height, clamp } from './land.js';
import { GUNS, TIERS, FLASK } from './guns.js';
import { gunShape } from './rifle.js';
import { makeFlask } from './tonic.js';
import { chestSpots, ITEMS } from './loot.js';
const HEX = n => Array.from({ length: n }, (_, i) => i * Math.PI * 2 / n), W = .92, D = .56, H = .36;
function box() {                                           // a sea chest of dark timber on brass feet; the front carries the hexagon and bolt
  const k = new Kit(41, .012), wood = '#7a3f8c', dark = '#2b1746', brass = '#ffb52e', teal = '#28a99b'; k.box(W, H, D, wood, { p: [0, H / 2 + .04, 0] }).box(W - .10, .03, D - .10, '#12091f', { p: [0, H + .03, 0], rough: 0 });
  for (const x of [-1, 1]) { k.box(.09, H + .05, D + .05, brass, { p: [x * (W / 2 - .06), H / 2 + .04, 0] }); for (const z of [-1, 1]) k.box(.14, .08, .14, dark, { p: [x * (W / 2 - .05), .04, z * (D / 2 - .04)] }); } k.box(W + .03, .05, D + .03, dark, { p: [0, .08, 0] }).box(W + .02, .045, D + .02, brass, { p: [0, H + .02, 0] }).box(W - .12, .05, D - .12, '#0c0616', { p: [0, H + .03, 0] });
  k.cyl(.15, .15, .05, 6, dark, { p: [0, .23, D / 2 + .02], r: [Math.PI / 2, 0, 0], rough: 0 }).cyl(.115, .115, .05, 6, teal, { p: [0, .23, D / 2 + .035], r: [Math.PI / 2, 0, 0], rough: 0 });
  const B = [[.012, .046], [-.030, -.006], [-.006, -.006], [-.014, -.048], [.030, .008], [.006, .008]].map(([x, y]) => new T.Vector2(x * 1.7, y * 1.7)), g = new T.ExtrudeGeometry(new T.Shape(B), { depth: .03, bevelEnabled: false }); k.add(g, '#fff3d6', { p: [0, .23, D / 2 + .05], rough: 0 }); return k.geometry();
}
function lid() {                                           // half a barrel, hinged at the back
  const k = new Kit(42, .010), wood = '#8d4a9e', brass = '#ffb52e', dark = '#2b1746', n = 5, R = D / 2 + .01; for (let i = 0; i < n; i++) { const a = (i + .5) / n * Math.PI, w = 2 * R * Math.sin(Math.PI / n / 2) + .02; k.box(W, .07, w, i % 2 ? wood : '#7a3f8c', { p: [0, Math.sin(a) * R * .74, D / 2 + Math.cos(a) * R], r: [Math.PI / 2 - a, 0, 0] }); for (const x of [-1, 1]) k.box(.095, .09, w + .01, brass, { p: [x * (W / 2 - .06), Math.sin(a) * R * .74 + .008, D / 2 + Math.cos(a) * R], r: [Math.PI / 2 - a, 0, 0] }); }
  for (const x of [-1, 1]) k.cyl(R, R, .06, 10, '#5d2f6e', { p: [x * (W / 2 - .05), -.0, D / 2], r: [0, 0, Math.PI / 2], s: [.74, 1, 1] }); k.box(.16, .12, .05, dark, { p: [0, .03, D + .02] }).box(.10, .07, .06, brass, { p: [0, .02, D + .03] }); return k.geometry();
}
const fade = (color, power) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, uniforms: { power: { value: power }, uTime: time },
  vertexShader: 'varying float h; varying vec3 c; void main(){ h = position.y; c = instanceColor; gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying float h; varying vec3 c; uniform float power, uTime; void main(){ float b = floor((1.-h)*5.)/5.; gl_FragColor = vec4(c, b*b*power*(.85+.15*sin(uTime*2.2))); }' });
export function makeChests(scene, solids) {
  const spots = chestSpots(solids), n = spots.length, mat = toon({ vertexColors: true, side: T.DoubleSide, fill: .16 }), inst = (g, m, count, shade = true) => { const x = new T.InstancedMesh(g, m, count); x.castShadow = x.receiveShadow = shade; x.frustumCulled = false; scene.add(x); return x; };
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(1, 1, 1), C = new T.Color(), at = (m, i, x, y, z, ry, rx = 0, s = 1, sy = s) => m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, 0, 'YXZ')), S.set(s, sy, s)));
  const body = inst(box(), mat, n), top = inst(lid(), mat, n), shaft = new T.CylinderGeometry(.62, .34, 1, 6, 1, true); shaft.translate(0, .5, 0); const glow = inst(shaft, fade('', .34), n + ITEMS, false); glow.renderOrder = 4; glow.setColorAt(0, C.set('#fff')); glow.count = 0;
  const angle = new Float32Array(n), lay = i => { const c = spots[i], a = -angle[i] * 1.95, bx = c.x - Math.sin(c.yaw) * D / 2, bz = c.z - Math.cos(c.yaw) * D / 2; at(top, i, bx, c.y + H + .05, bz, c.yaw, a); top.instanceMatrix.needsUpdate = true; }; spots.forEach((c, i) => { at(body, i, c.x, c.y - .02, c.z, c.yaw); lay(i); });
  // guns and flasks: one batch of drawing for each kind, filled anew every frame with those close enough to see
  const ringG = new T.CylinderGeometry(.46, .46, .04, 6, 1, true), rings = inst(ringG, new T.MeshBasicMaterial({ side: T.DoubleSide }), ITEMS, false); rings.setColorAt(0, C); rings.count = 0;
  const kinds = GUNS.flatMap((_, k) => TIERS.map((_, t) => { const m = gunShape(k, t).children.find(o => o.isMesh), x = inst(m.geometry, m.material, 16); x.receiveShadow = false; x.count = 0; return x; })), flasks = makeFlask().group.children.filter(o => o.isMesh).map(o => { const x = inst(o.geometry, o.material, 24); x.receiveShadow = false; x.count = 0; x.userData = { y: o.position.y }; return x; });
  const born = new Float32Array(ITEMS).fill(-9), was = new Uint8Array(ITEMS), tint = TIERS.map(t => new T.Color(t.color)), aqua = new T.Color('#69f5e6'), gold = new T.Color('#ffc24a'); let hum = 0;
  return { spots, get hum() { return hum; }, meshes: [body, top],
    // S is the loot of the match (loot.js); from is where the player is. first: do not play the jump out of the chest
    update(dt, L, from) {
      const t = time.value; let g = 0, r = 0; hum = 0; for (const k of kinds) k.count = 0; for (const f of flasks) f.count = 0;
      spots.forEach((c, i) => { const open = !!L?.chests[i].open, d = Math.hypot(c.x - from.x, c.z - from.z); if (open ? angle[i] < 1 : angle[i] > 0) { angle[i] = clamp(angle[i] + (open ? dt * 3.6 : -dt * 9)); lay(i); } if (!open && L) { if (d < 9) hum = Math.max(hum, 1 - d / 9); if (d < 90) { at(glow, g, c.x, c.y + .3, c.z, c.yaw, 0, 1, 2.6); glow.setColorAt(g++, gold); } } });
      if (L) for (const o of L.items) { if (o.on && !was[o.id]) born[o.id] = o.from !== null && t > 1 ? t : -9; was[o.id] = o.on ? 1 : 0; if (!o.on || Math.hypot(o.x - from.x, o.z - from.z) > 70) continue; const a = clamp((t - born[o.id]) / .55), c = o.from !== null ? spots[o.from] : null, x = c ? c.x + (o.x - c.x) * a : o.x, z = c ? c.z + (o.z - c.z) * a : o.z, y = (c ? c.y + .3 + (o.y - c.y - .3) * a : o.y) + Math.sin(a * Math.PI) * .9, bob = y + .48 + Math.sin(t * 2 + o.id) * .05, spin = t * 1.1 + o.id, col = o.k === FLASK ? aqua : tint[o.tier];
        if (o.k === FLASK) for (const f of flasks) { if (f.count < 24) { E.set(.18, spin, 0, 'YXZ'); Q.setFromEuler(E); P.set(0, f.userData.y * 2.1, 0).applyQuaternion(Q); f.setMatrixAt(f.count++, M.compose(P.add(S.set(x, bob + .1, z)), Q, S.set(2.1, 2.1, 2.1))); } } else { const k = kinds[o.k * 3 + o.tier]; if (k.count < 16) { P.set(0, -.05, -.2).applyAxisAngle(T.Object3D.DEFAULT_UP, spin); at(k, k.count++, x + P.x * 1.25, bob, z + P.z * 1.25, spin, -.22, 1.25); } }
        if (a >= 1) { at(rings, r, o.x, o.y + .05, o.z, t * .4, 0, 1 + Math.sin(t * 3 + o.id) * .05); rings.setColorAt(r++, col); if (o.k !== FLASK && o.tier) { at(glow, g, o.x, o.y + .05, o.z, 0, 0, .8, o.tier * 1.2); glow.setColorAt(g++, col); } } }
      glow.count = g; rings.count = r; for (const x of [glow, rings, ...kinds, ...flasks]) if (x.count) { x.instanceMatrix.needsUpdate = true; if (x.instanceColor) x.instanceColor.needsUpdate = true; }
    } };
}
