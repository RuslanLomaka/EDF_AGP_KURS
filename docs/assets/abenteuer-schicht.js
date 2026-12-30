// A shift plan in a game (```abenteuer, scene with "art: schicht"): the learner moves the beginning and the breaks of a working day until it
// follows the law: 11 hours of rest since yesterday, breaks long enough, not at the edge, never more than 6 hours in one go. The end
// follows by itself from the hours of work. build.py checks that every plan can be solved; the rules are tested in schicht.test.js.
(function () {
  'use strict';
  const Aufgabe = typeof module !== 'undefined' ? require('./abenteuer-aufgabe.js') : window.abenteuerAufgabe;
  const SCHRITT = 15;
  const min = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
  const uhr = n => Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
  const dauer = n => [Math.floor(n / 60) ? Math.floor(n / 60) + ' Std.' : '', n % 60 ? n % 60 + ' Min.' : ''].filter(Boolean).join(' ') || '0 Min.';
  /** plan: {beginn, pausen: [{ab, lang}]} in minutes; a break of 0 minutes is none */
  const ende = (s, plan) => plan.beginn + s.arbeit * 60 + plan.pausen.reduce((n, p) => n + p.lang, 0);
  /** The first thing that is wrong with a plan, '' when it is right. */
  function fehler(s, plan) {
    const pausen = plan.pausen.filter(p => p.lang).sort((a, b) => a.ab - b.ab), schluss = ende(s, plan), summe = pausen.reduce((n, p) => n + p.lang, 0);
    if (s.gestern && plan.beginn + 24 * 60 - min(s.gestern) < 11 * 60) return 'ruhe';
    if (pausen.some(p => p.ab <= plan.beginn || p.ab + p.lang >= schluss)) return 'rand';
    if (pausen.some((p, i) => i && p.ab < pausen[i - 1].ab + pausen[i - 1].lang)) return 'doppelt';
    if (summe < (s.arbeit > 9 ? 45 : s.arbeit > 6 ? 30 : 0)) return 'kurz';
    let ab = plan.beginn, lang = 0;
    pausen.forEach(p => { lang = Math.max(lang, p.ab - ab); ab = p.ab + p.lang; });
    if (Math.max(lang, schluss - ab) > 6 * 60) return 'lang';
    if (s.sperre && pausen.some(p => p.ab < min(s.sperre.bis) && p.ab + p.lang > min(s.sperre.von))) return 'sperre';
    if (schluss > min(s.bis)) return 'spaet';
    return '';
  }
  const { punkte } = Aufgabe;  // plans that were wrong
  if (typeof module !== 'undefined') { module.exports = { fehler, ende, punkte, min, uhr, dauer }; return; }

  const GRUND = {
    ruhe: s => 'Zu früh! Gestern war um ' + s.gestern + ' Uhr Feierabend. Danach kommen mindestens 11 Stunden Ruhe.',
    rand: () => 'Die Pause liegt am Anfang, am Ende oder außerhalb der Arbeit. Sie gehört mitten hinein.',
    doppelt: () => 'Die beiden Pausen liegen übereinander. Jede braucht ihre eigene Zeit.',
    kurz: s => 'Die Pause ist zu kurz. Bei ' + String(s.arbeit).replace('.', ',') + ' Stunden Arbeit sind es mindestens ' + (s.arbeit > 9 ? 45 : 30) + ' Minuten.',
    lang: () => 'Hier arbeitet jemand mehr als 6 Stunden am Stück. Spätestens nach 6 Stunden kommt eine Pause.',
    sperre: s => 'Von ' + s.sperre.von + ' bis ' + s.sperre.bis + ' Uhr geht keine Pause: ' + s.sperre.warum,
    spaet: s => 'Der Feierabend ist zu spät. Um ' + s.bis + ' Uhr muss Schluss sein.',
  };

  /** schicht: arbeit (hours), beginn, pausen [{ab, lang}], gestern, bis, sperre {von, bis, warum}, wuensche [facts], person, wetter, fertig */
  window.abenteuerSpiele.schicht = class extends Aufgabe {
    static art = 'schicht'; static zeilen = [5, 7];

    starte() {
      const { s, w, z } = this;
      const wer = s.person ? w.person(s.person) : w.held(), VON = 4 * 60, BIS = 24 * 60;
      const plan = { beginn: min(s.beginn), pausen: s.pausen.map(p => ({ ab: min(p.ab), lang: p.lang })) };
      let falsch = 0, gut = false, feld = null;
      z.eigenesBild = (g, t, b, h) => {
        const ruhig = w.ruhig.matches, tt = ruhig ? 0 : t, k = h * 0.78 / 50, schluss = ende(s, plan);
        const him = g.createLinearGradient(0, 0, 0, h); him.addColorStop(0, gut ? '#4aa3e0' : '#5f7690'); him.addColorStop(1, gut ? '#d9f1fb' : '#b9c6d2'); g.fillStyle = him; g.fillRect(0, 0, b, h);
        const ort = n => b * 0.06 + (n - VON) / (BIS - VON) * b * 0.88;  // the sun stands over the shift, the moon over the rest
        const kreis = (x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
        kreis(ort((plan.beginn + schluss) / 2), h * 0.2, h * 0.09, '#ffd34d'); kreis(ort((plan.beginn + schluss) / 2), h * 0.2, h * 0.065, '#ffe9a3');
        const wolke = (x, y, r, f) => { [[0, 0, 1], [-0.95, 0.2, 0.7], [0.95, 0.2, 0.72], [-0.4, -0.35, 0.7], [0.45, -0.3, 0.66]].forEach(([dx, dy, n]) => kreis(x + dx * r, y + dy * r, r * n, f)); };
        wolke((b * 0.2 + tt / 60) % (b * 1.3) - b * 0.1, h * 0.3, h * 0.09, 'rgba(255,255,255,0.7)'); wolke((b * 0.8 + tt / 90) % (b * 1.3) - b * 0.1, h * 0.42, h * 0.07, 'rgba(255,255,255,0.6)');
        if (s.wetter === 'regen') for (let i = 0; i < 40; i++) { g.fillStyle = '#2f7fd0'; g.fillRect(b * 0.55 + i * 53 % (b * 0.4), h * 0.4 + (i * 37 + tt / (gut ? 9 : 40)) % (h * 0.38), 2, 6); }
        if (s.wetter === 'schnee') for (let i = 0; i < 34; i++) { g.fillStyle = '#ffffff'; g.fillRect(b * 0.55 + i * 53 % (b * 0.4) + Math.sin(tt / 500 + i) * 4, h * 0.38 + (i * 37 + tt / 40) % (h * 0.4), 4, 4); }
        if (s.wetter === 'regenbogen') ['#d92d20', '#e8762c', '#ffd34d', '#4f9a42', '#2563eb', '#7c3aed'].forEach((f, i) => { g.globalAlpha = gut ? 0.9 : 0.25; g.strokeStyle = f; g.lineWidth = h * 0.028; g.beginPath(); g.arc(b * 0.74, h * 0.84, h * (0.52 - i * 0.028), Math.PI, 0); g.stroke(); g.globalAlpha = 1; });
        for (let i = 0; i < 9; i++) wolke(b * i / 8, h * 0.97, h * 0.13, i % 2 ? '#ffffff' : '#eef5fa');
        g.imageSmoothingEnabled = false;
        const bild = w.bilder.pose(wer.aussehen, { blick: gut ? 'an' : 'boden', gesicht: gut ? 'laecheln' : 'genervt', haltung: gut ? 'aufrecht' : 'krumm', haende: gut ? 'zeigen' : 'tasche' });
        g.drawImage(bild, b * 0.26, h * 0.93 - 52 * k, bild.width * k, bild.height * k);
        if (!gut) { g.font = 'bold ' + Math.round(h * 0.09) + 'px Arial'; g.fillStyle = '#ffffff'; [0, 1, 2].forEach(i => g.fillText('Z', b * 0.26 + (30 + i * 6) * k, h * (0.3 - i * 0.07) + Math.sin(tt / 400 + i) * 3)); }
      };
      const teil = (klasse, ab, bis, text) => {
        const e = w.el('span', 'ab-stueckzeit ' + klasse, text);
        e.style.setProperty('--ab', (Math.max(VON, ab) - VON) / (BIS - VON)); e.style.setProperty('--lang', (Math.min(BIS, bis) - Math.max(VON, ab)) / (BIS - VON));
        return e;
      };
      function leiste() {
        const schluss = ende(s, plan), e = w.el('div', 'ab-zeitleiste'), a = w.el('div', 'ab-stunden');
        const balken = w.el('div', 'ab-balken');
        balken.append(teil('arbeit', plan.beginn, schluss, ''));
        if (s.gestern) balken.append(teil('ruhe', VON, Math.min(plan.beginn, min(s.gestern) - 13 * 60), ''));
        if (s.sperre) balken.append(teil('sperre', min(s.sperre.von), min(s.sperre.bis), ''));
        plan.pausen.filter(p => p.lang).forEach(p => balken.append(teil('pause', p.ab, p.ab + p.lang, p.lang > 15 ? 'P' : '')));
        balken.setAttribute('aria-hidden', 'true'); a.setAttribute('aria-hidden', 'true');
        for (let n = 4; n <= 24; n += 4) a.append(w.el('span', '', String(n)));
        const text = w.el('p', 'ab-plantext'), stark = w.el('strong', '', uhr(plan.beginn) + ' bis ' + uhr(schluss) + ' Uhr');
        text.append(stark, ' · Arbeit ' + dauer(s.arbeit * 60) + ' · Pause ' + dauer(plan.pausen.reduce((n, p) => n + p.lang, 0)));
        e.append(balken, a, text);
        return e;
      }
      function regler(name, wert, runter, rauf, id) {
        const e = w.el('div', 'ab-stellrad'), knopf = (zeichen, wort, tun) => {
          const b = w.knopf('ab-dreh', zeichen, () => { tun(); w.ton('tick'); zeige(id + zeichen); });
          b.setAttribute('aria-label', name + ': ' + wort); b.dataset.was = id + zeichen; return b;
        };
        e.append(w.el('span', 'ab-radname', name), knopf('−', 'weniger', runter), w.el('strong', '', wert), knopf('+', 'mehr', rauf));
        return e;
      }
      /** The sticky picture must not cover the beginning of a new screen. */
      function sichtbar() {
        w.zeigeBuehne();
        w.nichtVerdeckt(w.feld);
      }
      const grenze = (n, a, b) => Math.max(a, Math.min(b, n));
      function zeige(was) {
        const raeder = w.el('div', 'ab-raeder'), steuer = w.el('p', 'ab-steuer'), liste = w.el('ul');
        raeder.append(regler('Beginn', uhr(plan.beginn), () => { plan.beginn = grenze(plan.beginn - SCHRITT, VON, 15 * 60); }, () => { plan.beginn = grenze(plan.beginn + SCHRITT, VON, 15 * 60); }, 'b'));
        plan.pausen.forEach((p, i) => {
          const n = plan.pausen.length > 1 ? ' ' + (i + 1) : '';
          raeder.append(regler('Pause' + n + ' ab', uhr(p.ab), () => { p.ab = grenze(p.ab - SCHRITT, VON, 23 * 60); }, () => { p.ab = grenze(p.ab + SCHRITT, VON, 23 * 60); }, 'a' + i),
            regler('Pause' + n + ' Minuten', String(p.lang), () => { p.lang = grenze(p.lang - SCHRITT, 0, 60); }, () => { p.lang = grenze(p.lang + SCHRITT, 0, 60); }, 'l' + i));
        });
        liste.append(...s.wuensche.map(x => w.el('li', '', w.ersetze(x))));
        const karte = w.el('div', 'ab-lohnkarte');
        karte.append(w.el('p', 'ab-name', 'Schicht von ' + wer.name), liste);
        steuer.append(w.knopf('ab-knopf ab-planpruefen', 'Plan prüfen', pruefe), w.ueberspringen(s));
        feld = w.el('p', 'ab-planfehler'); feld.setAttribute('role', 'status');
        w.setze(karte, leiste(), raeder, feld, steuer);
        const wieder = was && [...w.feld.querySelectorAll('.ab-dreh')].find(b => b.dataset.was === was);
        if (wieder) wieder.focus({ preventScroll: true }); else if (was === undefined) sichtbar();
      }
      function pruefe() {
        const f = fehler(s, plan);
        if (f) { falsch += 1; w.ton('nein'); feld.className = 'ab-planfehler an'; feld.textContent = '✗ ' + GRUND[f](s); feld.scrollIntoView({ block: 'nearest' }); return; }
        gut = true;
        w.ton('fund');
        const steuer = w.el('p', 'ab-steuer'), e = w.el('div', 'ab-antwortkasten gut');
        e.append(w.el('strong', '', '✓ Der Plan passt! '), w.ersetze(s.fertig));
        steuer.append(w.knopf('ab-knopf', 'Zum Ergebnis', () => w.fertig(s, punkte(falsch), falsch)));
        w.setze(leiste(), e, steuer);
        sichtbar();
      }
      w.modus('spiel');
      // first the task alone: on a phone it would disappear under the picture
      const an = w.el('p', 'ab-steuer');
      an.append(w.knopf('ab-knopf ab-planen', 'Plan ansehen', () => zeige()), w.ueberspringen(s));
      w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.frage)), an);
      w.zeigeBuehne();
    }
  };
})();
