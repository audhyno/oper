// Menulis file yang datang langsung ke penyimpanan peramban, supaya file besar tidak memenuhi memori.
const buka = new Map(); let folder;
const akar = async sesi => folder ||= await (await (await navigator.storage.getDirectory()).getDirectoryHandle('oper', { create: true })).getDirectoryHandle(sesi, { create: true });
let antre = Promise.resolve();
onmessage = ({ data: m }) => {
  antre = antre.then(async () => {
    try {
      if (m.t === 'buka') { const f = await (await akar(m.sesi)).getFileHandle(m.k, { create: true }), h = await f.createSyncAccessHandle(); h.truncate(0); buka.set(m.k, h); postMessage({ t: 'buka', k: m.k }); }
      if (m.t === 'tulis') { const h = buka.get(m.k); if (!h) return; const n = h.write(m.b, { at: m.di }); if (n !== m.b.byteLength) throw Object.assign(new Error('penuh'), { name: 'QuotaExceededError' }); postMessage({ t: 'tulis', k: m.k, n }); }
      if (m.t === 'tutup') { const h = buka.get(m.k); buka.delete(m.k); if (h) { h.flush(); h.close(); } postMessage({ t: 'tutup', k: m.k }); }
      if (m.t === 'hapus') { buka.get(m.k)?.close(); buka.delete(m.k); await (await akar(m.sesi)).removeEntry(m.k).catch(() => {}); }
    } catch (e) { postMessage({ t: 'galat', k: m.k, penuh: e.name === 'QuotaExceededError', pesan: String(e.message || e) }); }
  });
};
