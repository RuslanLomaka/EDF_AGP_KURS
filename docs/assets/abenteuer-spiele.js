// The tasks in a game (```abenteuer) that are not talks. A scene names its task with "art"; the YAML of the scene holds the
// content (checked by AUFGABEN in build.py). abenteuer.js calls spiele[art](scene, tools) after "Los geht’s!"; the task ends
// with tools.fertig(scene, points). Every task works with mouse, touch and keyboard, has no time limit and can be skipped.
(function () {
  'use strict';
  const Aufgabe = typeof module !== 'undefined' ? require('./abenteuer-aufgabe.js') : window.abenteuerAufgabe;
  const spiele = window.abenteuerSpiele;
  const punkteFuer = (fehler, gut, mittel) => (fehler <= gut ? 2 : fehler <= mittel ? 1 : 0);
  const gross = (w, bild) => {  // a small thing, enlarged
    const c = w.bilder.flaeche(70, 70), g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(w.bilder.ding(bild), 0, 0, 70, 70);
    c.className = 'ab-dingbild';
    c.setAttribute('aria-hidden', 'true');
    return c;
  };

  /** sammeln: things lie around in the place; pick up what belongs in the bag and leave the rest.
   *  dinge: [{bild, name, bei, gut, text}], frage, ja, nein (labels of the two buttons), tasche (name of the bag). */
  spiele.sammeln = class extends Aufgabe {
    static art = 'sammeln'; static zeilen = null;

    starte() {
      const { s, w, z } = this;
      const n = s.dinge.length;
      let fehler = 0;
      const drin = [];
      z.sachen = s.dinge.map(x => ({ ...x, weg: false }));
      const offen = () => z.sachen.filter(x => !x.weg);
      z.naechste = () => {
        const [x, y] = offen().map(q => q.bei).sort((a, b) => w.weit(a[0], a[1]) - w.weit(b[0], b[1]))[0];
        w.gehe(x, y);
      };
      z.weitersuchen = () => {
        w.modus('suchen');
        w.feld.dataset.offen = offen().length;
        const liste = w.el('p', 'ab-drin');
        liste.append(w.el('strong', '', s.tasche + ': '), drin.length ? drin.join(', ') : 'noch leer');
        const steuer = w.el('p', 'ab-steuer');
        steuer.append(w.knopf('ab-knopf', 'Zum nächsten Ding', z.naechste), w.ueberspringen(s));
        w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.frage)), liste, w.el('p', 'ab-tipp', (n - offen().length) + ' von ' + n + ' Dingen angeschaut. Gehen Sie zu den Dingen auf dem Boden.'), steuer);
      };
      z.gefunden = sache => {
        w.modus('reden');
        const k = w.el('div', 'ab-dialog'), rede = w.el('div', 'ab-rede');
        rede.append(w.el('p', 'ab-name', sache.name), w.el('p', 'ab-text', s.wahl));
        k.append(gross(w, sache.bild), rede);
        const steuer = w.el('p', 'ab-steuer');
        const nimm = ja => {
          const richtig = ja === !!sache.gut;
          if (!richtig) fehler += 1;
          w.ton(richtig ? 'ja' : 'nein');
          sache.weg = true;
          if (sache.gut) drin.push(sache.name);
          if (sache.gibt) z.beutel.add(sache.gibt);
          const urteil = w.el('p', 'ab-urteil', richtig ? 'Richtig!' : 'Lieber nicht so.');
          const m = w.el('div', 'ab-merke ab-merke-' + (richtig ? 2 : 0));
          m.append(urteil, w.el('p', '', w.ersetze(sache.text)));
          const mehr = w.el('p', 'ab-steuer');
          mehr.append(offen().length ? w.knopf('ab-knopf', 'Weitersuchen', () => { z.weitersuchen(); w.zeigeAlles(); })
            : w.knopf('ab-knopf', 'Fertig!', () => w.fertig(s, punkteFuer(fehler, 1, 3), fehler)));
          w.setze(m, mehr);
          w.zeigeAlles();
        };
        steuer.append(w.knopf('ab-knopf ab-ja', s.ja, () => nimm(true)), w.knopf('ab-knopf ab-zweit ab-nein', s.nein, () => nimm(false)));
        w.setze(k, steuer);
        w.zeigeAlles();
      };
      z.weitersuchen();
    }
  };

  /** fangen: things fall slowly; catch the good ones, let the others fall. faellt: [{text, gut}], frage, bild (tafel, himmel, gewitter).
   *  Mouse or finger, arrow keys or the two buttons. With less motion the same things come one by one as a question. */
  spiele.fangen = class extends Aufgabe {
    static art = 'fangen'; static zeilen = null;

    starte() {
      const { s, w, z, mische } = this;
      const alle = w.kern.mische ? w.kern.mische(s.faellt.slice()) : s.faellt;
      let fehler = 0, gefangen = 0;
      const gute = alle.filter(x => x.gut).length;
      const ende = () => w.fertig(s, punkteFuer(fehler, 1, 4), fehler);
      if (w.ruhig.matches) {
        let i = 0;
        const eins = () => {
          if (i >= alle.length) { ende(); return; }
          w.modus('reden');
          const x = alle[i], steuer = w.el('p', 'ab-steuer');
          const nimm = ja => { const richtig = ja === !!x.gut; if (!richtig) fehler += 1; w.ton(richtig ? 'ja' : 'nein'); i += 1; eins(); };
          steuer.append(w.knopf('ab-knopf ab-ja', 'Fangen', () => nimm(true)), w.knopf('ab-knopf ab-zweit ab-nein', 'Fallen lassen', () => nimm(false)), w.ueberspringen(s));
          w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.frage)), w.el('p', 'ab-zettel', x.text), w.el('p', 'ab-tipp', (i + 1) + ' von ' + alle.length), steuer);
        };
        eins();
        return;
      }
      const zettel = alle.map((x, i) => ({ ...x, start: 0.6 + i * 1.75, lage: ((i * 0.37 + Math.random() * 0.2) % 1), fertig: false }));
      const stand = w.el('p', 'ab-drin');
      const zeigeStand = () => { stand.textContent = 'Gefangen: ' + gefangen + ' von ' + gute; };
      let x0 = 0.5, ziel = 0.5, zeit = 0, letzte = 0, blitz = [], breite = 1;
      const tasten = e => {
        const r = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (!r) return;
        e.preventDefault();
        ziel = Math.max(0, Math.min(1, ziel + r * 0.09));
      };
      const zeiger = e => { const b = w.cv.getBoundingClientRect(); ziel = Math.max(0, Math.min(1, ((e.clientX - b.left) / b.width * breite - 18) / (breite - 36))); };
      w.cv.addEventListener('keydown', tasten);
      w.cv.addEventListener('pointermove', zeiger);
      w.cv.addEventListener('pointerdown', zeiger);
      z.ende = () => {
        w.cv.removeEventListener('keydown', tasten);
        w.cv.removeEventListener('pointermove', zeiger);
        w.cv.removeEventListener('pointerdown', zeiger);
        delete w.cv.dataset.ziel;
      };
      const HINTEN = {
        // a night with thunder in the Stone Age: hills, tents of hides, rain, now and then a pale light behind the clouds
        gewitter: (g, b, h, t) => {
          g.fillStyle = '#26304f'; g.fillRect(0, 0, b, h);
          const hell = (t / 1000) % 7 < 0.5 ? 0.14 : 0; g.fillStyle = 'rgba(210,225,255,' + hell + ')'; g.fillRect(0, 0, b, h);
          g.fillStyle = '#3a4568'; for (let i = 0; i * 40 < b + 40; i++) { g.beginPath(); g.arc(i * 40, 4, 22 + i * 7 % 9, 0, 7); g.fill(); }
          [['#2f3d4a', 44, 31, 9], ['#263238', 30, 23, 6]].forEach(([f, hoch, breit, hub]) => { g.fillStyle = f; for (let x = 0; x < b; x += 3) { const y = h - hoch + Math.round(Math.sin(x / breit) * hub); g.fillRect(x, y, 3, h - y); } });
          [0.16, 0.8].forEach(ort => { for (let i = 0; i < 24; i++) { g.fillStyle = i % 8 < 4 ? '#7a5638' : '#6d4c31'; g.fillRect(Math.round(b * ort - i * 0.55), h - 40 + i, Math.ceil(i * 1.1) + 2, 1); } });
          g.fillStyle = 'rgba(200,222,255,0.45)'; for (let i = 0; i < 46; i++) g.fillRect((i * 53 + t / 14) % b, (i * 37 + t / 4) % (h - 16), 1, 5);
          g.fillStyle = '#4f5b34'; g.fillRect(0, h - 17, b, 17); g.fillStyle = '#65733f'; for (let i = 0; i < b; i += 6) g.fillRect(i, h - 18 - i % 3, 2, 4);
        },
        tafel: (g, b, h) => {
          g.fillStyle = '#7a5a3c'; g.fillRect(0, 0, b, h);
          g.fillStyle = '#235040'; g.fillRect(6, 6, b - 12, h - 34);
          g.fillStyle = 'rgba(255,255,255,0.10)'; for (let i = 0; i < 7; i++) g.fillRect(14 + i * 47 % (b - 60), 16 + i * 31 % (h - 70), 40, 5);
          g.fillStyle = 'rgba(255,255,255,0.5)'; g.font = 'bold 13px Arial'; g.textAlign = 'left'; g.fillText('2 + 2 = 4', 16, 28); if (b > 260) g.fillText('A a  B b  C c', b - 104, 28);
          g.fillStyle = '#c98f56'; g.fillRect(0, h - 26, b, 26); g.fillStyle = '#a8703f'; g.fillRect(0, h - 26, b, 2);
        },
        himmel: (g, b, h, t) => {
          g.fillStyle = '#232a55'; g.fillRect(0, 0, b, h);
          for (let i = 0; i < 40; i++) { g.fillStyle = Math.sin(t / 500 + i) > 0.4 ? '#ffffff' : '#8f9ad6'; g.fillRect(i * 73 % b, i * 41 % (h - 40), 1, 1); }
          g.fillStyle = '#ffe9a3'; g.beginPath(); g.arc(b - 34, 30, 14, 0, 7); g.fill();
          g.fillStyle = '#eef0ff'; [[0, 30], [36, 24], [80, 32], [128, 25], [180, 31], [232, 24], [286, 31], [334, 26]].forEach(([x, r]) => { if (x - r < b) { g.beginPath(); g.arc(x, h + 4, r, 0, 7); g.fill(); } });
        },
      };
      z.eigenesBild = (g, t, b, h) => {
        // on a slow device everything gets slower together, so the things never fall faster than the figure can run
        const dt = letzte ? Math.min(0.06, (t - letzte) / 1000) : 0, boden = h - 18;
        letzte = t;
        zeit += dt;
        breite = b;
        x0 += Math.max(-dt * 1.15, Math.min(dt * 1.15, ziel - x0));
        const X = 18 + x0 * (b - 36);
        (HINTEN[s.bild] || HINTEN.tafel)(g, b, h, t);
        g.textAlign = 'center';
        g.font = 'bold 10px Arial';
        let naechster = null;
        zettel.forEach(q => {
          const y = (zeit - q.start) * (h > 170 ? 34 : 27) - 12;
          if (q.fertig || y < -14) return;
          const br = Math.max(20, g.measureText(q.text).width + 12), x = Math.max(br / 2 + 4, Math.min(b - br / 2 - 4, 18 + q.lage * (b - 36)));
          if (!naechster && y < boden - 34) naechster = { x: (x - 18) / (b - 36), gut: q.gut };
          // a wrong one only counts when it falls right into the basket: in a narrow picture one is already on the way to the next
          if (y > boden - 44 && y < boden - (q.gut ? 24 : 34) && Math.abs(x - X) < br / 2 + (q.gut ? 8 : 0)) {
            q.fertig = true;
            if (q.gut) gefangen += 1; else fehler += 1;
            w.ton(q.gut ? 'ja' : 'nein');
            blitz.push({ x, y, t, gut: q.gut });
            zeigeStand();
            return;
          }
          if (y > h + 10) { q.fertig = true; if (q.gut) fehler += 1; return; }
          const kipp = Math.sin(t / 420 + q.start) * 0.12;
          g.save();
          g.translate(x, y);
          g.rotate(kipp);
          g.fillStyle = '#241c33'; g.fillRect(-br / 2 - 1, -9, br + 2, 18);
          g.fillStyle = '#fffdf2'; g.fillRect(-br / 2, -8, br, 16);
          g.fillStyle = '#f0c6c6'; g.fillRect(-br / 2, 4, br, 1);
          g.fillStyle = '#241c33'; g.fillText(q.text, 0, 3.5);
          g.restore();
        });
        // where the next good one comes down (used by the browser test)
        w.cv.dataset.ziel = naechster ? (naechster.gut ? naechster.x : naechster.x < 0.5 ? 0.98 : 0.02).toFixed(3) : '';
        const laeuft = Math.abs(ziel - x0) > 0.01, bildF = w.bilder.figur(w.held().aussehen, laeuft ? (ziel < x0 ? 'links' : 'rechts') : 'unten', laeuft ? [0, 1, 0, 2][Math.floor(t / 110) % 4] : 0);
        g.imageSmoothingEnabled = false;
        g.drawImage(bildF, Math.round(X) - 14, boden - 27, 27, 39);
        g.fillStyle = '#241c33'; g.fillRect(Math.round(X) - 15, boden - 38, 30, 13);  // the basket over the head
        g.fillStyle = '#d99a00'; g.fillRect(Math.round(X) - 14, boden - 37, 28, 11);
        g.fillStyle = '#ffd34d'; for (let i = 0; i < 4; i++) g.fillRect(Math.round(X) - 13 + i * 7, boden - 35 + i % 2 * 4, 5, 3);
        blitz = blitz.filter(q => t - q.t < 700);
        blitz.forEach(q => { g.font = 'bold 14px Arial'; g.fillStyle = q.gut ? '#7be495' : '#ff9b8f'; g.fillText(q.gut ? '✓' : '✗', q.x, q.y - (t - q.t) / 40); });
        if (zettel.every(q => q.fertig)) { z.eigenesBild = (g2, t2, b2, h2) => (HINTEN[s.bild] || HINTEN.tafel)(g2, b2, h2, t2); setTimeout(ende, 350); }
      };
      w.modus('spiel');
      zeigeStand();
      const steuer = w.el('p', 'ab-steuer ab-pfeile');
      steuer.append(w.knopf('ab-knopf', '◀ Links', () => { ziel = Math.max(0, ziel - 0.17); }), w.knopf('ab-knopf', 'Rechts ▶', () => { ziel = Math.min(1, ziel + 0.17); }), w.ueberspringen(s));
      w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.frage)), stand, steuer, w.el('p', 'ab-tipp', 'Bewegen Sie die Figur mit der Maus, mit dem Finger, mit den Pfeiltasten oder mit den Knöpfen.'));
      w.cv.focus({ preventScroll: true });
    }
  };

  /** verbinden: connect what belongs together with cables; when all are right, the light goes on. paare: [[left, right], …]. */
  spiele.verbinden = class extends Aufgabe {
    static art = 'verbinden'; static zeilen = null;

    starte() {
      const { s, w, z, mische } = this;
      const FARBE = ['#e5484d', '#3b82f6', '#22a35a', '#d99a00', '#a855f7', '#0fb5b0'];
      let fehler = 0, gewaehlt = null;
      const fertigKabel = new Map();
      w.modus('reden');
      const kasten = w.el('div', 'ab-kabel'), links = w.el('div', 'ab-klemmen'), rechts = w.el('div', 'ab-klemmen');
      const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), lose = document.createElementNS(NS, 'path');
      svg.setAttribute('aria-hidden', 'true');
      svg.append(lose);
      const meldung = w.el('p', 'ab-drin', 'Tippen Sie links auf eine Klemme und dann rechts auf die passende.');
      const punkt = (b, seite) => { const k = kasten.getBoundingClientRect(), r = b.getBoundingClientRect(); return [seite === 'l' ? r.right - k.left : r.left - k.left, r.top - k.top + r.height / 2]; };
      const bogen = ([x1, y1], [x2, y2]) => { const m = Math.max(16, Math.abs(x2 - x1) / 2); return `M${x1} ${y1} C${x1 + m} ${y1 + 14} ${x2 - m} ${y2 + 14} ${x2} ${y2}`; };
      const zeichne = () => fertigKabel.forEach((k, i) => k.pfad.setAttribute('d', bogen(punkt(k.l, 'l'), punkt(k.r, 'r'))));
      const waehle = b => {
        if (gewaehlt) gewaehlt.classList.remove('gewaehlt');
        gewaehlt = b;
        lose.removeAttribute('d');
        if (b) { b.classList.add('gewaehlt'); lose.style.stroke = FARBE[+b.dataset.nr]; }
      };
      const klemme = (nr, seite) => {
        const b = w.knopf('ab-klemme ab-' + seite, s.paare[nr][seite === 'l' ? 0 : 1], () => {
          if (fertigKabel.has(nr)) return;
          if (seite === 'l') { waehle(b === gewaehlt ? null : b); return; }
          if (!gewaehlt) { meldung.textContent = 'Wählen Sie zuerst links eine Klemme.'; return; }
          if (+gewaehlt.dataset.nr !== nr) {
            fehler += 1;
            w.ton('funke');
            meldung.textContent = '⚡ Zzzt! Es funkt. „' + gewaehlt.textContent + '“ und „' + b.textContent + '“ passen nicht zusammen.';
            kasten.classList.remove('funkt');
            void kasten.offsetWidth;
            kasten.classList.add('funkt');
            return;
          }
          const pfad = document.createElementNS(NS, 'path');
          pfad.style.stroke = FARBE[nr];
          svg.append(pfad);
          fertigKabel.set(nr, { l: gewaehlt, r: b, pfad });
          [gewaehlt, b].forEach(e => { e.classList.add('fest'); e.style.setProperty('--kabel', FARBE[nr]); e.setAttribute('aria-disabled', 'true'); });
          waehle(null);
          zeichne();
          w.ton(fertigKabel.size === s.paare.length ? 'fund' : 'ja');
          meldung.textContent = '✓ Verbunden: ' + fertigKabel.size + ' von ' + s.paare.length;
          if (fertigKabel.size === s.paare.length) {
            z.licht = w.ruhig.matches ? 1 : 0.01;
            meldung.textContent = s.fertig;
            setTimeout(() => w.fertig(s, punkteFuer(fehler, 1, 3), fehler), w.ruhig.matches ? 0 : 1600);
          }
        });
        b.dataset.nr = nr;
        return b;
      };
      mische(s.paare.map((_, i) => i)).forEach(i => links.append(klemme(i, 'l')));
      mische(s.paare.map((_, i) => i)).forEach(i => rechts.append(klemme(i, 'r')));
      kasten.append(links, rechts, svg);
      kasten.addEventListener('pointermove', e => {
        if (!gewaehlt || e.pointerType !== 'mouse') return;
        const k = kasten.getBoundingClientRect();
        lose.setAttribute('d', bogen(punkt(gewaehlt, 'l'), [e.clientX - k.left, e.clientY - k.top]));
      });
      addEventListener('resize', zeichne);
      z.ende = () => removeEventListener('resize', zeichne);
      const steuer = w.el('p', 'ab-steuer');
      steuer.append(w.ueberspringen(s));
      w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.frage)), kasten, meldung, steuer);
      w.zeigeAlles();
    }
  };

})();
