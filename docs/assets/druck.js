// Page of the teacher for worksheets and tests: takes as many of the ten finished versions as there are people today and
// prints them as one document. The pages are made by druck.py in advance; nothing is sent or stored.
(function () {
  'use strict';
  const VERSIONEN = 10, MAX = 30;
  /** Which version person 1, 2, 3 … gets. After ten people the same ten come again in a mixed order, so that nobody can work out who has the
   *  same one; two equal ones are at least four people apart. The order is fixed: printing again gives everybody the same. */
  const FOLGE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 3, 6, 4, 9, 1, 10, 2, 7, 5, 8, 9, 4, 7, 2, 8, 5, 1, 3, 10, 6];
  /** The people who have this version. */
  const personen = (nr, n) => FOLGE.slice(0, n).flatMap((v, i) => (v === nr ? [i + 1] : []));
  /** Which finished parts go to the printer, in this order: worksheet 1, test 1, worksheet 2, test 2 …, so the pages of one person
   *  lie together. From person 11 on versions repeat, mixed. */
  function stapel(n) {
    return FOLGE.slice(0, n).flatMap(nr => ['blatt', 'test'].map(art => ({ art, nr })));
  }
  /** Two pages per part: every part fills both sides of its own sheet. */
  const papier = n => ({ seiten: stapel(n).length * 2, blatt: stapel(n).length });
  const anzahl = t => Math.min(MAX, Math.max(1, Math.round(Number(t)) || 1));
  if (typeof module !== 'undefined') { module.exports = { stapel, papier, anzahl, personen }; return; }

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
    loesungen.forEach(l => {
      const wer = personen(Number(l.dataset.nr), n);
      l.hidden = !wer.length;
      l.querySelector('.dr-wer').textContent = n > VERSIONEN ? (wer.length > 1 ? 'Personen ' + wer.join(' und ').replace(/ und (?=.* und )/, ', ') : 'Person ' + wer[0]) : '';
    });
    id('dr-papier').textContent = (n === 1 ? '1 Person' : n + ' Personen') + ': ' + p.seiten + ' Seiten auf ' + p.blatt + ' Blatt Papier. Jede Person bekommt 2 Blätter.'
      + (n > VERSIONEN ? ' Es gibt zehn Varianten. Ab Person 11 kommen sie noch einmal, aber gemischt. Auf jedem Blatt steht die Variante, und bei jeder Lösung unten stehen die Personen dazu.' : '');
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
