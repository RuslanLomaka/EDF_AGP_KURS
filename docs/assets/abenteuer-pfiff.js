// The referee of a game (```abenteuer, scene with "art: pfiff"): one case after the other from the working day. The learner shows no card,
// the yellow one (a formal warning, Abmahnung) or the red one (dismissal possible). The notebook keeps every yellow card: a similar
// mistake of the same person comes after a warning, another kind of mistake does not. The content is checked in build.py; the rules are
// tested in pfiff.test.js.
(function () {
  'use strict';
  /** Which card a case needs. fall: {wer, thema (kind of mistake, missing = no breach of duty), schwer, vorbei (already warned for this very event)};
   *  heft: the yellow cards so far [{wer, thema}] */
  const karte = (fall, heft) => {
    if (!fall.thema || fall.vorbei) return 'keine';
    return fall.schwer || heft.some(k => k.wer === fall.wer && k.thema === fall.thema) ? 'rot' : 'gelb';
  };
  /** Wrong decisions: one may happen, with more than three it was guessing. */
  const punkte = fehler => (fehler <= 1 ? 2 : fehler <= 3 ? 1 : 0);
  if (typeof module !== 'undefined') { module.exports = { karte, punkte }; return; }

  const NAME = { keine: 'Keine Karte', gelb: 'Gelb: Abmahnung', rot: 'Rot: Kündigung möglich' };
  const RICHTIG = { keine: 'Hier gibt es keine Karte. ', gelb: 'Das ist ein Fall für Gelb. ', rot: 'Hier ist Rot möglich. ' };
  const FARBE = { gelb: ['#ffd34d', '#b68f00'], rot: ['#d92d20', '#8e2a20'] };

  function publikum(g, b, h, t, jubel) {  // three rows of fans; they jump when a decision was right
    ['#4a4f66', '#565c6e', '#646b80'].forEach((f, r) => { g.fillStyle = f; g.fillRect(0, h * (0.04 + r * 0.13), b, h * 0.14); });
    const haut = ['#f1c9a5', '#8d5a3a', '#e2b48c', '#f6d5bb', '#6b4327', '#d9a67c'], hemd = ['#d92d20', '#ffffff', '#d92d20', '#ffd34d', '#2563eb'], gr = Math.max(4, Math.round(h * 0.045));
    for (let r = 0; r < 3; r++) for (let x = (r % 2) * gr, i = r * 3; x < b; x += gr * 2, i++) {
      const y = h * (0.055 + r * 0.13) - (jubel && (i + Math.floor(t / 130)) % 3 === 0 ? gr * 0.7 : 0);
      g.fillStyle = hemd[(i * 7 + r) % 5]; g.fillRect(x, y + gr, gr * 1.4, gr); g.fillStyle = haut[(i * 5 + r) % 6]; g.fillRect(x + gr * 0.2, y, gr, gr);
    }
  }
  const KULISSE = {
    rasen(g, b, h, t, jubel) {
      publikum(g, b, h, t, jubel);
      g.fillStyle = '#f3efe6'; g.fillRect(0, h * 0.43, b, h * 0.1); g.fillStyle = '#d92d20'; for (let x = 0; x < b; x += 46) g.fillRect(x, h * 0.45, 22, h * 0.06);
      for (let i = 0, x = 0; x < b; x += b / 7, i++) { g.fillStyle = i % 2 ? '#4f9a42' : '#5aa84b'; g.fillRect(x, h * 0.53, b / 7 + 1, h); }
      g.fillStyle = '#ffffff'; g.fillRect(0, h * 0.62, b, 2);
    },
    kabine(g, b, h) {
      g.fillStyle = '#d9dee6'; g.fillRect(0, 0, b, h); g.fillStyle = '#b9c1cd'; for (let y = 0; y < h * 0.7; y += 12) g.fillRect(0, y, b, 1);
      for (let i = 0, x = b * 0.28; x < b * 0.74; x += 26, i++) { g.fillStyle = i % 2 ? '#b91c1c' : '#d92d20'; g.fillRect(x, h * 0.1, 24, h * 0.52); g.fillStyle = '#7f1d1d'; [0, 5, 10].forEach(y => g.fillRect(x + 6, h * 0.16 + y, 12, 2)); g.fillStyle = '#ffd34d'; g.fillRect(x + 18, h * 0.36, 3, 5); }
      g.fillStyle = '#a8703f'; g.fillRect(b * 0.26, h * 0.62, b * 0.5, 5); g.fillStyle = '#7d8798'; g.fillRect(0, h * 0.74, b, h); g.fillStyle = '#6b7586'; for (let x = 0; x < b; x += 22) g.fillRect(x, h * 0.74, 1, h);
    },
    flutlicht(g, b, h, t, jubel) {
      KULISSE.rasen(g, b, h, t, jubel);
      g.fillStyle = 'rgba(20,18,60,0.42)'; g.fillRect(0, 0, b, h);
      [[0.1, 0.32], [0.9, 0.68]].forEach(([x, u]) => {
        g.fillStyle = 'rgba(255,244,196,0.2)'; g.beginPath(); g.moveTo(b * x, h * 0.05); g.lineTo(b * (u - 0.3), h); g.lineTo(b * (u + 0.3), h); g.fill();
        g.fillStyle = '#3e4354'; g.fillRect(b * x - 2, h * 0.05, 4, h * 0.5); g.fillRect(b * x - 15, 1, 30, h * 0.12); g.fillStyle = '#fff6d6'; for (let i = 0; i < 3; i++) g.fillRect(b * x - 12 + i * 9, h * 0.03, 6, h * 0.07);
      });
    },
  };

  /** pfiff: faelle [{wer (id in team), minute, was, thema, schwer, vorbei, darum, saetze}], heft [{wer, thema, was}] = yellow cards from before */
  window.abenteuerSpiele.pfiff = (s, w) => {
    const z = w.stand(), heft = (s.heft || []).map(k => ({ ...k })), mische = w.kern.mische || (x => x);
    let nr = 0, fehler = 0, gezeigt = '', seit = performance.now(), gut = false, laeuft = false;
    w.buehne.closest('.abenteuer').dataset.art = 'pfiff';
    z.zeilen = [6, 8];
    z.eigenesBild = (g, t, b, h) => {
      const k = h * 0.8 / 50, ruhig = w.ruhig.matches, an = ruhig ? 1 : Math.min(1, (t - seit) / 380);
      KULISSE[s.kulisse](g, b, h, t, gut && gezeigt && !ruhig && t - seit < 2600);
      g.imageSmoothingEnabled = false;
      const X = b * 0.1, held = w.bilder.pose(w.held().aussehen, { blick: 'an', gesicht: 'ernst', haende: gezeigt && gezeigt !== 'keine' ? 'schulter' : gezeigt ? 'offen' : 'tasche', haltung: 'aufrecht' });
      g.drawImage(held, X, h * 0.98 - 52 * k, held.width * k, held.height * k);
      if (laeuft) {
        const wer = w.team[s.faelle[Math.min(nr, s.faelle.length - 1)].wer], kommt = gezeigt ? 1 : an;
        const bild = w.bilder.pose(wer.aussehen, { blick: gezeigt === 'rot' ? 'boden' : 'an', gesicht: gezeigt === 'keine' ? 'laecheln' : gezeigt ? 'genervt' : 'ernst', haende: 'offen', haltung: gezeigt === 'rot' ? 'krumm' : 'aufrecht', wippt: !ruhig && kommt < 1 ? Math.floor(t / 110) % 2 : 0 });
        g.save(); g.translate(b * 0.86 + (1 - kommt) * b * 0.4, h * 0.98); g.scale(-1, 1); g.drawImage(bild, -17 * k, -52 * k, bild.width * k, bild.height * k); g.restore();
      }
      if (FARBE[gezeigt]) {  // the card goes up
        const B = 9 * k, H = 13 * k, x = X + 35 * k, y = h * 0.98 - 31 * k - H * an;
        g.fillStyle = '#241c33'; g.fillRect(x - 2, y - 2, B + 4, H + 4); g.fillStyle = FARBE[gezeigt][0]; g.fillRect(x, y, B, H); g.fillStyle = FARBE[gezeigt][1]; g.fillRect(x, y + H - 2, B, 2);
      }
    };
    const zeigeText = () => {  // on phones the picture stays in view (style.css); the text starts below it
      w.zeigeAlles();
      const text = w.feld.querySelector('.ab-dialog, .ab-auftrag, .ab-antwortkasten, .ab-frage'), verdeckt = w.buehne.getBoundingClientRect().bottom + 8 - (text ? text.getBoundingClientRect().top : Infinity);
      if (getComputedStyle(w.buehne).position === 'sticky' && verdeckt > 0) window.scrollBy({ top: -verdeckt, behavior: 'instant' });
    };
    const notizbuch = () => {
      const e = w.el('div', 'ab-notizbuch'), l = w.el('ul');
      l.append(...heft.map(k => { const li = w.el('li'); li.append(w.el('strong', '', w.team[k.wer].name + ': '), k.was); return li; }));
      e.append(w.el('p', 'ab-name', 'Ihr Notizbuch: Gelbe Karten'), heft.length ? l : w.el('p', '', 'Noch leer.'));
      return e;
    };
    const kasten = (ok, vorne, text) => {
      const e = w.el('div', 'ab-antwortkasten ' + (ok ? 'gut' : 'falsch'));
      e.append(w.el('strong', '', (ok ? '✓ Richtig! ' : '✗ Leider nicht. ') + vorne), w.ersetze(text));
      return e;
    };
    function anfang() {
      const steuer = w.el('p', 'ab-steuer');
      steuer.append(w.knopf('ab-knopf ab-anpfiff', 'Anpfiff!', () => { laeuft = true; w.ton('pfiff'); fall(); }), w.ueberspringen(s));
      w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.frage)), notizbuch(), steuer);
      zeigeText();
    }
    function fall() {
      const f = s.faelle[nr], wer = w.team[f.wer], bild = w.bilder.portrait(wer.aussehen, 'froh'), e = w.el('div', 'ab-dialog'), r = w.el('div', 'ab-rede'), wahl = w.el('div', 'ab-karten');
      gezeigt = ''; seit = performance.now();
      bild.className = 'ab-portrait'; bild.setAttribute('aria-hidden', 'true');
      const name = w.el('p', 'ab-name', wer.name);
      name.append(w.el('small', '', wer.rolle + ' · Fall ' + (nr + 1) + ' von ' + s.faelle.length));
      r.append(name, w.el('p', 'ab-text', w.ersetze(f.was)));
      e.append(bild, r);
      wahl.append(...['keine', 'gelb', 'rot'].map(k => w.knopf('ab-stellung ab-zeige-' + k, NAME[k], () => zeige(k))));
      w.setze(e, wahl, notizbuch(), w.ueberspringen(s));
      zeigeText();
    }
    function zeige(k) {
      const f = s.faelle[nr], soll = karte(f, heft), steuer = w.el('p', 'ab-steuer');
      gut = k === soll; gezeigt = soll; seit = performance.now();
      if (!gut) fehler += 1;
      w.ton('pfiff');
      setTimeout(() => w.ton(gut ? 'ja' : 'nein'), 330);
      if (soll === 'gelb') heft.push({ wer: f.wer, thema: f.thema, was: f.notiz });
      steuer.append(w.knopf('ab-knopf ab-naechste', f.saetze ? 'Abmahnung schreiben' : nr + 1 < s.faelle.length ? 'Nächster Fall' : 'Abpfiff!', () => (f.saetze ? schreibe() : weiter())));
      w.setze(kasten(gut, RICHTIG[soll], f.darum), steuer, notizbuch());
      zeigeText();
    }
    function schreibe() {  // which sentence is exact enough? the first one is right
      const f = s.faelle[nr], wahl = w.el('div', 'ab-antworten');
      wahl.append(...mische(f.saetze.map((t, i) => ({ t, i }))).map(({ t, i }) => w.knopf('ab-antwort ab-satzwahl', t, () => {
        const steuer = w.el('p', 'ab-steuer'), ok = i === 0;
        if (!ok) fehler += 1;
        w.ton(ok ? 'stempel' : 'nein');
        steuer.append(w.knopf('ab-knopf ab-naechste', nr + 1 < s.faelle.length ? 'Nächster Fall' : 'Abpfiff!', weiter));
        w.setze(kasten(ok, ok ? '' : 'So ist es besser: ' + f.saetze[0] + ' ', f.satzdarum), steuer);
        zeigeText();
      })));
      w.setze(w.el('p', 'ab-frage', 'Welcher Satz gehört in die Abmahnung?'), wahl);
      zeigeText();
    }
    function weiter() {
      nr += 1;
      if (nr < s.faelle.length) { fall(); return; }
      const steuer = w.el('p', 'ab-steuer');
      laeuft = false; gezeigt = ''; w.ton('pfiff');
      steuer.append(w.knopf('ab-knopf', 'Zum Ergebnis', () => w.fertig(s, punkte(fehler))));
      w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.fertig)), notizbuch(), steuer);
      zeigeText();
    }
    w.modus('spiel');
    anfang();
  };
})();
