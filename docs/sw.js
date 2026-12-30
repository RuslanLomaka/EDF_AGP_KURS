// Service worker of the installed app (see webapp.py; the build writes it to /sw.js). Pages: fresh from the net, from the
// store when there is none. Files with ?v=<hash> never change: from the store first. Nothing is sent anywhere.
const NAME = 'kurs-' + "795736404f", VORRAT = ["/", "/programm/", "/aufwaermen/", "/offline/", "/assets/app/bild-32.png?v=d0909895", "/assets/app/apple-180.png?v=1ecf8005", "/assets/style.css?v=d0553de6", "/assets/tor.js?v=2b539742", "/assets/kern.js?v=2c15af88", "/assets/hinweis.js?v=0fdc2efe", "/assets/animation.js?v=c7151122", "/assets/stand.js?v=50afa394", "/assets/app.js?v=7a0a9222", "/assets/quiz.js?v=661343f8"], SEITEN = 'kurs-seiten', GRENZE = 120;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(NAME).then(c => c.addAll(VORRAT)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(alle => Promise.all(alle.filter(n => n.startsWith('kurs-') && n !== NAME && n !== SEITEN).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

async function merke(anfrage, antwort) {
  if (!antwort.ok || antwort.status !== 200 || antwort.redirected) return;
  const c = await caches.open(SEITEN), neu = new URL(anfrage.url);
  const alte = (await c.keys()).filter(k => { const u = new URL(k.url); return u.pathname === neu.pathname && u.search !== neu.search; });
  await Promise.all(alte.map(k => c.delete(k)));  // an older version of the same file
  await c.delete(anfrage);
  await c.put(anfrage, antwort);
  const mehr = (await c.keys()).filter(k => !new URL(k.url).searchParams.has('v'));  // pages, not scripts and pictures
  await Promise.all(mehr.slice(0, Math.max(0, mehr.length - GRENZE)).map(k => c.delete(k)));  // the oldest go first
}

const ausVorrat = (anfrage, wie) => caches.open(SEITEN).then(c => c.match(anfrage, wie)).then(a => a || caches.match(anfrage, wie));
const egal = { ignoreSearch: true };  // rather an older version of a file than none

async function frisch(anfrage, e) {
  const netz = fetch(anfrage).then(a => { e.waitUntil(merke(anfrage, a.clone()).catch(() => {})); return a; });
  const warte = new Promise(f => setTimeout(f, 5000));  // a very slow net: rather the stored page
  const erste = await Promise.race([netz.catch(() => null), warte]);
  if (erste) return erste;
  const alt = await ausVorrat(anfrage, egal);
  if (alt) return alt;
  return netz.catch(async () => (anfrage.mode === 'navigate' && await caches.match('/offline/')) || Response.error());
}

async function fest(anfrage, e) {
  return await ausVorrat(anfrage) || fetch(anfrage).then(a => { e.waitUntil(merke(anfrage, a.clone()).catch(() => {})); return a; })
    .catch(async () => await ausVorrat(anfrage, egal) || Response.error());
}

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || r.headers.has('range')) return;
  if (/\.(mp3|pdf|zip|docx|xlsx|exe)$/.test(u.pathname)) return;  // sounds and downloads come from the net
  e.respondWith(u.searchParams.has('v') ? fest(r, e) : frisch(r, e));
});
