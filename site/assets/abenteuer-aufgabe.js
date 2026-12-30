// The base class of all tasks in a game (```abenteuer, scene with "art"). Every task is a class of its own in abenteuer-<art>.js (the three oldest
// in abenteuer-spiele.js) and only says what is special about it; what all of them share stands here once.
//   class Gruft extends Aufgabe { starte() { … } }   abenteuer.js makes one object per scene and calls starte().
// Own values of a class: art (as in the YAML file), zeilen (height of its picture in tiles in the page: on a narrow and on a wide screen; null: the
// task is played on the map), anfang (where the text of a new screen begins), urteil (words in front of a wrong and a right answer).
(function () {
  'use strict';
  class Aufgabe {
    static art = '';
    static zeilen = [6, 8];
    static anfang = '.ab-dialog, .ab-auftrag, .ab-antwortkasten, .ab-frage';
    static urteil = ['✗ Leider nicht. ', '✓ Richtig! '];

    /** Points for mistakes: one may happen, with more than three it was guessing. */
    static punkte(fehler) { return fehler <= 1 ? 2 : fehler <= 3 ? 1 : 0; }

    /** s: the scene with its content; w: the tools of the game (werkzeug in abenteuer.js). */
    constructor(s, w) {
      this.s = s;
      this.w = w;
      this.z = w.stand();
      w.box.dataset.art = this.constructor.art;
      if (this.constructor.zeilen) this.z.zeilen = this.constructor.zeilen;
      this.mische = w.kern.mische || (x => x);
    }

    /** Runs the task; it ends with w.fertig(s, points). */
    starte() { throw new Error('starte() is missing in the task ' + this.constructor.art); }

    // The parts of the panel. They are fields, so that a task can take them out: const { kasten } = this
    /** Shows a new screen from its beginning. */
    zeigeText = () => this.w.zeigeText(this.constructor.anfang);
    /** The answer to a decision: right or wrong, and why. */
    kasten = (ok, vorne, text) => {
      const e = this.w.el('div', 'ab-antwortkasten ' + (ok ? 'gut' : 'falsch'));
      e.append(this.w.el('strong', '', this.constructor.urteil[ok ? 1 : 0] + vorne), ' ', this.w.ersetze(text));
      return e;
    };
    /** The row of buttons under a screen. */
    leiste = (...knoepfe) => { const e = this.w.el('p', 'ab-steuer'); e.append(...knoepfe); return e; };
    /** … with one button that leads on. */
    weiter = (text, tun, klasse = 'ab-naechste') => this.leiste(this.w.knopf('ab-knopf ' + klasse, text, tun));
    /** … with a button that has a name of its own, and others beside it. */
    knopfzeile = (klasse, text, tun, ...mehr) => this.leiste(this.w.knopf('ab-knopf ' + klasse, text, tun), ...mehr);
    /** … with the button to skip the task at its end. */
    mitUeberspringen = (...knoepfe) => this.leiste(...knoepfe, this.w.ueberspringen(this.s));
    /** A note with facts to look at. */
    notizen = (titel, saetze) => {
      const e = this.w.el('div', 'ab-notizbuch'), l = this.w.el('ul');
      l.append(...saetze.map(x => this.w.el('li', '', this.w.ersetze(x))));
      e.append(this.w.el('p', 'ab-name', titel), l);
      return e;
    };
  }
  if (typeof module !== 'undefined') module.exports = Aufgabe;
  else { window.abenteuerAufgabe = Aufgabe; window.abenteuerSpiele = {}; }
})();
