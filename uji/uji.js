// Uji server perkenalan: masuk ruang, meneruskan surat, kode, dan dua instance server yang berbagi database.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import crypto from 'node:crypto';
import WebSocket from 'ws';
import { buatGudang, buatServer } from './lokal.js';

let gudang, a, b; const acak = n => crypto.randomBytes(n).toString('base64url');
before(async () => { gudang = await buatGudang(); a = await buatServer(gudang); b = await buatServer(gudang); });
after(async () => { a.tutup(); b.tutup(); await new Promise(ok => setTimeout(ok, 400)); await gudang.db.close(); });

async function sambung(server, isi) {
  const s = new WebSocket(`ws://127.0.0.1:${server.port}/api/ws`), kotak = [], tunggu = [];
  s.on('message', d => { const m = JSON.parse(d); kotak.push(m); tunggu.splice(0).forEach(f => f()); }); await new Promise(ok => s.on('open', ok));
  const x = { s, kirim: m => s.send(JSON.stringify(m)), rahasia: isi.rahasia || acak(18), kotak,
    async dapat(cocok, ms = 3000) { const f = typeof cocok === 'string' ? m => m.t === cocok : cocok, t = Date.now(); for (;;) { const i = kotak.findIndex(f); if (i >= 0) return kotak.splice(i, 1)[0]; if (Date.now() - t > ms) throw new Error(`Tidak datang: ${cocok}`); await Promise.race([new Promise(ok => tunggu.push(ok)), new Promise(ok => setTimeout(ok, 100))]); } } };
  x.kirim({ t: 'masuk', nama: 'Uji', jenis: 'hp', sesi: acak(6), rahasia: x.rahasia, ...isi }); return x;
}
const berdua = m => m.t === 'hadir' && m.hadir.length === 2;

test('dua perangkat bertemu lewat kode, walau di instance server berbeda', async () => {
  const kunci = acak(16), l = await sambung(a, { kunci, nama: 'Laptop' }), s1 = await l.dapat('siap'); assert.match(s1.kode, /^[BCDFGHJKMNPQRTVWXYZ2346789]{6}$/); assert.equal(s1.kunci, kunci);
  const h = await sambung(b, { kode: ` ${s1.kode.toLowerCase().slice(0, 3)} ${s1.kode.slice(3)}`, nama: 'HP' }), s2 = await h.dapat('siap'); assert.equal(s2.kunci, kunci); assert.equal(s2.hadir.length, 2);
  const d = await l.dapat(berdua); assert.deepEqual(d.hadir.map(x => x.nama), ['Laptop', 'HP']);
  l.kirim({ t: 'ke', id: s2.id, isi: { halo: 1 } }); assert.deepEqual(await h.dapat('dari'), { t: 'dari', id: s1.id, isi: { halo: 1 } });
  h.kirim({ t: 'ke', id: s1.id, isi: { halo: 2 } }); assert.deepEqual((await l.dapat('dari')).isi, { halo: 2 });
  h.kirim({ t: 'nama', nama: 'HP <b>Baru</b>\u202e' }); assert.equal((await l.dapat(berdua)).hadir[1].nama, 'HP <b>Baru</b>');
  h.s.close(); assert.equal((await l.dapat(m => m.t === 'hadir' && m.hadir.length === 1)).hadir[0].id, s1.id); l.s.close();
});
test('kode salah ditolak dan kode lama mati setelah diganti', async () => {
  const x = await sambung(a, { kode: 'ZZZZZZ' }), g = await x.dapat('galat'); assert.ok(g.gagalMasuk && g.hilang); x.s.close();
  const l = await sambung(a, { kunci: acak(16) }), s = await l.dapat('siap'); l.kirim({ t: 'ganti' }); const k = await l.dapat('kode'); assert.notEqual(k.kode, s.kode);
  const y = await sambung(b, { kode: s.kode }); assert.ok((await y.dapat('galat')).hilang); const z = await sambung(b, { kode: k.kode }); assert.equal((await z.dapat('siap')).kunci, s.kunci); for (const q of [l, y, z]) q.s.close();
});
test('tebakan kode dibatasi', async () => {
  let g; for (let i = 0; i < 60 && !/Terlalu banyak/.test(g?.pesan); i++) { const x = await sambung(a, { kode: 'ZZZZZ' + 'BCDF'[i % 4] }); g = await x.dapat('galat'); x.s.close(); } assert.match(g.pesan, /Terlalu banyak/); await gudang.db.query('delete from batas');
});
test('sambung ulang tidak menggandakan perangkat, dan tab kembar menggantikan yang lama', async () => {
  const kunci = acak(16), rahasia = acak(18), x = await sambung(a, { kunci, rahasia }), s = await x.dapat('siap'), tutup = new Promise(ok => x.s.on('close', ok));
  const y = await sambung(a, { kunci, rahasia }), s2 = await y.dapat('siap'); assert.equal(s2.id, s.id); assert.equal(s2.hadir.length, 1); assert.equal(await tutup, 4000);
  await new Promise(ok => setTimeout(ok, 200)); const z = await sambung(b, { kunci }); assert.equal((await z.dapat('siap')).hadir.length, 2); y.s.close(); z.s.close();
});
test('ruang penuh, surat raksasa, dan rahasia palsu ditolak', async () => {
  const kunci = acak(16), semua = []; for (let i = 0; i < 8; i++) { const x = await sambung(i % 2 ? a : b, { kunci }); x.siap = await x.dapat('siap'); semua.push(x); }
  const lebih = await sambung(a, { kunci }); assert.match((await lebih.dapat('galat')).pesan, /8 perangkat/);
  semua[0].kirim({ t: 'ke', id: semua[1].siap.id, isi: { x: 'y'.repeat(7500) } }); await assert.rejects(semua[1].dapat('dari', 500));
  const palsu = await sambung(a, { kunci, rahasia: 'pendek' }); assert.ok((await palsu.dapat('galat')).gagalMasuk); for (const x of [...semua, lebih, palsu]) x.s.close();
});
