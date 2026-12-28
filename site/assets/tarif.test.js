// Rules of the collective bargaining in the game: node --test site/assets/tarif.test.js
const test = require('node:test');
const assert = require('node:assert');
const { kosten, jaVon, gilt, punkte } = require('./abenteuer-tarif.js');

const s = {
  themen: [{ kosten: [0, 3, 6] }, { kosten: [0, 2, 5] }], kasse: 8,
  mitglieder: [{ will: [[0, 1]] }, { will: [[0, 2]] }, { will: [[1, 1]] }, { will: [[0, 1], [1, 2]] }],
};
test('the package costs the sum of its steps', () => assert.equal(kosten(s.themen, [2, 1]), 8));
test('members say yes from their step on', () => assert.deepEqual(jaVon(s.mitglieder, [2, 1]), [true, true, true, false]));
test('a wish may name two topics', () => assert.deepEqual(jaVon(s.mitglieder, [1, 2]), [true, false, true, true]));
test('three of four and a chest that can pay: agreed', () => assert.ok(gilt(s, [2, 1]) && gilt(s, [1, 2])));
test('too expensive or too few votes: not agreed', () => assert.ok(!gilt(s, [2, 2]) && !gilt(s, [0, 0]) && !gilt(s, [1, 1])));
test('one mistake may happen', () => assert.deepEqual([0, 1, 2, 3, 4].map(punkte), [2, 2, 1, 1, 0]));
