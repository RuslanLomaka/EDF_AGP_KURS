// Builds the printable cards for the article "Small Talk und Pünktlichkeit" (A4, German, B1): 24 questions and
// 8 closing sentences on two pages, to cut out.
// Usage (from the repository root): node materials/small-talk/generator/erstellen.cjs
// Needs Playwright with Chromium (require('playwright')).
const path = require('path');
const { chromium } = require('playwright');

const FRAGEN = [
  'Wie sind Sie heute hierhergekommen?', 'Was essen Sie am liebsten zum Frühstück?', 'Was machen Sie, wenn es regnet?', 'Kaffee oder Tee?',
  'Was war Ihre letzte kleine Freude?', 'Welches Essen aus Ihrer Kindheit vermissen Sie?', 'Was haben Sie am Wochenende vor?', 'Welches deutsche Wort ist lustig?',
  'Sind Sie morgens fit?', 'Welche App benutzen Sie oft?', 'Wo in der Stadt sind Sie am liebsten?', 'Sie haben morgen frei und 50 Euro. Was machen Sie?',
  'Welche Musik hören Sie gern?', 'Können Sie gut kochen?', 'Was war Ihr erster Job?', 'Welche Jahreszeit mögen Sie?',
  'Welchen Film haben Sie zuletzt gesehen?', 'Haben Sie heute gut geschlafen?', 'Was möchten Sie noch lernen?', 'Welchen Sport sehen Sie gern?',
  'Was kaufen Sie immer zu viel?', 'Stadt oder Dorf?', 'Was nehmen Sie auf eine Insel mit?', 'Was hat Sie in Deutschland überrascht?',
];
const SCHLUSS = [
  'Schön, dass wir gesprochen haben. Bis bald!', 'Ich muss leider los. Schönen Tag noch!', 'Das ist interessant! Erzählen Sie mir später mehr?', 'Mein Bus kommt gleich. Bis morgen!',
  'Ich muss jetzt zur Besprechung. Bis später!', 'Ich hole mir noch einen Kaffee. Bis gleich!', 'Danke für den Tipp! Ich muss weiter.', 'Schönen Feierabend und bis morgen!',
];
const CSS = `
@page { size: A4; margin: 0; }
* { box-sizing: border-box; }
body { margin: 0; font-family: Arial, "Liberation Sans", Helvetica, sans-serif; color: #161a2e; }
.seite { width: 210mm; height: 296.5mm; padding: 9mm 9mm 0; page-break-after: always; }
.seite:last-child { page-break-after: auto; }
.oben { display: flex; justify-content: space-between; margin: 0 0 2.5mm; font-size: 9pt; color: #5b6277; }
.blatt { display: grid; grid-template-columns: repeat(4, 1fr); grid-template-rows: repeat(4, 66mm); border-top: 1px dashed #a3a9ba; border-left: 1px dashed #a3a9ba; }
.karte { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4mm; padding: 4mm; text-align: center; border-right: 1px dashed #a3a9ba; border-bottom: 1px dashed #a3a9ba; }
.karte b { font-size: 14pt; line-height: 1.3; }
.karte span { font-size: 9.5pt; color: #ffffff; background: #4338ca; border-radius: 9mm; padding: 1mm 3.5mm; }
.karte.schluss span { background: #be185d; }
`;
const karten = [...FRAGEN.map((t) => ['Frage', t, '']), ...SCHLUSS.map((t) => ['Schluss', `„${t}“`, ' schluss'])];
const seiten = [0, 16].map((i) => `<div class="seite"><p class="oben"><span>✂ Entlang der Linien ausschneiden · Blatt ${i / 16 + 1} von 2</span>
<span>edv.ruslanlomaka.org/artikel/small-talk-und-puenktlichkeit/</span></p><div class="blatt">${karten.slice(i, i + 16)
    .map(([art, text, k]) => `<div class="karte${k}"><span>${art}</span><b>${text}</b></div>`).join('')}</div></div>`).join('');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(`<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Small-Talk-Karten</title><style>${CSS}</style></head><body>${seiten}</body></html>`, { waitUntil: 'load' });
  await page.pdf({ path: path.join(__dirname, '..', 'small-talk-karten.pdf'), format: 'A4', printBackground: true, preferCSSPageSize: true });
  console.log('small-talk-karten.pdf');
  await browser.close();
})();
