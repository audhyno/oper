// Tempat file yang sedang diterima. File kecil di memori, file besar di penyimpanan peramban (OPFS).
const KECIL = 4 << 20, SESI = crypto.randomUUID();
let pekerja, bisa = null; const wadah = new Map();

// Sisa tab lama dihapus. Tab yang masih hidup memegang kunci dengan nama foldernya.
export async function siapkan() {
  try {
    const akar = await navigator.storage.getDirectory(), dir = await akar.getDirectoryHandle('oper', { create: true });
    await new Promise(ok => navigator.locks.request(`oper-${SESI}`, () => { ok(); return new Promise(() => {}); }));
    const { held } = await navigator.locks.query(), hidup = new Set(held.map(l => l.name));
    for await (const nama of dir.keys()) if (!hidup.has(`oper-${nama}`)) await dir.removeEntry(nama, { recursive: true }).catch(() => {});
    await dir.getDirectoryHandle(SESI, { create: true });
    pekerja = new Worker('/js/tulis.worker.js', { type: 'module' });
    pekerja.onmessage = ({ data: m }) => wadah.get(m.k)?.balas(m);
    bisa = await new Promise(ok => {
      const jam = setTimeout(() => ok(false), 4000);
      wadah.set('coba', { balas: m => { if (m.t === 'buka') return; clearTimeout(jam); ok(m.t === 'tulis'); } });
      pekerja.onerror = () => { clearTimeout(jam); ok(false); };
      pekerja.postMessage({ t: 'buka', k: 'coba', sesi: SESI }); pekerja.postMessage({ t: 'tulis', k: 'coba', b: new ArrayBuffer(1), di: 0 }); pekerja.postMessage({ t: 'tutup', k: 'coba' }); pekerja.postMessage({ t: 'hapus', k: 'coba', sesi: SESI });
    });
    wadah.delete('coba');
  } catch { bisa = false; } // misalnya mode penyamaran: pakai memori
}
let siap; const pastikan = () => siap ||= siapkan(); pastikan();

export async function cukup(byte) {
  await pastikan();
  if (!bisa) return byte < 1.5e9;
  try { const { quota, usage } = await navigator.storage.estimate(); return quota - usage > byte * 1.02 + 2e7; } catch { return true; }
}

// tulis(Uint8Array) mengabari lewat onTulis(n) setelah benar-benar tersimpan. selesai() menghasilkan Blob.
export async function bukaWadah(k, ukuran, { onTulis, onGalat }) {
  await pastikan();
  if (!bisa || ukuran <= KECIL) {
    let bagian = [];
    return { tulis(b) { bagian.push(b); onTulis(b.byteLength); }, async selesai() { const f = new Blob(bagian); bagian = null; return f; }, hapus() { bagian = []; } };
  }
  let di = 0, tutup;
  wadah.set(k, { balas(m) { if (m.t === 'tulis') onTulis(m.n); if (m.t === 'galat') onGalat(m); if (m.t === 'tutup') tutup?.(); } });
  pekerja.postMessage({ t: 'buka', k, sesi: SESI });
  return {
    tulis(b) { const n = b.byteLength; pekerja.postMessage({ t: 'tulis', k, b, di }, [b.buffer]); di += n; },
    async selesai() {
      await new Promise(ok => { tutup = ok; pekerja.postMessage({ t: 'tutup', k }); }); wadah.delete(k);
      return (await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle('oper')).getDirectoryHandle(SESI)).getFileHandle(k)).getFile();
    },
    hapus() { wadah.delete(k); pekerja.postMessage({ t: 'hapus', k, sesi: SESI }); }
  };
}
