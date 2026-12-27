// Finding your way: the picture of the island (small map and big map use the same one), the big map, the compass, and the
// marks with which you point something out to yourself and your friend.
import { height, inland, path, water, woods, clamp, SIZE, CABINS, TOWERS, BRIDGES, JETTY, LAKE, riverZ } from './land.js';
const $ = s => document.querySelector(s);
export const PLACES = [['Mirror Lake', LAKE.x, LAKE.z + 2, 14], ['The Lookout', -4, -13, 9], ['Old Mill', -5, 29, 8], ['Fisher’s Cabin', 11, 67, 8], ['The Jetty', 28, 76, 9], ['Ridge Cabin', -33, -21, 8], ['North Lodge', -29, -69, 9], ['South Lodge', -29, 83, 9], ['Pinewood', -76, -47, 13], ['Lakeside', -76, 25, 15], ['West Watch', -57, -13, 7], ['South Watch', -53, 63, 7]];
const colour = (x, z, i, j, stacks) => {
  const h = height(x, z), d = inland(x, z), f = (i * 3 + j * 5) % 7 < 3; for (const [sx, sz, r] of stacks) if (Math.hypot(x - sx, z - sz) < r) return [118, 72, 88]; if (water(x, z) > -9) return [44, 150, 156]; if (d < 0) return h < -2 ? [20, 78, 98] : h < -.9 ? [28, 104, 116] : [52, 146, 144];
  if (d > 8 && height(x - 1.5, z) - height(x + 1.5, z) > 2) return [96, 56, 78]; if (path(x, z) > .5 && d > 7) return [222, 160, 100]; const s = 1 + clamp((height(x + 1, z - 1) - height(x - 1, z + 1)) * -.16, -.22, .18), c = d < 8 ? [240, 188, 130] : h < 5.8 ? [160, 172, 52] : h < 11 ? [128, 150, 54] : h < 24 ? [108, 130, 58] : [122, 76, 92];
  return (d > 8 && woods(x, z) > .32 ? f ? [46, 92, 62] : [58, 106, 62] : c).map(v => v * s);
};
const drawing = (N, stacks) => {
  const cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), im = g.createImageData(N, 1), at = v => (v / SIZE + .5) * N, u = N / SIZE;
  const row = j => { for (let i = 0; i < N; i++) { const c = colour((i / N - .5) * SIZE, (j / N - .5) * SIZE, i, j, stacks); im.data[i * 4] = c[0]; im.data[i * 4 + 1] = c[1]; im.data[i * 4 + 2] = c[2]; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, j); };
  const built = () => { const e = Math.max(.8, u * .5), block = (x, z, w, d, c) => { g.fillStyle = '#2b1746'; g.fillRect(at(x - w / 2) - e, at(z - d / 2) - e, w * u + e * 2, d * u + e * 2); g.fillStyle = c; g.fillRect(at(x - w / 2), at(z - d / 2), w * u, d * u); }; for (const x of BRIDGES) block(x, riverZ(x), 2.4, 10, '#d79a5e'); block(JETTY.x + 11, JETTY.z, 22, 2.4, '#d79a5e'); for (const [, x, z, d] of CABINS) block(x, z, d % 2 ? 5 : 6, d % 2 ? 6 : 5, '#f0793f'); for (const [x, z] of TOWERS) block(x, z, 4, 4, '#ffb52e'); };
  return { cv, row, built };
};
export function makeChart(stacks) {
  const rough = drawing(220, stacks); for (let j = 0; j < 220; j++) rough.row(j); rough.built(); const chart = { image: rough.cv };
  // the fine drawing is made bit by bit in the first quiet moments, so that loading does not wait for it
  const FINE = 780, fine = drawing(FINE, stacks); let j = 0; const more = () => { const t = performance.now(); while (j < FINE && performance.now() - t < 4) fine.row(j++); if (j < FINE) setTimeout(more, 12); else { fine.built(); chart.image = fine.cv; } }; setTimeout(more, 1500);
  // ---- the big map. The mouse moves a hexagon over it while it is open; you keep running.
  const el = $('#chart'), cv = el.querySelector('canvas'), S = cv.width = cv.height = 1000, m = cv.getContext('2d'), WIDE = 214, MID = -34, k = S / WIDE, X = v => (v - MID + WIDE / 2) * k, Z = v => (v + WIDE / 2) * k, cur = { x: 0, z: 0 }; let open = false;
  const ring = (x, y, r, w, c, dash) => { m.beginPath(); m.arc(x, y, r, 0, 7); m.lineWidth = w; m.strokeStyle = c; m.setLineDash(dash ?? []); m.stroke(); m.setLineDash([]); }, hex = (x, y, r) => { m.beginPath(); for (let i = 0; i < 6; i++) m.lineTo(x + Math.cos(i * 1.0472) * r, y + Math.sin(i * 1.0472) * r); m.closePath(); };
  const arrow = (x, y, yaw, c, r) => { m.save(); m.translate(x, y); m.rotate(Math.PI - yaw); m.beginPath(); m.moveTo(0, -r); m.lineTo(r * .75, r * .8); m.lineTo(0, r * .4); m.lineTo(-r * .75, r * .8); m.closePath(); m.fillStyle = c; m.fill(); m.lineWidth = 4; m.strokeStyle = '#1d1030'; m.stroke(); m.restore(); };
  Object.defineProperty(chart, 'open', { get: () => open }); Object.assign(chart, { cursor: cur,
    toggle(v = !open, at) { if (open === v) return; open = v; el.hidden = !v; document.body.classList.toggle('reading', v); if (v && at) { cur.x = at.x; cur.z = at.z; } },
    nudge(dx, dy) { const u = WIDE / (cv.clientWidth || 1); cur.x = clamp(cur.x + dx * u, MID - WIDE / 2, MID + WIDE / 2); cur.z = clamp(cur.z + dy * u, -WIDE / 2, WIDE / 2); },
    // me: { x, z, yaw }; others: teammates; ferry: [from, to] while we still ride it
    draw({ me, others = [], zone, marks = [], ferry }) {
      m.imageSmoothingEnabled = true; { const u = chart.image.width / SIZE; m.drawImage(chart.image, (MID - WIDE / 2 + SIZE / 2) * u, (SIZE - WIDE) / 2 * u, WIDE * u, WIDE * u, 0, 0, S, S); } if (zone) { m.beginPath(); m.rect(0, 0, S, S); m.moveTo(X(zone.x) + Math.max(0, zone.r * k), Z(zone.z)); m.arc(X(zone.x), Z(zone.z), Math.max(0, zone.r * k), 7, 0, true); m.fillStyle = 'rgba(88,32,150,.50)'; m.fill(); ring(X(zone.x), Z(zone.z), Math.max(0, zone.r * k), 5, '#d58bff'); if (zone.next?.r > 0) ring(X(zone.next.x), Z(zone.next.z), zone.next.r * k, 4, '#fff3d6', [14, 10]); }
      m.font = 'italic 900 25px "Barlow Condensed","Arial Narrow",sans-serif'; m.textAlign = 'center'; m.lineJoin = 'round'; for (const [n, x, z] of PLACES) { const y = Z(z) - 21; m.lineWidth = 7; m.strokeStyle = '#1d1030'; m.strokeText(n, X(x), y); m.fillStyle = '#fff3d6'; m.fillText(n, X(x), y); }
      for (const v of this.vents ?? []) { ring(X(v.x), Z(v.z), 9, 7, '#1d1030'); ring(X(v.x), Z(v.z), 9, 3.5, '#d9f4ee'); }
      if (ferry) { m.beginPath(); m.moveTo(X(ferry[0].x), X(ferry[0].z)); m.lineTo(X(ferry[1].x), X(ferry[1].z)); m.lineWidth = 5; m.setLineDash([4, 12]); m.lineCap = 'round'; m.strokeStyle = '#ffb52e'; m.stroke(); m.setLineDash([]); m.lineCap = 'butt'; }
      for (const o of marks) { hex(X(o.x), Z(o.z), 13); m.fillStyle = o.color; m.fill(); m.lineWidth = 5; m.strokeStyle = '#1d1030'; m.stroke(); } for (const o of others) arrow(X(o.x), Z(o.z), o.yaw, '#5fe0d0', 15); if (me) arrow(X(me.x), Z(me.z), me.yaw, '#ffb52e', 18);
      hex(X(cur.x), Z(cur.z), 15); m.lineWidth = 8; m.strokeStyle = '#1d1030'; m.stroke(); m.lineWidth = 3.5; m.strokeStyle = '#fff3d6'; m.stroke(); m.fillStyle = '#fff3d6'; m.fillRect(X(cur.x) - 2, Z(cur.z) - 2, 4, 4);
    } });
  return chart;
}

