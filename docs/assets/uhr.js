// ```uhr: "Stellen Sie die Uhr auf: halb zehn". Drag the big hand or use the buttons; "Prüfen" compares. Five times per
// round, in a new order each time. Nothing is stored.
(function () {
  'use strict';
  const kern = window.kurs;
  if (!kern || !kern.uhrGesagt) return;
  const NS = 'http://www.w3.org/2000/svg';
  const RUNDEN = 5;
  const svg = (tag, attrs, text) => {
    const e = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v));
    if (text !== undefined) e.textContent = text;
    return e;
  };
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
  const digital = m => Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0');

  document.querySelectorAll('.uhr-uebung').forEach(box => {
    const zeiten = JSON.parse(box.dataset.zeiten);
    const spiel = box.querySelector('.uhr-spiel');
    let liste = [], nr = 0, richtig = 0, minuten = 720, fertig = false, versuche = 0;

    const zifferblatt = svg('svg', { viewBox: '0 0 220 220', class: 'uhr-blatt', role: 'img' });
    zifferblatt.append(svg('circle', { cx: 110, cy: 110, r: 104, class: 'uhr-rand' }));
    for (let i = 0; i < 60; i++) {
      const a = i * Math.PI / 30, lang = i % 5 === 0;
      zifferblatt.append(svg('line', {
        x1: 110 + Math.sin(a) * (lang ? 90 : 94), y1: 110 - Math.cos(a) * (lang ? 90 : 94),
        x2: 110 + Math.sin(a) * 99, y2: 110 - Math.cos(a) * 99, class: lang ? 'uhr-strich lang' : 'uhr-strich',
      }));
      if (lang) zifferblatt.append(svg('text', { x: 110 + Math.sin(a) * 76, y: 117 - Math.cos(a) * 76, class: 'uhr-zahl' }, String(i / 5 || 12)));
    }
    const klein = svg('line', { x1: 110, y1: 118, x2: 110, y2: 62, class: 'uhr-klein' });
    const gross = svg('line', { x1: 110, y1: 122, x2: 110, y2: 32, class: 'uhr-gross' });
    zifferblatt.append(klein, gross, svg('circle', { cx: 110, cy: 110, r: 7, class: 'uhr-mitte' }));

    const aufgabe = el('p', 'uhr-aufgabe'), zaehler = el('p', 'hinweis');
    const ergebnis = el('p', 'uhr-ergebnis');
    ergebnis.setAttribute('aria-live', 'polite');
    const stelle = m => {
      minuten = ((m % 720) + 720) % 720;
      gross.setAttribute('transform', `rotate(${minuten % 60 * 6} 110 110)`);
      klein.setAttribute('transform', `rotate(${minuten / 2} 110 110)`);
      zifferblatt.setAttribute('aria-label', 'Uhr. Die Zeiger stehen auf ' + digital(minuten || 720) + ' Uhr.');
    };
    const wert = () => { const [h, m] = zeiten[liste[nr]].split(':').map(Number); return h * 60 + m; };

    // dragging moves the big hand; past the 12 the small hand moves on, like on a real clock
    let zieht = false;
    const winkel = e => {
      const r = zifferblatt.getBoundingClientRect();
      const a = Math.atan2(e.clientX - r.left - r.width / 2, -(e.clientY - r.top - r.height / 2));
      return (Math.round(a / (Math.PI / 6)) * 5 + 60) % 60;
    };
    const zuMinute = m => {
      const alt = minuten % 60;
      let stunde = Math.floor(minuten / 60);
      if (alt - m > 30) stunde += 1;
      if (m - alt > 30) stunde -= 1;
      stelle(stunde * 60 + m);
    };
    zifferblatt.addEventListener('pointerdown', e => {
      if (fertig) return;
      zieht = true;
      zifferblatt.setPointerCapture(e.pointerId);
      zuMinute(winkel(e));
      e.preventDefault();
    });
    zifferblatt.addEventListener('pointermove', e => { if (zieht && !fertig) zuMinute(winkel(e)); });
    ['pointerup', 'pointercancel'].forEach(t => zifferblatt.addEventListener(t, () => { zieht = false; }));

    const stunde = knopf('uhr-knopf', '+ 1 Stunde', () => { if (!fertig) stelle(minuten + 60); });
    const vor = knopf('uhr-knopf', '+ 5 Minuten', () => { if (!fertig) stelle(minuten + 5); });
    const zurueck = knopf('uhr-knopf', '− 5 Minuten', () => { if (!fertig) stelle(minuten - 5); });
    const steller = el('p', 'uhr-steller');
    steller.append(stunde, zurueck, vor);
    const pruefen = knopf('ue-pruefen', 'Prüfen', () => {
      if (fertig) {
        nr += 1;
        if (nr < liste.length) frage(); else ende();
        return;
      }
      versuche += 1;
      const soll = wert(), stimmt = soll % 720 === minuten;
      if (!stimmt && versuche < 2) {
        ergebnis.className = 'uhr-ergebnis falsch';
        ergebnis.textContent = 'Noch nicht. Ihre Uhr zeigt „' + kern.uhrGesagt(digital(minuten || 720)) + '“. Probieren Sie es noch einmal.';
        return;
      }
      fertig = true;
      if (stimmt) richtig += 1; else stelle(soll);
      const nachmittag = soll < 720 ? digital(soll) + ' Uhr – abends: ' + digital(soll + 720) + ' Uhr' : digital(soll - 720 || 720) + ' oder ' + digital(soll) + ' Uhr';
      ergebnis.className = 'uhr-ergebnis ' + (stimmt ? 'richtig' : 'falsch');
      ergebnis.textContent = (stimmt ? 'Richtig! ' : 'So ist es richtig: ') + '„' + kern.uhrGesagt(zeiten[liste[nr]]) + '“ ist ' + nachmittag + '.';
      pruefen.textContent = nr + 1 < liste.length ? 'Nächste Uhrzeit' : 'Ergebnis';
    });
    const steuer = el('p', 'ue-steuerung');
    steuer.append(pruefen);

    function frage() {
      fertig = false;
      versuche = 0;
      stelle(0);
      [zifferblatt, steller, aufgabe].forEach(e => { e.style.display = ''; });
      zaehler.textContent = 'Uhrzeit ' + (nr + 1) + ' von ' + liste.length;
      aufgabe.textContent = '';
      aufgabe.append('Stellen Sie die Uhr auf: ', el('strong', '', kern.uhrGesagt(zeiten[liste[nr]])));
      ergebnis.textContent = '';
      ergebnis.className = 'uhr-ergebnis';
      pruefen.textContent = 'Prüfen';
    }
    function ende() {
      [zifferblatt, steller, aufgabe].forEach(e => { e.style.display = 'none'; });
      zaehler.textContent = '';
      ergebnis.className = 'uhr-ergebnis';
      ergebnis.textContent = richtig + ' von ' + liste.length + ' richtig. ' + (richtig === liste.length ? 'Sie sind bereit für jede Besprechung!' : 'Üben Sie noch eine Runde – es kommen neue Uhrzeiten.');
      if (richtig === liste.length && window.kursKonfetti) window.kursKonfetti(ergebnis);
      pruefen.textContent = 'Neue Runde';
      fertig = true;
      nr = -1;
      liste = kern.mische(zeiten.map((_, i) => i)).slice(0, RUNDEN);
      richtig = 0;
    }
    liste = kern.mische(zeiten.map((_, i) => i)).slice(0, RUNDEN);
    spiel.append(zaehler, aufgabe, zifferblatt, steller, el('p', 'hinweis', 'Ziehen Sie den großen Zeiger mit der Maus oder dem Finger – oder nehmen Sie die Knöpfe.'), ergebnis, steuer);
    spiel.hidden = false;
    frage();
  });
})();
