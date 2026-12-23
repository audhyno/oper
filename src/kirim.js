// Mesin pengiriman. Pengirim menawarkan daftar isi, penerima menjawab mau mulai dari byte ke berapa.
// Aturan yang sama dipakai untuk mulai dan untuk melanjutkan setelah sambungan putus.
import { bukaWadah, cukup } from './simpan.js';

const KEPALA = 16, IRIS = 4 << 20, JENDELA = 16 << 20, PENUH = 8 << 20, SEKALI = 150;
export const HIDUP = ['tunggu', 'antre', 'jalan', 'jeda'];
const angkaAcak = () => crypto.getRandomValues(new Uint32Array(1))[0];
// Nama dari perangkat lain tidak dipercaya: buang jalur, huruf tak terlihat, dan pembalik arah tulisan.
export const namaAman = v => String(v ?? '').replace(/[\p{C}\u2028\u2029]/gu, '').replace(/[\\/:*?"<>|]/g, '_').replace(/^\.+/, '').trim().slice(0, 180) || 'file';
export const jalurAman = v => String(v ?? '').split('/').filter(x => x && x !== '.' && x !== '..').map(namaAman).slice(-20).join('/');

export class Mesin extends EventTarget {
  constructor() { super(); this.semua = []; this.rekan = new Map(); }
  sebar(jenis, k) { this.dispatchEvent(Object.assign(new Event(jenis), { k })); }
  cari(rekan, no, arah) { return this.semua.find(k => k.no === no && k.rekanId === rekan.id && k.arah === arah); }
  sibuk() { return this.semua.some(k => HIDUP.includes(k.status)); }

  pasang(r) {
    this.rekan.set(r.id, r);
    r.addEventListener('keadaan', () => { if (r.keadaan === 'siap') { r.kirim({ t: 'halo', sesi: this.sesi }); this.lanjut(r); } });
    r.addEventListener('lepas', () => { for (const k of this.semua) if (k.rekanId === r.id && HIDUP.includes(k.status)) { k.giliran = 0; if (k.status === 'jalan') this.ubah(k, 'jeda'); } });
    r.addEventListener('pesan', e => this.pesan(r, e.detail));
    r.addEventListener('data', e => this.data(r, e.detail));
  }
  copot(r) { this.rekan.delete(r.id); }
  ubah(k, status, pesan) {
    if (!HIDUP.includes(k.status)) return;
    k.status = status; if (pesan) k.pesan = pesan; k.laju = 0; k.contoh = null; if (!HIDUP.includes(status)) k.usai = Date.now();
    this.sebar('ubah', k); if (status === 'selesai') this.sebar('selesai', k);
  }

  // Mengantrekan kiriman ke satu perangkat. isi: [{ file, jalur }] atau teks.
  kirimFile(r, isi) {
    return this.tambah(r, { files: isi.map(({ file, jalur }) => ({ file, jalur: jalur || file.name, nama: file.name, ukuran: file.size, jenis: file.type, ubah: file.lastModified })) });
  }
  kirimTeks(r, teks) { return this.tambah(r, { teks, files: [] }); }
  tambah(r, x) {
    const k = { no: angkaAcak(), arah: 'keluar', rekanId: r.id, rekanNama: r.nama, status: 'antre', sampai: 0, mulai: Date.now(), ...x };
    k.total = k.files.reduce((n, f) => n + f.ukuran, 0); this.semua.push(k); this.sebar('baru', k); this.lanjut(r); return k;
  }
  lanjut(r) {
    if (r.keadaan !== 'siap') return;
    const k = this.semua.find(x => x.rekanId === r.id && x.arah === 'keluar' && HIDUP.includes(x.status)); if (!k || k.giliran) return;
    k.giliran = angkaAcak() + 1;
    if (k.teks != null) return r.kirim({ t: 'teks', no: k.no, isi: k.teks });
    for (let i = 0; i < k.files.length; i += SEKALI) r.kirim({ t: 'tawar', no: k.no, n: k.files.length, total: k.total, i, isi: k.files.slice(i, i + SEKALI).map(f => [f.jalur, f.ukuran, f.jenis, f.ubah]) });
  }

  pesan(r, m) {
    if (m.t === 'halo') {
      if (r.sesiMesin && r.sesiMesin !== m.sesi) for (const k of this.semua) if (k.rekanId === r.id && k.arah === 'masuk' && HIDUP.includes(k.status)) { this.buang(k); this.ubah(k, 'gagal', 'Halaman pengirim dimuat ulang. Minta dikirim lagi.'); }
      r.sesiMesin = m.sesi; return;
    }
    if (m.t === 'teks' && typeof m.isi === 'string') {
      r.kirim({ t: 'beres', no: m.no }); if (this.cari(r, m.no, 'masuk')) return;
      const k = { no: m.no, arah: 'masuk', rekanId: r.id, rekanNama: r.nama, status: 'jalan', teks: m.isi.slice(0, 200000), files: [], total: 0, sampai: 0, mulai: Date.now() };
      this.semua.push(k); this.sebar('baru', k); this.ubah(k, 'selesai'); return;
    }
    if (m.t === 'tawar') return this.ditawari(r, m);
    if (m.t === 'batal') { for (const arah of ['masuk', 'keluar']) { const k = this.cari(r, m.no, arah); if (k && HIDUP.includes(k.status)) { this.buang(k); k.giliran = 0; this.ubah(k, m.gagal ? 'gagal' : 'batal', m.gagal ? String(m.gagal).slice(0, 160) : 'Dibatalkan dari sana.'); } } this.lanjut(r); return; }
    const k = this.cari(r, m.no, 'keluar'); if (!k || !HIDUP.includes(k.status)) return;
    if (m.t === 'mau' && Number.isInteger(m.i) && m.i >= 0 && m.i <= k.files.length && m.dari >= 0) { this.ubah(k, 'jalan'); this.alir(r, k, m.i, m.dari); }
    if (m.t === 'sampai' && m.b <= k.total) { k.sampai = m.b; this.hitungLaju(k); k.bangunkan?.(); this.sebar('maju', k); }
    if (m.t === 'beres') { k.sampai = k.total; k.giliran = 0; this.ubah(k, 'selesai'); k.files.forEach(f => { f.file = null; }); this.lanjut(r); }
  }

  // Sisi pengirim: potong file, dorong selama saluran dan penerima masih sanggup.
  async alir(r, k, i, dari) {
    const giliran = k.giliran = angkaAcak() + 1, saluran = r.data, besar = Math.min(r.pc?.sctp?.maxMessageSize || 65536, 262144) - KEPALA;
    const boleh = () => k.giliran === giliran && k.status === 'jalan' && saluran.readyState === 'open';
    let kirim = k.files.slice(0, i).reduce((n, f) => n + f.ukuran, 0) + dari; k.sampai = Math.max(k.sampai, 0);
    const lega = () => new Promise(ok => { const jam = setTimeout(ok, 1000); k.bangunkan = saluran.onbufferedamountlow = () => { clearTimeout(jam); ok(); }; });
    for (; i < k.files.length; i++, dari = 0) {
      const f = k.files[i];
      while (dari < f.ukuran) {
        let blok; try { blok = await f.file.slice(dari, dari + IRIS).arrayBuffer(); if (!blok.byteLength) throw new Error('kosong'); } catch { if (boleh()) this.batal(k, `File "${f.nama}" tidak bisa dibaca. Mungkin sudah dipindah atau dihapus.`); return; }
        for (let p = 0; p < blok.byteLength; p += besar) {
          while (boleh() && (saluran.bufferedAmount > PENUH || kirim - k.sampai > JENDELA)) await lega();
          if (!boleh()) return;
          const n = Math.min(besar, blok.byteLength - p), b = new Uint8Array(KEPALA + n), v = new DataView(b.buffer);
          v.setUint32(0, k.no); v.setUint32(4, i); v.setFloat64(8, dari + p); b.set(new Uint8Array(blok, p, n), KEPALA);
          try { saluran.send(b); } catch { p -= besar; await lega(); continue; }
          kirim += n;
        }
        dari += blok.byteLength;
      }
    }
  }

  // Sisi penerima.
  async ditawari(r, m) {
    let k = this.cari(r, m.no, 'masuk');
    if (!k) {
      if (!Number.isInteger(m.n) || m.n < 1 || m.n > 20000 || !(m.total >= 0)) return;
      k = { no: m.no, arah: 'masuk', rekanId: r.id, rekanNama: r.nama, status: 'tunggu', files: Array(m.n).fill(null), total: 0, sampai: 0, i: 0, terima: 0, mulai: Date.now() }; this.semua.push(k);
    } else if (!HIDUP.includes(k.status)) { r.kirim(k.status === 'selesai' ? { t: 'beres', no: k.no } : { t: 'batal', no: k.no }); return; }
    if (!k.lengkap) {
      if (!Array.isArray(m.isi) || !Number.isInteger(m.i) || m.i < 0) return;
      m.isi.forEach(([jalur, ukuran, jenis, ubah], j) => { if (m.i + j < k.files.length && Number.isSafeInteger(ukuran) && ukuran >= 0) { const aman = jalurAman(jalur) || 'file'; k.files[m.i + j] = { jalur: aman, nama: aman.split('/').pop(), ukuran, jenis: String(jenis || '').slice(0, 100), ubah: Number(ubah) || Date.now(), tulis: 0 }; } });
      if (k.files.some(f => !f)) return;
      k.lengkap = true; k.total = k.files.reduce((n, f) => n + f.ukuran, 0); this.sebar('baru', k);
      if (!await cukup(k.total)) return this.batal(k, 'Ruang simpan di perangkat tujuan tidak cukup.');
    } else if (m.i !== 0) return; // tawaran ulang: cukup dijawab sekali
    if (!HIDUP.includes(k.status) || r.keadaan !== 'siap') return;
    this.ubah(k, 'jalan'); this.lewatiKosong(k); r.kirim({ t: 'mau', no: k.no, i: k.i, dari: k.terima }); this.majuFile(r, k);
  }
  data(r, buf) {
    if (!(buf instanceof ArrayBuffer) || buf.byteLength <= KEPALA) return;
    const v = new DataView(buf), k = this.cari(r, v.getUint32(0), 'masuk'); if (!k || k.status !== 'jalan') return;
    const i = v.getUint32(4), di = v.getFloat64(8), f = k.files[i], isi = new Uint8Array(buf, KEPALA);
    if (i !== k.i || di !== k.terima || k.terima + isi.length > f.ukuran) return; // potongan basi
    k.terima += isi.length; this.tulis(r, k, f, isi);
    if (k.terima === f.ukuran) { k.i++; k.terima = 0; this.lewatiKosong(k); }
  }
  // Wadah dibuka tanpa menahan data berikutnya; potongan yang datang lebih dulu diantre.
  tulis(r, k, f, isi) {
    f.jadi ||= bukaWadah(`${k.no}-${k.files.indexOf(f)}`, f.ukuran, {
      onTulis: n => { f.tulis += n; k.sampai += n; this.hitungLaju(k); this.lapor(r, k); this.sebar('maju', k); if (f.tulis === f.ukuran) this.tutupFile(r, k, f); },
      onGalat: m => this.batal(k, m.penuh ? 'Ruang simpan di perangkat tujuan penuh.' : 'Perangkat tujuan gagal menyimpan file.')
    }).then(w => { f.wadah = w; return w; });
    if (f.wadah) f.wadah.tulis(isi); else f.jadi.then(w => w.tulis(isi));
  }
  async tutupFile(r, k, f) {
    const b = await f.wadah.selesai(); if (!HIDUP.includes(k.status)) return f.wadah.hapus();
    f.hasil = new File([b], f.nama, { type: f.jenis, lastModified: f.ubah }); this.sebar('file', k); this.majuFile(r, k);
  }
  // File kosong tidak pernah punya potongan data, jadi dilewati di sini.
  lewatiKosong(k) { while (k.i < k.files.length && !k.files[k.i].ukuran) { const f = k.files[k.i++]; f.hasil = new File([], f.nama, { type: f.jenis, lastModified: f.ubah }); } }
  majuFile(r, k) {
    if (k.files.every(f => f.hasil) && HIDUP.includes(k.status)) { k.sampai = k.total; this.rekan.get(r.id)?.kirim({ t: 'beres', no: k.no }); this.ubah(k, 'selesai'); }
  }
  lapor(r, k) { const now = performance.now(); if (k.sampai < k.total && k.sampai - (k.dilapor || 0) < 1 << 20 && now - (k.jamLapor || 0) < 100) return; k.dilapor = k.sampai; k.jamLapor = now; this.rekan.get(r.id)?.kirim({ t: 'sampai', no: k.no, b: k.sampai }); }

  hitungLaju(k) {
    const now = performance.now(), c = k.contoh ||= [[now, k.sampai]]; if (now - c.at(-1)[0] > 200) c.push([now, k.sampai]); while (c.length > 2 && now - c[0][0] > 4000) c.shift();
    const dt = now - c[0][0]; if (dt > 400) k.laju = (k.sampai - c[0][1]) / dt * 1000;
  }
  buang(k) { if (k.arah === 'masuk') k.files.forEach(f => { if (f && !f.hasil) f.wadah?.hapus(); }); }
  batal(k, gagal) {
    if (!HIDUP.includes(k.status)) return;
    this.buang(k); k.giliran = 0; const r = this.rekan.get(k.rekanId); r?.kirim({ t: 'batal', no: k.no, gagal }); this.ubah(k, gagal ? 'gagal' : 'batal', gagal || 'Dibatalkan.'); if (r) this.lanjut(r);
  }
  hapus(k) { this.batal(k); k.files.forEach(f => f?.wadah?.hapus()); this.semua = this.semua.filter(x => x !== k); this.sebar('hapus', k); }
}
