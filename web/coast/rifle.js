// The Stormfort carbine: timber furniture, brass bands, hexagonal barrel. Grip at the origin, points +Z.
import * as T from 'three';
import { Kit } from './kit.js';
import { toon } from './toon.js';
// Its brothers follow below. `stock` shortens everything behind the grip, to suit the arms holding it.
import { GUNS } from './guns.js';
const made = new Map(), stock = .60, TRIM = ['#f2b13c', '#3fa9f5', '#a65cf0'];   // the fittings show how good a gun is
export function makeGun(k = 1, tier = 0) {                  // each is shaped once, then shared by everyone
  const o = gunShape(k, tier), g = o.clone(), kids = o.children.map((c, i) => [c, g.children[i]]), find = x => kids.find(k => k[0] === x)[1]; g.userData = { ...o.userData, tip: find(o.userData.tip), eject: find(o.userData.eject) }; return g;
}
export function gunShape(k, tier) { const key = k * 3 + tier; if (!made.has(key)) made.set(key, shape(k, TRIM[tier])); return made.get(key); }
export const allGuns = () => GUNS.forEach((_, k) => TRIM.forEach((_, t) => gunShape(k, t)));
const wood = '#a4502b', woodL = '#c26a35', steel = '#4a4766', steelD = '#2e2a48', teal = '#28a99b'; let mat;
function shape(kind, brass) {
  const k = new Kit(7, .004);
  const slab = (pts, w, color, x = 0) => { const s = new T.Shape(pts.map(([z, y]) => new T.Vector2(z < -.09 ? -.09 + (z + .09) * (stock * .425 - .09 + .0) / .335 * 1.05 : z, y))), g = new T.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelSize: .007, bevelThickness: .007, bevelSegments: 1 }); g.translate(0, 0, -w / 2); g.rotateY(-Math.PI / 2); k.add(g, color, { p: [x, 0, 0], vary: .02 }); };   // profile drawn as (z, y)
  const hex = (r, l, z, color, y = .085, n = 6) => k.cyl(r, r, l, n, color, { p: [0, y, z], r: [Math.PI / 2, 0, 0], vary: .02 });
  const [tz, ty, ez, left, push] = [flint, carbine, breaker, hornet, longshot][kind]({ k, slab, hex, brass });
  mat ??= toon({ vertexColors: true, rim: .25, fill: .12, side: T.DoubleSide }); const m = new T.Mesh(k.geometry(), mat); m.castShadow = true; const g = new T.Group(); g.add(m);
  const tip = new T.Object3D(); tip.position.set(0, ty, tz); g.add(tip); const ej = new T.Object3D(); ej.position.set(-.05, .1, ez); g.add(ej); g.userData = { tip, eject: ej, left, push }; return g;   // left: where the other hand holds it. push: how far it is held from the shoulder
}
const grip = ({ slab, brass }) => { slab([[-.035, .02], [.028, .02], [.006, -.115], [-.058, -.115]], .042, wood); slab([[-.063, -.112], [.010, -.112], [.008, -.134], [-.066, -.134]], .048, brass); };
const guard = ({ k, brass }) => k.box(.014, .008, .10, brass, { p: [0, -.038, .075] }).box(.014, .058, .010, brass, { p: [0, -.010, .122] }).box(.012, .04, .012, steelD, { p: [0, -.008, .065], r: [.3, 0, 0] });
const butt = ({ slab }) => { slab([[-.40, -.055], [-.37, .10], [-.16, .105], [-.06, .09], [-.05, .03], [-.17, .0], [-.27, -.055]], .052, wood); slab([[-.425, -.065], [-.395, .108], [-.365, .105], [-.392, -.062]], .056, steelD); };
function carbine({ k, slab, hex, brass }) {
  slab([[-.40, -.055], [-.37, .10], [-.16, .105], [-.06, .09], [-.05, .03], [-.17, .0], [-.27, -.055]], .052, wood); slab([[-.425, -.065], [-.395, .108], [-.365, .105], [-.392, -.062]], .056, steelD);
  slab([[-.30, .015], [-.29, .07], [-.19, .075], [-.19, .045]], .066, woodL);
  slab([[-.075, .022], [-.085, .13], [-.02, .15], [.17, .15], [.225, .125], [.225, .03], [.14, .012]], .066, steel); slab([[-.02, .055], [-.02, .115], [.13, .115], [.15, .055]], .080, steelD);
  slab([[-.035, .02], [.028, .02], [.006, -.115], [-.058, -.115]], .042, wood); slab([[-.063, -.112], [.010, -.112], [.008, -.134], [-.066, -.134]], .048, brass);
  k.box(.014, .008, .10, brass, { p: [0, -.038, .075] }).box(.014, .058, .010, brass, { p: [0, -.010, .122] }).box(.012, .04, .012, steelD, { p: [0, -.008, .065], r: [.3, 0, 0] });
  slab([[.13, .02], [.205, .02], [.235, -.135], [.16, -.148]], .05, steelD); slab([[.157, -.13], [.238, -.118], [.24, -.142], [.158, -.158]], .058, brass); slab([[.158, -.02], [.198, -.02], [.21, -.09], [.17, -.096]], .056, teal);
  slab([[.225, .035], [.225, .125], [.47, .118], [.50, .10], [.50, .06], [.47, .04]], .064, wood); for (const z of [.275, .335, .395]) k.box(.078, .022, .036, steelD, { p: [0, .084, z] });
  for (const z of [.235, .455]) slab([[z - .013, .028], [z - .013, .132], [z + .013, .132], [z + .013, .028]], .078, brass);
  hex(.021, .36, .62, steel, .092); hex(.012, .22, .58, steelD, .055); hex(.032, .03, .70, brass, .092); hex(.036, .10, .80, steelD, .092, 8); hex(.040, .018, .762, brass, .092, 8); hex(.040, .018, .845, brass, .092, 8);
  k.box(.03, .02, .23, steelD, { p: [0, .163, .07] }); hex(.031, .15, .07, steel, .215, 8); hex(.039, .05, .155, steelD, .215, 8); hex(.036, .035, -.005, brass, .215, 8); hex(.030, .006, .183, '#7df0e0', .215, 8); for (const z of [.03, .11]) k.box(.024, .05, .026, brass, { p: [0, .182, z] });
  k.box(.05, .016, .016, brass, { p: [.05, .10, .02] }).add(new T.IcosahedronGeometry(.017, 0), brass, { p: [.08, .10, .02] }).box(.012, .045, .012, steelD, { p: [0, .13, .72] });
  k.rope([.036, -.03, -.20], [.036, .03, .24], .10, '#6d3526', .009);
  return [.88, .092, .05, [0, .066, .285], [0, 0, 0]];
}
// Flint: a stubby hexagonal pistol. Everyone carries one from the ferry.
function flint(o) {
  const { k, slab, hex, brass } = o; grip(o); guard(o); slab([[-.075, .03], [-.085, .105], [-.03, .125], [.17, .125], [.20, .105], [.20, .045], [.14, .02]], .056, steel); slab([[.0, .05], [.0, .10], [.13, .10], [.145, .05]], .068, woodL);
  hex(.026, .13, .235, steelD, .082); hex(.034, .026, .20, brass, .082); hex(.034, .022, .292, brass, .082); k.box(.02, .035, .03, brass, { p: [0, .135, -.065], r: [-.5, 0, 0] }).box(.014, .022, .02, '#7df0e0', { p: [0, .136, .16] }).box(.03, .014, .016, steelD, { p: [0, .132, -.01] });
  return [.31, .082, .04, [.012, -.075, .012], [.075, .02, .26]];
}
// Breaker: a fat pump gun for close by, spare shells on its flank
function breaker(o) {
  const { k, slab, hex, brass } = o; butt(o); grip(o); guard(o); slab([[-.075, .022], [-.085, .13], [-.02, .155], [.16, .155], [.215, .13], [.215, .02], [.14, .008]], .074, steel); slab([[.0, .05], [.0, .10], [.11, .10], [.11, .05]], .086, steelD);
  hex(.036, .54, .47, steelD, .112); hex(.025, .44, .42, steel, .048); hex(.044, .03, .715, brass, .112); hex(.044, .02, .235, brass, .112); hex(.032, .02, .635, brass, .048);
  hex(.050, .17, .40, woodL, .050); for (const z of [.35, .40, .45]) hex(.053, .012, z, steelD, .050); for (let i = 0; i < 4; i++) k.cyl(.013, .013, .055, 6, i % 2 ? '#ff6a45' : teal, { p: [.05, .08, .005 + i * .033] }); k.box(.012, .02, .016, '#7df0e0', { p: [0, .158, .70] });
  return [.75, .112, .06, [0, .010, .385], [0, 0, 0]];
}
// Hornet: small and very fast, with a long curved magazine and striped flanks
function hornet(o) {
  const { k, slab, hex, brass } = o; grip(o); guard(o); slab([[-.40, .055], [-.40, .095], [-.07, .11], [-.07, .075]], .030, steelD); slab([[-.425, -.055], [-.405, .108], [-.375, .106], [-.390, -.052]], .050, brass);
  slab([[-.08, .022], [-.09, .13], [-.03, .15], [.24, .15], [.29, .12], [.29, .03], [.14, .012]], .072, '#e08a2e'); for (const z of [-.02, .05, .12]) slab([[z, .045], [z + .02, .125], [z + .05, .125], [z + .03, .045]], .084, steelD);
  slab([[.15, .02], [.215, .02], [.235, -.10], [.29, -.205], [.23, -.225], [.17, -.115]], .046, steelD); slab([[.232, -.198], [.292, -.18], [.302, -.205], [.236, -.232]], .054, brass);
  hex(.040, .20, .385, steel, .088); for (const z of [.33, .375, .42]) hex(.043, .014, z, brass, .088); hex(.020, .10, .52, steelD, .088); hex(.030, .024, .56, brass, .088); k.box(.016, .05, .02, steelD, { p: [0, .168, .25] }).box(.03, .03, .05, steelD, { p: [0, .165, .0] }).box(.02, .016, .052, '#7df0e0', { p: [0, .176, .0] });
  return [.58, .088, .04, [0, .036, .345], [0, 0, 0]];
}
// Longshot: one slow, heavy bullet and a proper glass on top
function longshot(o) {
  const { k, slab, hex, brass } = o; butt(o); grip(o); guard(o); slab([[-.32, .09], [-.30, .145], [-.15, .145], [-.13, .10]], .044, woodL); slab([[-.075, .022], [-.085, .13], [-.02, .15], [.20, .15], [.26, .125], [.26, .02], [.14, .008]], .066, steel);
  slab([[.13, .015], [.205, .015], [.205, -.055], [.14, -.055]], .05, steelD); slab([[.26, .035], [.26, .118], [.56, .108], [.60, .09], [.58, .04]], .062, wood); for (const z of [.275, .50]) slab([[z - .013, .028], [z - .013, .128], [z + .013, .128], [z + .013, .028]], .076, brass);
  hex(.024, .34, .74, steel, .092); hex(.018, .30, 1.0, steelD, .092); hex(.031, .03, .90, brass, .092); hex(.034, .10, 1.13, steelD, .092, 8); for (const z of [1.095, 1.165]) hex(.039, .016, z, brass, .092, 8);
  hex(.034, .26, .08, steelD, .232, 8); hex(.047, .07, .235, steel, .232, 8); hex(.043, .05, -.055, steel, .232, 8); hex(.050, .014, .262, brass, .232, 8); hex(.040, .006, .273, '#7df0e0', .232, 8); for (const z of [.0, .15]) k.box(.026, .06, .03, brass, { p: [0, .185, z] }); k.cyl(.016, .016, .03, 6, brass, { p: [0, .275, .08] });
  k.box(.06, .016, .016, brass, { p: [.055, .11, -.02] }).add(new T.IcosahedronGeometry(.019, 0), brass, { p: [.09, .105, -.02] }).beam([.03, .03, .56], [.045, .0, .82], .009, steelD).beam([-.03, .03, .56], [-.045, .0, .82], .009, steelD);
  return [1.19, .092, .03, [0, .060, .325], [0, 0, 0]];
}
