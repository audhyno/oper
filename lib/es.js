// Daftar server ICE. STUN hanya memberi tahu alamat perangkat. TURN meneruskan data terenkripsi saat dua
// perangkat tidak bisa bertemu langsung, dan hanya aktif bila TURN_ID dan TURN_TOKEN (Cloudflare) diisi.
export const STUN = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
const UMUR = 6 * 3600;
let simpan = null;

export async function esBatu() {
  const { TURN_ID, TURN_TOKEN } = process.env;
  if (!TURN_ID || !TURN_TOKEN) return STUN;
  if (simpan && simpan.sampai > Date.now()) return simpan.isi;
  try {
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${TURN_ID}/credentials/generate-ice-servers`, {
      method: 'POST', headers: { Authorization: `Bearer ${TURN_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: UMUR }), signal: AbortSignal.timeout(4000)
    });
    if (!r.ok) throw new Error(`TURN menjawab ${r.status}`);
    const { iceServers } = await r.json();
    simpan = { isi: [].concat(iceServers), sampai: Date.now() + UMUR * 500 };
    return simpan.isi;
  } catch (e) { console.error(e.message); return STUN; }
}
