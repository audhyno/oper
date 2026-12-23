import { Jaring } from './jaring.js';
import { Rekan } from './rekan.js';
import { HIDUP, Mesin } from './kirim.js';
import { gambarQR, lukisPiring } from './piring.js';
import * as bunyi from './bunyi.js';

const $ = s => document.querySelector(s), acak = n => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
const el = (tag, sifat = {}, ...anak) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(sifat)) { if (v === undefined || v === false) continue; if (k.startsWith('on')) e[k] = v; else if (k === 'class') e.className = v; else e.setAttribute(k, v === true ? '' : v); } e.append(...anak.filter(a => a != null && a !== false)); return e; };
const SILANG = () => { const s = document.createElement('span'); s.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg>'; return s.firstChild; };
const ingat = { baca(g, k) { try { return g.getItem(k); } catch { return null; } }, tulis(g, k, v) { try { v == null ? g.removeItem(k) : g.setItem(k, v); } catch { /* mode penyamaran */ } } };
const lokal = { get: k => ingat.baca(localStorage, `oper.${k}`), set: (k, v) => ingat.tulis(localStorage, `oper.${k}`, v) }, sesi = { get: k => ingat.baca(sessionStorage, `oper.${k}`), set: (k, v) => ingat.tulis(sessionStorage, `oper.${k}`, v) };

export function ukuran(b) { if (b < 1000) return `${b} byte`; const s = ['KB', 'MB', 'GB', 'TB']; let i = -1; do { b /= 1000; i++; } while (b >= 999.5 && i < 3); return `${b.toLocaleString('id-ID', { maximumFractionDigits: b < 10 ? 1 : 0 })} ${s[i]}`; }
const lama = d => d < 60 ? `${Math.max(1, Math.round(d))} detik` : d < 3600 ? `${Math.round(d / 60)} menit` : `${Math.floor(d / 3600)} jam ${Math.round(d % 3600 / 60)} menit`;
const persen = k => k.total ? Math.min(100, Math.floor(k.sampai / k.total * 100)) : k.status === 'selesai' ? 100 : 0;

// Perangkat ini.
const UA = navigator.userAgent, apel = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1), ponsel = /iPhone|Android.*Mobile/.test(UA), tablet = !ponsel && (apel || /Android/.test(UA)), sentuh = matchMedia('(pointer:coarse)').matches;
const namaBawaan = /iPhone/.test(UA) ? 'iPhone' : apel ? 'iPad' : /Android/.test(UA) ? (ponsel ? 'HP Android' : 'Tablet Android') : /Windows/.test(UA) ? 'Laptop Windows' : /Macintosh/.test(UA) ? 'Mac' : /CrOS/.test(UA) ? 'Chromebook' : 'Laptop Linux';
const aku = { id: null, sesi: acak(6), rahasia: sesi.get('rahasia') || acak(18), kunci: sesi.get('kunci') || lokal.get('langganan') || acak(16), kode: '', kodeMasuk: '', nama: lokal.get('nama') || namaBawaan, jenis: ponsel ? 'hp' : tablet ? 'tablet' : 'laptop' };
sesi.set('rahasia', aku.rahasia);
const setelan = { bunyi: lokal.get('bunyi') !== '0', otomatis: lokal.get('otomatis') === '1', kabar: lokal.get('kabar') === '1' };
bunyi.aturBunyi(setelan.bunyi);

let es = []; const rekan = new Map(), mesin = new Mesin(); mesin.sesi = aku.sesi;
let draf = [], tampil = null, nomor = 0, panggung = null, isiPanggung = '', belumDisimpan = new Set();
const jaring = new Jaring(() => ({ rahasia: aku.rahasia, nama: aku.nama, jenis: aku.jenis, sesi: aku.sesi, ...(aku.kodeMasuk ? { kode: aku.kodeMasuk } : { kunci: aku.kunci }) }),
  ms => !mesin.sibuk() && ((rekan.size > 0 && [...rekan.values()].every(r => r.keadaan === 'siap')) || ms > 600000));

