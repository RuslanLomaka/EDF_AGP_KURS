// Pay day in a game (```abenteuer, scene with "art: kasse"): a chest holds the gross pay of one person. One after the other, somebody
// comes to the table and wants money from it. The learner reads the card of the person, then pays or refuses, and at the end says how
// much is left: the net pay. The content is checked in build.py; the rules are tested in kasse.test.js.
(function () {
  'use strict';
  /** What is left when everybody got what the law says. kommt: [{betrag, recht}] */
  const netto = (lohn, kommt) => lohn - kommt.filter(k => k.recht).reduce((n, k) => n + k.betrag, 0);
  /** Wrong decisions, the last question included: one may happen, with more than three it was guessing. */
  const punkte = fehler => (fehler <= 1 ? 2 : fehler <= 3 ? 1 : 0);
  const zahl = n => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
  if (typeof module !== 'undefined') { module.exports = { netto, punkte, zahl }; return; }

  const WORTE = { behaelter: 'In der Kiste', muenzen: 'Münzen', karte: 'Karte von', oeffnen: 'Kiste öffnen', schliessen: 'Kiste schließen', zu: 'Die Kiste ist zu.', noch: 'Wie viel ist jetzt noch in der Kiste?', ab: 'das wird abgezogen', vorher: 'brutto', weg: 'Abzüge', rest: 'netto' };
  const kreis = (g, x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };

  const KULISSE = {
    feld(g, b, h) {  // wheat under a blue sky, with the ship behind it
      g.fillStyle = '#9fd8ee'; g.fillRect(0, 0, b, h); kreis(g, b * 0.12, h * 0.16, h * 0.08, '#ffd34d');
      g.fillStyle = '#94a3b8'; g.beginPath(); g.ellipse(b * 0.5, h * 0.4, b * 0.17, h * 0.07, 0, 0, 7); g.fill(); g.fillStyle = '#8ff0dc'; g.beginPath(); g.ellipse(b * 0.5, h * 0.36, b * 0.07, h * 0.1, 0, Math.PI, 0); g.fill();
      [-0.11, -0.04, 0.04, 0.11].forEach((d, i) => kreis(g, b * (0.5 + d), h * 0.41, 3, ['#ffd34d', '#ec6ba6'][i % 2]));
      g.fillStyle = '#e0b64a'; g.fillRect(0, h * 0.48, b, h); for (let x = 2, i = 0; x < b; x += 6, i++) { g.fillStyle = i % 2 ? '#c9962f' : '#f2d071'; g.fillRect(x, h * 0.45 + (i * 7) % 5, 3, h); }
    },
    ufo(g, b, h) {  // inside the ship: windows with stars, a desk full of lights
      g.fillStyle = '#334155'; g.fillRect(0, 0, b, h); g.fillStyle = '#3f516b'; for (let x = 0; x < b; x += 46) g.fillRect(x, 0, 2, h);
      [0.18, 0.5, 0.82].forEach((x, i) => { kreis(g, b * x, h * 0.26, h * 0.16, '#5eead4'); kreis(g, b * x, h * 0.26, h * 0.13, '#0f172a'); for (let k = 0; k < 6; k++) { g.fillStyle = '#fef9c3'; g.fillRect(Math.round(b * x + Math.cos(k * 2.4 + i) * h * 0.09), Math.round(h * 0.26 + Math.sin(k * 1.7 + i) * h * 0.09), 2, 2); } });
      g.fillStyle = '#1e293b'; g.fillRect(0, h * 0.5, b, h * 0.12); for (let x = 8, i = 0; x < b; x += 15, i++) { g.fillStyle = ['#f87171', '#facc15', '#4ade80', '#60a5fa'][(i * 3) % 4]; g.fillRect(x, h * 0.54, 7, 5); }
    },
    waschanlage(g, b, h) {  // brushes, foam and a wet saucer
      g.fillStyle = '#bfe6f5'; g.fillRect(0, 0, b, h); g.fillStyle = '#e2e8f0'; g.fillRect(0, h * 0.55, b, h);
      [[0.08, '#db2777'], [0.92, '#2563eb']].forEach(([x, f]) => { g.fillStyle = f; g.fillRect(b * x - 16, 0, 32, h * 0.62); g.fillStyle = 'rgba(255,255,255,0.35)'; for (let y = 3; y < h * 0.62; y += 9) g.fillRect(b * x - 16, y, 32, 3); });
      g.fillStyle = '#94a3b8'; g.beginPath(); g.ellipse(b * 0.48, h * 0.42, b * 0.2, h * 0.08, 0, 0, 7); g.fill(); g.fillStyle = '#8ff0dc'; g.beginPath(); g.ellipse(b * 0.48, h * 0.37, b * 0.08, h * 0.12, 0, Math.PI, 0); g.fill();
      for (let i = 0; i < 26; i++) kreis(g, b * (0.26 + ((i * 37) % 45) / 100), h * (0.3 + ((i * 23) % 22) / 100), 3 + i % 4, 'rgba(255,255,255,0.85)');
    },
    kajuete(g, b, h, tisch) {
      g.fillStyle = '#6b4228'; g.fillRect(0, 0, b, h); g.fillStyle = '#5a3620'; for (let y = 0; y < h; y += 11) g.fillRect(0, y, b, 1);
      [0.2, 0.62].forEach(x => { const X = Math.round(b * x), Y = Math.round(h * 0.28), r = h * 0.15; g.fillStyle = '#d99a00'; g.beginPath(); g.arc(X, Y, r + 3, 0, 7); g.fill(); g.fillStyle = '#8fc4e6'; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill(); g.fillStyle = '#2f7fb0'; g.beginPath(); g.arc(X, Y, r, 0.15, Math.PI - 0.15); g.fill(); });
    },
    insel(g, b, h, tisch) {
      g.fillStyle = '#9fd8ee'; g.fillRect(0, 0, b, h); g.fillStyle = '#2f7fb0'; g.fillRect(0, h * 0.42, b, h); g.fillStyle = '#e3c88f'; g.fillRect(0, h * 0.58, b, h);
      g.fillStyle = '#ffd34d'; g.beginPath(); g.arc(b * 0.16, h * 0.17, h * 0.08, 0, 7); g.fill();
    },
    deck(g, b, h, tisch) {
      g.fillStyle = '#2b2350'; g.fillRect(0, 0, b, h); g.fillStyle = '#e8762c'; g.fillRect(0, h * 0.34, b, h * 0.1); g.fillStyle = '#7a3b6b'; g.fillRect(0, h * 0.24, b, h * 0.1); g.fillStyle = '#1f4f78'; g.fillRect(0, h * 0.44, b, h * 0.2);
      g.fillStyle = '#a8703f'; g.fillRect(0, h * 0.58, b, 4); for (let x = 6; x < b; x += 22) g.fillRect(x, h * 0.58, 4, h * 0.2);
      for (let x = 4, i = 0; x < b; x += 13, i++) { g.fillStyle = ['#ffd34d', '#ff8a5c', '#8fd0ff'][i % 3]; g.fillRect(x, Math.round(h * 0.07 + Math.sin(x / b * Math.PI * 4) ** 2 * h * 0.06), 3, 4); }
      g.fillStyle = '#b07a46'; g.fillRect(0, h * 0.78, b, h);
    },
  };

  /** kasse.worte (optional): own words instead of chest, coins, gross and net (WORTE). Scene: lohn, person (id, else the learner), zettel [facts], kommt [{wer (id in kasse.boten), was, sagt, betrag, recht, darum}], falsch [2 numbers] */
  window.abenteuerSpiele.kasse = (s, w) => {
    const z = w.stand(), bleibt = netto(s.lohn, s.kommt), wem = s.person ? w.person(s.person).name : w.held().name, mische = w.kern.mische || (x => x), W = { ...WORTE, ...w.kasse.worte };
    let nr = 0, offen = false, drin = s.lohn, fehler = 0, kommt = performance.now(), geht = 0, fliegt = 0;
    w.buehne.closest('.abenteuer').dataset.art = 'kasse';
    z.zeilen = [6, 8];
    z.eigenesBild = (g, t, b, h) => {
      const tisch = Math.round(h * 0.72), k = h * 0.84 / 50, ruhig = w.ruhig.matches;
      KULISSE[s.kulisse](g, b, h, tisch);
      g.imageSmoothingEnabled = false;
      const wer = s.kommt[Math.min(nr, s.kommt.length - 1)];
      if (offen && nr < s.kommt.length) {
        const an = ruhig ? 1 : Math.min(1, (t - kommt) / 450), x = b * 0.78 + (1 - an) * b * 0.4 + (geht && !ruhig ? Math.min(1, (t - geht) / 450) * b * 0.5 : 0);
        const bild = w.bilder.pose(w.kasse.boten[wer.wer].aussehen, { blick: 'an', gesicht: 'laecheln', haende: geht ? 'offen' : 'geben', haltung: 'aufrecht', wippt: !ruhig && an < 1 ? Math.floor(t / 110) % 2 : 0 });
        g.save(); g.translate(x, h * 0.97); g.scale(-1, 1); g.drawImage(bild, -17 * k, -52 * k, bild.width * k, bild.height * k); g.restore();
      }
      g.fillStyle = '#8b5e3c'; g.fillRect(0, tisch, b * 0.62, 5); g.fillStyle = '#7b4a2a'; g.fillRect(4, tisch + 5, b * 0.62 - 8, h); g.fillStyle = '#6b4228'; g.fillRect(4, tisch + 5, b * 0.62 - 8, 2);
      const X = Math.round(b * 0.08), B = Math.round(Math.min(b * 0.42, h * 0.78)), H = Math.round(h * 0.2), Y = tisch - H, breit = Math.floor((B - 12) / 7), voll = Math.round(s.lohn / 50), da = Math.round(drin / 50), reihen = Math.ceil(voll / breit);
      g.fillStyle = '#4a2c18'; g.fillRect(X, Y - 4, B, 6);
      for (let i = 0; i < da; i++) {  // one coin on the heap stands for 50
        const r = Math.floor(i / breit), sp = i % breit, y = Y + 3 - Math.round(r * Math.min(4, h * 0.42 / reihen)), x = X + 6 + sp * 7 + (r % 2 ? 2 : 0);
        g.fillStyle = '#a87500'; g.fillRect(x, y, 6, 3); g.fillStyle = (i * 7) % 5 ? '#ffd34d' : '#ffe9a3'; g.fillRect(x, y - 1, 6, 3);
      }
      if (w.kasse.worte) {  // a big glass jar: one sees how much is left
        g.fillStyle = 'rgba(214,240,250,0.92)'; g.fillRect(X, Y, B, H); g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillRect(X + 5, Y + 4, 4, H - 8); g.fillStyle = '#7fb3c8'; g.fillRect(X - 3, Y - 2, B + 6, 4); g.fillRect(X, Y + H - 3, B, 3);
        g.fillStyle = '#fffdf2'; g.fillRect(X + B * 0.28, Y + H * 0.28, B * 0.44, H * 0.44); g.fillStyle = '#3e4354'; g.font = 'bold ' + Math.round(H * 0.36) + 'px sans-serif'; g.textAlign = 'center'; g.fillText('€', X + B / 2, Y + H * 0.63);
      } else {
        g.fillStyle = '#7b4a2a'; g.fillRect(X, Y, B, H); g.fillStyle = '#a8703f'; g.fillRect(X, Y, B, 3); g.fillStyle = '#d99a00'; [0.12, 0.82].forEach(q => g.fillRect(X + Math.round(B * q), Y, 5, H)); g.fillRect(X + Math.round(B / 2) - 4, Y + 5, 8, 9); g.fillStyle = '#2b1b10'; g.fillRect(X + Math.round(B / 2) - 1, Y + 8, 2, 4);
      }
      if (fliegt && !ruhig && t - fliegt < 700) for (let i = 0; i < 7; i++) {
        const q = Math.min(1, Math.max(0, (t - fliegt - i * 45) / 400)); if (q <= 0 || q >= 1) continue;
        g.fillStyle = '#ffd34d'; g.fillRect(X + B * 0.7 + q * (b * 0.68 - X - B * 0.7), Y - 10 - Math.sin(q * Math.PI) * h * 0.22, 5, 4);
      }
    };
    const zeigeText = () => {  // on phones the picture stays in view (style.css); the text starts below it
      w.zeigeAlles();
      const text = w.feld.querySelector('.ab-kiste, .ab-dialog, .ab-auftrag'), verdeckt = w.buehne.getBoundingClientRect().bottom + 8 - (text ? text.getBoundingClientRect().top : Infinity);
      if (getComputedStyle(w.buehne).position === 'sticky' && verdeckt > 0) window.scrollBy({ top: -verdeckt, behavior: 'instant' });
    };
    const kiste = () => {
      const e = w.el('p', 'ab-kiste'), balken = w.el('span', 'ab-kistenbalken');
      balken.style.setProperty('--voll', drin / s.lohn);
      e.append(w.el('strong', '', W.behaelter + ': ' + zahl(drin)), w.el('span', '', ' von ' + zahl(s.lohn) + ' ' + W.muenzen), balken);
      return e;
    };
    const karte = () => {
      const e = w.el('div', 'ab-lohnkarte'), l = w.el('ul');
      l.append(...s.zettel.map(x => w.el('li', '', w.ersetze(x))));
      e.append(w.el('p', 'ab-name', W.karte + ' ' + wem), l);
      return e;
    };
    const rede = k => {
      const wer = w.kasse.boten[k.wer], bild = w.bilder.portrait(wer.aussehen, 'froh'), e = w.el('div', 'ab-dialog'), r = w.el('div', 'ab-rede');
      bild.className = 'ab-portrait'; bild.setAttribute('aria-hidden', 'true');
      const name = w.el('p', 'ab-name', wer.name);
      name.append(w.el('small', '', (nr + 1) + ' von ' + s.kommt.length));
      r.append(name, w.el('p', 'ab-text', w.ersetze(k.sagt)), w.el('p', 'ab-forderung', k.was + ': ' + zahl(k.betrag) + ' ' + W.muenzen));
      e.append(bild, r);
      return e;
    };
    function frage() {
      const k = s.kommt[nr], steuer = w.el('p', 'ab-steuer');
      steuer.append(w.knopf('ab-knopf ab-zahlen', 'Auszahlen', () => antwort(true)), w.knopf('ab-knopf ab-ablehnen', 'Ablehnen', () => antwort(false)), w.ueberspringen(s));
      w.setze(rede(k), karte(), steuer);
      zeigeText();
    }
    function anfang() {
      const steuer = w.el('p', 'ab-steuer');
      steuer.append(w.knopf('ab-knopf ab-oeffnen', W.oeffnen, () => { offen = true; kommt = performance.now(); frage(); }), w.ueberspringen(s));
      w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.frage)), kiste(), karte(), steuer);
      zeigeText();
    }
    function antwort(ja) {
      const k = s.kommt[nr], ok = ja === !!k.recht, steuer = w.el('p', 'ab-steuer');
      if (!ok) fehler += 1;
      if (k.recht) { drin -= k.betrag; fliegt = performance.now(); }
      geht = performance.now();
      w.ton(ok ? 'ja' : 'nein');
      const e = w.el('div', 'ab-antwortkasten ' + (ok ? 'gut' : 'falsch'));
      e.append(w.el('strong', '', ok ? '✓ Richtig! ' : k.recht ? '✗ Doch, ' + W.ab + '. ' : '✗ Halt, ' + W.ab.replace(/^das (\S+)/, 'das $1 nicht') + '! '), w.ersetze(k.darum));
      steuer.append(w.knopf('ab-knopf ab-naechste', nr + 1 < s.kommt.length ? 'Der Nächste, bitte!' : W.schliessen, () => {
        nr += 1; geht = 0; kommt = performance.now();
        if (nr < s.kommt.length) frage(); else schluss();
      }));
      w.setze(kiste(), w.el('p', 'ab-forderung', k.was + ': ' + zahl(k.betrag) + ' ' + W.muenzen), e, steuer);
      zeigeText();
    }
    function schluss() {
      const e = w.el('p', 'ab-kiste', W.zu + ' ' + zahl(s.lohn) + ' ' + W.muenzen + ' waren am Anfang darin.'), liste = w.el('ul', 'ab-lohnliste');
      liste.append(...s.kommt.filter(k => k.recht).map(k => w.el('li', '', '− ' + zahl(k.betrag) + ' ' + k.was)));
      const wahl = w.el('div', 'ab-regler');
      wahl.append(...mische([bleibt, ...s.falsch]).map(n => w.knopf('ab-stellung ab-summe', zahl(n), () => fertig(n))));
      w.setze(e, liste, w.el('p', 'ab-frage', W.noch), wahl);
      zeigeText();
    }
    function fertig(n) {
      const ok = n === bleibt, steuer = w.el('p', 'ab-steuer'), e = w.el('div', 'ab-antwortkasten ' + (ok ? 'gut' : 'falsch'));
      if (!ok) fehler += 1;
      w.ton(ok ? 'fund' : 'nein');
      e.append(w.el('strong', '', ok ? '✓ Genau! ' : '✗ Nicht ganz. '), zahl(s.lohn) + ' ' + W.vorher + ' − ' + zahl(s.lohn - bleibt) + ' ' + W.weg + ' = ' + zahl(bleibt) + ' ' + W.rest + '.');
      steuer.append(w.knopf('ab-knopf', 'Zum Ergebnis', () => w.fertig(s, punkte(fehler))));
      w.setze(kiste(), e, w.el('p', 'ab-text', w.ersetze(s.fertig)), steuer);
      zeigeText();
    }
    w.modus('spiel');
    anfang();
  };
})();
