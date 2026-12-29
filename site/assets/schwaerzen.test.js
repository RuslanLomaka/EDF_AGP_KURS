// Rules of the black pen in the game: node --test site/assets/schwaerzen.test.js
const test = require('node:test');
const assert = require('node:assert');
const { daneben, uebersehen, punkte } = require('./abenteuer-schwaerzen.js');
const TEILE = [{ weg: true }, {}, { weg: true }, {}, {}];

test('everything private is black, nothing else: fine', () => assert.deepEqual(daneben(TEILE, [2, 0]), []));
test('a private part that can still be read is found', () => assert.deepEqual(daneben(TEILE, [0]), [{ i: 2, offen: true, zuviel: false }]));
test('a needed part that is black is found', () => assert.deepEqual(daneben(TEILE, [0, 2, 4]), [{ i: 4, offen: false, zuviel: true }]));
test('black everywhere is no way to win', () => assert.equal(daneben(TEILE, [0, 1, 2, 3, 4]).length, 3));
test('the explanation: wrong and not marked, right and marked', () => assert.deepEqual(uebersehen([{ falsch: true }, {}, {}, { falsch: true }], [1, 3]), [0, 1]));
test('one mistake may happen, guessing costs points', () => assert.deepEqual([0, 1, 2, 3, 4, 9].map(punkte), [2, 2, 1, 1, 0, 0]));
