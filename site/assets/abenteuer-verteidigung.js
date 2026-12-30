// "verteidigen": a small defence game in turns. Doubts walk along rows towards the learning desk on the left. Helpers stop
// them, but every helper works against one kind of doubt only, so one has to know the lesson. Knowledge to pay the helpers
// comes from learning cards. Every action (card, helper, waiting) is one turn; there is no clock, so thinking is allowed.
// The rules (first part) are plain functions, tested in tests/verteidigung.test.js; the second part shows them on the page.
(function () {
  'use strict';
  const Aufgabe = typeof module !== 'undefined' ? require('./abenteuer-aufgabe.js') : window.abenteuerAufgabe;
  const REIHEN = 4, SPALTEN = 9, BAUEN = 6;  // columns 0 (desk) to 8 (the doubts arrive); helpers stand on 1 to 6
  const KRAFT = 3, LEBEN = 6;

  /** plan: [[turn, row, kind of doubt], …]; helfer: {id: {gegen, preis}}; "alle" as gegen: stands in the way, stops nobody. */
  const neu = (plan, helfer, wissen) => ({
    zug: 0, wissen, herzen: 3, serie: 0, helfer: [], zweifel: [], arten: helfer, nr: 0, ende: '',
    plan: plan.map(([zug, reihe, art]) => ({ zug, reihe, art })),
  });
  const platzFrei = (s, reihe, spalte) => spalte >= 1 && spalte <= BAUEN && reihe >= 0 && reihe < REIHEN
    && !s.helfer.some(h => h.reihe === reihe && h.spalte === spalte) && !s.zweifel.some(q => q.reihe === reihe && q.x === spalte);

  /** One turn. tat: {karte: true|false}, {baue: id, reihe, spalte} or {}. Returns what happened, for the picture. */
  function zug(s, tat) {
    const log = { schuesse: [], weg: [], durch: [], neu: [], gefressen: [], plus: 0 };
    if (s.ende) return log;
    if ('karte' in tat) {
      if (tat.karte) {
        s.serie += 1;
        log.plus = s.serie % 3 === 0 ? 5 : 3;  // every third right answer in a row brings more
        s.wissen += log.plus;
        s.zweifel.filter(q => q.boss).forEach(q => { q.leben -= KRAFT; log.schuesse.push({ von: null, auf: q.id }); });
      } else s.serie = 0;
    }
    if (tat.baue) {
      const h = s.arten[tat.baue];
      if (h.preis > s.wissen || !platzFrei(s, tat.reihe, tat.spalte)) return null;  // not possible: no turn
      s.wissen -= h.preis;
      s.helfer.push({ art: tat.baue, reihe: tat.reihe, spalte: tat.spalte, geduld: h.gegen === 'alle' ? 3 : 1 });
    }
    s.zug += 1;
    // helpers
    s.helfer.forEach(h => {
      const ziel = s.zweifel.filter(q => q.reihe === h.reihe && q.x >= h.spalte && q.leben > 0).sort((a, b) => a.x - b.x)
        .find(q => q.art === s.arten[h.art].gegen);
      if (ziel) { ziel.leben -= KRAFT; log.schuesse.push({ von: [h.reihe, h.spalte], auf: ziel.id }); }
    });
    s.zweifel.filter(q => q.leben <= 0).forEach(q => log.weg.push(q.id));
    s.zweifel = s.zweifel.filter(q => q.leben > 0);
    // doubts: one field to the left; a helper in the way holds them up and is worn out
    s.zweifel.sort((a, b) => a.x - b.x).forEach(q => {
      if (q.boss && s.zug % 2) return;  // the big one is slow
      const h = s.helfer.find(g => g.reihe === q.reihe && g.spalte === q.x - 1);
      if (h) { h.geduld -= 1; if (h.geduld <= 0) { log.gefressen.push([h.reihe, h.spalte]); s.helfer = s.helfer.filter(g => g !== h); } return; }
      q.x -= 1;
      if (q.x <= 0) { log.durch.push(q.id); s.herzen -= q.boss ? 3 : 1; }
    });
    s.zweifel = s.zweifel.filter(q => q.x > 0);
    // the next ones arrive
    s.plan.filter(p => p.zug === s.zug).forEach(p => {
      const boss = p.art === 'boss';
      const q = { id: ++s.nr, art: p.art, reihe: p.reihe, x: SPALTEN - 1, leben: boss ? 15 : LEBEN, voll: boss ? 15 : LEBEN, boss };
      s.zweifel.push(q);
      log.neu.push(q);
    });
    if (s.herzen <= 0) { s.herzen = 0; s.ende = 'verloren'; } else if (!s.zweifel.length && !s.plan.some(p => p.zug > s.zug)) s.ende = 'geschafft';
    return log;
  }
  const regeln = { neu, zug, platzFrei, REIHEN, SPALTEN, BAUEN };
  if (typeof module !== 'undefined' && module.exports) { module.exports = regeln; return; }
  const spiele = window.abenteuerSpiele;
  const gemischt = (w, x) => (w.kern.mische ? w.kern.mische(x.slice()) : x.slice());

  /** The level on the page. s.helfer {id: {name, bild, gegen, preis, antwort}}, s.zweifel {art: [sentences]}, s.plan, s.wissen, s.viele (how they are called: clouds for "Zweifel", red imps for any other word),
   *  s.karten [{frage, antworten: [right, wrong, wrong], warum}], s.boss {name, text}. Which helper stops which sentence is the
   *  thing to know: the page only says so afterwards. */
  spiele.verteidigen = class extends Aufgabe {
    static art = 'verteidigen'; static zeilen = [7, 11];

    starte() {
      const { s, w, z } = this;
      const box = w.buehne.closest('.abenteuer');
      const st = neu(s.plan, s.helfer, s.wissen), saetze = {}, gezeigt = new Map(), getroffen = [];
      const bild = (name, klasse) => {
        const c = w.bilder.flaeche(28, 28), g = c.getContext('2d');
        g.imageSmoothingEnabled = false;
        g.drawImage(w.bilder.ding(name), 0, 0, 28, 28);
        c.className = klasse;
        c.setAttribute('aria-hidden', 'true');
        return c;
      };
      const buchstabe = q => (q.boss ? '!' : String.fromCharCode(64 + q.id));
      const satzVon = q => {
        if (q.boss) return s.boss.text;
        if (!q.satz) { if (!(saetze[q.art] || []).length) saetze[q.art] = gemischt(w, s.zweifel[q.art]); q.satz = saetze[q.art].pop(); }
        return q.satz;
      };
      const richtigerHelfer = art => Object.values(s.helfer).find(h => h.gegen === art);
      let gewaehlt = '', meldung = '', stapel = gemischt(w, s.karten), nochmal = [], funken = [], letzte = 0, wackelt = 0;

      // -------- the board: a grid of buttons over the picture
      const gitter = w.el('div', 'ab-gitter');
      for (let r = 0; r < REIHEN; r++) for (let c = 1; c <= BAUEN; c++) {
        const b = w.knopf('ab-platz', '', () => stelle(r, c));
        b.style.gridArea = (r + 1) + ' / ' + (c + 1);
        b.dataset.r = r;
        b.dataset.c = c;
        gitter.append(b);
      }
      w.buehne.append(gitter);
      z.ende = () => { gitter.remove(); };

      // -------- the picture
      const teufel = (g, x, y, k, boss, t) => {  // a mistake: a small red imp with horns and a grin
        const f = boss ? ['#7e22ce', '#a855f7', '#4c1d95'] : ['#dc3f3f', '#f47a6a', '#9b2226'], m = k / 16;
        const p = (a, b, c, d, farbe) => { g.fillStyle = farbe; g.fillRect(Math.round(x + a * m), Math.round(y + b * m), Math.ceil(c * m), Math.ceil(d * m)); };
        p(-6, -8, 2, 3, '#ffd9a0'); p(4, -8, 2, 3, '#ffd9a0'); p(-5, -6, 10, 11, f[0]); p(-6, -4, 12, 7, f[0]); p(-5, -5, 4, 1, f[1]); p(-5, 4, 10, 1, f[2]);
        p(-4, 5, 3, 2, f[2]); p(1, 5, 3, 2, f[2]); p(6, Math.sin(t / 200 + x) > 0 ? 0 : 1, 2, 1, f[2]); p(8, Math.sin(t / 200 + x) > 0 ? -2 : -1, 1, 3, f[2]);
        p(-4, -3, 3, 3, '#ffffff'); p(1, -3, 3, 3, '#ffffff'); p(-4, -2, 1, 1, '#241c33'); p(1, -2, 1, 1, '#241c33');
        p(-4, 1, 7, 2, '#241c33'); p(-3, 1, 1, 1, '#ffffff'); p(1, 1, 1, 1, '#ffffff');
      };
      const imp = s.viele !== 'Zweifel';
      const wolke = (g, x, y, k, boss, t) => {  // a doubt: a grey cloud that raises an eyebrow
        const f = boss ? ['#3d3658', '#554c78', '#2a2540'] : ['#8b90a8', '#b4b9cc', '#686d86'], m = k / 16;
        const p = (a, b, c, d, farbe) => { g.fillStyle = farbe; g.fillRect(Math.round(x + a * m), Math.round(y + b * m), Math.ceil(c * m), Math.ceil(d * m)); };
        p(-7, -4, 14, 8, f[0]); p(-5, -7, 6, 3, f[0]); p(0, -6, 5, 2, f[0]); p(-8, -2, 1, 5, f[0]); p(7, -2, 1, 5, f[0]);
        p(-5, -6, 5, 1, f[1]); p(-6, -4, 3, 1, f[1]); p(-7, 3, 14, 1, f[2]); p(-5, 4, 3, 1, f[2]); p(1, 4, 4, 1, f[2]);
        p(-5, -2, 3, 3, '#ffffff'); p(1, -2, 3, 3, '#ffffff');
        p(-5, -1, 1, 1, '#241c33'); p(1, -1, 1, 1, '#241c33');
        p(-5, -4, 3, 1, '#241c33'); p(1, Math.sin(t / 300 + x) > 0 ? -5 : -4, 3, 1, '#241c33');
        p(-3, 2, 4, 1, '#241c33');
      };
      z.eigenesBild = (g, t, b, h) => {
        const dt = Math.min(60, t - (letzte || t)), rh = h / REIHEN, sb = b / SPALTEN;
        letzte = t;
        for (let r = 0; r < REIHEN; r++) {
          g.fillStyle = r % 2 ? '#3b3f63' : '#434871';
          g.fillRect(0, Math.round(r * rh), b, Math.ceil(rh));
          g.fillStyle = 'rgba(255,255,255,0.05)';
          for (let c = 1; c < SPALTEN; c += 2) g.fillRect(Math.round(c * sb), Math.round(r * rh), Math.round(sb), Math.ceil(rh));
        }
        g.fillStyle = '#20233d'; g.fillRect(Math.round(8 * sb), 0, b, h);  // the dark hall the doubts come from
        const schein = g.createRadialGradient(sb * 0.6, h / 2, 4, sb * 0.6, h / 2, h * 0.75);
        schein.addColorStop(0, 'rgba(255,214,120,0.5)'); schein.addColorStop(1, 'rgba(255,214,120,0)');
        g.fillStyle = schein; g.fillRect(0, 0, b, h);
        g.fillStyle = imp ? '#4b5563' : '#6b4a2f'; g.fillRect(0, 0, Math.round(sb * 0.86), h); g.fillStyle = imp ? '#6b7280' : '#8a6240'; g.fillRect(0, 0, Math.round(sb * 0.86) - 2, h);  // the long desk
        g.imageSmoothingEnabled = false;
        const m = sb * 0.42;
        g.drawImage(w.bilder.ding(imp ? 'brief' : 'buch'), Math.round(m - 7), Math.round(rh * 0.5 - 7));
        g.drawImage(w.bilder.ding('kaffee'), Math.round(m - 7), Math.round(rh * 3.5 - 7));
        g.fillStyle = '#ffd34d'; g.fillRect(Math.round(m - 4), Math.round(rh * 1.12), 8, 4); g.fillStyle = '#241c33'; g.fillRect(Math.round(m - 1), Math.round(rh * 1.12) + 4, 2, 6);
        const wack = wackelt > t && !w.ruhig.matches ? Math.round(Math.sin(t / 25) * 2) : 0;
        g.drawImage(w.bilder.figur(w.held().aussehen, 'rechts', 0), Math.round(m - 9) + wack, Math.round(h / 2 - 11));
        const mitte = (r, x) => [(x + 0.5) * sb, (r + 0.63) * rh];
        st.helfer.forEach(f => {
          const [x, y] = mitte(f.reihe, f.spalte), hub = w.ruhig.matches ? 0 : Math.round(Math.sin(t / 380 + f.spalte) * 1);
          g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(Math.round(x - 7), Math.round(y + 7), 14, 2);
          g.fillStyle = 'rgba(255,240,190,0.9)'; g.beginPath(); g.arc(x, y + hub, Math.min(10, sb * 0.48), 0, 7); g.fill();
          g.drawImage(w.bilder.ding(s.helfer[f.art].bild), Math.round(x - 7), Math.round(y - 7 + hub));
        });
        g.textAlign = 'center';
        st.zweifel.forEach(q => {
          const alt = gezeigt.has(q.id) ? gezeigt.get(q.id) : q.x + (w.ruhig.matches ? 0 : 0.8), x0 = alt + Math.max(-dt / 320, Math.min(0, q.x - alt));
          gezeigt.set(q.id, w.ruhig.matches ? q.x : x0);
          const [x, y] = mitte(q.reihe, gezeigt.get(q.id)), k = Math.min(sb * 0.95, rh * 0.58, 20) * (q.boss ? 1.6 : 1), hub = w.ruhig.matches ? 0 : Math.sin(t / 260 + q.id * 2) * 1.5;
          g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(Math.round(x - k / 3), Math.round(y + k / 2.4), Math.round(k / 1.5), 2);
          (imp ? teufel : wolke)(g, x, y + hub, k, q.boss, t);
          g.font = 'bold 9px Arial'; g.fillStyle = '#ffd34d'; g.fillRect(Math.round(x - 5), Math.round(y + hub - k / 2 - 9), 10, 10);
          g.fillStyle = '#241c33'; g.fillText(buchstabe(q), Math.round(x), Math.round(y + hub - k / 2 - 1));
          if (q.leben < q.voll) { g.fillStyle = '#241c33'; g.fillRect(Math.round(x - 7), Math.round(y + k / 2.4 + 3), 14, 3); g.fillStyle = '#7be495'; g.fillRect(Math.round(x - 6), Math.round(y + k / 2.4 + 4), Math.round(12 * q.leben / q.voll), 1); }
        });
        funken = funken.filter(f => t - f.t < 420);
        funken.forEach(f => {
          const a = (t - f.t) / 420, [x1, y1] = f.von, [x2, y2] = f.auf;
          g.fillStyle = '#fff3b0'; g.beginPath(); g.arc((x1 + (x2 - x1) * a) * sb, (y1 + (y2 - y1) * a) * rh, 2.6, 0, 7); g.fill();
          if (f.weg && a > 0.8) { g.fillStyle = '#7be495'; g.font = 'bold 14px Arial'; g.fillText('✓', x2 * sb, y2 * rh); }
        });
      };

      // -------- one turn
      function mache(tat) {
        const vorher = new Map(st.zweifel.map(q => [q.id, q])), log = zug(st, tat);
        if (!log) return;
        const t = performance.now();
        log.schuesse.forEach(x => { const q = vorher.get(x.auf); if (q) funken.push({ t, von: x.von ? [x.von[1] + 0.5, x.von[0] + 0.55] : [0.4, 2], auf: [q.x + 0.5, q.reihe + 0.55], weg: log.weg.includes(q.id) }); });
        log.durch.forEach(id => {
          const q = vorher.get(id);
          getroffen.push(q);
          wackelt = t + 500;
          meldung = '💥 ' + buchstabe(q) + ' ist durch: „' + satzVon(q) + '“ Das kostet ' + (q.boss ? 'alle Herzen.' : 'ein Herz.');
        });
        const weg = log.weg.map(id => vorher.get(id)).find(q => q);
        if (weg && !log.durch.length) meldung = weg.boss ? '✓ ' + s.boss.name + ' ist weg!' : '✓ ' + richtigerHelfer(weg.art).name + ': „' + richtigerHelfer(weg.art).antwort + '“ ' + buchstabe(weg) + ' ist weg.';
        if (log.neu.some(q => q.boss)) meldung = '⚠ ' + s.boss.name + ' kommt! Kein Helfer hält ihn auf. Nur Wissen hilft: Beantworten Sie Lernkarten.';
        if (log.durch.length) w.ton('nein');
        else if (log.neu.some(q => q.boss)) w.ton('kapitel');
        else if (weg) w.ton('ja');
        else if ('karte' in tat) w.ton(tat.karte ? 'ja' : 'nein');
        else w.ton('tick');
        if (st.ende) schluss(); else zeige();
      }
      function stelle(r, c) {
        if (!gewaehlt) { meldung = 'Wählen Sie zuerst unten einen Helfer.'; zeige(); return; }
        const h = s.helfer[gewaehlt], q = st.zweifel.filter(x => x.reihe === r && x.x > c && !x.boss).sort((a, b) => a.x - b.x)[0];
        if (!platzFrei(st, r, c)) { meldung = 'Dieser Platz ist besetzt.'; zeige(); return; }
        meldung = q && h.gegen !== q.art ? h.name + (h.gegen === 'alle' ? ' hält ' + buchstabe(q) + ' eine Weile auf, aber nicht für immer.' : ' passt nicht zu ' + buchstabe(q) + '. Lesen Sie den Satz noch einmal.') : h.name + ' steht in Reihe ' + (r + 1) + '.';
        const tat = { baue: gewaehlt, reihe: r, spalte: c };
        gewaehlt = '';
        mache(tat);
      }
      function karte() {
        if (!stapel.length) { stapel = nochmal.length ? nochmal : gemischt(w, s.karten); nochmal = []; }
        const k = stapel.pop(), liste = w.el('div', 'ab-antworten');
        gemischt(w, k.antworten.map((_, i) => i)).forEach((i, n) => {
          const b = w.knopf('ab-antwort', '', () => {
            const serie = st.serie + 1;
            if (i) { nochmal.push(k); meldung = '✗ Leider falsch. ' + k.warum; } else meldung = '✓ Richtig! ' + (serie % 3 === 0 ? 'Dreimal hintereinander: +5 Wissen.' : '+3 Wissen.');
            mache({ karte: !i });
          });
          b.append(w.el('span', 'ab-buchstabe', 'ABC'[n]), w.el('span', '', k.antworten[i]));
          liste.append(b);
        });
        gitter.hidden = true;
        w.setze(kopf(), w.el('p', 'ab-frage', k.frage), liste);
        w.zeigeBuehne();
      }
      const kopf = () => {
        const p = w.el('p', 'ab-drin ab-lage'), kommt = st.plan.filter(x => x.zug > st.zug).length;
        p.append(w.el('strong', 'ab-wissen', '💡 ' + st.wissen + ' Wissen'), w.el('span', '', '❤'.repeat(st.herzen) + '♡'.repeat(3 - st.herzen)), w.el('span', '', kommt ? 'Noch ' + kommt + ' ' + s.viele : 'Das sind die letzten'));
        p.children[1].setAttribute('aria-label', st.herzen + ' von 3 Herzen');
        p.children[1].setAttribute('role', 'img');
        return p;
      };
      function zeige() {
        gitter.hidden = false;
        gitter.classList.toggle('waehlen', !!gewaehlt);
        gitter.querySelectorAll('.ab-platz').forEach(b => {
          const h = st.helfer.find(x => x.reihe === +b.dataset.r && x.spalte === +b.dataset.c);
          b.disabled = !!gewaehlt && !platzFrei(st, +b.dataset.r, +b.dataset.c);
          b.tabIndex = gewaehlt ? 0 : -1;
          b.setAttribute('aria-label', 'Reihe ' + (+b.dataset.r + 1) + ', Feld ' + b.dataset.c + (h ? ': ' + s.helfer[h.art].name : ''));
        });
        const liste = w.el('ul', 'ab-zweifel');
        st.zweifel.slice().sort((a, b) => a.x - b.x).forEach(q => {
          const li = w.el('li', q.x <= 3 ? 'nah' : '');
          li.dataset.reihe = q.reihe;
          li.dataset.x = q.x;
          li.append(w.el('b', '', buchstabe(q)), w.el('span', '', '„' + satzVon(q) + '“ '), w.el('small', '', 'Reihe ' + (q.reihe + 1) + ', noch ' + q.x + (q.x === 1 ? ' Schritt' : ' Schritte')));
          liste.append(li);
        });
        const leiste = w.el('div', 'ab-helfer');
        Object.entries(s.helfer).forEach(([id, h]) => {
          const b = w.knopf('ab-wer', '', () => {
            if (h.preis > st.wissen) { meldung = 'Für „' + h.name + '“ fehlt Wissen. Nehmen Sie eine Lernkarte.'; zeige(); return; }
            gewaehlt = gewaehlt === id ? '' : id;
            meldung = gewaehlt ? h.name + ': Tippen Sie jetzt oben auf ein Feld in der richtigen Reihe.' : '';
            zeige();
          });
          b.dataset.id = id;
          b.setAttribute('aria-pressed', gewaehlt === id);
          b.classList.toggle('teuer', h.preis > st.wissen);
          const name = w.el('span', '', h.name);
          name.append(w.el('small', '', '💡 ' + h.preis + ' Wissen'));
          b.append(bild(h.bild, 'ab-werbild'), name);
          leiste.append(b);
        });
        const steuer = w.el('p', 'ab-steuer');
        steuer.append(w.knopf('ab-knopf ab-karte', 'Lernkarte nehmen', karte), w.knopf('ab-knopf ab-zweit ab-warten', 'Warten', () => { gewaehlt = ''; meldung = ''; mache({}); }));
        const m = w.el('p', 'ab-meldung', meldung || (st.zweifel.length ? 'Wer hilft gegen diesen Satz?' : 'Alles ruhig. Sammeln Sie Wissen mit einer Lernkarte.'));
        const weg = w.el('p', 'ab-steuer');
        weg.append(w.ueberspringen(s));
        w.setze(kopf(), steuer, m, liste, leiste, weg);
        w.zeigeBuehne();
      }
      /** The end of the level: what got through, and who would have helped. */
      function schluss() {
        gitter.hidden = true;
        const punkte = st.ende === 'verloren' ? 0 : st.herzen === 1 ? 1 : 2, ende = () => w.fertig(s, punkte);
        if (!getroffen.length) { setTimeout(ende, w.ruhig.matches ? 0 : 500); return; }
        const liste = w.el('ul', 'ab-zweifel');
        getroffen.forEach(q => {
          const li = w.el('li');
          li.append(w.el('b', '', buchstabe(q)), w.el('span', '', '„' + satzVon(q) + '“ '), w.el('small', '', q.boss ? 'Hier hilft nur Wissen: die Lernkarten.' : 'Hier hilft: ' + richtigerHelfer(q.art).name + '. ' + richtigerHelfer(q.art).antwort));
          liste.append(li);
        });
        const steuer = w.el('p', 'ab-steuer');
        steuer.append(w.knopf('ab-knopf ab-durch', 'Weiter', ende));
        w.setze(w.el('p', 'ab-auftrag', 'Diese ' + s.viele + ' sind durchgekommen:'), liste, steuer);
        w.zeigeAlles();
      }
      w.modus('spiel');
      meldung = w.ersetze(s.frage);
      zeige();
    }
  };
})();