// ---- the compass: one long strip that slides, with your marks and your friend on it
const DEG = 180 / Math.PI, bearing = (dx, dz) => (Math.atan2(dx, -dz) * DEG + 360) % 360;
export function makeCompass() {
  const el = $('#compass'), strip = el.querySelector('div'), names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }, dots = []; const STEP = .115;   // em to a degree
  for (let a = -180; a <= 540; a += 15) { const e = document.createElement('i'), n = names[(a + 360) % 360]; e.style.left = a * STEP + 'em'; if (n) { e.className = n.length > 1 ? 'half' : 'main'; e.appendChild(document.createElement('span')).textContent = n; } strip.append(e); }
  let last = -1; return { update(p, yaw, marks) {
    const at = (180 - yaw * DEG % 360 + 720) % 360, r = Math.round(at * 20) / 20; if (r !== last) { last = r; strip.style.transform = `translateX(${-r * STEP}em)`; }
    marks.forEach((o, i) => { const e = dots[i] ??= el.appendChild(document.createElement('b')); let d = ((bearing(o.x - p.x, o.z - p.z) - at + 540) % 360) - 180; const far = Math.abs(d) > 78; d = clamp(d, -78, 78); e.hidden = false; e.style.transform = `translateX(${(d * STEP).toFixed(2)}em)`; e.style.opacity = far ? .45 : 1; if (e.tint !== o.color) e.style.background = e.tint = o.color; }); for (let i = marks.length; i < dots.length; i++) if (!dots[i].hidden) dots[i].hidden = true; } };
}

