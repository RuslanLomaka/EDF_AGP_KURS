// Sharing a document in a game (```abenteuer, scene with "art: freigeben"). One guest after the other wants to get at the book. The learner
// gives everyone exactly the role they need: none, read, comment or edit. Afterwards something may have gone wrong in the book, and the
// learner finds the right older version in the list. The content is checked in build.py; the rules are tested in freigeben.test.js.
(function () {
  'use strict';
  const ROLLEN = ['kein', 'lesen', 'kommentieren', 'bearbeiten'];
  /** Compares the role given with the role needed: genau, zuviel or zuwenig. */
  const urteil = (soll, gab) => { const d = ROLLEN.indexOf(gab) - ROLLEN.indexOf(soll); return d > 0 ? 'zuviel' : d < 0 ? 'zuwenig' : 'genau'; };
  /** Wrong decisions: one may happen, with more than three it was guessing. */
  const punkte = fehler => (fehler <= 1 ? 2 : fehler <= 3 ? 1 : 0);
  if (typeof module !== 'undefined') { module.exports = { ROLLEN, urteil, punkte }; return; }

  const NAME = { kein: 'Kein Zugriff', lesen: 'Betrachter', kommentieren: 'Kommentator', bearbeiten: 'Mitbearbeiter' };
  const FARBE = { kein: '#8791a8', lesen: '#2563eb', kommentieren: '#d99a00', bearbeiten: '#15803d' };
  const kerze = (g, x, y, m, t, ruhig) => { g.fillStyle = '#f4ecd6'; g.fillRect(x, y, m * 3, m * 7); g.fillStyle = '#ffb03a'; g.fillRect(x + m * 0.5, y - m * (ruhig ? 3 : 3 + Math.floor(t / 160 + x) % 2 * 0.7), m * 2, m * 3); g.fillStyle = '#fff0b8'; g.fillRect(x + m, y - m * 1.6, m, m * 1.4); };
  const regal = (g, x, y, b, h, m, saat) => {
    g.fillStyle = '#4a2f20'; g.fillRect(x, y, b, h);
    for (let r = 0, yy = y + m * 2; yy + m * 13 < y + h; yy += m * 15, r++) { g.fillStyle = '#2a1a12'; g.fillRect(x + m * 2, yy, b - m * 4, m * 12); for (let i = 0, xx = x + m * 3; xx < x + b - m * 6; i++) { const br = m * (2 + (i * 7 + r * 3 + saat) % 3), ho = m * (7 + (i * 5 + r * 2 + saat) % 5); g.fillStyle = ['#8e2a20', '#2f6b4f', '#38508a', '#a8703f', '#6d4a8c', '#b98544'][(i * 5 + r * 7 + saat) % 6]; g.fillRect(xx, yy + m * 12 - ho, br, ho); g.fillStyle = 'rgba(255,233,163,0.6)'; g.fillRect(xx, yy + m * 14 - ho, br, m * 0.7); xx += br + (i % 4 === 3 ? m : 0); } }
  };
  const KULISSE = {
    bibliothek(g, b, h, t, ruhig, m) { g.fillStyle = '#3b2c4a'; g.fillRect(0, 0, b, h); for (let x = 0, i = 0; x < b; x += m * 52, i++) regal(g, x + m * 2, m * 3, m * 48, h * 0.78, m, i); },
    kueche(g, b, h, t, ruhig, m) {
      g.fillStyle = '#5b5566'; g.fillRect(0, 0, b, h); g.fillStyle = '#4c4757'; for (let y = 0, r = 0; y < h; y += m * 9, r++) { g.fillRect(0, y, b, m); for (let x = (r % 2) * m * 10; x < b; x += m * 20) g.fillRect(x, y, m, m * 9); }
      g.fillStyle = '#7b4a2a'; g.fillRect(b * 0.24, h * 0.2, b * 0.52, m * 2); ['#6cc25c', '#d92d20', '#d99a00', '#b56bd6', '#8fd0ff', '#ec6ba6'].forEach((f, i) => { const x = b * (0.26 + i * 0.085); g.fillStyle = '#e8f0f5'; g.fillRect(x, h * 0.2 - m * 9, m * 6, m * 9); g.fillStyle = f; g.fillRect(x + m, h * 0.2 - m * (4 + i % 3), m * 4, m * (3 + i % 3)); g.fillStyle = '#a8703f'; g.fillRect(x + m * 1.5, h * 0.2 - m * 11, m * 3, m * 2); });
    },
    turm(g, b, h, t, ruhig, m) {
      g.fillStyle = '#1d2047'; g.fillRect(0, 0, b, h); for (let i = 0; i < 46; i++) { g.fillStyle = !ruhig && (Math.floor(t / 400) + i) % 9 === 0 ? '#fff6d6' : '#a9b2e0'; g.fillRect((i * 97) % b, (i * 53) % (h * 0.7), m * (i % 5 ? 0.8 : 1.5), m * (i % 5 ? 0.8 : 1.5)); }
      g.fillStyle = '#ffe9a3'; g.beginPath(); g.arc(b * 0.72, h * 0.2, h * 0.12, 0, 7); g.fill(); g.fillStyle = '#1d2047'; g.beginPath(); g.arc(b * 0.72 - h * 0.05, h * 0.18, h * 0.11, 0, 7); g.fill();
      g.fillStyle = '#6b6580'; g.fillRect(0, h * 0.72, b, h); g.fillStyle = '#57516b'; for (let x = 0; x < b; x += m * 16) g.fillRect(x, h * 0.72 - m * 7, m * 9, m * 7);
    },
  };

  /** freigeben: kulisse, buch (title of the document), gaeste [{wer (id in team), sagt, rolle, darum}], optional zurueck {frage, versionen [{zeit, was, gut}],
   *  newest first, darum}, fertig */
  window.abenteuerSpiele.freigeben = (s, w) => {
    const z = w.stand(), liste = [];
    let nr = 0, fehler = 0, kleckse = 0, gezeigt = '', seit = performance.now(), laeuft = false;
    w.buehne.closest('.abenteuer').dataset.art = 'freigeben';
    z.zeilen = [6, 8];
    z.eigenesBild = (g, t, b, h) => {
      const ruhig = w.ruhig.matches, m = Math.max(1, h / 130), k = h * 0.8 / 50, an = ruhig ? 1 : Math.min(1, (t - seit) / 380);
      KULISSE[s.kulisse](g, b, h, t, ruhig, m);
      g.fillStyle = '#6b4a2f'; g.fillRect(0, h * 0.86, b, h); g.fillStyle = '#553a25'; for (let x = 0; x < b; x += m * 26) g.fillRect(x, h * 0.86, m, h);
      g.imageSmoothingEnabled = false;
      const held = w.bilder.pose(w.held().aussehen, { blick: 'an', gesicht: 'laecheln', haende: gezeigt ? 'offen' : 'tasche', haltung: 'aufrecht' });
      g.drawImage(held, b * 0.04, h * 0.98 - 52 * k, held.width * k, held.height * k);
      if (laeuft && nr < s.gaeste.length) {
        const a = w.team[s.gaeste[nr].wer].aussehen, X = b * 0.86 + (gezeigt ? 0 : (1 - an) * b * 0.4), hupf = !ruhig && !gezeigt && an < 1 ? Math.floor(t / 110) % 2 * m * 2 : 0;
        if (a.wesen) { const bild = w.bilder.figur(a, 'links', 0), q = Math.min(h * 0.6 / bild.height, b * 0.3 / bild.width); g.drawImage(bild, X - bild.width * q / 2, h * 0.96 - bild.height * q - hupf, bild.width * q, bild.height * q); }
        else { const bild = w.bilder.pose(a, { blick: 'an', gesicht: gezeigt ? 'laecheln' : 'ernst', haende: 'offen', haltung: 'aufrecht' }); g.save(); g.translate(X, h * 0.98 - hupf); g.scale(-1, 1); g.drawImage(bild, -17 * k, -52 * k, bild.width * k, bild.height * k); g.restore(); }
      }
      // the open book on its desk; one feather in an own colour for everybody who may edit
      const bb = Math.min(b * 0.34, h * 0.92), bh = h * 0.4, x = b * 0.47 - bb / 2, y = h * 0.36;
      g.fillStyle = '#4a2f20'; g.fillRect(b * 0.47 - m * 5, y + bh, m * 10, h); g.fillStyle = '#7b4a2a'; g.fillRect(x + bb * 0.1, y + bh, bb * 0.8, m * 4);
      kerze(g, x - m * 7, y + bh - m * 3, m, t, ruhig); kerze(g, x + bb + m * 4, y + bh - m * 3, m, t + 300, ruhig);
      g.fillStyle = '#241c33'; g.fillRect(x - m * 2, y - m, bb + m * 4, bh + m * 3); g.fillStyle = '#6d2a4a'; g.fillRect(x - m, y, bb + m * 2, bh + m);
      g.fillStyle = '#fdf6e0'; g.fillRect(x + m, y - m, bb - m * 2, bh); g.fillStyle = '#d9c99a'; g.fillRect(x + bb / 2 - m, y - m, m * 2, bh); g.fillRect(x + m, y + bh - m * 2, bb - m * 2, m);
      const zeilen = laeuft || nr ? Math.min(12, 3 + nr) : 3, schreiber = liste.filter(l => l.rolle === 'bearbeiten');
      for (let i = 0; i < zeilen; i++) { const re = i >= 6, zy = y + bh * (0.13 + (i % 6) * 0.13), zx = x + (re ? bb * 0.56 : bb * 0.08), lang = bb * (0.36 - (i * 7 % 4) * 0.03); g.fillStyle = i % 6 ? '#8a7a9a' : '#6d2a4a'; g.fillRect(zx, zy, i === zeilen - 1 && laeuft && !ruhig ? lang * ((t / 1400) % 1) : lang, m * 1.5); }
      schreiber.slice(-4).forEach((l, i) => { const fx = x + bb * (0.62 + (i % 2) * 0.17) + (ruhig ? 0 : Math.sin(t / 260 + i * 2) * m * 3), fy = y + bh * (0.42 + Math.floor(i / 2) * 0.24); g.fillStyle = ['#d92d20', '#2563eb', '#15803d', '#a21caf'][i]; for (let q = 0; q < 7; q++) g.fillRect(fx + q * m, fy - q * m * 2, m * (q < 2 ? 1 : 3), m * 2); });
      for (let i = 0; i < kleckse; i++) { g.fillStyle = '#2b2355'; const cx = x + bb * (0.2 + (i * 0.27) % 0.6), cy = y + bh * (0.35 + (i * 0.31) % 0.45); g.fillRect(cx, cy, m * 6, m * 4); g.fillRect(cx + m, cy - m, m * 4, m * 6); g.fillRect(cx + m * 7, cy + m * 3, m * 2, m * 2); }
      if (gezeigt) {  // the badge of the role rises
        const q = m * 9, X = b * 0.7, Y = y - q * an; g.fillStyle = '#241c33'; g.fillRect(X - m, Y - m, q * 1.4 + m * 2, q * 1.4 + m * 2); g.fillStyle = FARBE[gezeigt]; g.fillRect(X, Y, q * 1.4, q * 1.4); g.fillStyle = '#ffffff';
        if (gezeigt === 'kein') { g.fillRect(X + m * 3, Y + m * 6, m * 7, m * 4); g.fillRect(X + m * 4, Y + m * 2, m, m * 4); g.fillRect(X + m * 8, Y + m * 2, m, m * 4); g.fillRect(X + m * 4, Y + m * 2, m * 5, m); }
        else if (gezeigt === 'lesen') { g.fillRect(X + m * 2, Y + m * 5, m * 9, m * 3); g.fillRect(X + m * 4, Y + m * 3.6, m * 5, m * 6); g.fillStyle = FARBE.lesen; g.fillRect(X + m * 5.5, Y + m * 5.4, m * 2, m * 2); }
        else if (gezeigt === 'kommentieren') { g.fillRect(X + m * 2, Y + m * 2.5, m * 9, m * 6); g.fillRect(X + m * 3, Y + m * 8.5, m * 2, m * 2); }
        else for (let i = 0; i < 7; i++) g.fillRect(X + m * (3 + i), Y + m * (9 - i), m * 2, m * 2);
      }
    };
    const zeigeText = () => {  // on phones the picture stays in view (style.css); the text starts below it
      w.zeigeAlles();
      const text = w.feld.querySelector('.ab-dialog, .ab-auftrag, .ab-antwortkasten, .ab-frage'), verdeckt = w.buehne.getBoundingClientRect().bottom + 8 - (text ? text.getBoundingClientRect().top : Infinity);
      if (getComputedStyle(w.buehne).position === 'sticky' && verdeckt > 0) window.scrollBy({ top: -verdeckt, behavior: 'instant' });
    };
    const zugriff = () => {
      const e = w.el('div', 'ab-notizbuch'), l = w.el('ul');
      l.append(...liste.map(x => { const li = w.el('li'); li.append(w.el('strong', '', w.team[x.wer].name + ': '), NAME[x.rolle]); return li; }));
      e.append(w.el('p', 'ab-name', '„' + s.buch + '“: Wer hat Zugriff?'), liste.length ? l : w.el('p', '', 'Noch niemand, nur Sie.'));
      return e;
    };
    const kasten = (ok, vorne, text) => { const e = w.el('div', 'ab-antwortkasten ' + (ok ? 'gut' : 'falsch')); e.append(w.el('strong', '', (ok ? '✓ Richtig! ' : '✗ Leider nicht. ') + vorne), w.ersetze(text)); return e; };
    const weiterKnopf = (text, tun) => { const e = w.el('p', 'ab-steuer'); e.append(w.knopf('ab-knopf ab-naechste', text, tun)); return e; };
    function gast() {
      const f = s.gaeste[nr], wer = w.team[f.wer], bild = w.bilder.portrait(wer.aussehen, 'froh'), e = w.el('div', 'ab-dialog'), r = w.el('div', 'ab-rede'), wahl = w.el('div', 'ab-karten ab-rollen'), name = w.el('p', 'ab-name', wer.name);
      gezeigt = ''; seit = performance.now();
      bild.className = 'ab-portrait'; bild.setAttribute('aria-hidden', 'true');
      name.append(w.el('small', '', wer.rolle + ' · Gast ' + (nr + 1) + ' von ' + s.gaeste.length));
      r.append(name, w.el('p', 'ab-text', w.ersetze(f.sagt))); e.append(bild, r);
      wahl.append(...ROLLEN.map(k => w.knopf('ab-stellung ab-rolle-' + k, NAME[k], () => gib(k))));
      w.setze(e, wahl, zugriff(), w.ueberspringen(s));
      zeigeText();
    }
    function gib(k) {
      const f = s.gaeste[nr], u = urteil(f.rolle, k), ok = u === 'genau';
      if (!ok) fehler += 1;
      if (u === 'zuviel') kleckse = Math.min(5, kleckse + 1);
      gezeigt = f.rolle; seit = performance.now(); w.ton('stempel');
      setTimeout(() => w.ton(ok ? 'ja' : 'nein'), 250);
      if (f.rolle !== 'kein') liste.push({ wer: f.wer, rolle: f.rolle });
      w.setze(kasten(ok, ok ? '' : (u === 'zuviel' ? 'Das ist zu viel' : 'Das ist zu wenig') + '. Hier passt: ' + NAME[f.rolle] + '. ', f.darum), weiterKnopf('Weiter', () => { nr += 1; gezeigt = ''; if (nr < s.gaeste.length) gast(); else if (s.zurueck) versionen(); else schluss(); }), zugriff());
      zeigeText();
    }
    function versionen() {  // newest first, as in the real list
      const v = s.zurueck, wahl = w.el('div', 'ab-antworten');
      kleckse = 5; seit = performance.now(); w.ton('funke');
      wahl.append(...v.versionen.map(x => { const kn = w.knopf('ab-antwort ab-version', '', () => {
        if (!x.gut) fehler += 1;
        kleckse = 0; w.ton(x.gut ? 'gut' : 'nein');
        w.setze(kasten(!!x.gut, x.gut ? '' : 'Hier passt: ' + v.versionen.find(q => q.gut).zeit + '. ', v.darum), weiterKnopf('Weiter', schluss));
        zeigeText();
      }); kn.append(w.el('strong', '', x.zeit + ' '), w.ersetze(x.was)); return kn; }));
      w.setze(w.el('p', 'ab-frage', w.ersetze(v.frage)), wahl);
      zeigeText();
    }
    function schluss() {
      const e = w.el('p', 'ab-steuer');
      e.append(w.knopf('ab-knopf', 'Zum Ergebnis', () => w.fertig(s, punkte(fehler))));
      w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.fertig)), zugriff(), e);
      zeigeText();
    }
    w.modus('spiel');
    const steuer = w.el('p', 'ab-steuer');
    steuer.append(w.knopf('ab-knopf ab-aufklappen', 'Buch öffnen', () => { laeuft = true; w.ton('kapitel'); gast(); }), w.ueberspringen(s));
    w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.frage)), steuer);
    zeigeText();
  };
})();
