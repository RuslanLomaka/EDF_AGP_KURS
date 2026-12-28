// Collective bargaining in a game (```abenteuer, scene with "art: tarif"). First the other side asks questions about the rules, then the
// learner puts a package together: one step for every topic. Each step costs something, the chest of the employer is not endless, and
// every member of the union has a wish. A package is agreed when the chest can pay it and three of the four members say yes.
// The content is checked in build.py; the rules are tested in tarif.test.js.
(function () {
  'use strict';
  const JA = 3;
  const kosten = (themen, paket) => themen.reduce((n, p, i) => n + p.kosten[paket[i]], 0);
  /** Which members say yes: will = [[topic, step], …], at least this step for each of them. */
  const jaVon = (mitglieder, paket) => mitglieder.map(m => m.will.every(([i, ab]) => paket[i] >= ab));
  const gilt = (s, paket) => kosten(s.themen, paket) <= s.kasse && jaVon(s.mitglieder, paket).filter(Boolean).length >= JA;
  /** Wrong answers and refused offers count together: one may happen. */
  const punkte = fehler => (fehler <= 1 ? 2 : fehler <= 3 ? 1 : 0);
  if (typeof module !== 'undefined') { module.exports = { kosten, jaVon, gilt, punkte }; return; }

  const FARBEN = { zelt: ['#c98f56', '#b27c4b'], tempel: ['#f0cd97', '#e3b778'], palast: ['#8c5a86', '#7a4a75'] };

  function raum(g, b, h, kulisse) {
    const [w1, w2] = FARBEN[kulisse];
    g.fillStyle = w1; g.fillRect(0, 0, b, h);
    if (kulisse === 'zelt') {  // cloth of a tent, the desert in the opening
      g.fillStyle = w2; for (let x = 0; x < b; x += 36) g.fillRect(x, 0, 18, h);
      const m = b * 0.72; g.fillStyle = '#9fd6ee'; g.beginPath(); g.moveTo(m, h * 0.04); g.lineTo(m + h * 0.4, h); g.lineTo(m - h * 0.4, h); g.fill();
      g.fillStyle = '#d99a4a'; g.beginPath(); g.moveTo(m, h * 0.3); g.lineTo(m + h * 0.32, h * 0.8); g.lineTo(m - h * 0.32, h * 0.8); g.fill();
    } else {
      if (kulisse === 'tempel') { g.fillStyle = '#9fd6ee'; g.fillRect(0, 0, b, h * 0.5); g.fillStyle = '#ffd34d'; g.fillRect(b * 0.5, h * 0.06, 16, 16); g.fillStyle = w2; g.fillRect(0, h * 0.5, b, 4); }
      for (let i = 0; i < 6; i++) {  // columns with signs on them
        const x = b * (i + 0.5) / 6 - 11, f = kulisse === 'tempel' ? '#d9a860' : '#c98a3f';
        g.fillStyle = f; g.fillRect(x, 0, 22, h); g.fillStyle = '#7a4a26'; g.fillRect(x + 18, 0, 4, h); g.fillStyle = '#2563a8'; g.fillRect(x - 3, h * 0.06, 28, 5);
        g.fillStyle = '#5a3d27'; [0.16, 0.27, 0.38].forEach((u, n) => { const y = h * u, k = (i + n) % 3; if (k === 0) { g.fillRect(x + 6, y, 8, 2); g.fillRect(x + 9, y, 2, 8); } else if (k === 1) { g.fillRect(x + 5, y, 9, 6); g.fillStyle = f; g.fillRect(x + 7, y + 2, 5, 2); g.fillStyle = '#5a3d27'; } else { g.fillRect(x + 5, y, 3, 7); g.fillRect(x + 11, y, 3, 7); } });
      }
      if (w1 === FARBEN.palast[0]) { g.fillStyle = w2; g.fillRect(0, h * 0.72, b, h); }
    }
  }
  function sack(g, x, y, k, voll) {
    g.fillStyle = '#5a3d27'; g.fillRect(x - k, y - k, 9 * k, 10 * k); g.fillStyle = voll ? '#d9b98a' : '#8d7a63'; g.fillRect(x, y, 7 * k, 8 * k); g.fillRect(x + 2 * k, y - k, 3 * k, k);
    g.fillStyle = voll ? '#8b5e3c' : '#6b5a47'; g.fillRect(x + 2 * k, y, 3 * k, k); if (voll) { g.fillStyle = '#ffd34d'; g.fillRect(x + 3 * k, y + 3 * k, k, 3 * k); g.fillRect(x + 2 * k, y + 4 * k, 3 * k, k); }
  }

  /** tarif: gegner (id in team), kulisse, fragen [{sagt, wege [right, wrong, wrong], darum}], themen [{name, stufen [text], kosten [number]}],
   *  mitglieder [4 × {wer (id in team), sagt, will [[topic, step]]}], kasse (number of sacks), zuteuer (what the other side says), fertig */
  window.abenteuerSpiele.tarif = (s, w) => {
    const z = w.stand(), mische = w.kern.mische || (x => x), paket = s.themen.map(() => 0), chef = w.team[s.gegner];
    let nr = -1, fehler = 0, abstimmung = null, zufrieden = false, seit = performance.now();
    w.buehne.closest('.abenteuer').dataset.art = 'tarif';
    z.zeilen = [6, 8];
    z.eigenesBild = (g, t, b, h) => {
      const still = w.ruhig.matches, platz = b / 6, k = Math.min(h * 0.8 / 50, platz / 21), boden = h * 0.76;
      raum(g, b, h, s.kulisse);
      g.imageSmoothingEnabled = false;
      [...s.mitglieder.map(m => w.team[m.wer].aussehen), w.held().aussehen, chef.aussehen].forEach((a, i) => {
        const ja = i < 4 ? abstimmung && abstimmung[i] : zufrieden, nein = i < 4 && abstimmung && !ja;
        const huepf = !still && ja && t - seit < 1600 ? Math.floor(t / 130) % 2 : 0;
        const bild = w.bilder.pose(a, { blick: 'an', gesicht: ja ? 'laecheln' : nein ? 'genervt' : 'ernst', haende: 'tasche', haltung: 'aufrecht' }), y = boden - 38 * k - huepf * k;
        g.save(); g.translate(platz * (i + 0.5) + (i === 5 ? 0 : -platz * 0.12), 0);
        if (i === 5) g.scale(-1, 1);
        g.drawImage(bild, -17 * k, y, bild.width * k, bild.height * k);
        g.restore();
        if (i < 4 && abstimmung) {  // a sign over the head: yes or no
          const x = platz * (i + 0.38), y0 = Math.max(3, y - 3 * k); g.fillStyle = '#241c33'; g.fillRect(x - 10, y0 - 2, 20, 18); g.fillStyle = ja ? '#1c9a57' : '#d92d20'; g.fillRect(x - 8, y0, 16, 14); g.fillStyle = '#ffffff';
          (ja ? [[-5, 6], [-3, 8], [-1, 6], [1, 4], [3, 2]] : [[-4, 3], [-2, 5], [0, 7], [2, 9], [2, 3], [-2, 7], [-4, 9]]).forEach(([dx, dy]) => g.fillRect(x + dx, y0 + dy, 3, 3));
        }
      });
      g.fillStyle = '#8a7458'; g.fillRect(0, boden, b, h); g.fillStyle = '#c9ab7c'; g.fillRect(0, boden, b, h * 0.06); g.fillStyle = '#6b583f'; for (let x = 0; x < b; x += 60) g.fillRect(x, boden + h * 0.06, 2, h);
      if (nr >= s.fragen.length) {  // the chest: bright sacks are still there, dark ones are spent
        const weg = kosten(s.themen, paket), r = Math.min(3, b / s.kasse / 10);
        for (let i = 0; i < s.kasse; i++) sack(g, (b - s.kasse * 10 * r) / 2 + i * 10 * r + r, boden + h * 0.09, r, i >= weg);
      }
    };
    const zeigeText = () => {  // on phones the picture stays in view (style.css); the text starts below it
      w.zeigeAlles();
      const text = w.feld.querySelector('.ab-dialog, .ab-auftrag, .ab-antwortkasten, .ab-frage'), verdeckt = w.buehne.getBoundingClientRect().bottom + 8 - (text ? text.getBoundingClientRect().top : Infinity);
      if (getComputedStyle(w.buehne).position === 'sticky' && verdeckt > 0) window.scrollBy({ top: -verdeckt, behavior: 'instant' });
    };
    const steuer = (text, tut, klasse = 'ab-naechste') => { const p = w.el('p', 'ab-steuer'); p.append(w.knopf('ab-knopf ' + klasse, text, tut)); return p; };
    const kasten = (ok, vorne, text) => { const e = w.el('div', 'ab-antwortkasten ' + (ok ? 'gut' : 'falsch')); e.append(w.el('strong', '', vorne), w.ersetze(text)); return e; };
    const redet = (wer, sagt, laune) => {
      const bild = w.bilder.portrait(wer.aussehen, laune), e = w.el('div', 'ab-dialog'), rede = w.el('div', 'ab-rede'), name = w.el('p', 'ab-name', wer.name);
      bild.className = 'ab-portrait'; bild.setAttribute('aria-hidden', 'true'); name.append(w.el('small', '', wer.rolle));
      rede.append(name, w.el('p', 'ab-text', w.ersetze(sagt))); e.append(bild, rede);
      return e;
    };
    const saecke = n => n + (n === 1 ? ' Sack' : ' Säcke');
    function anfang() {
      const p = steuer('Verhandlung beginnen', naechste, 'ab-eroeffnen');
      p.append(w.ueberspringen(s));
      w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.frage)), p);
      zeigeText();
    }
    function naechste() {
      nr += 1;
      if (nr >= s.fragen.length) { tisch(); return; }
      const f = s.fragen[nr], e = w.el('div', 'ab-antworten');
      e.append(...mische(f.wege.map((text, i) => ({ text, i }))).map(({ text, i }) => w.knopf('ab-antwort ab-weg', text, () => {
        if (i) fehler += 1;
        w.ton(i ? 'nein' : 'ja');
        w.setze(kasten(!i, i ? '✗ Leider nicht. Besser so: ' + f.wege[0] + ' ' : '✓ Richtig! ', f.darum), steuer(nr + 1 < s.fragen.length ? 'Nächste Frage' : 'Zum Paket', naechste));
        zeigeText();
      })));
      w.setze(redet(chef, f.sagt, 'streng'), e, w.ueberspringen(s));
      zeigeText();
    }
    /** The table: wishes, one row of buttons per topic, the price of the package. */
    function tisch(meldung) {
      const wuensche = w.el('ul', 'ab-wuensche'), regler = w.el('div', 'ab-paket'), preis = w.el('p', 'ab-preis');
      preis.setAttribute('aria-live', 'polite');
      s.mitglieder.forEach((m, i) => { const li = w.el('li', abstimmung ? (abstimmung[i] ? 'ja' : 'nein') : ''); li.append(w.el('strong', '', w.team[m.wer].name + (abstimmung ? (abstimmung[i] ? ' (Ja)' : ' (Nein)') : '') + ': '), w.ersetze(m.sagt)); wuensche.append(li); });
      const rechne = () => { const n = kosten(s.themen, paket); preis.textContent = 'Ihr Paket kostet ' + saecke(n) + '. In der Kasse: ' + saecke(s.kasse) + '.'; };
      s.themen.forEach((p, i) => {
        const reihe = w.el('div', 'ab-regler'); reihe.setAttribute('role', 'group'); reihe.setAttribute('aria-label', p.name);
        reihe.append(w.el('p', 'ab-reglername', p.name));
        p.stufen.forEach((text, n) => {
          const kn = w.knopf('ab-stellung ab-thema-' + i + '-' + n, '', () => { paket[i] = n; [...reihe.querySelectorAll('button')].forEach((x, j) => x.setAttribute('aria-pressed', String(j === n))); w.ton('tick'); rechne(); });
          kn.setAttribute('aria-pressed', String(paket[i] === n));
          kn.append(text, w.el('small', '', p.kosten[n] ? saecke(p.kosten[n]) : 'kostet nichts'));
          reihe.append(kn);
        });
        regler.append(reihe);
      });
      rechne();
      const p = steuer('Abstimmen und anbieten', anbieten, 'ab-anbieten');
      p.append(w.ueberspringen(s));
      w.setze(...(meldung ? [meldung] : []), w.el('p', 'ab-frage', 'Packen Sie das Paket. Drei von vier Mitgliedern müssen Ja sagen, und die Kasse muss reichen.'), wuensche, regler, preis, p);
      zeigeText();
    }
    function anbieten() {
      const n = kosten(s.themen, paket);
      abstimmung = jaVon(s.mitglieder, paket); seit = performance.now();
      const ja = abstimmung.filter(Boolean).length;
      if (gilt(s, paket)) {
        zufrieden = true; w.ton('stempel');
        w.setze(w.el('p', 'ab-frage', ja + ' von 4 Mitgliedern sagen Ja, und die Kasse reicht: Der Tarifvertrag steht!'), w.el('p', 'ab-auftrag', w.ersetze(s.fertig)), steuer('Zum Ergebnis', () => w.fertig(s, punkte(fehler)), ''));
        zeigeText();
        return;
      }
      fehler += 1; w.ton('nein');
      const teuer = n > s.kasse;
      tisch(kasten(false, 'Noch keine Einigung. ', (ja < JA ? 'Nur ' + ja + ' von 4 Mitgliedern sagen Ja, Sie brauchen drei. ' : '') + (teuer ? chef.name + ': ' + s.zuteuer + ' Es fehlen ' + (n - s.kasse === 1 ? '1 Sack' : (n - s.kasse) + ' Säcke') + '.' : '')));
    }
    w.modus('spiel');
    anfang();
  };
})();
