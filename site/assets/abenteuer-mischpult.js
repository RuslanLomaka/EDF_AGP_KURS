// The mixing desk in a game (```abenteuer, scene with "art: mischpult"). Every person has a fader; it sets how much of the profit they get
// ("art: gewinn") or how much a creditor may demand from them at most ("art: schuld"). When everything is right, the band plays; otherwise the
// loudspeakers whistle. The content is checked in build.py; the rules are tested in mischpult.test.js.
(function () {
  'use strict';
  /** The right position of every fader: profit by shares, by contributions or by heads; debts by who is liable for how much. */
  const richtig = l => {
    if (l.art === 'schuld') return l.kanaele.map(k => (k.haftet === 'voll' ? l.betrag : k.haftet === 'nichts' ? 0 : Math.min(l.betrag, k.haftet)));
    const teile = l.kanaele.map(k => (l.nach === 'koepfe' ? 1 : k.teil)), alle = teile.reduce((a, b) => a + b, 0);
    return teile.map(t => l.betrag * t / alle);
  };
  /** Numbers of the faders that are wrong. */
  const schief = (l, stand) => richtig(l).map((r, i) => (r === stand[i] ? -1 : i)).filter(i => i >= 0);
  /** One whistle may happen, after more than three it was guessing. */
  const punkte = pfiffe => (pfiffe <= 1 ? 2 : pfiffe <= 3 ? 1 : 0);
  if (typeof module !== 'undefined') { module.exports = { richtig, schief, punkte }; return; }

  const euro = n => n.toLocaleString('de-DE') + ' €';
  const zelle = (g, x, y, b, h, f) => { g.fillStyle = f; g.fillRect(x, y, b, h); };
  const KULISSE = {
    proberaum(g, b, h, t, ruhig, m) {  // a garage with egg boxes on the wall
      zelle(g, 0, 0, b, h, '#6d5a4a'); for (let y = 0; y < h * 0.74; y += m * 9) for (let x = (y / (m * 9)) % 2 * m * 6; x < b; x += m * 12) { zelle(g, x, y, m * 9, m * 6, '#7d6957'); zelle(g, x + m * 3, y + m * 2, m * 3, m * 2, '#584839'); }
      zelle(g, 0, h * 0.76, b, h, '#8a7f96'); zelle(g, b * 0.06, h * 0.84, b * 0.88, h * 0.11, '#a5473c'); zelle(g, b * 0.06, h * 0.86, b * 0.88, m * 2, '#ffd34d');
      zelle(g, b * 0.5 - m, 0, m * 2, h * 0.08, '#241c33'); zelle(g, b * 0.5 - m * 6, h * 0.08, m * 12, m * 4, '#ffd34d');
    },
    wiese(g, b, h, t, ruhig, m) {  // a festival field in the rain
      zelle(g, 0, 0, b, h, '#8a9bb0'); zelle(g, 0, h * 0.5, b, h, '#5f8a4f'); zelle(g, 0, h * 0.78, b, h, '#7a5c40');
      for (let i = 0; i < 5; i++) { const x = b * (0.02 + i * 0.21), y = h * 0.56, f = ['#d9534a', '#2f7fb5', '#d99a00', '#7c5cc4', '#2f9a6a'][i]; for (let k = 0; k < 9; k++) zelle(g, x + m * (9 - k), y - m * (18 - k * 2), m * (2 + k * 2), m * 2, k % 2 ? f : '#f3efe6'); }
      for (let i = 0; i < 40; i++) { const x = (i * 71) % b, y = ((i * 53) + (ruhig ? 0 : t / 5)) % h; zelle(g, x, y, m * 0.6, m * 5, 'rgba(225,238,250,0.55)'); }
      for (let i = 0; i < 4; i++) zelle(g, b * (0.1 + i * 0.24), h * 0.93, m * 20, m * 3, '#94785c');
    },
    buehne(g, b, h, t, ruhig, m) {  // the big stage at night
      zelle(g, 0, 0, b, h, '#1d1733');
      for (let i = 0; i < 5; i++) { const x = b * (0.1 + i * 0.2), s = ruhig ? 0 : Math.sin(t / 900 + i) * b * 0.07; g.fillStyle = ['rgba(236,107,166,0.26)', 'rgba(255,211,77,0.26)', 'rgba(124,240,192,0.24)', 'rgba(143,208,255,0.26)', 'rgba(192,132,252,0.28)'][i]; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + s - b * 0.1, h * 0.8); g.lineTo(x + s + b * 0.1, h * 0.8); g.fill(); zelle(g, x - m * 4, 0, m * 8, m * 5, '#5b6780'); }
      zelle(g, 0, h * 0.78, b, h, '#4a3550'); zelle(g, 0, h * 0.78, b, m * 2, '#8a6a90');
      for (let x = 0, i = 0; x < b; x += m * 9, i++) { const y = h * 0.965 + (ruhig ? 0 : Math.abs(Math.sin(t / 260 + i)) * -m * 3); zelle(g, x, y, m * 7, m * 12, '#120d22'); }
    },
  };

  /** mischpult: kulisse, frage, auftakt, lieder [{titel, art, nach, betrag, schritt, zettel, kanaele: [{wer (id in team), teil | haftet}], hinweis, darum}], fertig */
  window.abenteuerSpiele.mischpult = (s, w) => {
    const z = w.stand();
    let nr = 0, pfiffe = 0, hier = 0, werte = [], lage = 'zu', seit = performance.now();
    w.buehne.closest('.abenteuer').dataset.art = 'mischpult';
    z.zeilen = [6, 8];
    z.eigenesBild = (g, t, b, h) => {
      const ruhig = w.ruhig.matches, m = Math.max(1, h / 130), l = s.lieder[Math.min(nr, s.lieder.length - 1)], n = l.kanaele.length, feld = b / n, k = Math.min(h * 0.56, feld * 1.25) / 50;
      KULISSE[s.kulisse](g, b, h, t, ruhig, m);
      g.imageSmoothingEnabled = false;
      if (lage === 'pfeift' && !ruhig) g.translate(Math.sin(t / 28) * m * Math.max(0, 1 - (t - seit) / 700) * 2, 0);
      l.kanaele.forEach((kn, i) => {
        const a = w.team[kn.wer].aussehen, x = feld * i, voll = lage === 'zu' ? 0 : werte[i] / l.betrag, spielt = lage === 'spielt', hupf = spielt && !ruhig ? Math.abs(Math.sin(t / 150 + i * 0.8)) * m * 5 : 0;
        const bx = x + feld * 0.06, bb = Math.min(feld * 0.3, m * 30), by = h * 0.34, bh = h * 0.56;  // loudspeaker with the level next to it
        zelle(g, bx + m * 2, by + m * 2, bb, bh, 'rgba(10,5,20,0.35)'); zelle(g, bx, by, bb, bh, '#241c33'); zelle(g, bx, by, bb, m * 2, '#4b415e');
        for (let q = 0; q < 10; q++) { const an = q < Math.round(voll * 10); zelle(g, bx + bb * 0.14, by + bh * (0.93 - q * 0.088), bb * 0.72, bh * 0.06, an ? (q > 7 ? '#ff6b5e' : q > 5 ? '#ffd34d' : '#4ade80') : '#3a3052'); }
        const mx = x + feld * 0.66, blick = { blick: 'an', gesicht: spielt ? 'breit' : lage === 'pfeift' ? 'genervt' : 'ernst', haende: spielt ? 'offen' : 'tasche', haltung: 'aufrecht' };
        if (a.wesen) { const bild = w.bilder.figur(a, 'links', 0), q = h * 0.4 / bild.height; g.drawImage(bild, mx - bild.width * q / 2, h * 0.94 - bild.height * q - hupf, bild.width * q, bild.height * q); }
        else { const bild = w.bilder.pose(a, blick); g.drawImage(bild, mx - 17 * k, h * 0.95 - 52 * k - hupf, bild.width * k, bild.height * k); }
        if (spielt) for (let q = 0; q < 3; q++) { const y = ruhig ? h * (0.1 + q * 0.09) : h * 0.4 - ((t / 14 + q * 37 + i * 23) % (h * 0.38)), nx = x + feld * (0.3 + q * 0.22), f = ['#ffd34d', '#ec6ba6', '#8fd0ff'][q]; zelle(g, nx, y, m * 4, m * 3, f); zelle(g, nx + m * 3, y - m * 8, m, m * 9, f); zelle(g, nx + m * 3, y - m * 8, m * 4, m * 2, f); }
      });
      g.setTransform(1, 0, 0, 1, 0, 0);
    };
    const zeige = neu => { lage = neu; seit = performance.now(); };
    const steuer = (klasse, text, tun, ...mehr) => { const e = w.el('p', 'ab-steuer'); e.append(w.knopf('ab-knopf ' + klasse, text, tun), ...mehr); return e; };
    const zeigeText = () => {  // on phones the picture stays in view (style.css); the text starts below it
      w.zeigeAlles();
      const text = w.feld.querySelector('.ab-antwortkasten, .ab-lohnkarte, .ab-auftrag'), verdeckt = w.buehne.getBoundingClientRect().bottom + 8 - (text ? text.getBoundingClientRect().top : Infinity);
      if (getComputedStyle(w.buehne).position === 'sticky' && verdeckt > 0) window.scrollBy({ top: -verdeckt, behavior: 'instant' });
    };
    const zettel = l => {
      const e = w.el('div', 'ab-lohnkarte ab-liedzettel'), ul = w.el('ul');
      l.zettel.forEach(t => ul.append(w.el('li', '', w.ersetze(t))));
      e.append(w.el('p', 'ab-name', 'Lied ' + (nr + 1) + ' von ' + s.lieder.length + ': ' + l.titel), w.el('p', 'ab-forderung', (l.art === 'gewinn' ? 'Gewinn: ' : 'Rechnung: ') + euro(l.betrag)), ul);
      return e;
    };
    function lied() { werte = s.lieder[nr].kanaele.map(() => 0); hier = 0; mischen(); }
    function mischen(kasten) {
      const l = s.lieder[nr], gewinn = l.art === 'gewinn', pult = w.el('div', 'ab-pult'), summe = w.el('p', 'ab-pultsumme');
      if (!kasten) zeige('mischt');
      const los = steuer('ab-play', 'Abspielen', spielen, w.ueberspringen(s));
      const frisch = () => {
        const rest = l.betrag - werte.reduce((a, b) => a + b, 0);
        summe.textContent = !gewinn ? 'Die Rechnung wird zusammen nur einmal bezahlt. Aber wen darf man fragen?' : rest > 0 ? 'Noch zu verteilen: ' + euro(rest) : rest < 0 ? 'Das ist zu viel: ' + euro(-rest) : 'Alles ist verteilt.';
        los.firstChild.disabled = gewinn && rest !== 0;
      };
      pult.append(...l.kanaele.map((kn, i) => {
        const name = w.team[kn.wer].name, e = w.el('div', 'ab-kanal'), saeule = w.el('span', 'ab-saeule'), wert = w.el('output', '', euro(0)), setze = v => {
          werte[i] = Math.max(0, Math.min(l.betrag, v)); wert.textContent = euro(werte[i]); saeule.style.setProperty('--voll', werte[i] / l.betrag);
          mehr.disabled = werte[i] >= l.betrag; weniger.disabled = werte[i] <= 0; if (lage !== 'mischt') zeige('mischt'); frisch();
        };
        const taste = (klasse, zeichen, wort, v) => { const kn = w.knopf('ab-stellung ' + klasse, zeichen, () => { setze(werte[i] + v); w.ton('tick'); }); kn.setAttribute('aria-label', name + ': ' + wort); return kn; };
        const mehr = taste('ab-lauter', '+', 'mehr', l.schritt), weniger = taste('ab-leiser', '−', 'weniger', -l.schritt);
        saeule.setAttribute('aria-hidden', 'true'); saeule.title = 'Regler';
        saeule.addEventListener('click', ev => { const r = saeule.getBoundingClientRect(); setze(Math.round((1 - (ev.clientY - r.top) / r.height) * l.betrag / l.schritt) * l.schritt); w.ton('tick'); });
        e.append(w.el('strong', '', name), mehr, saeule, weniger, wert);
        wert.setAttribute('aria-label', name); wert.textContent = euro(werte[i]); saeule.style.setProperty('--voll', werte[i] / l.betrag);
        mehr.disabled = werte[i] >= l.betrag; weniger.disabled = werte[i] <= 0;
        return e;
      }));
      frisch();
      w.setze(...(kasten ? [kasten] : []), zettel(l), w.el('p', 'ab-frage', gewinn ? 'Wie viel Gewinn bekommt jede Person?' : 'Wie viel darf man höchstens von jeder Person verlangen?'), pult, summe, los);
      zeigeText();
    }
    function spielen() {
      const l = s.lieder[nr], falsch = schief(l, werte), letztes = nr + 1 === s.lieder.length, kasten = w.el('div', 'ab-antwortkasten ' + (falsch.length ? 'falsch' : 'gut'));
      if (falsch.length) { pfiffe += 1; hier += 1; }
      if (falsch.length && hier < 3) {
        zeige('pfeift'); w.ton('nein');
        kasten.append(w.el('strong', '', '✗ Es pfeift! ' + (falsch.length === 1 ? 'Ein Regler steht falsch. ' : falsch.length + ' Regler stehen falsch. ')), w.ersetze(l.hinweis));
        return mischen(kasten);
      }
      werte = richtig(l); zeige('spielt'); w.ton(falsch.length ? 'nein' : 'aufstieg');
      const liste = w.el('ul', 'ab-lohnliste');
      l.kanaele.forEach((kn, i) => { const li = w.el('li'); li.append(w.el('strong', '', w.team[kn.wer].name + ': '), euro(werte[i])); liste.append(li); });
      kasten.append(w.el('strong', '', falsch.length ? 'So klingt es richtig. ' : '✓ Das klingt gut! '), w.ersetze(l.darum), liste);
      w.setze(kasten, steuer('ab-naechste', letztes ? 'Applaus' : 'Nächstes Lied', () => { if (letztes) schluss(); else { nr += 1; lied(); } }));
      zeigeText();
    }
    function schluss() {
      zeige('zu'); w.ton('aufstieg');
      w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.fertig)), steuer('', 'Zum Ergebnis', () => w.fertig(s, punkte(pfiffe))));
      zeigeText();
    }
    w.modus('spiel');
    w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.auftakt)), steuer('ab-aufklappen', 'Mischpult einschalten', () => { w.ton('kapitel'); lied(); }, w.ueberspringen(s)));
    zeigeText();
  };
})();
