// Isi rantang. Jenis file menentukan lauknya, jadi isinya bisa dikenali sebelum membaca nama.
import * as T from 'three';

export function lauk(nama, jenis = '') {
  const e = nama.split('.').pop().toLowerCase();
  if (jenis.startsWith('image/') || /^(jpe?g|png|gif|webp|heic|heif|avif|bmp|svg|raw|dng|psd)$/.test(e)) return 'telur';
  if (jenis.startsWith('video/') || /^(mp4|mov|mkv|avi|webm|3gp)$/.test(e)) return 'sate';
  if (jenis.startsWith('audio/') || /^(mp3|m4a|wav|ogg|opus|flac|aac)$/.test(e)) return 'kerupuk';
  if (/^(zip|rar|7z|tar|gz|apk|exe|msi|dmg|iso)$/.test(e)) return 'lemper';
  if (jenis === 'application/pdf' || /^(pdf|docx?|xlsx?|pptx?|odt|csv|epub)$/.test(e)) return 'ketupat';
  if (jenis.startsWith('text/') || /^(txt|md|json|html?|js|css|py)$/.test(e)) return 'surat';
  return 'tumpeng';
}
const acakTetap = b => () => { b |= 0; b = b + 0x6D2B79F5 | 0; let t = Math.imul(b ^ b >>> 15, 1 | b); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const simpanan = {};
const sekali = (k, f) => simpanan[k] ||= f();
const mesh = (g, b, x = 0, y = 0, z = 0) => { const m = new T.Mesh(g, b); m.position.set(x, y, z); return m; };

function butir(b, tinggi, jari, n, benih, kerucut) {
  const a = acakTetap(benih), g = new T.InstancedMesh(sekali('butir', () => new T.CapsuleGeometry(.021, .062, 3, 6)), b, n), o = new T.Object3D(), alas = new T.Group();
  for (let i = 0; i < n; i++) {
    const r = Math.sqrt((i + .5) / n), s = i * 2.39996 + a() * .5, y = kerucut ? tinggi * (1 - r) : tinggi * Math.sqrt(Math.max(0, 1 - r * r * .92));
    o.position.set(Math.cos(s) * r * jari, y + (a() - .5) * .03, Math.sin(s) * r * jari); o.rotation.set(a() * 6, a() * 6, a() * 6); o.updateMatrix(); g.setMatrixAt(i, o.matrix);
  }
  const isi = kerucut ? new T.ConeGeometry(jari * .97, tinggi * .98, 32) : new T.SphereGeometry(1, 32, 12, 0, 7, 0, Math.PI / 2);
  const m = mesh(isi, b, 0, kerucut ? tinggi / 2 - .01 : -.02); if (!kerucut) m.scale.set(jari * .97, tinggi * .98, jari * .97);
  alas.add(m, g); return alas;
}
function telur(B) {
  const g = new T.Group(), a = acakTetap(4), putih = sekali('putih', () => { const p = new T.SphereGeometry(1, 48, 16), v = p.attributes.position; for (let i = 0; i < v.count; i++) { const x = v.getX(i), z = v.getZ(i), s = Math.atan2(z, x), k = 1 + .09 * Math.sin(s * 3 + 1) + .06 * Math.sin(s * 5) + .03 * Math.sin(s * 9 + 2); v.setXYZ(i, x * k, v.getY(i), z * k); } p.computeVertexNormals(); return p; });
  const p = mesh(putih, B.putihTelur, .02, 0, .03); p.scale.set(.6, .075, .6);
  const k = mesh(sekali('bola', () => new T.SphereGeometry(1, 32, 20)), B.kuningTelur, .06, .05, .05); k.scale.set(.25, .17, .25); g.add(p, k);
  for (let i = 0; i < 12; i++) { const s = a() * 7, r = .3 + a() * .2, m = mesh(simpanan.bola, B.tepi, Math.cos(s) * r, .068, Math.sin(s) * r); m.scale.setScalar(.012); g.add(m); }
  return g;
}
const RESEP = {
  telur(B) { const g = butir(B.nasi, .26, .84, 520, 1), t = telur(B); t.position.set(.03, .25, .1); t.rotation.x = .1; g.add(t); return g; },
  sate(B) {
    const g = new T.Group(), a = acakTetap(7), d = mesh(new T.CylinderGeometry(.86, .86, .03, 48), B.daun, 0, .02); g.add(d);
    const potong = sekali('potong', () => new T.SphereGeometry(1, 16, 12)), lidi = sekali('lidi', () => new T.CylinderGeometry(.018, .018, 1.5, 8));
    for (let i = 0; i < 4; i++) { const t = new T.Group(); t.position.set(0, .15 + (i % 2) * .1, -.4 + i * .27); t.rotation.set(0, .12 - i * .07, .03); const l = mesh(lidi, B.lidi, .02, 0, 0); l.rotation.z = Math.PI / 2; t.add(l); for (let j = 0; j < 5; j++) { const m = mesh(potong, B.sate, -.52 + j * .24, (a() - .5) * .03, 0); m.scale.set(.128, .105 + a() * .02, .125 + a() * .03); m.rotation.set(a() * 3, a(), a() * .5); t.add(m); } g.add(t); }
    return g;
  },
  kerupuk(B) {
    const g = new T.Group(), bentuk = sekali('kerupuk', () => { const p = []; for (let i = 0; i <= 260; i++) { const t = i / 260 * Math.PI * 2, r = .3 + .125 * Math.sin(t * 11); p.push(new T.Vector3(Math.cos(t * 3 + .5 * Math.sin(t * 11)) * r, .035 * Math.sin(t * 17), Math.sin(t * 3 + .5 * Math.sin(t * 11)) * r)); } return new T.TubeGeometry(new T.CatmullRomCurve3(p, true), 420, .034, 6, true); });
    [[-.36, .16, .2, .1, 0], [.36, .17, .26, -.15, 1], [.02, .24, -.38, .2, 0], [.08, .36, .1, -.12, 1]].forEach(([x, y, z, r, p], i) => { const m = mesh(bentuk, p ? B.kerupukPink : B.kerupuk, x, y, z); m.rotation.set(r, i * 1.3, r * .6); m.scale.set(1.05, 1.5, 1.05); g.add(m); }); return g;
  },
  ketupat(B) {
    const g = new T.Group(), b = sekali('ketupat', () => { const k = new T.BoxGeometry(.62, .3, .62, 8, 6, 8), v = k.attributes.position; for (let i = 0; i < v.count; i++) { const x = v.getX(i) / .31, z = v.getZ(i) / .31, e = 1 - .75 * Math.max(Math.abs(x), Math.abs(z)) ** 3; v.setY(i, v.getY(i) * e * 1.15); } k.computeVertexNormals(); return k; });
    [[-.37, .2, .12, .75], [.38, .21, .2, .95], [.02, .37, -.22, .55]].forEach(([x, y, z, r]) => { const m = mesh(b, B.janur, x, y, z); m.rotation.y = r; const e = mesh(sekali('ekor', () => new T.CapsuleGeometry(.018, .16, 3, 6)), B.janur, .35, .04, .35); e.rotation.set(1.3, 0, -.8); m.add(e); g.add(m); }); return g;
  },
  lemper(B) {
    const g = new T.Group(), b = sekali('lemper', () => new T.CapsuleGeometry(.155, .62, 6, 20)), c = sekali('lidiKecil', () => new T.CylinderGeometry(.014, .014, .42, 6));
    [[0, .17, -.42], [0, .17, -.05], [0, .17, .33], [.02, .42, -.22], [-.02, .42, .14]].forEach(([x, y, z], i) => { const m = mesh(b, B.daun, x, y, z); m.rotation.set(0, (i % 2 ? .06 : -.05), Math.PI / 2); for (const u of [-1, 1]) { const l = mesh(c, B.lidi, .03, u * .37, 0); l.rotation.x = .2 * u; m.add(l); } g.add(m); }); return g;
  },
  surat(B) { const g = new T.Group(), k = sekali('surat', () => { const p = new T.PlaneGeometry(1.05, 1.05, 24, 24), v = p.attributes.position; for (let i = 0; i < v.count; i++) v.setZ(i, .1 * Math.cos(v.getY(i) * 5.4) + .05 * v.getX(i) * v.getX(i)); p.computeVertexNormals(); return p; }), m = mesh(k, B.kertas, 0, .28, .02); m.rotation.set(-1.32, 0, .22); g.add(m); return g; },
  tumpeng(B) { const g = butir(B.nasiKuning, .8, .6, 520, 3, true); for (let i = 0; i < 7; i++) { const s = i / 7 * 6.28, m = mesh(sekali('cabai', () => new T.CapsuleGeometry(.045, .2, 4, 10)), i % 2 ? B.cabai : B.daun, Math.cos(s) * .7, .07, Math.sin(s) * .7); m.rotation.set(Math.PI / 2, 0, s + 1.2); g.add(m); } const c = mesh(simpanan.cabai, B.cabai, 0, .84); g.add(c); return g; },
  campur(B) { const g = butir(B.nasi, .24, .82, 480, 9), t = telur(B), k = RESEP.kerupuk(B).children[1]; t.scale.setScalar(.72); t.position.set(-.3, .23, .18); k.position.set(.42, .32, -.1); k.scale.multiplyScalar(.85); for (let i = 0; i < 3; i++) { const c = mesh(sekali('cabai', () => new T.CapsuleGeometry(.045, .2, 4, 10)), B.cabai, .1 + i * .14, .25, .48 - i * .05); c.rotation.set(1.5, 0, .4 + i * .3); g.add(c); } g.add(t, k); return g; }
};
export const buatLauk = (jenis, B) => (RESEP[jenis] || RESEP.tumpeng)(B);
