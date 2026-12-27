// The wild part of the island: river, lake and waterfalls, the mountain they come from, and the forests.
import * as T from 'three';
import { Kit } from './kit.js';
import { toon, time } from './toon.js';
import { NOISE } from './sky.js';
import { batch, M4 } from './batch.js';
import { near } from './rules.js';
import { height, path, steep, inland, noise, rng, clamp, lerp, smooth, water, woods, clearing, riverZ, LEVEL, LAKE, FALLS, WIDE } from './land.js';
const FOG = 'vec3 misty(vec3 c, vec3 w){ return mix(c, vec3(.578,.080,.077), clamp((length(cameraPosition - w) - 70.) / 550., 0., 1.)); }';

// ---- water. Alpha 0 tells the ink pass to draw no lines on it.
function stream(scene) {
  const mat = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uTime: time },
    vertexShader: 'attribute vec4 flow; varying vec4 f; varying vec3 w; void main(){ f = flow; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    // flow: metres along, metres across, how deep, how wild (1 right under a fall)
    fragmentShader: `uniform float uTime; varying vec4 f; varying vec3 w; ${NOISE} ${FOG}
      void main(){
        float speed = mix(1.1, 2.6, f.w); vec2 p = vec2(f.x * .42 - uTime * speed * .42, f.y * 1.5); float bend = n2(w.xz * .5) - .5;
        vec3 c = mix(vec3(.10,.55,.50), vec3(.022,.34,.37), smoothstep(.22,.26, f.z + bend * .2)); c = mix(c, vec3(.012,.20,.25), smoothstep(.72,.76, f.z + bend * .3));
        float s = n2(p + bend) * .65 + n2(p * vec2(2.1, 2.3) + 4.) * .35; c = mix(c, c * 1.55 + vec3(.02,.05,.05), smoothstep(.60,.615, s));
        c = mix(c, vec3(.16,.60,.62), .55 * smoothstep(.70,.715, n2(w.xz * vec2(.35,.5) + vec2(uTime * .10, 3.)) ));              // pieces of evening sky
        float foam = smoothstep(.715 - f.w * .34, .73 - f.w * .34, s); float bank = 1. - smoothstep(.07,.10, f.z + (n2(vec2(f.x * 1.6 - uTime * speed, f.y * 1.5)) - .5) * .14);
        c = mix(c, vec3(.78,.94,.91), max(foam, bank)); gl_FragColor = vec4(misty(c, w), 0.);
      }` });
  const pos = [], flow = [], ix = [], row = (pts) => { const at = pos.length / 3; pts.forEach(([p, f]) => { pos.push(...p); flow.push(...f); }); return at; };
  const cuts = FALLS.slice(0, 3).map(f => f.x).sort((a, b) => a - b), runs = [[LAKE.x + LAKE.r - 2.5, cuts[0]], [cuts[0] + .1, cuts[1]], [cuts[1] + .1, cuts[2]], [cuts[2] + .1, 21.5]], N = 12;
  for (const [a, b] of runs) { const n = Math.ceil((b - a) / .6); let last = -1; for (let i = 0; i <= n; i++) { const x = lerp(a, b, i / n), up = i === n && b < 21 ? LEVEL(b - 1) : a > -70 && i / n * (b - a) < .9 ? LEVEL(a + 1) : LEVEL(x), wild = a > -70 ? Math.exp(-(x - a) / 3.2) : 0, half = WIDE * (1.05 + .5 * (b < 21 ? smooth(0, 1.8, b - x) : 1) + .7 * wild), z = riverZ(x), at = row(Array.from({ length: N + 1 }, (_, k) => { const v = (k / N - .5) * 2 * half; return [[x, up + wild * .04, z + v], [x, v, up - height(x, z + v), wild]]; })); if (last >= 0) for (let k = 0; k < N; k++) ix.push(last + k, last + k + 1, at + k, at + k, last + k + 1, at + k + 1); last = at; } }
  { const R = 9, A = 40; for (let r = 0; r <= R; r++) row(Array.from({ length: A + 1 }, (_, k) => { const a = k / A * 6.2832, d = r / R * (LAKE.r + 2.6), x = LAKE.x + Math.cos(a) * d, z = LAKE.z + Math.sin(a) * d * 1.08, wild = Math.exp(-Math.hypot(x + 100, z - LAKE.z) / 3.2); return [[x, LAKE.y - .01, z], [x * .55 + z * .2, z, LAKE.y - height(x, z), wild]]; })); const o = pos.length / 3 - (R + 1) * (A + 1); for (let r = 0; r < R; r++) for (let k = 0; k < A; k++) { const i = o + r * (A + 1) + k; ix.push(i, i + 1, i + A + 1, i + A + 1, i + 1, i + A + 2); } }
  { const f = FALLS[3]; let last = -1; for (let i = 0; i <= 8; i++) { const x = f.x - 12 + i * 1.5, at = row([-1, -.5, 0, .5, 1].map(k => [[x, f.top, f.z + k * f.w], [x, k * f.w, .5 - Math.abs(k) * .4, .5]])); if (last >= 0) for (let k = 0; k < 4; k++) ix.push(last + k, last + k + 1, at + k, at + k, last + k + 1, at + k + 1); last = at; } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('flow', new T.Float32BufferAttribute(flow, 4)); g.setIndex(ix); const m = new T.Mesh(g, mat); m.renderOrder = 7; scene.add(m);
}
function falls(scene) {
  const mat = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uTime: time },
    vertexShader: 'attribute vec4 fall; varying vec4 f; varying vec3 w; void main(){ f = fall; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    // fall: metres across, metres fallen, 0..1 fallen, -1..1 across
    fragmentShader: `uniform float uTime; varying vec4 f; varying vec3 w; ${NOISE} ${FOG}
      void main(){
        float t = uTime * 1.9, edge = abs(f.w) + (n2(vec2(f.y * .9 - t * 1.6, sign(f.w) * 3.)) - .5) * .30; if (edge > .93) discard;
        float drop = sqrt(f.y + .4) * 2.2, a = n2(vec2(f.x * 2.1, drop - t * 1.5)), b = n2(vec2(f.x * 5.2 + 7., drop * 1.6 - t * 2.6)), s = a * .62 + b * .38;
        if (f.z > .80 && s < (f.z - .80) * 1.5) discard;                                   // the sheet breaks up before it lands
        vec3 c = vec3(.03,.36,.42); c = mix(c, vec3(.13,.60,.60), smoothstep(.38,.395, s)); c = mix(c, vec3(.42,.82,.80), smoothstep(.54,.555, s)); c = mix(c, vec3(.88,.98,.95), smoothstep(.66,.675, s + f.z * .16 + smoothstep(.75,.93,edge) * .25));
        gl_FragColor = vec4(misty(c, w), 0.);
      }` });
  const pos = [], at = [], ix = []; for (const F of FALLS) { const H = F.top - F.foot + .5, reach = .75 + H * .07, A = 10, B = 14, o = pos.length / 3; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const t = j / B, k = i / A * 2 - 1, fallen = H * t * t; pos.push(F.x - .15 + reach * t + (1 - k * k) * .22, F.top + .03 - fallen, F.z + k * F.w * (1 + t * .12)); at.push(k * F.w, fallen, t * t, k); } for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const n = o + j * (A + 1) + i; ix.push(n, n + A + 1, n + 1, n + 1, n + A + 1, n + A + 2); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('fall', new T.Float32BufferAttribute(at, 4)); g.setIndex(ix); const m = new T.Mesh(g, mat); m.renderOrder = 6; scene.add(m);
}
// lumps that swell, drift and shrink again: spray under a waterfall, smoke from a chimney. at = [x, y, z, spread x, spread z, rise, size, how fast]
export function puffs(scene, list, color, each) {
  const n = list.length * each, R = rng(515), g = new T.IcosahedronGeometry(1, 1), m = new T.InstancedMesh(g, new T.ShaderMaterial({ uniforms: { uTime: time, tint: { value: new T.Color(color) } },
    vertexShader: `attribute vec4 puff; uniform float uTime; varying float lit; varying vec3 w; void main(){ float k = fract(uTime * puff.y + puff.x), s = sin(k * 3.1416) * puff.w; vec4 p = instanceMatrix * vec4(0., 0., 0., 1.); vec4 mid = p; mid.y += puff.z * k; mid.x += k * k * puff.z * .35; s *= smoothstep(1.4, 5., distance(cameraPosition, mid.xyz)); p.xyz += position * s * (.7 + .6 * fract(puff.x * 7.3)); p.y += puff.z * k; p.x += k * k * puff.z * .35; w = p.xyz; lit = position.y * .5 + .5; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: `uniform vec3 tint; varying float lit; varying vec3 w; ${FOG} void main(){ gl_FragColor = vec4(misty(tint * (lit > .55 ? 1. : lit > .25 ? .86 : .72), w), 0.); }` }), n), a = new Float32Array(n * 4);
  list.forEach(([x, y, z, sx, sz, rise, size, fast], i) => { for (let k = 0; k < each; k++) { const j = i * each + k; m.setMatrixAt(j, M4(x + (R() - .5) * 2 * sx, y, z + (R() - .5) * 2 * sz)); a.set([R(), fast * (.7 + R() * .6), rise * (.6 + R() * .8), size * (.6 + R() * .8)], j * 4); } }); g.setAttribute('puff', new T.InstancedBufferAttribute(a, 4)); m.frustumCulled = false; scene.add(m); return m;
}

// ---- the mountain: a wall of giant columns behind the lake, with the highest fall coming out of a notch
export function mountain(put, solids, R) {
  const q = 1.5, dx = q * 1.74, dz = q * 1.5; for (let j = -47; j <= 47; j++) for (let i = 0; i < 7; i++) { const z = j * dz + 1, lead = Math.abs(z - 5) < 8.5 ? 0 : 2 + (noise(z * .07, 2.2) - .5) * 7, x = -103.4 + lead - (i + (j & 1) * .5) * dx, back = height(-114, z), notch = Math.abs(z - 5) < 3.7; if (Math.abs(z) > 106) continue; const base = height(x + 1.4, z), climb = [.34, .52, .70, .84, .94, 1, 1.04][i] + (R() - .5) * .16; let top = lerp(17.5, back + 3, climb * (.78 + .34 * noise(z * .13, 8.8))); if (notch) top = Math.min(38.7, i ? 38.7 : top); else if (Math.abs(z - 5) < 8.5) top = Math.max(top, 40 + R() * 6 - i * .3); else top = Math.max(top, height(x, z) + .3 + R() * 1.6); if (top < base + .4) continue; put(x, z, top, q, top > 24 || R() < .4, base - 2.5); if (x > -108) solids.push({ x, z, r: 1.45, top }); }
}

// ---- trees
function pine(seed, tall, far) {                                // tiers of drooping boughs, cut with a knife
  const k = new Kit(seed, .16), R = k.r, H = tall, tiers = 6, tone = ['#1d4a45', '#235a49', '#2a6b4c', '#37794a', '#4b8a49', '#6b9c48'], sw = y => Math.pow(clamp(y / H), 2) * .16;
  k.cyl(.13, .30, H * .6, 6, '#6b3d33', { p: [0, H * .3 - .2, 0], rough: .05 });
  for (let i = 0; i < tiers; i++) { const t = i / (tiers - 1), y = .55 + H * (.26 + .60 * t), r = lerp(1.95, .62, t) * (.92 + R() * .16), h = H * lerp(.27, .20, t), n = 8, pos = []; for (let s = 0; s < n; s++) { const a = s / n * 6.2832 + i * .6, b = a + 6.2832 / n, m = (a + b) / 2, A = [Math.cos(a) * r * .74, -h * .20, Math.sin(a) * r * .74], B = [Math.cos(b) * r * .74, -h * .20, Math.sin(b) * r * .74], P = [Math.cos(m) * r * 1.12, -h * .42, Math.sin(m) * r * 1.12], O = [0, h * .75, 0], U = [0, 0, 0]; pos.push(...O, ...P, ...A, ...O, ...B, ...P); if (!far) pos.push(...U, ...A, ...P, ...U, ...P, ...B); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); k.add(g, tone[i], { p: [0, y, 0], rough: .10, sway: (a, b, c) => sw(y) + Math.hypot(a, c) * .03 }); }
  return k.geometry();
}
function broad(seed, low, far) {                                // a crooked trunk with flat clouds of leaves
  const k = new Kit(seed, .13), R = k.r, bark = '#7b4a3a', tone = ['#3f7440', '#568a3c', '#6f9c3a', '#8aac3c']; let p = [0, -.2, 0]; const limb = (a, b, w) => k.beam(a, b, w, bark, 6);
  const q = [.25 - R() * .5, 2.1, .25 - R() * .5]; limb(p, q, .24); const tops = Array.from({ length: 4 }, (_, i) => { const a = i * 1.57 + R(), r = 1.0 + R() * .7, t = [q[0] + Math.cos(a) * r, 3.4 + R() * 1.2, q[2] + Math.sin(a) * r]; limb(q, t, .13); return t; }); tops.push([q[0], 5.3 + R() * .5, q[2]]); limb(q, tops[4], .15);
  // every cloud is a dark heart with a coat of broad cut leaves, which lie like roof tiles: lighter the higher they sit
  const A = new T.Vector3(), N = new T.Vector3(), S = new T.Vector3(), D = new T.Vector3(); tops.forEach(([x, y, z], i) => {
    const s = 1.22 + R() * .42, rx = s * 1.12, ry = s * .76, base = (i + seed) % 3; k.add(new T.IcosahedronGeometry(1, 1), tone[Math.max(0, base - 1)], { p: [x, y + .3, z], r: [0, R() * 6, 0], s: [rx * .90, ry * .88, rx * .90], rough: .16, sway: () => .05 + y * .012 });
    const n = far ? 18 : low ? 34 : 58, big = far ? 1.75 : low ? 1.3 : 1, lay = [[], [], []]; for (let q = 0; q < n; q++) { const u = 1 - 1.78 * (q + .5) / n, c = Math.sqrt(1 - u * u), a = q * 2.39996 + R() * .5; N.set(Math.cos(a) * c / rx, u / ry, Math.sin(a) * c / rx).normalize(); A.set(Math.cos(a) * c * rx, u * ry, Math.sin(a) * c * rx).multiplyScalar(.93); D.set(N.x * .55, -.9, N.z * .55).addScaledVector(N, .42); D.addScaledVector(N, -D.dot(N) * .72).normalize(); S.crossVectors(N, D).normalize(); const L = .62 * s * big * (.8 + R() * .5), w = L * .40, P = (l, side, up) => [A.x + D.x * l + S.x * side + N.x * up, A.y + D.y * l + S.y * side + N.y * up, A.z + D.z * l + S.z * side + N.z * up], a0 = P(-L * .38, 0, .02), b = P(L * .12, -w, .03), e = P(L * .70, 0, .15), d = P(L * .12, w, .03), m = P(L * .10, 0, .12); lay[u > .45 ? 2 : u > -.25 ? 1 : 0].push(...a0, ...b, ...m, ...b, ...e, ...m, ...e, ...d, ...m, ...d, ...a0, ...m); }
    lay.forEach((l, q) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(l, 3)); k.add(g, tone[clamp(base + q - 1, 0, 3)], { p: [x, y + .3, z], rough: .03, sway: (a, b, c) => .05 + y * .012 + Math.hypot(a, b, c) * .012 }); }); });
  return k.geometry();
}
function forest(scene, solids, low) {
  const R = rng(6060), kinds = [pine(301, 9.5), pine(302, 11.5), pine(303, 7.6), broad(311, low), broad(312, low)], plain = [pine(301, 9.5, true), pine(302, 11.5, true), pine(303, 7.6, true), broad(311, low, true), broad(312, low, true)], lists = kinds.map(() => []), tints = kinds.map(() => []), hits = [], step = 4.1, w = new T.Color('#ffffff'), warm = [new T.Color('#ffd9a8'), new T.Color('#ffc27a'), new T.Color('#e9ffe0')];
  const clear = (x, z, m) => path(x, z) < .05 && steep(x, z) < .8 && water(x, z) < -9 && Math.abs(z - riverZ(clamp(x, -90, 26))) > 5.2 && !clearing(x, z, 1.6) && !near(solids, x, z).some(s => Math.hypot(s.x - x, s.z - z) < s.r + m);
  for (let z = -103; z < 104; z += step) for (let x = -99; x < 6; x += step) { const X = x + (R() - .5) * 3.2, Z = z + (R() - .5) * 3.2, v = woods(X, Z); if (R() > v * .92 || !clear(X, Z, 1.1)) continue; const high = inland(X, Z) > 60 || noise(X * .03, Z * .03 + 20) > .56, k = high ? Math.floor(R() * 2.8) : R() < .3 ? 2 : 3 + Math.floor(R() * 2), s = .82 + R() * .42; lists[k].push(M4(X, height(X, Z) - .12, Z, R() * 6.28, [s, s * (.92 + R() * .2), s])); tints[k].push(R() < (high ? .06 : .22) ? warm[Math.floor(R() * 3)] : w); solids.push({ x: X, z: Z, r: (k < 3 ? .26 : .27) * s, top: 99 }); }
  const mat = toon({ vertexColors: true, side: T.DoubleSide, sway: 1, ink: 1 }); kinds.forEach((g, k) => hits.push(...batch(scene, g, mat, lists[k], { colors: tints[k], plain: plain[k], tile: 32 })));
  // on the floor of the forest: fallen trunks and mossy boulders to hide behind, stumps, ferns and mushrooms
  const log = new Kit(321, .05), moss = '#7f9b30'; log.cyl(.36, .42, 3.6, 7, '#7b4a3a', { r: [0, 0, Math.PI / 2], p: [0, .34, 0] }).cyl(.30, .30, .04, 7, '#d79a5e', { r: [0, 0, Math.PI / 2], p: [1.81, .34, 0], rough: .01 }).cyl(.33, .33, .04, 7, '#c98349', { r: [0, 0, Math.PI / 2], p: [-1.81, .34, 0], rough: .01 }).box(1.7, .12, .5, moss, { p: [-.4, .70, 0], rough: .1 }).beam([.5, .5, .1], [.9, 1.15, .5], .08, '#6b3d33', 5);
  const stump = new Kit(322, .04); stump.cyl(.34, .46, .5, 8, '#7b4a3a', { p: [0, .2, 0] }).cyl(.31, .31, .05, 8, '#d79a5e', { p: [0, .46, 0], rough: .01 }).cyl(.17, .17, .05, 8, '#b9713f', { p: [0, .475, 0], rough: .01 }); for (let i = 0; i < 4; i++) stump.beam([Math.cos(i * 1.6) * .3, .16, Math.sin(i * 1.6) * .3], [Math.cos(i * 1.6) * .8, -.06, Math.sin(i * 1.6) * .8], .09, '#6b3d33', 5);
  const rock = new Kit(323, .22); rock.add(new T.IcosahedronGeometry(1, 1), '#7b5364', { p: [0, .55, 0], s: [1.25, .95, 1.05] }).add(new T.IcosahedronGeometry(1, 0), '#8c5f6a', { p: [1.05, .28, .5], s: [.6, .5, .6] }).add(new T.IcosahedronGeometry(1, 1), '#93a62d', { p: [0, .98, 0], s: [1.0, .55, .85], rough: .16 });
  const fern = new Kit(324, 0); for (let i = 0; i < 8; i++) { const L = .75 + fern.r() * .35, g = new T.BufferGeometry(), P = []; for (let s = 0; s < 4; s++) { const c = t => [L * t, .62 * Math.sin(t * 2.4) * L, 0], wd = t => .17 * Math.sin(Math.PI * Math.min(1, t + .12)), a = c(s / 4), b = c((s + 1) / 4); for (const q of [-1, 1]) { const e = [b[0] * .97, b[1] - .05, q * wd((s + .8) / 4)], f = [a[0] + .03, a[1] - .05, q * wd((s + .1) / 4)]; P.push(...a, ...f, ...e, ...a, ...e, ...b); } } g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); fern.add(g, ['#3f7d4a', '#5a9440', '#2f6b4f'][i % 3], { r: [0, i / 8 * 6.28 + fern.r() * .4, 0], rough: 0, sway: x => x * .16 }); }
  const cap = new Kit(325, .015); for (const [x, z, s, c] of [[0, 0, 1, '#e2553a'], [.22, .12, .65, '#f0793f'], [-.12, .2, .5, '#e2553a']]) cap.cyl(.035 * s, .05 * s, .24 * s, 5, '#f6e3c8', { p: [x, .12 * s, z] }).cyl(.02, .15 * s, .10 * s, 7, c, { p: [x, .27 * s, z] });
  const L = { log: [], stump: [], rock: [], fern: [], cap: [] }, put = (l, n, test, make) => { for (let i = 0; i < n * 14 && l.length < n; i++) { const x = -99 + R() * 104, z = -101 + R() * 202; if (woods(x, z) > test && clear(x, z, 1)) make(x, z); } };
  put(L.log, 34, .25, (x, z) => { const a = R() * 6.28, c = Math.cos(a), s = -Math.sin(a); if (Math.abs(height(x + c * 1.6, z + s * 1.6) - height(x - c * 1.6, z - s * 1.6)) > .7 || !clear(x + c * 1.6, z + s * 1.6, .8) || !clear(x - c * 1.6, z - s * 1.6, .8)) return; const y = height(x, z); L.log.push(M4(x, y - .03, z, a, 1, 0, Math.atan2(height(x + c * 1.6, z + s * 1.6) - height(x - c * 1.6, z - s * 1.6), 3.2))); for (const k of [-1.4, -.7, 0, .7, 1.4]) solids.push({ x: x + c * k, z: z + s * k, r: .40, top: height(x + c * k, z + s * k) + .72 }); });
  put(L.stump, 40, .12, (x, z) => { const y = height(x, z); L.stump.push(M4(x, y, z, R() * 6, .8 + R() * .5)); solids.push({ x, z, r: .4, top: y + .45 }); });
  put(L.rock, 46, .08, (x, z) => { const y = height(x, z), s = .7 + R() * .75; L.rock.push(M4(x, y - .12, z, R() * 6, s)); solids.push({ x, z, r: 1.12 * s, top: y + 1.4 * s }); });
  put(L.fern, low ? 260 : 900, .10, (x, z) => L.fern.push(M4(x, height(x, z) - .02, z, R() * 6, .7 + R() * .8))); put(L.cap, 90, .2, (x, z) => L.cap.push(M4(x, height(x, z) - .02, z, R() * 6, .8 + R() * .9)));
  hits.push(...batch(scene, log.geometry(), mat, L.log), ...batch(scene, stump.geometry(), mat, L.stump, { far: 90 }), ...batch(scene, rock.geometry(), mat, L.rock, { kind: 'rock' })); batch(scene, fern.geometry(), toon({ vertexColors: true, side: T.DoubleSide, sway: 1, ink: 1, fade: 60 }), L.fern, { cast: false, far: 60, tile: 24 }); batch(scene, cap.geometry(), mat, L.cap, { cast: false, far: 36, tile: 40 }); return hits;
}
// leaves that sail down between the trees, only near the eye and only in the woods
function leaves(scene) {
  const n = 150, R = rng(99), g = new T.InstancedBufferGeometry(), a = new Float32Array(n * 4); g.setAttribute('position', new T.Float32BufferAttribute([-.09, 0, 0, 0, .012, .045, .09, 0, 0, -.09, 0, 0, .09, 0, 0, 0, .012, -.045], 3)); for (let i = 0; i < n * 4; i++) a[i] = R(); g.setAttribute('leaf', new T.InstancedBufferAttribute(a, 4)); g.instanceCount = n; const amount = { value: 0 };
  const m = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uTime: time, amount }, vertexShader: `attribute vec4 leaf; uniform float uTime, amount; varying float k; void main(){ k = leaf.w; vec3 b = vec3(26., 11., 26.), o = leaf.xyz * b + vec3(-uTime * .7, -uTime * (.55 + leaf.w * .4), uTime * .2); o.x += sin(uTime * 1.3 + leaf.w * 40.) * .5; vec3 c = mod(o - cameraPosition + b * .5, b) - b * .5 + cameraPosition; float t = uTime * (1.5 + leaf.w * 2.) + leaf.x * 20., s = sin(t), q = cos(t); vec3 p = position * step(leaf.w, amount); p = vec3(p.x * q - p.z * s, p.y + p.x * s * .8, p.x * s + p.z * q); gl_Position = projectionMatrix * viewMatrix * vec4(c + p, 1.); }`, fragmentShader: 'varying float k; void main(){ gl_FragColor = vec4(k < .3 ? vec3(.80,.26,.06) : k < .65 ? vec3(.83,.48,.08) : vec3(.38,.50,.08), 0.); }' })); m.frustumCulled = false; scene.add(m);
  return p => { const v = clamp(woods(p.x, p.z) * 1.6); amount.value += (v - amount.value) * .03; m.visible = amount.value > .02; };
}
export function makeWild(scene, solids, low) {
  stream(scene); falls(scene); puffs(scene, FALLS.map(f => [f.x + .9 + (f.top - f.foot) * .07, f.foot + .02, f.z, .7, f.w * .9, .9 + (f.top - f.foot) * .06, .34 + (f.top - f.foot) * .012, .9]), '#d9f4ee', low ? 14 : 26); const hits = forest(scene, solids, low), drift = leaves(scene);
  return { hits, update(p) { drift(p); }, roar(p) { let v = 0; for (const f of FALLS) { const H = f.top - f.foot, d = Math.hypot(p.x - f.x, p.z - f.z, p.y - f.foot); v = Math.max(v, clamp(1 - d / (16 + H * 1.6)) ** 1.7 * clamp(.45 + H * .06)); } return v; } };
}