/* Ruang dan perangkat lain */
jaring.addEventListener('siap', ({ detail: m }) => {
  if (aku.kunci !== m.kunci) rekan.forEach(copot);
  Object.assign(aku, { id: m.id, kunci: m.kunci, kodeMasuk: '' }); es = m.es?.length ? m.es : es; sesi.set('kunci', m.kunci); aturKode(m.kode); aturHadir(m.hadir);
  rekan.forEach(r => { if (r.hadir && !['siap', 'gagal'].includes(r.keadaan) && !r.pc) r.mulai(true); });
});
jaring.addEventListener('hadir', ({ detail: m }) => aturHadir(m.hadir));
jaring.addEventListener('dari', ({ detail: m }) => rekan.get(m.id)?.surat(m.isi));
jaring.addEventListener('kode', ({ detail: m }) => aturKode(m.kode));
jaring.addEventListener('status', () => segarkan());
jaring.addEventListener('digantikan', () => { rekan.forEach(copot); $('#ajakan').textContent = 'Oper dibuka di tab lain.'; $('#tombol').replaceChildren(el('button', { class: 'plat utama', onclick: () => location.reload() }, 'Pakai di sini')); });
jaring.addEventListener('galat', ({ detail: m }) => {
  if (!m.gagalMasuk) return m.sementara ? null : roti(m.pesan);
  if (m.sementara) return;
  if (aku.kodeMasuk) { aku.kodeMasuk = ''; galatKode(m.pesan); setTimeout(() => jaring.mulai(), 400); } else roti(m.pesan, 8000);
});
function aturHadir(daftar) {
  const ada = new Set();
  for (const d of daftar) {
    if (d.id === aku.id) continue; ada.add(d.id); let r = rekan.get(d.id);
    if (!r) {
      r = new Rekan(d, aku.id, (id, isi) => jaring.kirim({ t: 'ke', id, isi }), () => es); rekan.set(d.id, r); mesin.pasang(r);
      r.addEventListener('keadaan', () => { if (r.keadaan === 'siap' && !r.pernah) { r.pernah = true; bunyi.tingting(); if ($('#dUndang').open) $('#dUndang').close(); } segarkan(); });
      r.addEventListener('jalur', segarkan); r.addEventListener('lepas', () => { jaring.bangun(); if (!r.hadir) pamit(r); }); r.mulai();
    } else {
      r.nama = d.nama; r.jenis = d.jenis;
      if (r.sesi !== d.sesi) { r.sesi = d.sesi; r.hadir = true; r.gagal = 0; r.sebar('lepas'); r.keadaan = 'putus'; r.mulai(); } else if (!r.hadir) { r.hadir = true; if (r.keadaan !== 'siap') r.mulai(true); }
    }
  }
  rekan.forEach(r => { if (!ada.has(r.id)) { r.hadir = false; if (r.keadaan !== 'siap') pamit(r); } });
  segarkan();
}
function pamit(r) { clearTimeout(r.jamPamit); r.jamPamit = setTimeout(() => { if (!r.hadir && r.keadaan !== 'siap' && rekan.get(r.id) === r) { copot(r); segarkan(); } }, 5000); }
function copot(r) { r.tutup(); mesin.semua.forEach(k => { if (k.rekanId === r.id && k.status === 'jalan') { k.giliran = 0; mesin.ubah(k, 'jeda'); } }); mesin.copot(r); rekan.delete(r.id); }
const sambungan = () => [...rekan.values()].filter(r => r.keadaan === 'siap');
function sebutan(r) { const s = [...rekan.values()].filter(x => x.nama === r.nama); return s.length > 1 ? `${r.nama} ${s.indexOf(r) + 1}` : r.nama; }

