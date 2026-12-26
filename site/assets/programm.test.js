// Rules of the programming task in the game: node --test site/assets/programm.test.js
const test = require('node:test');
const assert = require('node:assert');
const { fehlerBei, punkte } = require('./abenteuer-programm.js');

test('the right order runs through', () => assert.equal(fehlerBei([0, 1, 2, 3], 4), -1));
test('the robot stops at the first wrong card, a trap or a step that comes too early', () => {
  assert.equal(fehlerBei([0, 2, 1, 3], 4), 1);
  assert.equal(fehlerBei([0, 1, 5], 4), 2);
  assert.equal(fehlerBei([4], 4), 0);
});
test('a missing step is noticed at the end, one card too many as well', () => {
  assert.equal(fehlerBei([0, 1], 4), 2);
  assert.equal(fehlerBei([], 4), 0);
  assert.equal(fehlerBei([0, 1, 2, 3, 4], 4), 4);
});
test('one repair is normal, guessing costs points', () => assert.deepEqual([0, 1, 2, 3, 4, 9].map(punkte), [2, 2, 1, 1, 0, 0]));
