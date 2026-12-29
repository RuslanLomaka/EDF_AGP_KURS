// Rules of the wishes in the game: node --test site/assets/wunsch.test.js
const test = require('node:test');
const assert = require('node:assert');
const { mangel, daneben, punkte, VERSUCHE } = require('./abenteuer-wunsch.js');
const SAETZE = ['gut', 'privat', 'gut', 'unnoetig', 'gut'].map(art => ({ art }));

test('a wish with all needed sentences and nothing else is fine', () => assert.deepEqual(mangel(SAETZE, [4, 0, 2]), []));
test('a missing sentence is found', () => assert.deepEqual(mangel(SAETZE, [0, 2]), [{ i: 4, fehlt: true, zuviel: false }]));
test('private and useless sentences are found', () => assert.deepEqual(mangel(SAETZE, [0, 1, 2, 3, 4]).map(x => [x.i, x.zuviel]), [[1, true], [3, true]]));
test('the answer: made up and not marked, right and marked', () => assert.deepEqual(daneben([{ falsch: true }, {}, {}, { falsch: true }], [1, 3]), [0, 1]));
test('one mistake may happen, guessing costs points', () => assert.deepEqual([0, 1, 2, 3, 4, 9].map(punkte), [2, 2, 1, 1, 0, 0]));
test('three wishes that fail leave no full points', () => assert.ok(punkte(VERSUCHE) < 2));
