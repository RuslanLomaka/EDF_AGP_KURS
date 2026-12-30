// Paper of the print page: node --test site/assets/druck.test.js
const test = require('node:test');
const assert = require('node:assert');
const { stapel, papier, anzahl, personen } = require('./druck.js');

test('the pages of one person lie together: worksheet 1, test 1, worksheet 2 …', () => {
  assert.deepEqual(stapel(3).map(x => x.art + x.nr), ['blatt1', 'test1', 'blatt2', 'test2', 'blatt3', 'test3']);
});
test('everybody gets whole sheets of paper: 4 pages on 2 sheets', () => {
  for (let n = 1; n <= 30; n++) assert.deepEqual(papier(n), { seiten: 4 * n, blatt: 2 * n });
});
test('from person 11 on the versions repeat in a mixed order', () => {
  const folge = stapel(30).filter(x => x.art === 'test').map(x => x.nr);
  for (const ab of [0, 10, 20]) assert.equal(new Set(folge.slice(ab, ab + 10)).size, 10);  // each version once in ten people
  folge.forEach((v, i) => folge.forEach((x, j) => { if (j > i && v === x) assert.ok(j - i >= 4 && j - i !== 10 && j - i !== 20, 'person ' + (i + 1) + ' and ' + (j + 1)); }));
  for (let n = 1; n <= 30; n++) assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].flatMap(v => personen(v, n)).sort((a, b) => a - b), Array.from({ length: n }, (_, i) => i + 1));
  personen(3, 30).forEach(p => assert.equal(folge[p - 1], 3));
  assert.equal(new Set(stapel(10).map(x => x.art + x.nr)).size, 20);
});
test('any input becomes a number from 1 to 30', () => assert.deepEqual(['', '0', '5', '7.4', '99', 'x'].map(anzahl), [1, 1, 5, 7, 30, 1]));
