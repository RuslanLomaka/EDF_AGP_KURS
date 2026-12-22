// Uses the built site (site/dist) like a learner and stops with exit code 1 when something is broken. Needs Playwright
// with Chromium. Run: node site/tests/browser.cjs            (site/pruefen.sh does this and everything else)
//   1. every page on a phone and on the board: no JavaScript errors, nothing wider than the phone screen
//   2. every exercise can be solved; every prompt is copied with the filled-in gaps
//   3. tips on words: every help language loads, a tip opens
//   4. every game: played with the best answers and with "wrong first, then right", all discoveries can be tapped
const { chromium } = require('playwright');
const fs = require('fs'), http = require('http'), path = require('path');
const ROOT = path.join(__dirname, '..', 'dist');
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.mp3': 'audio/mpeg' };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' };
const PC = { viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' };
const TAFEL = { viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' };
const fehler = [];
const T = t => t.replace(/\s+/g, ' ').trim();

const server = http.createServer((req, res) => {
  let f = path.join(ROOT, path.normalize(decodeURIComponent(req.url.split('?')[0])));
  if (f.startsWith(ROOT) && fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYP[path.extname(f)] || 'application/octet-stream' });
  res.end(fs.readFileSync(f));
});

const seiten = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (f === 'index.html') seiten.push({ url: ('/' + path.relative(ROOT, d) + '/').replace('//', '/'), html: fs.readFileSync(p, 'utf8') });
  }
})(ROOT);
const oeffentlich = seiten.filter(s => !s.url.includes('/teacher/'));

async function verteilt(liste, n, tu) {  // n pages at the same time
  const rest = [...liste];
  await Promise.all(Array.from({ length: n }, async () => { while (rest.length) await tu(rest.shift()); }));
}

