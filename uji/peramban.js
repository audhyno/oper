// Uji dari ujung ke ujung di Chrome: beberapa perangkat sungguhan saling mengirim lewat WebRTC.
// Jalankan semua: node uji/peramban.js   Satu saja: node uji/peramban.js putus
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { buatGudang, buatServer } from './lokal.js';

const pilih = process.argv.slice(2), gudang = await buatGudang(), server = await buatServer(gudang), U = `http://localhost:${server.port}/`;
const peramban = await chromium.launch({ channel: 'chrome' }), galat = [];
const tidur = ms => new Promise(ok => setTimeout(ok, ms)), sidik = b => crypto.createHash('sha256').update(b).digest('hex');
async function tunggu(p, fn, arg, ms = 25000) { const t = Date.now(); for (;;) { if (await p.evaluate(fn, arg)) return; if (Date.now() - t > ms) throw new Error(`Lewat waktu: ${fn}`); await tidur(60); } }
async function buka(url = U, o = {}) { const c = await peramban.newContext({ viewport: { width: 900, height: 700 }, acceptDownloads: true, ...o }), p = await c.newPage(); p.on('pageerror', e => galat.push(e.stack)); await p.goto(url); return p; }
async function pasangan() { const a = await buka(); await tunggu(a, () => window.oper?.aku.kode); const k = await a.evaluate(() => oper.aku.kode), b = await buka(U + k); for (const p of [a, b]) await tunggu(p, () => [...oper.rekan.values()].some(r => r.keadaan === 'siap')); return [a, b, k]; }
const oper = async (p, isi) => { await p.setInputFiles('#iFile', isi); await p.locator('#bOper').click(); };
const F = (name, isi, mimeType = 'application/octet-stream') => ({ name, mimeType, buffer: isi });
const hasil = p => p.evaluate(async () => { const k = oper.mesin.semua.filter(x => x.arah === 'masuk').at(-1); return Promise.all(k.files.map(async f => [f.jalur, f.hasil?.size, [...new Uint8Array(await crypto.subtle.digest('SHA-256', await f.hasil.arrayBuffer()))].map(x => x.toString(16).padStart(2, '0')).join('')])); });
const beres = p => tunggu(p, () => oper.mesin.semua.length && oper.mesin.semua.at(-1).status === 'selesai');

