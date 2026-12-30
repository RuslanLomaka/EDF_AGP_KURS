// ```abenteuer: a small role-playing game. The learner picks a character, walks through one or more places (click, tap or
// arrow keys), talks to people and plays small tasks; every answer shows a reaction and explains the rule behind it. The
// content (places, people, scenes) comes from the block in the article, see abenteuer_html in build.py; the pictures come from
// abenteuer-bilder.js, the tasks other than talking from abenteuer-spiele.js. Nothing is stored: a reload starts again.
(function () {
  'use strict';
  const bilder = window.abenteuerBilder;
  if (!bilder) return;
  const { T, flaeche, figur, portrait, handyBild, maleWelt, draussen, ding, tier, fahrzeug } = bilder;
  const DUNKEL = '#241c33';
  const kern = window.kurs || {};
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)');
  const el = (tag, klasse, text) => {
    const e = document.createElement(tag);
    if (klasse) e.className = klasse;
    if (text !== undefined && text !== null) e.append(...String(text).split('**').map((teil, i) => (i % 2 ? el('strong', '', teil) : teil)));  // **important** as in the lessons
    return e;
  };
  const knopf = (klasse, text, klick) => {
    const b = el('button', klasse, text);
    b.type = 'button';
    b.addEventListener('click', klick);
    return b;
  };
  const spiele = window.abenteuerSpiele || {};
  const klang = window.abenteuerTon;
  const ton = (name, hoehe) => { if (klang) klang.spiele(name, hoehe); };

  // ------------------------------------------------------------------ one game
  function starte(box) {
    let d;
    try { d = JSON.parse(box.dataset.abenteuer); } catch (e) { return; }
    const spiel = box.querySelector('.ab-spiel');
    if (!spiel || !kern.wegSuche) return;
    const alleLeute = d.personen.map(p => ({ ...p, x: p.steht[0], y: p.steht[1], startPlatz: p.steht, startOrt: p.ort, blick: p.blick || 'unten', blickStart: p.blick || 'unten' }));
    const person = id => alleLeute.find(p => p.id === id);
    const szenen = new Map(d.szenen.map(s => [s.id, s]));
    const maxPunkte = d.punkte_max;
    const STUFEN = d.stufen;

    let held = null, z = null, bildLaeuft = 0, sichtbar = true, zeiger = null, tropfen = [], herzen = [];
    // the place we are in: its map, its picture, the people and things there
    let ort = null, karte, hoehe, breite, welt, aussen, personen = [];
    const gemalt = new Map();
    const ortVon = s => d.orte.find(o => o.id === (s.ort || person(s.bei).startOrt));
    /** People stand where the scene wants them ("plaetze"), otherwise at their own place. */
    function stelleAuf(s) {
      const hier = ortVon(s);
      alleLeute.forEach(p => {
        const platz = (s.plaetze || {})[p.id];
        p.ort = platz ? hier.id : p.startOrt;
        const [x, y] = platz || p.startPlatz;
        if (hier === ort && x === z.x && y === z.y) return;
        if (hier !== ort) p.blick = p.blickStart;
        [p.x, p.y] = [x, y];
      });
      personen = alleLeute.filter(p => p.ort === hier.id);
    }
    function betrete(neu) {
      ort = neu;
      karte = ort.karte;
      hoehe = karte.length;
      breite = karte[0].length;
      if (!gemalt.has(ort.id)) gemalt.set(ort.id, { welt: maleWelt(ort), aussen: draussen(karte) });
      ({ welt, aussen } = gemalt.get(ort.id));
      [z.x, z.y] = ort.start;
      Object.assign(z, { px: z.x * T, py: z.y * T, weg: [], danach: null, blick: ort.blick || 'rechts', sicher: ort.start, mut: false, licht: 0 });
      tropfen = [];
      herzen = [];
      zeiger = null;
    }
    const neuerStand = () => ({
      x: 0, y: 0, px: 0, py: 0, blick: 'links', weg: [], szene: d.szenen[0].id, modus: 'laufen', punkte: 0, erledigt: 0, saetze: [],
      entdeckt: new Set(), hilfe: {}, gesagt: {}, ergebnis: {}, uhr: d.szenen[0].uhr, licht: 0, sachen: null, eigenesBild: null,
      kraft: { ...held.kraft }, kekse: WUERFEL ? WUERFEL.kekse : 0, beutel: new Set(), gewachsen: new Set(),  // only with dice
    });
    // side quests: undefined (not asked yet) → 'sucht' (the thing lies somewhere) → 'hat' (bring it back) → 'fertig'
    const QUESTS = d.nebenaufgaben || [];
    const WUERFEL = d.wuerfel;  // a game with dice: {kekse, rucksack: {id: {name, bild}}}
    const geholfen = () => QUESTS.filter(q => z.hilfe[q.id] === 'fertig').length;
    const fundeHier = () => QUESTS.filter(q => z.hilfe[q.id] === 'sucht' && q.ort === ort.id);
    const darfGehen = () => z && (z.modus === 'laufen' || z.modus === 'suchen');

    // -------- frame: head line, world, panel
    const kopf = el('div', 'ab-kopf');
    const uhr = el('span', 'ab-uhr'), stufe = el('span', 'ab-stufe'), balken = el('span', 'ab-balken'), fuell = el('i');
    balken.append(fuell);
    const tasche = knopf('ab-zahl', '', () => { if (z.modus !== 'ende') zeigeTasche(); });
    const suche = knopf('ab-zahl', '', () => { if (z.modus !== 'ende') zeigeTasche(); });
    const helfen = knopf('ab-zahl', '', () => { if (z.modus !== 'ende') zeigeTasche(); });
    helfen.hidden = !QUESTS.length;
    const tonKnopf = knopf('ab-zahl ab-ton', '', () => { klang.an = !klang.an; zeigeTon(); ton('ja'); });
    tonKnopf.hidden = !klang || !klang.gibtEs;
    function zeigeTon() {
      const an = klang && klang.an;
      tonKnopf.textContent = an ? '🔊' : '🔇';
      tonKnopf.title = an ? 'Ton ausschalten' : 'Ton einschalten';
      tonKnopf.setAttribute('aria-label', tonKnopf.title);
    }
    zeigeTon();
    kopf.append(uhr, stufe, balken, tasche, suche, helfen, tonKnopf);
    const buehne = el('div', 'ab-buehne');
    const cv = el('canvas', 'ab-welt');
    cv.tabIndex = 0;
    cv.setAttribute('role', 'img');
    const schild = el('span', 'ab-schild');
    schild.hidden = true;
    const ortSchild = el('span', 'ab-ort');  // chapter and name of the place
    ortSchild.hidden = d.orte.length < 2;
    const vorhang = el('div', 'ab-vorhang');  // title of a new chapter over the picture
    vorhang.hidden = true;
    buehne.append(cv, schild, ortSchild, vorhang);
    const feld = el('div', 'ab-feld');
    feld.setAttribute('aria-live', 'polite');
    let g = cv.getContext('2d');

    // -------- on a phone the running game fills the screen: a square picture that never changes its size, the text below
    // it (or beside it, when the phone lies on its side) scrolls by itself. Everywhere else the game stays in the page.
    const handy = matchMedia('(max-width: 40rem), (max-height: 30rem) and (pointer: coarse)');
    const voll = () => box.classList.contains('ab-voll');
    const zu = knopf('ab-zahl ab-zu', '✕', () => history.back());
    zu.title = 'Spiel verlassen';
    zu.setAttribute('aria-label', zu.title);
    kopf.prepend(zu);
    const pause = el('p', 'ab-pause');
    pause.hidden = true;
    pause.append(knopf('ab-knopf', 'Weiterspielen', () => oeffne()));
    function oeffne() {
      if (!handy.matches || voll()) return;
      box.classList.add('ab-voll');
      document.documentElement.classList.add('ab-offen');
      pause.hidden = true;
      history.pushState({ spiel: true }, '');  // the back button of the phone leaves the game, not the lesson
      if (z && ort && z.modus !== 'ende') { groesse(); weiter(); }
    }
    function schliesse() {
      if (!voll()) return;
      box.classList.remove('ab-voll');
      document.documentElement.classList.remove('ab-offen');
      pause.hidden = !z || !handy.matches;
      if (z && z.modus !== 'ende') { groesse(); weiter(); }
      box.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
    addEventListener('popstate', schliesse);
    handy.addEventListener('change', () => { if (!handy.matches && voll()) history.back(); else pause.hidden = !z || voll() || !handy.matches; });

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
    const sicht = { b: 22, h: 13, x: 0, y: 0 };
    function groesse() {
      const w = buehne.clientWidth || 600;
      const schmal = w < 560;
      if (voll()) {
        sicht.b = sicht.h = z && z.zeilen ? 11 : Math.min(10, breite, hoehe);
        const f = Math.max(2, Math.min(6, Math.ceil(w * Math.min(window.devicePixelRatio || 1, 2) / (sicht.b * T))));
        cv.width = cv.height = sicht.b * T * f;
        cv.dataset.f = f;
        kamera(true);
        return;
      }
      const gross = !z || darfGehen() || z.eigenesBild;
      sicht.b = Math.min(breite, schmal ? 11 : 22);
      sicht.h = z && z.zeilen ? (schmal ? z.zeilen[0] : z.zeilen[1]) : Math.min(hoehe, gross ? (schmal ? 10 : 14) : (schmal ? 7 : 10));
      if (!gross && !(z && z.zeilen)) sicht.b = Math.min(sicht.b, Math.round(sicht.h * 2.2));  // a talk in a low place: closer, not a thin strip
      if (!gross && z && !z.zeilen && z.hoch) sicht.h = Math.min(sicht.h, z.hoch);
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
    const hoch = p => (p.aussehen ? figur(p.aussehen, 'unten', 0).height : 26);
    function male(t) {
      const f = +cv.dataset.f;
      g.setTransform(f, 0, 0, f, 0, 0);
      g.imageSmoothingEnabled = false;
      if (z.eigenesBild) { z.eigenesBild(g, t, sicht.b * T, sicht.h * T); return; }  // a task with its own picture
      const ox = Math.round(sicht.x), oy = Math.round(sicht.y);
      g.drawImage(welt, -ox, -oy);
      if (zeiger && darfGehen()) {
        g.fillStyle = 'rgba(255,255,255,0.35)';
        g.fillRect(zeiger[0] * T - ox, zeiger[1] * T - oy, T, T);
      }
      if (z.weg.length) {
        const [zx, zy] = z.weg[z.weg.length - 1];
        g.fillStyle = 'rgba(255,255,255,0.7)';
        g.fillRect(zx * T + 5 - ox, zy * T + 7 - oy, 6, 2);
        g.fillRect(zx * T + 7 - ox, zy * T + 5 - oy, 2, 6);
      }
      const abends = maleAbend(ox, oy);  // evening light falls on the ground and the walls, behind the people
      const alle = personen.filter(p => p.aussehen).map(p => ({ y: p.y * T, zeichne: () => {
        const wippt = !ruhig.matches && Math.floor(t / 600 + p.x) % 4 === 0 ? 1 : 0;
        schattenFleck(p.x * T - ox, p.y * T - oy);
        const bild = figur(p.aussehen, p.blick, 0);
        if (p.aussehen.klein) g.drawImage(bild, p.x * T + 1 - ox, p.y * T - 3 - oy + wippt, 14, 20);  // a child
        else g.drawImage(bild, p.x * T + 8 - bild.width / 2 - ox, p.y * T + 17 - bild.height - oy + wippt);  // a hat or a dragon needs more room
      } }));
      alle.push({ y: z.py, zeichne: () => {
        const laeuft = z.weg.length || z.zieht;
        schattenFleck(z.px - ox, z.py - oy);
        g.drawImage(figur(held.aussehen, z.blick, laeuft && !ruhig.matches ? [0, 1, 0, 2][Math.floor(t / 110) % 4] : 0), Math.round(z.px) - 1 - ox, Math.round(z.py) - 9 - oy);
      } });
      [...(z.sachen || []).filter(x => !x.weg), ...fundeHier()].forEach((x, i) => alle.push({ y: x.bei[1] * T - 4, zeichne: () => {
        const hub = ruhig.matches ? 0 : Math.round(Math.sin(t / 320 + i * 1.7) * 1.5);
        schattenFleck(x.bei[0] * T - ox, x.bei[1] * T - oy);
        g.drawImage(ding(x.bild), x.bei[0] * T + 1 - ox, x.bei[1] * T - oy + hub);
      } }));
      ort.tiere.forEach((a, i) => {
        const [x, y, rechts] = tierPlatz(a, i, t);
        alle.push({ y, zeichne: () => {
          const bild = tier(a.art, rechts, Math.floor(t / (a.art === 'mammut' ? 420 : 160)) % 2);
          g.drawImage(bild, Math.round(x) + 9 - Math.round(bild.width / 2) - 1 - ox, Math.round(y) + 15 - bild.height - oy);
        } });
      });
      fahren(t).forEach(v => alle.push({ y: v.y, zeichne: () => {
        const b = fahrzeug(v.art, v.rechts, Math.floor(t / 130) % 2, v.nr);
        g.drawImage(b, Math.round(v.x) + 8 - b.width / 2 - ox, Math.round(v.y) + 16 - b.height - oy);
      } }));
      alle.sort((a, b) => a.y - b.y);
      if (abends) {  // the figures get a layer of their own: a little darker, never under the glow of a window
        if (ebene.width !== cv.width || ebene.height !== cv.height) ebene = flaeche(cv.width, cv.height);
        const vorne = g;
        g = ebene.getContext('2d');
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, ebene.width, ebene.height);
        g.setTransform(f, 0, 0, f, 0, 0);
        g.imageSmoothingEnabled = false;
        alle.forEach(x => x.zeichne());
        g.globalCompositeOperation = 'source-atop';
        toene(ox, oy, 0.3);
        g.globalCompositeOperation = 'source-over';
        g = vorne;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.drawImage(ebene, 0, 0);
        g.setTransform(f, 0, 0, f, 0, 0);
      } else alle.forEach(x => x.zeichne());
      // undiscovered things sparkle now and then
      d.entdeckungen.forEach((e, i) => {
        if (e.ort !== ort.id || z.entdeckt.has(i) || ruhig.matches) return;
        const phase = (t / 1000 + i * 0.7) % 3.2;
        if (phase > 0.5) return;
        const X = e.bei[0] * T + 11 - ox, Y = e.bei[1] * T + 2 - oy;
        g.fillStyle = '#fff6c9';
        g.fillRect(X - 2, Y, 5, 1);
        g.fillRect(X, Y - 2, 1, 5);
      });
      if (darfGehen()) personen.forEach(p => {  // somebody needs help or waits for the thing we carry
        const q = QUESTS.find(x => (x.von === p.id && !z.hilfe[x.id]) || (x.an === p.id && z.hilfe[x.id] === 'hat'));
        if (!q || szenen.get(z.szene).bei === p.id) return;
        const X = p.x * T + 4 - ox, Y = p.y * T - (p.aussehen.klein ? 14 : hoch(p) - 6) - oy;
        g.fillStyle = DUNKEL; g.fillRect(X - 1, Y - 1, 10, 11);
        g.fillStyle = z.hilfe[q.id] ? '#7be495' : '#8fd0ff'; g.fillRect(X, Y, 8, 9);
        g.fillStyle = DUNKEL; [[2, 1, 4, 1], [5, 2, 1, 2], [3, 4, 2, 1], [3, 5, 1, 1], [3, 7, 1, 1]].forEach(([x, y, b, hh]) => g.fillRect(X + x, Y + y, b, hh));
      });
      const s = szenen.get(z.szene);
      if (s && z.modus === 'laufen') {  // the marker over the next person
        const p = person(s.bei), hub = ruhig.matches ? 0 : Math.round(Math.sin(t / 200) * 2);
        const X = p.x * T + 5 - ox, Y = p.y * T - hoch(p) + 3 - oy + hub;
        g.fillStyle = DUNKEL;
        g.fillRect(X - 2, Y - 1, 10, 13);
        g.fillStyle = '#ffd34d';
        g.fillRect(X - 1, Y, 8, 11);
        g.fillStyle = DUNKEL;
        g.fillRect(X + 2, Y + 2, 2, 5);
        g.fillRect(X + 2, Y + 8, 2, 2);
      }
      maleDunkel(ox, oy);
      maleWetter(t, ox, oy);
      herzen = herzen.filter(h => t - h.t < 1400);
      herzen.forEach(h => {
        const a = (t - h.t) / 1400, X = Math.round(h.x - ox), Y = Math.round(h.y - oy - a * 14);
        g.globalAlpha = 1 - a * a;
        g.fillStyle = '#db2777';
        [[1, 0, 2, 1], [5, 0, 2, 1], [0, 1, 8, 3], [1, 4, 6, 1], [2, 5, 4, 1], [3, 6, 2, 1]].forEach(([x, y, b, hh]) => g.fillRect(X + x, Y + y, b, hh));
        g.globalAlpha = 1;
      });
    }
    let ebene = flaeche(1, 1);
    const lichtArt = () => (szenen.get(z.szene).abend ? 'abend' : ort.licht);
    /** The colour of the evening, tile by tile: blue outside, almost nothing inside. */
    function toene(ox, oy, stark) {
      aussen.forEach((zeile, y) => zeile.forEach((frei, x) => {
        g.fillStyle = frei ? 'rgba(20,18,70,' + stark + ')' : 'rgba(60,40,90,0.13)';
        g.fillRect(x * T - ox, y * T - oy, T, T);
      }));
    }
    /** Evening and night outside with glowing lamps and windows. Returns whether it is evening or night. */
    function maleAbend(ox, oy) {
      const art = lichtArt();
      if (art !== 'abend' && art !== 'nacht') return false;
      toene(ox, oy, art === 'nacht' ? 0.6 : 0.5);
      karte.forEach((zeile, y) => [...zeile].forEach((c, x) => {
        if (c === 'f') { g.fillStyle = 'rgba(255,224,130,0.75)'; g.fillRect(x * T + 3 - ox, y * T + 2 - oy, 4, 9); g.fillRect(x * T + 9 - ox, y * T + 2 - oy, 4, 9); }
        if (c === 'Σ') schein(x * T + 8 - ox, y * T - 11 - oy, 34, 0.8);
        if (c === 'L') schein(x * T + 8 - ox, y * T - 6 - oy, 30, 0.75);
        if (c === '+') schein(x * T + 8 - ox, y * T + 4 - oy, 44 + Math.sin(performance.now() / 130 + x) * 3, 0.7);  // campfire
        if (c === 'f') schein(x * T + 8 - ox, y * T + 14 - oy, 20, 0.35);
        if (c === 'I') schein(x * T + 8 - ox, y * T + 6 - oy, 34 + Math.sin(performance.now() / 130 + x) * 2, 0.6);
      }));
      return true;
    }
    /** "dunkel" is a dark room with a small light around us. */
    function maleDunkel(ox, oy) {
      if (lichtArt() === 'dunkel' && z.licht < 1) {
        const c = nebel.width === sicht.b * T && nebel.height === sicht.h * T ? nebel : (nebel = flaeche(sicht.b * T, sicht.h * T)), n = c.getContext('2d');
        n.globalCompositeOperation = 'source-over';
        n.clearRect(0, 0, c.width, c.height);
        n.fillStyle = 'rgba(10,9,28,' + (0.93 * (1 - z.licht)) + ')';
        n.fillRect(0, 0, c.width, c.height);
        n.globalCompositeOperation = 'destination-out';
        const loch = (X, Y, radius, a) => {
          const v = n.createRadialGradient(X, Y, 4, X, Y, radius);
          v.addColorStop(0, 'rgba(0,0,0,' + a + ')');
          v.addColorStop(1, 'rgba(0,0,0,0)');
          n.fillStyle = v;
          n.fillRect(X - radius, Y - radius, radius * 2, radius * 2);
        };
        loch(z.px + 8 - ox, z.py + 2 - oy, 52, 1);
        const p = person(szenen.get(z.szene).bei);
        if (p.ort === ort.id) loch(p.x * T + 8 - ox, p.y * T - oy, 26, 0.7);  // somebody holds a torch
        g.drawImage(c, 0, 0);
      }
    }
    let nebel = flaeche(1, 1);
    function schein(X, Y, radius, a) {
      const v = g.createRadialGradient(X, Y, 2, X, Y, radius);
      v.addColorStop(0, 'rgba(255,232,160,' + a + ')');
      v.addColorStop(1, 'rgba(255,232,160,0)');
      g.fillStyle = v;
      g.fillRect(X - radius, Y - radius, radius * 2, radius * 2);
    }
    /** Rain, snow, leaves or bubbles (they rise), only outdoors. */
    function maleWetter(t, ox, oy) {
      const w = ort.wetter;
      if (ruhig.matches || w === 'keins') return;
      const flaecheB = breite * T, flaecheH = hoehe * T, menge = Math.min(90, Math.round(breite * hoehe / (w === 'laub' || w === 'blasen' || w === 'konfetti' ? 16 : 5)));
      while (tropfen.length < menge) tropfen.push({ x: Math.random() * flaecheB, y: Math.random() * flaecheH, v: Math.random() });
      tropfen.forEach((r, i) => {
        r.y += w === 'regen' ? 2.6 + r.v : (w === 'blasen' ? -1 : 1) * (0.28 + r.v * 0.3);
        r.x -= w === 'regen' ? 0.4 : Math.sin(t / 700 + r.v * 40) * (w === 'laub' || w === 'konfetti' ? 0.6 : 0.2);
        if (r.y < -4) r.y = flaecheH;
        if (r.y > flaecheH || r.x < 0 || r.x >= flaecheB) { r.y = r.y > flaecheH ? -4 : r.y; r.x = Math.random() * flaecheB; }
        const reihe = aussen[Math.max(0, Math.floor(r.y / T))];
        if (!reihe || !reihe[Math.floor(r.x / T)]) return;
        g.fillStyle = w === 'regen' ? 'rgba(214,235,255,0.75)' : w === 'blasen' ? 'rgba(255,255,255,0.7)' : w === 'schnee' ? 'rgba(255,255,255,0.95)' : w === 'konfetti' ? ['#d92d20', '#ffd34d', '#2563eb', '#15803d', '#ec6ba6'][i % 5] : ['#d9741f', '#b4481c', '#f2a93b'][i % 3];
        g.fillRect(Math.round(r.x - ox), Math.round(r.y - oy), ['laub', 'blasen', 'konfetti'].includes(w) ? 2 : 1, w === 'regen' ? 3 : w === 'blasen' ? 2 : 1);
      });
    }
    /** Animals walk to and fro between "von" and "bis". */
    function tierPlatz(a, i, t) {
      const [x1, y1] = a.von, [x2, y2] = a.bis, weit = Math.max(1, Math.abs(x2 - x1) + Math.abs(y2 - y1));
      const zeit = ruhig.matches ? 0.3 : (t / 1000 / weit * 1.4 + i * 0.37) % 2, f = zeit > 1 ? 2 - zeit : zeit;
      return [(x1 + (x2 - x1) * f) * T, (y1 + (y2 - y1) * f) * T, (x2 > x1) === zeit < 1];
    }
    /** Bicycles and cars on their lanes: [{x, y, art, rechts, nr}] in game pixels. None when less motion is wanted. */
    function fahren(t) {
      if (ruhig.matches) return [];
      return ort.verkehr.flatMap((v, i) => {
        const strecke = breite * T + 80, n = Math.max(1, Math.round(strecke / (v.abstand * T)));
        return Array.from({ length: n }, (_, k) => {
          const weg = (t / 1000 * v.tempo * T + k * strecke / n + i * 90) % strecke - 40, rechts = v.richtung === 'rechts';
          return { x: rechts ? weg : breite * T - weg, y: v.reihe * T, art: v.art, rechts, nr: k + i * 2 };
        });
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
      if (z.licht > 0 && z.licht < 1) z.licht = Math.min(1, z.licht + dt / 900);
      bewege(dt);
      stossen(t);
      kamera(false);
      male(t);
      beschrifte();
      weiter();
    }
    function weiter() { if (!bildLaeuft && sichtbar && z && z.modus !== 'ende') bildLaeuft = requestAnimationFrame(bild); }

    /** Name label: over the thing under the mouse, otherwise over the next person. */
    function beschrifte() {
      let ziel = null, text = '';
      if (darfGehen()) {
        const was = zeiger && dingAn(zeiger[0], zeiger[1]);
        const s = szenen.get(z.szene);
        if (was) { ziel = was.ort; text = was.name; }
        else if (s && z.modus === 'laufen') { const p = person(s.bei); ziel = [p.x, p.y]; text = p.name; }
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
      const vieh = ort.tiere.find((a, i) => { if (!a.text) return false; const [X, Y] = tierPlatz(a, i, performance.now()); return Math.abs(X / T - x) < 0.9 && Math.abs(Y / T - y) < 0.9; });
      if (vieh) return { ort: [x, y], name: vieh.name, vieh };
      const sache = (z.sachen || []).find(q => !q.weg && q.bei[0] === x && q.bei[1] === y);
      if (sache) return { ort: sache.bei, name: sache.name, sache };
      const fund = fundeHier().find(q => q.bei[0] === x && q.bei[1] === y);
      if (fund) return { ort: fund.bei, name: fund.ding, sache: fund };
      const i = d.entdeckungen.findIndex(e => e.ort === ort.id && e.bei[0] === x && e.bei[1] === y);
      if (i >= 0) return { ort: d.entdeckungen[i].bei, name: d.entdeckungen[i].name, entdeckung: i };
      return null;
    }
    function gehe(x, y, danach) {
      const weg = kern.wegSuche(frei, [z.x, z.y], [x, y], breite, hoehe);
      if (!weg) return false;
      z.weg = weg;
      z.danach = danach || null;
      z.ziel = [x, y];
      // on foot into traffic: the first way ends at the edge, the next order means "now"
      z.mut = ruhig.matches || (weg.length > 0 && spur(weg[0][0], weg[0][1]));
      if (!weg.length) angekommen();
      else if (ruhig.matches) {  // no walking animation: be there at once
        [z.x, z.y] = weg[weg.length - 1];
        z.px = z.x * T;
        z.py = z.y * T;
        z.weg = [];
        angekommen();
      }
      weiter();
      return true;
    }
    function angekommen() {
      const f = z.danach, sache = z.modus === 'suchen' && (z.sachen || []).find(q => !q.weg && q.bei[0] === z.x && q.bei[1] === z.y);
      const fund = fundeHier().find(q => q.bei[0] === z.x && q.bei[1] === z.y);
      z.danach = null;
      if (sache) z.gefunden(sache); else if (fund) zeigeFund(fund); else if (f) f();
    }
    const spur = (x, y) => !ruhig.matches && ort.verkehr.some(v => v.reihe === y) && karte[y][x] !== undefined;
    /** Standing at the edge of a lane: one button starts the walk to the other side. */
    function amRand() {
      const ziel = z.ziel, danach = z.danach;
      z.weg = [];
      z.danach = null;
      feld.querySelectorAll('.ab-rand').forEach(e => e.remove());
      const k = el('div', 'ab-rand');
      k.append(el('p', 'ab-urteil', ort.warnung), knopf('ab-knopf', 'Jetzt losgehen!', () => { k.remove(); gehe(ziel[0], ziel[1], danach); cv.focus({ preventScroll: true }); }));
      feld.prepend(k);
    }
    /** Hit by a bicycle: back to the edge, nothing is lost. */
    function stossen(t) {
      if (!darfGehen() || !spur(z.x, Math.round(z.py / T))) return;
      const v = fahren(t).find(q => Math.abs(q.y - z.py) < 9 && Math.abs(q.x - z.px) < (q.art === 'auto' ? 20 : 13));
      if (!v) return;
      const ziel = z.ziel, danach = z.danach;
      [z.x, z.y] = z.sicher;
      Object.assign(z, { px: z.x * T, py: z.y * T, weg: [], danach: null, mut: false, stoesse: (z.stoesse || 0) + 1 });
      ton('klingel');
      feld.querySelectorAll('.ab-rand').forEach(e => e.remove());
      const k = el('div', 'ab-rand ab-stoss');
      k.append(el('p', 'ab-urteil', ort.klingeln[(z.stoesse - 1) % ort.klingeln.length]));
      if (ziel) k.append(knopf('ab-knopf', 'Jetzt losgehen!', () => { k.remove(); gehe(ziel[0], ziel[1], danach); }));
      feld.prepend(k);
    }
    function bewege(dt) {
      if (!z.weg.length) return;
      const [nx, ny] = z.weg[0], s = dt * 0.105;
      if (!z.mut && spur(nx, ny) && !spur(z.x, z.y) && z.px === z.x * T && z.py === z.y * T) { amRand(); return; }
      const dx = nx * T - z.px, dy = ny * T - z.py;
      z.blick = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'links' : 'rechts') : (dy < 0 ? 'oben' : 'unten');
      if (Math.abs(dx) <= s && Math.abs(dy) <= s) {
        z.px = nx * T;
        z.py = ny * T;
        z.x = nx;
        z.y = ny;
        z.weg.shift();
        if ((nx + ny) % 2) ton('schritt');
        if (!spur(nx, ny)) { if (z.sicher[1] !== ny) feld.querySelectorAll('.ab-rand').forEach(e => e.remove()); z.sicher = [nx, ny]; if (z.weg.length) z.mut = false; }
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
      const treff = s.bei === p.id && s.treff ? s.treff : p.treff;
      gehe(treff[0], treff[1], () => {
        const blick = dreheZu([p.x, p.y]);
        if (p.aussehen) p.blick = blick;
        if (s.bei === p.id && z.modus === 'laufen') zeigeSzene(s); else zeigeNebenbei(p);
      });
    }
    function zurEntdeckung(i) {
      const [x, y] = d.entdeckungen[i].bei;
      const wege = [[x, y + 1], [x - 1, y], [x + 1, y], [x, y - 1]].filter(([a, b]) => frei(a, b))
        .map(o => [o, kern.wegSuche(frei, [z.x, z.y], o, breite, hoehe)]).filter(w => w[1]).sort((a, b) => a[1].length - b[1].length);
      if (!wege.length) return;
      gehe(wege[0][0][0], wege[0][0][1], () => { dreheZu([x, y]); zeigeEntdeckung(i); });
    }
    const hin = was => (was.vieh ? zeigeVieh(was.vieh) : was.person ? zurPerson(was.person) : was.sache ? gehe(was.ort[0], was.ort[1]) : zurEntdeckung(was.entdeckung));
    const kachel = e => {
      const r = cv.getBoundingClientRect();
      return [Math.floor((sicht.x + (e.clientX - r.left) / r.width * sicht.b * T) / T), Math.floor((sicht.y + (e.clientY - r.top) / r.height * sicht.h * T) / T)];
    };
    cv.addEventListener('click', e => {
      if (!darfGehen()) return;
      const [x, y] = kachel(e);
      const was = dingAn(x, y);
      if (was) return hin(was);
      if (frei(x, y)) return gehe(x, y);
      // next to a small target on a phone: take the closest person or thing around the finger
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const n = dingAn(x + dx, y + dy);
        if (n) return hin(n);
      }
      return undefined;
    });
    cv.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || !darfGehen()) { zeiger = null; return; }
      const [x, y] = kachel(e);
      zeiger = frei(x, y) || dingAn(x, y) ? [x, y] : null;
      cv.style.cursor = zeiger ? 'pointer' : 'default';
    });
    cv.addEventListener('pointerleave', () => { zeiger = null; });
    cv.addEventListener('keydown', e => {
      const r = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!r && e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      if (!darfGehen() || z.weg.length > 1) return;
      if (!r) {  // Enter: talk to whoever is next to us, otherwise go to the next person
        const nah = z.modus === 'laufen' && personen.find(p => Math.abs(p.x - z.x) + Math.abs(p.y - z.y) <= 2 && szenen.get(z.szene).bei === p.id);
        const i = d.entdeckungen.findIndex(x => x.ort === ort.id && Math.abs(x.bei[0] - z.x) + Math.abs(x.bei[1] - z.y) === 1);
        if (nah) zurPerson(nah); else if (i >= 0) zeigeEntdeckung(i); else if (z.modus === 'suchen') z.naechste(); else hingehen();
        return;
      }
      const [vx, vy] = z.weg.length ? z.weg[0] : [z.x, z.y];
      const nx = vx + r[0], ny = vy + r[1];
      if (frei(nx, ny)) {
        if (ruhig.matches) gehe(nx, ny);
        else { z.weg = z.weg.length ? [z.weg[0], [nx, ny]] : [[nx, ny]]; z.danach = null; z.ziel = null; z.mut = true; weiter(); }
      } else z.blick = r[0] < 0 ? 'links' : r[0] > 0 ? 'rechts' : r[1] < 0 ? 'oben' : 'unten';
    });
    const hingehen = () => zurPerson(person(szenen.get(z.szene).bei));

    // -------- the panel under the world
    function zeigeKopf() {
      const st = [...STUFEN].reverse().find(s => z.punkte >= s.ab);
      const nr = STUFEN.indexOf(st), naechste = STUFEN[nr + 1];
      uhr.textContent = z.uhr + ' Uhr';
      stufe.textContent = '';
      stufe.append('Level ' + (nr + 1), el('span', '', ': ' + st.name));
      stufe.title = st.name;
      fuell.style.width = (naechste ? (z.punkte - st.ab) / (naechste.ab - st.ab) * 100 : 100) + '%';
      balken.title = z.punkte + ' von ' + maxPunkte + ' Punkten';
      ortSchild.textContent = (d.orte.indexOf(ort) + 1) + '/' + d.orte.length + ' · ' + ort.titel;
      const zahl = (b, bild, wort, text) => {  // with a third number only the pictures fit next to each other
        b.textContent = bild + ' ';
        b.append(el('span', '', QUESTS.length ? '' : wort + ' '), text);
        b.title = wort + ': ' + text;
        b.setAttribute('aria-label', wort + ': ' + text);
      };
      zahl(tasche, '🎒', 'Sätze', z.saetze.length + '/' + d.saetze_max);
      zahl(suche, '🔍', 'Entdeckt', z.entdeckt.size + '/' + d.entdeckungen.length);
      zahl(helfen, '🤝', 'Geholfen', geholfen() + '/' + QUESTS.length);
      return nr;
    }
    function modus(m) {
      z.modus = m;
      z.hoch = 0;
      box.dataset.modus = m;
      groesse();
      weiter();
    }
    function zeigeAuftrag(zusatz) {
      const s = szenen.get(z.szene);
      modus('laufen');
      zeigeKopf();
      const p = person(s.bei);
      cv.setAttribute('aria-label', 'Spielfeld. Nächstes Ziel: ' + p.name + '. Mit den Pfeiltasten gehen, mit Enter hingehen und sprechen.');
      setze(feld, zusatz, el('p', 'ab-auftrag', ersetze(s.auftrag)), hilfe(s.id, 0),
        knopf('ab-knopf', s.knopf || 'Hingehen: ' + p.name, hingehen),
        el('p', 'ab-tipp', 'Oder klicken Sie auf den Weg: Ihre Figur läuft dorthin. Schauen Sie sich um – manche Dinge haben ein Geheimnis.'));
    }
    function sprecher(p, miene, name) {
      const kopfBild = p.aussehen ? portrait(p.aussehen, miene) : handyBild();
      kopfBild.className = 'ab-portrait';
      kopfBild.setAttribute('aria-hidden', 'true');
      const h = el('p', 'ab-name', name || p.name);
      if (p.rolle) h.append(el('small', '', p.rolle));
      return [kopfBild, h];
    }
    /** Everybody has an own voice, always the same one. */
    const stimme = p => (p.aussehen ? ton('rede', 0.75 + [...p.id].reduce((n, c) => n + c.charCodeAt(0), 0) % 8 / 10 + (p.aussehen.klein ? 0.5 : 0)) : ton('handy'));
    const zeilen = t => ersetze(t).split('\n').filter(x => x.trim()).map(x => el('p', 'ab-text', x));
    function zeigeSzene(s) {
      modus('reden');
      if (s.uhr) z.uhr = s.uhr;
      zeigeKopf();
      const p = person(s.bei);
      stimme(p);
      const [bildP, name] = sprecher(p, 'neutral');
      const rede = el('div', 'ab-rede');
      rede.append(name, ...zeilen(s.text));
      const oben = el('div', 'ab-dialog');
      oben.append(bildP, rede);
      if (s.art) {  // a task instead of a talk
        const steuer = el('p', 'ab-steuer');
        steuer.append(knopf('ab-knopf', 'Los geht’s!', () => { spiele[s.art](s, werkzeug); zeigeAlles(); }),
          knopf('ab-knopf ab-zweit', 'Überspringen', () => folge(s, {})));
        setze(feld, oben, steuer);
        zeigeAlles();
        return;
      }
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
      if (voll()) { feld.scrollTop = 0; return; }
      const leiste = document.querySelector('.schnellnav');
      const oben = 66, unten = innerHeight - 8 - (leiste && getComputedStyle(leiste).bottom === '0px' ? leiste.offsetHeight : 0);
      const o = e => e.getBoundingClientRect().top;
      if (z && z.modus === 'reden' && !z.zeilen) {  // a talk with a long text: the picture gives way, so that the people stay in view
        const platz = Math.floor((unten - oben - (feld.getBoundingClientRect().bottom - buehne.getBoundingClientRect().bottom)) / (buehne.clientWidth / sicht.b));
        const hoch = Math.max(buehne.clientWidth < 560 ? 5 : 8, platz);
        if (hoch < sicht.h) { z.hoch = hoch; groesse(); weiter(); }
      }
      const ende = feld.getBoundingClientRect().bottom;
      if (getComputedStyle(buehne).position === 'sticky') {  // a task on a phone: the picture stays at the top, the text starts right below it
        const klebt = parseFloat(getComputedStyle(buehne).top), text = o(feld.firstElementChild || feld) - klebt - buehne.offsetHeight - 8;
        if (o(buehne) <= klebt + 1 || ende > unten) window.scrollBy({ top: text, behavior: 'instant' });  // at once: the tasks measure right after this
        return;
      }
      if (o(kopf) >= oben && ende <= unten) return;
      let weg = o(feld) - oben;
      if (ende - o(kopf) <= unten - oben) weg = o(kopf) - oben;
      else if (ende - o(buehne) <= unten - oben) weg = o(buehne) - oben;
      else weg = Math.min(weg, ende - unten);
      kern.scrollSeite({ top: scrollY + weg });
    }
    /** Keeps the picture in one place, turn after turn: its top stays under the bar at the top, unless all of it fits anyway. */
    function zeigeBuehne() {
      if (voll()) return;
      const oben = 58, leiste = document.querySelector('.schnellnav');
      const unten = innerHeight - 8 - (leiste && getComputedStyle(leiste).bottom === '0px' ? leiste.offsetHeight : 0);
      const o = buehne.getBoundingClientRect().top;
      if (o < oben - 2 || (o > oben + 2 && feld.getBoundingClientRect().bottom > unten)) kern.scrollSeite({ top: scrollY + o - oben });
    }
    const antworte = (s, i) => werte(s, s.antworten[i], s.antworten[i].text);
    /** Points, reaction and rule after an answer or a task. a: {punkte, wirkung, uhr, weiter}; gesagt: the answer, if it was one. */
    function werte(s, a, gesagt) {
      const p = person(s.bei), punkte = a.punkte, erste = !z.wiederholt;
      modus('reden');
      const vorher = STUFEN.filter(x => z.punkte >= x.ab).length;
      if (erste) z.punkte += punkte;
      else if (punkte === 2 && z.letzte < 2) z.punkte += 1;  // the second try still earns one point
      z.letzte = Math.max(punkte, erste ? 0 : z.letzte);
      z.ergebnis[s.id] = Math.max(punkte, z.ergebnis[s.id] || 0);
      const neuerSatz = punkte === 2 && s.satz && !z.saetze.includes(s.id);
      if (neuerSatz) z.saetze.push(s.id);
      if (a.uhr) z.uhr = a.uhr;
      const nr = zeigeKopf();
      ton(nr + 1 > vorher ? 'aufstieg' : ['nein', 'geht', 'gut'][punkte]);
      if (p.aussehen && p.ort === ort.id) {
        for (let n = 0; n < punkte; n++) herzen.push({ x: p.x * T + 1 + n * 8 - (punkte - 1) * 4, y: p.y * T - 14, t: performance.now() + n * 120 });
      }
      const [bildP, name] = sprecher(p, punkte === 2 ? 'froh' : punkte === 1 ? 'neutral' : 'verwirrt');
      const urteil = (gesagt ? ['Das kommt nicht gut an.', 'Das geht – aber es geht besser.', 'Sehr gut!'] : ['Das war noch nichts.', 'Das geht – aber es geht besser.', 'Sehr gut!'])[punkte];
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
      const teile = [oben, merk];
      if (gesagt) {
        const ich = el('p', 'ab-ich');
        ich.append(el('small', '', 'Ihre Antwort'), ersetze(gesagt));
        teile.unshift(ich);
      }
      if (punkte === 2 && s.gibt && !z.beutel.has(s.gibt)) {
        z.beutel.add(s.gibt);
        teile.push(stueck('Neu in Ihrem Rucksack: ', s.gibt));
      }
      if (neuerSatz) teile.push(satzKarte(s, 'Neuer Satz für Ihre Tasche:'));
      if (STUFEN[nr] && nr + 1 > vorher) teile.push(el('p', 'ab-aufstieg', '⭐ Level ' + (nr + 1) + ': ' + STUFEN[nr].name + '!'));
      const steuer = el('p', 'ab-steuer');
      if (punkte < 2) steuer.append(knopf('ab-knopf', gesagt ? 'Noch einmal antworten' : 'Noch einmal versuchen', () => { z.wiederholt = true; if (s.uhr) z.uhr = s.uhr; zeigeSzene(s); }));
      steuer.append(knopf(punkte < 2 ? 'ab-knopf ab-zweit' : 'ab-knopf', 'Weiter', () => folge(s, a)));
      teile.push(steuer);
      setze(feld, ...teile);
      zeigeAlles();
    }
    const klein = name => {  // one of the small things, enlarged a little
      const c = flaeche(28, 28), cg = c.getContext('2d');
      cg.imageSmoothingEnabled = false;
      cg.drawImage(ding(name), 0, 0, 28, 28);
      c.className = 'ab-werbild';
      c.setAttribute('aria-hidden', 'true');
      return c;
    };
    const stueck = (davor, id) => {
      const e = el('p', 'ab-aufstieg ab-neu');
      e.append(klein(WUERFEL.rucksack[id].bild), el('span', '', davor + WUERFEL.rucksack[id].name));
      return e;
    };
    /** What the tasks in abenteuer-spiele.js may use. */
    const werkzeug = {
      el, knopf, ton, ersetze, hilfe, kern, ruhig, bilder, feld, cv, buehne,
      setze: (...teile) => setze(feld, ...teile),
      stand: () => z,
      person,
      klein,
      rucksack: WUERFEL ? WUERFEL.rucksack : {},
      kasse: d.kasse,
      team: d.team,
      held: () => held,
      modus,
      gehe,
      frei: (x, y) => frei(x, y),
      weit: (x, y) => { const w = kern.wegSuche(frei, [z.x, z.y], [x, y], breite, hoehe); return w ? w.length : Infinity; },
      zeigeAlles,
      zeigeBuehne,
      ueberspringen: s => knopf('ab-knopf ab-zweit', 'Überspringen', () => { aufraeumen(); folge(s, {}); }),
      /** The task is over: fehler → points, then the usual reaction. */
      fertig: (s, punkte) => { aufraeumen(); werte(s, { punkte, wirkung: s.wirkung[punkte], weiter: s.weiter }); },
    };
    function aufraeumen() {
      if (z.ende) z.ende();
      Object.assign(z, { sachen: null, eigenesBild: null, zeilen: null, ende: null, gefunden: null, naechste: null, weg: [], danach: null });
      box.dataset.art = '';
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
      const neu = szenen.get(n), hier = ortVon(neu);
      if (neu.uhr) z.uhr = neu.uhr;
      herzen = [];
      if (hier !== ort) { betrete(hier); stelleAuf(neu); kapitel(); } else stelleAuf(neu);
      zeigeAuftrag();
      zeigeAlles();
    }
    /** The title of a new chapter lies over the picture for a moment. */
    let vorhangUhr = 0;
    function kapitel() {
      if (d.orte.length < 2) return;
      clearTimeout(vorhangUhr);
      ton('kapitel');
      vorhang.textContent = '';
      vorhang.append(el('small', '', 'Kapitel ' + (d.orte.indexOf(ort) + 1) + (ort.wann ? ' · ' + ort.wann : '')), el('strong', '', ort.titel));
      vorhang.hidden = true;
      void vorhang.offsetWidth;  // restart the animation
      vorhang.hidden = false;
      vorhangUhr = setTimeout(() => { vorhang.hidden = true; }, ruhig.matches ? 1200 : 2200);
    }
    function zurueck() { return knopf('ab-knopf', 'Weiterspielen', () => { if (z.sachen) z.weitersuchen(); else zeigeAuftrag(); zeigeAlles(); }); }
    /** Small talk outside a scene: a side quest, or one of the person's own lines in turn. */
    function zeigeNebenbei(p) {
      modus('reden');
      const bringt = QUESTS.find(q => q.an === p.id && z.hilfe[q.id] === 'hat');
      const bittet = !bringt && QUESTS.find(q => q.von === p.id && !z.hilfe[q.id]);
      const wartet = !bringt && !bittet && QUESTS.find(q => q.von === p.id && z.hilfe[q.id] !== 'fertig');
      const eigene = [].concat(p.nebenbei), nr = z.gesagt[p.id] || 0;
      let text = bringt ? bringt.dank : bittet ? bittet.bitte : wartet ? wartet.wartet : eigene[nr % eigene.length];
      if (!bringt && !bittet && !wartet) z.gesagt[p.id] = nr + 1;
      if (bringt) ton('gut'); else stimme(p);
      const [bildP, name] = sprecher(p, bringt ? 'froh' : 'neutral');
      const rede = el('div', 'ab-rede');
      rede.append(name, ...zeilen(text));
      const oben = el('div', 'ab-dialog');
      oben.append(bildP, rede);
      if (bittet) {
        const steuer = el('p', 'ab-steuer');
        steuer.append(knopf('ab-knopf', 'Ich helfe gern!', () => {
          z.hilfe[bittet.id] = bittet.bei ? 'sucht' : 'hat';
          setze(feld, oben, el('p', 'ab-aufstieg', '🤝 Nebenaufgabe: ' + bittet.titel), zurueck());
        }), knopf('ab-knopf ab-zweit', 'Jetzt nicht', () => { zeigeAuftrag(); zeigeAlles(); }));
        setze(feld, oben, steuer);
      } else if (bringt) {
        z.hilfe[bringt.id] = 'fertig';
        zeigeKopf();
        for (let n = 0; n < 3; n++) herzen.push({ x: p.x * T - 7 + n * 8, y: p.y * T - 14, t: performance.now() + n * 120 });
        if (WUERFEL) z.kekse += 1;
        setze(feld, oben, el('p', 'ab-aufstieg', '🤝 Geholfen! ' + bringt.titel), WUERFEL && el('p', 'ab-aufstieg', '🍪 Dafür bekommen Sie einen Keks. Er kauft einen zweiten Wurf.'), zurueck());
      } else setze(feld, oben, zurueck());
      zeigeAlles();
    }
    function zeigeFund(q) {
      z.hilfe[q.id] = 'hat';
      ton('fund');
      modus('reden');
      const k = el('div', 'ab-dialog'), rede = el('div', 'ab-rede'), c = flaeche(70, 70), cg = c.getContext('2d');
      cg.imageSmoothingEnabled = false;
      cg.drawImage(ding(q.bild), 0, 0, 70, 70);
      c.className = 'ab-dingbild';
      c.setAttribute('aria-hidden', 'true');
      rede.append(el('p', 'ab-name', 'Gefunden: ' + q.ding), ...zeilen(q.fund));
      k.append(c, rede);
      setze(feld, k, zurueck());
      zeigeAlles();
    }
    function zeigeVieh(a) {
      z.weg = [];
      modus('reden');
      const k = el('div', 'ab-fund');
      k.append(el('p', 'ab-urteil', a.name), ...zeilen(a.text));
      setze(feld, k, zurueck());
    }
    function zeigeEntdeckung(i) {
      const e = d.entdeckungen[i], neu = !z.entdeckt.has(i);
      z.entdeckt.add(i);
      ton('fund');
      modus('reden');
      zeigeKopf();
      const k = el('div', 'ab-fund');
      k.append(el('p', 'ab-urteil', (neu ? '🔍 Entdeckt: ' : '🔍 ') + e.name), ...zeilen(e.text));
      setze(feld, k, zurueck());
      zeigeAlles();
    }
    function saetzeListe() {
      const l = el('div', 'ab-saetze');
      z.saetze.forEach(id => l.append(satzKarte(szenen.get(id))));
      return l;
    }
    function zeigeTasche() {
      if (!darfGehen()) return;
      modus('reden');
      setze(feld, el('p', 'ab-urteil', '🎒 Ihre Tasche'),
        z.saetze.length ? saetzeListe() : el('p', '', 'Ihre Tasche ist noch leer. Für jede sehr gute Antwort bekommen Sie einen Satz, den Sie im echten Leben benutzen können.'),
        WUERFEL && el('p', '', '🍪 ' + (z.kekse === 1 ? '1 Keks' : z.kekse + ' Kekse') + ' · Rucksack: ' + ([...z.beutel].map(id => WUERFEL.rucksack[id].name).join(', ') || 'noch leer') + ' · Mut ' + z.kraft.mut + ', Geduld ' + z.kraft.geduld + ', Ordnung ' + z.kraft.ordnung),
        el('p', '', 'Entdeckt: ' + (z.entdeckt.size ? [...z.entdeckt].map(i => d.entdeckungen[i].name).join(', ') : 'noch nichts') + '.'),
        ...QUESTS.filter(q => z.hilfe[q.id]).map(q => el('p', '', '🤝 ' + q.titel + (z.hilfe[q.id] === 'fertig' ? ' ✓' : z.hilfe[q.id] === 'hat' ? ': Bringen Sie es zu ' + person(q.an).name + '.' : ': Suchen Sie noch.'))), zurueck());
    }
    function zeigeEnde() {
      const nr = zeigeKopf();
      z.modus = 'ende';
      ton('ende');
      box.dataset.modus = 'ende';
      const fertig = el('div', 'ab-ende');
      const b = portrait(held.aussehen, 'froh');
      b.className = 'ab-portrait';
      const rede = el('div', 'ab-rede');
      rede.append(el('p', 'ab-urteil', d.ende.titel),
        el('p', 'ab-ergebnis', z.punkte + ' von ' + maxPunkte + ' Punkten – Level ' + (nr + 1) + ': ' + STUFEN[nr].name),
        el('p', '', STUFEN[nr].text));
      const oben = el('div', 'ab-dialog');
      oben.append(b, rede);
      fertig.append(oben);
      if (d.ende.enden) {  // one of several endings
        const passt = x => (!x.szene || (z.ergebnis[x.szene] || 0) >= x.punkte) && geholfen() >= (x.geholfen || 0);
        const n = d.ende.enden.findIndex(passt), x = d.ende.enden[n], e = el('div', 'ab-epilog ab-schluss');
        e.append(el('small', '', 'Ende ' + (n + 1) + ' von ' + d.ende.enden.length), el('p', 'ab-urteil', x.titel), ...zeilen(x.text), el('p', 'ab-tipp', x.tipp || ''));
        fertig.append(e);
      }
      if (d.ende.epilog) {  // what became of everybody depends on the answers
        const e = el('div', 'ab-epilog');
        e.append(el('p', 'ab-urteil', d.ende.spaeter));
        d.ende.epilog.forEach(x => {
          const gut = x.aufgaben ? geholfen() >= x.aufgaben : (z.ergebnis[x.szene] || 0) === 2, t = gut ? x.gut : x.sonst;
          if (t) e.append(el('p', gut ? 'ab-gut' : '', ersetze(t)));
        });
        fertig.append(e);
      }
      if (z.saetze.length) fertig.append(el('p', 'ab-urteil', '🎒 Ihre Sätze zum Mitnehmen'), saetzeListe());
      const offen = d.entdeckungen.length - z.entdeckt.size;
      fertig.append(el('p', '', '🔍 ' + (offen ? (offen === 1 ? 'Ein Ding ' + d.ende.ort + ' hat' : offen + ' Dinge ' + d.ende.ort + ' haben') + ' noch ein Geheimnis. Finden Sie es beim nächsten Mal?' : d.ende.alle)));
      const steuer = el('p', 'ab-steuer');
      steuer.append(knopf('ab-knopf', 'Noch einmal spielen', waehle));
      fertig.append(steuer);
      setze(feld, fertig);
      zeigeAlles();
      if (z.punkte >= maxPunkte * 0.75 && window.kursKonfetti) window.kursKonfetti(fertig);
    }

    // -------- start: choose a character
    function waehle() {
      if (voll()) history.back();
      pause.hidden = true;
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
        if (h.kraft) b.append(el('small', 'ab-kraefte', '🦁 Mut ' + h.kraft.mut), el('small', 'ab-kraefte', '🐢 Geduld ' + h.kraft.geduld), el('small', 'ab-kraefte', '📎 Ordnung ' + h.kraft.ordnung));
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
      ort = null;
      oeffne();
      const erste = d.szenen[0], hier = ortVon(erste);
      betrete(hier);
      alleLeute.forEach(p => { p.ort = p.startOrt; [p.x, p.y] = p.startPlatz; p.blick = p.blickStart; });
      stelleAuf(erste);
      kapitel();
      zeigeAuftrag();
      cv.focus({ preventScroll: true });
      zeigeAlles();
    }

    spiel.append(kopf, buehne, feld, pause);
    window.kursSpiel = { sicht: () => ({ b: sicht.b, h: sicht.h, x: sicht.x / T, y: sicht.y / T }), szene: () => z && z.szene };  // for the browser test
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
      else if (z.modus === 'suchen') z.weitersuchen();
      else if (z.modus === 'ende') zeigeEnde();
    });
  }

  document.querySelectorAll('.abenteuer').forEach(starte);
})();