(async () => {
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const basis = 'http://127.0.0.1:' + server.address().port;
  const b = await chromium.launch();
  const auf = async (kontext, url) => {
    const p = await kontext.newPage();
    p.on('pageerror', e => fehler.push(url + ' JavaScript: ' + e.message));
    p.on('console', m => { if (m.type() === 'error') fehler.push(url + ' ' + m.text()); });
    p.on('request', r => { if (!r.url().startsWith(basis) && !r.url().startsWith('data:')) fehler.push(url + ' loads from another server: ' + r.url()); });
    await p.goto(basis + url);
    const zu = p.locator('#hinweis-dialog button').first();
    if (await zu.isVisible().catch(() => false)) await zu.click();
    return p;
  };
  const kontext = async (art, mehr = {}) => b.newContext({ ...art, ...mehr });

  // 1. every page, two sizes
  const phone = await kontext(PHONE), tafel = await kontext(TAFEL);
  await verteilt(seiten, 6, async s => {
    const p = await auf(phone, s.url);
    const breit = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (breit > 0) fehler.push(s.url + ' is ' + breit + ' px wider than a phone');
    await p.close();
    await (await auf(tafel, s.url + '?tafel')).close();
    if (!s.url.includes('/teacher/') && /href="[^"]*\/teacher\//.test(s.html)) fehler.push(s.url + ' links to the teacher view');
  });
  console.log(seiten.length + ' pages on phone and board');

  // 2. exercises and prompts
  let uebungen = 0, prompts = 0;
  await verteilt(oeffentlich.filter(s => /class="uebung"|class="prompt"/.test(s.html)), 5, async s => {
    const c = await kontext(PHONE);
    // pages run side by side and would share one clipboard: keep the copied text on the page instead
    await c.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.kopiert = t; } } }));
    const p = await auf(c, s.url);
    const offen = await p.evaluate(() => [...document.querySelectorAll('.uebung')].map((ue, nr) => {
      const klick = x => x.click();
      if (ue.dataset.typ === 'zuordnen') {
        const l = JSON.parse(ue.dataset.loesung), ziele = ue.querySelectorAll('.ue-ziel');
        [...ue.querySelectorAll('.ue-karte')].forEach(k => { klick(k); klick(ziele[l[+k.dataset.i]]); });
      } else if (ue.dataset.typ === 'luecken') {
        ue.querySelectorAll('.ue-luecke').forEach(g => {
          klick([...ue.querySelectorAll('.ue-pool .ue-karte')].find(k => k.textContent.trim() === g.dataset.wort)); klick(g);
        });
      } else if (ue.dataset.typ === 'reihenfolge') {
        const liste = ue.querySelector('.ue-liste');
        [...liste.children].sort((x, y) => x.dataset.i - y.dataset.i).forEach(x => liste.append(x));
      } else {
        const g = new Set();
        ue.querySelectorAll('.ue-wort[data-z="1"]').forEach(w => { if (!g.has(w.dataset.g)) { g.add(w.dataset.g); klick(w); } });
      }
      klick(ue.querySelector('.ue-pruefen'));
      return /alles richtig/i.test(ue.textContent) ? '' : 'exercise ' + (nr + 1) + ' (' + ue.dataset.typ + ') cannot be solved';
    }));
    uebungen += offen.length;
    offen.filter(Boolean).forEach(o => fehler.push(s.url + ' ' + o));
    const boxen = p.locator('.prompt');
    for (let i = 0; i < await boxen.count(); i++) {
      const box = boxen.nth(i), felder = box.locator('.prompt-luecke');
      for (let k = 0; k < await felder.count(); k++) await felder.nth(k).fill('Wert');
      await box.locator('.kopieren').click();
      await box.locator('.prompt-danach a').first().waitFor({ timeout: 3000 }).catch(() => fehler.push(s.url + ' prompt ' + (i + 1) + ': no hint after copying'));
      const text = await p.evaluate(() => window.kopiert);
      if (text.length < 20 || /\[[^\]]+\]/.test(text) || (await felder.count() && !text.includes('Wert'))) fehler.push(s.url + ' prompt ' + (i + 1) + ' is copied wrong: ' + text.slice(0, 90));
      prompts++;
    }
    await c.close();
  });
  console.log(uebungen + ' exercises solved, ' + prompts + ' prompts copied');

  // 3. tips and help languages
  const mitTipps = oeffentlich.filter(s => s.html.includes('id="hilfe-sprache"'));
  await verteilt(mitTipps, 3, async s => {
    const c = await kontext(PC), p = await auf(c, s.url);
    const w = p.locator('.wort').first();
    await w.scrollIntoViewIfNeeded(); await w.hover();
    await p.locator('.tipp').waitFor({ state: 'visible', timeout: 3000 }).catch(() => fehler.push(s.url + ' tip does not open'));
    const sprachen = await p.locator('#hilfe-sprache option').evaluateAll(o => o.map(x => x.value).filter(Boolean));
    for (const code of sprachen) {
      await p.selectOption('#hilfe-sprache', code);
      await p.waitForFunction(c => { const u = document.querySelector('.kurz .uebersetzung'); return u && u.lang === (c === 'ku' ? 'kmr' : c); }, code, { timeout: 4000 })
        .catch(() => fehler.push(s.url + ' help language ' + code + ' does not appear'));
    }
    await c.close();
  });
  console.log(mitTipps.length + ' page(s) with tips and help languages');

  // 4. games
  const spiele = oeffentlich.filter(s => s.html.includes('data-abenteuer="'));
  for (const s of spiele) {
    const spielen = async (art, reihe, sammeln) => {
      const c = await kontext(art), p = await auf(c, s.url);
      const d = await p.locator('[data-abenteuer]').evaluate(e => JSON.parse(e.dataset.abenteuer));
      const held = d.helden[1], fuell = t => T(t.replace(/\{(name|vorname|anrede)\}/g, (_, k) => held[k]));
      await p.locator('.ab-held').nth(1).click();
      for (const e of sammeln ? d.entdeckungen : []) {
        const [x, y] = await p.evaluate(([x, y, sp, ze]) => {
          const r = document.querySelector('.ab-welt').getBoundingClientRect();
          return [r.left + (x + 0.5) * r.width / sp, r.top + (y + 0.5) * r.height / ze];
        }, [...e.bei, d.karte[0].length, d.karte.length]);
        await p.mouse.move(x, y); await p.waitForTimeout(60); await p.mouse.click(x, y);
        const t = await p.locator('.ab-fund .ab-urteil').textContent({ timeout: 3000 }).catch(() => '');
        if (!t.includes(e.name)) { fehler.push(s.url + ' game: discovery cannot be tapped: ' + e.name); continue; }
        await p.getByRole('button', { name: 'Weiterspielen' }).click();
      }
      let id = d.szenen[0].id;
      for (let n = 0; id !== 'ende' && n < 30; n++) {
        const sz = d.szenen.find(x => x.id === id);
        await p.locator('.ab-feld .ab-knopf').first().click();
        await p.waitForSelector('.ab-antwort', { timeout: 9000 });
        for (const punkte of reihe) {
          const a = sz.antworten.find(x => x.punkte === punkte);
          const alle = await p.locator('.ab-antwort > span:last-child').allTextContents();
          await p.locator('.ab-antwort').nth(alle.findIndex(x => T(x) === fuell(a.text))).click();
          if (punkte !== reihe[reihe.length - 1]) await p.getByRole('button', { name: 'Noch einmal antworten' }).click();
          else id = a.weiter || sz.weiter || d.szenen[d.szenen.indexOf(sz) + 1].id;
        }
        await p.locator('.ab-steuer .ab-knopf', { hasText: 'Weiter' }).click();
      }
      await p.locator('.ab-ergebnis').waitFor({ timeout: 4000 });
      if (!sammeln && d.entdeckungen.length) {  // the search goes on after the last scene: the riddle list leads to every secret
        await p.getByRole('button', { name: 'Geheimnisse suchen' }).click();
        for (const e of d.entdeckungen) {
          await p.locator('.ab-zahl', { hasText: 'Entdeckt' }).click();
          await p.getByRole('button', { name: 'Zeigen' }).first().click();
          await p.locator('.ab-fund', { hasText: e.name }).waitFor({ timeout: 4000 });
          await p.getByRole('button', { name: 'Weiterspielen' }).click();
        }
        await p.locator('.ab-zahl', { hasText: d.entdeckungen.length + '/' + d.entdeckungen.length }).waitFor({ timeout: 2000 });
        await p.getByRole('button', { name: 'Zurück zum Ergebnis' }).click();
      }
      await c.close();
    };
    await Promise.all([spielen(PC, [2], true), spielen(PHONE, [0, 2], false)]).catch(e => fehler.push(s.url + ' game: ' + e.message.split('\n')[0]));
  }
  console.log(spiele.length + ' game(s) played');

  await b.close();
  server.close();
  if (fehler.length) { console.log('\n' + fehler.length + ' ERROR(S):\n  ' + [...new Set(fehler)].slice(0, 40).join('\n  ')); process.exit(1); }
  console.log('browser: all good');
})().catch(e => { console.error(e); process.exit(1); });
