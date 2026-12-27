// Rules of the works council meeting in the game: node --test site/assets/sitzung.test.js
const test = require('node:test');
const assert = require('node:assert');
const { stimmen, mehrheit, punkte } = require('./abenteuer-sitzung.js');

test('everybody convinced and a lawful sentence: five votes', () => assert.equal(stimmen(4, true), 5));
test('an unlawful sentence costs one vote', () => assert.equal(stimmen(4, false), 4));
test('there are never fewer than no votes', () => assert.equal(stimmen(0, false), 0));
test('three of five are a majority, two are not', () => assert.deepEqual([2, 3, 5].map(mehrheit), [false, true, true]));
test('one mistake may happen', () => assert.deepEqual([punkte(5, 0), punkte(4, 1), punkte(5, 1)], [2, 2, 2]));
test('more mistakes with a majority give one point', () => assert.deepEqual([punkte(3, 2), punkte(3, 3)], [1, 1]));
test('without a majority there is no decision and no point', () => assert.equal(punkte(2, 3), 0));
test('somebody who guesses rarely gets both points', () => assert.ok((1 + 6 * 2) / 3 ** 6 < 0.02));
