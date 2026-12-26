// The ranger, drawn like the island: a chunky cartoon hero in a few big clean shapes.
// Every part is one solid described by a formula. Built once, joined into two skinned meshes on a small set of bones.
import * as T from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit } from './kit.js';
import { ell, blk, cap, mix, cut, both, sym, off, bump, at, bell, mesh, strap, decal, ring, settle, clump } from './sculpt.js';
export const THIGH = .395, SHIN = .365, ANKLE = .095, UP = .305, LOW = .275, EYE = .158;
export const LOOK = { coat: '#1fa3a6', trim: '#ffe9c4', scarf: '#ff5a3c', trousers: '#4a3b6e', leather: '#9a5732', dark: '#33254d', brass: '#ffbe3d', skin: '#f0a878', hair: '#9c3a2a', streak: '#fff3dc', eye: '#19a9ad', glow: '#6fe3d3', canvas: '#d6a761' };
const { sin, cos, abs, max, min, PI, atan2, hypot } = Math, ease = (a, b, v) => { const t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const slab = (pts, d, b = .003) => { const g = new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(...p))), { depth: d, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 1 }); g.translate(0, 0, -d / 2); return g; };
const BOLT = [[.012, .046], [-.030, -.006], [-.006, -.006], [-.014, -.048], [.030, .008], [.006, .008]], HEX = r => ring(r, r, 6), tri = v => abs(((v / PI / 2) % 1 + 1) % 1 * 2 - 1) * 2 - 1;
// Head proportions: the finished head is reshaped as one piece (skin, hair, ears and features together), never resculpted.
// wide = width, jaw = narrowing towards the chin (below 0 keeps it square), rise = longer lower face, hair = how far the sides of the hair stick out, size = whole head
const F = { wide: .90, jaw: -.07, rise: .018, hair: .60, size: .965 };
// The body is sculpted once per level of detail in the base colours. Every corner remembers which colour of the
// outfit it was painted with, so another outfit is a quick repaint, and all rangers in the same one share it.
const forms = new Map(), painted = new Map();
export function form(fine) { if (!forms.has(fine)) forms.set(fine, sculptBody(fine)); return forms.get(fine); }
export function paint(look, fine) {
  const C = { ...LOOK, ...look }, key = fine + '|' + Object.values(C).join(); if (painted.has(key)) return painted.get(key);
  const f = form(fine), a = new T.Color(), b = new T.Color(), ratio = f.tags.map(({ key, from }) => { if (!key) return null; a.set(LOOK[key]); b.set(C[key]); return [b.r / Math.max(a.r, 1e-4), b.g / Math.max(a.g, 1e-4), b.b / Math.max(a.b, 1e-4)]; });
  const out = f.geometries.map(g => { const n = new T.BufferGeometry(); for (const k in g.attributes) if (k !== 'color' && k !== 'tag') n.setAttribute(k, g.attributes[k]); n.setIndex(g.index); const src = g.attributes.color.array, tag = g.attributes.tag.array, col = new Float32Array(src.length); for (let i = 0; i < tag.length; i++) { const q = ratio[tag[i]]; for (let j = 0; j < 3; j++) col[i * 3 + j] = src[i * 3 + j] * (q ? q[j] : 1); } n.setAttribute('color', new T.BufferAttribute(col, 3)); return n; });
  painted.set(key, out); return out;
}
// one ranger's own bones and meshes on the shared body. detail(i) swaps the level: 0 is the finest
export function makeBody(root, look, mat, soft, levels = [1]) {
  const f = form(levels[0]), bones = f.inv.map(() => { const b = new T.Bone(); root.add(b); return b; }), pick = o => typeof o === 'number' ? bones[o] : Object.fromEntries(Object.entries(o).map(([k, v]) => [k, pick(v)])), skel = new T.Skeleton(bones, f.inv);
  const meshes = paint(look, levels[0]).map((g, i) => { const m = new T.SkinnedMesh(g, i ? soft : mat); m.bind(skel, new T.Matrix4()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; root.add(m); return m; }); let now = 0;
  return { ...pick(f.rig), meshes, face: f.face, detail(i) { i = Math.min(i, levels.length - 1); if (i === now) return; now = i; paint(look, levels[i]).forEach((g, k) => meshes[k].geometry = g); }, get level() { return now; } };
}
function sculptBody(fine) {
  const root = new T.Group(), C = LOOK, tags = [{ key: null }], known = new Map(Object.entries(LOOK).map(([k, v]) => { tags.push({ key: k }); return [v, tags.length - 1]; })), tagOf = c => known.get(c) ?? 0, shade = (c, k) => { const h = '#' + new T.Color(c).multiplyScalar(k).getHexString(); if (known.has(c) && !known.has(h)) known.set(h, known.get(c)); return h; };
  const up = y => y + F.rise * ease(.03, .145, y);
  const headWarp = (x, y, z) => { const a = abs(x), k = max(ease(.185, .235, y), ease(.045, .080, -z)), over = max(0, a - .100); return [Math.sign(x) * (a - over * k * (1 - F.hair)) * F.wide * (1 - F.jaw * (1 - ease(.045, .150, y))), up(y)]; };
  const eyeWarp = (x, y) => { const c = Math.sign(x) * .0465, k = (1 + F.wide) / 2; return [c * F.wide + (x - c) * k, y]; };
  const warp = (g, w) => { const P = g.attributes.position, N = g.attributes.normal, e = .0005; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), [X, Y] = w(x, y, z), s = x < 0 ? -1 : 1, sx = abs(w(x + s * e, y, z)[0] - X) / e || 1, sy = (w(x, y + e, z)[1] - Y) / e || 1; let a = N.getX(i) / sx, b = N.getY(i) / sy, c = N.getZ(i); const l = hypot(a, b, c) || 1; P.setXY(i, X, Y); N.setXYZ(i, a / l, b / l, c / l); } };
  const bones = [], inv = [], bone = (y = 0, z = 0) => { const b = new T.Bone(); bones.push(b); inv.push(new T.Matrix4().makeTranslation(0, y, z)); root.add(b); b.userData.i = bones.length - 1; return b; }, lists = [[], []];
  const put = (g, b0, m = 1, b1 = b0, w = () => 0) => { if (b0 === head) warp(g, headWarp); if (b0 === eyes || b0 === lids) warp(g, eyeWarp); for (const n of ['sway', 'uv']) g.deleteAttribute(n); const c = g.attributes.position.count, si = new Uint16Array(c * 4), sw = new Float32Array(c * 4); for (let i = 0; i < c; i++) { const t = w(g.attributes.position.getY(i)); si[i * 4] = b0.userData.i; si[i * 4 + 1] = b1.userData.i; sw[i * 4] = 1 - t; sw[i * 4 + 1] = t; } g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4)); lists[m].push(g.index ? g : mergeVertices(g, 1e-6)); };
  // a solid, meshed; hollows are painted a little deeper. `tint` repaints by place, `norm` lets a face be lit like a smooth egg
  const DEEP = new T.Color('#6a2c4a'), clay = (f, lo, hi, color, c = .012, { near, tint, norm, deep = .55 } = {}) => { const g = mesh(f, lo, hi, c / fine), P = g.attributes.position, N = g.attributes.normal, n = P.count, base = new T.Color(color), k = new T.Color(), d = new T.Color(), col = new Float32Array(n * 3), all = near ? (x, y, z) => min(f(x, y, z), near(x, y, z)) : f;
    for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = N.getX(i), b = N.getY(i), e = N.getZ(i); let ao = 0; for (const r of [.012, .030]) ao += .5 * max(0, min(1, all(x + a * r, y + b * r, z + e * r) / r)); k.copy(base); if (tint) tint(k, x, y, z); d.copy(k).multiply(DEEP); k.lerp(d, min(1, max(0, .86 - ao) * 1.4) * deep); k.toArray(col, i * 3); if (norm) N.setXYZ(i, ...norm(x, y, z, a, b, e)); }
    g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('tag', new T.BufferAttribute(new Uint8Array(n).fill(tagOf(color)), 1)); return g; };
  const kit = (b, f, m = 0, b1, w) => { const k = new Kit(17, .0006, tagOf); f(k); put(k.geometry(), b, m, b1, w); }, lay = { rough: 0, vary: 0, smooth: .9 }, flat = { rough: 0, vary: 0 }, leather2 = shade(C.leather, .58), coat2 = shade(C.coat, .55);
  const hips = bone(), chest = bone(), head = bone(), eyes = bone(), lids = bone(), guard = bone();

  // ---- head: one rounded block, wide at the brow, a firm soft-cornered jaw. The features are drawn on it.
  const slim = f => (x, y, z) => f(x / (1 - .15 * ease(.125, .025, y)), y, z);
  const block = slim(mix(.050, blk(0, .205, -.010, .1130, .124, .120, 2.45), blk(0, .112, .010, .0985, .092, .0925, 2.75))), noseF = mix(.010, cap([0, .152, .098], [0, .1275, .1170], .0060, .0125)), skull = mix(.014, block, noseF);
  const ear = sym(cut(.007, at(ell(0, 0, 0, .013, .034, .024), [.1130, .148, -.012], [.10, -.45, -.10]), at(ell(0, 0, 0, .0065, .0215, .0135), [.1235, .151, -.003], [.10, -.45, -.10]))), neck = cap([0, -.12, -.020], [0, .08, -.012], .060, .056), bare = mix(.012, skull, ear, neck);
  const egg = (x, y, z, a, b, c) => { const t = ease(.02, .06, z) * ease(.02, .055, y) * (1 - ease(.012, .001, noseF(x, y, z))) , u = x / .0145, v = (y - .165) / .040, w = (z + .03) / .0190, l = hypot(u, v, w) || 1, X = a + (u / l - a) * t, Y = b + (v / l - b) * t, Z = c + (w / l - c) * t, L = hypot(X, Y, Z) || 1; return [X / L, Y / L, Z / L]; };
  // ---- hair: a close cap with a zigzag hem, and one big wave on top blown over to the left. Cut lines follow the wave.
  const edge = (x, y, z) => { const a = abs(x), back = z - .022 - (y - .15) * .25, hem = .100 + .013 * tri(atan2(x, -z) * 8.5); return min(.258 + a * .10 - y, max(back, hem - y), max(z - .056 + max(0, .185 - y) * .55, .118 - y, -z)); };
  const lines = (v, at_, w) => { let s = 0; for (const p of at_) s += bell((v - p) / w); return s; };
  const capF = cut(.004, both(.004, off(block, .0100), edge), sym(ell(.126, .148, -.010, .040, .041, .029))), crown = mix(.045, ell(.000, .306, .046, .0980, .056, .074), ell(.016, .322, -.016, .0960, .048, .086)), hair = mix(.012, capF, crown), over = mix(.050, off(block, .006), crown);
  put(clay(bare, [-.15, -.12, -.15], [.15, .335, .145], C.skin, .0074, { near: hair, norm: egg, deep: .40 }), head);
  put(clay(hair, [-.15, .07, -.18], [.15, .39, .14], shade(C.hair, .78), .0080, { deep: .5 }), head);
  // leaves: broad pointed locks laid on the head like roof tiles, lowest first
  kit(head, k => { const leaf = (p, w, th = .017, c = C.hair, lift = 0) => k.add(strap(over, p, t => w * Math.pow(sin(PI * min(1, .05 + t * .95)), .70) * (t > .97 ? .35 : 1), t => th * (.45 + .55 * min(1, t * 5)) * (1 - .72 * t * t), 16, lift), c, { rough: 0, vary: 0, smooth: .75 }), rad = PI / 180;
    [[-66, .118, .070], [66, .112, .070], [-34, .094, .078], [36, .098, .076], [2, .080, .082]].forEach(([d, y, w]) => { const X = sin(d * rad), Z = -cos(d * rad); leaf([[.01 + X * .07, .300, -.04 + Z * .07], [X * .13, .245, Z * .13], [X * .128 + .004, .180, Z * .128], [X * .108 + .010, y, Z * .112]], w); });
    [[-54, .196, .070], [56, .190, .070], [-16, .170, .078], [22, .164, .076]].forEach(([d, y, w]) => { const X = sin(d * rad), Z = -cos(d * rad); leaf([[.012 + X * .03, .350, -.04 + Z * .03], [X * .10, .315, Z * .10], [X * .13 + .004, .260, Z * .13], [X * .128 + .012, y, Z * .128]], w, .018, C.hair, .010); });
    for (const s of [-1, 1]) { leaf([[s * .094, .226, .062], [s * .118, .218, .010], [s * .120, .205, -.040], [s * .108, .178, -.085]], .050, .015); leaf([[s * .088, .266, .074], [s * .114, .268, .015], [s * .122, .248, -.045], [s * .104, .222, -.095]], .056, .017, C.hair, .004); }
    [[-.084, .056, 0], [.088, .054, 0], [-.050, .070, .004], [.058, .058, .003], [.004, .076, .007]].forEach(([x, w, l], i) => leaf([[x * .90, .262, .104], [x + .004, .318, .124], [x * .96 + .028, .372, .056], [x * .90 + .052, .374, -.030], [x * .8 + .070, .330, -.100]], w, .019, i === 3 ? C.streak : C.hair, i === 3 ? .009 : l));
    // two loose ends that break the outline
    k.add(clump([[.050, .345, .010], [.108, .366, -.030], [.148, .350, -.072], [.166, .306, -.104]], .036, .020, [.4, 1, 0]), C.hair, { ...lay, smooth: .75 }).add(clump([[.000, .345, -.040], [.034, .364, -.104], [.056, .342, -.156], [.060, .290, -.184]], .038, .020, [.1, 1, -.4]), C.hair, { ...lay, smooth: .75 }); }, 0);
  kit(head, k => { const F = skull, ink = '#4a2030', S = (p, w, th, c, n, sm = .9) => k.add(strap(F, p, w, th, n), c, { ...lay, smooth: sm });
    S([[-.030, .0790, .10], [-.012, .0755, .105], [.012, .0775, .105], [.034, .0890, .098]], t => .0022 + .0040 * sin(PI * min(1, .15 + t * .75)), .0010, ink, 14); S([[.031, .0865, .10], [.036, .0905, .098], [.0385, .0960, .096]], t => .0052 * (1 - t * .7), .0011, ink, 5);
    S([[-.010, .0610, .10], [.012, .0615, .10]], t => .0042 * sin(PI * min(1, .1 + t * .8)), .0006, shade(C.skin, .72), 6);
    for (const [s, up] of [[-1, 0], [1, .0050]]) S([[s * .0190, .2010 + up * .5, .11], [s * .040, .2095 + up, .108], [s * .062, .2090 + up, .10], [s * .0820, .1955 + up, .085]], t => .0165 * (t < .5 ? 1 : 1 - (t - .5) * 1.35), .0060, shade(C.hair, .62), 12, .5);
    for (const s of [-1, 1]) k.add(decal(F, [s * .070, .117], ring(.0145, .0085, 14), .0006), '#f39a70', lay); }, 1);
  kit(eyes, k => { const F = (x, y, z) => block(x, y + EYE, z); for (const s of [-1, 1]) { const m = p => p.map(([x, y]) => [x * s, y]), c = [s * .0465, 0], lid = x => .0205 - x * x * 26 + x * .06, white = [[-.0215, -.004], [-.0205, .006], [-.015, .0145], [-.005, .0195], [.006, .0205], [.016, .0160], [.0225, .0080], [.0235, -.002], [.0205, -.0110], [.012, -.0175], [.000, -.0190], [-.0125, -.0165], [-.0195, -.0110]], under = p => p.map(([x, y]) => [x, min(y, lid(x) - .0005)]);
      k.add(decal(F, c, m(white), .0010), '#fffaf0', lay).add(decal(F, c, m(under(ring(.0138, .0165, 22, ([x, y]) => [x - .0015, y]))), .0018), shade(C.eye, .32), lay).add(decal(F, c, m(under(ring(.0112, .0138, 22, ([x, y]) => [x - .0015, y - .0012]))), .0024), C.eye, lay).add(decal(F, c, m(ring(.0088, .0062, 16, ([x, y]) => [x - .0015, y - .0088])), .0029), C.glow, lay).add(decal(F, c, m(under(ring(.0064, .0086, 16, ([x, y]) => [x - .0015, y + .0005]))), .0034), '#20122f', lay).add(decal(F, [c[0] + .0050, .0070], ring(.0040, .0044, 10), .0040), '#ffffff', lay).add(decal(F, [c[0] - .0065, -.0065], ring(.0019, .0021, 8), .0040), '#ffffff', lay);
      k.add(strap(F, m([[-.0235, .0010], [-.0165, .0150], [-.004, .0218], [.009, .0222], [.0195, .0165], [.0300, .0100]]).map(([x, y]) => [x + c[0], y, .10]), t => .0032 + .0062 * sin(PI * min(1, .06 + t * .74)), .0046, 16), '#2a1433', lay); } }, 1);
  kit(lids, k => { const F = (x, y, z) => block(x, y + EYE, z); for (const s of [-1, 1]) k.add(strap(F, [[.0235, -.003], [.036, -.0095], [.050, -.0105], [.063, -.0070], [.0765, .000]].map(([x, y]) => [s * x, y, .10]), t => .0030 + .0040 * sin(PI * t), .0036, 12), '#2a1433', lay); }, 1);

  // ---- bomber jacket: a soft barrel with one bold stripe right round it
  const trunk = sym(mix(.060, ell(0, .215, 0, .188, .17, .136), ell(0, .030, 0, .150, .15, .120), cap([.05, .325, -.008], [.180, .305, -.004], .070, .070))), LO = [-.29, -.13, -.19], HI = [.29, .44, .20], SY = .165;
  const loop = (y0, R, r, tilt, ph) => (x, y, z) => { const a = atan2(x, z + .006), c = cos(a), Y = y - y0 + tilt * c * .5 + .006 * sin(a * 2 + ph), q = hypot(x, z + .006) - R - .008 * c; return hypot(q, Y * .86) - r + .0060 * bell(sin(a * .5 + ph + atan2(Y, q) * .5) / .16); };
  const scarf = mix(.006, loop(.372, .114, .050, .050, .5), loop(.432, .101, .038, .036, 2.2), ell(.010, .395, -.150, .040, .036, .030)), packF = blk(0, .150, -.222, .148, .170, .092, 3.4);
  put(clay(trunk, LO, HI, C.coat, .0135, { near: (x, y, z) => min(scarf(x, y, z), packF(x, y, z)) }), chest); put(clay(scarf, [-.20, .28, -.20], [.20, .50, .20], C.scarf, .0085, { deep: .8 }), chest);
  put(clay(both(.002, off(trunk, .0045), (x, y) => abs(y - SY) - .026), LO, HI, C.trim, .0066), chest); put(clay(packF, [-.18, -.04, -.34], [.18, .35, -.10], C.canvas, .0150, { near: trunk }), chest); put(clay(both(.005, off(packF, .012), (x, y, z) => .205 - .034 * cos(x * 10) - y + max(0, z + .20) * .4), [-.19, .10, -.35], [.19, .36, -.09], C.leather, .0125), chest);
  kit(chest, k => { const S = off(trunk, .004); k.add(strap(S, [-.10, -.02, .06, .14, .22, .29].map(y => [0, y, .15]), .017, .006), C.dark, lay);
    for (const s of [-1, 1]) k.add(strap(S, [[s * .132, -.02, .09], [s * .130, .10, .12], [s * .124, .22, .13], [s * .118, .325, .08], [s * .114, .378, -.01], [s * .110, .33, -.10], [s * .108, .24, -.14]], .046, .015), C.leather, lay).add(strap(S, [[s * .1305, .075, .13], [s * .1300, .105, .13]], .058, .021, 3), C.brass, lay);
    k.add(slab(HEX(.042), .014), C.brass, { p: [0, .232, -.327], r: [.12, PI, PI / 6], ...flat }).add(slab(BOLT.map(([x, y]) => [x * .62, y * .62]), .010), C.dark, { p: [0, .232, -.338], r: [.12, PI, 0], ...flat }); });

  // ---- hips: the jacket's ribbed hem sits over plain trousers
  put(clay(blk(0, -.010, 0, .150, .100, .112, 2.5), [-.20, -.15, -.16], [.20, .13, .16], C.trousers, .0140), hips); const rib = both(.008, bump(blk(0, .040, 0, .172, .30, .134, 2.25), (x, y, z) => .0022 * sin(atan2(x, z) * 34)), (x, y) => abs(y - .036) - .036); put(clay(rib, [-.21, -.02, -.17], [.21, .10, .17], coat2, .0095), hips);

  // ---- arms: full sleeves, big gauntlets
  const arms = {}, legs = {}, wA = y => ease(UP - .070, UP + .070, -y), wL = y => ease(THIGH - .075, THIGH + .075, -y);
  const sleeve = bump(mix(.05, ell(0, -.020, 0, .082, .090, .086), cap([0, -.06, 0], [0, -.28, 0], .072, .064), cap([0, -.31, 0], [0, -.44, 0], .064, .068)), (x, y, z) => -.0065 * lines(y + .012 * sin(atan2(x, z) * 2), [-.290, -.325, -.405], .009)), gaunt = (x, y, z) => { const v = max(0, min(1, (-.435 - y) / .135)), R = .0760 - .028 * Math.pow(v, .8); return max(hypot(x, z) - R, y + .435, -.595 - y); }, cuff = (x, y, z) => hypot(hypot(x, z) - .0660, y + .437) - .0165;
  const AG = [clay(sleeve, [-.11, -.50, -.12], [.11, .10, .12], C.coat, .0125), clay(both(.002, off(sleeve, .0045), (x, y) => abs(y + .155) - .026), [-.11, -.20, -.12], [.11, -.11, .12], C.trim, .0095), clay(gaunt, [-.10, -.62, -.10], [.10, -.42, .10], C.leather, .0100), clay(cuff, [-.10, -.47, -.10], [.10, -.40, .10], leather2, .0085)];
  const L4 = [.92, 1, .97, .86], fx = i => -.0345 + i * .023, each = (s, f) => { const F = L4.map((_, i) => f(fx(i), L4[s > 0 ? 3 - i : i])); return (x, y, z) => min(F[0](x, y, z), F[1](x, y, z), F[2](x, y, z), F[3](x, y, z)); }, B = [[-.085, -.09, -.17], [.085, .05, .09]];
  for (const [n, s] of [['r', -1], ['l', 1]]) { const up = bone(), fore = bone(UP), hand = bone(), curl = bone(.030, -.054); arms[n] = { up, fore, hand, curl };
    put(AG[0].clone(), up, 1, fore, wA); put(AG[1].clone(), up); put(AG[2].clone(), fore); put(AG[3].clone(), fore);
    const glove = mix(.012, blk(0, -.041, -.022, .048, .024, .049, 3), cap([0, -.036, -.060], [0, -.032, -.110], .036, .040), cap([s * .040, -.040, -.048], [s * .057, -.012, -.018], .019, .017), cap([s * .057, -.012, -.018], [s * .041, .022, .010], .0155, .0135), each(s, (x, l) => cap([x, -.044, .018], [x, -.030, .054 * l], .0140, .0136)));
    put(clay(glove, ...B, C.leather, .0074), hand); put(clay(each(s, (x, l) => mix(.004, cap([x, -.030, .054 * l], [x, .004, .058 * l], .0138, .0130), cap([x, .004, .058 * l], [x, .030, .036 * l], .0126, .0112))), ...B, C.leather, .0070), curl); }
  kit(guard, k => { const g = slab(HEX(.040), .008), b = slab(BOLT.map(([x, y]) => [x * .62, y * .62]), .007); for (const m of [g, b]) m.rotateY(PI / 2); k.add(g, C.dark, { p: [.0850, -.062, .006], r: [0, 0, -.06], ...flat }).add(b, C.brass, { p: [.0912, -.062, .006], r: [0, 0, -.06], ...flat }); });

  // ---- legs: tapered trousers into big boots with a fat rolled cuff
  const pant = bump(mix(.05, ell(0, -.030, 0, .101, .10, .108), cap([0, -.09, 0], [0, -.35, .004], .101, .076), cap([0, -.40, .003], [0, -.54, -.006], .073, .072)), (x, y, z) => -.0070 * lines(y + .014 * sin(atan2(x, z) * 2 + 1), [-.375, -.415], .010)), shaft = (x, y, z) => { const v = max(0, min(1, (y + .76) / .26)); return max((hypot(x / (.066 + .014 * v), (z + .006 * v) / (.070 + .017 * v)) - 1) * .066, y + .500, -.775 - y); }, roll = (x, y, z) => hypot(hypot(x, (z + .006) * .96) - .0735, (y + .512) * .85) - .0240;
  const upper = cut(.006, mix(.040, cap([0, .06, -.004], [0, -.02, -.004], .066, .068), cap([0, -.030, -.040], [0, -.038, .080], .064, .056), blk(0, -.036, .112, .072, .056, .090, 2.4)), (x, y) => y + .058), sole = (x, y, z) => { const h = max(0, min(1, (z + .045) / .180)), d = hypot(x, z + .045 - h * .180) - (.069 + .010 * h); return max(d, abs(y + .072) - .023, z > -.018 && z < .014 ? -.080 - y : -1); };
  const LG = [clay(pant, [-.13, -.64, -.14], [.13, .09, .14], C.trousers, .0135), clay(shaft, [-.11, -.80, -.12], [.11, -.48, .12], C.leather, .0125), clay(roll, [-.12, -.56, -.13], [.12, -.47, .12], C.trim, .0100)], FG = [clay(upper, [-.11, -.10, -.15], [.11, .14, .24], C.leather, .0105), clay(both(.003, off(upper, .006), (x, y, z) => max(.118 - z + abs(x) * .35, -.060 - y)), [-.11, -.10, .05], [.11, .06, .25], leather2, .0095), clay(sole, [-.11, -.115, -.15], [.11, -.03, .25], C.dark, .0095)];
  for (const n of ['r', 'l']) { const thigh = bone(), shin = bone(THIGH), foot = bone(); legs[n] = { thigh, shin, foot }; put(LG[0].clone(), thigh, 1, shin, wL); put(LG[1].clone(), shin); put(LG[2].clone(), shin); for (const g of FG) put(g.clone(), foot); }
  const id = o => o.isBone ? o.userData.i : Object.fromEntries(Object.entries(o).map(([k, v]) => [k, id(v)]));
  return { inv, tags, geometries: lists.map(l => mergeGeometries(l)), rig: id({ hips, chest, head, eyes, lids, guard, arms, legs }), face: { size: F.size, eye: up(EYE), mouth: up(.080) } };
}
