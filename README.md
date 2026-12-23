# Oper

**Coba: https://oper-rantang.vercel.app**

[![Rantang enamel hijau berisi file yang siap dioper](public/kartu.jpg)](https://oper-rantang.vercel.app)

Kirim file langsung antarperangkat lewat peramban. Buka Oper di laptop, pindai piringnya dengan HP, lalu oper. Tanpa akun dan tanpa aplikasi.

Tiap file menjadi satu susun rantang enamel. Rantang dikerek keluar dari tepi atas layar pengirim, lalu turun di layar penerima. Posisinya mengikuti byte yang benar-benar sampai: 0 sampai 50% di layar pengirim, 50 sampai 100% di layar penerima.

## Yang bisa dilakukan

- File, folder, foto dari kamera, teks, dan link. Bisa dipilih, diseret, ditempel, atau dibagikan dari menu Bagikan Android setelah Oper dipasang.
- Sampai 8 perangkat dalam satu ruang, kirim ke satu atau semua.
- Sambungan putus dilanjutkan dari byte terakhir selama kedua halaman tetap terbuka.
- File besar ditulis ke penyimpanan peramban (OPFS), bukan memori.
- Simpan satu per satu atau sebagai zip dengan susunan folder yang sama.
- Ruang yang diingat tersambung sendiri saat dibuka lagi.

## Cara kerja

`lib/soket.js` hanya mempertemukan perangkat: siapa ada di ruang mana, dan meneruskan perkenalan WebRTC. Instance Vercel yang berbeda saling mengabari lewat `LISTEN/NOTIFY` Postgres. Isi dan nama file lewat WebRTC, tidak lewat server.

| Berkas | Isi |
| --- | --- |
| `src/jaring.js` | Sambungan ke server, diganti sebelum batas 5 menit Vercel |
| `src/rekan.js` | Satu sambungan WebRTC ke satu perangkat |
| `src/kirim.js` | Antrean, potongan file, kelanjutan, pembatalan |
| `src/simpan.js`, `src/tulis.worker.js` | Penyimpanan file yang diterima |
| `src/panggung.js`, `rantang.js`, `makanan.js`, `bahan.js` | Panggung 3D |
| `src/piring.js` | Piring dan kode QR |

## Menjalankan

```
npm install
npm run dev            # http://localhost:4177, database di memori
npm test               # server
npm run uji:peramban   # Chrome sungguhan, perlu Google Chrome
```

## Memasang di Vercel

1. Hubungkan database Neon, sehingga `DATABASE_URL` dan `DATABASE_URL_UNPOOLED` terisi.
2. `vercel env pull .env.local`, lalu `npm run siapkan` untuk membuat tabel.
3. Opsional: isi `TURN_ID` dan `TURN_TOKEN` dari Cloudflare Realtime TURN. Tanpa ini, dua perangkat di jaringan berbeda yang ketat tidak selalu bisa bertemu. Di WiFi atau hotspot yang sama tidak perlu.
