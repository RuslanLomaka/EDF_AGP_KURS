// Saving and loading a game: node --test site/assets/stand.test.js
const test = require('node:test');
const assert = require('node:assert');
const { packe, lies } = require('./abenteuer-stand.js');
const d = { helden: [{}, {}], szenen: [{ id: 'a' }, { id: 'b' }], punkte_max: 4, entdeckungen: [{}, {}], personen: [{ id: 'p' }], nebenaufgaben: [{ id: 'q' }] };
const z = () => ({ szene: 'b', uhr: '9:30', punkte: 2, erledigt: 1, saetze: ['a'], entdeckt: new Set([1]), hilfe: { q: 'hat' }, gesagt: { p: 3 }, ergebnis: { a: 2 },
  kraft: { mut: 3, geduld: 2, ordnung: 1 }, kekse: 2, beutel: new Set(['seil']), gewachsen: new Set(['a']) });
const hinUndHer = (stand, spiel = d) => lies(JSON.parse(JSON.stringify(packe(stand, 1))), spiel);

test('a saved game comes back as it was', () => {
  const s = hinUndHer(z());
  assert.equal(s.held, 1);
  for (const k of ['szene', 'uhr', 'punkte', 'erledigt', 'saetze', 'entdeckt', 'hilfe', 'gesagt', 'ergebnis']) assert.deepEqual(s.z[k], z()[k], k);
});
test('dice: strengths, biscuits and backpack come back too', () => {
  const s = hinUndHer(z(), { ...d, wuerfel: { kekse: 1, rucksack: { seil: {} } } });
  for (const k of ['kraft', 'kekse', 'beutel', 'gewachsen']) assert.deepEqual(s.z[k], z()[k], k);
});
test('the lesson has changed: what is gone is left out, a missing scene starts again', () => {
  assert.equal(hinUndHer({ ...z(), szene: 'weg' }), null);
  const s = hinUndHer({ ...z(), saetze: ['a', 'weg'], entdeckt: new Set([1, 7]), hilfe: { weg: 'hat' } });
  assert.deepEqual([s.z.saetze, [...s.z.entdeckt], s.z.hilfe], [['a'], [1], {}]);
});
test('broken entries are ignored', () => {
  for (const x of [null, 3, [], {}, { form: 1 }, { ...packe(z(), 9) }, { ...packe(z(), 0), punkte: 99 }, { ...packe(z(), 0), saetze: 'a' }, { ...packe(z(), 0), form: 0 }]) assert.equal(lies(x, d), null);
});
test('nothing done yet is not worth going on', () => assert.equal(hinUndHer({ ...z(), erledigt: 0 }), null));
