// Rules of pay day in the game: node --test site/assets/kasse.test.js
const test = require('node:test');
const assert = require('node:assert');
const { netto, punkte, zahl } = require('./abenteuer-kasse.js');

test('only what the law says leaves the chest', () => assert.equal(netto(2500, [{ betrag: 187, recht: true }, { betrag: 30 }, { betrag: 545, recht: true }, { betrag: 40, recht: false }]), 1768));
test('one mistake may happen, guessing costs points', () => assert.deepEqual([0, 1, 2, 3, 4, 9].map(punkte), [2, 2, 1, 1, 0, 0]));
test('somebody who guesses rarely gets both points', () => {
  let voll = 0;
  for (let n = 0; n < 128; n++) if ([...n.toString(2)].filter(x => x === '1').length <= 1) voll++;  // 7 people, pay or refuse
  assert.ok(voll / 128 < 0.1);
});
test('numbers look German', () => assert.deepEqual([60, 1768, 12500].map(zahl), ['60', '1.768', '12.500']));
