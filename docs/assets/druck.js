// Page of the teacher for worksheets and tests: takes as many of the ten finished versions as there are people today and
// prints them as one document. The pages are made by druck.py in advance; nothing is sent or stored.
(function () {
  'use strict';
  const VERSIONEN = 10, MAX = 30;
  /** Which finished parts go to the printer, in this order: worksheet 1, test 1, worksheet 2, test 2 …, so the pages of one person
   *  lie together. From person 11 on versions repeat. */
  function stapel(n) {
    const nummern = Array.from({ length: n }, (_, i) => i % VERSIONEN + 1);
    return nummern.flatMap(nr => ['blatt', 'test'].map(art => ({ art, nr })));
  }
  /** Two pages per part: every part fills both sides of its own sheet. */
  const papier = n => ({ seiten: stapel(n).length * 2, blatt: stapel(n).length });
  const anzahl = t => Math.min(MAX, Math.max(1, Math.round(Number(t)) || 1));
  if (typeof module !== 'undefined') { module.exports = { stapel, papier, anzahl }; return; }

  const id = x => document.getElementById(x), feld = id('dr-n');
  if (!feld) return;
  const vorrat = id('dr-vorrat').content, koepfe = JSON.parse(id('dr-koepfe').textContent), bilder = {};
  const loesungen = [...document.querySelectorAll('.dr-loesung')];
  // the paper lies outside <main>, so the styles of the web page do not reach it
  const papierstapel = document.createElement('div');
  papierstapel.id = 'dr-papierstapel';
  papierstapel.style.setProperty('--dr-t', getComputedStyle(document.querySelector('main')).getPropertyValue('--t'));
  id('dr-loesungen').style.setProperty('--dr-t', papierstapel.style.getPropertyValue('--dr-t'));
  document.body.append(papierstapel);
  let n = 5, gelegt = 0;

  function kopf(c) {
    const wer = c.dataset.kopf, g = c.getContext('2d');
    bilder[wer] = bilder[wer] || window.abenteuerBilder.portrait(koepfe[wer], 'froh');
    g.imageSmoothingEnabled = false;
    g.drawImage(bilder[wer], 0, 0, c.width, c.height);
  }
  function lege() {
    if (document.body.classList.contains('zu')) return;  // the door of the teacher view is still closed
    if (gelegt === n) return;
    papierstapel.textContent = '';
    stapel(n).forEach(({ art, nr }) => papierstapel.append(...[...vorrat.querySelector('[data-art="' + art + '"][data-nr="' + nr + '"]').children].map(s => s.cloneNode(true))));
    papierstapel.querySelectorAll('canvas').forEach(kopf);
    gelegt = n;
  }
  function zeige() {
    const p = papier(n);
    loesungen.forEach(l => { l.hidden = Number(l.dataset.nr) > n; });
    id('dr-papier').textContent = (n === 1 ? '1 Person' : n + ' Personen') + ': ' + p.seiten + ' Seiten auf ' + p.blatt + ' Blatt Papier. Jede Person bekommt 2 Blätter.'
      + (n > VERSIONEN ? ' Ab Person 11 kommen die Varianten noch einmal: Person 11 hat wieder Variante 1. Setzen Sie die beiden weit auseinander.' : '');
  }
  function setze(x) { n = anzahl(x); feld.value = n; zeige(); }
  id('dr-weniger').addEventListener('click', () => setze(n - 1));
  id('dr-mehr').addEventListener('click', () => setze(n + 1));
  feld.addEventListener('input', () => { if (feld.value) { n = anzahl(feld.value); zeige(); } });
  feld.addEventListener('change', () => setze(feld.value));
  window.addEventListener('beforeprint', lege);  // also for Ctrl + P
  id('dr-drucken').addEventListener('click', () => { setze(feld.value); lege(); window.print(); });

  loesungen.forEach(l => {
    const gruende = l.querySelectorAll('.dr-gruende li'), text = l.querySelector('.dr-grund');
    l.querySelectorAll('.dr-rollen [data-n]').forEach(z => {
      const auf = () => {
        l.querySelectorAll('.an').forEach(a => a.classList.remove('an'));
        z.classList.add('an');
        text.innerHTML = z.dataset.n + '. ' + gruende[z.dataset.n - 1].innerHTML;
      };
      z.addEventListener('click', auf);
      z.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); auf(); } });
    });
  });
  setze(feld.value);
})();
