// Bunyi enamel, kerekan, dan tutup rantang. Semua dibuat di tempat, tanpa berkas suara.
let ac, nyala = true;
export const aturBunyi = v => { nyala = v; };
const siap = () => { if (!nyala) return null; try { ac ||= new AudioContext(); if (ac.state === 'suspended') ac.resume(); return ac.state === 'running' ? ac : null; } catch { return null; } };
addEventListener('pointerdown', () => siap(), { passive: true });
function ting(dasar, keras, nada, panjang, tunda = 0) {
  const a = siap(); if (!a) return; const t = a.currentTime + tunda, o = a.createGain(); o.gain.value = keras; o.connect(a.destination);
  nada.forEach(([k, g, d]) => { const s = a.createOscillator(), v = a.createGain(); s.frequency.value = dasar * k; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .002); v.gain.exponentialRampToValueAtTime(.0001, t + panjang * d); s.connect(v).connect(o); s.start(t); s.stop(t + panjang * d + .02); });
}
const ENAMEL = [[1, .5, 1], [2.32, .35, .7], [3.87, .25, .5], [5.21, .16, .32], [7.4, .08, .18]];
export const denting = (i = 0) => { ting(690 + i * 95 + Math.random() * 40, .1, ENAMEL, .34); };
export const mendarat = () => { ting(330, .16, ENAMEL, .42); ting(118, .3, [[1, .7, 1], [1.7, .2, .5]], .2); navigator.vibrate?.(18); };
export const tingting = () => { ting(1180, .09, ENAMEL, .7); ting(1180, .09, ENAMEL, .9, .16); };
export function derit() {
  const a = siap(); if (!a) return; const t = a.currentTime, s = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain(); s.type = 'sawtooth'; const n = 210 + Math.random() * 70; s.frequency.setValueAtTime(n, t); s.frequency.linearRampToValueAtTime(n * 1.35, t + .09);
  f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 5; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.035, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .13); s.connect(f).connect(g).connect(a.destination); s.start(t); s.stop(t + .15);
}
