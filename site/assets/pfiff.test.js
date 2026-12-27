// Rules of the referee in the game: node --test site/assets/pfiff.test.js
const test = require('node:test');
const assert = require('node:assert');
const { karte, punkte } = require('./abenteuer-pfiff.js');
const heft = [{ wer: 'a', thema: 'spaet' }];

test('no breach of duty, no card', () => assert.equal(karte({ wer: 'a' }, heft), 'keine'));
test('the first breach of duty is a warning', () => assert.equal(karte({ wer: 'b', thema: 'spaet' }, heft), 'gelb'));
test('a similar breach after a warning can be red', () => assert.equal(karte({ wer: 'a', thema: 'spaet' }, heft), 'rot'));
test('another kind of breach needs its own warning', () => assert.equal(karte({ wer: 'a', thema: 'handy' }, heft), 'gelb'));
test('very serious breaches need no warning first', () => assert.equal(karte({ wer: 'b', thema: 'diebstahl', schwer: true }, []), 'rot'));
test('nobody gets a second card for the very same event', () => assert.equal(karte({ wer: 'a', thema: 'spaet', vorbei: true }, heft), 'keine'));
test('one mistake may happen, guessing costs points', () => assert.deepEqual([0, 1, 2, 3, 4, 9].map(punkte), [2, 2, 1, 1, 0, 0]));
test('somebody who guesses six cases rarely gets both points', () => assert.ok((1 + 6 * 2) / 3 ** 6 < 0.02));
