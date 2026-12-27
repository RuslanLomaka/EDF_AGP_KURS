// Payday in a game (```abenteuer, scene with "art: abrechnen"): somebody got a bag of money, and the learner checks it. Every line
// of the paymaster's slip and of the own time sheet either counts or does not count. A balance shows the bag on one side and
// the learner's sum on the other. Then every line gets its reason, and one chooses how to say it. The bag holds what the slip says;
// lines with "vergessen" stand only on the own time sheet. The content is checked in build.py, the sums in abrechnen.test.js.
(function () {
  'use strict';
  const summe = l => l.reduce((n, p) => n + p.betrag, 0);
  /** What the paymaster put into the bag, and what would be right. */
  const beutel = posten => summe(posten.filter(p => !p.vergessen));
  const richtig = posten => summe(posten.filter(p => p.gut));
  /** 2 points: at most one mistake (a line or a wrong way to say it). 1: up to three. */
  const punkte = fehler => (fehler <= 1 ? 2 : fehler <= 3 ? 1 : 0);
  /** How far the balance leans, from -1 (the bag is heavier) to 1 (the learner's side is heavier). */
  const neigung = (links, rechts) => Math.max(-1, Math.min(1, (rechts - links) / 24));
  if (typeof module !== 'undefined') { module.exports = { beutel, richtig, punkte, neigung }; return; }

  const zahl = n => (n < 0 ? '− ' + -n : '+ ' + n);
  window.abenteuerSpiele.abrechnen = (s, w) => {
    const z = w.stand(), geld = n => n + ' ' + s.waehrung, imBeutel = beutel(s.posten), soll = richtig(s.posten);
    const wahl = new Map();  // line → true (counts) or false
    let fehler = 0, fertig = false, lage = -1;
    z.zeilen = [6, 8];
    w.modus('reden');
    const meine = () => summe(s.posten.filter(p => wahl.get(p)));

    const stand = w.el('p', 'ab-drin ab-kasse');
    stand.setAttribute('aria-live', 'polite');
    const zeige = () => {
      const offen = s.posten.length - wahl.size;
      stand.textContent = 'Im Beutel: ' + geld(imBeutel) + '. Ihre Rechnung: ' + geld(meine()) + '.' + (offen ? ' Noch ' + (offen === 1 ? 'eine Zeile' : offen + ' Zeilen') + '.' : '');
      wiegen.disabled = !!offen;
    };
    const kopf = p => [w.el('span', 'ab-was', p.text), ' ', w.el('strong', 'ab-betrag' + (p.betrag < 0 ? ' minus' : ''), zahl(p.betrag))];
    const zeile = p => {
      const li = w.el('li', 'ab-posten'), knoepfe = w.el('span', 'ab-ja-nein');
      knoepfe.setAttribute('role', 'group');
      knoepfe.setAttribute('aria-label', p.text);
      [['zählt', true], ['zählt nicht', false]].forEach(([name, wert]) => {
        const b = w.knopf('ab-stellung', name, () => {
          wahl.set(p, wert);
          w.ton('muenze');
          knoepfe.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
          zeige();
        });
        b.setAttribute('aria-pressed', 'false');
        knoepfe.append(b);
      });
      li.append(...kopf(p), knoepfe);
      return li;
    };
    const liste = (titel, posten, mache) => {
      if (!posten.length) return [];
      const l = w.el('ul', 'ab-abrechnung');
      l.append(...posten.map(mache));
      return [w.el('p', 'ab-reglername', titel), l];
    };
    const beide = mache => [...liste(s.zettel, s.posten.filter(p => !p.vergessen), mache), ...liste(s.eigene, s.posten.filter(p => p.vergessen), mache)];
    const ueber = (...knoepfe) => { const p = w.el('p', 'ab-steuer'); p.append(...knoepfe, w.ueberspringen(s)); return p; };
    const wiegen = w.knopf('ab-knopf ab-wiegen', 'Wiegen', wiege);

    function wiege() {
      const falsch = s.posten.filter(p => wahl.get(p) !== !!p.gut);
      fehler += falsch.length;
      s.posten.forEach(p => wahl.set(p, !!p.gut));
      w.ton(falsch.length ? 'nein' : 'gut');
      const fehlt = soll - imBeutel;
      const meldung = w.el('p', 'ab-drin', (falsch.length ? (falsch.length === 1 ? 'Eine Zeile war' : falsch.length + ' Zeilen waren') + ' anders. Unten steht, warum. ' : 'Alle Zeilen stimmen! ')
        + 'Im Beutel: ' + geld(imBeutel) + '. Richtig: ' + geld(soll) + '. ' + (fehlt ? 'Es fehlen ' + geld(fehlt) + '.' : 'Der Beutel stimmt genau.'));
      meldung.setAttribute('aria-live', 'polite');
      const mitGrund = p => {
        const li = w.el('li', 'ab-posten ab-klar' + (p.gut ? '' : ' zaehltnicht') + (falsch.includes(p) ? ' daneben' : ''));
        li.append(...kopf(p), w.el('span', 'ab-grund', (p.gut ? '✓ zählt: ' : '✗ zählt nicht: ') + p.grund));
        return li;
      };
      w.setze(meldung, ...beide(mitGrund), ueber(w.knopf('ab-knopf', 'Und jetzt?', sage)));
      zeigeText();
    }
    function sage() {
      const antwort = w.el('p', 'ab-drin', soll === imBeutel ? 'Der Beutel stimmt genau.' : 'Es fehlen ' + geld(soll - imBeutel) + '.');
      antwort.setAttribute('aria-live', 'polite');
      const auswahl = w.el('div', 'ab-antworten');
      (w.kern.mische || (x => x))(s.wege.slice()).forEach((x, i) => {
        const b = w.knopf('ab-antwort', '', () => {
          if (x.gut) { schluss(x.darum); return; }
          fehler += 1;
          w.ton('nein');
          b.disabled = true;
          antwort.textContent = 'Lieber nicht. ' + x.darum;
        });
        b.append(w.el('span', 'ab-buchstabe', 'ABC'[i]), w.el('span', '', w.ersetze(x.text)));
        auswahl.append(b);
      });
      w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.sagen)), antwort, auswahl, ueber());
      zeigeText();
    }
    function schluss(text) {
      fertig = true;
      w.ton(soll === imBeutel ? 'gut' : 'muenzen');
      const m = w.el('div', 'ab-merke ab-merke-2'), mehr = w.el('p', 'ab-steuer');
      m.append(w.el('p', 'ab-urteil', 'Die Waage steht gerade: ' + geld(soll) + '!'), w.el('p', '', text));
      mehr.append(w.knopf('ab-knopf', 'Zum Ergebnis', () => w.fertig(s, punkte(fehler))));
      w.setze(m, mehr);
      zeigeText();
    }

    /** On phones the picture stays in view (style.css); the text must start below it, not behind it. */
    const zeigeText = () => {
      w.zeigeAlles();
      const text = w.feld.querySelector('.ab-auftrag, .ab-drin, .ab-merke');
      const verdeckt = w.buehne.getBoundingClientRect().bottom + 8 - (text ? text.getBoundingClientRect().top : Infinity);
      if (getComputedStyle(w.buehne).position === 'sticky' && verdeckt > 0) window.scrollBy({ top: -verdeckt, behavior: 'instant' });
    };

    /** The camp by daylight (kulisse: lager) or the cave with its paintings: a balance of wood and bone on a flat stone, the bag on the left, the learner's shells on the right. */
    z.eigenesBild = (g, t, b, h) => {
      const p = (x, y, bb, hh, f) => { g.fillStyle = f; g.fillRect(Math.round(x), Math.round(y), Math.ceil(bb), Math.ceil(hh)); };
      const ruhig = w.ruhig.matches, tisch = Math.round(h * 0.78), mitte = Math.round(b / 2), arm = Math.min(46, Math.round(b * 0.23));
      const ziel = fertig ? 0 : neigung(imBeutel, meine());
      lage = ruhig ? ziel : lage + (ziel - lage) * 0.08;
      const mammut = (x, y, f) => { p(x + 5, y, 9, 5, f); p(x, y - 1, 6, 6, f); p(x - 1, y + 3, 2, 6, f); [6, 9, 12].forEach(d => p(x + d, y + 5, 2, 4, f)); };
      if (s.kulisse === 'lager') {  // sky, sun, snowy mountains, grassland; a mammoth walks by
        p(0, 0, b, h, '#bfe0ee'); g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(Math.round(b * 0.86), 18, 9, 0, 7); g.fill();
        [[0.12, 46, '#9fb0c4'], [0.42, 58, '#8c9fb6'], [0.78, 40, '#9fb0c4']].forEach(([ort, hoch, f]) => { for (let i = 0; i < hoch; i++) p(b * ort - i, h * 0.66 - hoch + i, 2 * i + 1, 1, i < hoch / 3 ? '#f4f8fc' : f); });
        p(0, h * 0.62, b, h, '#9fb865'); for (let i = 0; i < b; i += 7) p(i, h * 0.62 - 1 - i % 3, 3, 3, i % 2 ? '#86a24f' : '#b6cc7c');
        mammut(ruhig ? b * 0.2 : b + 10 - (t / 90) % (b + 40), Math.round(h * 0.55), '#7a5232');
      } else {  // rock, paintings, the light of a fire
        p(0, 0, b, h, '#6d5a4a'); for (let i = 0; i < 60; i++) p((i * 47) % b, (i * 29) % tisch, 9 + i % 7, 2, i % 2 ? '#7c6856' : '#5d4c3e');
        const rot = '#7a2e1a', licht = ruhig ? 0 : Math.sin(t / 140) * 3;
        mammut(b * 0.06 + 2, 32, rot); mammut(b * 0.18, 26, '#5c2413'); [[0.8, 14], [0.9, 24]].forEach(([ort, y]) => { p(b * ort, y, 5, 4, rot); [0, 2, 4].forEach(d => p(b * ort + d, y - 3, 1, 4, rot)); p(b * ort - 2, y + 1, 2, 1, rot); });
        const fx = Math.round(b * 0.94); g.fillStyle = 'rgba(255,190,90,0.13)'; g.beginPath(); g.arc(fx, tisch - 6, 52 + licht, 0, 7); g.fill(); g.beginPath(); g.arc(fx, tisch - 6, 30 + licht, 0, 7); g.fill();
      }
      // people behind the table
      const wer = (a, richtung, x) => { const bild = w.bilder.figur(a, richtung, 0); g.imageSmoothingEnabled = false; g.drawImage(bild, Math.round(x - bild.width / 2), tisch - bild.height + 5); };
      wer(w.person(s.kasse).aussehen, 'rechts', mitte - arm - 24);
      wer(w.held().aussehen, 'links', mitte + arm + 24);
      if (s.wer) wer(w.person(s.wer).aussehen, 'links', Math.min(b - 9, mitte + arm + 42));
      p(0, tisch, b, 4, '#b8ad9a'); p(0, tisch, b, 1, '#d8cfbe'); p(0, tisch + 4, b, h - tisch, '#8d8272'); for (let x = 3; x < b; x += 19) { p(x, tisch + 7 + x % 5, 8, 1, '#776c5e'); p(x + 9, tisch + 13 - x % 4, 5, 1, '#9f9484'); }
      // the balance
      const kopfY = Math.round(h * 0.2), ausschlag = Math.round(lage * Math.min(13, h * 0.13)), gold = '#a8703f', dunkel = '#5d3a22';
      p(mitte - 1, kopfY - 3, 3, tisch - kopfY, dunkel); p(mitte - 1, kopfY - 3, 1, tisch - kopfY, gold); p(mitte - 12, tisch - 3, 25, 3, dunkel); p(mitte - 9, tisch - 5, 19, 2, gold);
      for (let i = -arm; i <= arm; i++) p(mitte + i, kopfY + Math.round(ausschlag * i / arm), 1, 3, i % 2 ? gold : '#c08a58');
      p(mitte - 3, kopfY - 4, 7, 7, gold); p(mitte - 1, kopfY - 2, 3, 3, '#f5ecd8');
      const schale = (seite, last) => {
        const x = mitte + seite * arm, y0 = kopfY + seite * ausschlag, y = y0 + Math.round(h * 0.34);
        g.strokeStyle = dunkel; g.lineWidth = 1; [-13, 13].forEach(d => { g.beginPath(); g.moveTo(x + 0.5, y0 + 2); g.lineTo(x + d + 0.5, y + 0.5); g.stroke(); });
        p(x - 15, y, 31, 2, gold); p(x - 13, y + 2, 27, 2, dunkel); p(x - 9, y + 4, 19, 1, dunkel);
        last(x, y);
      };
      const muenzen = (x, y, n) => { for (let i = 0; i < Math.min(30, Math.ceil(n / 3)); i++) { const st = i % 5, ho = Math.floor(i / 5); p(x - 12 + st * 5, y - 2 - ho * 2, 5, 2, '#fbe3d3'); p(x - 12 + st * 5, y - 1 - ho * 2, 5, 1, '#d9896a'); } };
      schale(-1, (x, y) => {
        const gr = 8 + Math.round(imBeutel / 9);
        p(x - gr / 2, y - gr, gr, gr, '#b98550'); p(x - gr / 2 - 1, y - gr + 3, gr + 2, gr - 4, '#b98550'); p(x - gr / 2 + 1, y - gr + 2, 2, gr - 4, '#d3a270'); p(x - 3, y - gr - 3, 6, 3, '#a06f3e'); p(x - 4, y - gr, 8, 1, '#d92d20');
        if (fertig && soll > imBeutel) muenzen(x, y - gr - 2, soll - imBeutel);
      });
      schale(1, (x, y) => muenzen(x, y, Math.max(0, fertig ? soll : meine())));
    };

    w.buehne.closest('.abenteuer').dataset.art = 'abrechnen';
    zeige();
    w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.frage)), ...beide(zeile), stand, ueber(wiegen));
    zeigeText();
  };
})();
