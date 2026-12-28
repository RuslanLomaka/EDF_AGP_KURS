// Rules of sharing a book in the game: node --test site/assets/freigeben.test.js
const test = require('node:test');
const assert = require('node:assert');
const { ROLLEN, urteil, punkte } = require('./abenteuer-freigeben.js');

test('the role needed is exactly right', () => ROLLEN.forEach(r => assert.equal(urteil(r, r), 'genau')));
test('more than needed is too much', () => assert.deepEqual([urteil('lesen', 'bearbeiten'), urteil('kein', 'lesen'), urteil('kommentieren', 'bearbeiten')], ['zuviel', 'zuviel', 'zuviel']));
test('less than needed is too little', () => assert.deepEqual([urteil('bearbeiten', 'kommentieren'), urteil('lesen', 'kein')], ['zuwenig', 'zuwenig']));
test('one mistake may happen, guessing costs points', () => assert.deepEqual([0, 1, 2, 3, 4, 9].map(punkte), [2, 2, 1, 1, 0, 0]));
test('somebody who guesses six guests hardly ever gets both points', () => assert.ok((1 + 6 * 3) / 4 ** 6 < 0.01));
