// Paper of the print page: node --test site/assets/druck.test.js
const test = require('node:test');
const assert = require('node:assert');
const { stapel, papier, anzahl } = require('./druck.js');

test('the pages of one person lie together: worksheet 1, test 1, worksheet 2 …', () => {
  assert.deepEqual(stapel(3).map(x => x.art + x.nr), ['blatt1', 'test1', 'blatt2', 'test2', 'blatt3', 'test3']);
});
test('everybody gets whole sheets of paper: 4 pages on 2 sheets', () => {
  for (let n = 1; n <= 30; n++) assert.deepEqual(papier(n), { seiten: 4 * n, blatt: 2 * n });
});
test('from person 11 on the versions repeat', () => {
  assert.equal(stapel(12)[20].nr, 1);
  assert.equal(new Set(stapel(10).map(x => x.art + x.nr)).size, 20);
});
test('any input becomes a number from 1 to 30', () => assert.deepEqual(['', '0', '5', '7.4', '99', 'x'].map(anzahl), [1, 1, 5, 7, 30, 1]));