/* Kode undangan */
const tautan = () => `${location.origin}/${aku.kode}`;
function aturKode(kode) { if (aku.kode === kode) return; aku.kode = kode; $('#kode').textContent = `${kode.slice(0, 3)} ${kode.slice(3)}`; $('#kode').setAttribute('aria-label', `Kode: ${[...kode].join(' ')}`); $('#qr').innerHTML = gambarQR(tautan()); }
function galatKode(p) { if (document.body.classList.contains('sendiri')) { $('#gKode').textContent = p; $('#iKode').select(); } else roti(p, 6000); }
function masukKode(teks) {
  let k = String(teks).trim(); try { const u = new URL(k); if (u.host !== location.host) return false; k = u.pathname.slice(1); } catch { /* bukan link */ }
  k = k.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (k.length !== 6) return false;
  $('#gKode').textContent = ''; if (k === aku.kode) { roti('Itu kode perangkat ini sendiri. Pakai kode dari perangkat satunya.', 5000); return true; }
  aku.kodeMasuk = k; jaring.mulai(); return true;
}
$('#fKode').onsubmit = e => { e.preventDefault(); if (!masukKode($('#iKode').value)) galatKode('Kodenya 6 huruf atau angka.'); else $('#iKode').blur(); };
$('#bSalin').onclick = async () => {
  if (sentuh && navigator.share) { try { await navigator.share({ title: 'Oper', url: tautan() }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  roti(await salin(tautan()) ? 'Link disalin.' : tautan());
};
async function salin(t) { try { await navigator.clipboard.writeText(t); return true; } catch { return false; } }
$('#alamat').textContent = location.host;

/* Draf: file yang sudah masuk rantang tapi belum dioper */
function tambahFile(daftar) {
  const f = [...daftar].map(x => x.file ? x : { file: x, jalur: x.webkitRelativePath || x.name }).filter(x => !/(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini)$/.test(x.jalur)); if (!f.length) return;
  if (draf.length + f.length > 20000) return roti('Paling banyak 20.000 file sekali oper. Jadikan zip dulu.', 6000);
  if (tampil) tampil = null; draf.push(...f.map(x => ({ ...x, kunci: `d${nomor++}` }))); segarkan();
}
const jumlah = d => d.reduce((n, x) => n + (x.file?.size ?? x.ukuran ?? 0), 0);
function oper(tujuan) {
  if (!draf.length || !tujuan.length) return; const isi = draf, gambar = ringkas(isi); draf = [];
  tujuan.forEach(r => { r.gambar = gambar; mesin.kirimFile(r, isi); }); isiPanggung = '~'; segarkan();
}
// Rantang menampilkan paling banyak lima susun. Sisanya dikumpulkan di susun terbawah.
function ringkas(d) {
  const satu = (x, i) => { const nama = x.file?.name ?? x.nama; return { kunci: x.kunci || `t${i}`, nama, ukuran: x.file?.size ?? x.ukuran, lauk: lauk(nama, x.file?.type ?? x.jenis), asal: x }; };
  if (d.length <= 5) return d.map(satu); const sisa = d.slice(4); return [...d.slice(0, 4).map(satu), { kunci: 'sisa', nama: `${sisa.length} file lagi`, ukuran: jumlah(sisa), lauk: 'campur' }];
}
let lauk = () => '';

/* Menyimpan file yang diterima */
const bisaBagi = f => { try { return !!navigator.canShare?.({ files: f }); } catch { return false; } };
function unduh(blob, nama) { const u = URL.createObjectURL(blob); el('a', { href: u, download: nama }).click(); setTimeout(() => URL.revokeObjectURL(u), 120000); }
async function simpan(k, f) {
  if (f) { unduh(f.hasil, f.nama); f.tersimpan = true; if (k.files.every(x => x.tersimpan)) belumDisimpan.delete(k); return segarkan(); }
  if (k.files.length === 1) return simpan(k, k.files[0]);
  const { downloadZip } = await import('client-zip'), pakai = new Set(), nama = `Oper dari ${k.rekanNama}.zip`;
  const isi = k.files.map(x => { let n = x.jalur, i = 2; while (pakai.has(n.toLowerCase())) n = x.jalur.replace(/(\.[^./]*)?$/, ` (${i++})$1`); pakai.add(n.toLowerCase()); return { name: n, lastModified: new Date(x.ubah), input: x.hasil }; });
  try {
    if (k.total > 3e8 && window.showSaveFilePicker) { const h = await showSaveFilePicker({ suggestedName: nama }), w = await h.createWritable(); roti('Menulis zip…'); await downloadZip(isi).body.pipeTo(w); roti('Zip tersimpan.'); }
    else { if (k.total > 5e7) roti('Menyiapkan zip…'); unduh(await downloadZip(isi).blob(), nama); }
    k.files.forEach(x => { x.tersimpan = true; }); belumDisimpan.delete(k); segarkan();
  } catch (e) { if (e.name !== 'AbortError') roti('Zip gagal dibuat. Simpan filenya satu per satu dari daftar Kiriman.', 7000); }
}
async function bagikan(k) { try { await navigator.share({ files: k.files.map(f => f.hasil) }); k.files.forEach(x => { x.tersimpan = true; }); belumDisimpan.delete(k); segarkan(); } catch (e) { if (e.name !== 'AbortError') roti('Tidak bisa dibagikan dari sini. Pakai Simpan.'); } }
// Hanya jenis yang aman ditampilkan di tab baru. HTML dan SVG bisa menjalankan skrip, jadi hanya bisa disimpan.
const BUKA = /^(image\/(jpeg|png|gif|webp|avif|bmp)|video\/(mp4|webm|quicktime)|audio\/[\w.+-]+|application\/pdf)$/;
function bukaFile(f) { const u = URL.createObjectURL(new Blob([f.hasil], { type: f.jenis })); open(u, '_blank', 'noopener'); setTimeout(() => URL.revokeObjectURL(u), 600000); }

/* Kejadian dari mesin */
mesin.addEventListener('baru', ({ k }) => { if (k.teks == null) angkut(k); mulaiJam(); segarkan(); });
mesin.addEventListener('ubah', ({ k }) => { if (k.status === 'gagal') roti(k.pesan, 8000); if (k.status === 'batal' && k.pesan === 'Dibatalkan dari sana.') roti(`${k.rekanNama} membatalkan kiriman.`); segarkan(); });
mesin.addEventListener('hapus', () => segarkan());
mesin.addEventListener('selesai', ({ k }) => {
  if (k.arah === 'keluar') { if (k.teks != null) roti(`Teks sampai di ${k.rekanNama}.`); tawarkanIngat(); return; }
  const apa = k.teks != null ? 'Teks' : k.files.length === 1 ? k.files[0].nama : `${k.files.length} file`;
  if (document.hidden) { if (setelan.kabar && window.Notification?.permission === 'granted') { try { new Notification(`${apa} sampai`, { body: `Dari ${k.rekanNama}`, icon: '/ikon-192.png' }).onclick = () => focus(); } catch { /* Android hanya lewat service worker */ navigator.serviceWorker?.ready.then(r => r.showNotification(`${apa} sampai`, { body: `Dari ${k.rekanNama}`, icon: '/ikon-192.png' })); } } }
  if (k.teks != null) return bacaTeks(k);
  if (setelan.otomatis) simpan(k); else belumDisimpan.add(k);
  if (!panggung) tampilkanKiriman(k); tawarkanIngat();
});
function tampilkanKiriman(k) { if (draf.length || !mesin.semua.includes(k)) { roti(`${k.files.length} file dari ${k.rekanNama} sampai.`, 6000, 'Lihat', bukaLaci); return false; } tampil = k; isiPanggung = 'pakai'; segarkan(); return true; }
function angkut(k) {
  if (!panggung) return; const isi = ringkas(k.files), arah = k.arah;
  if (panggung.angkutan.filter(a => a.tali === k.rekanId).length > 2) { if (arah === 'masuk') mesin.addEventListener('ubah', function f({ k: x }) { if (x === k && !HIDUP.includes(k.status)) { mesin.removeEventListener('ubah', f); if (k.status === 'selesai') tampilkanKiriman(k); } }); return; }
  panggung.angkut({ id: k.no, tali: k.rekanId, arah, isi, maju: () => k.status === 'selesai' ? 1 : k.total ? k.sampai / k.total : 0, hidup: () => HIDUP.includes(k.status) || k.status === 'selesai', usai: sampai => { setTimeout(segarkan, 0); if (arah === 'masuk' && sampai && k.status === 'selesai') return tampilkanKiriman(k) ? 'pakai' : ''; } });
}
function tawarkanIngat() { if (lokal.get('tawar') || lokal.get('langganan')) return; lokal.set('tawar', '1'); setTimeout(() => roti('Sambung otomatis lain kali?', 12000, 'Ingat ruang ini', () => { lokal.set('langganan', aku.kunci); roti('Ruang diingat. Nyalakan juga di perangkat satunya, di Pengaturan.', 6000); }), 5000); }

/* Teks */
function bacaTeks(k) {
  $('#jBaca').textContent = `Dari ${k.rekanNama}`; $('#isiBaca').textContent = k.teks; let link = null; try { const u = new URL(k.teks.trim()); if (/^https?:$/.test(u.protocol)) link = u.href; } catch { /* bukan link */ }
  $('#aksiBaca').replaceChildren(...[link && el('a', { class: 'plat', href: link, target: '_blank', rel: 'noopener noreferrer', style: 'display:grid;place-items:center;text-decoration:none;color:inherit' }, 'Buka link'), el('button', { class: 'plat utama', onclick: async e => { const b = e.currentTarget; b.textContent = await salin(k.teks) ? 'Disalin' : 'Pilih teksnya, lalu salin'; } }, 'Salin teks')].filter(Boolean));
  if (!$('#dBaca').open) $('#dBaca').showModal(); bunyi.tingting();
}
function tulisTeks(awal) {
  const s = sambungan(); if (!s.length) return roti('Sambungkan perangkat lain dulu.'); if (awal) $('#iTeks').value = awal;
  const kirim = t => { const v = $('#iTeks').value; if (!v.trim()) return $('#iTeks').focus(); if (new Blob([v]).size > 60000) return roti('Teksnya terlalu panjang. Kirim sebagai file .txt.'); t.forEach(r => mesin.kirimTeks(r, v)); $('#iTeks').value = ''; $('#dTulis').close(); };
  $('#tujuanTeks').replaceChildren(...(s.length > 1 ? s.map(r => el('button', { class: 'plat', type: 'button', onclick: () => kirim([r]) }, sebutan(r))) : []), el('button', { class: 'plat utama', type: 'button', onclick: () => kirim(s) }, s.length > 1 ? 'Kirim ke semua' : `Kirim ke ${s[0].nama}`)); if (!$('#dTulis').open) $('#dTulis').showModal();
}

/* Tampilan */
const TANDA = new Map();
function segarkan() { if (!segarkan.jam) segarkan.jam = setTimeout(() => { segarkan.jam = 0; lukis(); }, 0); }
function lukis() {
  const ada = rekan.size > 0, b = document.body.classList; if (!jaring.berhenti || ada || jaring.siap) { b.toggle('sendiri', !ada); b.toggle('tersambung', ada); }
  lukisAksi(ada); aturPanggung(ada); lukisTanda(); lukisLabel(); lukisMaju(); if ($('#dKiriman').open) lukisLaci();
  const n = mesin.semua.filter(k => HIDUP.includes(k.status)).length || belumDisimpan.size; $('#nKiriman').hidden = !n; $('#nKiriman').textContent = n; $('#bKiriman').hidden = !mesin.semua.length;
}
function lukisTanda() {
  const w = innerWidth, n = rekan.size, sempit = w <= 820, lebar = Math.min(sempit ? 230 : 236, (w - 24) / Math.max(1, n) - 8), y = sempit ? 74 : 88, jarak = Math.min(lebar + (sempit ? 8 : 34), (w - 16) / Math.max(1, n)); let i = 0; const tali = [];
  rekan.forEach(r => {
    let t = TANDA.get(r.id); if (!t) { t = el('button', { onclick: () => tekanTanda(r.id) }, el('b'), el('span'), el('i')); TANDA.set(r.id, t); $('#tanda').append(t); }
    const x = w / 2 + (i++ - (n - 1) / 2) * jarak; t.px = x; t.py = y; t.style.setProperty('--l', `${lebar}px`); t.style.transform = `translate(${x - lebar / 2}px,${y}px)`; t.firstChild.textContent = sebutan(r); t.className = r.keadaan === 'siap' ? 'bisa' : r.keadaan === 'gagal' ? 'gagal' : 'tunggu'; tali.push({ id: r.id, px: x, rehat: y + (draf.length || tampil ? 98 : sempit ? 118 : 142) });
  });
  TANDA.forEach((t, id) => { if (!rekan.has(id)) { t.remove(); TANDA.delete(id); } }); panggung?.aturTali(tali);
}
function tekanTanda(id) {
  const r = rekan.get(id); if (!r) return;
  if (r.keadaan === 'gagal') { $('#jBantu').textContent = `Belum bisa bertemu ${sebutan(r)}`; $('#bCoba').onclick = () => { $('#dBantu').close(); r.ulangi(); }; return $('#dBantu').showModal(); }
  if (r.keadaan !== 'siap') return; if (draf.length) oper([r]); else if (mesin.semua.some(k => k.rekanId === id && HIDUP.includes(k.status))) bukaLaci(); else $('#iFile').click();
}
function aturPanggung(ada) {
  if (!panggung) return; const w = innerWidth, h = innerHeight, sempit = w <= 820, daftar = draf.length ? draf : tampil ? tampil.files : null, buka = ada && !!daftar;
  const unit = sempit ? (ada ? Math.min(74, w / 5.2) : 84) : Math.min(ada ? 118 : 138, h / (ada ? 7.6 : 6.4)), n = Math.min(5, daftar?.length || 0), tinggiAksi = $('.aksi').offsetHeight, atas = sempit ? 168 : 158,
    muat = buka ? Math.min(unit, (h - tinggiAksi - atas - 10) / (.906 * (n * 1.12 + 1.5) + .42)) : unit, kaki = tinggiAksi + muat * .42 + 10; // sisi depan rantang turun .42 satuan di bawah titik tengah alasnya
  document.body.style.setProperty('--aksi', `${tinggiAksi}px`);
  panggung.aturTata(sempit ? { x: buka ? .265 : .5, unit: Math.max(48, muat), bawah: ada ? kaki : h < 740 ? -400 : -36, atas } : { x: ada ? (buka ? .44 : .5) : .505, unit: Math.max(56, muat), bawah: kaki + (ada ? 0 : 10), atas });
  const isi = daftar ? ringkas(daftar) : [1, 2, 3].map(i => ({ kunci: `k${i}`, lauk: '' })), jenis = draf.length ? 'draf' : tampil ? `t${tampil.no}` : 'kosong';
  if (isiPanggung === '~') { if (panggung.utama && jenis !== 'draf') return; isiPanggung = ''; }
  if (jenis === 'kosong' && panggung.angkutan.some(a => a.arah === 'keluar')) return;
  if (isiPanggung === 'pakai') { isiPanggung = jenis; if (panggung.utama) panggung.utama.mode = buka ? 'buka' : 'kosong'; return; }
  const baru = isiPanggung !== jenis && !(jenis === 'draf' && isiPanggung === 'kosong'); isiPanggung = jenis; panggung.tampilkan(isi, buka ? 'buka' : 'kosong', baru);
}
const pilih = id => () => $(id).click();
function lukisAksi(ada) {
  const s = sambungan(), t = [], tombol = (teks, onclick, kelas = 'plat') => t.push(el('button', { class: kelas, onclick }, teks)); let a = '';
  if (jaring.berhenti && !jaring.siap && !ada && !aku.kodeMasuk && !aku.kode) return;
  if (draf.length) {
    const r = `${draf.length === 1 ? '1 file' : `${draf.length} file`}, ${ukuran(jumlah(draf))}`; a = s.length ? r : `${r}. Sambungkan perangkat lain untuk mengoper.`;
    tombol('Tambah', pilih('#iFile')); tombol('Kosongkan', () => { draf = []; segarkan(); });
    if (s.length) { const b = el('button', { class: 'plat utama', id: 'bOper', onclick: () => oper(s) }, el('span', {}, s.length > 1 ? `Oper ke semua (${s.length})` : `Oper ke ${s[0].nama}`)); t.push(b); if (s.length > 1) a += '. Tekan satu nama di atas untuk memilih tujuan.'; else if (sentuh && !lokal.get('dorong')) a = 'Tekan tombol, atau dorong rantangnya ke atas.'; }
  } else if (tampil && ada) {
    const f = tampil.files.map(x => x.hasil), semua = f.every(Boolean); a = `Dari ${tampil.rekanNama}: ${f.length} file, ${ukuran(tampil.total)}`;
    tombol('Selesai', () => { tampil = null; segarkan(); }); if (sentuh && semua && bisaBagi(f)) tombol('Bagikan', () => bagikan(k)); const k = tampil; tombol(tampil.files.every(x => x.tersimpan) ? 'Simpan lagi' : f.length > 1 ? 'Simpan semua' : 'Simpan', () => simpan(k), 'plat utama');
  } else {
    tombol('Pilih file', pilih('#iFile'), 'plat utama'); if (!apel && !(ponsel && !/Chrome/.test(UA))) tombol('Folder', pilih('#iFolder')); if (sentuh) tombol('Kamera', pilih('#iKamera')); if (ada) tombol('Teks', () => tulisTeks());
    if (ada && !s.length) a = [...rekan.values()].some(r => r.keadaan === 'gagal') ? 'Belum bisa bertemu. Tekan nama perangkatnya untuk bantuan.' : 'Menyambungkan…';
  }
  if (!jaring.siap && !s.length && aku.kode) a = 'Internet terputus. Menyambung lagi…';
  $('#ajakan').textContent = a; const sidik = t.map(x => x.textContent).join('|') + (tampil?.no || ''); if ($('#tombol').sidik !== sidik) { const f = document.activeElement?.closest?.('#tombol') && document.activeElement.textContent; $('#tombol').sidik = sidik; $('#tombol').replaceChildren(...t); if (f) (t.find(x => x.textContent === f) || t.at(-1))?.focus(); } else t.forEach((x, i) => { $('#tombol').children[i].onclick = x.onclick; });
}
function lukisLabel() {
  const ada = rekan.size > 0, daftar = !ada ? [] : draf.length ? ringkas(draf) : tampil ? ringkas(tampil.files) : [], sidik = daftar.map(d => d.kunci + d.nama + !!d.asal?.tersimpan).join('|') + (draf.length ? 'd' : `t${tampil?.no}`), u = $('#label'); if (u.sidik === sidik) return; u.sidik = sidik;
  u.replaceChildren(...daftar.map(d => { const li = el('li', { 'data-kunci': d.kunci }, el('div', {}, el('b', { title: d.nama }, d.nama), el('span', {}, ukuran(d.ukuran)))); if (d.asal && draf.length) li.append(el('button', { class: 'silang', 'aria-label': `Keluarkan ${d.nama}`, onclick: () => { draf = draf.filter(x => x !== d.asal); segarkan(); } }, SILANG())); else if (d.asal && tampil?.files.length > 1) { const k = tampil; li.append(el('button', { class: 'teks', onclick: () => simpan(k, d.asal) }, d.asal.tersimpan ? 'Tersimpan' : 'Simpan')); } return li; }));
}
function letakLabel() {
  const w = innerWidth, t = panggung.tempatLabel(), li = $('#label').children; for (const e of li) { const p = t.find(x => x.kunci === e.dataset.kunci); e.classList.toggle('siap', !!p?.siap); if (p) { e.style.setProperty('--l', `${Math.max(120, Math.min(400, w - p.x - 12))}px`); e.style.transform = `translate(${p.x}px,${p.y}px) translateY(-50%)`; } }
  panggung.tali.forEach((x, id) => { const e = TANDA.get(id); if (e) e.style.rotate = `${-x.sudut * 28}deg`; });
}
const JALUR = { lokal: 'Satu jaringan', internet: 'Lewat internet', perantara: 'Lewat perantara' };
function lukisMaju() {
  rekan.forEach(r => {
    const t = TANDA.get(r.id); if (!t) return; const k = mesin.semua.find(x => x.rekanId === r.id && HIDUP.includes(x.status) && x.teks == null), i = t.lastChild; i.hidden = !k; if (k) t.style.setProperty('--p', k.total ? k.sampai / k.total : 0);
    t.children[1].textContent = r.keadaan === 'gagal' ? 'Belum bisa bertemu' : r.keadaan !== 'siap' ? 'Menyambungkan…' : k ? rincian(k) : draf.length && rekan.size > 1 ? 'Tekan untuk mengoper' : JALUR[r.jalur] || 'Tersambung';
  });
  const j = mesin.semua.filter(k => HIDUP.includes(k.status) && k.total), n = j.reduce((a, k) => a + k.total, 0); document.title = n ? `${Math.floor(j.reduce((a, k) => a + k.sampai, 0) / n * 100)}% Oper` : belumDisimpan.size && document.hidden ? 'File sampai. Oper' : 'Oper: kirim file langsung antarperangkat';
}
const rincian = k => k.status === 'jeda' ? `Terhenti di ${persen(k)}%` : k.status === 'antre' || k.status === 'tunggu' ? 'Bersiap' : `${persen(k)}%${k.laju > 0 && k.total - k.sampai > k.laju ? `, sisa ${lama((k.total - k.sampai) / k.laju)}` : ''}`;
let jam; function mulaiJam() { if (jam) return; jagaLayar(); jam = setInterval(() => { lukisMaju(); if ($('#dKiriman').open) lukisLaci(); if (!mesin.sibuk()) { clearInterval(jam); jam = null; jagaLayar(); segarkan(); } }, 250); }
let kunciLayar; async function jagaLayar() { try { if (mesin.sibuk() && !document.hidden) kunciLayar ||= await navigator.wakeLock?.request('screen'); else { await kunciLayar?.release(); kunciLayar = null; } } catch { kunciLayar = null; } }
document.addEventListener('visibilitychange', () => { if (!document.hidden) { kunciLayar = null; jagaLayar(); } lukisMaju(); });

/* Laci kiriman */
function bukaLaci() { lukisLaci(); if (!$('#dKiriman').open) $('#dKiriman').showModal(); }
const BARIS = new Map();
function lukisLaci() {
  const d = $('#daftar'); if (!mesin.semua.length) { d.replaceChildren(el('p', {}, 'Belum ada kiriman. Pilih file, lalu oper ke perangkat lain.')); return; }
  BARIS.forEach((b, k) => { if (!mesin.semua.includes(k)) { b.remove(); BARIS.delete(k); } }); if (!BARIS.size) d.replaceChildren();
  for (const k of mesin.semua) {
    const hidup = HIDUP.includes(k.status), sidik = `${k.status}${k.files.map(f => f?.tersimpan ? 1 : 0).join('')}`; let b = BARIS.get(k); if (!b) { b = el('section', { class: 'kiriman' }); BARIS.set(k, b); d.prepend(b); }
    if (b.sidik !== sidik) {
      b.sidik = sidik; const masuk = k.arah === 'masuk', apa = k.teks != null ? 'Teks' : k.files.length === 1 ? k.files[0]?.nama : `${k.files.length} file`, jadi = masuk && k.status === 'selesai' && k.teks == null, aksi = [];
      if (hidup) aksi.push(el('button', { class: 'teks', onclick: () => mesin.batal(k) }, 'Batalkan')); else { if (jadi) { aksi.push(el('button', { class: 'teks', onclick: () => simpan(k) }, k.files.length > 1 ? 'Simpan semua (zip)' : 'Simpan')); if (bisaBagi(k.files.map(f => f.hasil))) aksi.push(el('button', { class: 'teks', onclick: () => bagikan(k) }, 'Bagikan')); if (k.files.length === 1 && BUKA.test(k.files[0].jenis)) aksi.push(el('button', { class: 'teks', onclick: () => bukaFile(k.files[0]) }, 'Buka')); } if (k.teks != null && masuk) aksi.push(el('button', { class: 'teks', onclick: () => { $('#dKiriman').close(); bacaTeks(k); } }, 'Baca')); aksi.push(el('button', { class: 'teks', onclick: () => { belumDisimpan.delete(k); if (tampil === k) tampil = null; mesin.hapus(k); lukisLaci(); } }, 'Hapus')); }
      b.replaceChildren(...[el('h3', {}, apa), el('p', { class: 'rinci' }), hidup && el('progress', { max: 1, 'aria-label': `Kemajuan ${apa}` }), jadi && k.files.length > 1 && el('ul', {}, ...k.files.slice(0, 100).map(f => el('li', {}, el('span', { title: f.jalur }, f.jalur), el('small', {}, ukuran(f.ukuran)), BUKA.test(f.jenis) && el('button', { class: 'teks', onclick: () => bukaFile(f) }, 'Buka'), el('button', { class: 'teks', onclick: () => simpan(k, f) }, 'Simpan'))), k.files.length > 100 && el('li', {}, el('span', {}, `${k.files.length - 100} file lain ada di dalam zip`))), el('div', { class: 'baris' }, ...aksi)].filter(Boolean));
    }
    const arah = k.arah === 'masuk' ? `Dari ${k.rekanNama}` : `Ke ${k.rekanNama}`, uk = k.teks != null ? '' : `, ${ukuran(k.total)}`;
    b.children[1].textContent = hidup ? `${arah}${uk}. ${rincian(k)}${k.laju ? `, ${ukuran(k.laju)}/detik` : ''}` : k.status === 'selesai' ? `${arah}${uk}. ${k.arah === 'masuk' ? 'Diterima' : 'Sampai'} ${new Date(k.usai).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}` : `${arah}${uk}. ${k.pesan || 'Gagal'}`;
    if (hidup) b.querySelector('progress').value = k.total ? k.sampai / k.total : 0;
  }
}
$('#bKiriman').onclick = bukaLaci;

/* Pesan singkat */
function roti(teks, ms = 3500, aksi, fn) { const d = el('div', {}, el('span', {}, teks)); if (aksi) d.append(el('button', { class: 'teks', onclick: () => { d.remove(); fn(); } }, aksi)); const r = $('#roti'); while (r.children.length > 2) r.firstChild.remove(); r.append(d); setTimeout(() => d.remove(), ms); }

/* Dialog */
document.querySelectorAll('dialog').forEach(d => { d.append(el('button', { class: 'silang tutup', type: 'button', 'aria-label': 'Tutup', onclick: () => d.close() }, SILANG())); d.addEventListener('click', e => { if (e.target === d) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); } }); });
$('#bTambah').onclick = () => { $('#tempatUndang').append($('#undang')); $('#dUndang').showModal(); };
$('#dUndang').addEventListener('close', () => $('main').insertBefore($('#undang'), $('#tanda')));
$('#bAtur').onclick = () => { $('#iNama').value = aku.nama; $('#sIngat').checked = lokal.get('langganan') === aku.kunci; $('#sOtomatis').checked = setelan.otomatis; $('#sBunyi').checked = setelan.bunyi; $('#sKabar').checked = setelan.kabar && window.Notification?.permission === 'granted'; $('#sKabar').closest('label').hidden = !window.Notification; $('#dAtur').showModal(); };
$('#fNama').onsubmit = e => { e.preventDefault(); const n = $('#iNama').value.trim().slice(0, 24) || namaBawaan; aku.nama = $('#iNama').value = n; lokal.set('nama', n); jaring.kirim({ t: 'nama', nama: n }); roti('Nama disimpan.'); $('#dAtur').close(); };
$('#sIngat').onchange = e => { lokal.set('langganan', e.target.checked ? aku.kunci : null); lokal.set('tawar', '1'); };
$('#sOtomatis').onchange = e => { setelan.otomatis = e.target.checked; lokal.set('otomatis', e.target.checked ? '1' : null); };
$('#sBunyi').onchange = e => { setelan.bunyi = e.target.checked; lokal.set('bunyi', e.target.checked ? null : '0'); bunyi.aturBunyi(e.target.checked); if (e.target.checked) bunyi.tingting(); };
$('#sKabar').onchange = async e => { const s = e.target; if (s.checked && await Notification.requestPermission() !== 'granted') { s.checked = false; $('#dAtur').close(); roti('Notifikasi diblokir. Izinkan lewat pengaturan situs di peramban.', 7000); } setelan.kabar = s.checked; lokal.set('kabar', s.checked ? '1' : null); };
$('#bGanti').onclick = () => { jaring.kirim({ t: 'ganti' }); $('#dAtur').close(); roti('Kode lama tidak berlaku lagi.'); };
$('#bKeluar').onclick = () => { if (mesin.sibuk() && !confirm('Masih ada kiriman berjalan. Pindah ruang akan menghentikannya.')) return; mesin.semua.filter(k => HIDUP.includes(k.status)).forEach(k => mesin.batal(k)); if (lokal.get('langganan') === aku.kunci) lokal.set('langganan', null); rekan.forEach(copot); aku.kunci = acak(16); aku.rahasia = acak(18); sesi.set('rahasia', aku.rahasia); jaring.mulai(); $('#dAtur').close(); segarkan(); };

/* Pindai dengan kamera */
$('#bPindai').hidden = !navigator.mediaDevices?.getUserMedia;
$('#bPindai').onclick = async () => {
  $('#dUndang').close?.(); const d = $('#dPindai'), v = $('#vPindai'); $('#gPindai').textContent = 'Membuka kamera…'; d.showModal(); let alir;
  const usai = () => { alir?.getTracks().forEach(t => t.stop()); v.srcObject = null; }; d.addEventListener('close', usai, { once: true });
  try { alir = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } }); if (!d.open) return usai(); v.srcObject = alir; await v.play(); $('#gPindai').textContent = ''; } catch { $('#gPindai').textContent = 'Kamera tidak bisa dibuka. Izinkan kamera untuk situs ini, atau ketik kodenya.'; return; }
  const { decodeQR } = await import('qr/decode.js'), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
  while (d.open) {
    const s = Math.min(v.videoWidth, v.videoHeight); if (s) { c.width = c.height = Math.min(640, s); g.drawImage(v, (v.videoWidth - s) / 2, (v.videoHeight - s) / 2, s, s, 0, 0, c.width, c.height); let isi; try { isi = decodeQR(g.getImageData(0, 0, c.width, c.height)); } catch { /* belum terlihat */ } if (isi) { if (masukKode(isi)) { d.close(); return; } $('#gPindai').textContent = 'Itu bukan kode Oper.'; } }
    await new Promise(ok => setTimeout(ok, 140));
  }
};

