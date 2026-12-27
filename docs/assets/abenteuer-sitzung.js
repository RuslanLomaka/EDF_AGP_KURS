// A meeting of the works council in a game (```abenteuer, scene with "art: sitzung"). The boss has a plan. The learner chairs the meeting:
// first the step of the ladder (information, a say, or co-determination), then four colleagues with doubts, one after the other, then the
// wording of the decision. Whoever got a right answer raises a hand; a decision needs three of five votes. The content is checked in
// build.py; the rules are tested in sitzung.test.js.
(function () {
  'use strict';
  const SITZE = 5;
  /** Votes for the decision: the learner's own, one for each doubt answered well, one less when the wording is not lawful. */
  const stimmen = (ueberzeugt, satzGut) => Math.max(0, 1 + ueberzeugt - (satzGut ? 0 : 1));
  const mehrheit = ja => ja > SITZE / 2;
  /** No majority, no points; with one, a single mistake may happen. */
  const punkte = (ja, fehler) => (!mehrheit(ja) ? 0 : fehler <= 1 ? 2 : 1);
  if (typeof module !== 'undefined') { module.exports = { stimmen, mehrheit, punkte }; return; }

  const STUFEN = [['Information', 'Der Arbeitgeber muss Bescheid sagen.'], ['Mitwirkung', 'Wir reden mit, der Arbeitgeber entscheidet.'], ['Mitbestimmung', 'Ohne unser Ja geht es nicht.']];
  const HELL = { werkstatt: ['#b98a5a', '#a87848'], stube: ['#c9a27a', '#b98f66'], stall: ['#8d6a4a', '#7a5a3d'] };

  function raum(g, b, h, t, kulisse, still) {
    const [w1, w2] = HELL[kulisse];
    g.fillStyle = w1; g.fillRect(0, 0, b, h);
    g.fillStyle = w2; for (let x = 0; x < b; x += 22) g.fillRect(x, 0, 2, h);
    const nacht = kulisse === 'stall';
    [0.06, 0.8].forEach((u, n) => {  // two windows with snow outside
      const x = b * u, B = Math.max(34, b * 0.14), H = h * 0.24;
      g.fillStyle = '#5a3d27'; g.fillRect(x - 3, h * 0.05 - 3, B + 6, H + 6); g.fillStyle = nacht ? '#1f2a52' : '#9cc4dd'; g.fillRect(x, h * 0.05, B, H);
      g.fillStyle = '#ffffff'; for (let i = 0; i < 9; i++) { const y = ((i * 29 + n * 13) / 100 * H + (still ? 0 : t / 60)) % H; g.fillRect(x + (i * 37 + n * 11) % (B - 3), h * 0.05 + y, 2, 2); }
      g.fillRect(x, h * 0.05 + H - 3, B, 3); g.fillStyle = '#5a3d27'; g.fillRect(x + B / 2 - 1, h * 0.05, 2, H);
    });
    if (kulisse === 'werkstatt') { [['#6b7080', 0.34], ['#8791a8', 0.4], ['#6b7080', 0.6]].forEach(([f, u]) => { g.fillStyle = '#7b4a2a'; g.fillRect(b * u, h * 0.05, 4, 16); g.fillStyle = f; g.fillRect(b * u - 5, h * 0.05, 14, 6); }); }
    if (kulisse === 'stube') { for (let x = 0, i = 0; x < b; x += 13, i++) { g.fillStyle = '#2f6b3a'; g.fillRect(x, 0, 13, 5 + (i % 3) * 2); g.fillStyle = ['#d92d20', '#ffd34d', '#ffffff'][i % 3]; g.fillRect(x + 5, 4 + (i % 3) * 2, 3, 3); } }
    if (nacht) { g.fillStyle = '#d8b25a'; for (let x = 0; x < b; x += 7) g.fillRect(x, h * 0.34 + (x * 7) % 5, 5, 3); g.fillStyle = 'rgba(255,211,77,0.16)'; g.beginPath(); g.arc(b / 2, h * 0.12, h * 0.4, 0, 7); g.fill(); g.fillStyle = '#ffd34d'; g.fillRect(b / 2 - 4, h * 0.08, 8, 9); g.fillStyle = '#3e4354'; g.fillRect(b / 2 - 5, h * 0.05, 10, 4); g.fillRect(b / 2 - 1, 0, 2, h * 0.05); }
  }

  /** sitzung: plan, stufe (1 to 3), stufedarum, runde [4 × {wer (id in team), sagt, wege [right, wrong, wrong], darum}], beschluss
   *  [right, wrong, wrong], beschlussdarum, fertig [with a majority, without] */
  window.abenteuerSpiele.sitzung = (s, w) => {
    const z = w.stand(), mische = w.kern.mische || (x => x), ja = new Set();
    let nr = -1, fehler = 0, seit = performance.now(), abstimmung = false, satzGut = true;
    w.buehne.closest('.abenteuer').dataset.art = 'sitzung';
    z.zeilen = [6, 8];
    /** Whoever is convinced raises a hand; a bad wording makes the last one take it down again. */
    const hand = i => (i === 0 ? abstimmung : ja.has(i - 1) && !(abstimmung && !satzGut && i - 1 === Math.max(...ja)));
    z.eigenesBild = (g, t, b, h) => {
      const still = w.ruhig.matches, k = Math.min(h * 0.86 / 50, b / SITZE / 25), platz = b / SITZE, boden = h * 0.78;
      raum(g, b, h, t, s.kulisse, still);
      g.imageSmoothingEnabled = false;
      for (let i = 0; i < SITZE; i++) {  // 0 = the learner
        const a = i ? w.team[s.runde[i - 1].wer].aussehen : w.held().aussehen, dran = i === nr + 1 && nr >= 0 && !abstimmung, auf = hand(i), X = platz * (i + 0.5);
        const huepf = !still && (dran && t - seit < 900 || abstimmung && auf && t - seit < 1800) ? Math.floor(t / 130) % 2 : 0;
        const bild = w.bilder.pose(a, { blick: 'an', gesicht: auf ? 'laecheln' : dran ? 'genervt' : 'ernst', haende: 'tasche', haltung: 'aufrecht' }), y = boden - 38 * k - huepf * k;
        g.save(); g.translate(X, 0);
        if (i > 2) g.scale(-1, 1);  // everybody looks to the middle
        g.drawImage(bild, -17 * k, y, bild.width * k, bild.height * k);
        if (auf) {  // sleeve and hand
          const S = a.jacke || a.hemd, x = 6 * k; g.fillStyle = '#241c33'; g.fillRect(x - k, y + 1 * k, 6 * k, 25 * k); g.fillStyle = S; g.fillRect(x, y + 7 * k, 4 * k, 18 * k); g.fillStyle = a.haut; g.fillRect(x, y + 2 * k, 4 * k, 5 * k);
        }
        g.restore();
        if (dran) { const y0 = Math.max(2, y - 7 * k + 4 * k); g.fillStyle = '#241c33'; g.fillRect(X - 3 * k, y0 - 1, 6 * k, 5 * k); g.fillStyle = '#ffd34d'; g.fillRect(X - 2 * k, y0, 4 * k, 2 * k); g.fillRect(X - k, y0 + 2 * k, 2 * k, k); }
      }
      g.fillStyle = '#5a3d27'; g.fillRect(0, boden, b, h); g.fillStyle = '#8b5e3c'; g.fillRect(0, boden, b, h * 0.09); g.fillStyle = '#a8703f'; g.fillRect(0, boden, b, 3);  // the table
      for (let i = 0; i < SITZE; i++) { const X = platz * (i + 0.5) + (i % 2 ? -9 : 8); g.fillStyle = '#ffffff'; g.fillRect(X - 7, boden + 4, 14, 6); g.fillStyle = '#8791a8'; g.fillRect(X - 5, boden + 6, 9, 1); g.fillStyle = ['#d92d20', '#2563eb', '#4f9a42', '#d99a00', '#6d47a0'][i]; g.fillRect(X + 12, boden + 1, 7, 7); }
    };
    const zeigeText = () => {  // on phones the picture stays in view (style.css); the text starts below it
      w.zeigeAlles();
      const text = w.feld.querySelector('.ab-dialog, .ab-auftrag, .ab-antwortkasten, .ab-frage'), verdeckt = w.buehne.getBoundingClientRect().bottom + 8 - (text ? text.getBoundingClientRect().top : Infinity);
      if (getComputedStyle(w.buehne).position === 'sticky' && verdeckt > 0) window.scrollBy({ top: -verdeckt, behavior: 'instant' });
    };
    const kasten = (ok, vorne, text) => {
      const e = w.el('div', 'ab-antwortkasten ' + (ok ? 'gut' : 'falsch'));
      e.append(w.el('strong', '', (ok ? '✓ Richtig! ' : '✗ Leider nicht. ') + vorne), w.ersetze(text));
      return e;
    };
    const stand = () => w.el('p', 'ab-stimmen', 'Überzeugt: ' + ja.size + ' von ' + s.runde.length + '. Für einen Beschluss brauchen Sie die Mehrheit: 3 von 5 Stimmen. Ihre eigene zählt mit.');
    const steuer = (text, tut, klasse = 'ab-naechste') => { const p = w.el('p', 'ab-steuer'); p.append(w.knopf('ab-knopf ' + klasse, text, tut)); return p; };
    const plan = () => { const e = w.el('div', 'ab-tagesordnung'); e.append(w.el('strong', '', 'Der Plan: '), w.ersetze(s.plan)); return e; };
    const wahl = (texte, klasse, tut) => {
      const e = w.el('div', 'ab-antworten');
      e.append(...mische(texte.map((text, i) => ({ text, i }))).map(({ text, i }) => w.knopf('ab-antwort ' + klasse, text, () => { if (i) fehler += 1; w.ton(i ? 'nein' : 'ja'); tut(i === 0); })));
      return e;
    };
    function anfang() {
      const p = steuer('Sitzung eröffnen', leiter, 'ab-eroeffnen');
      p.append(w.ueberspringen(s));
      w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.frage)), plan(), p);
      zeigeText();
    }
    function leiter() {
      const e = w.el('div', 'ab-leiter');
      w.ton('klingel');
      e.append(...[3, 2, 1].map(n => {  // step 3 on top, like in the picture of the lesson
        const k = w.knopf('ab-stellung ab-stufe-' + n, '', () => {
          const ok = n === s.stufe;
          if (!ok) fehler += 1;
          w.ton(ok ? 'ja' : 'nein');
          w.setze(kasten(ok, 'Stufe ' + s.stufe + ', ' + STUFEN[s.stufe - 1][0] + '. ', s.stufedarum), steuer('Wer hat Fragen?', naechster));
          zeigeText();
        });
        k.append(w.el('strong', '', n + ' ' + STUFEN[n - 1][0]), w.el('small', '', STUFEN[n - 1][1]));
        return k;
      }));
      w.setze(w.el('p', 'ab-frage', 'Welche Stufe der Rechte-Leiter gilt hier?'), plan(), e, w.ueberspringen(s));
      zeigeText();
    }
    function naechster() {
      nr += 1; seit = performance.now();
      if (nr >= s.runde.length) { nr = -1; satz(); return; }
      const r = s.runde[nr], wer = w.team[r.wer], bild = w.bilder.portrait(wer.aussehen, 'streng'), e = w.el('div', 'ab-dialog'), rede = w.el('div', 'ab-rede'), name = w.el('p', 'ab-name', wer.name);
      bild.className = 'ab-portrait'; bild.setAttribute('aria-hidden', 'true');
      name.append(w.el('small', '', wer.rolle));
      rede.append(name, w.el('p', 'ab-text', w.ersetze(r.sagt)));
      e.append(bild, rede);
      w.setze(e, wahl(r.wege, 'ab-weg', ok => {
        if (ok) ja.add(nr);
        seit = performance.now();
        w.setze(kasten(ok, ok ? wer.name + ' hebt die Hand. ' : 'Besser so: ' + r.wege[0] + ' ', r.darum), stand(), steuer(nr + 1 < s.runde.length ? 'Nächste Frage' : 'Zum Beschluss', naechster));
        zeigeText();
      }), w.ueberspringen(s));
      zeigeText();
    }
    function satz() {
      w.setze(w.el('p', 'ab-frage', 'Was schreiben Sie in den Beschluss?'), plan(), wahl(s.beschluss, 'ab-satzwahl', ok => {
        satzGut = ok;
        w.setze(kasten(ok, ok ? '' : 'So darf es heißen: ' + s.beschluss[0] + ' ', s.beschlussdarum), stand(), steuer('Hände hoch: abstimmen!', ergebnis));
        zeigeText();
      }), w.ueberspringen(s));
      zeigeText();
    }
    function ergebnis() {
      const n = stimmen(ja.size, satzGut), an = mehrheit(n);
      abstimmung = true; seit = performance.now();
      w.ton(an ? 'stempel' : 'nein');
      w.setze(w.el('p', 'ab-frage', n + ' von ' + SITZE + ' Stimmen: ' + (an ? 'Der Beschluss gilt!' : 'Das ist keine Mehrheit.')), w.el('p', 'ab-auftrag', w.ersetze(s.fertig[an ? 0 : 1])),
        steuer('Zum Ergebnis', () => w.fertig(s, punkte(n, fehler)), ''));
      zeigeText();
    }
    w.modus('spiel');
    anfang();
  };
})();
