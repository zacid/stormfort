// Sculpting by formula: soft shapes are described as distances, blended like clay, then turned into a mesh.
// Straps, seams and face details are laid onto the sculpted surface so they always follow its curve.
import * as T from 'three';
const sq = Math.sqrt, abs = Math.abs, min = Math.min, max = Math.max;
export const ell = (cx, cy, cz, a, b, c) => (x, y, z) => { const X = (x - cx) / a, Y = (y - cy) / b, Z = (z - cz) / c, k = sq(X * X + Y * Y + Z * Z); if (k < 1e-5) return -min(a, b, c); const u = X / a, v = Y / b, w = Z / c; return k * (k - 1) / sq(u * u + v * v + w * w); };
export const cap = (A, B, ra, rb = ra) => { const [ax, ay, az] = A, dx = B[0] - ax, dy = B[1] - ay, dz = B[2] - az, L = dx * dx + dy * dy + dz * dz; return (x, y, z) => { const px = x - ax, py = y - ay, pz = z - az, h = max(0, min(1, (px * dx + py * dy + pz * dz) / L)), X = px - dx * h, Y = py - dy * h, Z = pz - dz * h; return sq(X * X + Y * Y + Z * Z) - ra - (rb - ra) * h; }; };
export const box = (cx, cy, cz, a, b, c, r) => (x, y, z) => { const X = abs(x - cx) - a + r, Y = abs(y - cy) - b + r, Z = abs(z - cz) - c + r, u = max(X, 0), v = max(Y, 0), w = max(Z, 0); return sq(u * u + v * v + w * w) + min(max(X, Y, Z), 0) - r; };
// between a ball and a box: e = 2 is round, larger is squarer
export const blk = (cx, cy, cz, a, b, c, e) => (x, y, z) => (Math.pow(Math.pow(abs(x - cx) / a, e) + Math.pow(abs(y - cy) / b, e) + Math.pow(abs(z - cz) / c, e), 1 / e) - 1) * min(a, b, c);
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
export const mix = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = smin(d, f[i](x, y, z), k); return d; };
export const cut = (k, a, b) => (x, y, z) => -smin(-a(x, y, z), b(x, y, z), k);
export const both = (k, a, b) => (x, y, z) => -smin(-a(x, y, z), -b(x, y, z), k);
export const sym = f => (x, y, z) => f(abs(x), y, z);
export const off = (f, r) => (x, y, z) => f(x, y, z) - r;
export const bump = (f, g) => (x, y, z) => f(x, y, z) - g(x, y, z);
export const at = (f, p, r = [0, 0, 0]) => { const m = new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r, 'YXZ')), new T.Vector3(1, 1, 1)).invert().elements; return (x, y, z) => f(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]); };
export const bell = v => Math.exp(-v * v);
const E = .0012;
export function grad(f, x, y, z, out = [0, 0, 0]) { const a = f(x + E, y, z) - f(x - E, y, z), b = f(x, y + E, z) - f(x, y - E, z), c = f(x, y, z + E) - f(x, y, z - E), l = Math.hypot(a, b, c) || 1; out[0] = a / l; out[1] = b / l; out[2] = c / l; return out; }
// surface nets: one point in every cell the surface passes through, joined to its neighbours
export function mesh(f, lo, hi, cell, quick = false) {
  if (quick && cell > .012) { lo = lo.map(v => v - cell); hi = hi.map(v => v + cell); }                 // coarse cells need room at the rim, or thin parts come out open
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 1), [nx, ny, nz] = n, val = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], idx = [], I = (i, j, k) => i + nx * (j + ny * k), g = [0, 0, 0];
  // look coarsely first: blocks far from the surface only need to know which side they are on
  const B = 4, reach = cell * B * 2.2; for (let k0 = 0; k0 < nz; k0 += B) for (let j0 = 0; j0 < ny; j0 += B) for (let i0 = 0; i0 < nx; i0 += B) {
    const c = quick && cell < .012 ? f(lo[0] + (i0 + 1.5) * cell, lo[1] + (j0 + 1.5) * cell, lo[2] + (k0 + 1.5) * cell) : 0, far = Math.abs(c) > reach;
    for (let k = k0; k < Math.min(nz, k0 + B); k++) for (let j = j0; j < Math.min(ny, j0 + B); j++) for (let i = i0; i < Math.min(nx, i0 + B); i++) val[I(i, j, k)] = far ? c : f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell); }
  const ed = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let c = 0; c < 8; c++) { v[c] = val[I(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; if (v[c] < 0) m |= 1 << c; } if (!m || m === 255) continue;
    let x = 0, y = 0, z = 0, q = 0; for (const [a, b] of ed) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; q++; }
    x = lo[0] + (i + x / q) * cell; y = lo[1] + (j + y / q) * cell; z = lo[2] + (k + z / q) * cell; grad(f, x, y, z, g); id[I(i, j, k)] = pos.length / 3; pos.push(x, y, z); nor.push(...g);
  }
  const quad = (a, b, c, d, s) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; s ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s = val[I(i, j, k)] < 0;
    if (s !== val[I(i + 1, j, k)] < 0) quad(id[I(i, j - 1, k - 1)], id[I(i, j, k - 1)], id[I(i, j, k)], id[I(i, j - 1, k)], s);
    if (s !== val[I(i, j + 1, k)] < 0) quad(id[I(i - 1, j, k - 1)], id[I(i - 1, j, k)], id[I(i, j, k)], id[I(i, j, k - 1)], s);
    if (s !== val[I(i, j, k + 1)] < 0) quad(id[I(i - 1, j - 1, k)], id[I(i, j - 1, k)], id[I(i, j, k)], id[I(i - 1, j, k)], s); }
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setIndex(idx); return o;
}
export function settle(f, p, h = 0) { const g = [0, 0, 0]; for (let i = 0; i < 7; i++) { const d = f(p[0], p[1], p[2]) - h; grad(f, p[0], p[1], p[2], g); for (let a = 0; a < 3; a++) p[a] -= g[a] * d * .9; } return g; }
const soup = pos => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); return g; };
// a strap lying on surface f through the given points; width may change along it
export function strap(f, pts, width, th = .008, n = 0, lift = 0) {
  const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), N = n || Math.max(4, Math.round(c.getLength() / .016)), W = typeof width === 'function' ? width : () => width, H_ = typeof th === 'function' ? th : () => th, P = c.getSpacedPoints(N).map(v => { const p = v.toArray(), g = settle(f, p, lift); return { p, g: [...g] }; }), rows = [], pos = [], t = new T.Vector3(), m = new T.Vector3(), s = new T.Vector3();
  for (let i = 0; i <= N; i++) { const a = P[Math.max(0, i - 1)].p, b = P[Math.min(N, i + 1)].p; t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); m.fromArray(P[i].g); s.crossVectors(t, m).normalize(); const w = W(i / N) / 2, th = H_(i / N), o = [], u = []; for (const e of [-1, -.55, .55, 1]) { const p = [0, 1, 2].map(k => P[i].p[k] + s.getComponent(k) * w * e), g = settle(f, p, lift), h = abs(e) === 1 ? th * .55 : th; o.push(p.map((v, k) => v + g[k] * h)); if (abs(e) === 1) u.push(p.map((v, k) => v - g[k] * .003)); } rows.push([u[0], ...o, u[1]]); }
  for (let i = 0; i < N; i++) for (let j = 0; j < 5; j++) { const A = rows[i][j], B = rows[i + 1][j], C = rows[i][j + 1], D = rows[i + 1][j + 1]; pos.push(...A, ...C, ...B, ...C, ...D, ...B); }      // wound to face outwards, or it shadows itself
  for (const r of [rows[0], rows[N]]) for (let j = 1; j < 5; j++) pos.push(...r[0], ...r[j], ...r[j + 1]); return soup(pos);
}
// a flat shape pressed onto the front (+z) of surface f; outline must be visible from its centre
export function decal(f, c, line, h = .002) {
  const drop = (x, y) => { let z = .3; for (let i = 0; i < 60; i++) { const d = f(x, y, z); if (d < .0002) break; z -= d * .8; } return [x, y, z + h]; }, R = [0, .4, .75, 1].map(t => line.map(([x, y]) => drop(c[0] + x * t, c[1] + y * t))), pos = [];
  for (let r = 0; r < 3; r++) for (let i = 0; i < line.length; i++) { const j = (i + 1) % line.length; pos.push(...R[r][i], ...R[r + 1][i], ...R[r][j], ...R[r][j], ...R[r + 1][i], ...R[r + 1][j]); } return soup(pos);
}
export const ring = (rx, ry = rx, n = 14, f = p => p) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.2832; return f([Math.cos(a) * rx, Math.sin(a) * ry]); });
// a thick lock of hair (or any tapering clump) along a curve; `out` is the side facing away from the head
export function clump(pts, w, th, out, shape = t => Math.pow(1 - t, .7) * (.72 + .28 * Math.min(1, t * 5))) {
  const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), N = 9, O = new T.Vector3(...out), rows = [], pos = [], C = [[1, 0], [.62, .55], [.12, .92], [-.55, .62], [-1, 0], [-.5, -.5], [.5, -.5]];
  for (let i = 0; i <= N; i++) { const t = i / N, p = c.getPoint(t), d = c.getTangent(t), x = d.clone().cross(O).normalize(), y = x.clone().cross(d), k = Math.max(.02, shape(t)); rows.push(C.map(([u, v]) => p.clone().addScaledVector(x, u * w * k).addScaledVector(y, v * th * k).toArray())); }
  for (let i = 0; i < N; i++) for (let j = 0; j < 7; j++) { const q = (j + 1) % 7; pos.push(...rows[i][j], ...rows[i + 1][j], ...rows[i][q], ...rows[i][q], ...rows[i + 1][j], ...rows[i + 1][q]); } for (let j = 1; j < 6; j++) pos.push(...rows[0][0], ...rows[0][j], ...rows[0][j + 1]); return soup(pos);
}

