// Getting there: the Gull, an old harbour ferry with wings that carries everyone over the island; the storm kites they
// come down on; and the wall of the closing storm.
import * as T from 'three';
import { Kit } from './kit.js';
import { toon, time } from './toon.js';
import { NOISE } from './sky.js';
const HEX = r => Array.from({ length: 6 }, (_, i) => [Math.cos(i * Math.PI / 3) * r, Math.sin(i * Math.PI / 3) * r]);
const soup = p => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p.flat(2), 3)); return g; };
const BOLT = [[.012, .046], [-.030, -.006], [-.006, -.006], [-.014, -.048], [.030, .008], [.006, .008]], bolt = (s, d) => { const g = new T.ExtrudeGeometry(new T.Shape(BOLT.map(([x, y]) => new T.Vector2(x * s, y * s))), { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g; };

// a hexagonal sail, folded along the middle like a gull's wings, in the ranger's own colours
const sails = new Map(); let sailMat;
export function makeKite(C) {
  const key = [C.coat, C.trim, C.scarf, C.dark, C.brass].join(), made = sails.get(key) ?? sew(C); sails.set(key, made); sailMat ??= toon({ vertexColors: true, side: T.DoubleSide, fill: .2, ink: 1 });
  const m = new T.Mesh(made, sailMat), g = new T.Group(); m.castShadow = true; m.frustumCulled = false; g.add(m);
  return { group: g, open(v, t) { const e = v * v * (3 - 2 * v), pop = 1 + Math.sin(Math.min(1, v) * Math.PI) * .12; m.scale.set(Math.max(.04, e) * pop, .35 + .65 * e, .4 + .6 * e); m.rotation.z = Math.sin(t * 2.1) * .03; m.rotation.x = Math.sin(t * 1.7) * .025; } };
}
function sew(C) {
  const k = new Kit(12, .004), W = 1.75, D = 1.05, pt = (u, v) => { const x = u * W, z = v * D * (1 - Math.abs(u) * .42) - Math.abs(u) * .34; return [x, 1.0 + .36 * (1 - (Math.abs(u) - .45) ** 2 * 2.2) - .12 * v * v, z]; }, U = [-1, -.72, -.38, 0, .38, .72, 1];
  for (let i = 0; i < 6; i++) { const a = U[i], b = U[i + 1], p = []; for (const [v, w] of [[-1, 0], [0, 1]]) { const A = pt(a, v), B = pt(b, v), D_ = pt(a, w), E = pt(b, w); p.push([A, D_, B], [B, D_, E]); const lo = q => [q[0], q[1] - .035, q[2]]; p.push([lo(A), lo(B), lo(D_)], [lo(B), lo(E), lo(D_)]); } k.add(soup(p), i === 0 || i === 5 ? C.trim : i === 1 || i === 4 ? C.scarf : C.coat, { rough: 0, vary: .02 }); }
  for (const v of [-1, 1]) for (let i = 0; i < 6; i++) k.beam(pt(U[i], v), pt(U[i + 1], v), .022, C.dark, 5); k.beam(pt(0, -1), pt(0, 1), .03, C.dark, 5); for (const s of [-1, 1]) { k.beam(pt(s, -1), pt(s, 1), .024, C.dark, 5); for (const v of [-.8, .8]) k.beam([s * .235, 0, 0], pt(s * .6, v), .009, C.trim, 4); }
  k.beam([-.36, 0, 0], [.36, 0, 0], .022, C.brass, 6); k.add(bolt(5.4, .02), C.brass, { p: [0, 1.36, -.02], r: [-Math.PI / 2, 0, 0], rough: 0 });
  return k.geometry();
}

export const SEATS = Array.from({ length: 20 }, (_, i) => [(i % 2 ? 1 : -1) * (i % 4 < 2 ? .62 : 1.25), .02, 3.3 - Math.floor(i / 2) * .86]);
export function makeFerry(scene) {
  const g = new T.Group(), k = new Kit(41, .03), coral = '#f2603c', cream = '#ffe9c4', teal = '#1c8f93', wood = ['#b9713f', '#a4602f', '#c98349'], iron = '#4a3a63', brass = '#f2b13c', dark = '#33244a';
  // hull: ribs along the length, joined by planks of colour
  const S = [[-7.2, .55, .95, .25], [-5.6, 1.25, 1.35, -.45], [-3, 1.75, 1.15, -.95], [0, 1.9, 1.05, -1.1], [3, 1.8, 1.1, -1.05], [5.4, 1.3, 1.4, -.7], [7.4, .28, 1.95, .25]];      // z, half width, rail height, keel depth
  const rib = ([z, w, top, keel]) => [[-w * 1.06, top, z], [-w, .28, z], [-w * .74, keel * .55, z], [0, keel, z], [w * .74, keel * .55, z], [w, .28, z], [w * 1.06, top, z]];
  for (let i = 0; i < 6; i++) { const a = rib(S[i]), b = rib(S[i + 1]); for (let j = 0; j < 6; j++) { const c = j === 0 || j === 5 ? coral : j === 1 || j === 4 ? cream : teal; k.add(soup([[a[j], a[j + 1], b[j]], [b[j], a[j + 1], b[j + 1]]]), c, { rough: 0, vary: .05 }); } for (const j of [0, 6]) k.beam(a[j], b[j], .085, wood[i % 3], 6); for (const j of [1, 5]) k.beam(a[j], b[j], .05, dark, 5); }
  for (const [j, s] of [[0, 1], [6, -1]]) { const r = rib(S[j]); void s; k.add(soup([[r[0], r[1], r[6]], [r[6], r[1], r[5]], [r[1], r[2], r[5]], [r[5], r[2], r[4]], [r[2], r[3], r[4]]]), coral, { rough: 0 }); }
  for (let i = 0; i < 26; i++) { const z = -5.6 + i * .42, n = Math.max(0, S.findIndex(s => s[0] > z) - 1), u = (z - S[n][0]) / (S[n + 1][0] - S[n][0]), w = (S[n][1] + (S[n + 1][1] - S[n][1]) * u) * .86 - .04; k.box(w * 2, .07, .39, wood[i * 7 % 3], { p: [0, -.02, z], rough: .02 }); }
  for (const s of [-1, 1]) for (const [r, c, o] of [[.36, cream, 0], [.21, dark, .025], [.075, cream, .05]]) k.cyl(r, r, .05, 6, c, { p: [s * (1.13 + o) , .88 + (r < .1 ? .08 : 0), 6.05 + (r < .1 ? .08 : 0) ], r: [0, s * -.46, Math.PI / 2], rough: 0 });
  // wheelhouse at the back, under the wing
  k.box(1.9, 1.5, 1.5, cream, { p: [0, .75, -4.75] }).box(2.2, .14, 1.9, teal, { p: [0, 1.57, -4.75] }); for (const x of [-.55, 0, .55]) k.box(.42, .55, .06, '#ffd98a', { p: [x, 1.02, -3.98], rough: 0 }); for (const s of [-1, 1]) k.box(.06, .5, .6, '#ffd98a', { p: [s * .96, 1.02, -4.75], rough: 0 });
  // two spars of wing with patched cloth, struts, floats
  const wing = (s, u, v) => [s * (1.5 + u * 6.4), 2.72 + u * .62 - v * v * .10, -.55 + v * (1.35 - u * .42) - u * .35];
  for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) { const p = [], a = i / 6, b = (i + 1) / 6; for (const [v, w] of [[-1, 0], [0, 1]]) { const A = wing(s, a, v), B = wing(s, b, v), C = wing(s, a, w), D = wing(s, b, w), lo = q => [q[0], q[1] - .13, q[2]]; p.push([A, C, B], [B, C, D], [lo(A), lo(B), lo(C)], [lo(B), lo(D), lo(C)]); } k.add(soup(p), [cream, coral, cream, cream, teal, coral][i], { rough: 0, vary: .04 }); }
    for (const v of [-1, 1]) k.beam(wing(s, 0, v), wing(s, 1, v), .075, wood[1], 6); k.beam(wing(s, 1, -1), wing(s, 1, 1), .07, wood[0], 6); for (const u of [.3, .62]) k.beam(wing(s, u, -.9), wing(s, u, .9), .045, wood[2], 5);
    for (const z of [-1.4, .35]) { k.beam([s * 1.85, 1.0, z], [s * 1.62, 2.75, z], .07, wood[0], 6); k.beam([s * 1.9, .55, z], wing(s, .42, z < 0 ? -.8 : .8), .05, iron, 5); } k.cyl(.20, .26, 2.0, 6, teal, { p: [s * 6.6, 2.25, -.85], r: [Math.PI / 2, 0, 0] }).beam([s * 6.6, 2.3, -.85], wing(s, .8, 0), .05, iron, 5); }
  k.box(3.3, .14, 2.6, cream, { p: [0, 2.74, -.55] }).cyl(.62, .62, .20, 6, dark, { p: [0, 2.88, -.55] }).add(bolt(9, .06), brass, { p: [0, 3.01, -.55], r: [-Math.PI / 2, 0, 0], rough: 0 });
  // tail with two fins, flag, lamps, life rings
  for (const s of [-1, 1]) k.beam([s * .55, .95, -6.6], [s * 1.5, 2.3, -8.3], .08, wood[1], 6).add(soup([[[s * 1.5, 1.5, -7.6], [s * 1.62, 3.5, -8.6], [s * 1.5, 1.7, -9.1]], [[s * 1.5, 1.5, -7.6], [s * 1.5, 1.7, -9.1], [s * 1.62, 3.5, -8.6]]]), coral, { rough: 0 }); k.box(3.5, .10, .95, cream, { p: [0, 2.3, -8.4], r: [.06, 0, 0] });
  for (const [x, z, s] of [[-1.98, 1.7, 1], [1.98, 1.7, -1], [-1.95, -2.6, 1], [1.95, -2.6, -1]]) k.add(new T.TorusGeometry(.33, .10, 6, 10), z > 0 ? cream : coral, { p: [x, .72, z], r: [0, Math.PI / 2 * s, 0], rough: .01 });
  for (let i = 0; i < 9; i++) { const u = i / 9; k.box(.22, .28, .02, [coral, brass, teal][i % 3], { p: [0, 2.55 - Math.sin(u * Math.PI) * .25 + u * -.55, 1 + u * 6.2], r: [0, Math.PI / 2, Math.PI / 4], rough: 0 }); } k.rope([0, 2.85, .7], [0, 1.98, 7.3], .25, cream, .02);
  const body = new T.Mesh(k.geometry(), toon({ vertexColors: true, side: T.DoubleSide, fill: .12 })); body.castShadow = body.receiveShadow = true; body.frustumCulled = false; g.add(body);
  // engines: stormglass in brass cages, with four-bladed screws
  const screws = [], ek = () => { const e = new Kit(8, .012); e.cyl(.40, .46, 1.3, 6, dark, { r: [Math.PI / 2, 0, 0] }).cyl(.48, .48, .16, 6, brass, { p: [0, 0, .52], r: [Math.PI / 2, 0, 0] }).cyl(.48, .48, .16, 6, brass, { p: [0, 0, -.52], r: [Math.PI / 2, 0, 0] }).cyl(.04, .20, .34, 6, brass, { p: [0, 0, .86], r: [Math.PI / 2, 0, 0] }); return e.geometry(); }, eg = ek(), glow = new T.Mesh(new T.CylinderGeometry(.475, .475, .62, 6), new T.MeshBasicMaterial({ color: '#69f5e6' }));
  const pk = new Kit(9, .01); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; pk.box(.24, 1.15, .06, i % 2 ? cream : coral, { p: [Math.cos(a) * .68, Math.sin(a) * .68, 0], r: [0, .35, a - Math.PI / 2] }); } const pg = pk.geometry(), pm = toon({ vertexColors: true, side: T.DoubleSide });
  for (const s of [-1, 1]) { const e = new T.Group(); e.position.set(s * 3.5, 2.55, .75); const b = new T.Mesh(eg, pm), l = glow.clone(); l.rotation.x = Math.PI / 2; b.castShadow = true; const p = new T.Mesh(pg, pm); p.position.z = .82; p.castShadow = true; e.add(b, l, p); g.add(e); screws.push(p); }
  g.visible = false; scene.add(g);
  return { group: g, body, place(p, t) { g.visible = !p.gone; g.position.set(p.x, p.y, p.z); g.rotation.set(Math.sin(t * .8) * .015, p.yaw, Math.sin(t * .6) * .03, 'YXZ'); screws.forEach((s, i) => s.rotation.z = t * (i ? -17 : 17)); }, seat(i, v) { const s = SEATS[i % 20]; return v.set(s[0], s[1], s[2]).applyMatrix4(g.matrixWorld); } };
}

