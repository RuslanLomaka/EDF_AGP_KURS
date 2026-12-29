// Rules of the tailor's shop in the game: node --test site/assets/schneidern.test.js
const test = require('node:test');
const assert = require('node:assert');
const { falschSortiert, punkte } = require('./abenteuer-schneidern.js');
const ZEILEN = [{ art: 'muss' }, { art: 'kann' }, { art: 'angebot' }, { art: 'muss' }];

test('the advert read well: nothing is wrong', () => assert.deepEqual(falschSortiert(ZEILEN, ['muss', 'kann', 'angebot', 'muss']), []));
test('must and nice to have mixed up', () => assert.deepEqual(falschSortiert(ZEILEN, ['kann', 'kann', 'angebot', 'muss']), [0]));
test('calling everything a must is no way to win', () => assert.deepEqual(falschSortiert(ZEILEN, ['muss', 'muss', 'muss', 'muss']), [1, 2]));
test('a line without a colour counts as wrong', () => assert.deepEqual(falschSortiert(ZEILEN, ['muss', null, 'angebot', 'muss']), [1]));
test('one mistake may happen, guessing costs points', () => assert.deepEqual([0, 1, 2, 3, 4, 9].map(punkte), [2, 2, 1, 1, 0, 0]));