/* Memasukkan file */
for (const id of ['#iFile', '#iFolder', '#iKamera']) $(id).onchange = e => { tambahFile(e.target.files); e.target.value = ''; };
async function telusuri(e, awal = '') { if (e.isFile) return [{ file: await new Promise((ok, no) => e.file(ok, no)), jalur: awal + e.name }]; const r = e.createReader(), h = []; for (;;) { const b = await new Promise((ok, no) => r.readEntries(ok, no)); if (!b.length) break; for (const x of b) h.push(...await telusuri(x, `${awal}${e.name}/`)); } return h; }
let seret = 0; const adaFile = e => [...e.dataTransfer?.types || []].includes('Files');
addEventListener('dragenter', e => { if (adaFile(e)) { seret++; $('#jatuhkan').hidden = false; } }); addEventListener('dragleave', e => { if (adaFile(e) && --seret <= 0) { seret = 0; $('#jatuhkan').hidden = true; } }); addEventListener('dragover', e => { if (adaFile(e)) e.preventDefault(); });
addEventListener('drop', async e => { if (!adaFile(e)) return; e.preventDefault(); seret = 0; $('#jatuhkan').hidden = true; const m = [...e.dataTransfer.items].map(i => i.webkitGetAsEntry?.()).filter(Boolean), f = [...e.dataTransfer.files]; try { tambahFile(m.length ? (await Promise.all(m.map(x => telusuri(x)))).flat() : f); } catch { tambahFile(f); } });
addEventListener('paste', e => { if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return; if (e.clipboardData.files.length) tambahFile([...e.clipboardData.files].map((f, i) => ({ file: f, jalur: f.name === 'image.png' ? `Tempelan ${new Date().toLocaleString('id-ID').replace(/[/:]/g, '.').replace(',', '')}${i ? ` ${i}` : ''}.png` : f.name })).map(x => ({ file: x.jalur === x.file.name ? x.file : new File([x.file], x.jalur, { type: x.file.type }), jalur: x.jalur }))); else { const t = e.clipboardData.getData('text'); if (t) tulisTeks(t); } });
addEventListener('beforeunload', e => { if (mesin.sibuk() || belumDisimpan.size) e.preventDefault(); });
addEventListener('resize', segarkan);

