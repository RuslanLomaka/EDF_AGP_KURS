// Free days in a row in the game on feasts and holidays: node --test site/assets/bruecke.test.js
const test = require('node:test');
const assert = require('node:assert');
const { reihe, kette, beste, punkte } = require('./abenteuer-bruecke.js');

const ostern = { von: '2027-03-20', bis: '2027-04-04', bretter: 4, tage: [
  { tag: '2027-03-25', name: 'Gründonnerstag' }, { tag: '2027-03-26', name: 'Karfreitag', frei: true }, { tag: '2027-03-29', name: 'Ostermontag', frei: true }] };
const mai = { von: '2027-05-01', bis: '2027-05-30', bretter: 4, sperre: { '2027-05-07': 'x', '2027-05-20': 'x' }, tage: [
  { tag: '2027-05-06', frei: true }, { tag: '2027-05-17', frei: true }, { tag: '2027-05-27', frei: true }] };
const winter = { von: '2027-12-18', bis: '2028-01-09', bretter: 5, tage: [{ tag: '2027-12-24' }, { tag: '2027-12-31' }, { tag: '2028-01-01', frei: true }, { tag: '2028-01-06', frei: true }] };

test('weekends and legal holidays are free, a feast that is no holiday is a working day', () => {
  const r = reihe(ostern);
  assert.equal(r.length, 16);
  assert.deepEqual(r.filter(d => d.frei).map(d => d.tag.slice(5)), ['03-20', '03-21', '03-26', '03-27', '03-28', '03-29', '04-03', '04-04']);
  assert.equal(reihe(winter).find(d => d.tag === '2027-12-24').frei, false);
});
test('leave joins the islands to one chain', () => {
  assert.deepEqual(kette(ostern, []), { von: '2027-03-26', bis: '2027-03-29', laenge: 4 });
  assert.equal(kette(ostern, ['2027-03-22', '2027-03-23', '2027-03-24', '2027-03-25']).laenge, 10);
  assert.equal(kette(ostern, ['2027-03-23']).laenge, 4);
});
test('the best chain: Easter 10 days with 4 planks', () => assert.equal(beste(ostern).laenge, 10));
test('blocked days leave one way in May', () => {
  const b = beste(mai);
  assert.equal(b.laenge, 9);
  assert.deepEqual(b.urlaub, ['2027-05-24', '2027-05-25', '2027-05-26', '2027-05-28']);
  assert.equal(beste({ ...mai, sperre: {} }).laenge, 9);
});
test('at the end of the year it needs both: New Year\'s Eve is a working day, the 6th of January is a holiday in Munich', () => {
  const b = beste(winter);
  assert.equal(b.laenge, 10);
  assert.deepEqual(b.urlaub, ['2027-12-31', '2028-01-03', '2028-01-04', '2028-01-05', '2028-01-07']);
  assert.equal(kette(winter, ['2027-12-27', '2027-12-28', '2027-12-29', '2027-12-30']).laenge, 6);
});
test('one mistake is allowed, guessing is not', () => assert.deepEqual([0, 1, 2, 3, 4].map(punkte), [2, 2, 1, 1, 0]));
