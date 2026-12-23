// Coba di komputer: npm run dev. Data hanya di memori.
import { buatGudang, buatServer } from './lokal.js';

const { port } = await buatServer(await buatGudang(), process.env.PORT || 4177);
console.log(`Oper: http://localhost:${port}`);
