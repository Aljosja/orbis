/* Service worker van Wereldkaart.
   Alles (app, kaart, gegevens, vlaggen) staat na de installatie in één cache met de versie in de naam. Een nieuwe versie
   vult eerst haar eigen cache; de app biedt dan "Vernieuwen" aan en daarna verdwijnt de oude.
   Caches zijn gedeeld met andere apps op hetzelfde adres: raak alleen namen aan die met 'wereldkaart-' beginnen. */
const CACHE = 'wereldkaart-' + '__VERSIE__';
const BESTANDEN = ['__BESTANDEN__'];
const vul = () => caches.open(CACHE).then((c) => c.addAll(BESTANDEN.map((f) => new Request(f, { cache: 'reload' }))));

self.addEventListener('install', (e) => e.waitUntil(vul()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('wereldkaart-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', (e) => {
  if (e.data === 'nu') self.skipWaiting();
  // Een andere app op dit adres of de browser kan de cache wissen; vul hem dan opnieuw.
  if (e.data === 'controleer') e.waitUntil((async () => { const c = await caches.open(CACHE); if ((await c.keys()).length < BESTANDEN.length) await vul(); })().catch(() => {}));
});
self.addEventListener('fetch', (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), hit = await c.match(request, { ignoreSearch: true }) ?? (request.mode === 'navigate' ? await c.match('./') : null);
    return hit ?? fetch(request);
  })());
});
