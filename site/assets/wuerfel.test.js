// Rules of the dice game: node --test site/assets/wuerfel.test.js
const test = require('node:test');
const assert = require('node:assert');
const { rechne, geschafft, punkteFuer } = require('./abenteuer-wuerfel.js');
const KRAFT = { mut: 1, geduld: 3, ordnung: 2 };
/** Chance of a roll in twentieths. */
const chance = (gut, kraft, ding = '') => {
  const r = rechne({ gut, kraft }, KRAFT, ding, ['zeugnis']);
  return Array.from({ length: 20 }, (_, i) => geschafft(i + 1, r)).filter(Boolean).length;
};

test('knowing the lesson counts more than strength or luck', () => {
  assert.deepStrictEqual([chance(2, 'mut'), chance(2, 'geduld')], [15, 17]);  // the right way: 75 to 85 %
  assert.deepStrictEqual([chance(1, 'mut'), chance(1, 'geduld')], [7, 9]);
  assert.deepStrictEqual([chance(0, 'mut'), chance(0, 'geduld')], [1, 2]);
});

test('the right thing helps, a wrong one is in the way', () => {
  assert.strictEqual(chance(2, 'mut', 'zeugnis'), 19);
  assert.strictEqual(chance(2, 'mut', 'kaffee'), 13);
});

test('1 always fails, 20 always works', () => {
  assert.strictEqual(geschafft(1, { bonus: 50, ziel: 7 }), false);
  assert.strictEqual(geschafft(20, { bonus: -2, ziel: 22 }), true);
});

test('points: one round may go wrong, half of them give one point', () => {
  assert.deepStrictEqual([0, 1, 2, 3].map(n => punkteFuer(n, 3)), [0, 1, 2, 2]);
  assert.deepStrictEqual([2, 3, 4, 5, 6].map(n => punkteFuer(n, 6)), [0, 1, 1, 2, 2]);
});

test('six rounds: who knows the lesson nearly always wins, who guesses hardly ever', () => {
  const sieg = p => 6 * p ** 5 * (1 - p) + p ** 6, mitKeks = p => 1 - (1 - p) ** 2;
  assert.ok(sieg(mitKeks(0.8)) > 0.95);
  assert.ok(sieg((0.8 + 0.4 + 0.075) / 3) < 0.07);
});
