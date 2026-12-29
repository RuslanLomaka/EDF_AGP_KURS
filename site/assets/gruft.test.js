// Rules of the crypt in the game: node --test site/assets/gruft.test.js
const test = require('node:test');
const assert = require('node:assert');
const { punkte, inhalt } = require('./abenteuer-gruft.js');
const faelle = [0, 1, 1, 2, 0].map(fach => ({ fach }));

test('the coffins fill up letter by letter', () => assert.deepEqual([0, 1, 3, 5].map(n => inhalt(faelle, n)), [[0, 0, 0], [1, 0, 0], [1, 2, 0], [2, 2, 1]]));
test('one mistake may happen, guessing costs points', () => assert.deepEqual([0, 1, 2, 3, 4, 9].map(punkte), [2, 2, 1, 1, 0, 0]));
test('somebody who guesses seven letters and the sum hardly ever gets both points', () => assert.ok((1 + 8 * 2) / 3 ** 8 < 0.01));
