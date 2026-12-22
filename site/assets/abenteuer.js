// ```abenteuer: a small role-playing game. The learner picks a character, walks through a pixel world (click, tap or
// arrow keys) and talks to people; every answer shows a reaction and explains the rule behind it. All graphics are
// drawn here with rectangles (no image files, no foreign graphics). The content (map, people, scenes) comes from the
// block in the article, see abenteuer_html in build.py. Nothing is stored: a reload starts the game again.
(function () {
  'use strict';
  const T = 16;  // one map tile in game pixels
  const kern = window.kurs || {};
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)');
  const el = (tag, klasse, text) => {
    const e = document.createElement(tag);
    if (klasse) e.className = klasse;
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const knopf = (klasse, text, klick) => {
    const b = el('button', klasse, text);
    b.type = 'button';
    b.addEventListener('click', klick);
    return b;
  };
  const flaeche = (b, h) => {
    const c = document.createElement('canvas');
    c.width = b;
    c.height = h;
    return c;
  };

  // ------------------------------------------------------------------ people
  const DUNKEL = '#241c33';
  /** Dark outline around everything already drawn: makes small figures readable on any floor. */
  function umriss(quelle) {
    const c = flaeche(quelle.width, quelle.height), g = c.getContext('2d');
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([x, y]) => g.drawImage(quelle, x, y));
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = DUNKEL;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-over';
    g.drawImage(quelle, 0, 0);
    return c;
  }
  const schatten = (hex, f) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(hex.substr(i, 2), 16) * f)))
    .toString(16).padStart(2, '0')).join('');

  const figurenLager = new Map();
  /** Walking figure, 18 × 26 game pixels. richtung: unten, oben, links, rechts; schritt: 0 (stands), 1, 2. */
  function figur(a, richtung, schritt) {
    const key = JSON.stringify(a) + richtung + schritt;
    if (figurenLager.has(key)) return figurenLager.get(key);
    const c = flaeche(18, 26), g = c.getContext('2d');
    const p = (x, y, b, h, f) => { g.fillStyle = f; g.fillRect(x + 1, y + 1, b, h); };
    const haut2 = schatten(a.haut, 0.86), hemd2 = schatten(a.hemd, 0.8), haar2 = schatten(a.haar, 0.78);
    const seite = richtung === 'links' || richtung === 'rechts';
    const l = schritt === 1 ? 1 : 0, r = schritt === 2 ? 1 : 0;
    // legs and shoes
    if (seite) {
      p(5 - l + r, 19, 3, 4, a.hose);
      p(8 + l - r, 19, 3, 4, schatten(a.hose, 0.85));
      p(5 - l + r, 22, 4, 1, DUNKEL);
      p(8 + l - r, 22, 4, 1, DUNKEL);
    } else {
      p(4, 19, 3, 4 - l, a.hose);
      p(9, 19, 3, 4 - r, a.hose);
      p(4, 22 - l, 3, 1, DUNKEL);
      p(9, 22 - r, 3, 1, DUNKEL);
    }
    // body and arms
    if (seite) {
      p(4, 12, 8, 8, a.hemd);
      p(4, 18, 8, 2, hemd2);
      p(6 + l - r, 13, 3, 5, hemd2);
      p(6 + l - r, 18, 3, 1, a.haut);
    } else {
      p(3, 12, 10, 8, a.hemd);
      p(3, 18, 10, 2, hemd2);
      p(2, 13, 2, 4 + r, hemd2);
      p(12, 13, 2, 4 + l, hemd2);
      p(2, 17 + r, 2, 1, a.haut);
      p(12, 17 + l, 2, 1, a.haut);
      if (richtung === 'unten' && a.jacke) { p(7, 12, 2, 7, '#f4f4f8'); p(7, 13, 2, 3, a.jacke); }
    }
    // head
    p(3, 3, 10, 9, a.haut);
    p(4, 12, 8, 1, haut2);
    const auge = (x) => { p(x, 7, 1, 2, DUNKEL); };
    if (richtung === 'unten') {
      auge(5); auge(10);
      p(7, 10, 2, 1, schatten(a.haut, 0.7));
      if (a.brille) { p(4, 7, 3, 1, '#39406b'); p(9, 7, 3, 1, '#39406b'); p(7, 7, 2, 1, '#39406b'); auge(5); auge(10); }
      if (a.bart) { p(3, 9, 10, 3, a.haar); p(6, 9, 4, 1, a.haut); p(7, 10, 2, 1, haut2); }
    } else if (seite) {
      auge(5);
      p(3, 10, 2, 1, schatten(a.haut, 0.7));
      if (a.brille) { p(4, 7, 3, 1, '#39406b'); p(7, 7, 5, 1, '#39406b'); auge(5); }
      if (a.bart) { p(3, 10, 7, 2, a.haar); }
    }
    // hair
    const oben = richtung === 'oben';
    if (a.frisur === 'tuch') {
      p(3, 1, 10, 3, a.haar);
      p(2, 2, 2, 11, a.haar);
      p(12, 2, 2, 11, a.haar);
      p(3, 11, 10, 3, a.haar);
      p(3, 13, 10, 1, haar2);
      if (oben) { p(3, 1, 10, 13, a.haar); p(3, 10, 10, 1, haar2); }
      if (seite) { p(8, 2, 6, 11, a.haar); p(9, 6, 1, 6, haar2); }
    } else if (a.frisur === 'glatze') {
      p(4, 2, 8, 1, a.haut);
      p(2, 6, 1, 4, a.haar);
      p(13, 6, 1, 4, a.haar);
      if (oben) p(3, 7, 10, 4, a.haar);
      if (seite) p(9, 6, 4, 4, a.haar);
    } else {
      p(3, 1, 10, 4, a.haar);
      p(2, 2, 1, 5, a.haar);
      p(13, 2, 1, 5, a.haar);
      p(4, 1, 5, 1, schatten(a.haar, 1.25));
      if (richtung === 'unten') { p(3, 4, 4, 1, a.haar); p(11, 4, 2, 2, a.haar); }
      if (oben) p(3, 1, 10, 10, a.haar);
      if (seite) { p(8, 2, 6, 6, a.haar); p(4, 4, 3, 1, a.haar); }
      if (a.frisur === 'lang') {
        p(2, 4, 2, 10, a.haar);
        p(12, 4, 2, 10, a.haar);
        if (oben) { p(2, 4, 12, 11, a.haar); p(5, 8, 1, 6, haar2); p(10, 8, 1, 6, haar2); }
        if (seite) { p(9, 4, 5, 10, a.haar); p(10, 8, 1, 6, haar2); }
      }
      if (a.frisur === 'dutt') { p(6, -1, 4, 3, a.haar); p(7, -1, 2, 1, schatten(a.haar, 1.25)); }
      if (a.frisur === 'locken') { p(1, 3, 2, 5, a.haar); p(13, 3, 2, 5, a.haar); p(4, 0, 3, 1, a.haar); p(9, 0, 3, 1, a.haar); }
    }
    let fertig = umriss(c);
    if (richtung === 'rechts') {  // drawn facing left; mirror it
      const s = flaeche(18, 26), sg = s.getContext('2d');
      sg.translate(18, 0);
      sg.scale(-1, 1);
      sg.drawImage(fertig, 0, 0);
      fertig = s;
    }
    figurenLager.set(key, fertig);
    return fertig;
  }

  /** Portrait for the dialogue, 48 × 48. miene: neutral, froh, verwirrt. */
  function portrait(a, miene) {
    const c = flaeche(48, 48), g = c.getContext('2d');
    const p = (x, y, b, h, f) => { g.fillStyle = f; g.fillRect(x, y, b, h); };
    const haut2 = schatten(a.haut, 0.86), haut3 = schatten(a.haut, 0.7), haar2 = schatten(a.haar, 0.78), haar3 = schatten(a.haar, 1.3);
    if (a.frisur === 'lang') { p(9, 12, 30, 32, haar2); }
    if (a.frisur === 'locken') { p(6, 9, 36, 22, haar2); p(8, 6, 32, 28, haar2); }
    p(7, 40, 34, 8, a.hemd); p(10, 38, 28, 3, a.hemd); p(7, 45, 34, 3, schatten(a.hemd, 0.85));
    p(20, 33, 8, 7, haut2);
    if (a.jacke) { p(20, 39, 8, 9, '#f4f4f8'); p(23, 40, 3, 8, a.jacke); }
    p(13, 11, 22, 23, a.haut); p(12, 14, 24, 16, a.haut); p(15, 34, 18, 2, a.haut); p(17, 35, 14, 1, haut2);
    if (a.frisur !== 'tuch') { p(10, 20, 2, 6, haut2); p(36, 20, 2, 6, haut2); }
    const y = 20;
    [17, 27].forEach((x, i) => {
      p(x, y, 5, 4, '#ffffff');
      p(x + 2, y, 2, 4, DUNKEL);
      p(x + 2, y, 1, 1, '#ffffff');
      if (miene === 'froh') p(x, y + 3, 5, 1, haut2);
      p(x, miene === 'verwirrt' && i ? 14 : miene === 'verwirrt' ? 17 : 16, 5, 1, a.frisur === 'tuch' ? '#4a3527' : haar2);
    });
    p(23, 24, 2, 3, haut3);
    p(14, 26, 3, 2, schatten(a.haut, 0.93)); p(31, 26, 3, 2, schatten(a.haut, 0.93));
    if (a.bart) { p(13, 26, 3, 7, a.haar); p(32, 26, 3, 7, a.haar); p(14, 30, 20, 6, a.haar); p(18, 27, 12, 2, a.haar); }
    if (miene === 'froh') { p(19, 29, 10, 1, '#7a2e3a'); p(20, 30, 8, 2, '#ffffff'); p(21, 32, 6, 1, '#7a2e3a'); }
    else if (miene === 'verwirrt') { p(22, 30, 4, 3, '#7a2e3a'); }
    else { p(20, 30, 8, 1, '#7a2e3a'); p(28, 29, 1, 1, '#7a2e3a'); }
    if (a.brille) {
      g.strokeStyle = '#39406b';
      g.strokeRect(15.5, 18.5, 8, 7);
      g.strokeRect(25.5, 18.5, 8, 7);
      p(23, 21, 3, 1, '#39406b');
    }
    if (a.frisur === 'tuch') {
      p(11, 5, 26, 8, a.haar); p(9, 8, 5, 30, a.haar); p(34, 8, 5, 30, a.haar); p(13, 34, 22, 6, a.haar); p(11, 38, 26, 5, a.haar);
      p(14, 5, 14, 1, haar3); p(13, 12, 22, 1, haar2); p(12, 40, 24, 1, haar2); p(13, 13, 1, 20, haar2); p(34, 13, 1, 20, haar2);
    } else if (a.frisur === 'glatze') {
      p(15, 9, 18, 2, a.haut); p(18, 9, 8, 1, schatten(a.haut, 1.12)); p(10, 16, 3, 8, a.haar); p(35, 16, 3, 8, a.haar);
    } else {
      p(13, 6, 22, 7, a.haar); p(11, 9, 4, 11, a.haar); p(33, 9, 4, 11, a.haar); p(15, 6, 11, 1, haar3); p(17, 8, 7, 1, haar3);
      p(13, 13, 11, 2, a.haar); p(29, 13, 6, 1, a.haar);
      if (a.frisur === 'lang') { p(9, 14, 5, 28, a.haar); p(34, 14, 5, 28, a.haar); p(11, 20, 1, 20, haar2); p(36, 20, 1, 20, haar2); }
      if (a.frisur === 'dutt') { p(18, 0, 12, 7, a.haar); p(20, 0, 6, 1, haar3); p(18, 6, 12, 1, haar2); }
      if (a.frisur === 'locken') { p(8, 8, 6, 6, a.haar); p(34, 8, 6, 6, a.haar); p(14, 3, 8, 5, a.haar); p(25, 3, 9, 5, a.haar); p(7, 16, 5, 7, a.haar); p(36, 16, 5, 7, a.haar); }
    }
    return umriss(c);
  }

  /** The two "people" that are things: the phone at the bus stop. */
  function handyBild() {
    const c = flaeche(48, 48), g = c.getContext('2d');
    const p = (x, y, b, h, f) => { g.fillStyle = f; g.fillRect(x, y, b, h); };
    p(14, 3, 20, 42, '#2f3550'); p(16, 7, 16, 32, '#dff1ff'); p(21, 41, 6, 2, '#6b7391'); p(20, 4, 8, 1, '#6b7391');
    p(18, 10, 12, 6, '#ffffff'); p(19, 12, 8, 1, '#d92d20'); p(19, 14, 10, 1, '#8a94ad');
    p(18, 19, 12, 9, '#f6c445'); p(19, 21, 4, 3, '#dff1ff'); p(25, 21, 4, 3, '#dff1ff'); p(20, 27, 2, 2, DUNKEL); p(26, 27, 2, 2, DUNKEL);
    p(18, 32, 12, 4, '#15803d');
    return umriss(c);
  }

  // ------------------------------------------------------------------ the world
  const zufall = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };

  /** Draws every tile once into one big picture. karte: rows of characters, see KACHELN in build.py. */
  function maleWelt(karte) {
    const h = karte.length, b = karte[0].length;
    const c = flaeche(b * T, h * T), g = c.getContext('2d');
    const an = (x, y) => (karte[y] || '')[x] || '#';
    const boden = (x, y) => {  // which floor lies under an object: the floor of the nearest free neighbour
      const z = an(x, y);
      if ('.,:gps'.includes(z)) return z;
      if (z === 'D') return '.';
      for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0], [0, 2]]) {
        const n = an(x + dx, y + dy);
        if ('.,:gps'.includes(n)) return n;
      }
      return '.';
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < b; x++) {
        const X = x * T, Y = y * T, z = an(x, y);
        const p = (px, py, pb, ph, f) => { g.fillStyle = f; g.fillRect(X + px, Y + py, pb, ph); };
        if (z === '#') {
          p(0, 0, 16, 16, '#3a3357');
          p(0, 0, 16, 1, '#4b4370');
          continue;
        }
        if ('WFUw'.includes(z)) {
          const innen = an(x, y + 1) !== '.' ? '#d9e2ea' : '#efe3cf';
          p(0, 0, 16, 16, innen);
          p(0, 0, 16, 1, '#ffffff');
          p(0, 13, 16, 3, schatten(innen, 0.72));
          p(0, 12, 16, 1, schatten(innen, 0.88));
          if (z === 'F') {
            p(2, 1, 12, 10, '#7a5a3c'); p(3, 2, 10, 8, '#9cc4dd'); p(3, 7, 10, 3, '#7fa9c4'); p(7, 2, 1, 8, '#7a5a3c'); p(4, 3, 2, 1, '#d8edf8'); p(9, 4, 3, 1, '#d8edf8');
          } else if (z === 'U') {
            p(4, 1, 8, 9, DUNKEL); p(5, 2, 6, 7, '#ffffff'); p(8, 3, 1, 3, DUNKEL); p(8, 5, 2, 1, '#d92d20');
          } else if (z === 'w') {
            p(0, 1, 16, 10, '#8791a8'); p(0, 2, 16, 8, '#ffffff');
            if (an(x - 1, y) !== 'w') { p(0, 1, 1, 10, '#8791a8'); p(3, 4, 9, 1, '#2563eb'); p(3, 6, 6, 1, '#2563eb'); p(3, 8, 8, 1, '#a3a9ba'); }
            else { p(3, 8, 2, 1, '#15803d'); p(5, 6, 2, 3, '#15803d'); p(8, 4, 2, 5, '#15803d'); p(11, 3, 2, 6, '#d99a00'); }
          }
          continue;
        }
        const u = boden(x, y);
        if (u === 'g') {
          p(0, 0, 16, 16, '#79b45f');
          for (let i = 0; i < 5; i++) p(Math.floor(zufall(x + i, y * 3 + i) * 15), Math.floor(zufall(y + i, x * 5 + i) * 14), 1, 2, i % 2 ? '#8fc873' : '#5f9a4a');
        } else if (u === 'p') {
          p(0, 0, 16, 16, '#c4c8d2'); p(0, 0, 16, 1, '#d6d9e1'); p(0, 15, 16, 1, '#a9aebb'); p(y % 2 ? 7 : 15, 0, 1, 16, '#a9aebb');
        } else if (u === 's') {
          p(0, 0, 16, 16, '#565c6e');
          if (an(x, y - 1) !== 's') { p(0, 0, 16, 2, '#e3e6ef'); p(0, 2, 16, 1, '#3e4354'); } else p(x % 2 ? 2 : 0, 12, x % 2 ? 0 : 11, 2, '#e8e2b0');
        } else if (u === ',') {
          p(0, 0, 16, 16, '#e9eef1'); p(0, 0, 8, 8, '#d3dde3'); p(8, 8, 8, 8, '#d3dde3');
        } else if (u === ':') {
          p(0, 0, 16, 16, '#6d8fb3');
          for (let i = 0; i < 4; i++) p(Math.floor(zufall(x * 2 + i, y + i) * 16), Math.floor(zufall(y * 2 + i, x + i) * 16), 1, 1, i % 2 ? '#7c9dc0' : '#5f80a4');
        } else {
          p(0, 0, 16, 16, '#d6a873');
          for (let i = 0; i < 4; i++) { p(0, i * 4 + 3, 16, 1, '#bf8f5b'); p(Math.floor(zufall(x, y * 4 + i) * 15), i * 4, 1, 3, '#bf8f5b'); }
        }
        if ('WFUw'.includes(an(x, y - 1)) && u !== 'g') { g.fillStyle = 'rgba(36,28,51,0.16)'; g.fillRect(X, Y, 16, 3); }
        if (an(x - 1, y) === '#' && u !== 'g') { g.fillStyle = 'rgba(36,28,51,0.10)'; g.fillRect(X, Y, 2, 16); }

        if (z === 'D' && an(x, y - 1) === '#' && an(x, y + 1) === '#') {  // entrance in an outside wall
          p(0, 0, 16, 16, '#8a8fa3'); p(2, 3, 12, 10, '#5f6478'); p(3, 4, 10, 8, '#6d7288'); p(0, 0, 16, 2, '#6b4a2f'); p(0, 14, 16, 2, '#6b4a2f');
        } else if (z === 'D') {
          p(0, 0, 1, 16, '#6b4a2f'); p(15, 0, 1, 16, '#6b4a2f');
        } else if (z === 'c') {
          p(0, 2, 16, 14, '#8b5e3c'); p(0, 2, 16, 4, '#e8d3b0'); p(0, 6, 16, 1, '#6b4a2f'); p(0, 15, 16, 1, '#5a3d27');
          if (an(x - 1, y) !== 'c') { p(3, 0, 6, 4, '#2f3550'); p(4, 1, 4, 2, '#9fd3ff'); }
          if (an(x + 1, y) !== 'c') { p(5, 1, 5, 3, '#d92d20'); p(6, 0, 3, 1, '#ff8f7f'); p(5, 4, 5, 1, '#a01c12'); }
        } else if (z === 'M') {
          const links = an(x - 1, y) !== 'M';
          p(0, 4, 16, 10, '#c98f56'); p(0, 4, 16, 1, '#e3b27d'); p(0, 13, 16, 3, '#8b5e3c');
          if (links) { p(4, 0, 11, 8, '#2f3550'); p(5, 1, 9, 6, '#8fd0ff'); p(6, 2, 5, 1, '#ffffff'); p(6, 4, 7, 1, '#d8f0ff'); p(8, 8, 3, 2, '#2f3550'); }
          else { p(2, 6, 7, 5, '#ffffff'); p(3, 7, 5, 1, '#a3a9ba'); p(3, 9, 4, 1, '#a3a9ba'); p(11, 6, 3, 4, '#db2777'); p(14, 7, 1, 2, '#db2777'); }
        } else if (z === 'S') {
          p(3, 0, 10, 9, '#3f4a7a'); p(4, 1, 8, 6, '#5a68a8'); p(7, 9, 2, 4, '#2f3550'); p(4, 13, 8, 1, '#2f3550');
        } else if (z === 't') {
          p(0, 0, 16, 16, '#a8703f'); p(0, 0, 16, 1, '#c98f56');
          if (an(x, y - 1) !== 't') p(0, 0, 16, 2, '#dba873');
          if (an(x, y + 1) !== 't') p(0, 13, 16, 3, '#7d5230');
          if (an(x - 1, y) !== 't') p(0, 0, 1, 16, '#dba873');
          if ((x + y) % 2) { p(4, 5, 7, 5, '#ffffff'); p(5, 6, 5, 1, '#a3a9ba'); p(5, 8, 3, 1, '#a3a9ba'); } else { p(6, 5, 4, 4, '#ffffff'); p(7, 6, 2, 2, '#6b4a2f'); p(10, 6, 1, 2, '#ffffff'); }
        } else if (z === 'K') {
          p(0, 3, 16, 13, '#f3f5f8'); p(0, 3, 16, 3, '#b9c1cd'); p(0, 15, 16, 1, '#8791a8'); p(7, 7, 1, 8, '#c9d0da');
          if (an(x - 1, y) !== 'K') { p(3, 0, 10, 6, '#2f3550'); p(4, 1, 3, 2, '#d92d20'); p(8, 1, 4, 1, '#8791a8'); p(6, 4, 4, 2, '#ffffff'); }
          else { p(3, 1, 3, 4, '#2563eb'); p(8, 1, 3, 4, '#15803d'); p(12, 2, 3, 3, '#d99a00'); }
        } else if (z === 'Q') {
          p(1, 0, 14, 16, '#e3e8ee'); p(1, 0, 14, 1, '#ffffff'); p(1, 6, 14, 1, '#8791a8'); p(12, 2, 1, 3, '#8791a8'); p(12, 8, 1, 4, '#8791a8');
          p(4, 8, 5, 4, '#fde68a'); p(5, 9, 3, 1, '#8b5e3c'); p(3, 2, 2, 2, '#d92d20'); p(1, 15, 14, 1, '#8791a8');
        } else if (z === 'B') {
          p(0, 5, 16, 10, '#c98f56'); p(0, 5, 16, 1, '#e3b27d'); p(0, 13, 16, 2, '#8b5e3c');
          p(3, 3, 10, 6, '#7b4a2a'); p(3, 2, 10, 2, '#ffffff'); p(4, 4, 1, 2, '#ffffff'); p(8, 4, 1, 1, '#ffffff'); p(11, 4, 1, 2, '#ffffff');
          p(6, -1, 1, 3, '#db2777'); p(9, -1, 1, 3, '#2563eb'); p(6, -2, 1, 1, '#ffd34d'); p(9, -2, 1, 1, '#ffd34d');
        } else if (z === 'R') {
          [['#2563eb', 0], ['#d99a00', 4], ['#7b4a2a', 8], ['#565c6e', 12]].forEach(([f, dx]) => { p(dx, 5, 4, 10, f); p(dx, 4, 4, 2, schatten(f, 0.7)); p(dx, 6, 1, 8, schatten(f, 1.25)); });
        } else if (z === 'P') {
          p(4, 10, 8, 6, '#c4622d'); p(4, 10, 8, 1, '#e58a55'); p(5, 15, 6, 1, '#8f431b');
          p(7, 2, 2, 9, '#3f7a34'); p(2, 1, 5, 3, '#4f9a42'); p(9, 0, 5, 3, '#4f9a42'); p(1, 5, 6, 3, '#5fb050'); p(9, 4, 6, 3, '#5fb050'); p(5, -3, 5, 4, '#6cc25c'); p(4, 8, 8, 2, '#3f7a34');
        } else if (z === 'C') {
          p(1, 1, 14, 14, '#dfe4ea'); p(1, 1, 14, 3, '#565c6e'); p(3, 2, 5, 1, '#8fd0ff'); p(11, 2, 2, 1, '#d92d20'); p(1, 9, 14, 1, '#a3a9ba'); p(4, 6, 9, 2, '#ffffff'); p(5, 5, 7, 1, '#ffffff'); p(1, 14, 14, 1, '#8791a8');
        } else if (z === 'H') {
          p(7, 0, 2, 16, '#6b7391'); p(2, -6, 12, 9, '#15803d'); p(3, -5, 10, 7, '#ffd34d'); p(5, -4, 1, 5, '#15803d'); p(10, -4, 1, 5, '#15803d'); p(6, -2, 4, 1, '#15803d'); p(4, 5, 8, 6, '#ffffff'); p(5, 6, 6, 1, '#8791a8'); p(5, 8, 6, 1, '#8791a8');
        } else if (z === 'b') {
          g.strokeStyle = DUNKEL;
          g.beginPath(); g.arc(X + 4.5, Y + 11, 3.5, 0, 7); g.stroke();
          g.beginPath(); g.arc(X + 12, Y + 11, 3.5, 0, 7); g.stroke();
          p(4, 6, 1, 5, '#d92d20'); p(5, 6, 6, 1, '#d92d20'); p(11, 4, 1, 7, '#d92d20'); p(6, 9, 5, 1, '#d92d20'); p(3, 4, 4, 1, DUNKEL); p(10, 3, 4, 1, DUNKEL);
        } else if (z === 'A') {
          p(6, 9, 4, 7, '#7b4a2a'); p(6, 9, 1, 7, '#5a3d27');
          p(1, -4, 14, 13, '#3f7a34'); p(3, -7, 10, 5, '#3f7a34'); p(3, -5, 7, 6, '#4f9a42'); p(5, -4, 3, 2, '#6cc25c'); p(2, 6, 12, 3, '#2f5f27');
        } else if (z === 'L') {
          p(7, -8, 2, 24, '#3e4354'); p(4, -11, 8, 4, '#565c6e'); p(5, -8, 6, 2, '#ffe9a3'); p(5, 14, 6, 2, '#3e4354');
        }
      }
    }
    return c;
  }

  // ------------------------------------------------------------------ one game
  function starte(box) {
    let d;
    try { d = JSON.parse(box.dataset.abenteuer); } catch (e) { return; }
    const spiel = box.querySelector('.ab-spiel');
    if (!spiel || !kern.wegSuche) return;
    const karte = d.karte, hoehe = karte.length, breite = karte[0].length;
    const personen = d.personen.map(p => ({ ...p, x: p.steht[0], y: p.steht[1], startPlatz: p.steht, herzen: 0, blick: p.blick || 'unten' }));
    const person = id => personen.find(p => p.id === id);
    const szenen = new Map(d.szenen.map(s => [s.id, s]));
    const welt = maleWelt(karte);
    const maxPunkte = d.punkte_max;
    const STUFEN = d.stufen;

    let held = null, z = null, bildLaeuft = 0, sichtbar = true, zeiger = null, tropfen = [], herzen = [];
    const neuerStand = () => ({
      x: d.start[0], y: d.start[1], px: d.start[0] * T, py: d.start[1] * T, blick: 'links', weg: [], ziel: null,
      szene: d.szenen[0].id, modus: 'laufen', punkte: 0, erledigt: 0, saetze: [], entdeckt: new Set(), uhr: d.szenen[0].uhr, zeit: 0, abend: false,
    });

    // -------- frame: head line, world, panel
    const kopf = el('div', 'ab-kopf');
    const uhr = el('span', 'ab-uhr'), stufe = el('span', 'ab-stufe'), balken = el('span', 'ab-balken'), fuell = el('i');
    balken.append(fuell);
    const tasche = knopf('ab-zahl', '', () => { if (z.modus !== 'ende') zeigeTasche(); });
    const suche = knopf('ab-zahl', '', () => { if (z.modus === 'laufen') zeigeSuche(); });
    kopf.append(uhr, stufe, balken, tasche, suche);
    const buehne = el('div', 'ab-buehne');
    const cv = el('canvas', 'ab-welt');
    cv.tabIndex = 0;
    cv.setAttribute('role', 'img');
    const schild = el('span', 'ab-schild');
    schild.hidden = true;
    buehne.append(cv, schild);
    const feld = el('div', 'ab-feld');
    feld.setAttribute('aria-live', 'polite');
    const g = cv.getContext('2d');

    const ersetze = t => t.replace(/\{(name|vorname|anrede)\}/g, (_, k) => held[k]);
    /** A line in the chosen help language under a German text (worttipps.js provides kurs.hilfe). */
    const hilfe = (ziel, art) => {
      const u = kern.hilfe && kern.hilfe('spiel', ziel, art);
      if (!u) return null;
      const p = el('p', 'uebersetzung', u.text);
      p.lang = u.lang;
      p.dir = u.dir;
      return p;
    };
    const setze = (e, ...teile) => { e.textContent = ''; e.append(...teile.filter(Boolean)); };

    // -------- size of the window into the world
    const sicht = { b: breite, h: hoehe, x: 0, y: 0 };
    function groesse() {
      const w = buehne.clientWidth || 600;
      const schmal = w < 560;
      sicht.b = schmal ? 11 : breite;
      sicht.h = z && z.modus !== 'laufen' ? (schmal ? 5 : 8) : (schmal ? 9 : hoehe);
      const f = Math.max(2, Math.min(6, Math.ceil(w * Math.min(window.devicePixelRatio || 1, 2) / (sicht.b * T))));
      cv.width = sicht.b * T * f;
      cv.height = sicht.h * T * f;
      cv.dataset.f = f;
      kamera(true);
    }
    function kamera(sofort) {
      const mx = Math.max(0, Math.min((breite - sicht.b) * T, z.px + 8 - sicht.b * T / 2));
      const my = Math.max(0, Math.min((hoehe - sicht.h) * T, z.py + 8 - sicht.h * T / 2));
      const f = sofort || ruhig.matches ? 1 : 0.14;
      sicht.x += (mx - sicht.x) * f;
      sicht.y += (my - sicht.y) * f;
    }

    // -------- drawing
    function male(t) {
      const f = +cv.dataset.f;
      g.setTransform(f, 0, 0, f, 0, 0);
      g.imageSmoothingEnabled = false;
      const ox = Math.round(sicht.x), oy = Math.round(sicht.y);
      g.drawImage(welt, -ox, -oy);
      if (zeiger && z.modus === 'laufen') {
        g.fillStyle = 'rgba(255,255,255,0.35)';
        g.fillRect(zeiger[0] * T - ox, zeiger[1] * T - oy, T, T);
      }
      if (z.weg.length) {
        const [zx, zy] = z.weg[z.weg.length - 1];
        g.fillStyle = 'rgba(255,255,255,0.7)';
        g.fillRect(zx * T + 5 - ox, zy * T + 7 - oy, 6, 2);
        g.fillRect(zx * T + 7 - ox, zy * T + 5 - oy, 2, 6);
      }
      const alle = personen.filter(p => p.aussehen).map(p => ({ y: p.y * T, zeichne: () => {
        const wippt = !ruhig.matches && Math.floor(t / 600 + p.x) % 4 === 0 ? 1 : 0;
        schattenFleck(p.x * T - ox, p.y * T - oy);
        g.drawImage(figur(p.aussehen, p.blick, 0), p.x * T - 1 - ox, p.y * T - 9 - oy + wippt);
      } }));
      alle.push({ y: z.py, zeichne: () => {
        const laeuft = z.weg.length || z.zieht;
        schattenFleck(z.px - ox, z.py - oy);
        g.drawImage(figur(held.aussehen, z.blick, laeuft && !ruhig.matches ? [0, 1, 0, 2][Math.floor(t / 110) % 4] : 0), Math.round(z.px) - 1 - ox, Math.round(z.py) - 9 - oy);
      } });
      alle.sort((a, b) => a.y - b.y).forEach(x => x.zeichne());
      // a twinkling star over every undiscovered thing
      if (z.modus === 'laufen') d.entdeckungen.forEach((e, i) => {
        if (z.entdeckt.has(i)) return;
        const r = ruhig.matches ? 3 : Math.round(2.6 + 1.6 * Math.sin(t / 260 + i * 1.7));
        const X = e.bei[0] * T + 8 - ox, Y = e.bei[1] * T + 2 - oy;
        const strahlen = (k, dick) => {
          g.fillRect(X - k, Y - dick, 2 * k + 1, 2 * dick + 1);
          g.fillRect(X - dick, Y - k, 2 * dick + 1, 2 * k + 1);
        };
        g.fillStyle = DUNKEL;
        strahlen(r + 1, 1);
        g.fillRect(X - 2, Y - 2, 5, 5);
        g.fillStyle = '#ffd34d';
        strahlen(r, 0);
        g.fillRect(X - 1, Y - 1, 3, 3);
        g.fillStyle = '#ffffff';
        g.fillRect(X, Y, 1, 1);
      });
      const s = szenen.get(z.szene);
      if (s && z.modus === 'laufen') {  // the marker over the next person
        const p = person(s.bei), hub = ruhig.matches ? 0 : Math.round(Math.sin(t / 200) * 2);
        const X = p.x * T + 5 - ox, Y = p.y * T - 23 - oy + hub;
        g.fillStyle = DUNKEL;
        g.fillRect(X - 2, Y - 1, 10, 13);
        g.fillStyle = '#ffd34d';
        g.fillRect(X - 1, Y, 8, 11);
        g.fillStyle = DUNKEL;
        g.fillRect(X + 2, Y + 2, 2, 5);
        g.fillRect(X + 2, Y + 8, 2, 2);
      }
      if (z.abend) {
        g.fillStyle = 'rgba(20,18,70,0.52)';
        g.fillRect(-ox, -oy, 5 * T, hoehe * T);
        g.fillStyle = 'rgba(60,40,90,0.14)';
        g.fillRect(5 * T - ox, -oy, (breite - 5) * T, hoehe * T);
        karte.forEach((zeile, y) => [...zeile].forEach((c, x) => {
          if (c !== 'L') return;
          const X = x * T + 8 - ox, Y = y * T - 6 - oy, schein = g.createRadialGradient(X, Y, 2, X, Y, 30);
          schein.addColorStop(0, 'rgba(255,232,160,0.75)');
          schein.addColorStop(1, 'rgba(255,232,160,0)');
          g.fillStyle = schein;
          g.fillRect(X - 30, Y - 30, 60, 60);
        }));
      }
      if (!ruhig.matches) {  // rain outside, the first five columns
        if (tropfen.length < 26) tropfen.push({ x: Math.random() * 5 * T, y: Math.random() * hoehe * T, v: 2.6 + Math.random() });
        g.fillStyle = 'rgba(214,235,255,0.75)';
        tropfen.forEach(r => {
          r.y += r.v;
          r.x -= 0.4;
          if (r.y > hoehe * T || r.x < 0) { r.y = -4; r.x = Math.random() * 5.4 * T; }
          if (r.x < 5 * T) g.fillRect(Math.round(r.x - ox), Math.round(r.y - oy), 1, 3);
        });
      }
      herzen = herzen.filter(h => t - h.t < 1400);
      herzen.forEach(h => {
        const a = (t - h.t) / 1400, X = Math.round(h.x - ox), Y = Math.round(h.y - oy - a * 14);
        g.globalAlpha = 1 - a * a;
        g.fillStyle = '#db2777';
        [[1, 0, 2, 1], [5, 0, 2, 1], [0, 1, 8, 3], [1, 4, 6, 1], [2, 5, 4, 1], [3, 6, 2, 1]].forEach(([x, y, b, hh]) => g.fillRect(X + x, Y + y, b, hh));
        g.globalAlpha = 1;
      });
    }
    function schattenFleck(x, y) {
      g.fillStyle = 'rgba(20,16,40,0.28)';
      g.fillRect(Math.round(x) + 3, Math.round(y) + 13, 10, 3);
    }

    let letzte = 0;
    function bild(t) {
      bildLaeuft = 0;
      if (!z || !held) return;
      const dt = Math.min(60, t - letzte);
      letzte = t;
      bewege(dt);
      kamera(false);
      male(t);
      beschrifte();
      weiter();
    }
    function weiter() { if (!bildLaeuft && sichtbar && z && z.modus !== 'ende') bildLaeuft = requestAnimationFrame(bild); }

    /** Name label: over the thing under the mouse, otherwise over the next person. */
    function beschrifte() {
      let ziel = null, text = '';
      if (z.modus === 'laufen') {
        const was = zeiger && dingAn(zeiger[0], zeiger[1]);
        const s = szenen.get(z.szene);
        if (was) { ziel = was.ort; text = was.name; }
        else if (s) { const p = person(s.bei); ziel = [p.x, p.y]; text = p.name; }
      }
      if (!ziel) { schild.hidden = true; return; }
      const m = cv.clientWidth / (sicht.b * T);
      const x = (ziel[0] * T + 8 - sicht.x) * m, y = (ziel[1] * T + 17 - sicht.y) * m;
      schild.hidden = x < 0 || y < 0 || x > cv.clientWidth || y > cv.clientHeight + 4;
      if (schild.textContent !== text) schild.textContent = text;
      const halb = schild.offsetWidth / 2;
      schild.style.left = Math.max(halb + 2, Math.min(cv.clientWidth - halb - 2, x)) + 'px';
      schild.style.top = Math.min(cv.clientHeight - schild.offsetHeight - 2, y) + 'px';
    }

    // -------- walking
    const frei = (x, y) => y >= 0 && y < hoehe && x >= 0 && x < breite && d.begehbar.includes(karte[y][x])
      && !personen.some(p => p.aussehen && p.x === x && p.y === y);
    function dingAn(x, y) {
      const p = personen.find(q => q.x === x && (q.y === y || (q.aussehen && q.y - 1 === y)));
      if (p) return { ort: [p.x, p.y], name: p.name, person: p };
      const i = d.entdeckungen.findIndex(e => e.bei[0] === x && e.bei[1] === y);
      if (i >= 0) return { ort: d.entdeckungen[i].bei, name: d.entdeckungen[i].name, entdeckung: i };
      return null;
    }
    function gehe(x, y, danach) {
      const weg = kern.wegSuche(frei, [z.x, z.y], [x, y], breite, hoehe);
      if (!weg) return false;
      z.weg = weg;
      z.danach = danach || null;
      if (!weg.length) angekommen();
      else if (ruhig.matches) {  // no walking animation: be there at once
        [z.x, z.y] = weg[weg.length - 1];
        z.px = z.x * T;
        z.py = z.y * T;
        z.weg = [];
        zeigeNaehe();
        angekommen();
      }
      weiter();
      return true;
    }
    function angekommen() {
      const f = z.danach;
      z.danach = null;
      if (f) f();
    }
    function bewege(dt) {
      if (!z.weg.length) return;
      const [nx, ny] = z.weg[0], s = dt * 0.085;
      const dx = nx * T - z.px, dy = ny * T - z.py;
      z.blick = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'links' : 'rechts') : (dy < 0 ? 'oben' : 'unten');
      if (Math.abs(dx) <= s && Math.abs(dy) <= s) {
        z.px = nx * T;
        z.py = ny * T;
        z.x = nx;
        z.y = ny;
        z.weg.shift();
        zeigeNaehe();
        if (!z.weg.length) angekommen();
      } else {
        z.px += Math.sign(dx) * Math.min(s, Math.abs(dx));
        z.py += Math.sign(dy) * Math.min(s, Math.abs(dy));
      }
    }
    function dreheZu(ort) {
      const dx = ort[0] - z.x, dy = ort[1] - z.y;
      z.blick = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'links' : 'rechts') : (dy < 0 ? 'oben' : 'unten');
      return { links: 'rechts', rechts: 'links', oben: 'unten', unten: 'oben' }[z.blick];
    }
    function zurPerson(p) {
      const s = szenen.get(z.szene);
      const dran = s && s.bei === p.id;
      const treff = dran && s.treff ? s.treff : p.treff;
      gehe(treff[0], treff[1], () => {
        const blick = dreheZu([p.x, p.y]);
        if (p.aussehen) p.blick = blick;
        if (dran) zeigeSzene(s); else zeigeNebenbei(p);
      });
    }
    function zurEntdeckung(i) {
      const [x, y] = d.entdeckungen[i].bei;
      const wege = [[x, y + 1], [x - 1, y], [x + 1, y], [x, y - 1]].filter(([a, b]) => frei(a, b))
        .map(o => [o, kern.wegSuche(frei, [z.x, z.y], o, breite, hoehe)]).filter(w => w[1]).sort((a, b) => a[1].length - b[1].length);
      if (!wege.length) return;
      gehe(wege[0][0][0], wege[0][0][1], () => { dreheZu([x, y]); zeigeEntdeckung(i); });
    }
    const kachel = e => {
      const r = cv.getBoundingClientRect();
      return [Math.floor((sicht.x + (e.clientX - r.left) / r.width * sicht.b * T) / T), Math.floor((sicht.y + (e.clientY - r.top) / r.height * sicht.h * T) / T)];
    };
    cv.addEventListener('click', e => {
      if (!z || z.modus !== 'laufen') return;
      const [x, y] = kachel(e);
      const was = dingAn(x, y);
      if (was && was.person) return zurPerson(was.person);
      if (was) return zurEntdeckung(was.entdeckung);
      if (frei(x, y)) return gehe(x, y);
      // next to a small target on a phone: take the closest person or thing around the finger
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const n = dingAn(x + dx, y + dy);
        if (n) return n.person ? zurPerson(n.person) : zurEntdeckung(n.entdeckung);
      }
      return undefined;
    });
    cv.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || !z || z.modus !== 'laufen') { zeiger = null; return; }
      const [x, y] = kachel(e);
      zeiger = frei(x, y) || dingAn(x, y) ? [x, y] : null;
      cv.style.cursor = zeiger ? 'pointer' : 'default';
    });
    cv.addEventListener('pointerleave', () => { zeiger = null; });
    cv.addEventListener('keydown', e => {
      const r = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!r && e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      if (!z || z.modus !== 'laufen' || z.weg.length > 1) return;
      if (!r) {  // Enter: talk to whoever is next to us, otherwise go to the next person
        const nah = personen.find(p => Math.abs(p.x - z.x) + Math.abs(p.y - z.y) <= 2 && (szenen.get(z.szene) || {}).bei === p.id);
        const i = d.entdeckungen.findIndex(x => Math.abs(x.bei[0] - z.x) + Math.abs(x.bei[1] - z.y) === 1);
        if (nah) zurPerson(nah); else if (i >= 0) zeigeEntdeckung(i); else hingehen();
        return;
      }
      const [vx, vy] = z.weg.length ? z.weg[0] : [z.x, z.y];
      const nx = vx + r[0], ny = vy + r[1];
      if (frei(nx, ny)) {
        if (ruhig.matches) gehe(nx, ny);
        else { z.weg = z.weg.length ? [z.weg[0], [nx, ny]] : [[nx, ny]]; z.danach = null; weiter(); }
      } else z.blick = r[0] < 0 ? 'links' : r[0] > 0 ? 'rechts' : r[1] < 0 ? 'oben' : 'unten';
    });
    const hingehen = () => { if (szenen.has(z.szene)) zurPerson(person(szenen.get(z.szene).bei)); };

    // -------- the panel under the world
    function zeigeKopf() {
      const st = [...STUFEN].reverse().find(s => z.punkte >= s.ab);
      const nr = STUFEN.indexOf(st), naechste = STUFEN[nr + 1];
      uhr.textContent = z.uhr + ' Uhr';
      stufe.textContent = 'Level ' + (nr + 1) + ': ' + st.name;
      fuell.style.width = (naechste ? (z.punkte - st.ab) / (naechste.ab - st.ab) * 100 : 100) + '%';
      balken.title = z.punkte + ' von ' + maxPunkte + ' Punkten';
      tasche.textContent = '🎒 Sätze ' + z.saetze.length + '/' + d.saetze_max;
      suche.textContent = '🔍 Entdeckt ' + z.entdeckt.size + '/' + d.entdeckungen.length;
      return nr;
    }
    function modus(m) {
      z.modus = m;
      box.dataset.modus = m;
      groesse();
      weiter();
    }
    /** A button for the undiscovered thing next to the figure: on a phone the map is small, and a star is easy to miss. */
    const naehe = el('span', 'ab-naehe');
    function zeigeNaehe() {
      const weit = e => Math.abs(e.bei[0] - z.x) + Math.abs(e.bei[1] - z.y);
      let nah = -1;
      d.entdeckungen.forEach((e, i) => { if (!z.entdeckt.has(i) && weit(e) <= 3 && (nah < 0 || weit(e) < weit(d.entdeckungen[nah]))) nah = i; });
      if (naehe.dataset.i === String(nah)) return;
      naehe.dataset.i = nah;
      setze(naehe, nah >= 0 && knopf('ab-knopf ab-zweit', 'Hier glitzert etwas – ansehen', () => zurEntdeckung(nah)));
    }
    const offeneRaetsel = () => d.entdeckungen.length - z.entdeckt.size;
    function zeigeAuftrag(zusatz) {
      const s = szenen.get(z.szene);
      modus('laufen');
      zeigeKopf();
      delete naehe.dataset.i;
      zeigeNaehe();
      const steuer = el('p', 'ab-steuer');
      const stern = offeneRaetsel() ? el('p', 'ab-tipp') : null;
      if (stern) stern.append(el('b', 'ab-stern', '✦'), ' Sehen Sie einen Stern im Büro? Tippen Sie darauf: Dort steckt ein Geheimnis. ', knopf('ab-link', 'Rätsel lesen', zeigeSuche));
      if (!s) {  // the day is over, the office stays open for the search
        cv.setAttribute('aria-label', 'Spielfeld. Der Arbeitstag ist vorbei. Mit den Pfeiltasten gehen, mit Enter etwas ansehen.');
        steuer.append(naehe, knopf('ab-knopf', 'Zurück zum Ergebnis', zeigeEnde));
        setze(feld, zusatz, el('p', 'ab-auftrag', offeneRaetsel() ? 'Ihr Arbeitstag ist vorbei. Im Büro ist es jetzt ruhig: Zeit für die Geheimnisse!'
          : 'Sie haben alle Geheimnisse gefunden. Günther ist stolz auf Sie.'), steuer, stern);
        return;
      }
      const p = person(s.bei);
      cv.setAttribute('aria-label', 'Spielfeld. Nächstes Ziel: ' + p.name + '. Mit den Pfeiltasten gehen, mit Enter hingehen und sprechen.');
      setze(feld, zusatz, el('p', 'ab-auftrag', ersetze(s.auftrag)), hilfe(s.id, 0),
        steuer, el('p', 'ab-tipp', 'Oder tippen Sie auf den Weg: Ihre Figur läuft dorthin.'), stern);
      steuer.append(knopf('ab-knopf', s.knopf || 'Hingehen: ' + p.name, hingehen), naehe);
    }
    function sprecher(p, miene, name) {
      const kopfBild = p.aussehen ? portrait(p.aussehen, miene) : handyBild();
      kopfBild.className = 'ab-portrait';
      kopfBild.setAttribute('aria-hidden', 'true');
      const h = el('p', 'ab-name', name || p.name);
      if (p.rolle) h.append(el('small', '', p.rolle));
      return [kopfBild, h];
    }
    const zeilen = t => ersetze(t).split('\n').filter(x => x.trim()).map(x => el('p', 'ab-text', x));
    function zeigeSzene(s) {
      modus('reden');
      if (s.uhr) z.uhr = s.uhr;
      zeigeKopf();
      const p = person(s.bei);
      const [bildP, name] = sprecher(p, 'neutral');
      const rede = el('div', 'ab-rede');
      rede.append(name, ...zeilen(s.text));
      const oben = el('div', 'ab-dialog');
      oben.append(bildP, rede);
      const liste = el('div', 'ab-antworten');
      const reihe = (kern.mische || (x => x))(s.antworten.map((_, i) => i));
      reihe.forEach((i, n) => {
        const b = knopf('ab-antwort', '', () => antworte(s, i));
        b.append(el('span', 'ab-buchstabe', 'ABC'[n]), el('span', '', ersetze(s.antworten[i].text)));
        liste.append(b);
      });
      setze(feld, oben, el('p', 'ab-frage', 'Was sagen oder tun Sie?'), liste);
      zeigeAlles();
    }
    /** Scrolls only as far as needed: first head line, world and text; on small screens the world and the text; if even
     *  that is too much, the whole text, but never past its first line. */
    function zeigeAlles() {
      const leiste = document.querySelector('.schnellnav');
      const oben = 66, unten = innerHeight - 8 - (leiste && getComputedStyle(leiste).bottom === '0px' ? leiste.offsetHeight : 0);
      const o = e => e.getBoundingClientRect().top, ende = feld.getBoundingClientRect().bottom;
      if (o(kopf) >= oben && ende <= unten) return;
      let weg = o(feld) - oben;
      if (ende - o(kopf) <= unten - oben) weg = o(kopf) - oben;
      else if (ende - o(buehne) <= unten - oben) weg = o(buehne) - oben;
      else weg = Math.min(weg, ende - unten);
      kern.scrollSeite({ top: scrollY + weg });
    }
    function antworte(s, i) {
      const a = s.antworten[i], p = person(s.bei);
      const erste = !z.wiederholt;
      const punkte = a.punkte;
      const vorher = STUFEN.filter(x => z.punkte >= x.ab).length;
      if (erste) z.punkte += punkte;
      else if (punkte === 2 && z.letzte < 2) z.punkte += 1;  // the second try still earns one point
      z.letzte = Math.max(punkte, erste ? 0 : z.letzte);
      const neuerSatz = punkte === 2 && s.satz && !z.saetze.includes(s.id);
      if (neuerSatz) z.saetze.push(s.id);
      if (a.uhr) z.uhr = a.uhr;
      const nr = zeigeKopf();
      if (p.aussehen && punkte) {
        for (let n = 0; n < punkte; n++) herzen.push({ x: p.x * T + 1 + n * 8 - (punkte - 1) * 4, y: p.y * T - 14, t: performance.now() + n * 120 });
      }
      const [bildP, name] = sprecher(p, punkte === 2 ? 'froh' : punkte === 1 ? 'neutral' : 'verwirrt');
      const urteil = ['Das kommt nicht gut an.', 'Das geht – aber es geht besser.', 'Sehr gut!'][punkte];
      const ich = el('p', 'ab-ich');
      ich.append(el('small', '', 'Ihre Antwort'), ersetze(a.text));
      const rede = el('div', 'ab-rede');
      rede.append(name, ...zeilen(a.wirkung));
      const oben = el('div', 'ab-dialog');
      oben.append(bildP, rede);
      const merk = el('div', 'ab-merke ab-merke-' + punkte);
      const titel = el('p', 'ab-urteil', urteil);
      if (erste && punkte) titel.append(el('span', 'ab-punkte', '+' + punkte));
      merk.append(titel);
      if (punkte < 2) merk.append(el('p', '', s.tipp));
      else {
        merk.append(el('p', '', s.merke));
        const u = hilfe(s.id, 1);
        if (u) merk.append(u);
      }
      const teile = [ich, oben, merk];
      if (neuerSatz) teile.push(satzKarte(s, 'Neuer Satz für Ihre Tasche:'));
      if (STUFEN[nr] && nr + 1 > vorher) teile.push(el('p', 'ab-aufstieg', '⭐ Level ' + (nr + 1) + ': ' + STUFEN[nr].name + '!'));
      const steuer = el('p', 'ab-steuer');
      if (punkte < 2) steuer.append(knopf('ab-knopf', 'Noch einmal antworten', () => { z.wiederholt = true; if (s.uhr) z.uhr = s.uhr; zeigeSzene(s); }));
      const wei = knopf(punkte < 2 ? 'ab-knopf ab-zweit' : 'ab-knopf', 'Weiter', () => folge(s, a));
      steuer.append(wei);
      teile.push(steuer);
      setze(feld, ...teile);
      zeigeAlles();
    }
    function satzKarte(s, titel) {
      const k = el('div', 'ab-satz');
      if (titel) k.append(el('small', '', titel));
      const zeile = el('p', '');
      zeile.append(el('strong', '', s.satz));
      const vor = box.querySelector('.ab-textfassung button.vorlesen[data-satz="' + s.id + '"]');
      if (vor && !vor.hidden) {
        const b = vor.cloneNode(true);
        b.addEventListener('click', () => vor.click());
        zeile.append(' ', b);
      }
      k.append(zeile);
      const u = hilfe(s.id, 2);
      if (u) k.append(u);
      return k;
    }
    function folge(s, a) {
      z.wiederholt = false;
      z.letzte = 0;
      z.erledigt += 1;
      const n = a.weiter || s.weiter || (d.szenen[d.szenen.findIndex(x => x.id === s.id) + 1] || {}).id;
      if (!n || n === 'ende') { zeigeEnde(); return; }
      z.szene = n;
      const neu = szenen.get(n);
      z.abend = !!neu.abend;
      personen.forEach(p => {
        const platz = (neu.plaetze || {})[p.id] || p.startPlatz;
        if (platz[0] === z.x && platz[1] === z.y) return;
        [p.x, p.y] = platz;
      });
      if (neu.uhr) z.uhr = neu.uhr;
      herzen = [];
      zeigeAuftrag();
      zeigeAlles();
    }
    function zurueck() { return knopf('ab-knopf', 'Weiterspielen', () => { zeigeAuftrag(); zeigeAlles(); }); }
    function zeigeNebenbei(p) {
      modus('reden');
      const [bildP, name] = sprecher(p, 'neutral');
      const rede = el('div', 'ab-rede');
      rede.append(name, ...zeilen(p.nebenbei));
      const oben = el('div', 'ab-dialog');
      oben.append(bildP, rede);
      setze(feld, oben, zurueck());
    }
    function zeigeEntdeckung(i) {
      const e = d.entdeckungen[i], neu = !z.entdeckt.has(i);
      z.entdeckt.add(i);
      modus('reden');
      zeigeKopf();
      const k = el('div', 'ab-fund');
      k.append(el('p', 'ab-urteil', (neu ? '🔍 Entdeckt: ' : '🔍 ') + e.name), ...zeilen(e.text));
      setze(feld, k, zurueck());
      zeigeAlles();
    }
    /** The list of secrets: a riddle for each one, and a button for everyone who gives up. */
    function zeigeSuche() {
      modus('reden');
      const liste = el('ol', 'ab-raetsel');
      d.entdeckungen.forEach((e, i) => {
        const li = el('li', z.entdeckt.has(i) ? 'gefunden' : '');
        if (z.entdeckt.has(i)) li.append(el('strong', '', '✓ ' + e.name));
        else li.append(el('span', '', e.raetsel), hilfe('suche', i + 1) || '', knopf('ab-link', 'Zeigen', () => { zeigeAuftrag(); zeigeAlles(); zurEntdeckung(i); }));
        liste.append(li);
      });
      setze(feld, el('p', 'ab-urteil', '🔍 Geheimnisse im Büro: ' + z.entdeckt.size + ' von ' + d.entdeckungen.length),
        el('p', '', 'Wo Sie einen Stern sehen, steckt ein Geheimnis. Tippen Sie darauf, dann geht Ihre Figur hin. Die Rätsel helfen beim Suchen.'),
        hilfe('suche', 0), liste, zurueck());
      zeigeAlles();
    }
    function saetzeListe() {
      const l = el('div', 'ab-saetze');
      z.saetze.forEach(id => l.append(satzKarte(szenen.get(id))));
      return l;
    }
    function zeigeTasche() {
      if (z.modus !== 'laufen') return;
      modus('reden');
      setze(feld, el('p', 'ab-urteil', '🎒 Ihre Tasche'),
        z.saetze.length ? saetzeListe() : el('p', '', 'Ihre Tasche ist noch leer. Für jede sehr gute Antwort bekommen Sie einen Satz, den Sie im echten Leben benutzen können.'),
        el('p', '', 'Entdeckt: ' + (z.entdeckt.size ? [...z.entdeckt].map(i => d.entdeckungen[i].name).join(', ') : 'noch nichts') + '.'), zurueck());
    }
    function zeigeEnde() {
      const nr = zeigeKopf();
      z.modus = 'ende';
      box.dataset.modus = 'ende';
      const fertig = el('div', 'ab-ende');
      const b = portrait(held.aussehen, 'froh');
      b.className = 'ab-portrait';
      const rede = el('div', 'ab-rede');
      rede.append(el('p', 'ab-urteil', 'Ihr erster Tag ist geschafft!'),
        el('p', 'ab-ergebnis', z.punkte + ' von ' + maxPunkte + ' Punkten – Level ' + (nr + 1) + ': ' + STUFEN[nr].name),
        el('p', '', STUFEN[nr].text));
      const oben = el('div', 'ab-dialog');
      oben.append(b, rede);
      fertig.append(oben);
      if (z.saetze.length) fertig.append(el('p', 'ab-urteil', '🎒 Ihre Sätze zum Mitnehmen'), saetzeListe());
      const offen = offeneRaetsel();
      fertig.append(el('p', '', offen ? '🔍 ' + (offen === 1 ? 'Ein Ding im Büro hat' : offen + ' Dinge im Büro haben') + ' noch ein Geheimnis. Möchten Sie noch suchen?' : '🔍 Sie haben alle Geheimnisse gefunden. Günther ist stolz auf Sie.'));
      const steuer = el('p', 'ab-steuer');
      if (offen) steuer.append(knopf('ab-knopf', 'Geheimnisse suchen', () => { z.szene = 'ende'; zeigeAuftrag(); zeigeAlles(); }));
      steuer.append(knopf('ab-knopf' + (offen ? ' ab-zweit' : ''), 'Noch einmal spielen', waehle));
      fertig.append(steuer);
      setze(feld, fertig);
      zeigeAlles();
      if (z.punkte >= maxPunkte * 0.75 && window.kursKonfetti && !z.gefeiert) window.kursKonfetti(fertig);
      z.gefeiert = true;
    }

    // -------- start: choose a character
    function waehle() {
      z = null;
      held = null;
      box.dataset.modus = 'wahl';
      kopf.hidden = buehne.hidden = true;
      const liste = el('div', 'ab-helden');
      d.helden.forEach(h => {
        const b = knopf('ab-held', '', () => { held = h; beginne(); });
        const bildP = portrait(h.aussehen, 'neutral');
        bildP.setAttribute('aria-hidden', 'true');
        const froh = portrait(h.aussehen, 'froh');
        froh.className = 'ab-froh';
        froh.setAttribute('aria-hidden', 'true');
        b.append(bildP, froh, el('span', '', h.name));
        liste.append(b);
      });
      const u = kern.hilfe && kern.hilfe('spiel', 'start', 0);
      const p = u ? el('p', 'uebersetzung', u.text) : null;
      if (p) { p.lang = u.lang; p.dir = u.dir; }
      setze(feld, el('p', 'ab-auftrag', d.einleitung), p, el('p', 'ab-frage', 'Wer möchten Sie sein?'), liste);
    }
    function beginne() {
      z = neuerStand();
      kopf.hidden = buehne.hidden = false;
      personen.forEach(p => { [p.x, p.y] = p.startPlatz; p.blick = p.blickStart || p.blick; });
      herzen = [];
      zeigeAuftrag();
      cv.focus({ preventScroll: true });
      zeigeAlles();
    }

    spiel.append(kopf, buehne, feld);
    spiel.hidden = false;
    waehle();
    addEventListener('resize', () => { if (z && z.modus !== 'ende') { groesse(); weiter(); } });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(e => { sichtbar = e[e.length - 1].isIntersecting; if (sichtbar) weiter(); }, { rootMargin: '80px' }).observe(box);
    }
    // another help language was chosen: only screens without a running answer are redrawn
    document.addEventListener('hilfe-sprache', () => {
      if (!z) waehle();
      else if (z.modus === 'laufen') zeigeAuftrag();
      else if (z.modus === 'ende') zeigeEnde();
    });
  }

  document.querySelectorAll('.abenteuer').forEach(starte);
})();