// one chunk of sculpted hair: a flattened, ridged, tapering form along a curve
export function tuft(pts, w, th, out, n = 6, shape = t => Math.pow(1 - t * .96, .62) * (.78 + .22 * Math.min(1, t * 4))) {
  const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), O = new T.Vector3(...out), S = []; let mid = c.getPoint(.5), rad = 0;
  for (let i = 0; i <= n; i++) { const t = i / n, p = c.getPoint(t), d = c.getTangent(t), x = d.clone().cross(O).normalize(), y = x.clone().cross(d), k = shape(t); S.push([p.x, p.y, p.z, x.x, x.y, x.z, y.x, y.y, y.z, w * k, th * k]); rad = max(rad, p.distanceTo(mid) + w); }
  return (X, Y, Z) => { const far = Math.hypot(X - mid.x, Y - mid.y, Z - mid.z) - rad; if (far > .014) return far; let best = 9;
    for (let i = 0; i < n; i++) { const a = S[i], b = S[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = dx * dx + dy * dy + dz * dz, h = max(0, min(1, ((X - a[0]) * dx + (Y - a[1]) * dy + (Z - a[2]) * dz) / L)), g = j => a[j] + (b[j] - a[j]) * h, px = X - g(0), py = Y - g(1), pz = Z - g(2), W = g(9), H = g(10), u = abs(px * g(3) + py * g(4) + pz * g(5)), v = px * g(6) + py * g(7) + pz * g(8), l = sq(L), e = (px * dx + py * dy + pz * dz) / l;
      const k = Math.pow(Math.pow(u / W, 1.75) + Math.pow(abs(v) / H, 1.75) + Math.pow(abs(e) / H, 1.75), 1 / 1.75), d = (k - 1) * H; if (d < best) best = d; } return best; };
}

