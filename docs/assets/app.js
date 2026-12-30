// The site as an app: a popup once a week on phones and tablets that do not have the app yet, the button "Jetzt installieren" where the
// browser offers it, and offline pages inside the installed app. The browser keeps only one date or "installiert" (localStorage).
(function () {
  'use strict';
  const MERKER = 'app-hinweis', WOCHE = 7 * 24 * 3600 * 1000;
  const lies = () => { try { return localStorage.getItem(MERKER) || ''; } catch (e) { return null; } };  // null: storage blocked
  const merke = x => { try { localStorage.setItem(MERKER, x); } catch (e) { /* storage blocked */ } };
  const $$ = s => [...document.querySelectorAll(s)];
  const fenster = document.getElementById('app-fenster');

  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone === true) {
    document.documentElement.classList.add('als-app');
    $$('.app-da').forEach(e => { e.hidden = false; });
    merke('installiert');
    if ('serviceWorker' in navigator && !document.documentElement.dataset.basis) navigator.serviceWorker.register('/sw.js').catch(() => { /* works without, only not offline */ });
    return;
  }

  const ua = navigator.userAgent, iphone = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const handy = iphone || /Android/.test(ua);
  const weg = iphone ? 'iphone' : /SamsungBrowser/.test(ua) ? 'samsung' : /Firefox/.test(ua) ? 'firefox' : handy ? 'chrome' : 'pc';
  $$('.app-weg[data-weg="' + weg + '"]').forEach(e => { e.open = true; });
  $$('.app-schritte [data-weg="' + weg + '"]').forEach(e => { e.hidden = false; });

  let angebot = null;  // the browser itself can install (Chrome, Edge, Samsung Internet)
  const schliesse = () => { if (fenster && fenster.open) fenster.close(); };
  addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    angebot = e;
    if (lies() === 'installiert') merke(String(Date.now()));  // it is not there (any more): ask again in a week
    $$('.app-direkt').forEach(x => { x.hidden = false; });
    if (fenster) fenster.querySelector('details').open = false;
  });
  addEventListener('appinstalled', () => { merke('installiert'); schliesse(); $$('.app-direkt').forEach(x => { x.hidden = true; }); });
  $$('.app-installieren').forEach(k => k.addEventListener('click', async () => {
    if (!angebot) return;
    const a = angebot;
    angebot = null;
    a.prompt();
    const { outcome } = await a.userChoice;
    if (outcome === 'accepted') merke('installiert');
    $$('.app-direkt').forEach(x => { x.hidden = true; });
    schliesse();
  }));

  if (!fenster || !handy || typeof fenster.show !== 'function') return;
  const faellig = () => { const x = lies(); return x !== null && x !== 'installiert' && !(Math.abs(Date.now() - Number(x)) < WOCHE); };
  if (!faellig()) return;
  fenster.querySelector('.app-spaeter').addEventListener('click', schliesse);
  fenster.querySelector('.app-fertig').addEventListener('click', () => { merke('installiert'); schliesse(); });

  const zeige = async () => {
    if (!faellig() || document.querySelector('.ab-voll') || document.documentElement.classList.contains('tafel')) return;
    if (navigator.getInstalledRelatedApps) {
      const da = await navigator.getInstalledRelatedApps().catch(() => []);
      if (da.length) { merke('installiert'); return; }
    }
    merke(String(Date.now()));
    if (!angebot) fenster.querySelector('details').open = true;
    fenster.show();
  };
  // never two windows at once: first the daily notice, then this one
  const hinweis = document.getElementById('hinweis-dialog'), bald = () => setTimeout(zeige, 1500);
  if (hinweis && hinweis.open) hinweis.addEventListener('close', bald, { once: true }); else bald();
})();
