// The black pen in a game (```abenteuer, scene with "art: schwaerzen"): a letter goes to a computer that explains letters but keeps nothing secret.
// The learner blacks out what is private and leaves what the computer needs, then compares its explanation with the letter and decides what to do next.
// The content is checked in build.py; the rules are tested in schwaerzen.test.js.
(function () {
  'use strict';
  /** Parts of the letter treated wrongly: private and still readable (offen), or needed and blacked out (zuviel). */
  const daneben = (teile, schwarz) => teile.map((q, i) => ({ i, offen: Boolean(q.weg) && !schwarz.includes(i), zuviel: !q.weg && schwarz.includes(i) })).filter(x => x.offen || x.zuviel);
  /** Sentences of the explanation judged wrongly: wrong and not marked, or right and marked. */
  const uebersehen = (antwort, marken) => antwort.map((q, i) => i).filter(i => Boolean(antwort[i].falsch) !== marken.includes(i));
  /** One mistake may happen, with more than three it was guessing. */
  const punkte = fehler => (fehler <= 1 ? 2 : fehler <= 3 ? 1 : 0);
  if (typeof module !== 'undefined') { module.exports = { daneben, uebersehen, punkte }; return; }

  const KULISSE = {
    salon(g, b, h, t, ruhig, m) {
      g.fillStyle = '#bfe3e0'; g.fillRect(0, 0, b, h); g.fillStyle = '#a9d3d0'; for (let y = 0; y < h * 0.8; y += m * 12) g.fillRect(0, y, b, m * 0.7); for (let x = 0; x < b; x += m * 12) g.fillRect(x, 0, m * 0.7, h * 0.8);
      for (let i = 0, x = m * 4; x < b; x += m * 34, i++) { const dreh = ruhig ? 0.6 : t / 300 + i; g.fillStyle = '#ffffff'; g.fillRect(x, h * 0.4, m * 30, h * 0.4); g.fillStyle = '#c4ccd8'; g.fillRect(x, h * 0.4 + m * 7, m * 30, m); g.fillStyle = '#d92d20'; g.fillRect(x + m * 3, h * 0.4 + m * 2, m * 3, m * 3); g.fillStyle = '#5f6b80'; g.beginPath(); g.arc(x + m * 15, h * 0.63, m * 11, 0, 7); g.fill(); g.fillStyle = '#8fd0ff'; g.beginPath(); g.arc(x + m * 15, h * 0.63, m * 9, 0, 7); g.fill(); g.fillStyle = ['#ec6ba6', '#ffd34d', '#22c55e', '#7c3aed'][i % 4]; g.fillRect(x + m * 13 + Math.cos(dreh) * m * 4, h * 0.63 + Math.sin(dreh) * m * 4 - m * 2, m * 6, m * 5); }
      g.fillStyle = '#7f8ba3'; g.fillRect(0, h * 0.8, b, h); g.fillStyle = '#94a0b7'; for (let x = 0; x < b; x += m * 24) g.fillRect(x, h * 0.8, m * 12, h);
    },
    keller(g, b, h, t, ruhig, m) {
      g.fillStyle = '#3a4258'; g.fillRect(0, 0, b, h); g.fillStyle = '#2f364a'; for (let y = 0, r = 0; y < h * 0.82; y += m * 9, r++) { g.fillRect(0, y, b, m); for (let x = (r % 2) * m * 10; x < b; x += m * 20) g.fillRect(x, y, m, m * 9); }
      g.fillStyle = '#a5622c'; g.fillRect(0, h * 0.09, b, m * 4); g.fillStyle = '#d08a4c'; g.fillRect(0, h * 0.09, b, m); g.fillStyle = '#7b4a2a'; for (let x = m * 20; x < b; x += m * 60) g.fillRect(x, h * 0.09 - m, m * 4, m * 6);
      g.fillStyle = '#e8dcc0'; g.fillRect(b * 0.24, h * 0.2, m * 44, m * 30); g.fillStyle = '#9db68c'; g.fillRect(b * 0.24 + m * 3, h * 0.2 + m * 4, m * 17, m * 13); g.fillRect(b * 0.24 + m * 24, h * 0.2 + m * 10, m * 15, m * 15); g.fillStyle = '#d92d20'; [[8, 9], [30, 15], [35, 22], [15, 24]].forEach(([x, y]) => g.fillRect(b * 0.24 + m * x, h * 0.2 + m * y, m * 2, m * 2));
      g.fillStyle = 'rgba(255,226,150,0.16)'; g.beginPath(); g.moveTo(b * 0.5, 0); g.lineTo(b * 0.86, h); g.lineTo(b * 0.14, h); g.fill();
      g.fillStyle = '#565d70'; g.fillRect(0, h * 0.82, b, h);
    },
    dach(g, b, h, t, ruhig, m) {
      g.fillStyle = '#161f45'; g.fillRect(0, 0, b, h); for (let i = 0; i < 46; i++) { g.fillStyle = !ruhig && (Math.floor(t / 420) + i) % 9 === 0 ? '#fff6d6' : '#8d99d6'; g.fillRect((i * 89) % b, (i * 47) % (h * 0.55), m, m); }
      g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(b * 0.27, h * 0.2, m * 12, 0, 7); g.fill(); g.fillStyle = '#e6d594'; g.fillRect(b * 0.27 - m * 5, h * 0.2 - m * 3, m * 4, m * 3); g.fillRect(b * 0.27 + m * 2, h * 0.2 + m * 3, m * 3, m * 2);
      for (let i = 0, x = 0; x < b; i++) { const q = m * (18 + (i * 7) % 15), hh = h * (0.18 + ((i * 5) % 7) * 0.03); g.fillStyle = i % 2 ? '#232c56' : '#2b3565'; g.fillRect(x, h * 0.8 - hh, q, hh); g.fillStyle = '#ffd97a'; for (let k = 0; k < 4; k++) if ((i + k) % 3) g.fillRect(x + m * (3 + (k % 2) * 7), h * 0.8 - hh + m * (5 + Math.floor(k / 2) * 9), m * 3, m * 4); x += q; }
      g.fillStyle = '#4a4f63'; g.fillRect(0, h * 0.8, b, h); g.fillStyle = '#6a7087'; g.fillRect(0, h * 0.8, b, m * 3);
    },
  };

  /** schwaerzen: kulisse, wer (id in team), rechner (id in team), auftakt, bitte, teile [{text, weg, grund}], frage, antwort [{text, falsch, grund}],
   *  dann {frage, wege: [three, the right one first], darum}, fertig */
  window.abenteuerSpiele.schwaerzen = (s, w) => {
    const z = w.stand(), kunde = w.team[s.wer], rechner = w.team[s.rechner], schwarz = new Set();
    let fehler = 0, lage = 'zu', seit = performance.now();
    w.buehne.closest('.abenteuer').dataset.art = 'schwaerzen';
    z.zeilen = [6, 8];
    z.eigenesBild = (g, t, b, h) => {
      const ruhig = w.ruhig.matches, m = Math.max(1, h / 130), k = h * 0.72 / 50, an = ruhig ? 1 : Math.min(1, (t - seit) / 700);
      KULISSE[s.kulisse](g, b, h, t, ruhig, m);
      g.imageSmoothingEnabled = false;
      const froh = lage === 'gut', person = (aussehen, x, spiegel) => {
        const bild = w.bilder.pose(aussehen, { blick: 'an', gesicht: froh ? 'laecheln' : 'ernst', haende: lage === 'stift' ? 'offen' : 'tasche', haltung: 'aufrecht' });
        g.save(); g.translate(x, h * 0.99); if (spiegel) g.scale(-1, 1); g.drawImage(bild, 0, -52 * k, bild.width * k, bild.height * k); g.restore();
      };
      person(w.held().aussehen, b * 0.01, false);
      if (!kunde.aussehen.wesen) person(kunde.aussehen, b * 0.17, false);
      // the computer on the right, as high as the picture; it trembles while it thinks
      const bild = w.bilder.figur(rechner.aussehen, 'links', ruhig || lage !== 'denkt' ? 0 : Math.floor(t / 160) % 2), q = Math.min(h * 0.84 / bild.height, b * 0.3 / bild.width), zittert = lage === 'denkt' && !ruhig ? Math.sin(t / 45) * m * 0.7 : 0;
      g.drawImage(bild, b * 0.985 - bild.width * q + zittert, h * 0.97 - bild.height * q, bild.width * q, bild.height * q);
      if (lage === 'zu') return;
      // the letter: grey lines, black bars; when the computer has it, it slides to the right
      const B = m * 54, H = h * 0.84, X = b * 0.52 - B / 2 + (lage === 'denkt' || froh ? m * 6 * an : 0), Y = h * 0.07, zeile = m * 7.6;
      g.fillStyle = 'rgba(20,16,40,0.35)'; g.fillRect(X + m * 2, Y + m * 2, B, H); g.fillStyle = '#fffdf6'; g.fillRect(X, Y, B, H); g.fillStyle = '#c9d2de'; g.fillRect(X + m * 4, Y + m * 4, m * 11, m * 5); g.fillStyle = '#6d7fa3'; g.fillRect(X + m * 17, Y + m * 5, m * 16, m * 2);
      let x = X + m * 4, y = Y + m * 14;
      s.teile.forEach((teil, i) => {
        let rest = Math.max(m * 8, teil.text.length * m * 1.35);
        const zu = schwarz.has(i);
        while (rest > 0.5 && y < Y + H - m * 6) {
          const br = Math.min(rest, X + B - m * 4 - x);
          g.fillStyle = zu ? '#14111f' : '#a7afbf'; g.fillRect(x, zu ? y - m * 1.2 : y, br, zu ? m * 5 : m * 2.4);
          rest -= br; x += br + m * 2;
          if (x > X + B - m * 9) { x = X + m * 4; y += zeile; }
        }
      });
      if (lage === 'pech') for (let i = 0; i < 9; i++) {  // what was not black flies out into the world on small slips
        const p = ruhig ? 0.25 + (i % 4) * 0.17 : (t / 1700 + i * 0.23) % 1, zx = b * 0.8 - p * b * (0.2 + (i % 5) * 0.15), zy = h * 0.4 - Math.sin(p * Math.PI) * h * (0.2 + (i % 3) * 0.08) + p * h * 0.3;
        g.fillStyle = '#ffffff'; g.fillRect(zx, zy, m * 11, m * 7); g.fillStyle = '#d92d20'; g.fillRect(zx + m, zy + m * 2, m * 8, m); g.fillRect(zx + m, zy + m * 4, m * 5, m);
      }
      if (lage === 'denkt') for (let i = 0; i < 5; i++) { const p = ruhig ? i / 5 : (t / 900 + i / 5) % 1; g.fillStyle = `rgba(124,240,192,${1 - p})`; g.fillRect(b * (0.7 + (i % 3) * 0.09), h * (0.2 - p * 0.18), m * 3, m * 3); }
      if (froh) for (let i = 0; i < 9; i++) { const p = ruhig ? 0.3 : (t / 1300 + i * 0.21) % 1, a = i * 0.7 + 0.4; g.fillStyle = ['#ffd34d', '#7cf0c0', '#ec6ba6'][i % 3]; g.fillRect(b * 0.55 + Math.cos(a) * p * b * 0.24, h * 0.4 - Math.abs(Math.sin(a)) * p * h * 0.36, m * 3, m * 3); }
    };
    const zeige = neu => { lage = neu; seit = performance.now(); };
    const steuer = (klasse, text, tun, ...mehr) => { const e = w.el('p', 'ab-steuer'); e.append(w.knopf('ab-knopf ' + klasse, text, tun), ...mehr); return e; };
    const kasten = (ok, vorne, text) => { const e = w.el('div', 'ab-antwortkasten ' + (ok ? 'gut' : 'falsch')); e.append(w.el('strong', '', (ok ? '✓ ' : '✗ ') + vorne + ' '), w.ersetze(text)); return e; };
    const rede = (wer, text, miene) => { const e = w.el('div', 'ab-dialog'), r = w.el('div', 'ab-rede'), bild = w.bilder.portrait(wer.aussehen, miene), name = w.el('p', 'ab-name', wer.name); bild.className = 'ab-portrait'; bild.setAttribute('aria-hidden', 'true'); name.append(w.el('small', '', wer.rolle)); r.append(name, w.el('p', 'ab-text', w.ersetze(text))); e.append(bild, r); return e; };
    const zeile = (falsch, vorne, text, grund) => { const li = w.el('li', falsch ? 'falsch' : ''); li.append(w.el('strong', '', (falsch ? '✗ ' : '✓ ') + vorne + ': '), '„' + text.replace(/[.,:]$/, '') + '“ – ', w.ersetze(grund)); return li; };
    /** Texts to switch on and off. menge holds the numbers of those that are on. */
    const schalter = (e, liste, menge, klasse) => {
      liste.forEach((q, i) => {
        const k = w.knopf('ab-stellung ' + klasse + '-' + i, q.text, () => { if (!menge.delete(i)) menge.add(i); k.setAttribute('aria-pressed', String(menge.has(i))); w.ton('tick'); });
        k.setAttribute('aria-pressed', String(menge.has(i))); e.append(k, ' ');
      });
      return e;
    };

    function schwaerzen() {
      zeige('stift');
      w.setze(rede(kunde, s.bitte, 'froh'), w.el('p', 'ab-frage', 'Was muss schwarz werden? Tippen Sie es an. Was der Computer zum Erklären braucht, bleibt lesbar.'), schalter(w.el('div', 'ab-schriftstueck'), s.teile, schwarz, 'ab-stueck'),
        steuer('ab-einlegen', 'Brief einlegen', einlegen), w.ueberspringen(s));
      w.zeigeAlles();
    }
    function einlegen() {
      const d = daneben(s.teile, [...schwarz]), offen = d.some(x => x.offen);
      fehler += d.length;
      zeige(offen ? 'pech' : 'denkt'); w.ton(d.length ? 'nein' : 'aufstieg');
      const l = w.el('ul', 'ab-klappenliste');
      l.append(...d.map(x => zeile(true, x.offen ? 'Noch lesbar' : 'Zu viel schwarz', s.teile[x.i].text, s.teile[x.i].grund)));
      schwarz.clear(); s.teile.forEach((q, i) => { if (q.weg) schwarz.add(i); });
      w.setze(d.length ? kasten(false, 'Nicht ganz.', 'Das korrigieren wir noch:') : kasten(true, 'Perfekt geschwärzt!', 'Alles Private ist weg, alles Wichtige ist noch da.'), l, steuer('ab-naechste', 'Weiter', pruefen));
      w.zeigeAlles();
    }
    function pruefen() {
      const marken = new Set(), blatt = w.el('div', 'ab-schriftstueck ab-original');
      s.teile.forEach(q => blatt.append(q.weg ? w.el('span', 'ab-balken', '█████') : q.text, ' '));
      blatt.querySelectorAll('.ab-balken').forEach(e => { e.setAttribute('role', 'img'); e.setAttribute('aria-label', 'geschwärzt'); });
      zeige('denkt');
      w.setze(rede(rechner, s.frage, 'froh'), w.el('p', 'ab-name', 'Das Original'), blatt, w.el('p', 'ab-frage', 'Was stimmt nicht mit dem Brief überein? Tippen Sie es an.'), schalter(w.el('div', 'ab-zutaten'), s.antwort, marken, 'ab-behauptung'),
        steuer('ab-vergleichen', 'Prüfen', () => {
          const d = uebersehen(s.antwort, [...marken]), l = w.el('ul', 'ab-klappenliste');
          fehler += d.length; zeige(d.length ? 'stift' : 'gut'); w.ton(d.length ? 'nein' : 'gut');
          l.append(...s.antwort.map((q, i) => zeile(d.includes(i), q.falsch ? 'Falsch' : 'Stimmt', q.text, q.grund)));
          w.setze(kasten(!d.length, d.length ? 'Nicht ganz.' : 'Richtig geprüft!', d.length ? 'Vergleichen Sie noch einmal:' : 'Sie haben alles im Original gefunden.'), l, steuer('ab-naechste', 'Weiter', entscheiden));
          w.zeigeAlles();
        }), w.ueberspringen(s));
      w.zeigeAlles();
    }
    function entscheiden() {
      const wege = w.el('div', 'ab-wege');
      zeige('stift');
      wege.append(...(w.kern.mische || (x => x))(s.dann.wege.map((text, i) => ({ text, i }))).map(({ text, i }) => w.knopf('ab-antwort ab-weg', w.ersetze(text), () => {
        if (i) fehler += 1;
        zeige(i ? 'stift' : 'gut'); w.ton(i ? 'nein' : 'gut');
        w.setze(kasten(!i, i ? 'Lieber nicht.' : 'Genau so!', s.dann.darum), w.el('p', 'ab-auftrag', w.ersetze(s.fertig)), steuer('', 'Zum Ergebnis', () => w.fertig(s, punkte(fehler))));
        w.zeigeAlles();
      })));
      w.setze(rede(kunde, s.dann.frage, 'froh'), wege, w.ueberspringen(s));
      w.zeigeAlles();
    }
    w.modus('spiel');
    w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.auftakt)), steuer('ab-aufklappen', 'Stift nehmen', () => { w.ton('kapitel'); schwaerzen(); }, w.ueberspringen(s)));
    w.zeigeAlles();
  };
})();
