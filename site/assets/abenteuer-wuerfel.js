// "art: wuerfeln" in a game (```abenteuer): an encounter with a die of 20 sides. In every round the opponent says something;
// the player picks one of three ways, may put one thing from the backpack on the table and rolls. The better the way fits
// the lesson, the lower the number that is needed; the strengths of the chosen character and the right thing add to the roll.
// A cookie buys a second roll. The page never says before the roll which way is good; afterwards it explains why.
// The rules stand in the first part and are tested by wuerfel.test.js.
(function () {
  'use strict';
  const Aufgabe = typeof module !== 'undefined' ? require('./abenteuer-aufgabe.js') : window.abenteuerAufgabe;
  const ZIEL = [22, 15, 7];  // needed for a wrong, a possible and the right way
  const PASST = 4, STOERT = -2;  // a thing from the backpack: the right one, any other
  /** weg: {kraft, gut}, kraft: {mut, geduld, ordnung}, ding: id or '', hilft: ids that fit → {ziel, extra, bonus} */
  function rechne(weg, kraft, ding, hilft) {
    const extra = !ding ? 0 : (hilft || []).includes(ding) ? PASST : STOERT;
    return { ziel: ZIEL[weg.gut], extra, bonus: kraft[weg.kraft] + extra };
  }
  const geschafft = (w, r) => w === 20 || (w !== 1 && w + r.bonus >= r.ziel);
  /** One round may go wrong for the full points; half of them still count for something. */
  const punkteFuer = (gut, von) => (gut >= von - 1 ? 2 : gut >= Math.floor(von / 2) ? 1 : 0);
  if (typeof module !== 'undefined' && module.exports) { module.exports = { rechne, geschafft, punkteFuer, ZIEL }; return; }

  const spiele = window.abenteuerSpiele;
  if (!spiele) return;
  const KRAFT = { mut: ['🦁', 'Mut'], geduld: ['🐢', 'Geduld'], ordnung: ['📎', 'Ordnung'] };
  const plus = n => (n < 0 ? '− ' + -n : '+ ' + n);
  const wurf = () => (window.kursWuerfel ? window.kursWuerfel() : 1 + Math.floor(Math.random() * 20));  // the browser test brings its own die

  // ------------------------------------------------------------------ the picture: player left, opponent right, the die between
  const KULISSE = {
    wald(g, b, h, t) {
      g.fillStyle = '#4b3f6b'; g.fillRect(0, 0, b, h); g.fillStyle = '#6d5580'; g.fillRect(0, h * 0.45, b, h);
      [['#33294f', 0.5, 17, 0.62], ['#241c3d', 0.36, 29, 0.74]].forEach(([f, r, a, u]) => { g.fillStyle = f; for (let x = -4; x < b + 20; x += a) { const y = h * (r + 0.09 * Math.sin(x * 7.3)); g.fillRect(x + 3, y, 5, h * u - y); g.beginPath(); g.moveTo(x - 7, h * u - 9); g.lineTo(x + 5.5, y - 14); g.lineTo(x + 18, h * u - 9); g.fill(); } });
      g.fillStyle = '#6d7038'; g.fillRect(0, h * 0.74, b, h); g.fillStyle = '#8c873d'; g.fillRect(0, h * 0.74, b, 2);
      for (let i = 0; i < 9; i++) { g.fillStyle = ['#d9741f', '#b4481c', '#f2a93b'][i % 3]; g.fillRect((i * 41 + t / 90 * (1 + i % 3)) % b, (i * 29 + t / 60) % h, 2, 2); }
    },
    fluss(g, b, h, t) {
      g.fillStyle = '#a9dcf5'; g.fillRect(0, 0, b, h); g.fillStyle = '#ffffff';
      [[0.1, 0.12, 26], [0.55, 0.2, 34], [0.85, 0.08, 20]].forEach(([x, y, w]) => { const X = (x * b + t / 250) % (b + 40) - 20; g.fillRect(X, y * h, w, 5); g.fillRect(X + 5, y * h - 3, w - 12, 4); });
      g.fillStyle = '#79b45f'; g.fillRect(0, h * 0.44, b, h); g.fillStyle = '#5f9a4a'; g.fillRect(0, h * 0.44, b, 2);
      g.fillStyle = '#4a8fc2'; g.fillRect(0, h * 0.54, b, h * 0.22); g.fillStyle = '#8fc4e6';
      for (let i = 0; i < 12; i++) g.fillRect((i * 37 + t / 45) % (b + 10) - 10, h * (0.57 + (i % 4) * 0.045), 9, 1);
      g.fillStyle = '#a8703f'; g.fillRect(0, h * 0.74, b, h); g.fillStyle = '#c98f56'; g.fillRect(0, h * 0.74, b, 2); g.fillStyle = '#7d5230';
      for (let x = 0; x < b; x += 14) g.fillRect(x, h * 0.74, 1, h);
    },
    burg(g, b, h, t) {
      g.fillStyle = '#4a4763'; g.fillRect(0, 0, b, h); g.fillStyle = '#3d3a54';
      for (let y = 0, r = 0; y < h * 0.74; y += 11, r++) { g.fillRect(0, y, b, 1); for (let x = r % 2 * 11; x < b; x += 22) g.fillRect(x, y, 1, 11); }
      g.fillStyle = '#6f6b85'; g.fillRect(0, h * 0.74, b, h); g.fillStyle = '#5b5871'; for (let x = 0; x < b; x += 24) g.fillRect(x, h * 0.74, 1, h);
      [0.3, 0.52].forEach((x, i) => {
        const X = Math.round(x * b), Y = Math.round(h * 0.26), f = Math.sin(t / 110 + i * 2) * 1.5, v = g.createRadialGradient(X, Y, 2, X, Y, 34);
        v.addColorStop(0, 'rgba(255,190,90,0.6)'); v.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = v; g.fillRect(X - 34, Y - 34, 68, 68);
        g.fillStyle = '#7b4a2a'; g.fillRect(X - 1, Y + 3, 3, 9); g.fillStyle = '#e8762c'; g.fillRect(X - 3, Y - 4 + f, 7, 8); g.fillStyle = '#ffd34d'; g.fillRect(X - 1, Y - 1 + f, 3, 5);
      });
      g.fillStyle = '#efe9da'; for (let i = 0; i < 14; i++) g.fillRect(b * 0.62 + i * 37 % (b * 0.4), h * 0.74 - 2 - i * 5 % 17, 12, 3);
    },
    zirkus(g, b, h, t) {
      const boden = Math.round(h * 0.74), mitte = b / 2;
      for (let i = -9; i < 9; i++) {  // the stripes of the tent run together at the top
        g.fillStyle = i % 2 ? '#a83232' : '#e6d3b1'; g.beginPath(); g.moveTo(mitte + i * 2, -6); g.lineTo(mitte + (i + 1) * 2, -6);
        g.lineTo(mitte + (i + 1) * b / 10, boden); g.lineTo(mitte + i * b / 10, boden); g.fill();
      }
      g.fillStyle = 'rgba(40,16,40,0.45)'; g.fillRect(0, 0, b, h);
      for (let x = 4; x < b; x += 9) { const y = h * 0.12 + Math.sin(x / b * Math.PI * 3) ** 2 * h * 0.07; g.fillStyle = Math.sin(t / 260 + x) > 0 ? '#ffd34d' : '#a8782a'; g.fillRect(x, Math.round(y), 2, 2); }
      for (let x = 3, i = 0; x < b; x += 11, i++) { const y = boden - 12 - i * 7 % 4; g.fillStyle = '#2a1730'; g.fillRect(x - 1, y + 6, 9, 9); g.fillStyle = ['#5d4258', '#6b4a4a', '#4d3a5c'][i % 3]; g.fillRect(x + 1, y, 5, 6); }
      g.fillStyle = '#7f1d1d'; g.fillRect(0, boden - 4, b, 7); g.fillStyle = '#ffd34d'; for (let x = 6; x < b; x += 18) g.fillRect(x, boden - 2, 3, 3);
      g.fillStyle = '#d9a866'; g.fillRect(0, boden + 3, b, h); g.fillStyle = '#c08d4c'; for (let i = 0; i < 26; i++) g.fillRect(i * 47 % b, boden + 5 + i * 13 % (h - boden), 3, 1);
      [0.14, 0.78].forEach(x => { g.fillStyle = 'rgba(255,240,190,0.16)'; g.beginPath(); g.moveTo(x * b - 4, 0); g.lineTo(x * b + 4, 0); g.lineTo(x * b + 30, h); g.lineTo(x * b - 30, h); g.fill(); });
    },
  };
  Object.assign(KULISSE, {
    western(g, b, h, t) {  // a dusty street with wooden fronts, noon
      const boden = Math.round(h * 0.74);
      g.fillStyle = '#f7c873'; g.fillRect(0, 0, b, h); g.fillStyle = '#fde3a8'; g.beginPath(); g.arc(b * 0.58, h * 0.16, h * 0.1, 0, 7); g.fill();
      g.fillStyle = '#c9805a'; [[0.3, 0.34, 0.16], [0.52, 0.42, 0.2]].forEach(([x, y, w]) => { g.fillRect(x * b, y * h, w * b, boden - y * h); g.fillRect(x * b - 5, y * h + 9, w * b + 10, boden - y * h - 9); });
      [[0, 0.3, 0.27, '#8b5a34'], [0.72, 0.24, 0.3, '#7a4a3c']].forEach(([x, y, w, f]) => {
        const X = Math.round(x * b), Y = Math.round(y * h), W = Math.round(w * b);
        g.fillStyle = f; g.fillRect(X, Y, W, boden - Y); g.fillStyle = 'rgba(36,28,51,0.25)'; for (let i = Y + 5; i < boden; i += 6) g.fillRect(X, i, W, 1);
        g.fillStyle = '#e9cf9f'; g.fillRect(X, Y, W, 3); g.fillStyle = '#4a2f24'; g.fillRect(X + W * 0.38, boden - 26, W * 0.26, 26); g.fillStyle = '#b98050'; g.fillRect(X + W * 0.38, boden - 20, W * 0.12, 11); g.fillRect(X + W * 0.52, boden - 20, W * 0.12, 11);
      });
      g.fillStyle = '#dba862'; g.fillRect(0, boden, b, h); g.fillStyle = '#c08d4c'; for (let i = 0; i < 24; i++) g.fillRect(i * 47 % b, boden + 3 + i * 13 % (h - boden), 4, 1);
      const X = (t / 22) % (b + 60) - 30, Y = boden + 4 - Math.abs(Math.sin(t / 260)) * 9;  // a ball of dry grass rolls by
      g.strokeStyle = '#8c6a35'; g.lineWidth = 1; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(X, Y, 7, 3 + i, t / 300 + i, 0, 7); g.stroke(); }
    },
    gericht(g, b, h) {  // a court room: wood, two windows, scales on the wall, the judge's bench
      const boden = Math.round(h * 0.74);
      g.fillStyle = '#d8cdb8'; g.fillRect(0, 0, b, h); g.fillStyle = '#8b5e3c'; g.fillRect(0, h * 0.46, b, h); g.fillStyle = '#74492c'; for (let x = 0; x < b; x += 16) g.fillRect(x, h * 0.46, 1, h);
      [0.08, 0.84].forEach(x => { g.fillStyle = '#f3efe6'; g.fillRect(x * b, h * 0.08, 24, h * 0.3); g.fillStyle = '#a9dcf5'; g.fillRect(x * b + 2, h * 0.08 + 2, 9, h * 0.3 - 4); g.fillRect(x * b + 13, h * 0.08 + 2, 9, h * 0.3 - 4); });
      const X = Math.round(b * 0.62), Y = Math.round(h * 0.1); g.fillStyle = '#b98b2e'; g.fillRect(X, Y, 2, 22); g.fillRect(X - 12, Y + 3, 26, 2); g.fillRect(X - 5, Y + 21, 12, 2); [-12, 12].forEach(d => { g.fillRect(X + d, Y + 5, 1, 7); g.fillRect(X + d - 4, Y + 12, 9, 2); });
      g.fillStyle = '#5f3b22'; g.fillRect(b * 0.3, h * 0.52, b * 0.42, boden - h * 0.52); g.fillStyle = '#a8703f'; g.fillRect(b * 0.28, h * 0.5, b * 0.46, 4);
      g.fillStyle = '#b89b78'; g.fillRect(0, boden, b, h); g.fillStyle = '#a08460'; for (let x = 0; x < b; x += 20) g.fillRect(x, boden, 1, h); g.fillStyle = '#5f3b22'; g.fillRect(0, boden - 2, b, 2);
    },
  });
  /** The die: a hexagon with the front face of a W20 and its number. */
  function wuerfel(g, x, y, r, zahl, dreh, farbe) {
    const ecke = (i, k) => [x + Math.cos(dreh + i * Math.PI / 3 - Math.PI / 2) * r * k, y + Math.sin(dreh + i * Math.PI / 3 - Math.PI / 2) * r * k];
    const zug = (punkte, f) => { g.beginPath(); punkte.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); g.fillStyle = f; g.fill(); g.stroke(); };
    g.strokeStyle = '#241c33'; g.lineWidth = Math.max(1, r / 12); g.lineJoin = 'round';
    zug([0, 1, 2, 3, 4, 5].map(i => ecke(i, 1)), farbe[1]);
    zug([0, 2, 4].map(i => ecke(i, 0.82)), farbe[0]);
    if (zahl) { g.fillStyle = '#ffffff'; g.font = 'bold ' + Math.round(r * 0.72) + 'px Arial'; g.textAlign = 'center'; g.fillText(zahl, x, y + r * 0.27); }
  }

  /** wuerfeln: runden [{sagt, wege: [{text, kraft, gut}], hilft: [ids], klappt, daneben, darum}], kulisse, gegner (portrait) */
  spiele.wuerfeln = class extends Aufgabe {
    static art = 'wuerfeln'; static zeilen = [6, 9];

    starte() {
      const { s, w, z, mische } = this;
      const p = w.person(s.bei), RUNDEN = s.runden.length, stand = [];
      let nr = 0, weg = null, ding = '', zahl = '', dreht = 0, farbe = ['#7c3aed', '#5b21b6'], zeichen = null, bebt = 0;
      z.eigenesBild = (g, t, b, h) => {
        const ruhig = w.ruhig.matches, tt = ruhig ? 0 : t;
        KULISSE[s.kulisse](g, b, h, tt);
        g.imageSmoothingEnabled = false;
        const k = Math.max(2, Math.floor(h / 46)), boden = h * 0.9;
        const stelle = (bild, x, schweben) => {
          const B = bild.width * k, H = bild.height * k;
          x = Math.min(x, b - B / 2 - 6);  // a dragon needs more room
          g.fillStyle = 'rgba(20,16,40,0.3)'; g.fillRect(Math.round(x - B * 0.32), Math.round(boden - 2), Math.round(B * 0.64), 4);
          g.drawImage(bild, Math.round(x - B / 2), Math.round(boden - H + k - schweben), B, H);
        };
        stelle(w.bilder.figur(w.held().aussehen, 'rechts', 0), b * 0.14, 0);
        const wack = !ruhig && bebt > t ? Math.sin(t / 22) * 3 : 0;
        stelle(w.bilder.figur(p.aussehen, 'links', 0), b * 0.78 + wack, p.aussehen.wesen && p.aussehen.wesen !== 'drache' && !ruhig ? 3 + Math.sin(t / 350) * 3 : 0);
        const rollt = dreht > t, r = h * 0.17, X = b * 0.4, Y = h * 0.42 - (rollt ? Math.abs(Math.sin((dreht - t) / 130)) * h * 0.16 * Math.min(1, (dreht - t) / 500) : 0);
        wuerfel(g, X, Y, r, rollt ? 1 + Math.floor(t / 70) % 20 : zahl || '?', rollt ? (dreht - t) / 160 : 0, rollt ? ['#7c3aed', '#5b21b6'] : farbe);
        if (zeichen && !rollt) { g.font = 'bold ' + Math.round(h * 0.2) + 'px Arial'; g.textAlign = 'center'; g.fillStyle = '#241c33'; g.fillText(zeichen[0], X + r * 1.25 + 1, h * 0.27 + 1); g.fillStyle = zeichen[1]; g.fillText(zeichen[0], X + r * 1.25, h * 0.27); }
      };
      const kopf = () => {
        const e = w.el('p', 'ab-drin ab-lage');
        const siegel = s.runden.map((_, i) => (stand[i] === undefined ? '○' : stand[i] ? '✓' : '✗')).join(' ');
        e.append(w.el('strong', '', 'Runde ' + Math.min(nr + 1, RUNDEN) + ' von ' + RUNDEN), w.el('span', 'ab-siegel', siegel), w.el('span', 'ab-kekse', '🍪 ' + z.kekse));
        e.children[1].setAttribute('role', 'img');
        e.children[1].setAttribute('aria-label', stand.filter(Boolean).length + ' geschafft');
        e.children[2].title = 'Kekse: Einer kauft einen zweiten Wurf.';
        return e;
      };
      const rede = (text, miene) => {
        const bild = w.bilder.portrait(p.aussehen, miene), k = w.el('div', 'ab-dialog'), r = w.el('div', 'ab-rede');
        bild.className = 'ab-portrait';
        bild.setAttribute('aria-hidden', 'true');
        r.append(w.el('p', 'ab-name', p.name), ...w.ersetze(text).split('\n').map(x => w.el('p', 'ab-text', x)));
        k.append(bild, r);
        return k;
      };
      let reihe = [];
      function frage() {
        const r = s.runden[nr];
        weg = null; ding = ''; zahl = ''; zeichen = null; farbe = ['#7c3aed', '#5b21b6'];
        reihe = mische(r.wege.map((_, i) => i));
        zeige();
      }
      function zeige() {
        const r = s.runden[nr], liste = w.el('div', 'ab-antworten'), wer = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.was : '';
        reihe.forEach((i, n) => {
          const x = r.wege[i], b = w.knopf('ab-antwort ab-weg', '', () => { weg = x; zeige(); });
          b.dataset.was = 'w' + i;
          b.setAttribute('aria-pressed', weg === x);
          const text = w.el('span', '', w.ersetze(x.text));
          text.append(w.el('small', 'ab-kraft', KRAFT[x.kraft][0] + ' ' + KRAFT[x.kraft][1] + ' ' + plus(z.kraft[x.kraft])));
          b.append(w.el('span', 'ab-buchstabe', 'ABC'[n]), text);
          liste.append(b);
        });
        const teile = [kopf(), rede(r.sagt, 'neutral'), w.el('p', 'ab-frage', 'Was tun Sie?'), liste];
        if (z.beutel.size) {
          const leiste = w.el('div', 'ab-beutel');
          [...z.beutel].forEach(id => {
            const b = w.knopf('ab-stueck', '', () => { ding = ding === id ? '' : id; zeige(); });
            b.dataset.was = 'd' + id;
            b.dataset.id = id;
            b.setAttribute('aria-pressed', ding === id);
            b.append(w.klein(w.rucksack[id].bild), w.el('span', '', w.rucksack[id].name));
            leiste.append(b);
          });
          teile.push(w.el('p', 'ab-frage ab-leise', 'Etwas aus dem Rucksack? Das Richtige hilft, das Falsche stört.'), leiste);
        }
        const steuer = w.el('p', 'ab-steuer'), los = w.knopf('ab-knopf ab-wurf', 'Würfeln', wirf);
        los.disabled = !weg;
        steuer.append(los, w.ueberspringen(s));
        w.setze(...teile, steuer);
        if (wer) { const e = w.feld.querySelector('[data-was="' + wer + '"]'); if (e) e.focus({ preventScroll: true }); }
        else w.zeigeAlles();
      }
      function wirf() {
        const r = s.runden[nr], x = rechne(weg, z.kraft, ding, r.hilft), n = wurf();
        zahl = n; zeichen = null;
        const dauer = w.ruhig.matches ? 0 : 1100;
        dreht = performance.now() + dauer;
        if (dauer) w.ton('wurf');
        w.setze(kopf(), w.el('p', 'ab-meldung', 'Der Würfel rollt …'));
        w.zeigeBuehne();
        const runde = nr, da = () => z.eigenesBild && runde === nr;
        setTimeout(() => {  // the die lies still for a moment, so everybody sees the number before the text comes
          if (!da()) return;
          const ok = geschafft(n, x);
          farbe = ok ? ['#15803d', '#166534'] : ['#b3261e', '#7f1d1d'];
          zeichen = ok ? ['✓', '#7be495'] : ['✗', '#ff8f7f'];
          if (ok) bebt = performance.now() + 500;
          w.ton(ok ? 'ja' : 'nein');
          w.feld.querySelector('.ab-meldung').textContent = '🎲 ' + n + (ok ? ' – geschafft!' : ' – daneben!');
          setTimeout(() => { if (da()) ergebnis(x, n); }, dauer ? 1000 : 300);
        }, dauer);
      }
      function ergebnis(x, n) {
        const r = s.runden[nr], ok = geschafft(n, x);
        stand[nr] = ok;
        const rechnung = w.el('p', 'ab-rechnung');
        rechnung.append(w.el('strong', '', '🎲 ' + n), ' ' + plus(z.kraft[weg.kraft]) + ' ' + KRAFT[weg.kraft][1] + (x.extra ? ' ' + plus(x.extra) + ' ' + w.rucksack[ding].name : '') + ' = ', w.el('strong', '', String(n + x.bonus)), '. Nötig: ' + x.ziel + '.');
        const urteil = n === 20 ? 'Eine 20! Das klappt immer.' : n === 1 ? 'Eine 1! Da hilft gar nichts.' : ok ? 'Geschafft!' : 'Daneben!';
        const merk = w.el('div', 'ab-merke ' + (ok ? 'ab-klappt' : 'ab-daneben'));
        merk.append(w.el('p', 'ab-urteil', urteil), rechnung);
        const grund = weg.gut === 2 ? 'Ihre Idee war genau richtig. ' : weg.gut === 1 ? 'Ihre Idee war möglich, aber nicht die beste. ' : 'Ihre Idee war falsch, darum war die Zahl so hoch. ';
        const steuer = w.el('p', 'ab-steuer'), letzte = nr === RUNDEN - 1;
        const weiter = w.knopf('ab-knopf ab-naechste', letzte ? 'Zum Ergebnis' : 'Nächste Runde', () => { nr += 1; if (nr < RUNDEN) frage(); else aufstieg(); });
        if (!ok && z.kekse > 0) steuer.append(w.knopf('ab-knopf ab-keks', 'Keks essen, neu würfeln', () => { z.kekse -= 1; stand.length = nr; wirf(); }));
        if (!ok && z.kekse > 0) weiter.classList.add('ab-zweit');
        steuer.append(weiter);
        merk.append(w.el('p', '', grund + r.darum));
        w.setze(kopf(), rede(ok ? r.klappt : r.daneben, ok ? 'verwirrt' : 'froh'), merk, steuer);
        w.zeigeAlles();
      }
      /** After an encounter one strength grows, except at the end of the story. */
      function aufstieg() {
        const punkte = punkteFuer(stand.filter(Boolean).length, RUNDEN), ende = () => w.fertig(s, punkte);
        if (!s.aufstieg || !punkte || z.gewachsen.has(s.id)) { ende(); return; }
        z.gewachsen.add(s.id);
        const liste = w.el('div', 'ab-antworten ab-wachsen');
        Object.entries(KRAFT).forEach(([id, [bild, name]]) => {
          const b = w.knopf('ab-antwort', '', () => { z.kraft[id] += 1; ende(); });
          b.append(w.el('span', 'ab-buchstabe', bild), w.el('span', '', name + ': von ' + z.kraft[id] + ' auf ' + (z.kraft[id] + 1)));
          liste.append(b);
        });
        w.setze(w.el('p', 'ab-aufstieg', '⭐ Sie werden stärker!'), w.el('p', 'ab-frage', 'Was soll wachsen?'), liste);
        w.zeigeAlles();
      }
      w.modus('spiel');
      frage();
    }
  };
})();
