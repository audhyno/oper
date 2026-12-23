// Postgres di memori untuk uji dan server lokal.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { pasangSoket } from '../lib/soket.js';

const skema = fs.readFileSync(new URL('../lib/skema.sql', import.meta.url), 'utf8');
export async function buatGudang() {
  const db = await PGlite.create(); await db.exec(skema);
  return { db, transaksi: fn => db.transaction(t => fn(async (s, n) => (await t.query(s, n)).rows)), dengar: fn => { db.listen('oper', p => Promise.resolve(fn(JSON.parse(p))).catch(console.error)); return null; } };
}
const jenis = { '.html': 'text/html;charset=utf-8', '.css': 'text/css;charset=utf-8', '.js': 'text/javascript;charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }, akar = path.join(import.meta.dirname, '../public');
const kepala = JSON.parse(fs.readFileSync(new URL('../vercel.json', import.meta.url))).headers.find(h => h.source === '/(.*)').headers;
export function buatServer(gudang, port = 0, pilihan = {}) {
  const s = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x').pathname, f = path.join(akar, u === '/' || u === '/bagikan' || /^\/[a-zA-Z0-9]{6}$/.test(u) ? 'index.html' : path.normalize(u));
    if (!f.startsWith(akar) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.statusCode = 404; return r.end('Tidak ada'); }
    kepala.forEach(h => r.setHeader(h.key, h.value));
    r.setHeader('Content-Type', jenis[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f));
  });
  const wss = pasangSoket(s, { ...gudang, ...pilihan });
  return new Promise(ok => s.listen(port, '127.0.0.1', () => ok({ port: s.address().port, tutup: () => { wss.clients.forEach(c => c.terminate()); wss.close(); s.close(); s.closeAllConnections(); } })));
}
