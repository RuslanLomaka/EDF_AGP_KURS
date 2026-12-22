// Tips on words (articles with "worttipps: true"): mouse over, tap or keyboard. Three kinds:
//   .wort   a glossary word in the text: meaning, example, pronunciation and sound come from the word list of the page
//   .plus   an extra written in the text: something to know, a hint or a joke
//   help language: translations of words, tips, the short summary, buttons and the game texts, loaded from our own
//   server only after the learner chose a language. The choice stays in this browser (localStorage "hilfe-sprache").
(function () {
  'use strict';
  const wahl = document.querySelector('.hilfesprache');
  if (!wahl) return;
  const kern = window.kurs = window.kurs || {};
  const RTL = ['ar', 'fa'];
  const SCHLUESSEL = 'hilfe-sprache';
  const select = wahl.querySelector('select');
  let sprache = '', texte = null;

  const uebersetzung = (text, tag) => {
    const e = document.createElement(tag || 'p');
    e.className = 'uebersetzung';
    e.lang = sprache === 'ku' ? 'kmr' : sprache;
    e.dir = RTL.includes(sprache) ? 'rtl' : 'ltr';
    e.textContent = text;
    return e;
  };
  /** Translation for the game (abenteuer.js): {text, lang, dir} or null while no help language is chosen. */
  kern.hilfe = (bereich, id, i) => {
    const t = texte && texte[bereich] && texte[bereich][id];
    return t && t[i] ? { text: t[i], lang: sprache === 'ku' ? 'kmr' : sprache, dir: RTL.includes(sprache) ? 'rtl' : 'ltr' } : null;
  };

  // ------------------------------------------------------------------ help language
  const beschrifteKnopf = b => {
    const u = texte && texte.knoepfe[b.textContent.trim()];
    if (u) b.dataset.u = u; else if (b.dataset.u) delete b.dataset.u;
  };
  function wendeAn() {
    document.querySelectorAll('.uebersetzung.fest').forEach(e => e.remove());
    if (texte) {
      const fest = (ziel, text, tag) => { const u = uebersetzung(text, tag); u.classList.add('fest'); ziel.append(u); };
      document.querySelectorAll('.inhalt > .kurz li').forEach((li, i) => { if (texte.kurz[i]) fest(li, texte.kurz[i], 'span'); });
      document.querySelectorAll('.inhalt dt[id]').forEach(dt => { if (texte.woerter[dt.id]) fest(dt, texte.woerter[dt.id], 'span'); });
    }
    document.querySelectorAll('main button').forEach(beschrifteKnopf);
    schliesse();
    document.dispatchEvent(new Event(SCHLUESSEL));
  }
  function lade(code) {
    if (!code) { sprache = ''; texte = null; wendeAn(); return; }
    fetch(wahl.dataset.adresse + code + '.json?v=' + wahl.dataset.version)
      .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(t => { if (select.value === code) { sprache = code; texte = t; wendeAn(); } })
      .catch(() => { select.value = ''; });  // offline: the page stays German
  }
  let gemerkt = '';
  try { gemerkt = localStorage.getItem(SCHLUESSEL) || ''; } catch (e) { /* storage blocked: choose again next time */ }
  if ([...select.options].some(o => o.value === gemerkt)) select.value = gemerkt;
  select.addEventListener('change', () => {
    try {
      if (select.value) localStorage.setItem(SCHLUESSEL, select.value); else localStorage.removeItem(SCHLUESSEL);
    } catch (e) { /* the choice then lasts until the page is closed */ }
    lade(select.value);
  });
  wahl.hidden = false;
  // buttons that other scripts create or relabel later (quiz, cards, game)
  new MutationObserver(liste => {
    if (!texte) return;
    liste.forEach(m => {
      if (m.target.nodeType === 1 && m.target.tagName === 'BUTTON') beschrifteKnopf(m.target);
      m.addedNodes.forEach(n => {
        if (n.nodeType !== 1) return;
        if (n.tagName === 'BUTTON') beschrifteKnopf(n);
        n.querySelectorAll('button').forEach(beschrifteKnopf);
      });
    });
  }).observe(document.querySelector('main'), { childList: true, subtree: true });

  // ------------------------------------------------------------------ the tip itself
  const tipp = document.createElement('div');
  tipp.className = 'tipp';
  tipp.id = 'tipp';
  tipp.hidden = true;
  document.body.append(tipp);
  const ART = { wissen: '💡 Wussten Sie das?', tipp: '👉 Tipp', spass: '😄 Zum Schmunzeln' };
  let offen = null, fest = false, uhr = 0;

  function fuelle(e) {
    tipp.textContent = '';
    if (e.classList.contains('plus')) {
      const kopf = document.createElement('p');
      kopf.className = 'tipp-art';
      kopf.textContent = ART[e.dataset.art] || ART.wissen;
      const p = document.createElement('p');
      p.textContent = e.dataset.text;
      tipp.append(kopf, p);
      if (texte && texte.plus[e.id]) tipp.append(uebersetzung(texte.plus[e.id]));
      return;
    }
    const dt = document.getElementById(e.dataset.w);
    const dd = dt && dt.nextElementSibling;
    if (!dd) return;
    const kopf = document.createElement('p');
    kopf.className = 'tipp-wort';
    dt.childNodes.forEach(n => {
      if (n.nodeType === 1 && (n.matches('button') || n.matches('.uebersetzung'))) return;
      kopf.append(n.cloneNode(true));
    });
    const ton = dt.querySelector('button.vorlesen');
    if (ton && !ton.hidden) {
      const b = ton.cloneNode(true);
      b.addEventListener('click', () => ton.click());
      kopf.append(' ', b);
    }
    tipp.append(kopf);
    if (texte && texte.woerter[dt.id]) tipp.append(uebersetzung(texte.woerter[dt.id]));
    const p = document.createElement('p');
    p.innerHTML = dd.querySelector('p') ? dd.querySelector('p').innerHTML : dd.innerHTML;
    p.querySelectorAll('.wort').forEach(w => w.replaceWith(...w.childNodes));
    tipp.append(p);
  }
  function zeige(e, bleibt) {
    clearTimeout(uhr);
    if (offen === e) { fest = fest || bleibt; return; }
    schliesse();
    offen = e;
    fest = bleibt;
    fuelle(e);
    e.setAttribute('aria-expanded', 'true');
    e.setAttribute('aria-describedby', 'tipp');
    tipp.hidden = false;
    const r = e.getClientRects()[0], b = tipp.offsetWidth, h = tipp.offsetHeight;
    const leiste = document.querySelector('.schnellnav');
    const unten = innerHeight - (leiste && getComputedStyle(leiste).bottom === '0px' ? leiste.offsetHeight : 0);
    const oberhalb = r.bottom + h + 14 > unten && r.top - h - 14 > 0;
    tipp.style.left = Math.max(8, Math.min(document.documentElement.clientWidth - b - 8, r.left + r.width / 2 - b / 2)) + scrollX + 'px';
    tipp.style.top = (oberhalb ? r.top - h - 8 : r.bottom + 8) + scrollY + 'px';
    tipp.classList.toggle('oben', oberhalb);
  }
  function schliesse() {
    clearTimeout(uhr);
    if (!offen) return;
    offen.setAttribute('aria-expanded', 'false');
    offen.removeAttribute('aria-describedby');
    offen = null;
    fest = false;
    tipp.hidden = true;
  }
  const spaeterZu = () => { clearTimeout(uhr); if (!fest) uhr = setTimeout(schliesse, 220); };

  document.querySelectorAll('.wort, .plus').forEach(e => {
    e.tabIndex = 0;
    e.setAttribute('role', 'button');
    e.setAttribute('aria-expanded', 'false');
    e.removeAttribute('title');  // the plain browser hint is only for pages without JavaScript
    e.addEventListener('pointerenter', ev => {
      if (ev.pointerType !== 'mouse' || fest) return;
      clearTimeout(uhr);
      uhr = setTimeout(() => zeige(e, false), 130);
    });
    e.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse') spaeterZu(); });
    e.addEventListener('click', ev => {
      ev.stopPropagation();
      if (offen === e && fest) schliesse(); else zeige(e, true);
    });
    e.addEventListener('keydown', ev => {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      ev.preventDefault();
      if (offen === e) schliesse(); else zeige(e, true);
    });
    e.addEventListener('focus', () => { if (e.matches(':focus-visible')) zeige(e, false); });
    e.addEventListener('blur', () => { if (!fest) spaeterZu(); });
  });
  tipp.addEventListener('pointerenter', () => clearTimeout(uhr));
  tipp.addEventListener('pointerleave', spaeterZu);
  document.addEventListener('click', ev => { if (offen && !tipp.contains(ev.target)) schliesse(); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') schliesse(); });
  addEventListener('resize', schliesse);

  if (select.value) lade(select.value);
})();
