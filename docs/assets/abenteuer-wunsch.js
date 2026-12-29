// Making a good wish in a game (```abenteuer, scene with "art: wunsch"): a genie who does exactly what one says, like a prompt for an AI.
// The learner picks the sentences that belong into the wish, sees what goes wrong and corrects it in the same talk; then the learner compares
// the genie's answer with the facts and marks what he made up. The content is checked in build.py; the rules are tested in wunsch.test.js.
(function () {
  'use strict';
  /** What is wrong with a wish: needed sentences that are missing, and sentences that should not be there. */
  const mangel = (saetze, wahl) => saetze.map((q, i) => ({ i, fehlt: q.art === 'gut' && !wahl.includes(i), zuviel: q.art !== 'gut' && wahl.includes(i) })).filter(x => x.fehlt || x.zuviel);
  /** Sentences of the answer judged wrongly: made up and not marked, or right and marked. */
  const daneben = (antwort, wahl) => antwort.map((q, i) => i).filter(i => Boolean(antwort[i].falsch) !== wahl.includes(i));
  /** One mistake may happen, with more than three it was guessing. A wish that has to be repeated counts as one mistake. */
  const punkte = fehler => (fehler <= 1 ? 2 : fehler <= 3 ? 1 : 0);
  const VERSUCHE = 3;  // then the genie's helper says what belongs into the wish
  if (typeof module !== 'undefined') { module.exports = { mangel, daneben, punkte, VERSUCHE }; return; }

  const KULISSE = {
    garten(g, b, h, t, ruhig, m) {
      g.fillStyle = '#9fd8f5'; g.fillRect(0, 0, b, h); g.fillStyle = '#ffffff'; for (let i = 0; i < 4; i++) { const x = ((i * 0.31 + (ruhig ? 0 : t / 90000)) % 1.2 - 0.1) * b, y = h * (0.1 + (i % 3) * 0.09); g.fillRect(x, y, m * 22, m * 5); g.fillRect(x + m * 5, y - m * 4, m * 11, m * 5); }
      g.fillStyle = '#3f7a34'; g.fillRect(0, h * 0.5, b, h); g.fillStyle = '#4f9a42'; for (let x = 0; x < b; x += m * 9) g.fillRect(x, h * 0.5 - m * (2 + (x * 7) % 3), m * 8, m * 5);
      g.fillStyle = '#fffdf2'; g.fillRect(0, h * 0.62, b, m * 2); g.fillRect(0, h * 0.72, b, m * 2); for (let x = m * 3; x < b; x += m * 12) { g.fillRect(x, h * 0.58, m * 5, h * 0.24); g.fillRect(x + m, h * 0.58 - m * 2, m * 3, m * 2); }
      g.fillStyle = '#6cc25c'; g.fillRect(0, h * 0.8, b, h);
    },
    laube(g, b, h, t, ruhig, m) {
      g.fillStyle = '#c99a62'; g.fillRect(0, 0, b, h); g.fillStyle = '#a9794a'; for (let y = 0; y < h; y += m * 11) g.fillRect(0, y, b, m);
      for (const x of [0.2, 0.68]) { g.fillStyle = '#ffffff'; g.fillRect(b * x - m * 2, h * 0.1 - m * 2, m * 32, m * 30); g.fillStyle = '#9fd8f5'; g.fillRect(b * x, h * 0.1, m * 28, m * 26); g.fillStyle = '#6cc25c'; g.fillRect(b * x, h * 0.1 + m * 18, m * 28, m * 8); g.fillStyle = '#ffffff'; g.fillRect(b * x + m * 13, h * 0.1, m * 2, m * 26); g.fillStyle = '#d92d20'; g.fillRect(b * x - m * 2, h * 0.1 - m * 2, m * 6, m * 26); g.fillRect(b * x + m * 24, h * 0.1 - m * 2, m * 6, m * 26); }
      g.fillStyle = '#7b4a2a'; g.fillRect(b * 0.4, h * 0.3, b * 0.2, m * 2); ['#d92d20', '#2563eb', '#d99a00', '#15803d'].forEach((f, i) => { g.fillStyle = f; g.fillRect(b * (0.41 + i * 0.047), h * 0.3 - m * 9, m * 7, m * 9); g.fillStyle = '#ffffff'; g.fillRect(b * (0.41 + i * 0.047) + m, h * 0.3 - m * 6, m * 5, m * 3); });
      g.fillStyle = '#8b5e3c'; g.fillRect(0, h * 0.86, b, h);
    },
    fest(g, b, h, t, ruhig, m) {
      g.fillStyle = '#20264d'; g.fillRect(0, 0, b, h); for (let i = 0; i < 40; i++) { g.fillStyle = !ruhig && (Math.floor(t / 400) + i) % 9 === 0 ? '#fff6d6' : '#a9b2e0'; g.fillRect((i * 97) % b, (i * 53) % (h * 0.5), m, m); }
      g.fillStyle = '#1c3a2a'; g.fillRect(0, h * 0.55, b, h); for (let x = 0; x < b; x += m * 14) g.fillRect(x, h * 0.55 - m * (3 + (x * 5) % 5), m * 13, m * 9);
      for (let i = 0, x = m * 6; x < b; x += m * 17, i++) { const y = h * 0.12 + Math.sin(x / b * Math.PI * 3) * m * 7 + m * 7; g.fillStyle = '#565c6e'; g.fillRect(x - m * 8, y - m * 3, m * 17, m * 0.7); g.fillStyle = ['#d92d20', '#ffd34d', '#22c55e', '#2563eb', '#ec6ba6'][i % 5]; g.fillRect(x, y - m * 2, m * 6, m * 7); g.fillStyle = 'rgba(255,240,180,0.55)'; g.fillRect(x + m, y - m, m * 4, m * 4); }
      g.fillStyle = '#2c5a3a'; g.fillRect(0, h * 0.8, b, h);
    },
  };

  /** wunsch: kulisse, wer (id in team), geist (id in team), saetze [{text, art: gut | privat | unnoetig, folge, bild}], frage2, zettel [facts],
   *  antwort [{text, falsch, grund}], fertig */
  window.abenteuerSpiele.wunsch = (s, w) => {
    const z = w.stand(), kunde = w.team[s.wer], geist = w.team[s.geist], wahl = new Set();
    let fehler = 0, versuch = 0, lage = 'zu', seit = performance.now(), regen = [];
    w.buehne.closest('.abenteuer').dataset.art = 'wunsch';
    z.zeilen = [6, 8];
    z.eigenesBild = (g, t, b, h) => {
      const ruhig = w.ruhig.matches, m = Math.max(1, h / 130), k = h * 0.72 / 50, an = ruhig ? 1 : Math.min(1, (t - seit) / 600), X = b * 0.5, boden = h * 0.93;
      KULISSE[s.kulisse](g, b, h, t, ruhig, m);
      g.imageSmoothingEnabled = false;
      const froh = lage === 'gut', held = w.bilder.pose(w.held().aussehen, { blick: 'an', gesicht: froh ? 'laecheln' : 'ernst', haende: lage === 'wunsch' ? 'offen' : 'tasche', haltung: 'aufrecht' });
      g.drawImage(held, b * 0.03, h * 0.99 - 52 * k, held.width * k, held.height * k);
      if (kunde.aussehen.wesen) { const bild = w.bilder.figur(kunde.aussehen, 'links', 0), q = Math.min(h * 0.5 / bild.height, b * 0.22 / bild.width); g.drawImage(bild, b * 0.86 - bild.width * q / 2, h * 0.97 - bild.height * q, bild.width * q, bild.height * q); }
      else { const bild = w.bilder.pose(kunde.aussehen, { blick: 'an', gesicht: froh ? 'laecheln' : 'ernst', haende: 'offen', haltung: 'aufrecht' }); g.save(); g.translate(b * 0.97, h * 0.99); g.scale(-1, 1); g.drawImage(bild, 0, -52 * k, bild.width * k, bild.height * k); g.restore(); }
      // a table with the flask; steam, and the genie above it
      g.fillStyle = '#7b4a2a'; g.fillRect(X - m * 20, boden - m * 12, m * 40, m * 4); g.fillRect(X - m * 16, boden - m * 8, m * 4, h); g.fillRect(X + m * 12, boden - m * 8, m * 4, h);
      const y = boden - m * 12;
      if (lage !== 'zu') {
        g.fillStyle = 'rgba(214,240,246,0.85)'; for (let i = 0; i < 7; i++) { const q = ((ruhig ? 0.2 : t / 1600) + i / 7) % 1, br = m * (3 + q * 8); g.fillRect(X - br / 2 + Math.sin(i * 2 + q * 5) * m * 4, y - m * 30 - q * h * 0.18, br, m * 4); }
        const bild = w.bilder.figur(geist.aussehen, 'links', 0), q = h * 0.5 / bild.height * (0.4 + 0.6 * an), schwebt = ruhig ? 0 : Math.sin(t / 420) * m * 2, wackel = lage === 'pech' && !ruhig ? Math.sin(t / 60) * m : 0;
        g.drawImage(bild, X - bild.width * q / 2 + wackel, y - m * 24 - bild.height * q + schwebt, bild.width * q, bild.height * q);
      }
      g.fillStyle = '#241c33'; g.fillRect(X - m * 7, y - m * 26, m * 14, m * 26); g.fillStyle = '#b91c1c'; g.fillRect(X - m * 6, y - m * 25, m * 12, m * 25); g.fillStyle = '#ef6a5a'; g.fillRect(X - m * 5, y - m * 24, m * 2, m * 22); g.fillStyle = '#ffffff'; g.fillRect(X - m * 6, y - m * 17, m * 12, m * 2); g.fillRect(X - m * 6, y - m * 11, m * 12, m * 2);
      if (lage === 'zu') { g.fillStyle = '#241c33'; g.fillRect(X - m * 7, y - m * 34, m * 14, m * 9); g.fillStyle = '#dfe4ea'; g.fillRect(X - m * 6, y - m * 33, m * 12, m * 7); g.fillStyle = '#a3a9ba'; g.fillRect(X - m * 6, y - m * 28, m * 12, m * 2); }
      else { g.fillStyle = '#dfe4ea'; g.fillRect(X - m * 4, y - m * 28, m * 8, m * 3); g.fillStyle = '#241c33'; g.fillRect(X + m * 10, y - m * 8, m * 10, m * 8); g.fillStyle = '#dfe4ea'; g.fillRect(X + m * 11, y - m * 7, m * 8, m * 7); }
      if (lage === 'pech') regen.forEach((name, i) => {  // the wrong wish comes true: things fall from the sky
        const q = m * 14, x = b * (0.1 + (i * 0.37 + 0.13) % 0.8), p = ruhig ? 0.45 + (i % 4) * 0.12 : (t / 1900 + i * 0.29) % 1.15; g.drawImage(w.bilder.ding(name), x - q / 2, p * h - q, q, q);
      });
      if (froh) for (let i = 0; i < 9; i++) { const p = ruhig ? 0.3 : (t / 1300 + i * 0.21) % 1, a = i * 0.7 + 0.4; g.fillStyle = ['#ffd34d', '#ffffff', '#ec6ba6'][i % 3]; g.fillRect(X + Math.cos(a) * p * b * 0.24, h * 0.36 - Math.abs(Math.sin(a)) * p * h * 0.32, m * 3, m * 3); }
    };
    const zeige = neu => { lage = neu; seit = performance.now(); };
    const steuer = (klasse, text, tun, ...mehr) => { const e = w.el('p', 'ab-steuer'); e.append(w.knopf('ab-knopf ' + klasse, text, tun), ...mehr); return e; };
    const kasten = (ok, vorne, text) => { const e = w.el('div', 'ab-antwortkasten ' + (ok ? 'gut' : 'falsch')); e.append(w.el('strong', '', (ok ? '✓ ' : '✗ ') + vorne + ' '), w.ersetze(text)); return e; };
    const zettel = (kopf, saetze) => { const e = w.el('div', 'ab-notizbuch'), l = w.el('ul'); l.append(...saetze.map(x => w.el('li', '', w.ersetze(x)))); e.append(w.el('p', 'ab-name', kopf), l); return e; };
    /** Sentences to switch on and off. menge holds the numbers of those that are on. */
    const schalter = (saetze, menge, klasse) => {
      const e = w.el('div', 'ab-zutaten');
      e.append(...saetze.map((q, i) => {
        const k = w.knopf('ab-stellung ' + klasse + '-' + i, w.ersetze(q.text), () => { if (!menge.delete(i)) menge.add(i); k.setAttribute('aria-pressed', String(menge.has(i))); w.ton('tick'); });
        k.setAttribute('aria-pressed', String(menge.has(i)));
        return k;
      }));
      return e;
    };
    const rede = (wer, text, miene) => { const e = w.el('div', 'ab-dialog'), r = w.el('div', 'ab-rede'), bild = w.bilder.portrait(wer.aussehen, miene), name = w.el('p', 'ab-name', wer.name); bild.className = 'ab-portrait'; bild.setAttribute('aria-hidden', 'true'); name.append(w.el('small', '', wer.rolle)); r.append(name, w.el('p', 'ab-text', w.ersetze(text))); e.append(bild, r); return e; };

    function wuenschen() {
      zeige('wunsch');
      w.setze(rede(kunde, s.bitte, 'froh'), w.el('p', 'ab-frage', 'Welche Sätze gehören in den Wunsch? Tippen Sie sie an.'), schalter(s.saetze, wahl, 'ab-satz'), steuer('ab-aussprechen', 'Wunsch aussprechen', erfuellen), w.ueberspringen(s));
      w.zeigeAlles();
    }
    function erfuellen() {
      if (!wahl.size) { w.ton('nein'); return; }
      const m = mangel(s.saetze, [...wahl]);
      versuch += 1;
      if (!m.length) {
        zeige('gut'); w.ton('aufstieg');
        w.setze(kasten(true, 'Der Wunsch ist klar!', s.erfuellt), zettel('Ihr Wunsch', s.saetze.filter(q => q.art === 'gut').map(q => q.text)), steuer('ab-naechste', 'Weiter', pruefen));
      } else {
        fehler += 1; regen = m.flatMap(x => { const d = s.saetze[x.i].bild || 'brief'; return [d, d, d]; }).slice(0, 9);
        zeige('pech'); w.ton('funke');
        const l = w.el('ul', 'ab-klappenliste'), alle = versuch >= VERSUCHE;
        l.append(...m.map(x => { const q = s.saetze[x.i], li = w.el('li', 'falsch', w.ersetze(q.folge)); if (alle) li.append(w.el('strong', '', x.fehlt ? ' Es fehlt: ' : ' Weglassen: '), w.ersetze(q.text)); return li; }));
        if (alle) { wahl.clear(); s.saetze.forEach((q, i) => { if (q.art === 'gut') wahl.add(i); }); }
        w.setze(kasten(false, geist.name + ' macht genau, was Sie sagen.', alle ? 'So geht es richtig:' : 'Das kommt dabei heraus:'), l, steuer('ab-naechste', 'Wunsch verbessern', wuenschen));
      }
      w.zeigeAlles();
    }
    function pruefen() {
      const marken = new Set();
      zeige('wunsch');
      w.setze(rede(geist, s.frage, 'froh'), zettel('Das wissen Sie sicher', s.zettel), w.el('p', 'ab-frage', 'Was hat er erfunden? Tippen Sie es an.'), schalter(s.antwort, marken, 'ab-behauptung'), steuer('ab-vergleichen', 'Prüfen', () => {
        const d = daneben(s.antwort, [...marken]), l = w.el('ul', 'ab-klappenliste');
        fehler += d.length; zeige(d.length ? 'wunsch' : 'gut'); w.ton(d.length ? 'nein' : 'gut');
        l.append(...s.antwort.map((q, i) => { const li = w.el('li', d.includes(i) ? 'falsch' : ''); li.append(w.el('strong', '', (d.includes(i) ? '✗ ' : '✓ ') + (q.falsch ? 'Erfunden: ' : 'Stimmt: ')), '„' + w.ersetze(q.text).replace(/,$/, '') + '“ ', w.ersetze(q.grund)); return li; }));
        w.setze(kasten(!d.length, d.length ? 'Nicht ganz.' : 'Richtig geprüft!', d.length ? 'Vergleichen Sie noch einmal:' : 'Ihnen macht er nichts vor.'), l, steuer('ab-naechste', 'Weiter', schluss));
        w.zeigeAlles();
      }), w.ueberspringen(s));
      w.zeigeAlles();
    }
    function schluss() {
      zeige('gut');
      w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.fertig)), steuer('', 'Zum Ergebnis', () => w.fertig(s, punkte(fehler))));
      w.zeigeAlles();
    }
    w.modus('spiel');
    w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.auftakt)), steuer('ab-aufklappen', 'Kanne öffnen', () => { w.ton('kapitel'); wuenschen(); }, w.ueberspringen(s)));
    w.zeigeAlles();
  };
})();
