// Sums and points of the payday in the game on contracts and payslips: node --test site/assets/abrechnen.test.js
const test = require('node:test');
const assert = require('node:assert');
const { beutel, richtig, punkte, neigung } = require('./abenteuer-abrechnen.js');

const posten = [{ betrag: 60, gut: true }, { betrag: -6, gut: true }, { betrag: -8, gut: false }, { betrag: 8, gut: true, vergessen: true }, { betrag: 5, gut: false, vergessen: true }];
test('the bag holds everything on the slip, right or wrong, but nothing that was forgotten', () => assert.equal(beutel(posten), 46));
test('right is what counts, also when it was forgotten', () => assert.equal(richtig(posten), 62));
test('one mistake is allowed, guessing is not', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 9].map(punkte), [2, 2, 1, 1, 0, 0]);
});
test('the balance leans to the heavier side and never falls over', () => {
  assert.equal(neigung(40, 40), 0);
  assert.ok(neigung(40, 20) < 0 && neigung(40, 50) > 0);
  assert.equal(neigung(90, 0), -1);
  assert.equal(neigung(0, 90), 1);
});
