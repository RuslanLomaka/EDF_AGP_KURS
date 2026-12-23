// Points of the case file in the detective game: node --test site/assets/akte.test.js
const test = require('node:test');
const assert = require('node:assert');
const { punkte } = require('./abenteuer-akte.js');
const FALL = { echt: false, stempel: false, falsch: 0, verpasst: 0, geprueft: 1 };

test('right stamp, clues found, company checked: 2 points, one mistake is allowed', () => {
  assert.equal(punkte(FALL), 2);
  assert.equal(punkte({ ...FALL, verpasst: 1 }), 2);
  assert.equal(punkte({ ...FALL, echt: true, stempel: true, falsch: 1 }), 2);
});
test('guessing does not pay: no check, tapping everything or missing clues gives 1 point', () => {
  assert.equal(punkte({ ...FALL, geprueft: 0 }), 1);
  assert.equal(punkte({ ...FALL, falsch: 4 }), 1);
  assert.equal(punkte({ ...FALL, falsch: 1, verpasst: 1 }), 1);
});
test('a wrong stamp gives nothing, however good the search was', () => {
  assert.equal(punkte({ ...FALL, stempel: true }), 0);
  assert.equal(punkte({ ...FALL, echt: true }), 0);
});
