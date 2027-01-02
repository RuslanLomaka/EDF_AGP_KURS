// The hall with three doors in a game (```abenteuer, scene with "art: schalter"). People stand in a queue, a penguin calls the numbers. For each
// of them the learner says which door is the right one and then answers one question: when, how, with what? Every mistake costs time, and the
// customer melts a little. Checked in aufgaben.py; the rules are tested in schalter.test.js.
(function () {
  'use strict';
  const Aufgabe = typeof module !== 'undefined' ? require('./abenteuer-aufgabe.js') : window.abenteuerAufgabe;
  const { punkte } = Aufgabe;
  /** How tall a customer still is (1 = as on arrival) after n mistakes with this person; nobody melts away. */
  const hoehe = n => Math.max(0.7, 1 - n * 0.15);
  if (typeof module !== 'undefined') { module.exports = { punkte, hoehe }; return; }

  const FARBE = ['#1d4ed8', '#b45309', '#0f766e'];
  const KULISSE = {
    eis(g, b, h, m) {
      g.fillStyle = '#bfe3f2'; g.fillRect(0, 0, b, h); g.fillStyle = '#a9d5e8';
      for (let y = 0, r = 0; y < h; y += m * 12, r++) { g.fillRect(0, y, b, m); for (let x = (r % 2) * m * 12; x < b; x += m * 24) g.fillRect(x, y, m, m * 12); }
      g.fillStyle = '#ffffff'; for (let x = 0, i = 0; x < b; x += m * 7, i++) g.fillRect(x, 0, m * 3, m * (4 + (i * 5) % 9));  // icicles
    },
    tau(g, b, h, m) {
      g.fillStyle = '#cfe8d2'; g.fillRect(0, 0, b, h); g.fillStyle = '#bcdcc0'; for (let x = 0; x < b; x += m * 16) g.fillRect(x, 0, m * 6, h);
      g.fillStyle = '#7cc0e0'; for (let x = m * 5, i = 0; x < b; x += m * 23, i++) { g.fillRect(x, m * (3 + (i * 7) % 11), m, m * 3); g.fillRect(x + m * 9, m * (9 + (i * 5) % 8), m, m * 3); }
    },
    sommer(g, b, h, m) {
      g.fillStyle = '#ffe3a8'; g.fillRect(0, 0, b, h);
      for (let x = 0, i = 0; x < b; x += m * 12, i++) { g.fillStyle = i % 2 ? '#ffffff' : '#f0788c'; g.fillRect(x, 0, m * 12, m * 12); g.beginPath(); g.arc(x + m * 6, m * 12, m * 6, 0, Math.PI); g.fill(); }
    },
  };

  /** schalter: kulisse, frage, tueren [3 names], kunden [{wer (id in team), sagt, tuer (0 to 2), darum, dann {frage, wege [3, the right one first],
   *  darum}}], optional zettel [facts], fertig */
  window.abenteuerSpiele.schalter = class extends Aufgabe {
    static art = 'schalter';

    starte() {
      const { s, w, z, mische, zeigeText, kasten, weiter, notizen } = this;
      let nr = 0, fehler = 0, hier = 0, offen = -1, falsch = -1, seit = performance.now(), laeuft = false;
      const figur = a => a.wesen ? w.bilder.figur(a, 'unten', 0) : null;
      z.eigenesBild = (g, t, b, h) => {
        const ruhig = w.ruhig.matches, m = Math.max(1, h / 130), an = ruhig ? 1 : Math.min(1, (t - seit) / 800);
        KULISSE[s.kulisse](g, b, h, m);
        g.fillStyle = s.kulisse === 'eis' ? '#8fc0d8' : s.kulisse === 'tau' ? '#8fb899' : '#d9a95f'; g.fillRect(0, h * 0.8, b, h);
        g.fillStyle = 'rgba(255, 255, 255, 0.35)'; for (let x = 0; x < b; x += m * 30) g.fillRect(x, h * 0.86, m * 14, m);
        g.imageSmoothingEnabled = false;
        // three doors with colour and number; the right one opens
        const tb = Math.min(b * 0.2, h * 0.34), th = h * 0.5, ty = h * 0.3, mitte = i => b * 0.5 + (i - 1) * tb * 1.4;
        [0, 1, 2].forEach(i => {
          const auf = offen === i ? an : 0, x = mitte(i) + (!ruhig && falsch === i && t - seit < 600 ? Math.sin(t / 25) * m * 1.6 : 0);
          g.fillStyle = '#35506b'; g.fillRect(x - tb / 2 - m * 2, ty - m * 2, tb + m * 4, th + m * 2); g.fillStyle = '#fff3c4'; g.fillRect(x - tb / 2, ty, tb, th);
          g.fillStyle = FARBE[i]; g.fillRect(x - tb / 2, ty, tb * (1 - auf * 0.82), th);
          if (auf < 0.5) { g.fillStyle = 'rgba(255, 255, 255, 0.28)'; g.fillRect(x - tb * 0.36, ty + th * 0.1, tb * 0.72, th * 0.3); g.fillStyle = '#ffd34d'; g.fillRect(x + tb * 0.3, ty + th * 0.55, m * 4, m * 4); }
          g.fillStyle = '#ffffff'; g.fillRect(x - m * 9, ty - m * 19, m * 18, m * 15); g.fillStyle = FARBE[i]; g.font = 'bold ' + Math.round(m * 13) + 'px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), x, ty - m * 11);
        });
        // the penguin with the number; the chosen figure beside it
        const male = (bild, x, k, hoch = 1) => g.drawImage(bild, x - bild.width * k / 2, h * 0.97 - bild.height * k * hoch, bild.width * k, bild.height * k * hoch);
        male(w.bilder.figur({ wesen: 'pinguin' }, 'rechts', 0), b * 0.09, h * 0.3 / 26);
        if (laeuft && nr < s.kunden.length) {
          g.fillStyle = '#1f2937'; g.fillRect(b * 0.02, h * 0.5, m * 24, m * 15); g.fillStyle = '#ffd34d'; g.font = 'bold ' + Math.round(m * 11) + 'px Arial, sans-serif'; g.textAlign = 'center'; g.fillText(String(nr + 1), b * 0.02 + m * 12, h * 0.5 + m * 8);
          for (let i = Math.min(s.kunden.length - 1, nr + 2); i >= nr; i--) {  // the queue: the person in front, two behind
            const a = w.team[s.kunden[i].wer].aussehen, vorn = i === nr, k = h * (vorn ? 0.44 : 0.32) / 34, geht = vorn && offen >= 0 ? an : 0;
            const x = vorn ? b * 0.5 + (mitte(Math.max(0, offen)) - b * 0.5) * geht : b * (0.8 + (i - nr - 1) * 0.12), bild = figur(a) || w.bilder.figur(a, 'unten', 0);
            g.globalAlpha = geht > 0.85 ? 1 - (geht - 0.85) / 0.15 * 0.5 : 1;
            if (vorn && hier) { g.fillStyle = '#3d8fbd'; g.beginPath(); g.ellipse(x, h * 0.965, m * (22 + hier * 5), m * 4, 0, 0, 7); g.fill(); }
            male(bild, x, k * (1 - geht * 0.2), vorn && a.wesen ? hoehe(hier) : 1); g.globalAlpha = 1;
          }
        }
      };
      const zettel = () => s.zettel ? [notizen('Das wissen Sie', s.zettel)] : [];
      const rede = () => {
        const q = s.kunden[nr], wer = w.team[q.wer], e = w.el('div', 'ab-dialog'), r = w.el('div', 'ab-rede'), name = w.el('p', 'ab-name', wer.name), bild = w.bilder.portrait(wer.aussehen, hier ? 'verwirrt' : 'froh');
        bild.className = 'ab-portrait'; bild.setAttribute('aria-hidden', 'true');
        name.append(w.el('small', '', wer.rolle + ' · Nummer ' + (nr + 1) + ' von ' + s.kunden.length));
        r.append(name, w.el('p', 'ab-text', w.ersetze(q.sagt))); e.append(bild, r);
        return e;
      };
      function kunde() {
        const wahl = w.el('div', 'ab-karten ab-tueren');
        hier = 0; offen = falsch = -1; seit = performance.now();
        wahl.append(...s.tueren.map((x, i) => w.knopf('ab-stellung ab-tuer ab-tuer-' + i, (i + 1) + ' ' + x, () => oeffne(i))));
        w.setze(rede(), w.el('p', 'ab-frage ab-sichtbar', w.ersetze(s.frage)), wahl, ...zettel(), w.ueberspringen(s));
        zeigeText();
      }
      function oeffne(i) {
        const q = s.kunden[nr], ok = i === q.tuer;
        if (!ok) { fehler += 1; hier += 1; falsch = i; }
        seit = performance.now(); w.ton(ok ? 'ja' : 'nein');
        w.setze(kasten(ok, ok ? '' : 'Hier passt Tür ' + (q.tuer + 1) + ': ' + s.tueren[q.tuer] + '. ', q.darum), weiter('Weiter', dann));
        zeigeText();
      }
      function dann() {
        const v = s.kunden[nr].dann, wahl = w.el('div', 'ab-antworten');
        falsch = -1;
        wahl.append(...mische(v.wege.map((x, i) => [x, i])).map(([x, i]) => w.knopf('ab-antwort ab-weg', w.ersetze(x), () => {
          if (i) { fehler += 1; hier += 1; }
          offen = s.kunden[nr].tuer; seit = performance.now(); w.ton(i ? 'nein' : 'gut');
          w.setze(kasten(!i, i ? 'Richtig ist: ' + v.wege[0] + ' ' : '', v.darum), weiter(nr + 1 < s.kunden.length ? 'Nächste Nummer' : 'Weiter', () => { nr += 1; if (nr < s.kunden.length) kunde(); else schluss(); }));
          zeigeText();
        })));
        w.setze(rede(), w.el('p', 'ab-frage ab-sichtbar', w.ersetze(v.frage)), wahl);
        zeigeText();
      }
      function schluss() {
        w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.fertig)), weiter('Zum Ergebnis', () => w.fertig(s, punkte(fehler), fehler)));
        zeigeText();
      }
      w.modus('spiel');
      w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.auftakt)), ...zettel(), this.mitUeberspringen(w.knopf('ab-knopf ab-aufklappen', 'Erste Nummer aufrufen', () => { laeuft = true; w.ton('kapitel'); kunde(); })));
      zeigeText();
    }
  };
})();
