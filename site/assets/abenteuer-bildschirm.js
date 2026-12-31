// How a running game (```abenteuer) lies on the screen. Two layouts with the same methods; abenteuer.js asks the one that fits:
//   Seite: the game is a part of the page (tablets, computers, touch board); the page scrolls just as far as needed.
//   Vollbild: the game fills the phone; the picture is a square that never changes its size, only the text under it scrolls (.ab-voll in style.css).
// r is what the game gives them: box, kopf, buehne, feld, cv, sicht (the window into the world), T (size of a tile), kern and, always up to date,
// z (state), breite, hoehe (of the map), gross (the learner walks around or sees a picture of a task), neu() (measure and draw again).
(function () {
  'use strict';
  class Seite {
    constructor(r) { this.r = r; }

    /** How many tiles of the world the picture shows, and how many points of the canvas one of them gets. */
    groesse() {
      const { r } = this, { sicht, z } = r, w = r.buehne.clientWidth || 600, schmal = w < 560, eigene = z && z.zeilen;
      sicht.b = Math.min(r.breite, schmal ? 11 : 22);
      sicht.h = eigene ? z.zeilen[schmal ? 0 : 1] : Math.min(r.hoehe, r.gross ? (schmal ? 10 : 14) : (schmal ? 7 : 10));
      if (!r.gross && !eigene) sicht.b = Math.min(sicht.b, Math.round(sicht.h * 2.2));  // a talk in a low place: closer, not a thin strip
      if (!r.gross && z && !eigene && z.hoch) sicht.h = Math.min(sicht.h, z.hoch);
      this.leinwand(w);
    }
    leinwand(w) {
      const { cv, sicht, T } = this.r, f = Math.max(2, Math.min(6, Math.ceil(w * Math.min(window.devicePixelRatio || 1, 2) / (sicht.b * T))));
      cv.width = sicht.b * T * f;
      cv.height = sicht.h * T * f;
      cv.dataset.f = f;
    }

    /** The lowest line that is not hidden by the bar with the sections. */
    unten() {
      const leiste = document.querySelector('.schnellnav');
      return innerHeight - 8 - (leiste && getComputedStyle(leiste).bottom === '0px' ? leiste.offsetHeight : 0);
    }
    /** Scrolls only as far as needed: first head line, world and text; on small screens the world and the text; if even
     *  that is too much, the whole text, but never past its first line. */
    zeigeAlles() {
      const { r } = this, { z, kopf, buehne, feld, sicht } = r, oben = 66, unten = this.unten(), o = e => e.getBoundingClientRect().top;
      if (z && z.modus === 'reden' && !z.zeilen) {  // a talk with a long text: the picture gives way, so that the people stay in view
        const platz = Math.floor((unten - oben - (feld.getBoundingClientRect().bottom - buehne.getBoundingClientRect().bottom)) / (buehne.clientWidth / sicht.b));
        const hoch = Math.max(buehne.clientWidth < 560 ? 5 : 8, platz);
        if (hoch < sicht.h) { z.hoch = hoch; r.neu(); }
      }
      const ende = feld.getBoundingClientRect().bottom;
      if (this.klebt()) {  // a task on a small tablet: the picture stays at the top, the text starts right below it
        const klebt = parseFloat(getComputedStyle(buehne).top), text = o(feld.firstElementChild || feld) - klebt - buehne.offsetHeight - 8;
        if (o(buehne) <= klebt + 1 || ende > unten) window.scrollBy({ top: text, behavior: 'instant' });  // at once: the tasks measure right after this
        return;
      }
      if (o(kopf) >= oben && ende <= unten) return;
      let weg = o(feld) - oben;
      if (ende - o(kopf) <= unten - oben) weg = o(kopf) - oben;
      else if (ende - o(buehne) <= unten - oben) weg = o(buehne) - oben;
      else weg = Math.min(weg, ende - unten);
      r.kern.scrollSeite({ top: scrollY + weg });
    }
    /** Keeps the picture in one place, turn after turn: its top stays under the bar at the top, unless all of it fits anyway. */
    zeigeBuehne() {
      const { buehne, feld, kern } = this.r, oben = 58, o = buehne.getBoundingClientRect().top;
      if (o < oben - 2 || (o > oben + 2 && feld.getBoundingClientRect().bottom > this.unten())) kern.scrollSeite({ top: scrollY + o - oben });
    }
    /** A new screen of a task: everything in view, and its text (anfang: a selector) not behind the picture. */
    zeigeText(anfang) {
      this.zeigeAlles();
      this.nichtVerdeckt(this.r.feld.querySelector(anfang));
    }
    klebt() { return getComputedStyle(this.r.buehne).position === 'sticky'; }
    nichtVerdeckt(text) {
      const verdeckt = this.r.buehne.getBoundingClientRect().bottom + 8 - (text ? text.getBoundingClientRect().top : Infinity);
      if (this.klebt() && verdeckt > 0) window.scrollBy({ top: -verdeckt, behavior: 'instant' });
    }
  }

  class Vollbild extends Seite {
    // phones, and computers or boards with a wide window; a tablet held upright keeps the game in the page. The same line stands in style.css.
    static passt = matchMedia('(max-width: 40rem), (max-height: 30rem) and (pointer: coarse), (min-width: 60rem) and (min-aspect-ratio: 5/4)');

    /** pause: the button "Weiterspielen" that stays in the page while the game is closed. */
    constructor(r, pause) {
      super(r);
      this.pause = pause;
      addEventListener('popstate', () => this.schliesse());
      addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented) this.verlasse(); });
      Vollbild.passt.addEventListener('change', () => { if (!Vollbild.passt.matches && this.offen) this.verlasse(); else this.zeigePause(); });
      this.zeigePause();
      this.folgeNeuem();
    }
    /** What a tap adds to the screen (an answer, a reason, a finding) comes into view, above the button that sticks to the bottom. */
    folgeNeuem() {
      const { feld, box } = this.r;
      let getippt = 0;
      ['click', 'keydown'].forEach(a => box.addEventListener(a, () => { getippt = performance.now(); }, true));
      new MutationObserver(alle => {
        if (!this.offen || performance.now() - getippt > 600) return;
        if (alle.some(m => m.target === feld && m.removedNodes.length)) return;  // a whole new screen starts at its top
        const neu = alle.flatMap(m => [...m.addedNodes]).filter(n => n.nodeType === 1 && n.isConnected && n.textContent.trim() && !n.closest('.ab-steuer, .hilfe-text, .ab-knopf')).pop();
        if (neu) this.holeInsBild(neu);
      }).observe(feld, { childList: true, subtree: true });
    }
    holeInsBild(e) {
      const { feld } = this.r, letzte = feld.lastElementChild, r = e.getBoundingClientRect(), oben = feld.getBoundingClientRect().top + 4;
      const unten = Math.min(feld.getBoundingClientRect().bottom, letzte && getComputedStyle(letzte).position === 'sticky' && !letzte.contains(e) ? letzte.getBoundingClientRect().top : Infinity) - 4;
      if (r.bottom > unten) feld.scrollTop += Math.min(r.bottom - unten, r.top - oben);
      else if (r.top < oben) feld.scrollTop -= oben - r.top;
    }
    get offen() { return this.r.box.classList.contains('ab-voll'); }
    oeffne() {
      if (!Vollbild.passt.matches || this.offen) return;
      this.schalte(true);
      history.pushState({ spiel: true }, '');  // the back button leaves the game, not the lesson
      this.r.neu();
    }
    verlasse() { if (this.offen) history.back(); }  // popstate closes it
    schliesse() {
      if (!this.offen) return;
      this.schalte(false);
      this.r.neu();
      this.r.box.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      if (!this.pause.hidden) this.pause.firstElementChild.focus({ preventScroll: true });
    }
    schalte(an) {
      this.r.box.classList.toggle('ab-voll', an);
      document.documentElement.classList.toggle('ab-offen', an);
      for (let e = this.r.box; e !== document.body; e = e.parentElement) {  // the Tab key stays in the game
        for (const n of e.parentElement.children) if (n !== e && !n.matches('.tipp, script')) n.inert = an;
      }
      this.zeigePause();
    }
    zeigePause() { this.pause.hidden = !this.r.z || this.offen || !Vollbild.passt.matches; }

    groesse() {
      const { r } = this, { sicht, z } = r;
      const w = r.buehne.clientWidth || 300, felder = Math.max(10, Math.min(14, Math.round(w / 52)));  // a big picture shows more of the world
      sicht.b = sicht.h = z && z.zeilen ? 11 : Math.min(felder, r.breite, r.hoehe);
      this.leinwand(w);
    }
    zeigeAlles() { this.r.feld.scrollTop = 0; }
    zeigeBuehne() {}  // the picture never moves
    nichtVerdeckt() {}
  }
  window.abenteuerBildschirm = { Seite, Vollbild };
})();