// a line drawn through points [at, value], looked up from a table so it costs nothing
export function curve(pts, n = 400) {
  const a = pts[0][0], b = pts.at(-1)[0], m = pts.length, h = [], d = []; for (let i = 0; i < m - 1; i++) { h.push(pts[i + 1][0] - pts[i][0]); d.push((pts[i + 1][1] - pts[i][1]) / h[i]); }
  const s = pts.map((_, i) => i === 0 ? d[0] : i === m - 1 ? d[m - 2] : (d[i - 1] * h[i] + d[i] * h[i - 1]) / (h[i] + h[i - 1])), T_ = new Float64Array(n + 2);
  for (let q = 0; q <= n + 1; q++) { const x = min(b, a + (b - a) * q / n); let i = 0; while (i < m - 2 && x > pts[i + 1][0]) i++; const t = (x - pts[i][0]) / h[i], t2 = t * t, t3 = t2 * t; T_[q] = (2 * t3 - 3 * t2 + 1) * pts[i][1] + (t3 - 2 * t2 + t) * h[i] * s[i] + (3 * t2 - 2 * t3) * pts[i + 1][1] + (t3 - t2) * h[i] * s[i + 1]; }
  return x => { const q = max(0, min(n, (x - a) / (b - a) * n)), i = q | 0; return T_[i] + (T_[i + 1] - T_[i]) * (q - i); };
}
// A form given by its outlines: half width, front and back at every height, and how square each slice is.
export const loft = (w, f, b, e, y0, y1, r = .01) => { const W = curve(w), F = curve(f), B = curve(b), Ex = curve(e); return (x, y, z) => { const v = max(y0, min(y1, y)), a = max(.002, W(v)), c = z > 0 ? max(.002, F(v)) : max(.002, B(v)), n = Ex(v), k = Math.pow(Math.pow(abs(x) / a, n) + Math.pow(abs(z) / c, n), 1 / n), side = (k - 1) * min(a, c), cap_ = max(y0 - y, y - y1); return -smin(-side, -cap_, r); }; };
// A lock of hair: thick at the root, a soft ridge along its back, ending in a point. Smooth across, crisp at its edges.
export function lock(pts, w, th, out, n = 12, shape = t => Math.pow(Math.sin(Math.PI * min(1, .16 + t * .84)), .72)) {
  const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), O = new T.Vector3(...out), pos = [], nor = [], idx = [], A = [-1, -.72, -.38, 0, .38, .72, 1]; let X;
  for (let i = 0; i <= n; i++) { const t = i / n, p = c.getPoint(t), d = c.getTangent(t), x = d.clone().cross(O).normalize(), y = x.clone().cross(d).normalize(), k = t >= 1 ? .02 : max(.03, shape(t)); for (const u of A) { const hgt = (1 - abs(u) ** 1.35); pos.push(...p.clone().addScaledVector(x, u * w * k).addScaledVector(y, th * k * (hgt - .25))); nor.push(...x.clone().multiplyScalar(u * 1.15).addScaledVector(y, 1.05 - abs(u) * .6).normalize()); } for (const u of [1, 0, -1]) { pos.push(...p.clone().addScaledVector(x, u * w * k * .98).addScaledVector(y, -th * k * (u ? .3 : .5))); nor.push(...x.clone().multiplyScalar(u * .7).addScaledVector(y, -1).normalize()); } }
  const m = A.length + 3; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = (j + 1) % m, a = i * m + j, b = i * m + q, e = a + m, g = b + m; idx.push(a, b, e, b, g, e); }
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setIndex(idx); return o;
}
