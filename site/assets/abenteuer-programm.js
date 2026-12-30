// The programming task of a game (```abenteuer, scene with "art: programm"): the learner puts instruction cards into an order, then
// a robot carries them out one by one, literally. At the first wrong card it stops and shows what goes wrong; the good
// beginning stays, the rest is repaired. The content is checked in build.py; the rules are tested in programm.test.js.
(function () {
  'use strict';
  const Aufgabe = typeof module !== 'undefined' ? require('./abenteuer-aufgabe.js') : window.abenteuerAufgabe;
  /** plan: numbers of the cards (0 to n - 1 are the steps in the right order, higher numbers are traps).
   *  Returns the place of the first wrong card, plan.length when steps are still missing, or -1 when all is right. */
  const fehlerBei = (plan, n) => { const i = plan.findIndex((k, platz) => k !== platz || platz >= n); return i >= 0 ? i : plan.length < n ? plan.length : -1; };
  /** The first mistake is part of programming; with more than three it was guessing. */
  const { punkte } = Aufgabe;
  if (typeof module !== 'undefined') { module.exports = { fehlerBei, punkte }; return; }

  window.abenteuerSpiele.programm = class extends Aufgabe {
    static art = 'programm'; static zeilen = null;

    starte() {
      const { s, w, z } = this;
      const n = s.schritte.length, karten = [...s.schritte, ...s.fallen];
      const vorrat = (w.kern.mische || (x => x))(karten.map((_, i) => i));
      let plan = [], stopps = 0, uhr = 0;
      const wer = s.fuehrt || 'der Roboter', heisst = s.plan || 'Programm';  // who carries it out, what the plan is called
      w.modus('reden');
      z.ende = () => clearTimeout(uhr);
      const liste = w.el('ol', 'ab-programm'), wahl = w.el('div', 'ab-befehle'), meldung = w.el('p', 'ab-drin'), steuer = w.el('p', 'ab-steuer');
      meldung.setAttribute('aria-live', 'polite');
      const zeige = (fokus) => {
        liste.replaceChildren(...plan.map((k, platz) => {
          const li = w.el('li'), b = w.knopf('ab-befehl', karten[k].text, () => { plan.splice(platz, 1); w.ton('tick'); zeige(wahl); });
          b.setAttribute('aria-label', karten[k].text + ': wieder herausnehmen');
          li.append(b);
          return li;
        }));
        if (!plan.length) liste.append(w.el('li', 'ab-leer', 'Noch leer. Tippen Sie unten auf den ersten Befehl.'));
        wahl.replaceChildren(...vorrat.filter(k => !plan.includes(k)).map(k => {
          const b = w.knopf('ab-befehl', karten[k].text, () => { plan.push(k); meldung.textContent = ''; w.ton('tick'); zeige(wahl); });
          b.dataset.nr = k;
          return b;
        }));
        start.disabled = !plan.length;
        if (fokus) (fokus.querySelector('button') || start).focus({ preventScroll: true });
      };
      const laufe = () => {
        const halt = fehlerBei(plan, n), zeilen = [...liste.children];
        [...liste.querySelectorAll('button'), ...wahl.querySelectorAll('button'), start].forEach(b => { b.disabled = true; });
        const schritt = i => {
          if (i !== halt && i < plan.length) {
            zeilen[i].classList.add('gut');
            zeilen[i].append(w.el('small', '', '✓ ' + karten[plan[i]].tut));
            w.ton('ja');
            uhr = setTimeout(() => schritt(i + 1), w.ruhig.matches ? 0 : 700);
            return;
          }
          if (halt < 0) {
            w.ton('fund');
            meldung.textContent = '✓ ' + s.fertig;
            const mehr = w.knopf('ab-knopf', 'Zum Ergebnis', () => w.fertig(s, punkte(stopps), stopps));
            steuer.replaceChildren(mehr);
            mehr.focus({ preventScroll: true });
            return;
          }
          stopps += 1;
          w.ton('funke');
          const k = plan[i], falsch = k === undefined ? wer[0].toUpperCase() + wer.slice(1) + ' wartet. In Ihrem ' + heisst + ' fehlt noch etwas.' : k < n ? s.schritte[k].zufrueh : karten[k].panne;
          meldung.textContent = '⚠ Halt bei Befehl ' + (i + 1) + '! ' + falsch;
          if (zeilen[i] && k !== undefined) zeilen[i].classList.add('falsch');
          const nochmal = w.knopf('ab-knopf ab-reparieren', heisst + ' reparieren', () => { plan = plan.slice(0, i); steuer.replaceChildren(start, w.ueberspringen(s)); zeige(wahl); });
          steuer.replaceChildren(nochmal, w.ueberspringen(s));
          nochmal.focus({ preventScroll: true });
        };
        schritt(0);
      };
      const start = w.knopf('ab-knopf ab-start', heisst + ' starten', laufe);
      steuer.append(start, w.ueberspringen(s));
      w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.frage)), w.el('p', 'ab-frage', 'Ihr ' + heisst + ':'), liste, meldung, w.el('p', 'ab-frage', 'Diese Befehle kennt ' + wer + ' (nicht alle sind gut):'), wahl, steuer);
      zeige();
      w.zeigeAlles();
    }
  };
})();
