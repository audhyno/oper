// Sambungan khusus LISTEN. Harus langsung ke Postgres, bukan lewat pooler.
import pg from 'pg';
export { MENGANGGUR, transaksi } from './db.js';

export function dengar(fn) {
  let tunggu = 500, kini = null, terakhir = 0;
  (async function sambung() {
    const k = new pg.Client({ connectionString: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL, keepAlive: true, connectionTimeoutMillis: 8000 });
    let mati = false; const ulang = () => { if (mati) return; mati = true; k.end().catch(() => {}); setTimeout(sambung, tunggu); tunggu = Math.min(Math.max(tunggu, 250) * 2, 10000); };
    k.on('error', ulang); k.on('end', ulang); k.gagal = ulang;
    k.on('notification', n => { Promise.resolve(fn(JSON.parse(n.payload))).catch(console.error); });
    try { await k.connect(); await k.query('listen oper'); tunggu = 500; kini = k; terakhir = Date.now(); await fn('ulang'); } catch (e) { console.error('LISTEN gagal:', e.message); ulang(); }
  })();
  // Instance yang sempat dibekukan bisa memegang sambungan mati tanpa tahu. Diperiksa saat ada perangkat.
  return async () => {
    const diam = Date.now() - terakhir; if (!kini || diam < 15000) return; terakhir = Date.now(); const k = kini; let jam;
    if (diam > 60000) { tunggu = 0; k.gagal(); return; } // lama tanpa perangkat, berarti sempat beku: langsung sambung baru
    try { await Promise.race([k.query('select 1'), new Promise((_, no) => { jam = setTimeout(() => no(new Error('LISTEN tidak menjawab')), 4000); })]); } catch (e) { console.error(e.message); k.gagal(); } finally { clearTimeout(jam); }
  };
}
