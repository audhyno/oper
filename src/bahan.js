// Bahan: enamel blirik, baja, tali, dan cahaya jendela yang memantul di enamel.
import * as T from 'three';

const DERAU = `
varying vec3 vP;
vec3 h3(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return -1.+2.*fract(sin(p)*43758.5453);}
float gn(vec3 p){vec3 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);
return mix(mix(mix(dot(h3(i),f),dot(h3(i+vec3(1,0,0)),f-vec3(1,0,0)),u.x),mix(dot(h3(i+vec3(0,1,0)),f-vec3(0,1,0)),dot(h3(i+vec3(1,1,0)),f-vec3(1,1,0)),u.x),u.y),
mix(mix(dot(h3(i+vec3(0,0,1)),f-vec3(0,0,1)),dot(h3(i+vec3(1,0,1)),f-vec3(1,0,1)),u.x),mix(dot(h3(i+vec3(0,1,1)),f-vec3(0,1,1)),dot(h3(i+vec3(1,1,1)),f-vec3(1,1,1)),u.x),u.y),u.z);}
vec3 blirik(vec3 p){
  p+=vec3(gn(p*3.1),gn(p*3.1+7.),gn(p*3.1+13.))*.12;
  float a=gn(p*6.2)+.55*gn(p*12.5+3.)+.22*gn(p*25.);
  vec3 tua=vec3(.003,.075,.036), muda=vec3(.03,.25,.13), putih=vec3(.86,.95,.86);
  vec3 c=mix(tua,muda,smoothstep(-.22,.1,a)); return mix(c,putih,smoothstep(.15,.33,a));
}`;

export function bahan() {
  const enamel = { roughness: .16, metalness: 0, clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: 1 };
  const blirik = new T.MeshPhysicalMaterial({ color: 0xffffff, ...enamel });
  blirik.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;attribute float aSeed;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position+vec3(aSeed*3.7,aSeed*9.1,0.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + DERAU).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=blirik(vP);');
  };
  const tali = new T.MeshStandardMaterial({ map: teksturTali(), roughness: .95 });
  return {
    blirik, tali,
    putih: new T.MeshPhysicalMaterial({ color: 0xf4f8f2, ...enamel, roughness: .22 }),
    tepi: new T.MeshPhysicalMaterial({ color: 0x06281c, ...enamel }),
    baja: new T.MeshStandardMaterial({ color: 0xdfe6e4, metalness: 1, roughness: .24 }),
    gagang: new T.MeshPhysicalMaterial({ color: 0xe8a200, roughness: .3, clearcoat: .8, clearcoatRoughness: .2 }),
    nasi: new T.MeshStandardMaterial({ color: 0xfffdf4, roughness: .55 }),
    nasiKuning: new T.MeshStandardMaterial({ color: 0xffc62e, roughness: .55 }),
    putihTelur: new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: .35, clearcoat: .5 }),
    kuningTelur: new T.MeshPhysicalMaterial({ color: 0xffa400, roughness: .18, clearcoat: 1 }),
    sate: new T.MeshPhysicalMaterial({ color: 0x7a2f10, roughness: .35, clearcoat: .7, clearcoatRoughness: .25 }),
    lidi: new T.MeshStandardMaterial({ color: 0xe2bf83, roughness: .8 }),
    kerupuk: new T.MeshStandardMaterial({ color: 0xfff0dc, roughness: .8 }),
    kerupukPink: new T.MeshStandardMaterial({ color: 0xff8aa6, roughness: .8 }),
    daun: new T.MeshPhysicalMaterial({ color: 0x3f8f2c, roughness: .5, clearcoat: .3 }),
    janur: new T.MeshPhysicalMaterial({ map: teksturAnyam(), roughness: .55, clearcoat: .25 }),
    kertas: new T.MeshStandardMaterial({ map: teksturSurat(), roughness: .9, side: T.DoubleSide }),
    cabai: new T.MeshPhysicalMaterial({ color: 0xd8240f, roughness: .2, clearcoat: 1 })
  };
}
const kanvas = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; };
function teksturTali() {
  return kanvas(64, 64, (g, w, h) => { g.fillStyle = '#f1d9a4'; g.fillRect(0, 0, w, h); g.lineWidth = 9; for (let i = -2; i < 5; i++) { g.strokeStyle = '#b98f4c'; g.beginPath(); g.moveTo(-10, i * 32 + 10); g.lineTo(w + 10, i * 32 - 32 + 5); g.stroke(); g.lineWidth = 3; g.strokeStyle = '#8a6630'; g.stroke(); g.lineWidth = 9; } });
}
function teksturAnyam() {
  return kanvas(128, 128, (g, w) => { const n = 4, u = w / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = (x + y) % 2; g.fillStyle = d ? '#c9d75a' : '#8fb53a'; g.fillRect(x * u, y * u, u, u); g.fillStyle = 'rgba(50,80,10,.35)'; if (d) { g.fillRect(x * u, y * u, u, 3); g.fillRect(x * u, y * u + u - 3, u, 3); } else { g.fillRect(x * u, y * u, 3, u); g.fillRect(x * u + u - 3, y * u, 3, u); } } });
}
function teksturSurat() {
  return kanvas(256, 256, (g, w, h) => { g.fillStyle = '#fffef8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#0f6b48'; g.lineWidth = 7; g.lineCap = 'round'; [50, 88, 126, 164, 202].forEach((y, i) => { g.beginPath(); g.moveTo(34, y); g.lineTo([215, 200, 222, 190, 120][i], y); g.stroke(); }); });
}

// Ruang studio kecil untuk pantulan: dinding merah muda dan jendela berkusen di kiri atas.
export function lingkungan(penggambar) {
  const s = new T.Scene(), kotak = (w, h, d, x, y, z, warna, terang = 1, ry = 0) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(warna).multiplyScalar(terang), side: T.DoubleSide })); m.position.set(x, y, z); m.rotation.y = ry; s.add(m); return m; };
  s.background = new T.Color(0xf3d3d8).multiplyScalar(.5);
  kotak(30, .1, 30, 0, -6, 0, 0xf7b0c0, .55); kotak(30, .1, 30, 0, 12, 0, 0xffffff, .9);
  for (const [x, y] of [[-1.15, 1.6], [1.15, 1.6], [-1.15, -1.6], [1.15, -1.6]]) { const g = kotak(2, 2.9, .1, 0, 0, 0, 0xffffff, 16); const p = new T.Group(); p.position.set(-6.5, 6.5, 8.5); p.lookAt(0, 0, 0); g.position.set(x, y, 0); p.add(g); s.add(p); }
  kotak(1.4, 9, .1, 10, 3, 3, 0xfff1df, 5, -1.2); kotak(8, .1, 2.5, 0, 9, -8, 0xffffff, 6);
  const g = new T.PMREMGenerator(penggambar), t = g.fromScene(s, .012).texture; g.dispose(); return t;
}
