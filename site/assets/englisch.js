// English version of a lesson (<html lang="en">): the scripts of this site write German labels. This one, loaded before
// all others, watches the page and replaces them with the English ones from site/englisch.yaml (JSON in <script id="englisch">).
// Same rules as englisch() in build.py. Parts with lang="de" stay German.
(function () {
  'use strict';
  const quelle = document.getElementById('englisch');
  if (!quelle) return;
  const { texte, muster } = JSON.parse(quelle.textContent);
  const regeln = muster.map(([m, e]) => [new RegExp('^(?:' + m + ')$', 's'), e]);
  const ATTRIBUTE = ['aria-label', 'title', 'placeholder'];

  const englisch = text => {
    const kern = text.trim();
    if (!kern) return text;
    let neu = Object.prototype.hasOwnProperty.call(texte, kern) ? texte[kern] : null;
    for (let i = 0; neu === null && i < regeln.length; i++) {
      const m = regeln[i][0].exec(kern);
      if (m) neu = regeln[i][1].replace(/\$(\d)/g, (_, n) => m[n] || '');
    }
    return neu === null ? text : text.replace(kern, () => neu);
  };
  const bleibt = e => !e || !!e.closest('[lang="de"], script, style, textarea');
  const textknoten = k => {
    if (bleibt(k.parentElement)) return;
    const neu = englisch(k.nodeValue);
    if (neu !== k.nodeValue) k.nodeValue = neu;
  };
  const attribut = (e, name) => {
    const alt = e.getAttribute(name);
    if (!alt || e.closest('[lang="de"]')) return;
    const neu = englisch(alt);
    if (neu !== alt) e.setAttribute(name, neu);
  };
  const alles = wurzel => {
    if (wurzel.nodeType === 3) { textknoten(wurzel); return; }
    if (wurzel.nodeType !== 1) return;
    const gang = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT);
    while (gang.nextNode()) textknoten(gang.currentNode);
    [wurzel, ...wurzel.querySelectorAll('[aria-label], [title], [placeholder]')].forEach(e => ATTRIBUTE.forEach(n => attribut(e, n)));
  };
  new MutationObserver(liste => liste.forEach(m => {
    if (m.type === 'characterData') textknoten(m.target);
    else if (m.type === 'attributes') attribut(m.target, m.attributeName);
    else m.addedNodes.forEach(alles);
  })).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTE });
})();
