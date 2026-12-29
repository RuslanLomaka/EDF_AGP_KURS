// The crypt in a game (```abenteuer, scene with "art: gruft"). Three coffins stand for three answers to one question, e.g. "Who pays?": the
// company, the owner in private, nobody. A bat brings one letter after the other, the learner says into which coffin it goes. A wrong coffin
// sneezes the letter out again. Optional: a sum or a last question at the end. Checked in build.py; the rules are tested in gruft.test.js.
(function () {
  'use strict';
  /** Wrong decisions, the last question included: one may happen, with more than three it was guessing. */
  const punkte = fehler => (fehler <= 1 ? 2 : fehler <= 3 ? 1 : 0);
  /** How many letters lie in each coffin after the first n. */
  const inhalt = (faelle, n) => [0, 1, 2].map(i => faelle.slice(0, n).filter(f => f.fach === i).length);
  if (typeof module !== 'undefined') { module.exports = { punkte, inhalt }; return; }

  const FARBE = ['#2563eb', '#d97706', '#6b7280'];
  const kerze = (g, x, y, m, t, ruhig) => { g.fillStyle = '#f4ecd6'; g.fillRect(x, y, m * 3, m * 8); g.fillStyle = '#ffb03a'; g.fillRect(x + m * 0.5, y - m * (ruhig ? 3 : 3 + Math.floor(t / 160 + x) % 2 * 0.7), m * 2, m * 3); g.fillStyle = '#fff0b8'; g.fillRect(x + m, y - m * 1.6, m, m * 1.4); };
  const steine = (g, b, h, m, hell, dunkel) => { g.fillStyle = hell; g.fillRect(0, 0, b, h); g.fillStyle = dunkel; for (let y = 0, r = 0; y < h; y += m * 10, r++) { g.fillRect(0, y, b, m); for (let x = (r % 2) * m * 11; x < b; x += m * 22) g.fillRect(x, y, m, m * 10); } };
  const KULISSE = {
    keller(g, b, h, t, ruhig, m) {
      steine(g, b, h, m, '#4d4660', '#40394f');
      g.fillStyle = '#d9d4e6'; for (let i = 0; i < 4; i++) { g.fillRect(m * i * 5, m * (18 - i * 5), m * 5, m * 0.7); g.fillRect(m * (18 - i * 5), m * i * 5, m * 0.7, m * 5); }  // cobweb
    },
    garten(g, b, h, t, ruhig, m) {
      g.fillStyle = '#1d2047'; g.fillRect(0, 0, b, h);
      for (let i = 0; i < 40; i++) { g.fillStyle = !ruhig && (Math.floor(t / 400) + i) % 9 === 0 ? '#fff6d6' : '#a9b2e0'; const q = m * (i % 5 ? 0.8 : 1.5); g.fillRect((i * 97) % b, (i * 53) % (h * 0.5), q, q); }
      g.fillStyle = '#ffe9a3'; g.beginPath(); g.arc(b * 0.9, h * 0.15, h * 0.1, 0, 7); g.fill();
      g.fillStyle = '#23402f'; g.fillRect(0, h * 0.6, b, h);
      for (let x = m * 3, i = 0; x < b; x += m * 13, i++) { g.fillStyle = '#7b4a2a'; g.fillRect(x + m * 4, h * 0.3, m, h * 0.5); g.fillStyle = i % 2 ? '#2f6b3c' : '#3a7d47'; g.fillRect(x, h * 0.36, m * 9, h * 0.34); g.fillStyle = '#e23b2e'; [[1, 0.42], [6, 0.48], [3, 0.58]].forEach(([a, c]) => g.fillRect(x + m * a, h * c, m * 3, m * 3)); }
    },
    saal(g, b, h, t, ruhig, m) {
      g.fillStyle = '#5b2338'; g.fillRect(0, 0, b, h); g.fillStyle = '#4c1b2e'; for (let x = 0; x < b; x += m * 12) g.fillRect(x, 0, m * 5, h);
      for (let x = m * 20; x < b; x += m * 60) { g.fillStyle = '#d99a00'; g.fillRect(x, h * 0.05, m * 22, m * 20); g.fillStyle = '#2b2430'; g.fillRect(x + m * 2, h * 0.05 + m * 2, m * 18, m * 16); g.fillStyle = '#e8e2f0'; g.fillRect(x + m * 8, h * 0.05 + m * 5, m * 6, m * 7); g.fillStyle = '#b91c1c'; g.fillRect(x + m * 5, h * 0.05 + m * 12, m * 12, m * 6); }
    },
  };

  /** gruft: kulisse, frage, faecher [3 names], faelle [{wer (id in team), was, sagt, fach (0 to 2), darum}], optional zettel [facts],
   *  rechnung {frage, wege [3, the right one first], darum}, fertig */
  window.abenteuerSpiele.gruft = (s, w) => {
    const z = w.stand(), mische = w.kern.mische || (x => x);
    let nr = 0, fehler = 0, offen = -1, falsch = -1, seit = performance.now(), laeuft = false;
    w.buehne.closest('.abenteuer').dataset.art = 'gruft';
    z.zeilen = [6, 8];
    z.eigenesBild = (g, t, b, h) => {
      const ruhig = w.ruhig.matches, m = Math.max(1, h / 130), k = h * 0.72 / 50, an = ruhig ? 1 : Math.min(1, (t - seit) / 700), da = inhalt(s.faelle, offen >= 0 ? nr + 1 : nr);
      KULISSE[s.kulisse](g, b, h, t, ruhig, m);
      g.fillStyle = '#3a3348'; g.fillRect(0, h * 0.86, b, h); g.fillStyle = '#2b2636'; for (let x = 0; x < b; x += m * 24) g.fillRect(x, h * 0.86, m, h);
      g.imageSmoothingEnabled = false;
      // three coffins with their colour and number; the lid of the right one moves aside
      const sb = Math.min(b * 0.15, h * 0.36), sh = h * 0.66, sy = h * 0.23, mitte = i => b * 0.5 + (i - 1) * sb * 1.22;
      const form = (x, y, bb, hh, f) => { g.fillStyle = f; g.beginPath(); g.moveTo(x - bb * 0.28, y); g.lineTo(x + bb * 0.28, y); g.lineTo(x + bb * 0.5, y + hh * 0.27); g.lineTo(x + bb * 0.3, y + hh); g.lineTo(x - bb * 0.3, y + hh); g.lineTo(x - bb * 0.5, y + hh * 0.27); g.closePath(); g.fill(); };
      [0, 1, 2].forEach(i => {
        const x = mitte(i), auf = offen === i ? an : 0, wackelt = !ruhig && falsch === i && t - seit < 600 ? Math.sin(t / 25) * m * 1.6 : 0;
        form(x + wackelt, sy - m * 2, sb + m * 4, sh + m * 4, '#1b1622'); form(x + wackelt, sy, sb, sh, '#2a1320'); form(x + wackelt, sy + m * 3, sb * 0.8, sh - m * 6, '#7f1d3a');
        for (let q = 0; q < Math.min(4, da[i]); q++) { g.fillStyle = '#f4ecd6'; g.fillRect(x - sb * 0.18 + q * m, sy + sh * (0.8 - q * 0.09), sb * 0.36, m * 5); g.fillStyle = '#c9b98a'; g.fillRect(x - sb * 0.18 + q * m, sy + sh * (0.8 - q * 0.09), sb * 0.36, m); }
        const dx = x + wackelt + auf * sb * 0.34; form(dx, sy, sb, sh, '#6b4228'); form(dx, sy + m * 2, sb * 0.86, sh - m * 4, '#7f5233');
        g.fillStyle = FARBE[i]; g.fillRect(dx - m * 7, sy + sh * 0.22, m * 14, m * 14); g.fillStyle = '#ffffff'; g.font = 'bold ' + Math.round(m * 11) + 'px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), dx, sy + sh * 0.22 + m * 7.6);
      });
      kerze(g, b * 0.5 - sb * 2, h * 0.78, m, t, ruhig); kerze(g, b * 0.5 + sb * 1.95, h * 0.78, m, t + 300, ruhig);
      const held = w.bilder.pose(w.held().aussehen, { blick: 'an', gesicht: 'laecheln', haende: offen >= 0 ? 'offen' : 'tasche', haltung: 'aufrecht' });
      g.drawImage(held, b * 0.01, h * 0.99 - 52 * k, held.width * k, held.height * k);
      if (!laeuft || nr >= s.faelle.length) return;
      const wer = w.bilder.pose(w.team[s.faelle[nr].wer].aussehen, { blick: 'an', gesicht: offen >= 0 ? 'laecheln' : 'ernst', haende: 'offen', haltung: 'aufrecht' });
      g.save(); g.translate(b * 0.9, h * 0.99); g.scale(-1, 1); g.drawImage(wer, -17 * k, -52 * k, wer.width * k, wer.height * k); g.restore();
      // the bat with the letter: first it waits in the middle, then it dives into the coffin
      const ziel = offen >= 0 ? offen : 1, X = offen >= 0 ? b * 0.5 + (mitte(ziel) - b * 0.5) * an : b * (0.8 - 0.3 * an), Y = offen >= 0 ? h * (0.12 + 0.28 * an) : h * 0.12 + (ruhig ? 0 : Math.sin(t / 220) * m * 2);
      if (offen < 0 || an < 1) {
        const bild = w.bilder.figur({ wesen: 'fledermaus' }, 'unten', ruhig ? 0 : Math.floor(t / 120) % 2), q = m * 1.1;
        g.fillStyle = '#f4ecd6'; g.fillRect(X - m * 6, Y + m * 7, m * 12, m * 8); g.fillStyle = '#c9b98a'; g.fillRect(X - m * 6, Y + m * 7, m * 12, m); g.fillStyle = '#b91c1c'; g.fillRect(X - m, Y + m * 10, m * 2, m * 2);
        g.drawImage(bild, X - bild.width * q / 2, Y - bild.height * q / 2, bild.width * q, bild.height * q);
      }
    };
    const zeigeText = () => {  // on phones the picture stays in view (style.css); the text starts below it
      w.zeigeAlles();
      const text = w.feld.querySelector('.ab-dialog, .ab-auftrag, .ab-antwortkasten, .ab-frage'), verdeckt = w.buehne.getBoundingClientRect().bottom + 8 - (text ? text.getBoundingClientRect().top : Infinity);
      if (getComputedStyle(w.buehne).position === 'sticky' && verdeckt > 0) window.scrollBy({ top: -verdeckt, behavior: 'instant' });
    };
    const zettel = () => {
      const e = w.el('div', 'ab-notizbuch'), l = w.el('ul');
      l.append(...s.zettel.map(x => w.el('li', '', w.ersetze(x))));
      e.append(w.el('p', 'ab-name', 'Das wissen Sie'), l);
      return e;
    };
    const kasten = (ok, vorne, text) => { const e = w.el('div', 'ab-antwortkasten ' + (ok ? 'gut' : 'falsch')); e.append(w.el('strong', '', (ok ? '✓ Richtig! ' : '✗ Leider nicht. ') + vorne), w.ersetze(text)); return e; };
    const weiterKnopf = (text, tun) => { const e = w.el('p', 'ab-steuer'); e.append(w.knopf('ab-knopf ab-naechste', text, tun)); return e; };
    function brief() {
      const f = s.faelle[nr], wer = w.team[f.wer], bild = w.bilder.portrait(wer.aussehen, 'froh'), e = w.el('div', 'ab-dialog'), r = w.el('div', 'ab-rede'), wahl = w.el('div', 'ab-karten ab-saerge'), name = w.el('p', 'ab-name', wer.name);
      offen = falsch = -1; seit = performance.now();
      bild.className = 'ab-portrait'; bild.setAttribute('aria-hidden', 'true');
      name.append(w.el('small', '', wer.rolle + ' · Brief ' + (nr + 1) + ' von ' + s.faelle.length));
      r.append(name, w.el('p', 'ab-text', w.ersetze(f.sagt)), w.el('p', 'ab-forderung', f.was)); e.append(bild, r);
      wahl.append(...s.faecher.map((x, i) => w.knopf('ab-stellung ab-sarg ab-sarg-' + i, (i + 1) + ' ' + x, () => leg(i))));
      w.setze(e, w.el('p', 'ab-frage', w.ersetze(s.frage)), wahl, ...(s.zettel ? [zettel()] : []), w.ueberspringen(s));
      zeigeText();
    }
    function leg(i) {
      const f = s.faelle[nr], ok = i === f.fach;
      if (!ok) { fehler += 1; falsch = i; }
      offen = f.fach; seit = performance.now(); w.ton('stempel');
      setTimeout(() => w.ton(ok ? 'ja' : 'nein'), 250);
      w.setze(kasten(ok, ok ? '' : 'Der Sarg niest den Brief wieder aus. Hier passt: ' + s.faecher[f.fach] + '. ', f.darum), weiterKnopf('Weiter', () => { nr += 1; offen = falsch = -1; seit = performance.now(); if (nr < s.faelle.length) brief(); else if (s.rechnung) rechnung(); else schluss(); }));
      zeigeText();
    }
    function rechnung() {
      const v = s.rechnung, wahl = w.el('div', 'ab-antworten');
      wahl.append(...mische(v.wege.map((x, i) => [x, i])).map(([x, i]) => w.knopf('ab-antwort ab-weg', w.ersetze(x), () => {
        if (i) fehler += 1;
        w.ton(i ? 'nein' : 'gut');
        w.setze(kasten(!i, i ? 'Richtig ist: ' + v.wege[0] + ' ' : '', v.darum), weiterKnopf('Weiter', schluss));
        zeigeText();
      })));
      w.setze(w.el('p', 'ab-frage', w.ersetze(v.frage)), wahl);
      zeigeText();
    }
    function schluss() {
      const e = w.el('p', 'ab-steuer');
      e.append(w.knopf('ab-knopf', 'Zum Ergebnis', () => w.fertig(s, punkte(fehler))));
      w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.fertig)), e);
      zeigeText();
    }
    w.modus('spiel');
    const steuer = w.el('p', 'ab-steuer');
    steuer.append(w.knopf('ab-knopf ab-aufklappen', 'Post holen', () => { laeuft = true; w.ton('kapitel'); brief(); }), w.ueberspringen(s));
    w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.auftakt)), ...(s.zettel ? [zettel()] : []), steuer);
    zeigeText();
  };
})();
