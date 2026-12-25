// Search page: one list of all lessons with an area filter, foldable days, search over title, keywords, summary and full text.
// The full texts are a separate file, loaded on the first search only.
(function () {
  const daten = JSON.parse(document.getElementById('daten').textContent);
  const feld = document.getElementById('suche');
  const liste = document.getElementById('liste');
  const zahl = document.getElementById('anzahl');
  const chips = document.getElementById('bereiche');

  // Same transform for text and query (kern.js when available).
  const norm = (window.kurs && window.kurs.norm)
    ? window.kurs.norm
    : s => s.toLowerCase()
      .replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss')
      .replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const lektionen = daten.lektionen.map(l => ({
    ...l, t: norm(l.title), s: norm(l.stichwoerter.join(' ') + ' ' + (l.serie || '')), k: norm(l.kurz), text: '', x: '',
  }));
  const bereiche = new Map(daten.bereiche.map(b => [b.id, b]));
  let volltext = 'offen'; // offen -> laedt -> da | fehler
  function ladeVolltext() {
    if (volltext !== 'offen') return;
    volltext = 'laedt';
    fetch(daten.volltext).then(r => r.ok ? r.json() : Promise.reject(r.status)).then(texte => {
      for (const l of lektionen) { l.text = texte[l.url] || ''; l.x = norm(l.text); }
      volltext = 'da';
      zeige();
    }).catch(() => { volltext = 'fehler'; });
  }

  const markiere = (s, begriffe) => s.split(/(\s+)/).map(w =>
    begriffe.some(b => norm(w).includes(b)) ? '<mark>' + esc(w) + '</mark>' : esc(w)).join('');
  const ausschnitt = (text, begriffe) => {
    const w = text.split(/\s+/);
    const i = w.findIndex(x => begriffe.some(b => norm(x).includes(b)));
    if (i < 0) return '';
    const von = Math.max(0, i - 10), bis = Math.min(w.length, i + 14);
    return (von > 0 ? '… ' : '') + markiere(w.slice(von, bis).join(' '), begriffe) + (bis < w.length ? ' …' : '');
  };
  // colours of the areas come from the build (hex values only), used by CSS as --t
  const farbe = id => /^#[0-9a-f]{6}$/i.test((bereiche.get(id) || {}).farbe || '') ? ' style="--t:' + bereiche.get(id).farbe + '"' : '';
  const badge = l => ' <span class="badge thema">' + esc(bereiche.get(l.bereich).titel) + '</span>';
  const teil = l => l.teil ? ' <span class="badge">Teil ' + l.teil + ' von ' + l.teile + '</span>' : '';

  let bereich = new URLSearchParams(location.search).get('bereich') || '';
  if (!bereiche.has(bereich)) bereich = '';
  feld.value = new URLSearchParams(location.search).get('q') || '';

  function tage(treffer, alleOffen) {
    let html = '', tag = null, n = 0, offen = 0;
    const schliessen = () => { if (tag !== null) html += tag ? '</ul></details>' : '</ul>'; };
    for (const l of treffer) {
      if (l.datum !== tag) {
        schliessen();
        tag = l.datum;
        n = treffer.filter(b => b.datum === tag).length;
        const auf = alleOffen || offen < 2;
        if (!tag) {
          html += '<ul class="liste">'; // undated lessons: no date label at all
        } else {
          if (auf) offen++;
          html += '<details class="tag"' + (auf ? ' open' : '') + '><summary>' + esc(l.datumLang)
            + ' <span class="zahl">(' + n + ')</span></summary><ul class="liste">';
        }
      }
      html += '<li' + farbe(l.bereich) + '><a href="' + l.url + '">' + esc(l.title) + '</a>' + teil(l) + (bereich ? '' : badge(l)) + '</li>';
    }
    schliessen();
    return html;
  }

  function zeige() {
    const begriffe = norm(feld.value).split(/\s+/).filter(Boolean);
    if (begriffe.length) ladeVolltext();
    const treffer = [];
    for (const l of lektionen) {
      if (bereich && l.bereich !== bereich) continue;
      let punkte = 0;
      const alle = begriffe.every(b => {
        const p = (l.t.includes(b) ? 5 : 0) + (l.s.includes(b) ? 3 : 0) + (l.k.includes(b) ? 2 : 0) + (l.x.includes(b) ? 1 : 0);
        punkte += p;
        return p > 0;
      });
      if (alle) treffer.push({ l, punkte });
    }
    zahl.textContent = (treffer.length === 1 ? '1 Lektion' : treffer.length + ' Lektionen')
      + (begriffe.length ? ' gefunden' : '') + (bereich ? ' in „' + bereiche.get(bereich).titel + '“' : '')
      + (begriffe.length && volltext === 'laedt' ? ' – Volltext wird geladen …' : '');
    if (!treffer.length) {
      liste.innerHTML = '<p class="empty">Nichts gefunden. Versuchen Sie ein einzelnes, kurzes Wort, zum Beispiel „Kündigung“'
        + (bereich ? ', oder tippen Sie oben auf „Alle“' : '') + '.</p><p><a href="' + (document.documentElement.dataset.basis || '')
        + '/programm/">Alle Lektionen ansehen</a></p>';
    } else if (begriffe.length) {
      treffer.sort((p, q) => q.punkte - p.punkte);
      liste.innerHTML = '<ul class="liste">' + treffer.map(({ l }) => {
        const imText = !begriffe.every(b => (l.t + ' ' + l.k).includes(b));
        return '<li' + farbe(l.bereich) + '><a href="' + l.url + '">' + markiere(l.title, begriffe) + '</a>' + teil(l) + badge(l)
          + '<br><span class="hinweis">' + markiere(l.kurz, begriffe) + '</span>'
          + (imText && l.text ? '<br><span class="snippet">' + ausschnitt(l.text, begriffe) + '</span>' : '') + '</li>';
      }).join('') + '</ul>';
    } else {
      liste.innerHTML = tage(treffer.map(t => t.l), Boolean(bereich));
    }
    const params = new URLSearchParams();
    if (feld.value.trim()) params.set('q', feld.value.trim());
    if (bereich) params.set('bereich', bereich);
    history.replaceState(null, '', location.pathname + (params.toString() ? '?' + params : ''));
  }

  // the server renders the areas as links to the list of all lessons; with JavaScript they become filter buttons
  chips.innerHTML = [{ id: '', titel: 'Alle' }, ...daten.bereiche].map(b => {
    const n = b.id ? lektionen.filter(l => l.bereich === b.id).length : lektionen.length;
    return '<li><button type="button"' + farbe(b.id) + ' data-bereich="' + esc(b.id) + '" aria-pressed="' + (b.id === bereich) + '">'
      + esc(b.titel) + ' (' + n + ')</button></li>';
  }).join('');
  chips.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    bereich = b.dataset.bereich;
    chips.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    zeige();
  });
  let warte;
  feld.addEventListener('input', () => { clearTimeout(warte); warte = setTimeout(zeige, 150); });
  const form = feld.closest('form');
  if (form) form.addEventListener('submit', e => { e.preventDefault(); zeige(); feld.focus(); });
  zeige();
})();
