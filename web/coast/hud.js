import { clamp, SIZE } from './land.js';
const kept = new Map(), $ = s => kept.get(s) ?? kept.set(s, document.querySelector(s)).get(s);
export function makeHud(chart) {
  const pips = (el, n) => { el.innerHTML = '<i></i>'.repeat(n); let was = -1; return v => { if (v !== was) { was = v; [...el.children].forEach((p, i) => p.style.setProperty('--f', clamp(v / 100 * n - i))); } }; };
  const hp = pips($('#hp .pips'), 10), sh = pips($('#sh .pips'), 10);
  const cv = $('#map canvas'), S = cv.width = cv.height = 336, m = cv.getContext('2d');
  return { hp, sh, last: 0,
    map(p, yaw, targets, Z, M, L, marks = []) { m.clearRect(0, 0, S, S); m.save(); m.translate(S / 2, S / 2); m.rotate(yaw - Math.PI); const k = 3.6; m.imageSmoothingEnabled = true; m.fillStyle = '#144e62'; m.fillRect(-S, -S, S * 2, S * 2); m.drawImage(chart.image, (-SIZE / 2 - p.x) * k, (-SIZE / 2 - p.z) * k, SIZE * k, SIZE * k);
      const zx = (Z.x - p.x) * k, zz = (Z.z - p.z) * k, zr = Math.max(0, Z.r * k); m.beginPath(); m.rect(-2000, -2000, 4000, 4000); m.moveTo(zx + zr, zz); m.arc(zx, zz, zr, 7, 0, true); m.fillStyle = 'rgba(88,32,150,.55)'; m.fill(); if (Z.next && Z.next.r > 0) { m.beginPath(); m.arc((Z.next.x - p.x) * k, (Z.next.z - p.z) * k, Z.next.r * k, 0, 7); m.lineWidth = 4; m.setLineDash([12, 9]); m.strokeStyle = '#fff3d6'; m.stroke(); m.setLineDash([]); } m.beginPath(); m.arc(zx, zz, zr, 0, 7); m.lineWidth = 5; m.strokeStyle = '#d58bff'; m.stroke();
      for (const t of targets) { m.fillStyle = t.down > 0 ? '#5a4668' : '#ff6a45'; m.beginPath(); m.arc((t.group.position.x - p.x) * k, (t.group.position.z - p.z) * k, 7, 0, 7); m.fill(); m.lineWidth = 2.5; m.strokeStyle = '#1d1030'; m.stroke(); }
      if (L) for (const c of L.chests) { const X = c.x - p.x, Y = c.z - p.z; if (c.open || Math.hypot(X, Y) > 45) continue; m.save(); m.translate(X * k, Y * k); m.rotate(-yaw + Math.PI); m.fillStyle = '#ffb52e'; m.strokeStyle = '#1d1030'; m.lineWidth = 3; m.fillRect(-8, -6, 16, 12); m.strokeRect(-8, -6, 16, 12); m.restore(); }
      if (M) { const dot = (x, z, c, r) => { let X = (x - p.x) * k, Y = (z - p.z) * k; const l = Math.hypot(X, Y), R = S * .40; if (l > R) { X *= R / l; Y *= R / l; } m.beginPath(); m.arc(X, Y, r, 0, 7); m.fillStyle = c; m.fill(); m.lineWidth = 3; m.strokeStyle = '#1d1030'; m.stroke(); }; for (const q of M.pickups) if (q.on && Math.hypot(q.x - p.x, q.z - p.z) < 40) dot(q.x, q.z, '#5fe0d0', 5); for (const v of M.views) if (v && v.e.team === M.list[M.me].team && !M.gone.has(v.e.id)) dot(v.s.pos.x, v.s.pos.z, '#5fe0d0', 10); }
      for (const o of marks) { let X = (o.x - p.x) * k, Y = (o.z - p.z) * k; const l = Math.hypot(X, Y), R = S * .40; if (l > R) { X *= R / l; Y *= R / l; } m.save(); m.translate(X, Y); m.rotate(-yaw + Math.PI); m.beginPath(); for (let i = 0; i < 6; i++) m.lineTo(Math.cos(i * 1.0472) * 11, Math.sin(i * 1.0472) * 11); m.closePath(); m.fillStyle = o.color; m.fill(); m.lineWidth = 3.5; m.strokeStyle = '#1d1030'; m.stroke(); m.restore(); }
      m.restore();
      m.save(); m.translate(S / 2, S / 2); m.beginPath(); m.moveTo(0, -15); m.lineTo(11, 12); m.lineTo(0, 6); m.lineTo(-11, 12); m.closePath(); m.fillStyle = '#fff3d6'; m.fill(); m.lineWidth = 3.5; m.strokeStyle = '#1d1030'; m.stroke(); m.restore(); },
    text(sel, v) { const e = $(sel); if (e.said !== v) e.textContent = e.said = v; } };
}
