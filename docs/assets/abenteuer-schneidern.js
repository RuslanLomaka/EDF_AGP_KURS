// The tailor's shop in a game (```abenteuer, scene with "art: schneidern"): a CV is made to measure for one job. First the learner sorts the lines of
// the job advert (must, nice to have, only an offer), then sews an honest proof onto every demand: a good one is concrete, a weak one names only the duty
// or claims too much. The suit gets its colours piece by piece. The content is checked in build.py; the rules are tested in schneidern.test.js.
(function () {
  'use strict';
  /** Lines of the advert sorted wrongly. wahl: muss, kann or angebot for every line. */
  const falschSortiert = (zeilen, wahl) => zeilen.map((q, i) => i).filter(i => zeilen[i].art !== wahl[i]);
  /** One mistake may happen, with more than three it was guessing. */
  const punkte = fehler => (fehler <= 1 ? 2 : fehler <= 3 ? 1 : 0);
  if (typeof module !== 'undefined') { module.exports = { falschSortiert, punkte }; return; }

  const ARTEN = [['muss', 'Muss', '#d92d20'], ['kann', 'Kann', '#ffd34d'], ['angebot', 'Angebot', '#22a35a']];
  const KULISSE = {
    atelier(g, b, h, t, ruhig, m) {
      g.fillStyle = '#7a3b52'; g.fillRect(0, 0, b, h); g.fillStyle = '#6b3047'; for (let x = 0; x < b; x += m * 12) g.fillRect(x, 0, m * 5, h * 0.8);
      g.fillStyle = '#5a3d27'; g.fillRect(0, h * 0.13, b * 0.46, m * 2.5); g.fillRect(0, h * 0.4, b * 0.2, m * 2.5);  // shelves with rolls of cloth
      ['#2563eb', '#ffd34d', '#22c55e', '#ec6ba6', '#f2f2f7', '#e8762c', '#7c3aed'].forEach((f, i) => { const x = m * (3 + i * 13); if (x < b * 0.44) { g.fillStyle = f; g.fillRect(x, h * 0.13 - m * 11, m * 10, m * 11); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x, h * 0.13 - m * 10, m * 10, m * 2); g.fillStyle = 'rgba(20,10,30,0.25)'; g.fillRect(x, h * 0.13 - m * 2, m * 10, m * 2); } });
      g.fillStyle = '#c98f56'; g.fillRect(0, h * 0.8, b, h); g.fillStyle = '#b07a45'; for (let x = 0; x < b; x += m * 22) g.fillRect(x, h * 0.8, m, h);
    },
    stadt(g, b, h, t, ruhig, m) {
      g.fillStyle = '#a9dcf2'; g.fillRect(0, 0, b, h); const w = ruhig ? 0 : (t / 90) % (b * 1.4);
      g.fillStyle = '#ffffff'; [[0.1, 0.1], [0.62, 0.17], [1.05, 0.08]].forEach(([x, y]) => { const q = (x * b + w) % (b * 1.4) - b * 0.2; g.fillRect(q, y * h, m * 26, m * 6); g.fillRect(q + m * 6, y * h - m * 4, m * 13, m * 5); });
      for (let i = 0, x = -m * 6; x < b; i++) { const q = m * (26 + (i * 11) % 17), hh = h * (0.36 + ((i * 3) % 5) * 0.06); g.fillStyle = ['#e8a27a', '#f0d29a', '#9db9d8', '#d98a8a'][i % 4]; g.fillRect(x, h * 0.8 - hh, q, hh); g.fillStyle = '#fff7de'; for (let yy = h * 0.8 - hh + m * 6; yy < h * 0.8 - m * 10; yy += m * 13) for (let xx = x + m * 4; xx < x + q - m * 6; xx += m * 10) g.fillRect(xx, yy, m * 5, m * 7); x += q; }
      g.fillStyle = '#c9c4cf'; g.fillRect(0, h * 0.8, b, h); g.fillStyle = '#b3adbb'; g.fillRect(0, h * 0.8, b, m * 2);
    },
    kueche(g, b, h, t, ruhig, m) {
      g.fillStyle = '#e4eef2'; g.fillRect(0, 0, b, h); g.fillStyle = '#cfdde4'; for (let y = 0; y < h * 0.8; y += m * 11) g.fillRect(0, y, b, m * 0.8); for (let x = 0; x < b; x += m * 11) g.fillRect(x, 0, m * 0.8, h * 0.8);
      g.fillStyle = '#5f6b80'; g.fillRect(0, h * 0.16, b * 0.5, m * 2); [0.05, 0.17, 0.29, 0.41].forEach((x, i) => { const s = ruhig ? 0 : Math.sin(t / 700 + i) * m; g.fillStyle = ['#c98f56', '#3e4354', '#c98f56', '#8791a8'][i]; g.fillRect(x * b + s, h * 0.16 + m * 6, m * 13, m * 9); g.fillStyle = '#3e4354'; g.fillRect(x * b + m * 6, h * 0.16, m, m * 7); });
      g.fillStyle = '#9aa6b8'; g.fillRect(0, h * 0.8, b, h); g.fillStyle = '#7f8ba3'; for (let x = 0; x < b; x += m * 24) g.fillRect(x, h * 0.8, m * 12, h);
    },
  };

  /** schneidern: kulisse, wer (id in team), auftakt, bitte, stelle (job and firm), zeilen [{text, art: muss|kann|angebot, grund}],
   *  teile [{wunsch, wege: [three, the best first], darum}], fertig */
  window.abenteuerSpiele.schneidern = (s, w) => {
    const z = w.stand(), kunde = w.team[s.wer], a = kunde.aussehen, leinen = '#d9d2c0';
    let fehler = 0, lage = 'zu', seit = performance.now(), genaeht = 0, geplatzt = false, wahl = s.zeilen.map(() => null);
    w.buehne.closest('.abenteuer').dataset.art = 'schneidern';
    z.zeilen = [6, 8];
    z.eigenesBild = (g, t, b, h) => {
      const ruhig = w.ruhig.matches, m = Math.max(1, h / 130), k = h * 0.72 / 50, dt = t - seit;
      KULISSE[s.kulisse](g, b, h, t, ruhig, m);
      g.imageSmoothingEnabled = false;
      const froh = lage === 'gut', mitte = b * 0.34;
      // the learner with the tape measure on the left
      const ich = w.bilder.pose(w.held().aussehen, { blick: 'an', gesicht: froh ? 'laecheln' : 'ernst', haende: lage === 'naht' ? 'zeigen' : 'offen', haltung: 'aufrecht' }), kk = k * 0.92;
      g.drawImage(ich, -b * 0.03, h * 0.99 - 52 * kk, ich.width * kk, ich.height * kk);
      // the customer on a round stool; the suit is raw linen first, then it gets its colours: trousers, shirt, cape
      g.fillStyle = 'rgba(20,10,30,0.25)'; g.fillRect(mitte - m * 20, h * 0.955, m * 40, m * 4); g.fillStyle = '#8b5e3c'; g.fillRect(mitte - m * 18, h * 0.89, m * 36, m * 8); g.fillStyle = '#c98f56'; g.fillRect(mitte - m * 18, h * 0.89, m * 36, m * 2);
      const anteil = genaeht / s.teile.length, stoff = geplatzt ? '#ec6ba6' : null;
      const kleid = { ...a, hose: anteil > 0 ? a.hose : leinen, hemd: anteil >= 0.5 ? a.hemd : leinen, umhang: anteil >= 1 ? a.umhang : undefined };
      if (stoff) { if (anteil < 0.5) kleid.hose = stoff; else kleid.hemd = stoff; }
      const bild = w.bilder.pose(kleid, { blick: geplatzt ? 'boden' : 'an', gesicht: froh ? 'breit' : geplatzt ? 'genervt' : 'laecheln', haende: froh ? 'offen' : 'tasche', haltung: froh ? 'aufrecht' : geplatzt ? 'krumm' : 'aufrecht', wippt: froh && !ruhig && Math.floor(t / 260) % 2 ? 1 : 0 });
      const X = mitte - 17 * k, Y = h * 0.89 - 51 * k;
      g.drawImage(bild, X, Y, bild.width * k, bild.height * k);
      if (!froh) { g.fillStyle = '#ffffff'; for (let i = genaeht; i < s.teile.length; i++) for (let q = 0; q < 3; q++) { const x = X + (12 + q * 4) * k, y = Y + (i % 2 ? 27 : 41) * k; g.fillRect(x, y, k * 2, Math.max(1, k * 0.7)); g.fillStyle = '#d92d20'; g.fillRect(x + k * 2, y - k * 0.3, k, k); g.fillStyle = '#ffffff'; } }
      if (geplatzt) for (let i = 0; i < 8; i++) { const p = ruhig ? 0.5 : Math.min(1, dt / 700), r = i * 0.8; g.fillStyle = i % 2 ? '#ec6ba6' : '#ffffff'; g.fillRect(mitte + Math.cos(r) * p * m * 34, h * 0.55 + Math.sin(r) * p * m * 26 + p * p * m * 14, m * 3, m * 3); }
      if (lage === 'zu') return;
      // the advert on the wall: every line gets a mark in its colour; later it shows what has been proved
      const B = Math.min(b * 0.42, m * 78), H = h * 0.8, PX = b * 0.98 - B, PY = h * 0.05;
      g.fillStyle = 'rgba(20,10,30,0.35)'; g.fillRect(PX + m * 2, PY + m * 2, B, H); g.fillStyle = '#fffdf6'; g.fillRect(PX, PY, B, H);
      g.fillStyle = '#7a3b52'; g.fillRect(PX, PY, B, m * 11); g.fillStyle = '#ffffff'; g.fillRect(PX + m * 5, PY + m * 4, B * 0.6, m * 3); g.fillStyle = '#d92d20'; g.fillRect(PX + B / 2 - m * 2, PY - m * 2, m * 4, m * 4);
      const liste = lage === 'sortieren' || lage === 'sortiert' ? s.zeilen : s.teile, hoch = (H - m * 16) / liste.length;
      liste.forEach((q, i) => {
        const y = PY + m * 15 + i * hoch, fertig = liste === s.teile && i < genaeht, art = liste === s.zeilen ? (lage === 'sortiert' ? q.art : wahl[i]) : null;
        const f = art ? ARTEN.find(x => x[0] === art)[2] : fertig ? '#22a35a' : null, dran = liste === s.teile && i === genaeht && lage === 'naht';
        if (dran) { g.fillStyle = '#fff0bd'; g.fillRect(PX + m * 2, y - m * 2, B - m * 4, hoch - m); }
        g.fillStyle = f || '#d6d1c4'; g.fillRect(PX + m * 4, y, m * 6, m * 6);
        if (fertig) { g.fillStyle = '#ffffff'; g.fillRect(PX + m * 5, y + m * 3, m * 1.5, m * 1.5); g.fillRect(PX + m * 6.3, y + m * 4, m * 1.5, m * 1.5); g.fillRect(PX + m * 7.6, y + m * 1.5, m * 1.5, m * 3); }
        g.fillStyle = '#8a90a2'; const lang = (B - m * 18) * (0.6 + ((i * 37) % 40) / 100); g.fillRect(PX + m * 13, y + m, lang, m * 2); if (hoch > m * 11) g.fillRect(PX + m * 13, y + m * 5, lang * 0.6, m * 1.6);
      });
      if (froh) for (let i = 0; i < 12; i++) { const p = ruhig ? 0.35 : (t / 1400 + i * 0.17) % 1, r = i * 0.55; g.fillStyle = ['#ffd34d', '#7cf0c0', '#ec6ba6', '#8fd0ff'][i % 4]; g.fillRect(mitte + Math.cos(r) * p * b * 0.3, h * 0.45 - Math.abs(Math.sin(r)) * p * h * 0.42, m * 3, m * 3); }
    };
    const zeige = neu => { lage = neu; seit = performance.now(); };
    const steuer = (klasse, text, tun, ...mehr) => { const e = w.el('p', 'ab-steuer'); e.append(w.knopf('ab-knopf ' + klasse, text, tun), ...mehr); return e; };
    const kasten = (ok, vorne, text) => { const e = w.el('div', 'ab-antwortkasten ' + (ok ? 'gut' : 'falsch')); e.append(w.el('strong', '', (ok ? '✓ ' : '✗ ') + vorne + ' '), w.ersetze(text)); return e; };
    const rede = (text, miene) => { const e = w.el('div', 'ab-dialog'), r = w.el('div', 'ab-rede'), bild = w.bilder.portrait(a, miene), name = w.el('p', 'ab-name', kunde.name); bild.className = 'ab-portrait'; bild.setAttribute('aria-hidden', 'true'); name.append(w.el('small', '', kunde.rolle)); r.append(name, w.el('p', 'ab-text', w.ersetze(text))); e.append(bild, r); return e; };

    function sortieren() {
      zeige('sortieren');
      const blatt = w.el('div', 'ab-schriftstueck ab-stellenanzeige'), rest = w.el('p', 'ab-frage ab-rest'), los = steuer('ab-sortiert', 'Anzeige prüfen', sortiert);
      const offen = () => { const n = wahl.filter(x => !x).length; rest.textContent = n ? 'Noch ohne Farbe: ' + n : 'Alles sortiert.'; los.firstChild.disabled = n > 0; };
      blatt.append(w.el('p', 'ab-name', s.stelle));
      s.zeilen.forEach((q, i) => {
        const e = w.el('div', 'ab-anzeigenzeile'), text = w.el('p', '', q.text), reihe = w.el('div', 'ab-farben');
        text.id = 'ab-zeile-' + i; reihe.setAttribute('role', 'group'); reihe.setAttribute('aria-labelledby', text.id);
        const knoepfe = ARTEN.map(([art, name]) => w.knopf('ab-stellung ab-art-' + art, name, () => { wahl[i] = art; knoepfe.forEach((k, n) => k.setAttribute('aria-pressed', String(ARTEN[n][0] === art))); w.ton('tick'); offen(); }));
        knoepfe.forEach(k => k.setAttribute('aria-pressed', 'false'));
        reihe.append(...knoepfe); e.append(text, reihe); blatt.append(e);
      });
      w.setze(rede(s.bitte, 'froh'), w.el('p', 'ab-frage', 'Zuerst die Anzeige: Was ist Muss, was ist Kann, und was ist nur ein Angebot der Firma?'), blatt, rest, los, w.ueberspringen(s));
      offen(); w.zeigeAlles();
    }
    function sortiert() {
      const d = falschSortiert(s.zeilen, wahl), l = w.el('ul', 'ab-klappenliste');
      fehler += d.length; zeige('sortiert'); w.ton(d.length ? 'nein' : 'gut');
      s.zeilen.forEach((q, i) => { const falsch = d.includes(i), li = w.el('li', falsch ? 'falsch' : ''); li.append(w.el('strong', '', (falsch ? '✗ ' : '✓ ') + ARTEN.find(x => x[0] === q.art)[1] + ': '), '„' + q.text.replace(/[.,]$/, '') + '“ – ', w.ersetze(q.grund)); l.append(li); });
      w.setze(kasten(!d.length, d.length ? 'Nicht ganz.' : 'Richtig gelesen!', d.length ? 'Schauen Sie auf die Signalwörter:' : 'Jetzt wissen Sie, was zählt.'), l, steuer('ab-naechste', 'Maß nehmen', naehen));
      w.zeigeAlles();
    }
    function naehen() {
      const teil = s.teile[genaeht], wege = w.el('div', 'ab-wege');
      geplatzt = false; zeige('naht');
      wege.append(...(w.kern.mische || (x => x))(teil.wege.map((text, i) => ({ text, i }))).map(({ text, i }) => w.knopf('ab-antwort ab-weg', w.ersetze(text), () => {
        if (i) fehler += 1;
        geplatzt = i > 0; if (!geplatzt) genaeht += 1;
        const fertig = genaeht + (geplatzt ? 1 : 0) >= s.teile.length;
        zeige('naht'); w.ton(i ? 'nein' : 'gut');
        w.setze(kasten(!i, i ? 'Die Naht platzt.' : 'Das sitzt!', teil.darum), ...(i ? [w.el('p', 'ab-auftrag', w.ersetze('Besser: „' + teil.wege[0].replace(/[.]$/, '') + '“'))] : []),
          steuer('ab-naechste', fertig ? 'In den Spiegel schauen' : 'Nächste Naht', () => { if (geplatzt) { genaeht += 1; geplatzt = false; } if (genaeht < s.teile.length) naehen(); else spiegel(); }));
        w.zeigeAlles();
      })));
      w.setze(w.el('p', 'ab-name', 'Naht ' + (genaeht + 1) + ' von ' + s.teile.length), w.el('p', 'ab-auftrag', w.ersetze(teil.wunsch)), w.el('p', 'ab-frage', 'Welche Zeile kommt in den Lebenslauf?'), wege, w.ueberspringen(s));
      w.zeigeAlles();
    }
    function spiegel() {
      zeige('gut'); w.ton('aufstieg');
      const blatt = w.el('div', 'ab-schriftstueck'), l = w.el('ul');
      blatt.append(w.el('p', 'ab-name', 'Aus dem Lebenslauf von ' + kunde.name), l);
      s.teile.forEach(q => l.append(w.el('li', '', w.ersetze(q.wege[0]))));
      w.setze(blatt, w.el('p', 'ab-auftrag', w.ersetze(s.fertig)), steuer('', 'Zum Ergebnis', () => w.fertig(s, punkte(fehler))));
      w.zeigeAlles();
    }
    w.modus('spiel');
    w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.auftakt)), steuer('ab-aufklappen', 'Maßband nehmen', () => { w.ton('kapitel'); sortieren(); }, w.ueberspringen(s)));
    w.zeigeAlles();
  };
})();
