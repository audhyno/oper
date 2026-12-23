// Mak comblang antarperangkat. Server hanya tahu siapa ada di ruang mana dan meneruskan surat perkenalan
// WebRTC. Isi file tidak pernah lewat sini. Antar-instance diteruskan lewat LISTEN/NOTIFY Postgres.
import crypto from 'node:crypto';
import { WebSocketServer } from 'ws';

export const MAKS = 8, HURUF = 'BCDFGHJKMNPQRTVWXYZ2346789', PANJANG_KODE = 6; // tanpa huruf hidup dan yang mirip angka
const BASI = '330 seconds'; // satu sambungan paling lama 300 detik
const JENIS = ['hp', 'tablet', 'laptop'];
const acak = n => crypto.randomBytes(n).toString('base64url');
const sidik = s => crypto.createHash('sha256').update(s).digest('base64url').slice(0, 12);
const teks = (v, n) => String(v ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, n);
export const kodeBaru = () => Array.from({ length: PANJANG_KODE }, () => HURUF[crypto.randomInt(HURUF.length)]).join('');
export class Salah extends Error {}

export function pasangSoket(server, { transaksi, dengar, es = async () => [], tahan = () => {}, jeda = 0, detak = 5000 }) {
  const INSTANSI = crypto.randomUUID().slice(0, 8), wss = new WebSocketServer({ server, maxPayload: 16000 });
  const ruang = new Map(); // kunci -> Map(id -> soket) yang tersambung ke instance ini
  const kirim = (s, m) => { if (s?.readyState === 1) s.send(JSON.stringify(m)); };
  const kabari = (q, m) => q("select pg_notify('oper', $1)", [JSON.stringify({ ...m, asal: INSTANSI })]);
  const lapor = e => { if (!(e instanceof Salah)) console.error(e); };

  const daftar = (q, k) => q(`select id, nama, jenis, sesi from hadir where ruang = $1 and sejak > now() - interval '${BASI}' order by urut`, [k]);
  async function siarHadir(k) {
    if (!ruang.has(k)) return;
    const hadir = await transaksi(q => daftar(q, k));
    ruang.get(k)?.forEach(s => kirim(s, { t: 'hadir', hadir }));
  }
  const kabarHadir = async (q, k) => { await kabari(q, { t: 'h', k }); };

  const segar = dengar(async m => {
    if (m === 'ulang') { for (const k of ruang.keys()) await siarHadir(k); return; }
    if (m.asal === INSTANSI) return;
    if (m.t === 'h') await siarHadir(m.k);
    if (m.t === 'k') ruang.get(m.k)?.forEach(s => kirim(s, { t: 'kode', kode: m.kode }));
    if (m.t === 's') kirim(ruang.get(m.k)?.get(m.ke), { t: 'dari', id: m.id, isi: m.isi });
  }) || (() => {});

  // Menghitung percobaan per alamat per jam. Alamatnya disimpan sebagai sidik, bukan aslinya.
  async function jatah(nama, ip, maks, pesan) {
    const [b] = await transaksi(q => q(`insert into batas values ($1, 1, now() + interval '1 hour') on conflict (kunci) do update set jumlah = case when batas.habis < now() then 1 else batas.jumlah + 1 end, habis = case when batas.habis < now() then excluded.habis else batas.habis end returning jumlah`, [`${nama}:${sidik(ip)}`]));
    if (b.jumlah > maks) throw new Salah(pesan);
  }
  async function pasangKode(q, k) {
    for (let i = 0; i < 20; i++) {
      const kode = kodeBaru();
      if ((await q('select 1 from ruang where kode = $1', [kode])).length) continue;
      await q('update ruang set kode = $2, kode_lahir = now() where kunci = $1', [k, kode]);
      return kode;
    }
    throw new Error('Tidak menemukan kode kosong');
  }

  async function masuk(s, m) {
    const rahasia = String(m.rahasia || ''), nama = teks(m.nama, 24) || 'Perangkat', jenis = JENIS.includes(m.jenis) ? m.jenis : 'laptop', sesi = teks(m.sesi, 16);
    if (!/^[\w-]{22,64}$/.test(rahasia)) throw new Salah('Halaman ini perlu dimuat ulang.');
    const id = sidik(rahasia), samb = acak(9);
    let kunci = String(m.kunci || ''), kode = teks(m.kode, 12).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (kode) {
      const [r] = await transaksi(q => q("select kunci from ruang where kode = $1 and dipakai > now() - interval '1 day'", [kode]));
      if (!r) {
        await jatah('salah', s.ip, 40, 'Terlalu banyak kode salah dari jaringan ini. Coba lagi satu jam lagi.');
        throw Object.assign(new Salah('Kode ini tidak ditemukan. Cocokkan lagi dengan yang tampil di perangkat satunya.'), { hilang: true });
      }
      kunci = r.kunci;
    } else if (!/^[\w-]{22}$/.test(kunci)) throw new Salah('Halaman ini perlu dimuat ulang.');

    const hadir = await transaksi(async q => {
      let [r] = await q("select kode, kode_lahir < now() - interval '1 hour' as tua from ruang where kunci = $1 for update", [kunci]);
      if (!r) {
        await q("delete from ruang where dipakai < now() - interval '60 days'"); await q('delete from batas where habis < now()');
        await q('insert into ruang (kunci, kode) values ($1, $2) on conflict do nothing', [kunci, '~' + acak(8)]);
        r = { kode: await pasangKode(q, kunci) };
      }
      await q(`delete from hadir where ruang = $1 and sejak < now() - interval '${BASI}'`, [kunci]);
      const lain = (await q('select id from hadir where ruang = $1 and id <> $2', [kunci, id])).length;
      if (lain >= MAKS) throw new Salah(`Ruang ini sudah berisi ${MAKS} perangkat.`);
      if (r.tua && !lain) r.kode = await pasangKode(q, kunci); // kode lama jangan bisa dipakai selamanya
      kode = r.kode;
      await q('update ruang set dipakai = now() where kunci = $1', [kunci]);
      await q('insert into hadir (ruang, id, samb, sesi, nama, jenis) values ($1, $2, $3, $4, $5, $6) on conflict (ruang, id) do update set samb = excluded.samb, sesi = excluded.sesi, nama = excluded.nama, jenis = excluded.jenis, sejak = now()', [kunci, id, samb, sesi, nama, jenis]);
      await kabarHadir(q, kunci);
      return daftar(q, kunci);
    });
    Object.assign(s, { kunci, id, samb });
    if (s.readyState !== 1) return putus(s);
    let l = ruang.get(kunci); if (!l) ruang.set(kunci, l = new Map());
    const lama = l.get(id); l.set(id, s);
    if (lama && lama !== s) { lama.digantikan = true; lama.close(4000); }
    kirim(s, { t: 'siap', id, kunci, kode, hadir, es: await es() });
    l.forEach(x => x !== s && kirim(x, { t: 'hadir', hadir }));
  }

  async function putus(s) {
    if (!s.id) return;
    const l = ruang.get(s.kunci);
    if (l?.get(s.id) === s) { l.delete(s.id); if (!l.size) ruang.delete(s.kunci); }
    await transaksi(async q => { if ((await q('delete from hadir where ruang = $1 and id = $2 and samb = $3 returning id', [s.kunci, s.id, s.samb])).length) await kabarHadir(q, s.kunci); });
    await siarHadir(s.kunci);
  }

  const aksi = {
    async ke(s, m) {
      const tujuan = String(m.id || ''), isi = m.isi;
      if (!isi || typeof isi !== 'object' || Buffer.byteLength(JSON.stringify(isi)) > 7000) return;
      const x = ruang.get(s.kunci)?.get(tujuan);
      if (x) return kirim(x, { t: 'dari', id: s.id, isi });
      await transaksi(q => kabari(q, { t: 's', k: s.kunci, ke: tujuan, id: s.id, isi }));
    },
    async nama(s, m) {
      const nama = teks(m.nama, 24); if (!nama) return;
      await transaksi(async q => { await q('update hadir set nama = $3 where ruang = $1 and id = $2', [s.kunci, s.id, nama]); await kabarHadir(q, s.kunci); });
      await siarHadir(s.kunci);
    },
    async ganti(s) {
      const kode = await transaksi(async q => { await q('select 1 from ruang where kunci = $1 for update', [s.kunci]); const k = await pasangKode(q, s.kunci); await kabari(q, { t: 'k', k: s.kunci, kode: k }); return k; });
      ruang.get(s.kunci)?.forEach(x => kirim(x, { t: 'kode', kode }));
    }
  };

  // Perangkat yang hilang mendadak tidak dilaporkan Vercel, jadi ditanya berkala.
  let lalu = Date.now();
  const jam = setInterval(() => {
    const now = Date.now(), tersendat = now - lalu > detak * 2; lalu = now;
    wss.clients.forEach(s => { if (tersendat) s.hidup = now; if (now - s.hidup > detak * 3) s.terminate(); else s.ping(); });
  }, detak).unref();
  wss.on('close', () => clearInterval(jam));

  wss.on('connection', (s, req) => {
    segar(); s.hidup = Date.now(); s.on('pong', () => { s.hidup = Date.now(); });
    s.ip = String(req.headers['x-real-ip'] || req.socket.remoteAddress || 'lokal'); s.jatah = 120; s.waktu = Date.now();
    let antrean = Promise.resolve();
    s.on('error', () => {});
    s.on('message', data => {
      const now = s.hidup = Date.now(); s.jatah = Math.min(120, s.jatah + (now - s.waktu) * .03); s.waktu = now;
      if (--s.jatah < 0) return;
      let m; try { m = JSON.parse(data); } catch { return; }
      if (m?.t === 'p') { segar(); return kirim(s, { t: 'p' }); }
      antrean = antrean.then(async () => {
        try {
          if (m?.t === 'masuk') { if (!s.id) await masuk(s, m); }
          else if (s.id && Object.hasOwn(aksi, m?.t)) await aksi[m.t](s, m);
        } catch (e) { lapor(e); kirim(s, { t: 'galat', pesan: e instanceof Salah ? e.message : 'Server bermasalah. Coba lagi sebentar.', gagalMasuk: !s.id, sementara: !(e instanceof Salah), hilang: !!e.hilang }); }
      });
    });
    tahan(new Promise(beres => { s.on('close', () => { antrean = antrean.then(() => putus(s)).catch(lapor).then(async () => {
      if (jeda && !wss.clients.size) await new Promise(ok => setTimeout(ok, jeda)); // beri waktu sambungan database tertutup
    }).finally(beres); }); }));
  });
  return wss;
}
