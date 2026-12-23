import { build } from 'esbuild';
import fs from 'node:fs';

fs.rmSync('public/js', { recursive: true, force: true });
await build({ entryPoints: ['src/aplikasi.js', 'src/tulis.worker.js'], bundle: true, splitting: true, minify: true, format: 'esm', target: 'es2022', outdir: 'public/js' });
await build({ entryPoints: ['src/pekerja.js'], bundle: true, minify: true, target: 'es2022', outfile: 'public/pekerja.js' });
fs.mkdirSync('public/huruf', { recursive: true });
for (const [dari, ke] of [['@fontsource/chango/files/chango-latin-400-normal', 'chango'], ['@fontsource-variable/gabarito/files/gabarito-latin-wght-normal', 'gabarito']]) fs.copyFileSync(`node_modules/${dari}.woff2`, `public/huruf/${ke}.woff2`);