// the closing storm: a curtain of flat-toned cloud round the safe circle
export function makeCurtain(scene) {
  const g = new T.CylinderGeometry(1, 1, 1, 96, 1, true); g.translate(0, .5, 0); const u = { uTime: time, R: { value: 100 }, near: { value: 0 } };
  const m = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, fog: false, uniforms: u, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
    vertexShader: 'varying vec3 w; varying float h; void main(){ vec4 p = modelMatrix*vec4(position,1.); w = p.xyz; h = position.y; gl_Position = projectionMatrix*viewMatrix*p; }',
    fragmentShader: `varying vec3 w; varying float h; uniform float uTime, R; ${NOISE}
      // the pattern hangs in the world and the wall moves through it; two sides are blended, so there is no seam anywhere
      float side(float u){ vec2 q = vec2(u*.09 + uTime*.10, w.y*.085 - uTime*.16); return n2(q*1.3)*.62 + n2(q*3.1 + 4.)*.38; }
      void main(){ vec2 d2 = abs(normalize(w.xz - modelC)); float f = mix(side(w.z), side(w.x + 40.), smoothstep(.62, .80, d2.y)); float s = step(.50, f) + step(.70, f);
        vec3 c = s < .5 ? vec3(.16,.05,.36) : s < 1.5 ? vec3(.34,.12,.62) : vec3(.47,.22,.78); float al = (.52 + .17*s) * (1. - smoothstep(.55, 1., h + (f - .5)*.35)); float d = distance(cameraPosition, w); al *= smoothstep(.4, 5., d)*.75 + .25; gl_FragColor = vec4(c, al); }`.replace('uniform float uTime', 'uniform vec2 modelC; uniform float uTime') }));
  u.modelC = { value: new T.Vector2() }; m.frustumCulled = false; m.visible = false; m.renderOrder = 5; scene.add(m);
  return { mesh: m, set(z) { m.visible = !!z && z.r > .3; if (!m.visible) return; m.position.set(z.x, -4, z.z); m.scale.set(z.r, 62, z.r); u.R.value = Math.max(8, z.r); u.modelC.value.set(z.x, z.z); } };
}
