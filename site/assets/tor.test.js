const test = require('node:test'), assert = require('node:assert');
const { ziel, zaehler } = require('./tor.js');

test('the way in leads to the teacher view of the same lesson', () => {
  assert.equal(ziel('/artikel/feedback/'), '/artikel/feedback/teacher/');
  assert.equal(ziel('/edv-kurs/google-docs/index.html'), '/edv-kurs/google-docs/teacher/');
  assert.equal(ziel('/artikel/lebenslauf-verbessern/en/'), '/artikel/lebenslauf-verbessern/en/teacher/');
  assert.equal(ziel('/EDF_AGP_KURS/artikel/feedback/'), '/EDF_AGP_KURS/artikel/feedback/teacher/');
  for (const p of ['/', '/artikel/', '/programm/', '/artikel/thema/arbeitsrecht/']) assert.equal(ziel(p), null);
});

test('five quick taps open the way, slow ones do not', () => {
  const schnell = zaehler(), langsam = zaehler();
  assert.deepEqual([0, 200, 400, 600, 800].map(schnell), [false, false, false, false, true]);
  assert.ok([0, 1000, 2000, 3000, 4000, 5000].map(langsam).every(x => !x));
});