/* Memegang rantang: geser menyamping memutar, dorong ke atas mengoper */
function pasangSentuh() {
  const c = $('#panggung'); let p = null;
  c.onpointerdown = e => { if (!panggung.sentuh(e.clientX, e.clientY)) return; p = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() }; c.setPointerCapture(e.pointerId); panggung.pegang = true; panggung.bangun(); };
  c.onpointermove = e => { if (!p) { c.style.cursor = panggung.sentuh(e.clientX, e.clientY) ? 'grab' : ''; return; } const dx = e.clientX - p.x, dt = Math.max(8, performance.now() - p.t) / 1000; panggung.putar += dx * .009; panggung.vputar = dx * .009 / dt * .5; panggung.tarik = draf.length && sambungan().length ? Math.max(0, (p.y0 - e.clientY) / panggung.unit) : 0; p.x = e.clientX; p.y = e.clientY; p.t = performance.now(); panggung.bangun(); };
  c.onpointerup = c.onpointercancel = e => {
    if (!p) return; const naik = p.y0 - e.clientY, diam = Math.hypot(e.clientX - p.x0, naik) < 8, s = sambungan(); panggung.pegang = false; p = null; if (e.type === 'pointercancel') return;
    if (diam) { if (!draf.length && !tampil) $('#iFile').click(); return; }
    if (draf.length && s.length && naik > 90) { const dekat = s.length === 1 ? s : [s.reduce((a, b) => Math.abs((TANDA.get(a.id)?.px || 0) - e.clientX) < Math.abs((TANDA.get(b.id)?.px || 0) - e.clientX) ? a : b)]; lokal.set('dorong', '1'); oper(dekat); }
  };
}

