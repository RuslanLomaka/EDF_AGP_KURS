// The door of the teacher view. On a teacher page: asks for the password and opens the page when it is right. The browser only
// compares a slow hash; nothing is sent. Until the tab is closed it remembers that the door is open (sessionStorage).
// The start page links to it. A short cut on every other page: five quick taps on the footer (not on a link) lead to the teacher view of this page. This keeps
// curious learners out, it is no real protection: the repository is public.
(function () {
  'use strict';
  const MERKER = 'lehrkraft-offen', TAPPER = 5, ZEIT = 3000;
  /** Address of the teacher view that belongs to a page; every page without one leads to the list of all lessons. */
  function ziel(pfad) {
    const m = pfad.match(/^(.*\/(?:artikel|edv-kurs)\/[a-z0-9-]+\/(?:en\/)?)(?:index\.html)?$/);
    return m ? m[1] + 'teacher/' : null;
  }
  /** Counts taps: true when the last five came within three seconds. */
  function zaehler() {
    let zeiten = [];
    return jetzt => {
      zeiten = [...zeiten, jetzt].slice(-TAPPER);
      return zeiten.length === TAPPER && jetzt - zeiten[0] <= ZEIT;
    };
  }
  if (typeof module !== 'undefined') { module.exports = { ziel, zaehler }; return; }

  const tor = document.getElementById('tor');
  if (!tor) {
    const fuss = document.querySelector('.site-footer');
    if (!fuss) return;
    const tipp = zaehler();
    fuss.addEventListener('click', ev => {
      if (ev.target.closest('a, button')) return;
      if (tipp(ev.timeStamp)) location.href = ziel(location.pathname) || fuss.querySelector('a').getAttribute('href') + 'teacher/';
    });
    return;
  }

  const { salz, runden, pruef } = tor.dataset;
  const oeffne = () => { document.body.classList.remove('zu'); tor.remove(); };
  try { if (sessionStorage.getItem(MERKER) === pruef) { oeffne(); return; } } catch (e) { /* storage blocked: ask on every page */ }
  const feld = tor.querySelector('input[type="password"]'), meldung = tor.querySelector('[role="status"]'), knopf = tor.querySelector('button');
  const bytes = t => Uint8Array.from(atob(t), z => z.charCodeAt(0));
  async function hash(passwort) {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(passwort.trim()), 'PBKDF2', false, ['deriveBits']);
    const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(salz), iterations: Number(runden) }, k, 256);
    return btoa(String.fromCharCode(...new Uint8Array(b)));
  }
  tor.addEventListener('submit', async ev => {
    ev.preventDefault();
    knopf.disabled = true;
    meldung.textContent = 'Einen Moment …';
    const richtig = await hash(feld.value).catch(() => '') === pruef;
    knopf.disabled = false;
    if (!richtig) { meldung.textContent = 'Das Passwort stimmt nicht.'; feld.select(); return; }
    try { sessionStorage.setItem(MERKER, pruef); } catch (e) { oeffne(); return; }
    location.reload();  // the other scripts measure the page, so they start again on the open one
  });
  feld.focus();
})();
