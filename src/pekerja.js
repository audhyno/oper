// Service worker: menerima file dari menu Bagikan di Android, dan membuat Oper tetap terbuka saat sinyal buruk.
const SIMPAN = 'oper-1', TITIPAN = 'oper-titipan';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => { for (const n of await caches.keys()) if (n.startsWith('oper-') && ![SIMPAN, TITIPAN].includes(n)) await caches.delete(n); await self.clients.claim(); })()));

async function titip(q) {
  const d = await q.formData(), c = await caches.open(TITIPAN); let i = 0;
  for (const k of await c.keys()) await c.delete(k);
  for (const f of d.getAll('file')) if (f instanceof File) await c.put(`/titipan/${i++}`, new Response(f, { headers: { 'X-Nama': encodeURIComponent(f.name), 'Content-Type': f.type || 'application/octet-stream' } }));
  const teks = ['title', 'text', 'url'].map(k => d.get(k)).filter(v => typeof v === 'string' && v).filter((v, j, a) => a.indexOf(v) === j).join('\n');
  if (teks && !i) await c.put('/titipan/teks', new Response(teks));
  return Response.redirect('/?titipan=1', 303);
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (u.origin !== location.origin) return;
  if (e.request.method === 'POST' && u.pathname === '/bagikan') return e.respondWith(titip(e.request));
  if (e.request.method !== 'GET' || u.pathname.startsWith('/api/')) return;
  const kunci = e.request.mode === 'navigate' ? '/' : e.request;
  e.respondWith((async () => {
    try { const r = await fetch(e.request); if (r.ok) { const salin = r.clone(); e.waitUntil(caches.open(SIMPAN).then(c => c.put(kunci, salin))); } return r; }
    catch (galat) { const r = await caches.match(kunci); if (r) return r; throw galat; }
  })());
});
