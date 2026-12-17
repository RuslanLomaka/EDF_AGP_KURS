// ```karten decks: "Karte ziehen" shows one card at a time in big print, in a random order without repeats, for a phone
// or the touch board in class. Covered decks (data-verdeckt) show a drawn card only after a tap, so the player can peek
// while the others look away. With data-tipps-verdeckt a card's tipp (e.g. a suggested solution) waits behind a
// "Vorschlag zeigen" button. Nothing is stored.
(function () {
  const mische = (window.kurs && window.kurs.mische) || (liste => liste.slice().sort(() => Math.random() - 0.5));
  const el = (tag, klasse, text) => {
    const e = document.createElement(tag);
    if (klasse) e.className = klasse;
    if (text) e.textContent = text;
    return e;
  };

  document.querySelectorAll('.karten').forEach(box => {
    let karten;
    try { karten = JSON.parse(box.dataset.karten); } catch (e) { return; }
    if (!Array.isArray(karten) || !karten.length) return;
    const verdeckt = box.hasAttribute('data-verdeckt');
    const tippsVerdeckt = box.hasAttribute('data-tipps-verdeckt');
    const spiel = box.querySelector('.karten-spiel');
    const zaehler = el('p', 'karten-zaehler', karten.length + ' Karten im Stapel');
    const feld = el('div', 'karten-feld');
    feld.setAttribute('aria-live', 'polite');
    const leer = el('p', 'karten-leer', 'Tippen Sie auf „Karte ziehen“.');
    feld.append(leer);
    const ziehen = el('button', 'karten-ziehen', 'Karte ziehen');
    ziehen.type = 'button';
    spiel.append(zaehler, feld, ziehen);
    spiel.hidden = false;
    if (verdeckt) box.querySelector('.karten-alle').hidden = true;  // the list would give the answers away

    let stapel = mische(karten.map((_, i) => i));
    let pos = 0;

    function zeige(k) {
      feld.textContent = '';
      const karte = el(verdeckt ? 'button' : 'div', 'karte');
      const text = el('span', 'karte-text', k.text);
      const tipp = k.tipp ? el('span', 'karte-tipp', k.tipp) : null;
      if (verdeckt) {
        karte.type = 'button';
        const deckel = el('span', 'karte-deckel', 'Verdeckt – antippen zum Ansehen');
        const setze = offen => {
          karte.classList.toggle('offen', offen);
          karte.setAttribute('aria-label', offen ? 'Karte: ' + k.text + '. Antippen zum Verdecken.' : 'Verdeckte Karte. Antippen zum Ansehen.');
          deckel.hidden = offen;
          text.hidden = !offen;
          if (tipp) tipp.hidden = !offen;
        };
        karte.append(deckel, text);
        if (tipp) karte.append(tipp);
        karte.addEventListener('click', () => setze(!karte.classList.contains('offen')));
        setze(false);
      } else {
        karte.append(text);
        if (tipp) karte.append(tipp);
      }
      feld.append(karte);
      if (tipp && tippsVerdeckt && !verdeckt) {
        tipp.hidden = true;
        const zeigen = el('button', 'karte-vorschlag', 'Vorschlag zeigen');
        zeigen.type = 'button';
        zeigen.setAttribute('aria-expanded', 'false');
        zeigen.addEventListener('click', () => {
          tipp.hidden = !tipp.hidden;
          zeigen.textContent = tipp.hidden ? 'Vorschlag zeigen' : 'Vorschlag verbergen';
          zeigen.setAttribute('aria-expanded', tipp.hidden ? 'false' : 'true');
        });
        feld.append(zeigen);
      }
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        karte.classList.add('karte-neu');
        karte.addEventListener('animationend', () => karte.classList.remove('karte-neu'), { once: true });
      }
    }

    ziehen.addEventListener('click', () => {
      if (pos >= stapel.length) {  // every card was drawn: shuffle again
        stapel = mische(karten.map((_, i) => i));
        pos = 0;
        feld.textContent = '';
        feld.append(leer);
        ziehen.textContent = 'Karte ziehen';
        zaehler.textContent = 'Neu gemischt: ' + karten.length + ' Karten im Stapel';
        return;
      }
      zeige(karten[stapel[pos]]);
      pos += 1;
      zaehler.textContent = 'Karte ' + pos + ' von ' + stapel.length;
      if (pos >= stapel.length) ziehen.textContent = 'Alle gezogen – neu mischen';
      else ziehen.textContent = 'Nächste Karte';
    });
  });
})();
