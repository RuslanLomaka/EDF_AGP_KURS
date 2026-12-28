// Deadlines and points of the letters in the game on official letters: node --test site/assets/brief.test.js
const test = require('node:test');
const assert = require('node:assert');
const { gezaehlt, letzterTag, punkte, groesse } = require('./abenteuer-brief.js');

test('one month is the same number in the next month, two weeks are 14 days', () => {
  assert.equal(gezaehlt('2027-05-10', '1 monat'), '2027-06-10');
  assert.equal(gezaehlt('2027-12-15', '1 monat'), '2028-01-15');
  assert.equal(gezaehlt('2027-06-23', '2 wochen'), '2027-07-07');
});
test('a day that does not exist becomes the last day of the month', () => {
  assert.equal(gezaehlt('2027-08-31', '1 monat'), '2027-09-30');
  assert.equal(gezaehlt('2027-01-31', '1 monat'), '2027-02-28');
  assert.equal(gezaehlt('2028-01-31', '1 monat'), '2028-02-29');
});
test('on a weekend or a holiday the next working day counts', () => {
  assert.equal(letzterTag('2027-06-17', '1 monat'), '2027-07-19');
  assert.equal(letzterTag('2027-01-20', '1 monat'), '2027-02-22');
  assert.equal(letzterTag('2027-03-12', '2 wochen', { '2027-03-26': 'Karfreitag', '2027-03-29': 'Ostermontag' }), '2027-03-30');
  assert.equal(letzterTag('2027-06-23', '2 wochen'), '2027-07-07');
});
test('one mistake is allowed, guessing is not', () => assert.deepEqual([0, 1, 2, 3, 4, 9].map(punkte), [2, 2, 1, 1, 0, 0]));
test('right answers make the learner grow, mistakes make the letter bigger again, at the end everybody is tall', () => {
  assert.equal(groesse(0, 0, 5), 0);
  assert.ok(groesse(3, 0, 5) > groesse(2, 0, 5) && groesse(3, 1, 5) < groesse(3, 0, 5));
  assert.equal(groesse(0, 4, 5), 0);
  assert.equal(groesse(5, 4, 5), 1);
});
