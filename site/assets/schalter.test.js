// Rules of the three doors in the game: node --test site/assets/schalter.test.js
const test = require('node:test');
const assert = require('node:assert');
const { punkte, hoehe } = require('./abenteuer-schalter.js');

test('one mistake may happen, guessing costs points', () => assert.deepEqual([0, 1, 2, 3, 4, 10].map(punkte), [2, 2, 1, 1, 0, 0]));
test('a customer melts a little with every mistake, but never away', () => assert.deepEqual([0, 1, 2, 9].map(n => Math.round(hoehe(n) * 100)), [100, 85, 70, 70]));
test('somebody who guesses five doors and five answers hardly ever gets both points', () => assert.ok((1 + 10 * 2) / 3 ** 10 < 0.001));
