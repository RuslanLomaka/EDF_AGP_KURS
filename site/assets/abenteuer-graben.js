// The excavation in a game (```abenteuer, scene with "art: graben"): the stations of a CV lie around as finds. The newest layer
// of earth is on top, as in a German CV: the learner puts every find into its layer and leaves in the cellar what does not belong
// in a CV. Then the dates show where time is missing, and the gap gets an honest line. Finds move by tapping (or Enter), first
// the find, then the layer. The content and its dates are checked in build.py; the rules here are tested in graben.test.js.
(function () {
  'use strict';
  const Aufgabe = typeof module !== 'undefined' ? require('./abenteuer-aufgabe.js') : window.abenteuerAufgabe;
  /** "03/2021 – heute" → [start, end] in months; "heute" never ends. */
  const spanne = zeit => zeit.split('–').map(t => { const m = t.trim().match(/^(\d\d)\/(\d{4})$/); return m ? +m[2] * 12 + +m[1] : Infinity; });
  /** Whole months without anything between two stations; 0 when they follow each other or overlap. */
  const pause = (neu, alt) => Math.max(0, spanne(neu)[0] - spanne(alt)[1] - 1);
  /** 2 points: at most two mistakes in all three steps (two swapped finds are two). 1: up to five. */
  const punkte = fehler => (fehler <= 2 ? 2 : fehler <= 5 ? 1 : 0);  // milder than usual: many small steps
  if (typeof module !== 'undefined') { module.exports = { spanne, pause, punkte }; return; }

  const ERDE = ['#b98a55', '#a87646', '#94643a', '#7f5331', '#6a4329', '#573622', '#46291b'];
  window.abenteuerSpiele.graben = class extends Aufgabe {
    static art = 'graben';

    starte() {
      const { s, w, z } = this;
      const n = s.funde.length, sachen = [...s.funde.map((f, i) => ({ ...f, soll: i })), ...s.keller.map(f => ({ ...f, soll: -1 }))];
      const platz = new Map(), fest = new Set();  // find → layer (-1: cellar); finds that are surely right
      let gewaehlt = null, fehler = 0, riss = -1, fertigBild = false;
      w.modus('reden');

      const meldung = w.el('p', 'ab-drin', 'Tippen Sie zuerst auf einen Fund, dann auf eine Schicht oder auf den Keller.');
      meldung.setAttribute('aria-live', 'polite');
      const grube = w.el('div', 'ab-grube'), haufen = w.el('div', 'ab-haufen'), steuer = w.el('p', 'ab-steuer');
      const inhalt = f => [w.el('strong', '', f.zeit || ''), ' ', w.el('span', '', f.text)];
      const liegt = lage => sachen.filter(f => platz.get(f) === lage);

      const fundKnopf = new Map(sachen.map(f => {
        const b = w.knopf('ab-fundstueck', '', () => { gewaehlt = gewaehlt === f ? null : f; w.ton('tick'); zeige(); });
        b.append(...inhalt(f));
        return [f, b];
      }));
      const lege = lage => {
        if (!gewaehlt) {  // nothing in the hand: take back what lies there
          const zurueck = liegt(lage).filter(f => !fest.has(f)).pop();
          if (!zurueck) { meldung.textContent = 'Tippen Sie zuerst auf einen Fund.'; return; }
          platz.delete(zurueck);
          gewaehlt = zurueck;
          zeige();
          fundKnopf.get(zurueck).focus({ preventScroll: true });
          return;
        }
        if (lage >= 0) {
          if (liegt(lage).some(f => fest.has(f))) return;
          liegt(lage).forEach(f => platz.delete(f));
        }
        platz.set(gewaehlt, lage);
        gewaehlt = null;
        w.ton('graben');
        zeige();
        const naechster = haufen.querySelector('button');
        (naechster || pruefen).focus({ preventScroll: true });
      };
      const lagen = [...Array(n).keys(), -1].map(i => w.knopf(i < 0 ? 'ab-lage ab-keller' : 'ab-lage', '', () => lege(i)));
      lagen.forEach((b, i) => { if (i < n) b.style.setProperty('--erde', ERDE[Math.round(i * (ERDE.length - 1) / Math.max(1, n - 1))]); });
      const pruefen = w.knopf('ab-knopf', 'Prüfen', pruefe);

      function zeige() {
        lagen.forEach((b, i) => {
          const lage = i < n ? i : -1, drin = liegt(lage);
          b.textContent = '';
          b.append(w.el('small', '', lage < 0 ? 'Keller: gehört nicht in den Lebenslauf' : i === 0 ? 'ganz oben, das Neueste' : i === n - 1 ? 'ganz unten, das Älteste' : 'Schicht ' + (i + 1)));
          drin.forEach(f => { const e = w.el('span', 'ab-liegt'); e.append(...inhalt(f)); b.append(e); });
          b.classList.toggle('voll', !!drin.length);
          b.classList.toggle('richtig', lage >= 0 && drin.some(f => fest.has(f)));
          b.classList.toggle('ziel', !!gewaehlt && !(lage >= 0 && drin.some(f => fest.has(f))));
        });
        const offen = reihe.filter(f => !platz.has(f));
        offen.forEach(f => fundKnopf.get(f).setAttribute('aria-pressed', f === gewaehlt));
        haufen.textContent = '';
        haufen.append(...offen.map(f => fundKnopf.get(f)));
        haufen.hidden = !offen.length;
        pruefen.disabled = !!offen.length;
      }
      function pruefe() {
        const falsch = sachen.filter(f => platz.get(f) !== f.soll);
        sachen.forEach(f => { if (!falsch.includes(f)) fest.add(f); });
        if (!falsch.length) { w.ton('gut'); luecke(); return; }
        fehler += falsch.length;
        w.ton('nein');
        const gruende = falsch.map(f => (f.soll < 0 ? '„' + f.text + '“ gehört nicht hinein: ' + f.grund
          : platz.get(f) < 0 ? '„' + f.text + '“ gehört in den Lebenslauf.' : '„' + f.text + '“ liegt in der falschen Schicht.'));
        falsch.forEach(f => platz.delete(f));
        zeige();
        meldung.textContent = 'Noch nicht ganz. ' + gruende.join(' ') + ' Schauen Sie auf den Beginn: Was später angefangen hat, liegt weiter oben.';
        haufen.querySelector('button').focus({ preventScroll: true });
        w.zeigeAlles();
      }

      /** The finished layers as a list; between them there is room for the gap. */
      const liste = zwischen => {
        const l = w.el('div', 'ab-grube ab-fertig');
        s.funde.forEach((f, i) => {
          const e = w.el('div', 'ab-lage voll richtig'), t = w.el('span', 'ab-liegt');
          e.style.setProperty('--erde', lagen[i].style.getPropertyValue('--erde'));
          t.append(...inhalt(f));
          e.append(t);
          l.append(e);
          if (i < n - 1 && zwischen) { const q = zwischen(i); if (q) l.append(q); }
        });
        return l;
      };
      const schluss = text => {
        fertigBild = true;
        const m = w.el('div', 'ab-merke ab-merke-2');
        m.append(w.el('p', 'ab-urteil', 'Der Lebenslauf ist fertig!'), w.el('p', '', text));
        const mehr = w.el('p', 'ab-steuer');
        mehr.append(w.knopf('ab-knopf', 'Zum Ergebnis', () => w.fertig(s, punkte(fehler), fehler)));
        w.setze(liste(i => {
          if (!s.luecke || i !== riss) return null;
          const e = w.el('div', 'ab-lage ab-luecke voll'), t = w.el('span', 'ab-liegt'), gut = s.luecke.wege.find(x => x.gut);
          t.append(w.el('strong', '', s.luecke.zeit), ' ', w.el('span', '', gut.text));
          e.append(t);
          return e;
        }), m, mehr);
        w.zeigeAlles();
      };
      function luecke() {
        if (!s.luecke) { schluss(s.fertig); return; }
        const hinweis = w.el('p', 'ab-drin', 'Alles liegt richtig. Aber irgendwo fehlt Zeit! Vergleichen Sie Ende und Anfang.');
        hinweis.setAttribute('aria-live', 'polite');
        const l = liste(i => {
          const b = w.knopf('ab-spalt', 'Fehlt hier Zeit?', () => {
            const fehlt = pause(s.funde[i].zeit, s.funde[i + 1].zeit);
            if (fehlt > 3) { riss = i; w.ton('fund'); erklaere(); return; }
            fehler += 1;
            w.ton('nein');
            b.disabled = true;
            hinweis.textContent = fehlt ? 'Hier ' + (fehlt > 1 ? 'fehlen nur ' + fehlt + ' Monate' : 'fehlt nur ein Monat') + '. So kleine Pausen müssen Sie nicht erklären.' : 'Hier fehlt nichts: Das eine geht ohne Pause in das andere über.';
          });
          return b;
        });
        w.setze(w.el('p', 'ab-auftrag', 'Wo ist die Lücke? Tippen Sie zwischen zwei Schichten.'), hinweis, l, ueber());
        w.zeigeAlles();
      }
      function erklaere() {
        const antwort = w.el('p', 'ab-drin', 'Gefunden! Hier fehlt die Zeit ' + s.luecke.zeit + '.');
        antwort.setAttribute('aria-live', 'polite');
        const wahl = w.el('div', 'ab-antworten');
        (w.kern.mische || (x => x))(s.luecke.wege.slice()).forEach((x, i) => {
          const b = w.knopf('ab-antwort', '', () => {
            if (x.gut) { schluss(x.darum); return; }
            fehler += 1;
            w.ton('nein');
            b.disabled = true;
            antwort.textContent = 'Lieber nicht. ' + x.darum;
          });
          b.append(w.el('span', 'ab-buchstabe', 'ABC'[i]), w.el('span', '', x.text));
          wahl.append(b);
        });
        w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.luecke.frage)), antwort, wahl, ueber());
        w.zeigeAlles();
      }
      const ueber = () => { const p = w.el('p', 'ab-steuer'); p.append(w.ueberspringen(s)); return p; };

      /** The pit in the yard at night, cut open: layers of earth, the finds in them, a lamp, a ladder and the player on the edge. */
      z.eigenesBild = (g, t, b, h) => {
        const p = (x, y, bb, hh, f) => { g.fillStyle = f; g.fillRect(Math.round(x), Math.round(y), Math.ceil(bb), Math.ceil(hh)); };
        const oben = 38, x0 = Math.round(b * 0.27), br = b - x0 - 8, lage = (h - oben - 4) / n;
        p(0, 0, b, h, '#20264d');
        for (let i = 0; i < 26; i++) p(i * 67 % b, i * 29 % (oben - 8), 1, 1, !w.ruhig.matches && Math.sin(t / 600 + i) > 0.5 ? '#ffffff' : '#7f8acb');
        p(b - 26, 5, 9, 9, '#ffe9a3'); p(b - 28, 7, 13, 5, '#ffe9a3');
        p(0, oben, b, h - oben, '#5a3b26'); p(0, oben - 3, b, 4, '#3f7a34'); p(0, oben - 3, b, 1, '#6cc25c');
        for (let i = 0; i < n; i++) {
          const y = oben + i * lage;
          p(x0, y, br, lage, ERDE[Math.round(i * (ERDE.length - 1) / Math.max(1, n - 1))]);
          p(x0, y, br, 1, 'rgba(255,240,200,0.28)');
          for (let k = 0; k < 9; k++) p(x0 + (k * 41 + i * 23) % (br - 4), y + 2 + (k * 7) % Math.max(1, lage - 4), 2, 1, 'rgba(30,18,10,0.28)');
          const f = sachen.find(q => platz.get(q) === i);
          if (f) {
            const gr = Math.min(18, lage), X = x0 + 10 + (i * 53) % (br - 40);
            if (fest.has(f)) p(X - 2, y + (lage - gr) / 2, gr + 4, gr, 'rgba(255,211,77,0.55)');
            g.imageSmoothingEnabled = false;
            g.drawImage(w.bilder.ding(f.bild), X, y + (lage - gr) / 2, gr, gr);
          }
        }
        if (riss >= 0 && !fertigBild) for (let x = 0; x < br; x += 4) p(x0 + x, oben + (riss + 1) * lage - 1 + (x % 8 ? 1 : -1), 4, 3, '#ffe9a3');
        p(x0 + 3, oben - 12, 2, h - oben + 8, '#c98f56'); p(x0 + 9, oben - 12, 2, h - oben + 8, '#c98f56'); for (let y = oben - 8; y < h - 6; y += 7) p(x0 + 3, y, 8, 2, '#e3b27d');  // ladder
        p(x0 - 13, oben - 24, 2, 21, '#3e4354'); p(x0 - 16, oben - 29, 8, 7, '#ffd34d'); p(x0 - 14, oben - 27, 4, 3, '#fff6d0');  // lamp
        g.fillStyle = 'rgba(255,225,140,0.13)'; g.beginPath(); g.moveTo(x0 - 12, oben - 26); g.lineTo(x0 + br * 0.55, h); g.lineTo(x0 - 40, h); g.fill();
        const bild = w.bilder.figur(w.held().aussehen, 'rechts', 0);
        g.drawImage(bild, x0 - 36, oben - 1 - bild.height);
        p(x0 - 21, oben - 16, 2, 12, '#b07a46'); p(x0 - 23, oben - 6, 6, 5, '#aeb6c4');  // spade
      };

      const reihe = (w.kern.mische || (x => x))(sachen.slice());
      grube.append(...lagen);
      steuer.append(pruefen, w.ueberspringen(s));
      zeige();
      w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.frage)), haufen, meldung, grube, steuer);
      w.zeigeAlles();
    }
  };
})();
