// Rules of cooking feedback in the game: node --test site/assets/kochen.test.js
const test = require('node:test');
const assert = require('node:assert');
const { OHREN, falsch, hitze, punkte } = require('./abenteuer-kochen.js');

const roh = [{ scharf: true }, {}, { scharf: true }, {}];
test('everything too hot is marked, the rest stays', () => assert.deepEqual(falsch(roh, [0, 2]), []));
test('missed parts and parts that were fine count', () => assert.deepEqual(falsch(roh, [0, 1]), [1, 2]));
test('nothing marked: every hot part is missed', () => assert.deepEqual(falsch(roh, []), [0, 2]));
test('the pot cools down with every step and heats up with mistakes', () => assert.deepEqual([hitze(0, 0), hitze(2, 0), hitze(4, 0), hitze(4, 1), hitze(4, 9), hitze(0, 5)], [4, 2, 0, 1, 2, 4]));
test('there are four ears', () => assert.equal(Object.keys(OHREN).length, 4));
test('one mistake may happen', () => assert.deepEqual([0, 1, 2, 3, 4].map(punkte), [2, 2, 1, 1, 0]));
