// Panggung 3D: rantang di meja, tali kerekan ke tiap perangkat, dan rantang yang sedang diangkut.
// Kiriman keluar naik sampai hilang di tepi atas pada 50%; di layar tujuan ia turun dari 50% sampai 100%.
import * as T from 'three';
import { bahan, lingkungan } from './bahan.js';
import { Rantang } from './rantang.js';

const SUDUT = 25 * Math.PI / 180, BIDANG = 11, LAMA_LEWAT = 1900;
const tenang = matchMedia('(prefers-reduced-motion: reduce)');
const halus = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export class Panggung {
  constructor(kanvas, { denting, derit, mendarat }) {
    Object.assign(this, { kanvas, denting, derit, mendarat });
    const r = this.r = new T.WebGLRenderer({ canvas: kanvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.02;
    this.s = new T.Scene(); this.s.environment = lingkungan(r); this.k = new T.PerspectiveCamera(BIDANG, 1, 1, 200);
    const m = new T.DirectionalLight(0xfff3e4, 1.5); m.position.set(-5, 9, 7); this.s.add(m);
    this.B = bahan(); this.bayangan = this.buatBayangan();
    this.tali = new Map(); this.angkutan = []; this.sinar = new T.Raycaster(); this.lalu = 0; this.waktu = 0; this.aktifSampai = 0; this.putar = 0; this.vputar = 0; this.tarik = 0;
    this.utama = null; this.tata = { x: .5, bawah: 170, atas: 120, unit: 110 };
    this.jarak = 30; this.ukur(); addEventListener('resize', () => this.ukur());
    document.addEventListener('visibilitychange', () => { this.lalu = 0; if (!document.hidden) this.bangun(); });
    this.bangun(3000);
  }
  buatBayangan() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), a = g.createRadialGradient(64, 64, 18, 64, 64, 64);
    a.addColorStop(0, 'rgba(120,20,50,.62)'); a.addColorStop(.45, 'rgba(140,30,60,.3)'); a.addColorStop(1, 'rgba(160,40,70,0)'); g.fillStyle = a; g.fillRect(0, 0, 128, 128);
    return new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false });
  }
  ukur() {
    this.w = innerWidth; this.h = innerHeight; this.r.setPixelRatio(Math.min(devicePixelRatio, 2)); this.r.setSize(this.w, this.h, false);
    this.k.aspect = this.w / this.h; this.kamera(); this.bangun();
  }
  // Jarak kamera dihitung supaya satu satuan 3D selebar `unit` piksel di bidang z = 0.
  kamera() {
    this.jarak = this.h / (2 * this.unit * Math.tan(BIDANG * Math.PI / 360)); this.k.position.set(0, Math.sin(SUDUT) * this.jarak, Math.cos(SUDUT) * this.jarak); this.k.lookAt(0, 0, 0); this.k.near = this.jarak * .3; this.k.far = this.jarak * 2.5; this.k.updateProjectionMatrix(); this.k.updateMatrixWorld();
  }
  get unit() { return this.tata.unit; }
  aturTata(t) { Object.assign(this.tata, t); this.kamera(); this.bangun(); }
  dunia(px, py, z = 0) { this.sinar.setFromCamera(new T.Vector2(px / this.w * 2 - 1, 1 - py / this.h * 2), this.k); const { origin: o, direction: d } = this.sinar.ray, t = (z - o.z) / d.z; return new T.Vector3(o.x + d.x * t, o.y + d.y * t, z); }
  layar(v) { const p = v.clone().project(this.k); return [(p.x + 1) / 2 * this.w, (1 - p.y) / 2 * this.h]; }

  bangun(ms = 2500) { this.aktifSampai = Math.max(this.aktifSampai, performance.now() + ms); if (!this.jalan && !document.hidden) { this.jalan = true; this.lalu = 0; requestAnimationFrame(t => this.bingkai(t)); } }

  buatRantang(isi) { const r = new Rantang(this.B, isi); r.denting = i => this.denting?.(i); const b = new T.Mesh(new T.PlaneGeometry(3.3, 2.5), this.bayangan); b.rotation.x = -Math.PI / 2; b.position.set(.16, -.06, .02); b.renderOrder = -1; r.bayang = b; r.wadah = new T.Group(); r.wadah.add(r.akar); r.meja = new T.Group(); r.meja.add(b); this.s.add(r.wadah, r.meja); return r; }
  buang(r) { this.s.remove(r.wadah, r.meja); }

  // Rantang di tengah panggung. mode: 'kosong' tertutup, 'buka' tersusun renggang dengan label.
  tampilkan(isi, mode, baru) {
    if (!this.utama || baru) { if (this.utama) this.lenyap(this.utama); this.utama = this.buatRantang(isi); this.utama.muncul = 0; }
    else this.utama.isi(isi);
    this.utama.mode = mode; this.bangun();
  }
  sembunyikan() { if (this.utama) { this.lenyap(this.utama); this.utama = null; this.bangun(); } }
  lenyap(r) { r.pamit = 1; (this.pamit ||= []).push(r); }

  aturTali(daftar) {
    const ada = new Set(daftar.map(d => d.id));
    this.tali.forEach((t, id) => { if (!ada.has(id)) t.lepas = true; });
    daftar.forEach(d => { let t = this.tali.get(d.id); if (!t) { t = this.buatTali(); this.tali.set(d.id, t); } t.lepas = false; t.px = d.px; t.rehat = d.rehat; if (t.x === undefined) t.x = this.dunia(d.px, 0, -1.4).x; });
    this.bangun();
  }
  buatTali() {
    const g = new T.Group(), bt = this.B.tali.clone(); bt.map = this.B.tali.map.clone(); bt.map.needsUpdate = true;
    const tali = new T.Mesh(new T.CylinderGeometry(.045, .045, 1, 10), bt); tali.geometry.translate(0, -.5, 0);
    const p = []; for (let i = 0; i <= 30; i++) { const s = i / 30; p.push(s < .35 ? new T.Vector3(0, -s * .9, 0) : new T.Vector3(.16 - Math.cos((s - .35) / .65 * Math.PI * 1.45) * .16, -.315 - Math.sin((s - .35) / .65 * Math.PI * 1.45) * .19 - .02, 0)); }
    const kait = new T.Group(); kait.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(p), 40, .042, 10), this.B.tepi)); const bulat = new T.Mesh(new T.SphereGeometry(.09, 20, 14), this.B.gagang); kait.add(bulat);
    g.add(tali, kait); this.s.add(g); return { g, tali, kait, bt, panjang: -3, vpanjang: 0, sudut: .12, vsudut: 0 };
  }
  pucuk(z = -1.4) { return this.dunia(0, -40, z).y; }

  // Satu kiriman yang digambarkan. maju() mengembalikan 0..1 sesuai byte yang benar-benar sampai.
  angkut({ id, tali, arah, isi, maju, hidup, usai }) {
    const a = { id, tali, arah, maju, hidup, usai, p: arah === 'masuk' ? .5 : 0, tahap: arah === 'masuk' ? 'turun' : 'kait', t: 0 };
    if (arah === 'keluar' && this.utama && !this.utama.dipakai) { a.r = this.utama; this.utama = null; } else { a.r = this.buatRantang(isi); a.r.muncul = arah === 'masuk' ? 1 : 0; }
    a.r.mode = 'kosong'; a.r.angkut = a; this.angkutan.push(a); this.bangun(4000); return a;
  }
  // Kiriman lain untuk tali yang sama menunggu giliran digambar.
  giliran(a) { return this.angkutan.find(x => x.tali === a.tali) === a; }

  bingkai(t) {
    const dt = this.lalu ? Math.min((t - this.lalu) / 1000, .05) : .016; this.lalu = t; this.waktu += dt; let gerak = false;
    const u = this.utama, dasar = this.dunia(this.tata.x * this.w, this.h - this.tata.bawah);
    if (u) {
      const ruang = (this.h - this.tata.bawah - this.tata.atas) / (this.unit * Math.cos(SUDUT)), n = u.susun.length;
      u.jarak = Math.max(.12, Math.min(.62, (ruang - n * .6 - 1.05) / (n + .95)));
      u.buka = u.mode === 'buka' ? 1 : 0; u.muncul = Math.min(1, u.muncul + dt * (tenang.matches ? 20 : 2.6));
      const e = 1 - (1 - u.muncul) ** 3; u.x = halus(u.x ?? dasar.x, dasar.x, 9, dt); u.yy = halus(u.yy ?? dasar.y, dasar.y, 9, dt);
      u.wadah.position.set(u.x, u.yy + this.tarik, 0); u.wadah.scale.setScalar(.6 + .4 * e); u.meja.position.set(u.x, u.yy, 0); u.meja.scale.setScalar(Math.max(.01, e * Math.max(.3, 1 - this.tarik * .3)));
      this.vputar *= Math.exp(-3 * dt); if (!this.pegang) { this.vputar += -this.putar * 5 * dt; } this.putar += this.vputar * dt; u.akar.rotation.y = -.32 + this.putar; u.akar.rotation.z = 0;
      if (!this.pegang) this.tarik = halus(this.tarik, 0, 12, dt);
      gerak = u.maju(dt) || u.muncul < 1 || Math.abs(this.putar) + Math.abs(this.vputar) > .003 || this.pegang || this.tarik > .003;
    }
    this.pamit = this.pamit?.filter(r => { r.pamit -= dt * (tenang.matches ? 20 : 4.5); gerak = true; r.wadah.scale.setScalar(Math.max(.01, r.pamit)); r.meja.scale.setScalar(Math.max(.01, r.pamit)); if (r.pamit <= 0) { this.buang(r); return false; } return true; });
    this.tali.forEach((x, id) => { gerak = this.majuTali(id, x, dt) || gerak; });
    this.gambarLabel?.(); this.r.render(this.s, this.k);
    if (gerak || this.angkutan.length) this.aktifSampai = Math.max(this.aktifSampai, t + 900);
    if (t < this.aktifSampai && !document.hidden) requestAnimationFrame(x => this.bingkai(x)); else this.jalan = false;
  }

  majuTali(id, x, dt) {
    const pucuk = this.pucuk(), a = this.angkutan.find(q => q.tali === id), z = -1.4, tujuanX = this.dunia(x.px, this.h * .4, z).x;
    x.x = halus(x.x, tujuanX, 7, dt); let panjang = x.lepas ? -3 : pucuk - this.dunia(x.px, x.rehat, z).y, kaku = 60, redam = 11, zz = z;
    if (a) {
      const r = a.r, bawah = this.dunia(x.px, this.h - this.tata.bawah, z).y, keluar = pucuk + .6, lewat = dt * 1000 / (tenang.matches ? 500 : LAMA_LEWAT);
      a.t += dt; const asli = a.maju(), hidup = a.hidup();
      if (a.tahap === 'kait') {
        r.buka = 0; r.akar.rotation.y = halus(r.akar.rotation.y, -.32, 6, dt); r.muncul = Math.min(1, r.muncul + dt * 4); r.wadah.scale.setScalar(.6 + .4 * r.muncul); r.meja.scale.setScalar(.6 + .4 * r.muncul);
        r.x = halus(r.x ?? x.x, x.x, 8, dt); r.yy = halus(r.yy ?? bawah, bawah, 8, dt); r.z = halus(r.z ?? 0, z, 8, dt); r.wadah.position.set(r.x, r.yy, r.z); r.meja.position.copy(r.wadah.position);
        panjang = pucuk - (bawah + r.puncak) - .42; kaku = 90; redam = 15;
        if (!hidup) { a.tahap = 'batal'; } else if (a.t > .75 && Math.abs(x.panjang - panjang) < .06 && Math.abs(r.x - x.x) < .05) { a.tahap = 'naik'; a.t = 0; x.vsudut += .5; this.derit?.(); this.denting?.(1); }
        r.maju(dt);
      } else if (a.tahap === 'naik' || a.tahap === 'turun') {
        a.p = Math.max(a.p, Math.min(asli, a.p + lewat)); const q = Math.min(1, a.arah === 'keluar' ? a.p / .5 : (1 - a.p) / .5), lembut = a.arah === 'keluar' ? q : q;
        if (a.arah === 'masuk' && a.r.x === undefined) { a.r.x = x.x; a.r.wadah.scale.setScalar(1); }
        const dasarKait = bawah + (keluar - bawah) * lembut; a.dasar = halus(a.dasar ?? dasarKait, dasarKait, 10, dt);
        const s = Math.sin(x.sudut), c = Math.cos(x.sudut), l = pucuk - a.dasar; r.wadah.position.set(x.x + s * l, pucuk - c * l, z); r.akar.rotation.set(0, -.32 + x.sudut * 1.5, x.sudut); r.meja.position.set(x.x, bawah, z); r.meja.scale.setScalar(Math.max(.01, 1 - (a.dasar - bawah) / 2.2));
        x.panjang = l - r.puncak - .42; x.vpanjang = 0; panjang = null; if (Math.abs(a.dasar - (a.derit ?? 1e9)) > .55) { a.derit = a.dasar; if (q > .02 && q < .98) this.derit?.(); }
        r.buka = 0; r.maju(dt);
        if (!hidup) a.tahap = 'batal';
        else if (a.arah === 'keluar' && a.p >= .5) { this.selesaiAngkut(a, false); }
        else if (a.arah === 'masuk' && a.p >= 1 && Math.abs(a.dasar - bawah) < .03) { x.vsudut += .3; this.mendarat?.(); this.selesaiAngkut(a, true); }
      } else { r.lepasKait = true; r.jatuh = (r.jatuh || 0) + dt * 9; r.wadah.position.y -= r.jatuh * dt; r.wadah.rotation.z += dt * .6; if (r.wadah.position.y < bawah - 1 || r.jatuh > 14) this.selesaiAngkut(a, false); else if (r.wadah.position.y < bawah) { this.denting?.(0); this.selesaiAngkut(a, false); } }
    }
    if (panjang !== null) { x.vpanjang += ((panjang - x.panjang) * kaku - x.vpanjang * redam) * dt; x.panjang += x.vpanjang * dt; }
    const angin = tenang.matches ? 0 : Math.sin(this.waktu * 1.1 + x.px) * .012; x.vsudut += (-(x.sudut - angin) * 14 - x.vsudut * 1.5) * dt; x.sudut += x.vsudut * dt; if (tenang.matches) x.sudut = 0;
    x.g.position.set(x.x, pucuk, zz); x.g.rotation.z = x.sudut; const l = Math.max(.01, x.panjang); x.tali.scale.y = l; x.bt.map.repeat.set(1, l * 2.6); x.bt.map.offset.y = -l * 2.6; x.kait.position.y = -l; x.g.visible = x.panjang > -.6;
    if (x.lepas && x.panjang < -.9 && !a) { this.s.remove(x.g); this.tali.delete(id); }
    return !!a || Math.abs(x.vpanjang) + Math.abs(x.vsudut) > .02 || (panjang !== null && Math.abs(panjang - x.panjang) > .01);
  }
  selesaiAngkut(a, mendarat) {
    this.angkutan = this.angkutan.filter(x => x !== a); const r = a.r; r.angkut = null; r.akar.rotation.set(0, -.32, 0); r.wadah.rotation.z = 0;
    if (mendarat && a.usai?.(true) === 'pakai') { if (this.utama) this.lenyap(this.utama); r.x = r.wadah.position.x; r.yy = r.wadah.position.y; r.muncul = 1; this.utama = r; }
    else { if (!mendarat) a.usai?.(false); if (a.tahap === 'naik') this.buang(r); else this.lenyap(r); }
    this.bangun(4000);
  }
  // Tempat label untuk tiap susun: tepi kanan dan tengah tiap susun, dalam piksel.
  tempatLabel() { const u = this.utama; if (!u) return []; return u.susun.map(s => { const [x, y] = this.layar(new T.Vector3(u.wadah.position.x + 1.2, u.wadah.position.y + s.position.y + .36, 0)); return { kunci: s.kunci, x, y, siap: u.muncul > .6 && Math.abs(u.bukaKini - u.buka) < .25 && s.y < 5 }; }); }
  // Memutar dan menarik rantang dengan jari. Ditarik ke atas berarti mengoper.
  sentuh(px, py) { const u = this.utama; if (!u) return false; const [x, y] = this.layar(new T.Vector3(u.wadah.position.x, u.wadah.position.y + u.puncak / 2, 0)); return Math.abs(px - x) < this.unit * 1.3 && Math.abs(py - y) < (u.puncak / 2 + .3) * this.unit; }
}
