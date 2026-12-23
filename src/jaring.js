// Sambungan ke server perkenalan. Server memutus tiap 5 menit, jadi diganti diam-diam sebelum itu.
// Setelah semua perangkat bertemu langsung, sambungan ini boleh tidur saat tab tidak dilihat.
export class Jaring extends EventTarget {
  constructor(akun, bolehTidur) {
    super(); this.akun = akun; this.bolehTidur = bolehTidur; this.s = null; this.jeda = 500; this.tanya = 0; this.tidur = false; this.siap = false;
    setInterval(() => this.periksa(), 10000);
    addEventListener('online', () => this.bangun());
    document.addEventListener('visibilitychange', () => { this.disembunyikan = document.hidden ? Date.now() : 0; if (!document.hidden) this.bangun(); });
  }
  sebar(jenis, detail) { this.dispatchEvent(Object.assign(new Event(jenis), { detail })); }
  bangun() { this.tidur = false; if (this.berhenti) return; if (this.s) this.periksa(); else if (!this.menunggu) this.sambung(); }
  periksa() {
    const s = this.s; if (!s) return;
    if (this.disembunyikan && Date.now() - this.disembunyikan > 120000 && this.bolehTidur(Date.now() - this.disembunyikan)) { this.tidur = true; this.lepas(); return; }
    if (this.tanya && Date.now() - this.tanya > 6000) { this.lepas(); this.status(false); this.sambung(); return; }
    if (!this.tanya && this.kirim({ t: 'p' })) this.tanya = Date.now();
  }
  status(v) { if (this.siap !== v) { this.siap = v; this.sebar('status', v); } }
  lepas() { const s = this.s; this.s = null; this.tanya = 0; clearTimeout(this.jam); if (s) { s.onclose = s.onmessage = null; s.close(); } }
  sambung() {
    const s = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/ws`), lama = this.s; let jadi = false;
    this.menunggu = true; const batas = setTimeout(() => s.close(), 12000);
    s.onopen = () => s.send(JSON.stringify({ t: 'masuk', ...this.akun() }));
    s.onmessage = e => {
      const m = JSON.parse(e.data); if (s === this.s) this.tanya = 0;
      if (m.t === 'siap') {
        jadi = true; this.menunggu = false; clearTimeout(batas); this.s = s; this.tanya = 0; this.jeda = 500;
        if (lama && lama !== s) { lama.onclose = lama.onmessage = null; lama.close(); }
        clearTimeout(this.jam); this.jam = setTimeout(() => this.sambung(), 240000); this.status(true);
      }
      if (m.t === 'galat' && m.gagalMasuk && !m.sementara) { clearTimeout(batas); this.menunggu = false; s.onclose = null; s.close(); this.berhenti = true; this.lepas(); this.status(false); }
      if (m.t !== 'p') this.sebar(m.t, m);
    };
    s.onclose = e => {
      clearTimeout(batas);
      if (e.code === 4000) { this.menunggu = false; this.berhenti = true; if (this.s === s) this.s = null; this.status(false); return this.sebar('digantikan'); }
      if (jadi && this.s !== s) return;
      if (this.s === s) { this.s = null; clearTimeout(this.jam); }
      this.menunggu = !this.s; if (this.s) return;
      this.status(false);
      setTimeout(() => { if (!this.berhenti && !this.s && !this.tidur) this.sambung(); else this.menunggu = false; }, this.jeda);
      this.jeda = Math.min(this.jeda * 1.8, 10000);
    };
  }
  mulai() { this.berhenti = this.tidur = false; this.lepas(); this.jeda = 500; this.sambung(); }
  kirim(m) { if (this.s?.readyState === 1) { this.s.send(JSON.stringify(m)); return true; } return false; }
}