const UJI = {
  async 'isi utuh, termasuk file kosong, file besar, dan nama aneh'() {
    const [a, b] = await pasangan(), isi = [F('kecil.txt', Buffer.from('halo')), F('kosong.txt', Buffer.alloc(0)), F('besar.bin', crypto.randomBytes(5.5e6)), F('kosong2.txt', Buffer.alloc(0)), F('<img src=x onerror=alert(1)>.png', crypto.randomBytes(70001), 'image/png'), F('akhir kosong', Buffer.alloc(0))];
    await oper(a, isi); await beres(a); await beres(b); const h = await hasil(b); assert.deepEqual(h.map(x => x[2]), isi.map(x => sidik(x.buffer))); assert.equal(h[4][0], '_img src=x onerror=alert(1)_.png');
    assert.equal(await b.locator('img').count(), 0); await tidur(2600); const [d] = await Promise.all([b.waitForEvent('download'), b.locator('#tombol .utama').click()]); assert.match(d.suggestedFilename(), /^Oper dari .*\.zip$/); const z = fs.readFileSync(await d.path()); assert.equal(z.readUInt32LE(0), 0x04034b50); assert.ok(z.length > 5.57e6);
  },
  async 'folder dikirim dengan susunannya'() {
    const [a, b] = await pasangan(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oper-')); fs.mkdirSync(path.join(dir, 'album/dalam'), { recursive: true }); fs.writeFileSync(path.join(dir, 'album/satu.txt'), 'satu'); fs.writeFileSync(path.join(dir, 'album/dalam/dua.txt'), 'dua');
    await a.setInputFiles('#iFolder', path.join(dir, 'album')); await a.locator('#bOper').click(); await beres(b); assert.deepEqual((await hasil(b)).map(x => x[0]).sort(), ['album/dalam/dua.txt', 'album/satu.txt']); fs.rmSync(dir, { recursive: true });
  },
  async 'putus di tengah jalan lalu lanjut dari byte terakhir'() {
    const [a, b] = await pasangan(), isi = crypto.randomBytes(9e6); await oper(a, [F('film.bin', isi)]); await tunggu(b, () => oper.mesin.semua[0]?.sampai > 1e6);
    const lalu = await b.evaluate(() => { const r = [...oper.rekan.values()][0]; window.tawar = []; oper.mesin.addEventListener('ubah', e => tawar.push([e.k.status, e.k.sampai])); r.pc.close(); r.lepas(); return oper.mesin.semua[0].sampai; });
    await beres(b); await beres(a); assert.equal((await hasil(b))[0][2], sidik(isi)); const t = await b.evaluate(() => tawar); assert.equal(t[0][0], 'jeda'); assert.ok(t.find(x => x[0] === 'jalan')[1] >= lalu);
  },
  async 'dibatalkan dari kedua sisi, lalu kiriman berikutnya tetap jalan'() {
    const [a, b] = await pasangan(), besar = Buffer.alloc(2e7, 3); await oper(a, [F('x.bin', besar)]); await tunggu(b, () => oper.mesin.semua[0]?.sampai > 0); await b.evaluate(() => oper.mesin.batal(oper.mesin.semua[0])); await tunggu(a, () => oper.mesin.semua[0].status === 'batal');
    await oper(a, [F('y.bin', besar)]); await tunggu(b, () => oper.mesin.semua[1]?.sampai > 0); await a.evaluate(() => oper.mesin.batal(oper.mesin.semua[1])); await tunggu(b, () => oper.mesin.semua[1].status === 'batal');
    await oper(a, [F('z.txt', Buffer.from('tetap jalan'))]); await beres(b); assert.equal((await hasil(b))[0][2], sidik('tetap jalan'));
  },
  async 'dua arah sekaligus dan teks'() {
    const [a, b] = await pasangan(), x = crypto.randomBytes(3e6), y = crypto.randomBytes(3e6); await Promise.all([oper(a, [F('a.bin', x)]), oper(b, [F('b.bin', y)])]);
    for (const p of [a, b]) await tunggu(p, () => oper.mesin.semua.length === 2 && oper.mesin.semua.every(k => k.status === 'selesai')); assert.equal((await hasil(b))[0][2], sidik(x)); assert.equal((await hasil(a))[0][2], sidik(y));
    await a.evaluate(() => { const r = [...oper.rekan.values()][0]; oper.mesin.kirimTeks(r, 'https://contoh.id/halo?a=1'); }); await b.locator('#dBaca a').waitFor(); assert.equal(await b.locator('#dBaca a').getAttribute('href'), 'https://contoh.id/halo?a=1'); await b.keyboard.press('Escape');
    await a.evaluate(() => { const r = [...oper.rekan.values()][0]; oper.mesin.kirimTeks(r, 'javascript:alert(1)'); }); await tunggu(b, () => document.querySelector('#isiBaca').textContent.startsWith('javascript')); assert.equal(await b.locator('#dBaca a').count(), 0);
  },
  async 'tiga perangkat, oper ke semua'() {
    const [a, b, k] = await pasangan(), c = await buka(U + k); await tunggu(a, () => [...oper.rekan.values()].filter(r => r.keadaan === 'siap').length === 2); await tunggu(c, () => [...oper.rekan.values()].filter(r => r.keadaan === 'siap').length === 2);
    const isi = crypto.randomBytes(4e5); await oper(a, [F('bersama.bin', isi)]); for (const p of [b, c]) { await beres(p); assert.equal((await hasil(p))[0][2], sidik(isi)); }
  },
  async 'pengirim memuat ulang halaman: penerima diberi tahu, lalu tersambung lagi'() {
    const [a, b] = await pasangan(); a.on('dialog', d => d.accept()); await oper(a, [F('x.bin', Buffer.alloc(2e7, 3))]); await tunggu(b, () => oper.mesin.semua[0]?.sampai > 0); await a.reload(); await tunggu(b, () => oper.mesin.semua[0].status === 'gagal');
    await tunggu(a, () => [...oper.rekan.values()].some(r => r.keadaan === 'siap')); assert.equal(await b.evaluate(() => oper.rekan.size), 1); await oper(a, [F('z.txt', Buffer.from('lagi'))]); await beres(b); assert.equal((await hasil(b))[0][2], sidik('lagi'));
  },
  async 'server perkenalan hilang: kiriman tetap jalan, lalu server tersambung lagi'() {
    const [a, b] = await pasangan(); for (const p of [a, b]) await p.evaluate(() => { const j = oper.jaring; window.asli = j.sambung; j.sambung = () => {}; j.s.close(); }); await tunggu(a, () => !oper.jaring.siap);
    const isi = crypto.randomBytes(6e5); await oper(a, [F('langsung.bin', isi)]); await beres(b); assert.equal((await hasil(b))[0][2], sidik(isi));
    for (const p of [a, b]) await p.evaluate(() => { const j = oper.jaring; j.sambung = asli; j.mulai(); }); for (const p of [a, b]) await tunggu(p, () => oper.jaring.siap && oper.rekan.size === 1 && [...oper.rekan.values()][0].keadaan === 'siap');
  },
  async 'kode salah memberi pesan dan ruang sendiri tetap hidup'() {
    const a = await buka(); await tunggu(a, () => window.oper?.aku.kode); const k = await a.evaluate(() => oper.aku.kunci); await a.fill('#iKode', 'zzz zzz'); await a.click('#fKode button'); await tunggu(a, () => /tidak ditemukan/.test(document.querySelector('#gKode').textContent)); await tunggu(a, () => oper.jaring.siap); assert.equal(await a.evaluate(() => oper.aku.kunci), k);
    const b = await buka(); await tunggu(b, () => window.oper?.aku.kode); await b.fill('#iKode', (await a.evaluate(() => oper.aku.kode)).toLowerCase()); await b.click('#fKode button'); await tunggu(a, () => [...oper.rekan.values()].some(r => r.keadaan === 'siap'));
  },
  async 'ruang yang diingat tersambung lagi di tab baru'() {
    const [a, b] = await pasangan(); for (const p of [a, b]) { await p.click('#bAtur'); await p.locator('#sIngat').check(); await p.keyboard.press('Escape'); }
    const c1 = a.context(), c2 = b.context(); await a.close(); await b.close(); const p1 = await c1.newPage(), p2 = await c2.newPage(); await Promise.all([p1.goto(U), p2.goto(U)]); for (const p of [p1, p2]) await tunggu(p, () => window.oper && [...oper.rekan.values()].some(r => r.keadaan === 'siap'));
  },
  async 'file dari menu Bagikan Android masuk ke rantang'() {
    const a = await buka(); await a.evaluate(() => navigator.serviceWorker.ready.then(() => navigator.serviceWorker.controller || new Promise(ok => { navigator.serviceWorker.oncontrollerchange = ok; })));
    await Promise.all([a.waitForNavigation(), a.evaluate(() => { const f = document.createElement('form'), i = document.createElement('input'), d = new DataTransfer(); f.method = 'post'; f.action = '/bagikan'; f.enctype = 'multipart/form-data'; i.type = 'file'; i.name = 'file'; d.items.add(new File(['foto'], 'dari galeri é.jpg', { type: 'image/jpeg' })); i.files = d.files; f.append(i); document.body.append(f); f.submit(); })]);
    await tunggu(a, () => /^1 file, 4 byte/.test(document.querySelector('#ajakan').textContent)); assert.equal(new URL(a.url()).pathname, '/');
  }
};

// Berkelompok tiga supaya cepat tanpa membebani komputer.
const antre = Object.entries(UJI).filter(([n]) => !pilih.length || pilih.some(p => n.includes(p))); let gagal = 0; const mulai = Date.now();
await Promise.all([1, 2, 3].map(async () => { for (let x; (x = antre.shift());) { const t = Date.now(); try { await x[1](); console.log(`ok     ${x[0]} (${Date.now() - t} ms)`); } catch (e) { gagal++; console.log(`GAGAL  ${x[0]}\n${e.stack}`); } } }));
if (galat.length) { gagal++; console.log('Galat halaman:\n' + galat.join('\n')); }
console.log(`${gagal ? `${gagal} gagal` : 'Semua lolos'} dalam ${Date.now() - mulai} ms`); await peramban.close(); server.tutup(); process.exit(gagal ? 1 : 0);