/* Mulai */
lukisPiring($('.piring canvas'));
const jalur = location.pathname.slice(1), cari = new URLSearchParams(location.search);
if (/^[a-z0-9]{6}$/i.test(jalur)) aku.kodeMasuk = jalur.toUpperCase(); history.replaceState(null, '', '/');
jaring.sambung(); segarkan();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/pekerja.js').catch(() => {});
if (cari.has('titipan')) (async () => { const c = await caches.open('oper-titipan'), f = []; let t; for (const q of await c.keys()) { const r = await c.match(q); if (q.url.endsWith('/teks')) t = await r.text(); else { const n = decodeURIComponent(r.headers.get('X-Nama') || 'file'); f.push(new File([await r.blob()], n, { type: r.headers.get('Content-Type') })); } await c.delete(q); } if (f.length) tambahFile(f); if (t) { const tunggu = setInterval(() => { if (sambungan().length) { clearInterval(tunggu); tulisTeks(t); } }, 500); roti('Teks siap dikirim begitu perangkat lain tersambung.', 6000); } })().catch(console.error);
(async () => {
  try { const [m, k] = await Promise.all([import('./panggung.js'), import('./makanan.js')]); lauk = k.lauk; panggung = new m.Panggung($('#panggung'), bunyi); panggung.gambarLabel = letakLabel; pasangSentuh(); }
  catch (e) { console.warn('3D tidak jalan:', e.message); document.body.classList.add('datar'); }
  $('#label').sidik = null; segarkan();
})();
if (location.hostname === 'localhost') window.oper = { mesin, rekan, jaring, aku, panggung: () => panggung };
