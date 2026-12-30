// The saved game: which scene comes next, who plays, points and finds. abenteuer.js writes it after every scene into the
// localStorage of this browser, one per lesson page; nothing is sent. It goes when the game is finished, or with "Spielstand löschen".
(function () {
  'use strict';
  const FORM = 1;  // raise it when the shape changes: older games are then ignored
  const ERGEBNIS = [0, 1, 2], HILFE = ['sucht', 'hat', 'fertig'];

  /** The part of the state (z) that is worth keeping, as plain data. held: number of the chosen figure. */
  const packe = (z, held) => ({
    form: FORM, held, szene: z.szene, uhr: z.uhr, punkte: z.punkte, erledigt: z.erledigt, saetze: z.saetze, entdeckt: [...z.entdeckt],
    hilfe: z.hilfe, gesagt: z.gesagt, ergebnis: z.ergebnis, kraft: z.kraft, kekse: z.kekse, beutel: [...z.beutel], gewachsen: [...z.gewachsen],
  });

  /** Checks a saved game against the game of today (d): the lesson may have changed since. Returns the state to go on with, or null. */
  function lies(s, d) {
    const objekt = x => !!x && typeof x === 'object' && !Array.isArray(x), zahl = (x, max) => Number.isInteger(x) && x >= 0 && x <= max;
    if (!objekt(s) || s.form !== FORM || !zahl(s.held, d.helden.length - 1)) return null;
    const szenen = new Set(d.szenen.map(x => x.id));
    if (!szenen.has(s.szene) || !zahl(s.punkte, d.punkte_max) || !zahl(s.erledigt, 999) || !s.erledigt || typeof s.uhr !== 'string') return null;
    if (![s.saetze, s.entdeckt, s.beutel, s.gewachsen].every(Array.isArray) || ![s.hilfe, s.gesagt, s.ergebnis].every(objekt)) return null;
    const nur = (o, kennt, wert) => Object.fromEntries(Object.entries(o).filter(([k, v]) => kennt.has(k) && wert(v)));
    const quests = new Set((d.nebenaufgaben || []).map(q => q.id)), leute = new Set(d.personen.map(p => p.id));
    const rest = {
      szene: s.szene, uhr: s.uhr, punkte: s.punkte, erledigt: s.erledigt,
      saetze: [...new Set(s.saetze)].filter(x => szenen.has(x)),
      entdeckt: new Set(s.entdeckt.filter(i => zahl(i, d.entdeckungen.length - 1))),
      hilfe: nur(s.hilfe, quests, v => HILFE.includes(v)),
      gesagt: nur(s.gesagt, leute, v => zahl(v, 9999)),
      ergebnis: nur(s.ergebnis, szenen, v => ERGEBNIS.includes(v)),
    };
    if (d.wuerfel) {  // a game with dice
      if (!objekt(s.kraft) || !['mut', 'geduld', 'ordnung'].every(k => zahl(s.kraft[k], 20)) || !zahl(s.kekse, 99)) return null;
      const { mut, geduld, ordnung } = s.kraft;
      Object.assign(rest, { kraft: { mut, geduld, ordnung }, kekse: s.kekse, beutel: new Set(s.beutel.filter(x => Object.hasOwn(d.wuerfel.rucksack, x))),
        gewachsen: new Set(s.gewachsen.filter(x => szenen.has(x))) });
    }
    return { held: s.held, z: rest };
  }
  if (typeof module !== 'undefined') { module.exports = { packe, lies }; return; }

  const ort = 'spiel-stand:' + location.pathname;
  window.abenteuerStand = {
    /** Only after the first scene, so that a new game does not wipe out the old one by a wrong tap. */
    merke(z, held) { if (z.erledigt) try { localStorage.setItem(ort, JSON.stringify(packe(z, held))); } catch (e) { /* storage blocked or full */ } },
    hole(d) { try { return lies(JSON.parse(localStorage.getItem(ort) || 'null'), d); } catch (e) { return null; } },
    loesche() { try { localStorage.removeItem(ort); } catch (e) { /* storage blocked */ } },
  };
})();
