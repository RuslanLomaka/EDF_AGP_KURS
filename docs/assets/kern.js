// Shared helpers for the Kursmaterial scripts (shuffle, search fold, localStorage JSON).
// Browser: window.kurs.*; Node tests: module.exports.
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.kurs = Object.assign(root.kurs || {}, api);
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /** Fisher–Yates shuffle; returns a new array. */
  function mische(liste) {
    var neu = liste.slice();
    for (var i = neu.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = neu[i];
      neu[i] = neu[j];
      neu[j] = t;
    }
    return neu;
  }

  /** Fold case and German umlaut spellings for search. */
  function norm(s) {
    return String(s).toLowerCase()
      .replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss')
      .replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function leseJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (raw === null || raw === '') return fallback;
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function schreibeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  function heuteISO() {
    var d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }

  /** Smooth scroll only when the visitor has not asked for reduced motion. */
  function scrollZu(el, opts) {
    if (!el || !el.scrollIntoView) return;
    var ruhig = typeof matchMedia === 'function'
      && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var o = Object.assign({ block: 'start' }, opts || {});
    if (ruhig || o.behavior === 'auto') o.behavior = 'auto';
    else if (!o.behavior) o.behavior = 'smooth';
    el.scrollIntoView(o);
  }

  function scrollSeite(opts) {
    var ruhig = typeof matchMedia === 'function'
      && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var o = Object.assign({}, opts || {});
    if (ruhig) o.behavior = 'auto';
    else if (!o.behavior) o.behavior = 'smooth';
    if (typeof window.scrollTo === 'function') window.scrollTo(o);
  }

  /** One shared stop for glossary and section read-aloud (many listeners). */
  var vorlesenStoppFns = [];
  function setzeVorlesenStopp(fn) {
    if (typeof fn === 'function') vorlesenStoppFns.push(fn);
  }
  function stoppeVorlesen() {
    vorlesenStoppFns.forEach(function (fn) { try { fn(); } catch (e) { /* ignore */ } });
  }

  /** Shortest way on a grid (breadth-first): list of [x, y] steps without the start, [] when already there,
   *  null when there is no way. frei(x, y) says whether a tile can be walked on. */
  function wegSuche(frei, von, nach, breite, hoehe) {
    if (von[0] === nach[0] && von[1] === nach[1]) return [];
    if (!frei(nach[0], nach[1])) return null;
    var vorher = {}, start = von[1] * breite + von[0], ende = nach[1] * breite + nach[0], schlange = [start];
    vorher[start] = -1;
    for (var i = 0; i < schlange.length; i++) {
      var k = schlange[i], x = k % breite, y = Math.floor(k / breite);
      if (k === ende) {
        var weg = [];
        for (var j = ende; j !== start; j = vorher[j]) weg.unshift([j % breite, Math.floor(j / breite)]);
        return weg;
      }
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (r) {
        var nx = x + r[0], ny = y + r[1], n = ny * breite + nx;
        if (nx < 0 || ny < 0 || nx >= breite || ny >= hoehe || n in vorher || !frei(nx, ny)) return;
        vorher[n] = k;
        schlange.push(n);
      });
    }
    return null;
  }

  /** A clock time as people say it: "9:30" -> "halb zehn", "14:45" -> "Viertel vor drei". Whole five-minute steps. */
  function uhrGesagt(zeit) {
    var WORT = ['zwölf', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf'];
    var teile = zeit.split(':'), h = +teile[0], m = +teile[1];
    var jetzt = WORT[h % 12], dann = WORT[(h + 1) % 12];
    return {
      0: (h % 12 === 1 ? 'ein' : jetzt) + ' Uhr', 5: 'fünf nach ' + jetzt, 10: 'zehn nach ' + jetzt, 15: 'Viertel nach ' + jetzt,
      20: 'zwanzig nach ' + jetzt, 25: 'fünf vor halb ' + dann, 30: 'halb ' + dann, 35: 'fünf nach halb ' + dann,
      40: 'zwanzig vor ' + dann, 45: 'Viertel vor ' + dann, 50: 'zehn vor ' + dann, 55: 'fünf vor ' + dann
    }[m] || zeit + ' Uhr';
  }

  return {
    wegSuche: wegSuche,
    uhrGesagt: uhrGesagt,
    mische: mische,
    norm: norm,
    leseJSON: leseJSON,
    schreibeJSON: schreibeJSON,
    heuteISO: heuteISO,
    scrollZu: scrollZu,
    scrollSeite: scrollSeite,
    setzeVorlesenStopp: setzeVorlesenStopp,
    stoppeVorlesen: stoppeVorlesen
  };
});
