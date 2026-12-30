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
    fall: { tippen: 'Tippen Sie auf Zeilen, die Ihnen verdächtig vorkommen.', spur: '🔎 Spur! ', pruefen: 'Firma prüfen', gut: 'ECHT', schlecht: 'FAKE',
      istGut: 'Das ist echt.', istSchlecht: 'Das ist ein Fake.', fehlt: n => 'Diese Spur' + (n > 1 ? 'en haben' : ' hat') + ' noch gefehlt: ',
      geraten: 'Aber Sie haben die Firma nicht geprüft. Geraten ist nicht ermittelt!' },
    brief: { tippen: 'Tippen Sie auf Zeilen, in denen ein Fehler steckt.', spur: '🔎 Fehler! ', pruefen: 'Nachsehen', gut: 'IN ORDNUNG', schlecht: 'FEHLER',
      istGut: 'Dieser Brief ist in Ordnung.', istSchlecht: 'In diesem Brief stecken Fehler.', fehlt: n => (n > 1 ? 'Diese Fehler haben' : 'Dieser Fehler hat') + ' noch gefehlt: ',
      geraten: 'Aber Sie haben nirgends nachgesehen. Geraten ist nicht geprüft!' },
  };

  window.abenteuerSpiele.akte = class extends Aufgabe {
    static art = 'akte'; static zeilen = null;

    starte() {
      const { s, w } = this;
      const wort = s.brief ? WORTE.brief : WORTE.fall;
      const gesehen = new Set(), befunde = [];
      let falsch = 0;
      w.modus('reden');
      const blatt = w.el('div', 'ab-akte'), wege = w.el('div', 'ab-wege');
      const meldung = w.el('p', 'ab-drin', wort.tippen);
      const zeit = w.el('p', 'ab-frage'), steuer = w.el('p', 'ab-steuer');
      blatt.append(w.el('p', 'ab-akte-kopf', s.kopf));
      s.zeilen.forEach((z, i) => {
        const b = w.knopf('ab-zeile', '', () => {
          if (gesehen.has(i)) return;
          gesehen.add(i);
          if (!z.spur) falsch += 1;
          w.ton(z.spur ? 'ja' : 'tick');
          b.classList.add(z.spur ? 'spur' : 'normal');
          b.setAttribute('aria-disabled', 'true');
          b.append(w.el('small', '', (z.spur ? wort.spur : '✓ Das ist normal. ') + z.grund));
        });
        b.append(w.el('span', '', z.text));
        blatt.append(b);
      });
      const rest = () => s.zeit - befunde.length;
      const zeigeZeit = () => { zeit.textContent = rest() ? wort.pruefen + ': Sie haben Zeit für ' + rest() + ' von ' + s.wege.length + ' Wegen.' : 'Ihre Zeit zum Prüfen ist vorbei. Was denken Sie?'; };
      const steuerWege = w.el('p', 'ab-steuer');
      s.wege.forEach(q => {
        const b = w.knopf('ab-knopf ab-zweit ab-weg-pruefen', q.name, () => {
          befunde.push(q);
          w.ton('tick');
          const e = w.el('div', 'ab-befund');
          e.append(w.el('strong', '', q.name + ': '), q.fund);
          wege.append(e);
          [...steuerWege.children].forEach(x => { x.disabled = x.disabled || x === b || !rest(); });
          zeigeZeit();
        });
        steuerWege.append(b);
      });
      const stemple = echt => {
        const verpasst = s.zeilen.filter((z, i) => z.spur && !gesehen.has(i));
        const p = punkte({ echt: !!s.echt, stempel: echt, falsch, verpasst: verpasst.length, geprueft: befunde.length });
        w.ton('stempel');
        const papier = blatt.cloneNode(true);
        papier.querySelectorAll('button').forEach(b => { b.disabled = true; });
        papier.append(w.el('span', 'ab-stempel ' + (echt ? 'ab-echt' : 'ab-fake'), echt ? wort.gut : wort.schlecht));
        const m = w.el('div', 'ab-merke ab-merke-' + (p ? 2 : 0));
        m.append(w.el('p', 'ab-urteil', echt === !!s.echt ? 'Der Stempel stimmt!' : 'Falscher Stempel: ' + (s.echt ? wort.istGut : wort.istSchlecht)), w.el('p', '', s.loesung));
        if (verpasst.length) m.append(w.el('p', '', wort.fehlt(verpasst.length) + verpasst.map(z => '„' + z.text.replace(/[„“]/g, '') + '“').join(' · ')));
        if (p && !befunde.length) m.append(w.el('p', '', wort.geraten));
        const mehr = w.el('p', 'ab-steuer');
        mehr.append(w.knopf('ab-knopf', 'Zum Ergebnis', () => w.fertig(s, p)));
        w.setze(papier, m, mehr);
        w.zeigeAlles();
      };
      steuer.append(w.knopf('ab-knopf ab-stempel-echt', 'Stempel: ' + wort.gut, () => stemple(true)), w.knopf('ab-knopf ab-stempel-fake', 'Stempel: ' + wort.schlecht, () => stemple(false)), w.ueberspringen(s));
      zeigeZeit();
      w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.frage)), meldung, blatt, zeit, steuerWege, wege, steuer);
      w.zeigeAlles();
    }
  };
})();
