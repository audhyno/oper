// Model rantang: susunan yang bisa bertambah, terbuka, dan menutup. Semua gerak memakai pegas.
import * as T from 'three';
import { buatLauk } from './makanan.js';

export const TINGGI = .6, TUTUP = .42;
const bentuk = {};
function geometri() {
  if (bentuk.luar) return bentuk;
  const v = a => a.map(([x, y]) => new T.Vector2(x, y)), lengkung = (a, b, c, d, r, n = 6) => Array.from({ length: n + 1 }, (_, i) => { const s = c + (d - c) * i / n; return [a + Math.cos(s) * r, b + Math.sin(s) * r]; });
  const lathe = (p, n = 72) => { const g = new T.LatheGeometry(v(p), n); return g; };
  bentuk.luar = lathe([[0, 0], [.6, 0], ...lengkung(.86, .1, -Math.PI / 2, 0, .1), [.965, .3], [.97, .56]]);
  bentuk.dalam = lathe([[.945, .575], [.94, .3], ...lengkung(.82, .13, 0, -Math.PI / 2, .1), [.5, .03], [0, .03]]);
  bentuk.tepi = new T.TorusGeometry(.962, .03, 10, 72); bentuk.tepi.rotateX(Math.PI / 2);
  bentuk.kaki = new T.TorusGeometry(.83, .022, 8, 60); bentuk.kaki.rotateX(Math.PI / 2);
  bentuk.kuping = new T.TorusGeometry(.085, .026, 8, 20); bentuk.kuping.rotateX(Math.PI / 2);
  bentuk.tutup = lathe([[.985, 0], [.965, .025], [.88, .075], [.8, .12], [.7, .17], [.45, .25], [.2, .29], [0, .3]]);
  bentuk.kenop = lathe([[.05, 0], [.05, .05], [.11, .08], [.13, .14], [.09, .19], [0, .2]], 32);
  bentuk.batang = new T.BoxGeometry(.13, 1, .035); bentuk.batang.translate(0, .5, 0);
  const p = Array.from({ length: 25 }, (_, i) => { const s = Math.PI * i / 24; return new T.Vector3(-Math.cos(s) * 1.1, Math.sin(s) ** .72 * .72, 0); });
  bentuk.busur = new T.TubeGeometry(new T.CatmullRomCurve3(p), 60, .034, 10);
  bentuk.genggam = new T.CapsuleGeometry(.085, .5, 8, 20); bentuk.genggam.rotateZ(Math.PI / 2);
  bentuk.alas = new T.BoxGeometry(2.24, .035, .13);
  // Tiap susun punya corak sendiri lewat atribut benih.
  bentuk.berbenih = (g, b) => { const c = g.clone(); c.setAttribute('aSeed', new T.BufferAttribute(new Float32Array(g.attributes.position.count).fill(b), 1)); return c; };
  bentuk.luarBenih = Array.from({ length: 6 }, (_, i) => bentuk.berbenih(bentuk.luar, i + 1)); bentuk.tutupBenih = bentuk.berbenih(bentuk.tutup, .4);
  return bentuk;
}
const pegas = (o, k, tujuan, dt, kaku = 170, redam = 17) => { const v = (o['v' + k] || 0) + ((tujuan - o[k]) * kaku - (o['v' + k] || 0) * redam) * dt; o['v' + k] = v; o[k] += v * dt; };

