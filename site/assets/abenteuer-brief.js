// Reading a letter in a game (```abenteuer, scene with "art: brief"). The letter is much bigger than the learner. It asks one
// question after the other: tap the line that holds the answer (zeile), tap the last day in a calendar (tag), or choose what to
// do (wege). Every right answer makes the learner grow and the letter shrink, every mistake makes the letter bigger again.
// The content and the same deadline are checked in build.py; the rules are tested in brief.test.js.
(function () {
  'use strict';
  const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const TAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  const datum = t => new Date(t + 'T00:00:00Z');
  const iso = d => d.toISOString().slice(0, 10);
  /** The day that comes out when one only counts: "1 monat" (same number, or the last day of a shorter month) or "2 wochen". */
  function gezaehlt(ab, plus) {
    const d = datum(ab), n = parseInt(plus, 10);
    if (/woche/.test(plus)) return iso(new Date(+d + n * 7 * 864e5));
    const ende = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n + 1, 0));
    return iso(new Date(Date.UTC(ende.getUTCFullYear(), ende.getUTCMonth(), Math.min(d.getUTCDate(), ende.getUTCDate()))));
  }
  const istFrei = (t, frei) => [0, 6].includes(datum(t).getUTCDay()) || t in (frei || {});
  /** The last day: on a Saturday, Sunday or holiday the next working day counts. */
  function letzterTag(ab, plus, frei) {
    let t = gezaehlt(ab, plus);
    while (istFrei(t, frei)) t = iso(new Date(+datum(t) + 864e5));
    return t;
  }
  /** 2 points: at most one mistake. 1: up to three. */
  const punkte = fehler => (fehler <= 1 ? 2 : fehler <= 3 ? 1 : 0);
  /** How big the learner is, from 0 (an ant) to 1 (the letter fits into one hand). */
  const groesse = (richtig, fehler, alle) => Math.max(0, Math.min(1, richtig / alle - (richtig < alle ? fehler * 0.12 : 0)));
  if (typeof module !== 'undefined') { module.exports = { gezaehlt, letzterTag, punkte, groesse }; return; }

  const lang = t => { const d = datum(t); return d.getUTCDate() + '. ' + MONATE[d.getUTCMonth()]; };
  const mitTag = t => TAGE[datum(t).getUTCDay()] + ', ' + lang(t);
  const STIFTE = { blau: '#9cc0f5', gelb: '#ffd34d', rot: '#ff9d92' };

  window.abenteuerSpiele.brief = (s, w) => {
    const z = w.stand(), marken = new Map();  // line → colour of the pen
    let nr = 0, fehler = 0, richtig = 0, lage = 0, wackel = 0;
    z.zeilen = [6, 8];
    w.modus('reden');

    const meldung = text => { const m = w.el('p', 'ab-drin', text); m.setAttribute('aria-live', 'polite'); return m; };
    const steuer = (...knoepfe) => { const p = w.el('p', 'ab-steuer'); p.append(...knoepfe, w.ueberspringen(s)); return p; };
    const daneben = (b, antwort, text) => { fehler += 1; wackel = 1; w.ton('nein'); b.disabled = true; antwort.textContent = text; };

    /** The letter as a sheet of paper; with "waehle" every line is a button. */
    const blatt = waehle => {
      const l = w.el('ol', 'ab-brief' + (s.umschlag ? ' ab-brief-gelb' : ''));
      l.setAttribute('aria-label', 'Der Brief');
      s.zeilen.forEach(q => {
        const li = w.el('li', marken.has(q.id) ? 'stift-' + marken.get(q.id) : ''), text = w.ersetze(q.text);
        if (waehle) { const b = w.knopf('ab-briefzeile', text, () => waehle(q, b)); b.dataset.zeile = q.id; li.append(b); } else li.append(w.el('span', 'ab-briefzeile', text));
        l.append(li);
      });
      return l;
    };
    const monat = (jahr, m, t, waehle) => {
      const tab = w.el('table', 'ab-monat'), kopf = w.el('tr'), koerper = w.el('tbody');
      tab.append(w.el('caption', '', MONATE[m] + ' ' + jahr));
      ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].forEach(n => { const th = w.el('th', '', n); th.scope = 'col'; kopf.append(th); });
      const oben = w.el('thead'); oben.append(kopf); tab.append(oben, koerper);
      const vor = (new Date(Date.UTC(jahr, m, 1)).getUTCDay() + 6) % 7, anzahl = new Date(Date.UTC(jahr, m + 1, 0)).getUTCDate();
      for (let i = -vor; i < anzahl; i += 7) {
        const tr = w.el('tr');
        for (let k = i; k < i + 7; k++) {
          const td = w.el('td');
          if (k >= 0 && k < anzahl) {
            const tag = iso(new Date(Date.UTC(jahr, m, k + 1)));
            if (tag <= t.ab) td.append(w.el('span', 'ab-tag' + (tag === t.ab ? ' start' : ''), String(k + 1)));
            else {
              const b = w.knopf('ab-tag' + (istFrei(tag, t.frei) ? ' frei' : ''), String(k + 1), () => waehle(tag, b));
              b.setAttribute('aria-label', mitTag(tag));
              b.dataset.tag = tag;
              td.append(b);
            }
          }
          tr.append(td);
        }
        koerper.append(tr);
      }
      return tab;
    };
    const kalender = (t, waehle) => {
      const feld = w.el('div', 'ab-kalender'), von = datum(t.ab), bis = datum(letzterTag(t.ab, t.plus, t.frei));
      for (let d = new Date(Date.UTC(von.getUTCFullYear(), von.getUTCMonth(), 1)); d <= bis; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) feld.append(monat(d.getUTCFullYear(), d.getUTCMonth(), t, waehle));
      return feld;
    };

    function frage() {
      const f = s.fragen[nr], antwort = meldung(nr ? 'Sie sind gewachsen! Der Brief wird kleiner.' : 'Der Brief ist riesig. Mit jeder richtigen Antwort wachsen Sie.');
      const kopf = w.el('p', 'ab-auftrag');
      kopf.append(w.el('span', 'ab-fragenummer', 'Frage ' + (nr + 1) + ' von ' + s.fragen.length), ' ', w.ersetze(f.was));
      const gut = (text, zeile) => {
        richtig += 1;
        if (zeile) marken.set(zeile, f.stift || 'blau');
        w.ton('gut');
        nr += 1;
        const m = w.el('div', 'ab-merke ab-merke-2');
        m.setAttribute('aria-live', 'polite');
        m.append(w.el('p', 'ab-urteil', 'Richtig!'), w.el('p', '', w.ersetze(text)));
        const fertig = nr === s.fragen.length;
        if (fertig) m.append(w.el('p', '', w.ersetze(s.fertig)));
        w.setze(m, steuer(fertig ? w.knopf('ab-knopf', 'Zum Ergebnis', () => w.fertig(s, punkte(fehler))) : w.knopf('ab-knopf', 'Weiter', frage)), blatt());
        zeigeText();
      };
      if (f.zeile) {
        w.setze(kopf, antwort, blatt((q, b) => (q.id === f.zeile ? gut(f.gut, q.id) : daneben(b, antwort, 'Nicht diese Zeile. ' + w.ersetze(q.sonst)))), steuer());
      } else if (f.tag) {
        const t = f.tag, roh = gezaehlt(t.ab, t.plus), ziel = letzterTag(t.ab, t.plus, t.frei);
        const regel = /woche/.test(t.plus) ? 'Eine Woche später ist immer der gleiche Wochentag.' : 'Ein Monat heißt: gleiche Zahl, nächster Monat.';
        w.setze(kopf, antwort, kalender(t, (tag, b) => {
          if (tag === ziel) { gut(mitTag(ziel) + '. ' + f.gut); return; }
          daneben(b, antwort, tag === roh ? 'Fast! Der ' + lang(tag) + ' ist ' + ((t.frei || {})[tag] || 'ein ' + TAGE[datum(tag).getUTCDay()]) + '. Was gilt dann?'
            : tag < ziel ? 'Am ' + lang(tag) + ' sind Sie noch pünktlich. Aber Sie haben länger Zeit. ' + regel : 'Am ' + lang(tag) + ' ist es schon zu spät. ' + regel);
        }), blatt(), steuer());
      } else {
        const auswahl = w.el('div', 'ab-antworten');
        (w.kern.mische || (x => x))(f.wege.slice()).forEach((x, i) => {
          const b = w.knopf('ab-antwort', '', () => (x.gut ? gut(x.darum) : daneben(b, antwort, 'Lieber nicht. ' + w.ersetze(x.darum))));
          b.append(w.el('span', 'ab-buchstabe', 'ABC'[i]), w.el('span', '', w.ersetze(x.text)));
          auswahl.append(b);
        });
        w.setze(kopf, antwort, auswahl, blatt(), steuer());
      }
      zeigeText();
    }

    /** On phones the picture stays in view (style.css); the text must start below it, not behind it. */
    const zeigeText = () => {
      w.zeigeAlles();
      const text = w.feld.querySelector('.ab-auftrag, .ab-merke');
      const verdeckt = w.buehne.getBoundingClientRect().bottom + 8 - (text ? text.getBoundingClientRect().top : Infinity);
      if (getComputedStyle(w.buehne).position === 'sticky' && verdeckt > 0) window.scrollBy({ top: -verdeckt, behavior: 'instant' });
    };

    /** The learner in front of the letter. kulisse: wiese (tall grass), huegel (inside the ant hill) or stiefel (inside the boot). */
    z.eigenesBild = (g, t, b, h) => {
      const p = (x, y, bb, hh, f) => { g.fillStyle = f; g.fillRect(Math.round(x), Math.round(y), Math.ceil(bb), Math.ceil(hh)); };
      const ruhig = w.ruhig.matches, ziel = groesse(richtig, fehler, s.fragen.length), boden = Math.round(h * 0.86);
      lage = ruhig ? ziel : lage + (ziel - lage) * 0.06;
      wackel = ruhig ? 0 : wackel * 0.93;
      if (s.kulisse === 'wiese') {
        p(0, 0, b, h, '#a9dcf0'); p(0, boden, b, h - boden, '#6fa653');
        for (let i = 0; i < b / 9; i++) {  // blades of grass, much higher than the learner
          const x = i * 9 + (i * 7) % 5, hoch = h * (0.55 + ((i * 37) % 40) / 100), biegt = ruhig ? 0 : Math.sin(t / 900 + i) * 2;
          for (let k = 0; k < hoch; k += 3) p(x + biegt * (k / hoch) ** 2 * 3, boden - k, Math.max(1, 5 - 4 * k / hoch), 3, ['#4f9a42', '#6cc25c', '#3f7a34'][i % 3]);
        }
        p(0, boden, b, 2, '#8fc873');
      } else {
        const [f, f2, f3] = s.kulisse === 'huegel' ? ['#7a5538', '#8d6545', '#5e402a'] : ['#2f6b4a', '#3b7f59', '#24543a'];
        p(0, 0, b, h, f);
        for (let i = 0; i < 46; i++) p((i * 53) % b, (i * 31) % boden, 7 + i % 6, 2, i % 2 ? f2 : f3);
        g.fillStyle = 'rgba(255,226,140,0.16)'; [30, 48].forEach(r => { g.beginPath(); g.arc(b * 0.12, h * 0.2, r, 0, 7); g.fill(); });
        p(b * 0.12 - 2, h * 0.2 - 2, 5, 5, '#ffe9a3'); p(0, boden, b, h - boden, f3); p(0, boden, b, 2, f2);
      }
      // the letter, leaning on nothing but its importance
      const hoch = h * (0.8 - 0.52 * lage), breit = hoch * 0.78, dx = Math.sin(t / 28) * wackel * 3, x0 = b * 0.94 - breit + dx - (1 - lage) * 4, y0 = boden + 3 - hoch;
      if (s.umschlag) { p(x0 - 5, y0 + hoch * 0.3, breit + 10, hoch * 0.7, '#d99a00'); p(x0 - 4, y0 + hoch * 0.3 + 1, breit + 8, hoch * 0.7 - 2, '#ffd34d'); }
      p(x0 + 2, y0 + 2, breit, hoch, 'rgba(36,28,51,0.25)'); p(x0 - 1, y0 - 1, breit + 2, hoch + 1, '#6b6480'); p(x0, y0, breit, hoch, '#fffdf2');
      const schritt = hoch / (s.zeilen.length + 1.6);
      s.zeilen.forEach((q, i) => {
        const y = y0 + schritt * (i + 0.8), l = breit * (0.45 + ((q.text.length * 13) % 40) / 100);
        if (marken.has(q.id)) p(x0 + breit * 0.06, y - schritt * 0.2, l + breit * 0.06, schritt * 0.75, STIFTE[marken.get(q.id)]);
        p(x0 + breit * 0.09, y, l, Math.max(1, schritt * 0.28), i ? '#9a94ad' : '#39406b');
      });
      const gr = Math.max(3, breit * 0.13); g.fillStyle = 'rgba(192,57,43,0.8)'; g.beginPath(); g.arc(x0 + breit * 0.84, y0 + hoch - gr * 1.4, gr, 0, 7); g.fill();  // the seal
      // who brought it, always the same size; the learner grows
      g.imageSmoothingEnabled = false;
      const bei = w.bilder.figur(w.person(s.bei).aussehen, 'rechts', 0), ich = w.bilder.figur(w.held().aussehen, 'rechts', 0), k = Math.min(0.62 + 1.75 * lage, (h * 0.92) / ich.height);
      g.drawImage(bei, Math.round(b * 0.04), boden + 4 - bei.height);
      const hub = ruhig ? 0 : Math.abs(Math.sin(t / 260)) * lage * 2;
      g.drawImage(ich, Math.round(b * 0.36 - ich.width * k / 2), Math.round(boden + 4 - ich.height * k - hub), Math.round(ich.width * k), Math.round(ich.height * k));
    };
    frage();
  };
})();
