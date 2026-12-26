// The Stormfort carbine: timber furniture, brass bands, hexagonal barrel. Grip at the origin, points +Z.
import * as T from 'three';
import { Kit } from './kit.js';
import { toon } from './toon.js';
// `stock` shortens everything behind the grip, to suit the arms holding it
const made = new Map();
export function makeRifle(stock = .60) {                    // shaped once, then shared by everyone
  if (!made.has(stock)) made.set(stock, shapeRifle(stock)); const o = made.get(stock), g = o.clone(); const kids = o.children.map((c, i) => [c, g.children[i]]), find = x => kids.find(k => k[0] === x)[1]; g.userData = { ...o.userData, tip: find(o.userData.tip), eject: find(o.userData.eject) }; return g;
}
function shapeRifle(stock = .60) {
  const k = new Kit(7, .004), wood = '#a4502b', woodL = '#c26a35', steel = '#4a4766', steelD = '#2e2a48', brass = '#f2b13c', teal = '#28a99b';
  const slab = (pts, w, color, x = 0) => { const s = new T.Shape(pts.map(([z, y]) => new T.Vector2(z < -.09 ? -.09 + (z + .09) * (stock * .425 - .09 + .0) / .335 * 1.05 : z, y))), g = new T.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelSize: .007, bevelThickness: .007, bevelSegments: 1 }); g.translate(0, 0, -w / 2); g.rotateY(-Math.PI / 2); k.add(g, color, { p: [x, 0, 0], vary: .02 }); };   // profile drawn as (z, y)
  const hex = (r, l, z, color, y = .085, n = 6) => k.cyl(r, r, l, n, color, { p: [0, y, z], r: [Math.PI / 2, 0, 0], vary: .02 });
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
  const m = new T.Mesh(k.geometry(), toon({ vertexColors: true, rim: .25, fill: .12, side: T.DoubleSide })); m.castShadow = true; const g = new T.Group(); g.add(m);
  const tip = new T.Object3D(); tip.position.set(0, .092, .88); g.add(tip); g.userData.tip = tip; const ej = new T.Object3D(); ej.position.set(-.05, .1, .05); g.add(ej); g.userData.eject = ej; return g;
}
