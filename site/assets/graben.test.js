// Dates and points of the excavation in the CV game: node --test site/assets/graben.test.js
const test = require('node:test');
const assert = require('node:assert');
const { spanne, pause, punkte } = require('./abenteuer-graben.js');

test('dates: month and year count, "heute" is later than everything', () => {
  assert.deepEqual(spanne('03/2021 – 02/2025'), [2021 * 12 + 3, 2025 * 12 + 2]);
  assert.equal(spanne('11/2025 – heute')[1], Infinity);
});
test('a pause is counted in whole months between two stations', () => {
  assert.equal(pause('05/2021 – 02/2025', '08/2018 – 04/2021'), 0);
  assert.equal(pause('08/2015 – 07/2018', '09/2009 – 06/2015'), 1);
  assert.equal(pause('11/2025 – heute', '05/2021 – 02/2025'), 8);
  assert.equal(pause('09/2026 – heute', '11/2025 – heute'), 0);
});
test('two swapped finds are allowed, guessing is not', () => {
  assert.equal(punkte(0), 2);
  assert.equal(punkte(2), 2);
  assert.equal(punkte(3), 1);
  assert.equal(punkte(6), 0);
});
