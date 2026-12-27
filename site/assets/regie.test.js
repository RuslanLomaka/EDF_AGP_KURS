// Rules of directing in the game: node --test site/assets/regie.test.js
const test = require('node:test');
const assert = require('node:assert');
const { REGLER, falsch, punkte } = require('./abenteuer-regie.js');

const regler = [{ was: 'blick', gut: 'an' }, { was: 'haende', gut: 'offen' }, { was: 'abstand', gut: 'arm' }, { was: 'gesicht', gut: 'ernst' }];
test('names every wrong setting, also a missing one', () => {
  assert.deepEqual(falsch(regler, { blick: 'an', haende: 'offen', abstand: 'arm', gesicht: 'ernst' }), []);
  assert.deepEqual(falsch(regler, { blick: 'an', haende: 'arme', abstand: 'arm' }), ['haende', 'gesicht']);
});
test('one mistake may happen, guessing costs points', () => assert.deepEqual([0, 1, 2, 3, 4, 9].map(punkte), [2, 2, 1, 1, 0, 0]));
test('somebody who guesses rarely gets both points', () => {
  let voll = 0;
  for (let n = 0; n < 81; n++) { const f = [1, 3, 9, 27].filter(d => Math.floor(n / d) % 3).length; if (f <= 1) voll++; }  // 4 settings, 3 choices each
  assert.ok(voll / 81 < 0.15);
});
test('every setting has a name and at least three choices', () => Object.values(REGLER).forEach(([name, o]) => assert.ok(name && Object.keys(o).length >= 3)));
