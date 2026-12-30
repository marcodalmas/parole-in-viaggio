// Fa funzionare il gioco senza connessione e gestisce gli aggiornamenti.
// A ogni nuova versione cambia VERSIONE qui e in gioco.js: l'app la scarica e la installa quando si tocca "Cerca aggiornamenti".
const VERSIONE = 'parole-1.1.0';
const FILE = ["./", "index.html", "gioco.js", "luoghi.js", "personaggi.js", "livelli.json", "manifest.webmanifest", "font/nunito-ext.woff2", "font/nunito.woff2", "font/righteous.woff2", "img/v_cagnolino.webp", "img/v_dinosauro.webp", "img/v_furgoncino.webp", "img/v_ninfea.webp", "img/v_sportiva.webp", "img/v_tartaruga.webp", "img/v_trattore.webp", "img/v_unicorno.webp", "icons/icona-180.png", "icons/icona-192.png", "icons/icona-512.png"];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSIONE).then(c => c.addAll(FILE.map(u => new Request(u, { cache: 'reload' }))))));
self.addEventListener('message', e => { if (e.data === 'salta') self.skipWaiting(); });
// Su github.io la cache è in comune con le altre app: si toccano solo quelle che iniziano per "parole-".
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('parole-') && x !== VERSIONE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSIONE).then(async c => (await c.match(e.request, { ignoreSearch: true })) || fetch(e.request).catch(async () => (e.request.mode === 'navigate' && await c.match('index.html')) || Response.error())));
});
