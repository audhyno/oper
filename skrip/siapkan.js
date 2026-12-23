// Membuat tabel. Aman dijalankan ulang.
import fs from 'node:fs';
import { transaksi, tutup } from '../lib/db.js';

await transaksi(async q => { for (const s of fs.readFileSync(new URL('../lib/skema.sql', import.meta.url), 'utf8').split(';')) if (s.trim()) await q(s); });
console.log('Database siap.');
await tutup();
