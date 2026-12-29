// The way through the offices in a game (```abenteuer, scene with "art: laufzettel"). One founder after the other tells the learner about a
// business idea; the learner ticks on a slip which of six stations this person really needs before and at the start. Then the founder walks
// down the street, and the page explains every station. The content is checked in build.py; the rules are tested in laufzettel.test.js.
(function () {
  'use strict';
  const STATIONEN = ['auslaenderbehoerde', 'foerderung', 'handwerksrolle', 'erlaubnis', 'gewerbeamt', 'finanzamt'];
  /** Stations ticked although nobody needs them, and stations forgotten. */
  const vergleich = (braucht, wahl) => ({ zuviel: STATIONEN.filter(x => wahl.includes(x) && !braucht.includes(x)), fehlt: STATIONEN.filter(x => braucht.includes(x) && !wahl.includes(x)) });
  /** One wrong station may happen, with more than three it was guessing. */
  const punkte = fehler => (fehler <= 1 ? 2 : fehler <= 3 ? 1 : 0);
  if (typeof module !== 'undefined') { module.exports = { STATIONEN, vergleich, punkte }; return; }

  const NAME = { auslaenderbehoerde: 'Ausländerbehörde', foerderung: 'Fördergeld', handwerksrolle: 'Handwerksrolle', erlaubnis: 'Erlaubnis', gewerbeamt: 'Gewerbeamt', finanzamt: 'Finanzamt' };
  const FARBE = { auslaenderbehoerde: '#2f6fb7', foerderung: '#c98a12', handwerksrolle: '#a8522c', erlaubnis: '#7c3aed', gewerbeamt: '#15803d', finanzamt: '#5b6780' };
  const SONST = { auslaenderbehoerde: 'Hier nicht nötig.', foerderung: 'Hier geht es nicht um Fördergeld.', handwerksrolle: 'Das ist kein Handwerk mit Meisterpflicht.', erlaubnis: 'Dafür braucht man keine besondere Erlaubnis.', gewerbeamt: 'Ein freier Beruf wird nicht beim Gewerbeamt angemeldet.', finanzamt: 'Das Finanzamt braucht jede Firma.' };
  // one sign per station, drawn in a field of 10 x 10
  const ZEICHEN = {
    auslaenderbehoerde: p => { p(2, 0, 6, 10); p(1, 1, 8, 8); p(0, 3, 10, 4); p(4, 1, 2, 8, 1); p(1, 4, 8, 1, 1); },
    foerderung: p => { p(2, 0, 6, 10); p(1, 1, 8, 8); p(0, 3, 10, 4); p(4, 2, 3, 1, 1); p(3, 3, 1, 4, 1); p(4, 7, 3, 1, 1); p(2, 4, 4, 1, 1); },
    handwerksrolle: p => { p(1, 0, 8, 4); p(4, 4, 2, 6); },
    erlaubnis: p => { p(0, 3, 4, 4); p(1, 4, 2, 2, 1); p(4, 4, 6, 2); p(7, 6, 1, 2); p(9, 6, 1, 2); },
    gewerbeamt: p => { p(0, 0, 10, 3); p(1, 3, 8, 7); p(2, 5, 3, 3, 1); p(6, 5, 2, 5, 1); },
    finanzamt: p => { p(1, 0, 8, 10); p(3, 2, 4, 1, 1); p(3, 4, 4, 1, 1); p(3, 6, 1, 2, 1); p(5, 6, 2, 2, 1); },
  };
  const wolke = (g, x, y, m, f) => { g.fillStyle = f; g.fillRect(x, y, m * 30, m * 7); g.fillRect(x + m * 5, y - m * 5, m * 12, m * 6); g.fillRect(x + m * 15, y - m * 3, m * 9, m * 4); };
  const KULISSE = {
    wolken(g, b, h, t, ruhig, m) {
      g.fillStyle = '#8fcdf0'; g.fillRect(0, 0, b, h); const w = ruhig ? 0 : t / 110;
      for (let i = 0; i < 5; i++) wolke(g, (i * b * 0.31 + w) % (b * 1.3) - b * 0.2, h * (0.1 + (i * 37 % 30) / 100), m, '#ffffff');
      g.fillStyle = '#ffd34d'; g.fillRect(b * 0.86, h * 0.05, m * 14, m * 14); g.fillStyle = '#fff3c4'; g.fillRect(b * 0.86 + m * 2, h * 0.05 + m * 2, m * 10, m * 10);
      g.fillStyle = '#eef6fb'; g.fillRect(0, h * 0.8, b, h); for (let x = 0; x < b; x += m * 18) g.fillRect(x, h * 0.8 - m * 3, m * 12, m * 4);
    },
    strasse(g, b, h, t, ruhig, m) {
      g.fillStyle = '#bfe0ee'; g.fillRect(0, 0, b, h);
      for (let i = 0, x = -m * 4; x < b; i++) { const q = m * (22 + (i * 13) % 15), hh = h * (0.4 + ((i * 3) % 4) * 0.07); g.fillStyle = ['#f0d29a', '#d9a58a', '#b9c9d8', '#e6c7a0'][i % 4]; g.fillRect(x, h * 0.8 - hh, q, hh); g.fillStyle = '#a5533c'; g.fillRect(x - m, h * 0.8 - hh - m * 4, q + m * 2, m * 5); x += q; }
      g.fillStyle = '#c9c4cf'; g.fillRect(0, h * 0.8, b, h); g.fillStyle = '#b3adbb'; g.fillRect(0, h * 0.8, b, m * 2); for (let x = 0; x < b; x += m * 20) g.fillRect(x, h * 0.8, m, h);
    },
    abend(g, b, h, t, ruhig, m) {
      g.fillStyle = '#3a2f63'; g.fillRect(0, 0, b, h); g.fillStyle = '#7a4a78'; g.fillRect(0, h * 0.45, b, h); g.fillStyle = '#c96f6a'; g.fillRect(0, h * 0.66, b, h);
      for (let i = 0; i < 26; i++) { g.fillStyle = !ruhig && (Math.floor(t / 420) + i) % 7 === 0 ? '#ffffff' : '#c9bfe6'; g.fillRect((i * 97) % b, (i * 41) % (h * 0.4), m, m); }
      for (let x = 0, i = 0; x < b; x += m * 9, i++) { const y = h * 0.09 + Math.sin(x / b * Math.PI * 3) ** 2 * h * 0.06; g.fillStyle = ['#ffd34d', '#ec6ba6', '#7cf0c0', '#8fd0ff'][i % 4]; g.fillRect(x, y, m * 3, m * 4); g.fillStyle = '#241c33'; g.fillRect(x, y - m, m * 9, m * 0.7); }
      g.fillStyle = '#5a4f6e'; g.fillRect(0, h * 0.8, b, h); g.fillStyle = '#4b415e'; for (let x = 0; x < b; x += m * 20) g.fillRect(x, h * 0.8, m, h);
    },
  };

  /** laufzettel: kulisse, frage, auftakt, gruender [{wer (id in team), sagt, braucht: [stations], warum: {station: reason}, danach}], fertig */
  window.abenteuerSpiele.laufzettel = (s, w) => {
    const z = w.stand();
    let nr = 0, fehler = 0, wahl = [], lage = 'zu', seit = performance.now();
    w.buehne.closest('.abenteuer').dataset.art = 'laufzettel';
    z.zeilen = [6, 8];
    z.eigenesBild = (g, t, b, h) => {
      const ruhig = w.ruhig.matches, m = Math.max(1, h / 130), k = h * 0.52 / 50, f = s.gruender[Math.min(nr, s.gruender.length - 1)], a = w.team[f.wer].aussehen;
      KULISSE[s.kulisse](g, b, h, t, ruhig, m);
      g.imageSmoothingEnabled = false;
      const weg = lage !== 'zeigt' ? 0 : ruhig ? 1 : Math.min(1, (t - seit) / 2600), feld = b * 0.97 / 6, breite = Math.min(feld * 0.88, m * 40);
      STATIONEN.forEach((id, i) => {
        const x = b * 0.015 + feld * i + (feld - breite) / 2, y = h * 0.3, hoch = h * 0.52, an = wahl.includes(id), da = lage === 'zeigt' && weg >= (i + 0.7) / 6.4, noetig = f.braucht.includes(id);
        g.fillStyle = 'rgba(20,10,30,0.28)'; g.fillRect(x + m * 2, y + m * 2, breite, hoch);
        g.fillStyle = '#fff8e8'; g.fillRect(x, y, breite, hoch); g.fillStyle = FARBE[id]; g.fillRect(x - m, y - m * 3, breite + m * 2, h * 0.2);
        g.fillStyle = '#5a3d27'; g.fillRect(x + breite / 2 - m * 5, y + hoch - m * 19, m * 10, m * 19); g.fillStyle = an || da && noetig ? '#ffd34d' : '#3a2a20'; g.fillRect(x + breite / 2 - m * 4, y + hoch - m * 18, m * 8, m * 18);
        const q = Math.min(m * 1.7, breite / 13), zx = x + breite / 2 - q * 5, zy = y + h * 0.1 - m * 3 - q * 5;
        ZEICHEN[id]((dx, dy, br, ho, innen) => { g.fillStyle = innen ? FARBE[id] : '#ffffff'; g.fillRect(zx + dx * q, zy + dy * q, br * q + 0.5, ho * q + 0.5); });
        if (an && lage !== 'zeigt') { g.fillStyle = '#ffd34d'; g.fillRect(x - m, y - m * 7, breite + m * 2, m * 3); }
        if (da && (an || noetig)) {  // tick, or cross for a wrong decision
          const X = x + breite / 2, Y = y - m * 14, ok = an === noetig; g.fillStyle = ok ? '#15803d' : '#d92d20'; g.fillRect(X - m * 7, Y - m * 5, m * 14, m * 14); g.fillStyle = '#ffffff';
          if (ok) { for (let c = 0; c < 3; c++) g.fillRect(X - m * (5 - c), Y + m * (2 + c), m * 2, m * 2); for (let c = 0; c < 6; c++) g.fillRect(X + m * (c - 2), Y + m * (4 - c), m * 2, m * 2); }
          else for (let c = 0; c < 8; c++) { g.fillRect(X + m * (c - 4), Y + m * (c - 2), m * 2, m * 2); g.fillRect(X + m * (3 - c), Y + m * (c - 2), m * 2, m * 2); }
        }
      });
      if (lage === 'zu') return;
      const X = b * (0.09 + weg * 0.84), geht = lage === 'zeigt' && weg < 1, hupf = geht ? Math.floor(t / 130) % 2 * m * 1.5 : 0;
      if (a.wesen) { const bild = w.bilder.figur(a, 'rechts', geht ? Math.floor(t / 130) % 2 : 0), q = h * 0.4 / bild.height; g.drawImage(bild, X - bild.width * q / 2, h * 0.98 - bild.height * q - hupf, bild.width * q, bild.height * q); }
      else { const bild = w.bilder.pose(a, { blick: 'an', gesicht: lage === 'zeigt' ? 'laecheln' : 'ernst', haende: lage === 'zeigt' ? 'tasche' : 'offen', haltung: 'aufrecht' }); g.drawImage(bild, X - 17 * k, h * 0.99 - 52 * k - hupf, bild.width * k, bild.height * k); }
    };
    const zeige = neu => { lage = neu; seit = performance.now(); };
    const steuer = (klasse, text, tun, ...mehr) => { const e = w.el('p', 'ab-steuer'); e.append(w.knopf('ab-knopf ' + klasse, text, tun), ...mehr); return e; };
    const zeigeText = () => {  // on phones the picture stays in view (style.css); the text starts below it
      w.zeigeAlles();
      const text = w.feld.querySelector('.ab-dialog, .ab-antwortkasten, .ab-auftrag'), verdeckt = w.buehne.getBoundingClientRect().bottom + 8 - (text ? text.getBoundingClientRect().top : Infinity);
      if (getComputedStyle(w.buehne).position === 'sticky' && verdeckt > 0) window.scrollBy({ top: -verdeckt, behavior: 'instant' });
    };
    function idee() {
      const f = s.gruender[nr], wer = w.team[f.wer], bild = w.bilder.portrait(wer.aussehen, 'froh'), e = w.el('div', 'ab-dialog'), r = w.el('div', 'ab-rede'), name = w.el('p', 'ab-name', wer.name), feld = w.el('div', 'ab-karten ab-rollen ab-stationen');
      wahl = []; zeige('fragt');
      bild.className = 'ab-portrait'; bild.setAttribute('aria-hidden', 'true');
      name.append(w.el('small', '', wer.rolle + ' · Laufzettel ' + (nr + 1) + ' von ' + s.gruender.length));
      r.append(name, w.el('p', 'ab-text', w.ersetze(f.sagt))); e.append(bild, r);
      const los = steuer('ab-losgehen', 'Losgehen', gehen, w.ueberspringen(s));
      los.firstChild.disabled = true;
      feld.setAttribute('role', 'group'); feld.setAttribute('aria-label', 'Laufzettel');
      feld.append(...STATIONEN.map(id => { const kn = w.knopf('ab-stellung ab-station-' + id, NAME[id], () => { wahl = wahl.includes(id) ? wahl.filter(x => x !== id) : [...wahl, id]; kn.setAttribute('aria-pressed', String(wahl.includes(id))); los.firstChild.disabled = !wahl.length; w.ton('tick'); }); kn.setAttribute('aria-pressed', 'false'); return kn; }));
      w.setze(e, w.el('p', 'ab-frage', w.ersetze(s.frage)), feld, los);
      zeigeText();
    }
    function gehen() {
      const f = s.gruender[nr], d = vergleich(f.braucht, wahl), falsch = d.zuviel.length + d.fehlt.length, l = w.el('ul', 'ab-klappenliste'), letzter = nr + 1 === s.gruender.length;
      fehler += falsch; zeige('zeigt'); w.ton('stempel'); setTimeout(() => w.ton(falsch ? 'nein' : 'gut'), 300);
      STATIONEN.filter(id => f.braucht.includes(id) || wahl.includes(id)).forEach(id => {
        const zuviel = d.zuviel.includes(id), fehlt = d.fehlt.includes(id), li = w.el('li', zuviel || fehlt ? 'falsch' : '');
        li.append(w.el('strong', '', (zuviel ? '✗ Zu viel: ' : fehlt ? '✗ Vergessen: ' : '✓ ') + NAME[id] + '. '), w.ersetze((f.warum || {})[id] || SONST[id])); l.append(li);
      });
      const kasten = w.el('div', 'ab-antwortkasten ' + (falsch ? 'falsch' : 'gut'));
      kasten.append(w.el('strong', '', falsch ? '✗ Nicht ganz. ' : '✓ Genau richtig! '), w.ersetze(f.danach));
      w.setze(kasten, l, steuer('ab-naechste', letzter ? 'Feierabend' : 'Nächste Idee', () => { if (letzter) schluss(); else { nr += 1; idee(); } }));
      zeigeText();
    }
    function schluss() {
      zeige('zu'); w.ton('aufstieg');
      w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.fertig)), steuer('', 'Zum Ergebnis', () => w.fertig(s, punkte(fehler))));
      zeigeText();
    }
    w.modus('spiel');
    w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.auftakt)), steuer('ab-aufklappen', 'Laufzettel nehmen', () => { w.ton('kapitel'); idee(); }, w.ueberspringen(s)));
    zeigeText();
  };
})();
