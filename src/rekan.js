// Satu perangkat lain dan sambungan WebRTC ke sana. Yang id-nya lebih kecil selalu yang menawar,
// jadi kedua sisi tidak pernah menawar bersamaan. Saluran `kendali` untuk pesan, `data` untuk isi file.
const COBA = 5;
export class Rekan extends EventTarget {
  constructor({ id, nama, jenis, sesi }, aku, kirimSurat, es) {
    super(); Object.assign(this, { id, nama, jenis, sesi, aku, kirimSurat, es }); this.menawar = aku < id; this.keadaan = 'menyambung'; this.gagal = 0; this.hadir = true;
  }
  sebar(jenis, detail) { this.dispatchEvent(Object.assign(new Event(jenis), { detail })); }
  ganti(k) { if (this.keadaan !== k) { this.keadaan = k; this.sebar('keadaan', k); } }

  mulai(ulang) {
    this.bongkar(); if (this.keadaan !== 'putus') this.ganti('menyambung');
    if (this.menawar) this.tawar(); else if (ulang) this.kirimSurat(this.id, { minta: 1 });
    this.awasi(this.menawar || ulang ? 9000 + this.gagal * 3000 : 3000);
  }
  awasi(ms) {
    clearTimeout(this.jam);
    this.jam = setTimeout(() => {
      if (this.keadaan === 'siap') return;
      const umur = Date.now() - this.lahir; if (!this.menawar && this.pc && umur < 9000) return this.awasi(9500 - umur); // tawaran baru saja datang
      if (++this.gagal >= COBA) { this.bongkar(); this.ganti('gagal'); return; }
      this.mulai(true);
    }, ms);
  }
  ulangi() { this.gagal = 0; this.keadaan = 'menyambung'; this.sebar('keadaan', 'menyambung'); this.mulai(true); }

  buat(putaran) {
    this.bongkar(); this.putaran = putaran; this.lahir = Date.now();
    const pc = this.pc = new RTCPeerConnection({ iceServers: this.es() }); this.calon = [];
    this.kendali = pc.createDataChannel('kendali', { negotiated: true, id: 0 });
    this.data = pc.createDataChannel('data', { negotiated: true, id: 1 }); this.data.binaryType = 'arraybuffer'; this.data.bufferedAmountLowThreshold = 1 << 20;
    pc.onicecandidate = e => { if (e.candidate && this.pc === pc) this.kirimSurat(this.id, { s: putaran, c: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => {
      if (this.pc !== pc) return;
      if (pc.connectionState === 'failed') this.lepas();
      clearTimeout(this.jamPutus); if (pc.connectionState === 'disconnected') this.jamPutus = setTimeout(() => { if (this.pc === pc && pc.connectionState !== 'connected') this.lepas(); }, 6000);
    };
    const cek = () => { if (this.pc === pc && this.kendali.readyState === 'open' && this.data.readyState === 'open') { clearTimeout(this.jam); this.gagal = 0; this.ganti('siap'); this.kenali(pc); } };
    for (const c of [this.kendali, this.data]) { c.onopen = cek; c.onclose = () => { if (this.pc === pc) this.lepas(); }; }
    this.kendali.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } this.sebar('pesan', m); };
    this.data.onmessage = e => this.sebar('data', e.data);
    return pc;
  }
  // Sambungan yang tadinya jalan terputus. Coba lagi tanpa menunggu.
  lepas() {
    const pernah = this.keadaan === 'siap'; this.bongkar(); this.ganti('putus'); this.sebar('lepas');
    if (pernah) this.gagal = 0; clearTimeout(this.jam); this.jam = setTimeout(() => this.hadir ? this.mulai(true) : null, 700);
  }
  bongkar() {
    clearTimeout(this.jamPutus); const pc = this.pc; this.pc = null; if (!pc) return;
    pc.onicecandidate = pc.onconnectionstatechange = null; for (const c of [this.kendali, this.data]) c.onopen = c.onclose = c.onmessage = null;
    pc.close();
  }
  tutup() { clearTimeout(this.jam); this.bongkar(); }

  async tawar() {
    const pc = this.buat(crypto.randomUUID().slice(0, 8));
    try { await pc.setLocalDescription(); if (this.pc === pc) this.kirimSurat(this.id, { s: this.putaran, o: pc.localDescription.sdp }); } catch (e) { if (this.pc === pc) console.error(e); }
  }
  async surat(m) {
    if (m.minta) { if (this.menawar && this.keadaan !== 'siap') { this.tawar(); this.awasi(9000); } return; }
    if (m.o && !this.menawar) {
      if (this.keadaan === 'siap') { this.ganti('putus'); this.sebar('lepas'); }
      const pc = this.buat(m.s); this.awasi(9500);
      try {
        await pc.setRemoteDescription({ type: 'offer', sdp: m.o }); await pc.setLocalDescription();
        if (this.pc !== pc) return;
        this.kirimSurat(this.id, { s: m.s, j: pc.localDescription.sdp }); this.habiskan(pc);
      } catch (e) { if (this.pc === pc) console.error(e); }
      return;
    }
    if (m.s !== this.putaran || !this.pc) return;
    const pc = this.pc;
    if (m.j && pc.signalingState === 'have-local-offer') { try { await pc.setRemoteDescription({ type: 'answer', sdp: m.j }); this.habiskan(pc); } catch (e) { console.error(e); } }
    if (m.c) { if (pc.remoteDescription) pc.addIceCandidate(m.c).catch(() => {}); else this.calon.push(m.c); }
  }
  habiskan(pc) { this.calon.splice(0).forEach(c => pc.addIceCandidate(c).catch(() => {})); }

  // Lewat mana perangkat ini tersambung: satu jaringan, internet, atau server perantara.
  async kenali(pc) {
    await new Promise(ok => setTimeout(ok, 600)); if (this.pc !== pc) return;
    try {
      const s = await pc.getStats(); let p;
      s.forEach(x => { if (x.type === 'transport' && x.selectedCandidatePairId) p = s.get(x.selectedCandidatePairId); });
      if (!p) s.forEach(x => { if (x.type === 'candidate-pair' && x.state === 'succeeded' && (x.nominated || x.selected)) p = x; });
      const j = [s.get(p?.localCandidateId)?.candidateType, s.get(p?.remoteCandidateId)?.candidateType];
      this.jalur = !p ? '' : j.includes('relay') ? 'perantara' : j.includes('srflx') ? 'internet' : 'lokal';
      this.sebar('jalur');
    } catch { /* tidak semua peramban memberi statistik */ }
  }
  kirim(m) { if (this.kendali?.readyState === 'open') { this.kendali.send(JSON.stringify(m)); return true; } return false; }
}
