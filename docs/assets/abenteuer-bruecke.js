// Building bridges in a game (```abenteuer, scene with "art: bruecke"). The year is a sea: free days are islands, working days are
// water, days of leave are planks. First the learner says which feasts are legal holidays here (tage), then lays the few planks
// (bretter) so that the longest chain of free days comes out, then answers one question (zusatz).
// The content, the holidays and the same longest chain are checked in build.py; the rules are tested in bruecke.test.js.
(function () {
  'use strict';
  const Aufgabe = typeof module !== 'undefined' ? require('./abenteuer-aufgabe.js') : window.abenteuerAufgabe;
  const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const TAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  const datum = t => new Date(t + 'T00:00:00Z');
  const spaeter = (t, n) => new Date(+datum(t) + n * 864e5).toISOString().slice(0, 10);
  const wochenende = t => [0, 6].includes(datum(t).getUTCDay());
  /** Every day of the scene: { tag, frei: weekend or legal holiday, fest: its name, sperre: why no leave is possible }. */
  function reihe(s) {
    const alle = [];
    for (let t = s.von; t <= s.bis; t = spaeter(t, 1)) {
      const fest = s.tage.find(x => x.tag === t && x.frei);
      alle.push({ tag: t, frei: Boolean(fest) || wochenende(t), fest: fest && fest.name, sperre: (s.sperre || {})[t] });
    }
    return alle;
  }
  /** The longest chain of free days in a row when leave is taken on these days: { von, bis, laenge }. */
  function kette(s, urlaub) {
    let best = { laenge: 0 }, lauf = null;
    reihe(s).forEach(d => {
      if (!d.frei && !urlaub.includes(d.tag)) { lauf = null; return; }
      lauf = lauf ? { von: lauf.von, bis: d.tag, laenge: lauf.laenge + 1 } : { von: d.tag, bis: d.tag, laenge: 1 };
      if (lauf.laenge > best.laenge) best = lauf;
    });
    return best;
  }
  /** The longest chain that is possible with the planks, and the days of leave it needs. */
  function beste(s) {
    const alle = reihe(s);
    let best = { laenge: 0, urlaub: [] };
    alle.forEach((_, i) => {
      const urlaub = [];
      for (let k = i; k < alle.length; k++) {
        if (!alle[k].frei) { if (alle[k].sperre || urlaub.length === s.bretter) break; urlaub.push(alle[k].tag); }
        if (k - i + 1 > best.laenge) best = { von: alle[i].tag, bis: alle[k].tag, laenge: k - i + 1, urlaub: urlaub.slice() };
      }
    });
    return best;
  }
  /** 2 points: at most one mistake. 1: up to three. */
  const { punkte } = Aufgabe;
  if (typeof module !== 'undefined') { module.exports = { reihe, kette, beste, punkte }; return; }

  const kurzTag = t => { const d = datum(t); return d.getUTCDate() + '. ' + MONATE[d.getUTCMonth()]; };
  const mitTag = t => TAGE[datum(t).getUTCDay()] + ', ' + kurzTag(t);
  const HIMMEL = { ostern: ['#bfe6f5', '#8fc873', '#4f9a42'], mai: ['#a9dcf0', '#79b45f', '#3f7a34'], winter: ['#26305c', '#eef3f8', '#c3d3e2'] };

  window.abenteuerSpiele.bruecke = class extends Aufgabe {
    static art = 'bruecke'; static anfang = '.ab-auftrag, .ab-merke';

    starte() {
      const { s, w, z, zeigeText, mitUeberspringen: steuer } = this;
      const alle = reihe(s), ziel = beste(s), gefunden = new Set();
      let urlaub = [], fehler = 0, versuch = 0, blick = 0, kamera = 0, gang = null;  // gang: the walk over the bridge
      w.modus('reden');

      const meldung = text => { const m = w.el('p', 'ab-drin', text); m.setAttribute('aria-live', 'polite'); return m; };
      const kopf = (nr, text) => { const p = w.el('p', 'ab-auftrag'); p.append(w.el('span', 'ab-fragenummer', nr), ' ', w.ersetze(text)); return p; };

      /** Step 1: which feasts are legal holidays in this Land? */
      function feste() {
        const echte = s.tage.filter(x => x.frei).length, liste = w.el('div', 'ab-festliste'), antwort = meldung('Gefunden: 0 von ' + echte + '.');
        const weiter = w.knopf('ab-knopf', 'Weiter zu den Brettern', bauen);
        weiter.hidden = true;
        s.tage.forEach(x => {
          const b = w.knopf('ab-fest', '', () => {
            blick = alle.findIndex(d => d.tag === x.tag);
            b.disabled = true;
            if (x.frei) { gefunden.add(x.tag); b.classList.add('richtig'); w.ton('gut'); } else { fehler += 1; b.classList.add('falsch'); w.ton('nein'); }
            antwort.textContent = (x.frei ? '★ Richtig: ' : 'Nein: ') + w.ersetze(x.darum) + ' Gefunden: ' + gefunden.size + ' von ' + echte + '.';
            if (gefunden.size === echte) { [...liste.children].forEach(k => { k.disabled = true; }); weiter.hidden = false; weiter.focus({ preventScroll: true }); }
          });
          b.dataset.tag = x.tag;
          b.append(w.el('strong', '', x.name), w.el('span', '', mitTag(x.tag)));
          liste.append(b);
        });
        w.setze(kopf('Schritt 1', 'Welche Tage sind ' + s.land + ' gesetzliche Feiertage? Tippen Sie nur diese an.'), antwort, liste, steuer(weiter));
        zeigeText();
      }

      /** The weeks as one calendar. Free days are marked, working days are buttons for a plank. */
      const kalender = lege => {
        const tab = w.el('table', 'ab-monat ab-planken'), koerper = w.el('tbody'), kopfzeile = w.el('tr'), oben = w.el('thead');
        const a = datum(s.von), e = datum(s.bis), monate = [a, e].map(d => MONATE[d.getUTCMonth()] + (a.getUTCFullYear() !== e.getUTCFullYear() ? ' ' + d.getUTCFullYear() : ''));
        tab.append(w.el('caption', '', [...new Set(monate)].join(' und ') + (a.getUTCFullYear() === e.getUTCFullYear() ? ' ' + a.getUTCFullYear() : '')));
        ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].forEach(n => { const th = w.el('th', '', n); th.scope = 'col'; kopfzeile.append(th); });
        oben.append(kopfzeile); tab.append(oben, koerper);
        const start = spaeter(s.von, -((a.getUTCDay() + 6) % 7));
        for (let t = start; t <= s.bis; t = spaeter(t, 7)) {
          const tr = w.el('tr');
          for (let k = 0; k < 7; k++) {
            const tag = spaeter(t, k), d = alle.find(x => x.tag === tag), td = w.el('td'), nr = String(datum(tag).getUTCDate()) + (datum(tag).getUTCDate() === 1 ? '.' + (datum(tag).getUTCMonth() + 1) + '.' : '');
            if (d && (d.frei || d.sperre)) {
              const f = w.el('span', 'ab-tag ' + (d.fest ? 'fest' : d.frei ? 'frei' : 'zu'), nr);
              f.append(w.el('small', '', d.fest ? '★' : d.frei ? 'frei' : '✕'));
              f.title = d.fest || d.sperre || '';
              td.append(f);
            } else if (d) {
              const b = w.knopf('ab-tag', nr, () => lege(tag, b));
              b.append(w.el('small', '', '·'));
              b.setAttribute('aria-label', mitTag(tag));
              b.setAttribute('aria-pressed', 'false');
              b.dataset.tag = tag;
              td.append(b);
            }
            tr.append(td);
          }
          koerper.append(tr);
        }
        return tab;
      };

      /** Step 2: lay the planks and walk. */
      function bauen() {
        const rest = () => 'Noch ' + (s.bretter - urlaub.length) + (s.bretter - urlaub.length === 1 ? ' Brett' : ' Bretter') + ' da.', antwort = meldung(rest());
        const los = w.knopf('ab-knopf', 'Über die Brücke gehen', gehen);
        const tab = kalender((tag, b) => {
          gang = null;  // the figure climbs out of the water at once
          blick = alle.findIndex(d => d.tag === tag);
          if (urlaub.includes(tag)) urlaub = urlaub.filter(t => t !== tag);
          else if (urlaub.length === s.bretter) { antwort.textContent = 'Sie haben kein Brett mehr. Nehmen Sie zuerst eins weg: Tippen Sie auf einen Tag mit Brett.'; w.ton('nein'); return; }
          else { urlaub.push(tag); w.ton('tick'); }
          const liegt = urlaub.includes(tag);
          b.setAttribute('aria-pressed', String(liegt));
          b.lastChild.textContent = liegt ? '▬' : '·';
          antwort.textContent = mitTag(tag) + (liegt ? ': Brett liegt. ' : ': Brett ist weg. ') + rest();
        });
        const sperre = Object.entries(s.sperre || {}).map(([t, warum]) => w.el('li', '', '✕ ' + mitTag(t) + ': ' + w.ersetze(warum)));
        const zu = w.el('ul', 'ab-sperre'); zu.append(...sperre);
        function gehen() {
          if (gang) return;
          const k = kette(s, urlaub), fertig = k.laenge === ziel.laenge;
          versuch += 1;
          if (!fertig) fehler += 1;
          const loesung = !fertig && versuch >= 3;
          gang = { von: alle.findIndex(d => d.tag === k.von), bis: alle.findIndex(d => d.tag === k.bis), gut: fertig, seit: performance.now() };
          blick = gang.bis;
          w.ton(fertig ? 'gut' : 'nein');
          const satz = 'Sie haben ' + k.laenge + ' freie Tage am Stück, vom ' + kurzTag(k.von) + ' bis zum ' + kurzTag(k.bis) + '. ';
          if (!fertig && !loesung) {
            antwort.textContent = 'Platsch! ' + satz + 'Mit ' + s.bretter + ' Brettern gehen ' + ziel.laenge + ' Tage. Legen Sie die Bretter anders.';
            const dieser = gang;
            window.setTimeout(() => { if (gang === dieser) gang = null; }, 1600);
            return;
          }
          if (loesung) { urlaub = ziel.urlaub.slice(); gang = { von: alle.findIndex(d => d.tag === ziel.von), bis: alle.findIndex(d => d.tag === ziel.bis), gut: true, seit: performance.now() }; blick = gang.bis; }
          frage((loesung ? 'So liegt die längste Brücke: Urlaub am ' + ziel.urlaub.map(kurzTag).join(', ') + '. Das sind ' + ziel.laenge + ' freie Tage am Stück. ' : 'Die Brücke hält! ' + satz) + 'Dafür brauchen Sie nur ' + ziel.urlaub.length + ' Tage Urlaub.');
        }
        w.setze(kopf('Schritt 2', s.bretter + ' Tage Urlaub sind ' + s.bretter + ' Bretter. Legen Sie sie auf Arbeitstage. Bauen Sie die längste Brücke: so viele freie Tage am Stück wie möglich.'),
          antwort, ...(sperre.length ? [zu] : []), tab, w.el('p', 'ab-legende', '★ Feiertag · frei = Wochenende · ▬ Ihr Brett' + (sperre.length ? ' · ✕ hier geht kein Urlaub' : '')), steuer(los));
        zeigeText();
      }

      /** Step 3: one question about work and pay on these days. */
      function frage(gebaut) {
        const m = w.el('div', 'ab-merke ab-merke-2'), antwort = meldung(''), auswahl = w.el('div', 'ab-antworten');
        m.setAttribute('aria-live', 'polite');
        m.append(w.el('p', 'ab-urteil', gebaut));
        (w.kern.mische || (x => x))(s.zusatz.wege.slice()).forEach((x, i) => {
          const b = w.knopf('ab-antwort', '', () => {
            if (!x.gut) { fehler += 1; w.ton('nein'); b.disabled = true; antwort.textContent = 'Nein. ' + w.ersetze(x.darum); return; }
            w.ton('gut');
            const r = w.el('div', 'ab-merke ab-merke-2');
            r.setAttribute('aria-live', 'polite');
            r.append(w.el('p', 'ab-urteil', 'Richtig!'), w.el('p', '', w.ersetze(x.darum)), w.el('p', '', w.ersetze(s.fertig)));
            w.setze(r, steuer(w.knopf('ab-knopf', 'Zum Ergebnis', () => w.fertig(s, punkte(fehler), fehler))));
            zeigeText();
          });
          b.append(w.el('span', 'ab-buchstabe', 'ABC'[i]), w.el('span', '', w.ersetze(x.text)));
          auswahl.append(b);
        });
        w.setze(m, kopf('Schritt 3', s.zusatz.was), antwort, auswahl, steuer());
        zeigeText();
      }

      /** The sea of days, one tile per day; the camera follows the last day that was touched. */
      z.eigenesBild = (g, t, b, h) => {
        const p = (x, y, bb, hh, f) => { g.fillStyle = f; g.fillRect(Math.round(x), Math.round(y), Math.ceil(bb), Math.ceil(hh)); };
        const [himmel, gras, dunkel] = HIMMEL[s.kulisse], ruhig = w.ruhig.matches, breit = Math.max(20, b / alle.length), wasser = Math.round(h * 0.72), ganz = breit * alle.length;
        let figurX = blick >= 0 ? breit * 0.5 : 0, nass = false;
        if (gang) {
          const weg = ruhig ? 1 : Math.min(1, (t - gang.seit) / 1500);
          figurX = (gang.von + 0.5 + (gang.bis - gang.von + (gang.gut ? 0 : 0.9)) * Math.max(0, weg)) * breit;
          nass = !gang.gut && weg > 0.92;
        } else figurX = 0.5 * breit;
        const soll = Math.max(0, Math.min(ganz - b, (gang ? figurX : (blick + 0.5) * breit) - b / 2));
        kamera = ruhig ? soll : kamera + (soll - kamera) * 0.12;
        const ox = Math.max(0, kamera);
        p(0, 0, b, h, himmel);
        if (s.kulisse === 'winter') { for (let i = 0; i < 26; i++) p((i * 47) % b, (i * 29) % (h * 0.5), 1, 1, '#ffe9a3'); p(b * 0.86, 8, 9, 9, '#fff3c9'); }
        else { p(b * 0.08, 7, 11, 11, '#ffd34d'); [[0.3, 12], [0.62, 7], [0.85, 16]].forEach(([x, y]) => { p(b * x, y, 22, 5, '#ffffff'); p(b * x + 5, y - 3, 11, 4, '#ffffff'); }); }
        p(0, wasser, b, h - wasser, '#2f7fb0');
        for (let i = 0; i < b / 9; i++) p((i * 23 + (ruhig ? 0 : t / 60)) % b, wasser + 4 + (i * 7) % Math.max(5, h - wasser - 6), 6, 1, i % 2 ? '#6fb3d9' : '#24688f');
        alle.forEach((d, i) => {
          const x = i * breit - ox;
          if (x < -breit || x > b) return;
          const bekannt = !d.fest || gefunden.has(d.tag) || wochenende(d.tag), land = d.frei && bekannt;
          if (land) {
            p(x, wasser - 4, breit, h - wasser + 4, '#e3c98d'); p(x, wasser - 7, breit, 5, gras); p(x, wasser - 3, breit, 1, dunkel);
            if (d.fest && gefunden.has(d.tag)) {  // the flag of a holiday, with an egg, a wreath or a tree
              const m = x + breit / 2; p(m, wasser - 34, 1, 28, '#5a3d27'); p(m + 1, wasser - 34, 9, 6, '#d92d20'); p(m + 4, wasser - 32, 2, 2, '#ffd34d');
              if (s.kulisse === 'ostern') { p(m - 7, wasser - 13, 5, 7, '#ec6ba6'); p(m - 7, wasser - 10, 5, 1, '#ffffff'); }
              if (s.kulisse === 'mai') { p(m - 3, wasser - 26, 7, 2, '#4f9a42'); p(m - 4, wasser - 24, 1, 9, '#ec6ba6'); p(m + 4, wasser - 24, 1, 9, '#2563eb'); }
              if (s.kulisse === 'winter') { p(m - 8, wasser - 12, 7, 5, '#3f7a34'); p(m - 6, wasser - 17, 3, 5, '#4f9a42'); p(m - 5, wasser - 19, 1, 2, '#ffd34d'); }
            }
          } else if (urlaub.includes(d.tag)) { p(x, wasser - 5, breit, 4, '#a8703f'); p(x, wasser - 5, breit, 1, '#d39a63'); p(x + breit / 2, wasser - 4, 1, 3, '#7b4a2a'); p(x + 2, wasser - 1, 2, 9, '#7b4a2a'); p(x + breit - 4, wasser - 1, 2, 9, '#7b4a2a'); }
          else if (d.sperre) { p(x + breit / 2 - 4, wasser - 2, 9, 7, '#6b6480'); p(x + breit / 2 - 2, wasser - 6, 5, 5, '#8d86a3'); }
          g.fillStyle = land ? '#5a3d27' : '#ffffff'; g.font = '8px Arial'; g.textAlign = 'center';
          g.fillText(String(datum(d.tag).getUTCDate()), Math.round(x + breit / 2), h - 4);
        });
        g.imageSmoothingEnabled = false;
        const ich = w.bilder.figur(w.held().aussehen, gang ? 'rechts' : 'unten', gang && !ruhig && !nass ? 1 + Math.floor(t / 140) % 2 : 0);
        const fx = Math.round(figurX - ox - ich.width / 2);
        if (nass) { p(fx - 2, wasser, ich.width + 4, 2, '#e8f6fb'); p(fx + 3, wasser - 7, 2, 5, '#e8f6fb'); p(fx + ich.width - 4, wasser - 9, 2, 6, '#e8f6fb'); g.drawImage(ich, 0, 0, ich.width, Math.round(ich.height * 0.45), fx, wasser - Math.round(ich.height * 0.4), ich.width, Math.round(ich.height * 0.45)); }
        else g.drawImage(ich, fx, wasser - 5 - ich.height + 2);
      };
      feste();
    }
  };
})();
