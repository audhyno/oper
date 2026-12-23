import pg from 'pg';

// Vercel membekukan server begitu perangkat terakhir pergi. Sambungan yang dipegang saat itu bisa mati tanpa
// kabar, jadi setiap langkah diberi batas waktu dan sambungan yang tidak menjawab dibuang, bukan ditunggu.
const JAWAB = 4000, BASI = 8000;
export const MENGANGGUR = 4000; // sambungan yang tidak dipakai ditutup setelah ini
let pool;
function kolam() {
  if (pool) return pool;
  pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5, idleTimeoutMillis: MENGANGGUR, connectionTimeoutMillis: 8000, query_timeout: JAWAB });
  pool.on('error', e => console.error('Sambungan menganggur putus:', e.message)); // tanpa ini server ikut mati
  return pool;
}
const tepat = (janji, ms) => { let jam; return Promise.race([janji, new Promise((_, no) => { jam = setTimeout(() => no(new Error('Database tidak menjawab')), ms); })]).finally(() => clearTimeout(jam)); };

// Batas di sisi database membebaskan kunci ruang bila server berhenti di tengah transaksi.
const MULAI = "begin; set local idle_in_transaction_session_timeout = '5s'; set local lock_timeout = '3s'";
async function ambil() {
  for (let coba = 1; ; coba++) {
    const k = await kolam().connect(), lama = k.terakhir;
    if (lama && Date.now() - lama > BASI) { k.release(true); coba--; continue; } // sudah lewat batas menganggur, berarti server sempat beku
    try { await tepat(k.query(MULAI), lama ? 1500 : JAWAB); return k; } catch (e) { k.release(true); if (coba > 5) throw e; }
  }
}

// Menjalankan fn(q) dalam satu transaksi. q(sql, nilai) mengembalikan baris.
export async function transaksi(fn) {
  const k = await ambil();
  let rusak = false;
  try {
    const hasil = await fn(async (sql, nilai) => {
      // Galat tanpa kode SQL berarti sambungannya yang bermasalah.
      try { return (await k.query(sql, nilai)).rows; } catch (e) { if (!/^[0-9A-Z]{5}$/.test(e.code || '')) rusak = true; throw e; }
    });
    await k.query('commit').catch(e => { rusak = true; throw e; });
    return hasil;
  } catch (e) {
    if (!rusak) await k.query('rollback').catch(() => { rusak = true; });
    throw e;
  } finally { k.terakhir = Date.now(); k.release(rusak); }
}
export const tutup = () => pool?.end();
