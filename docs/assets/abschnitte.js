// Every page with a quick navigation (lessons, numbered articles): the bar at the bottom can have one row (phones) or
// several (Tafelansicht). The page keeps exactly that much room below its end, so the last lines and the footer never
// hide behind the bar.
(function () {
  const nav = document.querySelector('.schnellnav');
  if (!nav) return;
  const merke = () => document.documentElement.style.setProperty('--schnellnav-h', Math.ceil(nav.getBoundingClientRect().height) + 'px');
  if ('ResizeObserver' in window) new ResizeObserver(merke).observe(nav);
  else window.addEventListener('resize', merke, { passive: true });
  merke();
})();

// Articles with numbered sections ('abschnittsnummern: true'): the quick navigation marks the section on the screen,
// and the slim bar at the top names it – like in lessons, but without progress (lektion.js does that there).
(function () {
  const nav = document.querySelector('.schnellnav');
  const leiste = document.querySelector('.fortschritt.nur-abschnitt');
  if (!nav || !leiste) return;
  const links = [...nav.querySelectorAll('a')];
  const ziele = links.map(l => ({ l, h: document.getElementById(l.hash.slice(1)) })).filter(z => z.h);
  if (!ziele.length) return;
  const fsNr = leiste.querySelector('.fs-nr');
  const fsTitel = leiste.querySelector('.fs-titel');
  let aktiv = null;

  // the section on the screen: the last heading above the upper third
  function setze() {
    const grenze = window.innerHeight * 0.3;
    let neu = ziele[0];
    for (const z of ziele) {
      if (z.h.getBoundingClientRect().top <= grenze) neu = z;
      else break;
    }
    if (neu === aktiv) return;
    aktiv = neu;
    links.forEach(l => {
      if (l === neu.l) l.setAttribute('aria-current', 'true');
      else l.removeAttribute('aria-current');
    });
    fsNr.textContent = neu.l.querySelector('.nr').textContent;
    fsTitel.textContent = neu.l.querySelector('.titel').textContent;
  }

  let geplant = false;
  window.addEventListener('scroll', () => {
    if (geplant) return;
    geplant = true;
    requestAnimationFrame(() => { geplant = false; setze(); });
  }, { passive: true });
  window.addEventListener('resize', setze, { passive: true });
  leiste.hidden = false;
  setze();
})();

// The slim bar on phones and tablets: back, the section on the screen, next. A tap on the section opens the list of all
// sections above the bar. The list itself is the source: whoever marks a section there (above, or lektion.js) also
// changes the bar.
(function () {
  const nav = document.querySelector('.schnellnav');
  const leiste = nav && nav.querySelector('.sn-leiste');
  if (!leiste) return;
  const hole = k => leiste.querySelector(k);
  const jetzt = hole('.sn-jetzt'), vor = hole('.sn-vor'), nach = hole('.sn-nach'), liste = nav.querySelector('ol');
  // in the order of the page: the help section stands last in the list, but not always on the page
  const links = [...liste.querySelectorAll('a')].map(l => ({ l, h: document.getElementById(l.hash.slice(1)) })).filter(z => z.h)
    .sort((a, b) => (a.h.compareDocumentPosition(b.h) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  if (!links.length) return;
  const war = new Map();  // what stood there last: the page may show it translated (englisch.js)
  const setze = (e, t) => { if (war.get(e) !== t) { war.set(e, t); e.textContent = t; } };

  function zeige() {
    const i = Math.max(0, links.findIndex(z => z.l.hasAttribute('aria-current'))), l = links[i].l;
    const nr = l.querySelector('.nr').textContent;
    setze(hole('.nr'), nr);
    setze(hole('.sn-titel'), l.querySelector('.titel').textContent);
    setze(hole('.sn-ort'), nr === '?' ? '' : 'Abschnitt ' + nr + ' von ' + leiste.dataset.zahl);
    setze(hole('.sn-stand'), l.dataset.stand || '');
    jetzt.classList.toggle('fertig', l.classList.contains('fertig'));
    jetzt.style.setProperty('--p', l.style.getPropertyValue('--p') || 0);
    vor.disabled = i === 0;
    nach.disabled = i === links.length - 1;
  }
  // one tick later, so that the English page translates the text before anybody else sees it
  new MutationObserver(() => queueMicrotask(zeige)).observe(liste, { subtree: true, attributes: true, attributeFilter: ['aria-current', 'class', 'style', 'data-stand'] });
  zeige();

  const offen = () => nav.classList.contains('offen');
  function klappe(auf, fokus) {
    nav.classList.toggle('offen', auf);
    jetzt.setAttribute('aria-expanded', String(auf));
    if (auf) {
      const l = liste.querySelector('[aria-current]') || links[0].l, blatt = nav.querySelector('.sn-blatt');
      blatt.scrollTop = l.offsetTop - (blatt.clientHeight - l.offsetHeight) / 2;
      l.focus({ preventScroll: true });
    } else if (fokus) jetzt.focus();
  }
  jetzt.addEventListener('click', () => klappe(!offen(), true));
  liste.addEventListener('click', e => { if (e.target.closest('a')) klappe(false); });
  document.addEventListener('click', e => { if (offen() && (e.target === nav || !nav.contains(e.target))) klappe(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && offen()) klappe(false, true); });
  nav.addEventListener('focusout', e => { if (offen() && e.relatedTarget && !nav.contains(e.relatedTarget)) klappe(false); });

  // back and next; several quick taps count from the last goal, not from where the page is just scrolling past
  let ziel = -1, uhr = 0;
  function gehe(schritt) {
    let i = ziel;
    if (i < 0) {
      i = links.findIndex(z => z.l.hasAttribute('aria-current'));
      if (schritt > 0 && links[0].h.getBoundingClientRect().top > innerHeight * 0.3) i = -1;  // still above the first section
    }
    ziel = Math.min(links.length - 1, Math.max(0, i + schritt));
    klappe(false);
    links[ziel].l.click();
    clearTimeout(uhr);
    uhr = setTimeout(() => { ziel = -1; }, 900);
  }
  vor.addEventListener('click', () => gehe(-1));
  nach.addEventListener('click', () => gehe(1));
})();

// Tafelansicht for the touch board: a button under the title switches to big print with big number buttons at the
// bottom. The choice lives only in the address (?tafel), so a bookmark opens the board view directly; nothing is
// stored. Hidden on phones (CSS).
(function () {
  const nav = document.querySelector('.schnellnav');
  if (!nav) return;
  const nachDem = document.querySelector('main .meta') || document.querySelector('main h1');
  if (!nachDem) return;
  const html = document.documentElement;
  const knopf = document.createElement('button');
  knopf.type = 'button';
  knopf.className = 'tafel-knopf';
  const setze = (an, merken) => {
    html.classList.toggle('tafel', an);
    knopf.textContent = an ? 'Normale Ansicht' : 'Tafelansicht';
    knopf.title = an ? 'Zurück zur normalen Größe' : 'Große Schrift und große Zahlen-Knöpfe für die interaktive Tafel';
    knopf.setAttribute('aria-pressed', an ? 'true' : 'false');
    if (merken) history.replaceState(history.state, '', location.pathname + (an ? '?tafel' : '') + location.hash);
  };
  knopf.addEventListener('click', () => setze(!html.classList.contains('tafel'), true));
  nachDem.after(knopf);
  setze(new URLSearchParams(location.search).has('tafel'), false);
})();
