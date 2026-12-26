// Small modelling kit: chunky hand-cut parts, coloured per part, merged into one mesh.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './land.js';
function soften(g, limit) {
  const p = g.attributes.position, n = g.attributes.normal, at = new Map(), out = new Float32Array(p.count * 3), key = i => [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 2e4)).join();
  for (let i = 0; i < p.count; i++) { const k = key(i); at.has(k) ? at.get(k).push(i) : at.set(k, [i]); }
  const a = new T.Vector3(), b = new T.Vector3(), s = new T.Vector3();
  for (const l of at.values()) for (const i of l) { a.fromBufferAttribute(n, i); s.set(0, 0, 0); for (const j of l) { b.fromBufferAttribute(n, j); if (a.dot(b) > limit) s.add(b); } s.normalize().toArray(out, i * 3); }
  n.array.set(out);
}
export class Kit {
  constructor(seed = 1, rough = 0.03, tag = null) { this.tag = tag; this.r = rng(seed); this.rough = rough; this.parts = []; this.base = new T.Matrix4(); }
  at(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) { this.base = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), new T.Vector3(1, 1, 1)); return this; }
  add(geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], rough = this.rough, vary = .07, sway = null, smooth = 0 } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); g.deleteAttribute('uv');
    const a = g.attributes.position, seen = new Map(), R = this.r;
    for (let i = 0; i < a.count; i++) {                    // the same corner always moves the same way: no cracks
      const k = [a.getX(i), a.getY(i), a.getZ(i)].map(v => v.toFixed(3)).join(); let o = seen.get(k);
      if (!o) seen.set(k, o = [(R() - .5) * rough, (R() - .5) * rough, (R() - .5) * rough]);
      a.setXYZ(i, a.getX(i) * s[0] + o[0], a.getY(i) * s[1] + o[1], a.getZ(i) * s[2] + o[2]);
    }
    const sw = new Float32Array(a.count); if (sway) for (let i = 0; i < a.count; i++) sw[i] = sway(a.getX(i), a.getY(i), a.getZ(i));
    g.setAttribute('sway', new T.BufferAttribute(sw, 1));
    g.applyMatrix4(this.base.clone().multiply(new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r, 'YXZ')), new T.Vector3(1, 1, 1))));
    g.computeVertexNormals(); if (smooth) soften(g, Math.cos(smooth));
    const c = new T.Color(color), k = 1 + (R() - .5) * 2 * vary; c.multiplyScalar(k);
    const col = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) c.toArray(col, i * 3);
    g.setAttribute('color', new T.BufferAttribute(col, 3)); if (this.tag) g.setAttribute('tag', new T.BufferAttribute(new Uint8Array(a.count).fill(this.tag(color)), 1)); this.parts.push(g); return this;
  }
  box(w, h, d, color, o) { return this.add(new T.BoxGeometry(w, h, d), color, o); }
  cyl(a, b, h, n, color, o) { return this.add(new T.CylinderGeometry(a, b, h, n), color, o); }
  rope(from, to, sag, color, thick = .035) {
    const A = new T.Vector3(...from), B = new T.Vector3(...to), n = 7; let prev = A;
    for (let i = 1; i <= n; i++) { const t = i / n, q = A.clone().lerp(B, t); q.y -= Math.sin(t * Math.PI) * sag; this.beam(prev, q, thick, color, 5); prev = q; }
    return this;
  }
  beam(a, b, thick, color, n = 4) {
    const A = a.isVector3 ? a : new T.Vector3(...a), B = b.isVector3 ? b : new T.Vector3(...b), d = B.clone().sub(A);
    const e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()), 'YXZ');
    return this.cyl(thick, thick, d.length() + thick * .5, n, color, { p: A.add(B).multiplyScalar(.5).toArray(), r: [e.x, e.y, e.z], rough: thick * .3 });
  }
  geometry() { return mergeGeometries(this.parts); }
}