export class Rantang {
  constructor(B, isi = []) {
    const g = geometri(); this.B = B; this.akar = new T.Group(); this.susun = []; this.pergi = []; this.buka = 0; this.jarak = .5; this.bukaKini = 0; this.y = { b: 0 }; this.nomor = 0;
    this.tutup = new T.Group(); const t = new T.Mesh(g.tutupBenih, B.blirik), k = new T.Mesh(g.kenop, B.tepi), r = new T.Mesh(g.tepi, B.tepi); k.position.y = .28; r.scale.setScalar(1.02); this.tutup.add(t, k, r); this.tutup.y = TINGGI * 3;
    this.kiri = new T.Mesh(g.batang, B.tepi); this.kanan = new T.Mesh(g.batang, B.tepi); this.kiri.position.set(-1.1, -.03, 0); this.kanan.position.set(1.1, -.03, 0); this.kiri.rotation.y = this.kanan.rotation.y = Math.PI / 2;
    this.gagang = new T.Group(); const gen = new T.Mesh(g.genggam, B.gagang); gen.position.y = .72; this.gagang.add(new T.Mesh(g.busur, B.tepi), gen); this.gagang.y = 0;
    const alas = new T.Mesh(g.alas, B.tepi); alas.position.y = -.03; this.akar.add(this.tutup, this.kiri, this.kanan, this.gagang, alas);
    this.isi(isi, true); this.langsung();
  }
  // isi: [{ kunci, lauk }] dari atas ke bawah. Susun yang kuncinya sama dipertahankan.
  isi(daftar, diam) {
    const g = geometri(), lama = new Map(this.susun.map(s => [s.kunci, s])), baru = [];
    daftar.forEach(({ kunci, lauk }) => {
      let s = lama.get(kunci);
      if (s) { lama.delete(kunci); if (s.lauk !== lauk) { s.remove(s.masakan); s.masakan = lauk ? buatLauk(lauk, this.B) : new T.Group(); s.masakan.position.y = .08; s.add(s.masakan); s.lauk = lauk; } }
      else {
        s = new T.Group(); s.kunci = kunci; s.lauk = lauk; const n = this.nomor++ % 6;
        s.add(new T.Mesh(g.luarBenih[n], this.B.blirik), new T.Mesh(g.dalam, this.B.putih)); const tepi = new T.Mesh(g.tepi, this.B.tepi); tepi.position.y = .57; const kaki = new T.Mesh(g.kaki, this.B.tepi); kaki.position.y = .012; s.add(tepi, kaki);
        for (const x of [-1.07, 1.07]) { const u = new T.Mesh(g.kuping, this.B.tepi); u.position.set(x, .3, 0); s.add(u); }
        s.masakan = lauk ? buatLauk(lauk, this.B) : new T.Group(); s.masakan.position.y = .08; s.add(s.masakan);
        s.y = diam ? 0 : 5.5; s.besar = 1; this.akar.add(s);
      }
      baru.push(s);
    });
    lama.forEach(s => { s.vx = s.arah = Math.random() > .5 ? 1 : -1; this.pergi.push(s); });
    this.susun = baru; this.gerak = true;
  }
  letak(i) { const n = this.susun.length; return (n - 1 - i) * (TINGGI + this.jarak * this.bukaKini); }
  langsung() { this.bukaKini = this.buka; this.susun.forEach((s, i) => { s.y = this.letak(i); s.vy = 0; s.position.y = s.y; }); this.tutup.y = this.puncakSusun(); this.tutup.vy = 0; this.gagang.y = this.tutup.y; this.gagang.vy = 0; this.pasang(); }
  puncakSusun() { return this.susun.length ? this.letak(0) + TINGGI + this.jarak * .95 * this.bukaKini : 0; }
  get puncak() { return this.gagang.y + .86; } // tempat pengait menempel
  get tinggiSusun() { return this.susun.length * TINGGI; }
  pasang() { this.tutup.position.y = this.tutup.y; this.tutup.rotation.z = -.12 * this.bukaKini; this.gagang.position.y = this.gagang.y; this.kiri.scale.y = this.kanan.scale.y = Math.max(.1, this.gagang.y + .04); }
  maju(dt) {
    const d = Math.min(dt, .033); let e = 0;
    const b = this.bukaKini; this.y.b = b; pegas(this.y, 'b', this.buka, d, 120, 17); this.bukaKini = this.y.b; e += Math.abs(this.bukaKini - this.buka) + Math.abs(this.y.vb || 0);
    this.susun.forEach((s, i) => { const t = this.letak(i), jatuh = s.y - t; pegas(s, 'y', t, d, jatuh > .5 ? 60 : 260, jatuh > .5 ? 6 : 19); if (jatuh > .06 && s.y - t <= .06 && s.y !== undefined && jatuh < 1 && !s.bunyi && (s.bunyi = true)) this.denting?.(i); s.position.y = s.y; s.masakan.visible = this.bukaKini > .06 || s.y - t > .3; s.masakan.scale.set(1, .5 + .5 * Math.min(1, Math.max(0, this.bukaKini)), 1); e += Math.abs(s.y - t) + Math.abs(s.vy); });
    pegas(this.tutup, 'y', this.puncakSusun(), d, 150, 15); pegas(this.gagang, 'y', this.puncakSusun(), d, 150, 17); e += Math.abs(this.tutup.vy) + Math.abs(this.gagang.vy) + Math.abs(this.tutup.y - this.puncakSusun());
    this.pergi = this.pergi.filter(s => { s.besar -= d * 4; s.position.x += s.arah * d * 7; s.rotation.z -= s.arah * d * 3; s.scale.setScalar(Math.max(.01, s.besar)); if (s.besar <= 0) { this.akar.remove(s); return false; } return true; });
    this.pasang(); return e > .004 || this.pergi.length > 0;
  }
}
