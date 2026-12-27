// Rules of the shift plan in the game: node --test site/assets/schicht.test.js
const test = require('node:test');
const assert = require('node:assert');
const { fehler, ende, punkte, min, uhr, dauer } = require('./abenteuer-schicht.js');
const p = (beginn, ...pausen) => ({ beginn: min(beginn), pausen: pausen.map(([ab, lang]) => ({ ab: min(ab), lang })) });
const acht = { arbeit: 8, bis: '20:00' }, zehn = { arbeit: 10, bis: '19:00', gestern: '20:45', sperre: { von: '12:00', bis: '14:00', warum: '' } };

test('the end follows from work and breaks', () => assert.equal(uhr(ende(acht, p('8:00', ['12:00', 30]))), '16:30'));
test('eight hours need 30 minutes in the middle', () => {
  assert.equal(fehler(acht, p('8:00', ['12:00', 30])), '');
  assert.equal(fehler(acht, p('8:00', ['12:00', 15])), 'kurz');
  assert.equal(fehler(acht, p('8:00', ['16:00', 30])), 'rand');
  assert.equal(fehler(acht, p('8:00', ['8:00', 30])), 'rand');
});
test('six hours in one go are allowed, a quarter more is not', () => {
  assert.equal(fehler(acht, p('8:00', ['14:00', 30])), '');
  assert.equal(fehler(acht, p('8:00', ['14:15', 30])), 'lang');
});
test('up to six hours need no break, more than nine need 45 minutes', () => {
  assert.equal(fehler({ arbeit: 6, bis: '20:00' }, p('8:00', ['12:00', 0])), '');
  assert.equal(fehler({ arbeit: 9, bis: '20:00' }, p('8:00', ['12:00', 30])), '');
  assert.equal(fehler({ arbeit: 9.5, bis: '20:00' }, p('8:00', ['12:00', 30])), 'kurz');
});
test('eleven hours of rest', () => {
  assert.equal(fehler(zehn, p('7:30', ['11:00', 45])), 'ruhe');
  assert.equal(fehler(zehn, p('7:45', ['11:15', 45])), 'lang');
  assert.equal(fehler(zehn, p('8:00', ['11:30', 30], ['16:00', 15])), '');
  assert.equal(fehler(zehn, p('8:00', ['12:00', 45])), 'sperre');
  assert.equal(fehler(zehn, p('8:30', ['11:30', 30], ['16:00', 15])), 'spaet');
  assert.equal(fehler(zehn, p('8:00', ['11:00', 30], ['11:15', 30])), 'doppelt');
});
test('words and points', () => { assert.deepEqual([30, 60, 510].map(dauer), ['30 Min.', '1 Std.', '8 Std. 30 Min.']); assert.deepEqual([0, 1, 2, 3, 4].map(punkte), [2, 2, 1, 1, 0]); });