// ---- marks in the world: a hexagon that floats over the spot, with the distance; it sticks to the edge of the screen when it is out of view
export const MINE = '#ffb52e', THEIRS = '#5fe0d0', FOE = '#ff6a45';
export function makeMarks(cam, P3) {
  const all = new Map(), v = new P3();
  return { list: () => [...all.values()], clear() { for (const o of all.values()) o.el.remove(); all.clear(); },
    // who: 0 us, 1 our friend. A second mark by the same person replaces the first; an enemy has a mark of its own.
    put(who, x, y, z, foe) { const key = who * 2 + (foe ? 1 : 0), old = all.get(key); if (old) old.el.remove(); const el = document.createElement('div'); el.className = 'mark' + (foe ? ' foe' : ''); el.append(document.createElement('i'), document.createElement('span')); const color = foe ? FOE : who ? THEIRS : MINE; el.style.setProperty('--c', color); $('#marks').append(el); all.set(key, { x, y, z, foe, who, color, el, left: foe ? 7 : 90 }); },
    // pointing at our own mark again takes it away
    near(x, z, m = 2.5) { const o = all.get(0); return !!o && Math.hypot(o.x - x, o.z - z) < m; }, drop(key) { const o = all.get(key); if (o) { o.el.remove(); all.delete(key); } },
    update(dt, at) { for (const [key, o] of all) { o.left -= dt; const d = Math.hypot(o.x - at.x, o.z - at.z); if (o.left <= 0 || (!o.foe && d < 3)) { this.drop(key); continue; }
      v.set(o.x, o.y + (o.foe ? 2.2 : 1.1), o.z).project(cam); let x = v.x, y = v.y; const out = v.z > 1 || Math.abs(x) > .92 || Math.abs(y) > .86; if (out) { if (v.z > 1) { x = -x; y = -y; } const s = Math.min(.92 / Math.max(.001, Math.abs(x)), .72 / Math.max(.001, Math.abs(y))); if (v.z > 1 || s < 1) { x *= s; y *= s; } }
      o.el.style.transform = `translate(${((x * .5 + .5) * innerWidth).toFixed(1)}px,${((-y * .5 + .5) * innerHeight).toFixed(1)}px)`; o.el.classList.toggle('out', out); const near = Math.hypot(x, y) < .10; o.el.style.opacity = near ? .45 : Math.min(1, o.left); const s = Math.round(d) + ' m'; if (o.said !== s) o.el.lastChild.textContent = o.said = s; } } };
}
