import { height, inland, path, clamp, SIZE } from './land.js';
const $ = s => document.querySelector(s);
export function makeHud(stacks) {
  const pips = (el, n) => { el.innerHTML = '<i></i>'.repeat(n); return v => [...el.children].forEach((p, i) => p.style.setProperty('--f', clamp(v / 100 * n - i))); };
  const hp = pips($('#hp .pips'), 10), sh = pips($('#sh .pips'), 10), N = 220, map = document.createElement('canvas'); map.width = map.height = N; const g = map.getContext('2d'), im = g.createImageData(N, N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i / N - .5) * SIZE, z = (j / N - .5) * SIZE, h = height(x, z), d = inland(x, z); let c = d < -9 ? [20, 78, 98] : d < 0 ? [38, 128, 132] : d < 8 ? [240, 184, 126] : h < 5.8 ? [160, 172, 52] : h < 11 ? [124, 146, 52] : [92, 116, 58]; if (path(x, z) > .5 && d > 7) c = [214, 150, 92]; if (d > 8 && height(x - 1.5, z) - height(x + 1.5, z) > 2) c = [96, 56, 78]; for (const [sx, sz, r] of stacks) if (Math.hypot(x - sx, z - sz) < r) c = [118, 72, 88]; im.data.set([...c, 255], (j * N + i) * 4); } g.putImageData(im, 0, 0);
  const cv = $('#map canvas'), S = cv.width = cv.height = 336, m = cv.getContext('2d');
  return { hp, sh, last: 0,
    map(p, yaw, targets, Z, M) { m.clearRect(0, 0, S, S); m.save(); m.translate(S / 2, S / 2); m.rotate(yaw - Math.PI); const k = 3.6; m.imageSmoothingEnabled = false; m.fillStyle = '#144e62'; m.fillRect(-S, -S, S * 2, S * 2); m.drawImage(map, (-SIZE / 2 - p.x) * k, (-SIZE / 2 - p.z) * k, SIZE * k, SIZE * k);
      const zx = (Z.x - p.x) * k, zz = (Z.z - p.z) * k, zr = Math.max(0, Z.r * k); m.beginPath(); m.rect(-2000, -2000, 4000, 4000); m.arc(zx, zz, zr, 0, 7, true); m.fillStyle = 'rgba(88,32,150,.55)'; m.fill(); if (Z.next && Z.next.r > 0) { m.beginPath(); m.arc((Z.next.x - p.x) * k, (Z.next.z - p.z) * k, Z.next.r * k, 0, 7); m.lineWidth = 4; m.setLineDash([12, 9]); m.strokeStyle = '#fff3d6'; m.stroke(); m.setLineDash([]); } m.beginPath(); m.arc(zx, zz, zr, 0, 7); m.lineWidth = 5; m.strokeStyle = '#d58bff'; m.stroke();
      for (const t of targets) { m.fillStyle = t.down > 0 ? '#5a4668' : '#ff6a45'; m.beginPath(); m.arc((t.group.position.x - p.x) * k, (t.group.position.z - p.z) * k, 7, 0, 7); m.fill(); m.lineWidth = 2.5; m.strokeStyle = '#1d1030'; m.stroke(); }
      if (M) { const dot = (x, z, c, r) => { let X = (x - p.x) * k, Y = (z - p.z) * k; const l = Math.hypot(X, Y), R = S * .40; if (l > R) { X *= R / l; Y *= R / l; } m.beginPath(); m.arc(X, Y, r, 0, 7); m.fillStyle = c; m.fill(); m.lineWidth = 3; m.strokeStyle = '#1d1030'; m.stroke(); }; for (const q of M.pickups) if (q.on && Math.hypot(q.x - p.x, q.z - p.z) < 40) dot(q.x, q.z, '#5fe0d0', 5); for (const v of M.views) if (v && v.e.team === M.list[M.me].team && !M.gone.has(v.e.id)) dot(v.s.pos.x, v.s.pos.z, '#ffb52e', 10); }
      m.restore();
      m.save(); m.translate(S / 2, S / 2); m.beginPath(); m.moveTo(0, -15); m.lineTo(11, 12); m.lineTo(0, 6); m.lineTo(-11, 12); m.closePath(); m.fillStyle = '#fff3d6'; m.fill(); m.lineWidth = 3.5; m.strokeStyle = '#1d1030'; m.stroke(); m.restore(); },
    text(sel, v) { const e = $(sel); if (e.textContent !== String(v)) e.textContent = v; } };
}
