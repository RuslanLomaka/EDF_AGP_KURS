// The detective task of a game (```abenteuer, scene with "art: akte"): an advert or message lies on the table. The learner taps
// the lines that look suspicious, uses a few ways to check the company, and puts a stamp on it: ECHT or FAKE. Nothing says
// before whether a tap was needed; a wrong tap explains why the line is normal. The content is checked in build.py; the rule
// for the points is tested in akte.test.js. With "brief: true" it is a letter from a firm: stamps IN ORDNUNG and FEHLER.
(function () {
  'use strict';
  const Aufgabe = typeof module !== 'undefined' ? require('./abenteuer-aufgabe.js') : window.abenteuerAufgabe;
  /** 2 points: right stamp, at most one mistake and at least one check. 1: right stamp. 0: wrong stamp. */
  const punkte = ({ echt, stempel, falsch, verpasst, geprueft }) => (stempel !== echt ? 0 : falsch + verpasst <= 1 && geprueft ? 2 : 1);
  if (typeof module !== 'undefined') { module.exports = { punkte }; return; }

  const WORTE = {
    fall: { lesen: 'Lesen Sie die Nachricht. Tippen Sie nur auf Zeilen, die verdächtig sind. Eine normale Zeile zählt als Fehler.', spur: '🔎 Spur! ', normal: '✗ Keine Spur. ',
      pruefen: 'Firma prüfen', pruefText: 'Gibt es die Firma wirklich? Prüfen Sie sie.', stempeln: 'Kann man dieser Nachricht vertrauen? Wählen Sie Ihren Stempel.',
      gut: 'ECHT', schlecht: 'FAKE', heisstGut: 'Die Firma gibt es, alles passt zusammen.', heisstSchlecht: 'Hier will jemand betrügen.',
      ohne: 'Sie haben die Firma nicht geprüft.', zuViel: n => n + (n > 1 ? ' normale Zeilen' : ' normale Zeile') + ' angetippt', zuWenig: n => n + (n > 1 ? ' Spuren' : ' Spur') + ' nicht gefunden',
      istGut: 'Das ist echt.', istSchlecht: 'Das ist ein Fake.', gefunden: 'Ihre Spuren', nichts: 'Sie haben keine Spur gefunden.',
      fehlt: n => 'Diese Spur' + (n > 1 ? 'en haben' : ' hat') + ' noch gefehlt: ', geraten: 'Aber Sie haben die Firma nicht geprüft. Geraten ist nicht ermittelt!' },
    brief: { lesen: 'Lesen Sie das Papier. Tippen Sie nur auf Zeilen, in denen ein Fehler steckt. Eine richtige Zeile zählt als Fehler.', spur: '🔎 Fehler gefunden! ', normal: '✗ Hier ist kein Fehler. ',
      pruefen: 'Nachsehen', pruefText: 'Stimmt das wirklich? Sehen Sie nach.', stempeln: 'Ist das Papier in Ordnung? Wählen Sie Ihren Stempel.',
      gut: 'IN ORDNUNG', schlecht: 'FEHLER', heisstGut: 'Alles stimmt, nichts muss geändert werden.', heisstSchlecht: 'Mindestens eine Sache ist falsch.',
      ohne: 'Sie haben nirgends nachgesehen.', zuViel: n => n + (n > 1 ? ' richtige Zeilen' : ' richtige Zeile') + ' angetippt', zuWenig: n => n + ' Fehler' + ' nicht gefunden',
      istGut: 'Dieses Papier ist in Ordnung.', istSchlecht: 'In diesem Papier stecken Fehler.', gefunden: 'Ihre Fehler-Liste', nichts: 'Sie haben keinen Fehler gefunden.',
      fehlt: n => (n > 1 ? 'Diese Fehler haben' : 'Dieser Fehler hat') + ' noch gefehlt: ', geraten: 'Aber Sie haben nirgends nachgesehen. Geraten ist nicht geprüft!' },
  };

  /** Three screens, one after the other: read, check, stamp. Then the verdict, first the reason and below it the stamped paper. */
  window.abenteuerSpiele.akte = class extends Aufgabe {
    static art = 'akte'; static zeilen = null;

    starte() {
      this.wort = this.s.brief ? WORTE.brief : WORTE.fall;
      this.gesehen = new Set();
      this.befunde = [];
      this.falsch = 0;
      this.w.modus('reden');
      this.lesen();
    }
    kopf(nr, was, text) {
      const { w } = this, e = w.el('p', 'ab-auftrag');
      e.append(w.el('small', 'ab-schritt', 'Schritt ' + nr + ' von 3: ' + was), w.ersetze(text));
      return e;
    }
    zeige(...teile) { this.w.setze(...teile); this.w.zeigeAlles(); }

    lesen() {
      const { s, w, wort } = this, blatt = this.blatt = w.el('div', 'ab-akte');
      blatt.append(w.el('p', 'ab-akte-kopf', s.kopf));
      s.zeilen.forEach((z, i) => {
        const b = w.knopf('ab-zeile', '', () => {
          if (this.gesehen.has(i)) return;
          this.gesehen.add(i);
          if (!z.spur) this.falsch += 1;
          w.ton(z.spur ? 'ja' : 'nein');
          b.classList.add(z.spur ? 'spur' : 'normal');
          b.setAttribute('aria-disabled', 'true');
          b.append(w.el('small', '', (z.spur ? wort.spur : wort.normal) + z.grund));
        });
        b.append(w.el('span', '', z.text));
        blatt.append(b);
      });
      this.zeige(this.kopf(1, 'lesen', s.frage), w.el('p', '', wort.lesen), blatt,
        this.mitUeberspringen(w.knopf('ab-knopf ab-zu-wegen', 'Weiter: ' + wort.pruefen, () => this.pruefen())));
    }

    pruefen() {
      const { s, w, wort, befunde } = this;
      const zeit = w.el('p', 'ab-frage'), wege = w.el('div', 'ab-weg-liste');
      const rest = () => s.zeit - befunde.length;
      const zeigeZeit = () => { zeit.textContent = rest() ? 'Sie haben Zeit für ' + rest() + ' von ' + s.wege.length + ' Wegen.' : 'Ihre Zeit zum Prüfen ist vorbei.'; };
      s.wege.forEach(q => {
        const b = w.knopf('ab-knopf ab-zweit ab-weg-pruefen', q.name, () => {
          befunde.push(q);
          w.ton('tick');
          const e = w.el('div', 'ab-befund');  // the finding takes the place of its button: nobody has to look for it
          e.append(w.el('strong', '', q.name + ': '), q.fund);
          b.replaceWith(e);
          if (!rest()) wege.querySelectorAll('button').forEach(x => { x.disabled = true; });
          zeigeZeit();
        });
        wege.append(b);
      });
      zeigeZeit();
      this.zeige(this.kopf(2, 'prüfen', wort.pruefText), zeit, wege, this.weiter('Weiter: Stempel wählen', () => this.stempeln(), 'ab-zu-stempel'));
    }

    stempeln() {
      const { s, w, wort } = this;
      const spuren = s.zeilen.filter((z, i) => z.spur && this.gesehen.has(i)).map(z => z.text);
      const wahl = w.el('div', 'ab-stempel-wahl');
      const knopf = (klasse, name, heisst, echt) => wahl.append(w.knopf('ab-knopf ' + klasse, 'Stempel: ' + name, () => this.urteil(echt)), w.el('p', '', heisst));
      knopf('ab-stempel-echt', wort.gut, wort.heisstGut, true);
      knopf('ab-stempel-fake', wort.schlecht, wort.heisstSchlecht, false);
      this.zeige(this.kopf(3, 'stempeln', wort.stempeln), wahl,
        this.notizen(wort.gefunden, [...(spuren.length ? spuren : [wort.nichts]), ...this.befunde.map(q => q.name + ': ' + q.fund)]));
    }

    urteil(echt) {
      const { s, w, wort, befunde, blatt } = this, stimmt = echt === !!s.echt;
      const verpasst = s.zeilen.filter((z, i) => z.spur && !this.gesehen.has(i));
      const p = punkte({ echt: !!s.echt, stempel: echt, falsch: this.falsch, verpasst: verpasst.length, geprueft: befunde.length });
      w.ton('stempel');
      const papier = blatt.cloneNode(true);
      papier.querySelectorAll('button').forEach(b => { b.disabled = true; });
      papier.append(w.el('span', 'ab-stempel ' + (echt ? 'ab-echt' : 'ab-fake'), echt ? wort.gut : wort.schlecht));
      const m = w.el('div', 'ab-merke ab-merke-' + (p ? 2 : 0));
      m.append(w.el('p', 'ab-urteil', 'Ihr Stempel: ' + (echt ? wort.gut : wort.schlecht) + (stimmt ? '. ✓ Das stimmt!' : '. ✗ Das stimmt nicht. ' + (s.echt ? wort.istGut : wort.istSchlecht))), w.el('p', '', s.loesung));
      if (verpasst.length) m.append(w.el('p', '', wort.fehlt(verpasst.length) + verpasst.map(z => '„' + z.text.replace(/[„“]/g, '') + '“').join(' · ')));
      if (p && !befunde.length) m.append(w.el('p', '', wort.geraten));
      const warum = [], summe = this.falsch + verpasst.length;  // what cost points, in plain words
      if (!stimmt) warum.push('Der Stempel war falsch.');
      if (!befunde.length) warum.push(wort.ohne);
      if (summe > 1) warum.push([this.falsch && wort.zuViel(this.falsch), verpasst.length && wort.zuWenig(verpasst.length)].filter(Boolean).join(', ') + '. Höchstens 1 Fehler ist erlaubt.');
      this.zeige(m, papier, this.weiter('Weiter', () => w.fertig(s, p, warum), 'ab-zum-ergebnis'));
    }
  };
})();
