// Many copies of one thing, drawn in squares of the map: what is out of view, or too far to notice, costs nothing.
import * as T from 'three';
const Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(), distant = [];
export const M4 = (x, y, z, ry = 0, s = 1, rx = 0, rz = 0) => new T.Matrix4().compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), Array.isArray(s) ? S.set(...s) : S.setScalar(s));
export function batch(scene, geo, mat, list, { cast = true, receive = true, colors, tile = 48, far = 0, kind = 'wood', plain = null, at = 62 } = {}) {
  const squares = new Map(); list.forEach((m, i) => { const k = Math.floor(m.elements[12] / tile) + ',' + Math.floor(m.elements[14] / tile); (squares.get(k) ?? squares.set(k, []).get(k)).push(i); });
  return [...squares.values()].map(l => { const m = new T.InstancedMesh(geo, mat, l.length); l.forEach((i, n) => { m.setMatrixAt(n, list[i]); if (colors) m.setColorAt(n, colors[i]); }); m.castShadow = cast; m.receiveShadow = receive; m.computeBoundingSphere(); m.userData.kind = kind; scene.add(m); const c = m.boundingSphere.center, r = m.boundingSphere.radius; if (far) distant.push({ m, far, c, r });
    // plain: a simpler shape for the same places, drawn instead of the full one where the whole square is far off
    if (plain) { const p = new T.InstancedMesh(plain, mat, l.length); p.instanceMatrix = m.instanceMatrix; p.instanceColor = m.instanceColor; p.castShadow = false; p.receiveShadow = receive; p.boundingSphere = m.boundingSphere; scene.add(p); distant.push({ m, far: at, c, r, p }); } return m; });
}
export const hideFar = (m, far) => { m.geometry.computeBoundingSphere(); m.updateMatrixWorld(); distant.push({ m, far, c: m.geometry.boundingSphere.center.clone().applyMatrix4(m.matrixWorld), r: m.geometry.boundingSphere.radius }); };
// once a frame; a scope brings far things near
export function lookFrom(p, zoom = 1) { for (const o of distant) { o.m.visible = (o.far * zoom + o.r) ** 2 > (o.c.x - p.x) ** 2 + (o.c.z - p.z) ** 2 + (o.c.y - p.y) ** 2; if (o.p) o.p.visible = !o.m.visible; } }
