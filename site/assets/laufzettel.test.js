// Rules of the way through the offices in the game: node --test site/assets/laufzettel.test.js
const test = require('node:test');
const assert = require('node:assert');
const { STATIONEN, vergleich, punkte } = require('./abenteuer-laufzettel.js');
const fehler = (braucht, wahl) => { const d = vergleich(braucht, wahl); return d.zuviel.length + d.fehlt.length; };

test('the right stations in any order', () => assert.equal(fehler(['gewerbeamt', 'finanzamt'], ['finanzamt', 'gewerbeamt']), 0));
test('says what is too much and what is missing', () => assert.deepEqual(vergleich(['handwerksrolle', 'finanzamt'], ['erlaubnis', 'finanzamt']), { zuviel: ['erlaubnis'], fehlt: ['handwerksrolle'] }));
test('ticking everything is no way to win', () => assert.equal(punkte(fehler(['finanzamt'], STATIONEN) + fehler(['gewerbeamt', 'finanzamt'], STATIONEN)), 0));
test('always the two usual offices does not win either', () => assert.equal(punkte([['auslaenderbehoerde', 'finanzamt'], ['foerderung', 'handwerksrolle', 'gewerbeamt', 'finanzamt'], ['foerderung', 'erlaubnis', 'gewerbeamt', 'finanzamt']].reduce((n, b) => n + fehler(b, ['gewerbeamt', 'finanzamt']), 0)), 0));
test('one mistake may happen, guessing costs points', () => assert.deepEqual([0, 1, 2, 3, 4, 9].map(punkte), [2, 2, 1, 1, 0, 0]));
