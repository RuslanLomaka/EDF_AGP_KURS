// Rules of the defence game: node --test site/assets/verteidigung.test.js
const test = require('node:test');
const assert = require('node:assert');
const { neu, zug, platzFrei } = require('./abenteuer-verteidigung.js');
const HELFER = { mond: { gegen: 'zeit', preis: 3 }, geld: { gegen: 'geld', preis: 3 }, gruppe: { gegen: 'alle', preis: 2 } };

test('cards bring knowledge, every third in a row more; a wrong one breaks the row', () => {
  const s = neu([[50, 0, 'zeit']], HELFER, 0);
  const plus = [true, true, true, false, true].map(karte => zug(s, { karte }).plus);
  assert.deepStrictEqual(plus, [3, 3, 5, 0, 3]);
  assert.strictEqual(s.wissen, 14);
});

test('the right helper stops a doubt, the wrong one only stands in the way', () => {
  for (const [art, herzen] of [['mond', 3], ['geld', 2]]) {
    const s = neu([[1, 2, 'zeit']], HELFER, 3);
    zug(s, {});
    assert.ok(zug(s, { baue: art, reihe: 2, spalte: 3 }));
    for (let i = 0; i < 30 && !s.ende; i++) zug(s, {});
    assert.deepStrictEqual([s.ende, s.herzen], ['geschafft', herzen]);
  }
});

test('a helper costs knowledge and needs a free place; if not, no turn passes', () => {
  const s = neu([[50, 0, 'zeit']], HELFER, 4);
  assert.strictEqual(zug(s, { baue: 'mond', reihe: 0, spalte: 7 }), null);  // too close to the door
  assert.ok(zug(s, { baue: 'mond', reihe: 0, spalte: 1 }));
  assert.strictEqual(platzFrei(s, 0, 1), false);
  assert.strictEqual(zug(s, { baue: 'geld', reihe: 1, spalte: 1 }), null);  // only 1 left
  assert.deepStrictEqual([s.zug, s.wissen], [1, 1]);
});

test('three doubts at the desk end the night', () => {
  const s = neu([[1, 0, 'zeit'], [2, 1, 'geld'], [3, 2, 'zeit'], [30, 0, 'zeit']], HELFER, 0);
  while (!s.ende) zug(s, {});
  assert.deepStrictEqual([s.ende, s.herzen], ['verloren', 0]);
});

test('no helper hurts the big doubt, right cards do', () => {
  const s = neu([[1, 1, 'boss']], HELFER, 3);
  zug(s, {});
  zug(s, { baue: 'mond', reihe: 1, spalte: 1 });
  assert.strictEqual(s.zweifel[0].leben, 15);
  for (let i = 0; i < 5; i++) zug(s, { karte: true });
  assert.deepStrictEqual([s.ende, s.herzen], ['geschafft', 3]);
  const t = neu([[1, 1, 'boss']], HELFER, 0);
  while (!t.ende) zug(t, {});
  assert.strictEqual(t.ende, 'verloren');  // it takes all hearts at once
});
