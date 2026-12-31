// Uses the built site (site/dist) like a learner and stops with exit code 1 when something is broken. Needs Playwright
// with Chromium. Run: node site/tests/browser.cjs            (site/pruefen.sh does this and everything else)
//   1. every page on a phone and on the board: no JavaScript errors, nothing wider than the phone screen
//      the door of the teacher view: hidden way in, wrong and right password
//      print pages of the teacher: 4 pages per person in one document, nothing too full or cut off
//   2. every exercise can be solved; every prompt is copied with the filled-in gaps
//   3. tips on words: every help language loads, a tip opens
//   4. every game (spiel.cjs): with the best answers, all discoveries and side quests; with "wrong first, then right" on a
//      phone; and once with all movement (walking, traffic, falling things)
//      an English version (<html lang="en">) is watched all the time: no German label may appear outside lang="de"
//   5. the way to a lesson: start page -> area -> lesson -> back; the search and its filter; "Weitermachen"
const { chromium } = require('playwright');
const { spiele: spieleSpiel } = require('./spiel.cjs');
const crypto = require('crypto'), fs = require('fs'), http = require('http'), path = require('path');
const ROOT = path.join(__dirname, '..', 'dist');
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.mp3': 'audio/mpeg' };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' };
const PC = { viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' };
const LAPTOP = { viewport: { width: 1366, height: 625 }, reducedMotion: 'reduce' };  // what a small laptop leaves between the bars of browser and system
const TABLET = { viewport: { width: 820, height: 1180 }, reducedMotion: 'reduce' };  // held upright: the game stays in the page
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
const nur = process.env.NUR;  // NUR=lebenslauf node site/tests/browser.cjs: only pages with this in the address
if (nur) seiten.splice(0, seiten.length, ...seiten.filter(s => s.url.includes(nur)));
const oeffentlich = seiten.filter(s => !s.url.includes('/teacher/'));

async function verteilt(liste, n, tu) {  // n pages at the same time
  const rest = [...liste];
  await Promise.all(Array.from({ length: n }, async () => { while (rest.length) await tu(rest.shift()); }));
}

(async () => {
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const basis = 'http://127.0.0.1:' + server.address().port;
  const b = await chromium.launch();
  const deutsch = new Set();
  // runs on English versions: collects every text the page shows that looks German (and has no English word in it)
  const wache = () => {
    if (!location.pathname.includes('/en/')) return;
    const DE = /[äöüß„]|\b(Sie|Ihre?|Ihnen|und|oder|nicht|noch|Noch|von|zu|mit|ist|Weiter|Karten?|Uhr|Lektion|Abschnitt|Punkte|Muss|Kann|Angebot|Gefunden|Geholfen|Entdeckt|Richtig|Falsch|Kopieren|Kapitel|Zum|Los|Nochmal|Die|Der|Das|als|lesen|Alle|alle|Neu|Jetzt|Tippen|Schritt|Frage|Antwort|Sehr|Das|geht|kommt|gut)\b/;
    const EN = /\b(the|a|an|is|are|of|to|and|you|your|my|by|at|in|with|for|this|must|nice|offer|like|not|as|English|Agency)\b/i;
    const pruefe = (e, t) => { t = (t || '').replace(/\s+/g, ' ').trim(); if (t && DE.test(t) && !EN.test(t) && e && !e.closest('[lang="de"], script, style, .ab-klemme')) console.debug('DEUTSCH ' + t); };
    const sieh = k => {
      if (k.nodeType === 3) { pruefe(k.parentElement, k.nodeValue); return; }
      if (k.nodeType !== 1) return;
      const g = document.createTreeWalker(k, NodeFilter.SHOW_TEXT);
      while (g.nextNode()) pruefe(g.currentNode.parentElement, g.currentNode.nodeValue);
      [k, ...k.querySelectorAll('[aria-label], [title]')].forEach(e => ['aria-label', 'title'].forEach(n => pruefe(e, e.getAttribute(n))));
    };
    document.addEventListener('DOMContentLoaded', () => {  // after the page's own observer, which translates first
      sieh(document.body);
      new MutationObserver(l => l.forEach(m => { if (m.type === 'attributes') pruefe(m.target, m.target.getAttribute(m.attributeName)); else if (m.type === 'characterData') sieh(m.target); else m.addedNodes.forEach(sieh); }))
        .observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-label', 'title'] });
    });
  };
  const auf = async (kontext, url) => {
    const p = await kontext.newPage();
    if (url.includes('/en/')) {
      p.on('console', m => {
        const t = m.text().startsWith('DEUTSCH ') && m.text().slice(8);
        if (t && !deutsch.has(t)) { deutsch.add(t); fehler.push(url + ' shows a German label (add it to site/englisch.yaml): ' + t.slice(0, 120)); }
      });
      await p.addInitScript(wache);
    }
    p.on('pageerror', e => fehler.push(url + ' JavaScript: ' + e.message));
    p.on('console', m => { if (m.type() === 'error') fehler.push(url + ' ' + m.text()); });
    p.on('request', r => { if (!r.url().startsWith(basis) && !r.url().startsWith('data:')) fehler.push(url + ' loads from another server: ' + r.url()); });
    await p.goto(basis + url);
    const zu = p.locator('#hinweis-dialog button').first();
    if (await zu.isVisible().catch(() => false)) await zu.click();
    return p;
  };
  // the tests come in with an open door: they know only the hash of the password, like the page itself
  const pruef = (seiten.map(s => /data-pruef="([^"]+)"/.exec(s.html)).find(Boolean) || [])[1];
  const kontext = async (art, mehr = {}) => {
    const c = await b.newContext({ ...art, ...mehr });
    if (!mehr.zu) await c.addInitScript(x => { try { sessionStorage.setItem('lehrkraft-offen', x); } catch (e) { /* about:blank */ } }, pruef);
    return c;
  };

  // 1. every page, two sizes
  const phone = await kontext(PHONE), tafel = await kontext(TAFEL);
  await verteilt(seiten, 6, async s => {
    const p = await auf(phone, s.url);
    const breit = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (breit > 0) fehler.push(s.url + ' is ' + breit + ' px wider than a phone');
    await p.close();
    await (await auf(tafel, s.url + '?tafel')).close();
    if (s.url !== '/' && !s.url.includes('/teacher/') && /href="[^"]*\/teacher\//.test(s.html)) fehler.push(s.url + ' links to the teacher view');
  });
  console.log(seiten.length + ' pages on phone and board');

  // 1b. the site as an app: popup once a week on phones only, never in the app itself; the app works offline
  {
    const ANDROID = 'Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
    const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
    const soll = (gut, was) => { if (!gut) fehler.push('app: ' + was); };
    const fenster = async p => { await p.waitForTimeout(2200); return p.locator('#app-fenster').isVisible(); };
    await Promise.all([[ANDROID, 'chrome'], [IPHONE, 'iphone'], [ANDROID.replace('Chrome/', 'SamsungBrowser/28.0 Chrome/'), 'samsung']].map(async ([userAgent, weg]) => {
      const c = await kontext(PHONE, { userAgent });
      let p = await c.newPage();
      await p.goto(basis + '/artikel/feedback/');
      soll(!await fenster(p), weg + ': popup together with the daily notice');
      await p.locator('#hinweis-dialog button').click();
      soll(await fenster(p), weg + ': no popup');
      soll(await p.locator('.app-schritte [data-weg="' + weg + '"] li').first().isVisible(), weg + ': not the steps for this phone');
      const o = await p.evaluate(() => { const r = document.getElementById('app-fenster').getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; });
      soll(o, weg + ': popup sticks out');
      await p.locator('.app-spaeter').click();
      const wieder = async tage => { await p.evaluate(t => localStorage.setItem('app-hinweis', String(Date.now() - t * 864e5)), tage); await p.reload(); return fenster(p); };
      soll(!await wieder(6), weg + ': popup again after 6 days');
      soll(await wieder(8), weg + ': no popup after 8 days');
      await p.locator('.app-fertig').click();
      await p.reload();
      soll(!await fenster(p), weg + ': popup although the visitor has the app');
      await c.close();
    }));
    const c = await kontext(PHONE, { userAgent: ANDROID });
    await c.addInitScript(() => { const alt = window.matchMedia.bind(window); window.matchMedia = f => /standalone/.test(f) ? { matches: true } : alt(f); });
    const p = await auf(c, '/');
    soll(!await fenster(p), 'popup inside the app');
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => navigator.serviceWorker.controller || new Promise(f => navigator.serviceWorker.addEventListener('controllerchange', f))));
    await p.goto(basis + '/artikel/feedback/', { waitUntil: 'networkidle' });
    await p.waitForTimeout(500);
    await c.setOffline(true);
    const still = fehler.length;
    await p.goto(basis + '/artikel/feedback/');
    soll(await p.locator('h1').innerText() !== 'Kein Internet' && await p.locator('[data-abenteuer]').count() === 1, 'an opened lesson does not work offline');
    soll(await p.evaluate(() => getComputedStyle(document.querySelector('.site-header')).display) === 'flex', 'no design offline');
    await p.goto(basis + '/artikel/abmahnung/');
    soll(await p.locator('h1').innerText() === 'Kein Internet', 'no offline page');
    fehler.splice(still, fehler.length - still, ...fehler.slice(still).filter(x => x.startsWith('app: ')));  // the browser reports the missing net itself
    await c.close();
    const m = await kontext(PC), q = await auf(m, '/artikel/feedback/');
    await q.locator('.site-footer a[href="/fehler/"]').click();
    soll(/body=Seite%3A%20.*feedback/.test(await q.locator('#fehler-mail').getAttribute('href')), 'the e-mail does not name the page');
    await m.close();
    console.log('app: popup, offline, report');
  }

  // 1. the quick navigation on a phone: one slim bar, the list opens with a tap, back and next go one section
  await verteilt(oeffentlich.filter(s => s.html.includes('class="schnellnav"')), 5, async s => {
    const p = await auf(phone, s.url), steht = async nr => p.waitForFunction(n => document.querySelector('.sn-jetzt .nr').textContent === n, nr, { timeout: 6000 })
      .catch(() => fehler.push(s.url + ': the bar does not go to section ' + nr));
    const hoch = await p.evaluate(() => document.querySelector('.schnellnav').offsetHeight);
    if (hoch > 75) fehler.push(s.url + ': the bar at the bottom is ' + hoch + ' px high');
    await p.click('.sn-jetzt');
    await p.locator('.sn-blatt a').nth(2).click();
    await steht('3');
    if (await p.locator('.sn-blatt').isVisible()) fehler.push(s.url + ': the list of sections stays open');
    await p.waitForTimeout(950);  // after that, back and next count from the section on the screen again
    await p.click('.sn-nach'); await steht('4');
    await p.click('.sn-vor'); await steht('3');
    await p.close();
  });

  // 1a. the door of the teacher view: hidden way in, closed without the password, open for the whole tab with it
  const tuer = seiten.find(s => s.url.startsWith('/artikel/') && s.url.endsWith('/teacher/') && !s.url.includes('/en/'));
  if (tuer) {
    const c = await kontext(PHONE, { zu: true }), salz = crypto.randomBytes(16).toString('base64');
    const probe = crypto.pbkdf2Sync('nur ein Versuch', Buffer.from(salz, 'base64'), 100000, 32, 'sha256').toString('base64');
    await c.route('**/teacher/**', async r => {
      const a = await r.fetch();
      await r.fulfill({ response: a, body: (await a.text()).replace(/data-salz="[^"]*" data-runden="\d+" data-pruef="[^"]*"/g, `data-salz="${salz}" data-runden="100000" data-pruef="${probe}"`) });
    });
    const p = await auf(c, tuer.url.replace('teacher/', ''));
    for (let i = 0; i < 5; i++) await p.locator('.site-footer').click({ position: { x: 5, y: 5 }, delay: 5 });
    await p.waitForURL('**' + tuer.url, { timeout: 5000 }).catch(() => fehler.push('five taps on the footer do not lead to the teacher view'));
    const zu = () => p.locator('main').isHidden();
    if (!await zu()) fehler.push(tuer.url + ' is open without the password');
    await p.fill('#tor-wort', 'falsch'); await p.click('#tor button');
    await p.getByText('Das Passwort stimmt nicht.').waitFor({ timeout: 5000 }).catch(() => fehler.push('the door does not say that the password is wrong'));
    if (!await zu()) fehler.push(tuer.url + ' opens with a wrong password');
    await p.fill('#tor-wort', 'nur ein Versuch'); await p.click('#tor button');
    await p.locator('main').waitFor({ timeout: 5000 }).catch(() => fehler.push(tuer.url + ' does not open with the password'));
    await p.goto(basis + '/');
    await p.click('text=Ich bin Lehrkraft');
    await p.waitForURL('**/teacher/');
    if (await zu()) fehler.push('the door is closed again on the next page');
    await c.close();
  }

  // 1b. print pages of the teacher: one document, whole sheets, nothing cut off, the picture of a sheet is drawn
  let druckseiten = 0;
  await verteilt(seiten.filter(s => s.url.endsWith('/teacher/druck/')), 2, async s => {
    const c = await kontext(PC);
    await c.addInitScript(() => { window.print = () => { window.gedruckt = (window.gedruckt || 0) + 1; }; });
    const p = await auf(c, s.url);
    for (const n of [5, 12]) {
      await p.fill('#dr-n', String(n));
      await p.click('#dr-drucken');
      const pdf = (await p.pdf({ preferCSSPageSize: true, printBackground: true })).toString('latin1');
      const zahl = (pdf.match(/\/Type\s*\/Page\b(?!s)/g) || []).length;
      if (zahl !== n * 4) fehler.push(s.url + ' prints ' + zahl + ' pages for ' + n + ' people instead of ' + n * 4);
    }
    // the printed sheets and the solutions name the same people
    await p.fill('#dr-n', '23');
    await p.click('#dr-drucken');
    const passt = await p.evaluate(() => {
      const blaetter = [...document.querySelectorAll('#dr-papierstapel .dr-seite')].map(e => (/Variante (\d+)/.exec(e.textContent) || [])[1]);
      const soll = [];
      document.querySelectorAll('.dr-loesung:not([hidden])').forEach(l => l.querySelector('.dr-wer').textContent.match(/\d+/g).forEach(x => { soll[x - 1] = l.dataset.nr; }));
      return soll.length === 23 && soll.every((v, i) => [0, 1, 2].every(k => blaetter[i * 4 + k] === v));
    });
    if (!passt) fehler.push(s.url + ' prints other versions than the solutions say');
    await p.fill('#dr-n', '12');
    await p.click('#dr-drucken');
    if (await p.evaluate(() => window.gedruckt) !== 4) fehler.push(s.url + ' does not open the print window');
    if (await p.locator('.dr-loesung:visible').count() !== 10) fehler.push(s.url + ' does not show the ten solutions');
    await p.locator('.dr-loesung').first().locator('[data-n="7"]').click();
    if (!/^7\. .{15,}/.test(T(await p.locator('.dr-grund').first().textContent()))) fehler.push(s.url + ' shows no reason for an answer');
    if (await p.evaluate(() => [...document.querySelectorAll('.dr-rollen, .dr-rollen [data-n]')].some(x => x.scrollWidth > x.clientWidth + 1))) fehler.push(s.url + ' cuts off a solution on a laptop');
    await p.emulateMedia({ media: 'print' });
    const probleme = await p.evaluate(() => [...document.querySelectorAll('#dr-papierstapel .dr-seite')].flatMap((seite, i) => {
      const r = seite.getBoundingClientRect(), ende = seite.querySelector('.dr-fuss, .dr-schnitt'), mm = 96 / 25.4, aus = [];
      const grenze = ende ? ende.getBoundingClientRect().top : r.bottom - 70 * mm;  // behind the strip the paper stays free
      const teile = [...seite.querySelectorAll('*')].filter(x => !x.closest('svg, .dr-fuss, .dr-schnitt, .dr-streifen'));
      if (teile.some(x => x.getBoundingClientRect().bottom > grenze + 1)) aus.push('page ' + (i + 1) + ' is too full');
      if ([...seite.querySelectorAll('.dr-kasten, .dr-code span, .dr-wahl, .dr-streifen div')].some(x => x.scrollWidth > x.clientWidth + 1)) aus.push('page ' + (i + 1) + ': text is cut off');
      if (seite.textContent.trim().length < 150) aus.push('page ' + (i + 1) + ' is empty');
      const bild = seite.querySelector('canvas');
      if (bild && !bild.getContext('2d').getImageData(96, 96, 1, 1).data[3]) aus.push('page ' + (i + 1) + ': a picture is missing');
      return aus;
    }));
    probleme.forEach(x => fehler.push(s.url + ' ' + x));
    druckseiten++;
    await c.close();
  });
  console.log(druckseiten + ' print pages for the teacher');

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
      return /alles richtig|all correct/i.test(ue.textContent) ? '' : 'exercise ' + (nr + 1) + ' (' + ue.dataset.typ + ') cannot be solved';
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

  // 5. finding a lesson (runs next to part 3, which does not need it)
  const finden = async () => {
    const c = await kontext(PHONE), p = await auf(c, '/'), soll = (gut, was) => { if (!gut) fehler.push('navigation: ' + was); };
    soll(!(await p.locator('#weiter').isVisible()), '"Weitermachen" shows although nothing was started');
    const kacheln = await p.locator('.bereich').evaluateAll(l => l.map(a => [a.getAttribute('href'), parseInt(a.querySelector('small').textContent, 10) || 0]));
    await p.locator('.bereich').first().click();
    await p.waitForURL('**/programm/#*');
    for (const [href, n] of kacheln) {
      const da = await p.locator('.prog-bereich', { has: p.locator('h2' + href.slice(href.indexOf('#'))) }).locator('li > a').count();
      soll(da === n, href + ' lists ' + da + ' lessons, the tile says ' + n);
    }
    const alle = await p.locator('.prog-liste li > a').count();
    soll(alle === oeffentlich.filter(s => /^\/(artikel|edv-kurs)\/[a-z0-9-]+\/$/.test(s.url)).length, 'the list does not have every lesson');
    await p.locator('.prog-liste li > a').first().click();
    await p.locator('.crumbs a').last().click();
    await p.waitForURL('**/programm/#*');
    await p.goto(basis + '/');
    await p.locator('.startsuche input').fill('Serienbrief');
    await p.keyboard.press('Enter');
    await p.locator('#liste mark').first().waitFor({ timeout: 4000 }).catch(() => soll(false, 'the search finds nothing for "Serienbrief"'));
    soll(await p.locator('#liste a[href$="/bewerbungshelfer/"]').count() === 1, 'the search misses a lesson');
    await p.locator('#suche').fill('');
    await p.locator('#bereiche button').nth(1).click();
    soll(await p.locator('#liste li').count() === kacheln[0][1], 'the filter shows the wrong number of lessons');
    await p.evaluate(() => localStorage.setItem('lektion-stand:google-docs', JSON.stringify({ fertig: 3, n: 12, nr: 4, id: 'erstellen' })));
    await p.goto(basis + '/');
    soll(await p.locator('#weiter li').count() === 1 && await p.locator('#weiter').isVisible(), '"Weitermachen" does not show the started lesson');
    await p.locator('#weiter .stand a').click();
    await p.waitForURL('**/edv-kurs/google-docs/#erstellen');
    await c.close();
    console.log('navigation, search and "Weitermachen"');
  };

  // 3. tips and help languages
  const mitTipps = oeffentlich.filter(s => s.html.includes('id="hilfe-sprache"'));
  await Promise.all([nur || finden(), verteilt(mitTipps, 3, async s => {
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
  })]);
  console.log(mitTipps.length + ' page(s) with tips and help languages');

  // 4. games
  const spiele = oeffentlich.filter(s => s.html.includes('data-abenteuer="'));
  // the clock of the pictures runs three times as fast, so that the version with movement does not take minutes
  const schnell = () => { const r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => r(t => f(t * 3)); };
  // on phones and computers the running game fills the window: a square picture of always the same size, the way on is on the screen
  const fuellt = (f, p, art) => {
    const wo = 'game on a ' + (art === PHONE ? 'phone' : 'laptop');
    let seite = 0, erste = true;
    return async () => {
      const m = () => p.evaluate(() => {
        const k = e => { const r = document.querySelector(e).getBoundingClientRect(); return [r.width, r.height, r.top, r.bottom, r.right].map(Math.round); };
        return { bild: k('.ab-welt'), feld: k('.ab-feld'), kopf: k('.ab-kopf'), knopf: k('.ab-feld .ab-knopf'), voll: !!document.querySelector('.ab-voll'), breit: document.documentElement.scrollWidth, w: innerWidth, h: innerHeight };
      });
      if (erste) {  // leave the game and come back
        await p.locator('.ab-zu').click();
        if ((await m()).voll) f.push(wo + ': ✕ does not leave it');
        await p.locator('.ab-pause button').click();
        erste = false;
      }
      const x = await m();
      seite = seite || x.bild[0];
      if (!x.voll) f.push(wo + ' does not fill the screen');
      if (x.bild[0] !== x.bild[1] || x.bild[0] !== seite) f.push(wo + ': picture is ' + x.bild[0] + ' × ' + x.bild[1] + ', before ' + seite);
      if (x.kopf[4] > x.w || x.breit > x.w || (art === PHONE ? x.kopf[3] > x.bild[3] + 2 || x.feld[2] < x.bild[3] : x.feld[0] < 400 || x.bild[0] < x.h * 0.9) || x.feld[3] > x.h) f.push(wo + ': something sticks out ' + JSON.stringify(x));
      if (x.knopf[3] > x.h) f.push(wo + ': one must scroll to the button');
    };
  };
  // there everything a tap adds to the text (an answer, a reason) must be in view, not behind the button at the bottom
  const ungesehen = () => {
    window.ungesehen = [];
    addEventListener('DOMContentLoaded', () => {
      const feld = document.querySelector('.ab-feld');
      if (!feld) return;
      let getippt = -1e9;
      document.addEventListener('click', () => { getippt = performance.now(); }, true);
      new MutationObserver(alle => {
        if (performance.now() - getippt > 600 || alle.some(m => m.target === feld && m.removedNodes.length)) return;
        const neu = alle.flatMap(m => [...m.addedNodes]).filter(n => n.nodeType === 1 && n.textContent.trim() && !n.closest('.ab-steuer'));
        requestAnimationFrame(() => {
          if (!neu.length || !document.querySelector('.ab-voll')) return;
          const letzte = feld.lastElementChild, r = feld.getBoundingClientRect(), unten = getComputedStyle(letzte).position === 'sticky' ? letzte.getBoundingClientRect().top : r.bottom;
          const da = neu.filter(e => e.isConnected && e.offsetHeight);
          if (da.length && !da.some(e => { const x = e.getBoundingClientRect(); return Math.min(x.bottom, unten) - Math.max(x.top, r.top) >= Math.min(18, x.height - 1); })) {
            window.ungesehen.push(feld.closest('[data-abenteuer]').dataset.art + ' .' + da[0].className + ' „' + da[0].textContent.slice(0, 50) + '“');
          }
        });
      }).observe(feld, { childList: true, subtree: true });
    });
  };
  const partien = spiele.flatMap(s => {
    const spielen = async (art, wie, flott) => {
      const c = await kontext(art);
      if (flott) await c.addInitScript(schnell);
      const voll = art !== TABLET;
      if (voll) await c.addInitScript(ungesehen);
      const p = await auf(c, s.url), f = [];
      p.setDefaultTimeout(12000);
      const d = await p.locator('[data-abenteuer]').evaluate(e => JSON.parse(e.dataset.abenteuer));
      await spieleSpiel(p, d, { ...wie, fehler: f, ...(voll ? { vorher: fuellt(f, p, art) } : {}) }).catch(async e => {  // say where it stopped, so that nobody has to guess
        const wo = await p.locator('.ab-feld').innerText({ timeout: 2000 }).catch(() => '?');
        f.push('game: ' + e.message.split('\n').slice(0, 4).map(x => x.trim()).join(' ') + ' | ' + (flott ? 'moving' : JSON.stringify(wie)) + ' | on the screen: ' + wo.replace(/\s+/g, ' ').slice(0, 260));
      });
      if (voll) f.push(...await p.evaluate(() => [...new Set(window.ungesehen)]).then(l => l.map(x => 'game: an answer appears out of sight: ' + x)));
      fehler.push(...f.map(t => s.url + ' ' + t));
      await c.close();
    };
    return [() => spielen(TABLET, { entdecke: true, pause: 3 }), () => spielen(PHONE, { reihe: [0, 2] }), () => spielen({ ...LAPTOP, reducedMotion: 'no-preference' }, {}, true)];
  });
  // eight at a time: with all of them at once the figures walk so slowly that a step runs into its time limit
  await Promise.all(Array.from({ length: 8 }, async () => { while (partien.length) await partien.shift()(); }));
  // a saved game can be deleted, and a broken one does no harm
  await Promise.all(['{"form":1}', null].map(async kaputt => {
    const c = await kontext(PC), p = await auf(c, spiele[0].url);
    const d = await p.locator('[data-abenteuer]').evaluate(e => JSON.parse(e.dataset.abenteuer));
    await p.evaluate(x => localStorage.setItem('spiel-stand:' + location.pathname, x), kaputt || JSON.stringify({ form: 1, held: 0, szene: d.szenen[1].id, uhr: '9:00', punkte: 1, erledigt: 1,
      saetze: [], entdeckt: [], hilfe: {}, gesagt: {}, ergebnis: {}, kraft: { mut: 1, geduld: 1, ordnung: 1 }, kekse: 0, beutel: [], gewachsen: [] }));
    await p.reload();
    if (!kaputt) await p.locator('.ab-alt .ab-zweit').click();
    if (await p.locator('.ab-alt').count() || !(await p.locator('.ab-held').count())) fehler.push('game: a ' + (kaputt ? 'broken saved game is offered' : 'deleted saved game is still offered'));
    if (!kaputt && await p.evaluate(() => localStorage.getItem('spiel-stand:' + location.pathname))) fehler.push('game: "Spielstand löschen" deletes nothing');
    await c.close();
  }));
  console.log(spiele.length + ' game(s) played');

  await b.close();
  server.close();
  if (fehler.length) { console.log('\n' + fehler.length + ' ERROR(S):\n  ' + [...new Set(fehler)].slice(0, 40).join('\n  ')); process.exit(1); }
  console.log('browser: all good');
})().catch(e => { console.error(e); process.exit(1); });
