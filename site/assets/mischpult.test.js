// Rules of the mixing desk in the game: node --test site/assets/mischpult.test.js
const test = require('node:test');
const assert = require('node:assert');
const { richtig, schief, punkte } = require('./abenteuer-mischpult.js');
const gewinn = (nach, ...teile) => ({ art: 'gewinn', nach, betrag: 1200, kanaele: teile.map(teil => ({ teil })) });
const schuld = (betrag, ...haftet) => ({ art: 'schuld', betrag, kanaele: haftet.map(h => ({ haftet: h })) });

test('profit by contributions and by agreed shares', () => assert.deepEqual([richtig(gewinn('einlagen', 3000, 2000, 1000)), richtig(gewinn('anteile', 50, 30, 20))], [[600, 400, 200], [600, 360, 240]]));
test('nothing agreed: everybody gets the same, whatever they brought along', () => assert.deepEqual(richtig(gewinn('koepfe', 5, 1, 0)), [400, 400, 400]));
test('partners of a GbR: the whole bill from each of them', () => assert.deepEqual(richtig(schuld(6000, 'voll', 'voll')), [6000, 6000]));
test('limited partner: only the part of the contribution that is still missing', () => assert.deepEqual(richtig(schuld(9000, 'voll', 'nichts', 2000)), [9000, 0, 2000]));
test('never more than the bill', () => assert.deepEqual(richtig(schuld(1000, 'voll', 5000)), [1000, 1000]));
test('says which faders are wrong', () => assert.deepEqual([schief(schuld(9000, 'voll', 'nichts'), [4500, 4500]), schief(schuld(9000, 'voll', 'nichts'), [9000, 0])], [[0, 1], []]));
test('one whistle may happen, guessing costs points', () => assert.deepEqual([0, 1, 2, 3, 4, 9].map(punkte), [2, 2, 1, 1, 0, 0]));
