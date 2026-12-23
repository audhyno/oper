// Piring enamel dengan kode QR. Digambar 2D supaya tetap tajam dan tampil walau 3D tidak jalan.
import encodeQR from 'qr';

const h = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const der = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
export function lukisPiring(c) {
  const n = c.width = c.height = 760, g = c.getContext('2d'), d = g.createImageData(n, n), p = d.data, r0 = n / 2;
  const camp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), jalan = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const tua = [18, 92, 62], muda = [64, 150, 108], putih = [236, 244, 234], tepi = [8, 48, 34];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = x - r0 + .5, dy = y - r0 + .5, r = Math.hypot(dx, dy) / r0, i = (y * n + x) * 4; if (r > 1) continue;
    const s = (dx * -.55 + dy * -.83) / (r * r0 || 1); let w;
    if (r > .955) w = camp(tepi, [90, 150, 125], Math.max(0, s) ** 6 * jalan(.955, .975, r) * jalan(1, .98, r));
    else if (r > .74) { const a = der(x / 13 + der(x / 30, y / 30) * 2, y / 13) + .5 * der(x / 6 + 9, y / 6) - .75; w = camp(camp(tua, muda, jalan(-.3, .02, a)), putih, jalan(.05, .28, a)); const l = (r - .74) / .215; w = camp(w, [255, 255, 255], .3 * Math.max(0, s) ** 3 * Math.sin(l * Math.PI)); w = camp(w, [0, 30, 20], .34 * jalan(.35, 0, l) + .2 * Math.max(0, -s) * l); }
    else { w = camp([247, 251, 246], [205, 222, 210], jalan(.62, .74, r) * (.35 + .65 * Math.max(0, s))); w = camp(w, [255, 255, 255], jalan(.66, .73, r) * Math.max(0, -s) * .9); }
    p[i] = w[0]; p[i + 1] = w[1]; p[i + 2] = w[2]; p[i + 3] = 255 * Math.min(1, (1 - r) * r0);
  }
  g.putImageData(d, 0, 0);
  g.save(); g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 9; g.beginPath(); g.arc(r0, r0, r0 * .855, Math.PI * 1.12, Math.PI * 1.34); g.stroke(); g.beginPath(); g.arc(r0, r0, r0 * .855, Math.PI * 1.38, Math.PI * 1.4); g.stroke(); g.restore();
}
export function gambarQR(isi) {
  const m = encodeQR(isi, 'raw', { ecc: 'medium', border: 1 }).slice(1, -1).map(b => b.slice(1, -1)), n = m.length, mata = (x, y) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7); let d = '';
  m.forEach((b, y) => b.forEach((v, x) => { if (v && !mata(x, y)) d += `M${x + .04} ${y + .5}a.46.46 0 1 0 .92 0a.46.46 0 1 0-.92 0`; }));
  const pojok = [[0, 0], [n - 7, 0], [0, n - 7]].map(([x, y]) => `<rect x="${x + .5}" y="${y + .5}" width="6" height="6" rx="1.9" fill="none" stroke="currentColor"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx="1.05"/>`).join('');
  return `<svg viewBox="0 0 ${n} ${n}" fill="currentColor" role="img" aria-label="Kode QR untuk menyambungkan perangkat lain"><path d="${d}"/>${pojok}</svg>`;
}
