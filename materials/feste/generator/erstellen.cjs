// Builds the two printable forms for the lesson "Feste und Traditionen" (A4, German, B1): the calendar of feasts and leave for 2027 and
// the notice for the stairwell. Usage (from the repository root): node materials/feste/generator/erstellen.cjs
// Needs Playwright with Chromium (require('playwright')). For another year, change JAHR and MONATE.
const path = require('path');
const { chromium } = require('playwright');

const ZIEL = path.join(__dirname, '..');
const ADRESSE = 'edv.ruslanlomaka.org/artikel/feste-und-traditionen/';
const JAHR = 2027;
const MONATE = [['Januar', ['Fr 1. Neujahr']], ['Februar', []], ['März', ['Fr 26. Karfreitag', 'Mo 29. Ostermontag']], ['April', []],
  ['Mai', ['Sa 1. Tag der Arbeit', 'Do 6. Himmelfahrt', 'Mo 17. Pfingstmontag']], ['Juni', []], ['Juli', []], ['August', []], ['September', []],
  ['Oktober', ['So 3. Tag der Deutschen Einheit']], ['November', []], ['Dezember', ['Sa 25. und So 26. Weihnachten']]];

const CSS = `
@page { size: A4; margin: 11mm 13mm 15mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: Arial, "Liberation Sans", Helvetica, sans-serif; color: #1d232b; font-size: 11.5pt; line-height: 1.38; }
h1 { font-size: 21pt; color: #1f4e79; margin: 0 0 1mm; }
h2 { font-size: 13.5pt; color: #1f4e79; margin: 6mm 0 0.5mm; border-bottom: 1.5px solid #1f4e79; padding-bottom: 0.8mm; }
.unter { color: #5b6672; margin: 0 0 2mm; }
table { border-collapse: collapse; width: 100%; margin-top: 2.5mm; table-layout: fixed; }
th, td { border: 1px solid #8a94a0; padding: 1.2mm 2mm; text-align: left; vertical-align: top; }
th { background: #e8f0f8; font-size: 10pt; }
.jahr td { height: 18.3mm; font-size: 10pt; line-height: 1.32; }
.jahr td:first-child { font-weight: bold; font-size: 11.5pt; color: #1f4e79; }
.kasten { border: 1.5px solid #cfe0f1; background: #f5f9fd; border-radius: 3mm; padding: 3mm 4mm; margin-top: 5mm; font-size: 11pt; }
.kasten ul { margin: 0.5mm 0 0; padding-left: 5mm; }
.zeile { display: flex; gap: 3mm; align-items: flex-end; margin-top: 1.4mm; }
.zeile span { white-space: nowrap; }
.zeile i { flex: 1; border-bottom: 1px solid #8a94a0; height: 9mm; }
.zeile i.kurz { flex: 0 1 26mm; min-width: 14mm; }
.box { display: inline-block; width: 3.8mm; height: 3.8mm; border: 1.4px solid #1d232b; border-radius: 0.7mm; margin: 0 1.2mm 0 3mm; vertical-align: -0.6mm; }
.aushang { font-size: 18pt; line-height: 1.5; text-align: center; }
.aushang h1 { font-size: 50pt; line-height: 1.1; margin: 4mm 0 5mm; color: #b42318; }
.aushang .zeile { margin-top: 3mm; }
.aushang .zeile i { height: 13mm; }
.aushang .gross { border: 2.5px solid #b42318; border-radius: 5mm; padding: 4mm 7mm 7mm; margin: 9mm 0 7mm; }
.aushang .box { width: 6mm; height: 6mm; vertical-align: -1mm; margin: 0 2mm 0 6mm; }
`;
const seite = (titel, inhalt) => `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>${titel}</title><style>${CSS}</style></head><body>${inhalt}</body></html>`;
const zeile = (...teile) => `<div class="zeile">${teile.map(t => (t === '_' ? '<i></i>' : t === '-' ? '<i class="kurz"></i>' : `<span>${t}</span>`)).join('')}</div>`;
const kasten = (...w) => w.map((t, i) => `<span class="box"${i ? '' : ' style="margin-left:0"'}></span>${t}`).join(' ');

const bruecke = n => `<h2>Brücke ${n}</h2>
${zeile('Feiertag oder Fest:', '_')}${zeile('Ich nehme Urlaub vom', '_', 'bis', '_', 'Das sind', '-', 'Tage.')}${zeile('Ich habe frei vom', '_', 'bis', '_', 'Das sind', '-', 'Tage.')}
<p style="margin:3mm 0 0">${kasten('mit dem Team gesprochen', 'Urlaub schriftlich beantragt', 'Ja bekommen am: _________')}</p>`;

const kalender = seite(`Mein Festkalender ${JAHR}`, `
<h1>Mein Festkalender ${JAHR}</h1>
${zeile('Ich arbeite in diesem Bundesland:', '_', 'Meine Urlaubstage:', '-')}
<table class="jahr"><colgroup><col style="width:26mm"><col style="width:46mm"><col style="width:42mm"><col><col style="width:27mm"></colgroup>
<tr><th>Monat</th><th>Frei in ganz Deutschland</th><th>Frei in meinem Bundesland</th><th>Meine Feste und Geburtstage</th><th>Mein Urlaub</th></tr>
${MONATE.map(([m, f]) => `<tr><td>${m}</td><td>${f.join('<br>')}</td><td></td><td></td><td></td></tr>`).join('')}
</table>
<h1 style="break-before:page">Meine Brücken ${JAHR}</h1>
<p class="unter">Mit wenigen Urlaubstagen lange frei haben. Zählen Sie Wochenenden und Feiertage mit.</p>
${[1, 2, 3].map(bruecke).join('')}
<div class="kasten"><b>Gute Brücken ${JAHR}</b> (für alle, die von Montag bis Freitag arbeiten)
<ul><li>4 Tage Urlaub vom 22. bis 25. März: 10 Tage frei über Ostern</li><li>4 Tage Urlaub vom 18. bis 21. Mai: 9 Tage frei nach Pfingsten</li><li>5 Tage Urlaub vom 27. bis 31. Dezember: 9 Tage frei</li></ul></div>
<div class="kasten"><b>Nicht vergessen:</b> Heiligabend und Silvester sind keine gesetzlichen Feiertage. Fragen Sie im November: „Wie ist das bei uns an Heiligabend und Silvester?“</div>`);

const FAHNEN = ['#b42318', '#ffd34d', '#1f4e9e', '#4f9a42', '#ec6ba6'];
const girlande = `<svg viewBox="0 0 620 90" width="100%" style="display:block">${`<path d="M4 8 Q155 74 310 30 T616 8" fill="none" stroke="#5a3d27" stroke-width="3"/>`}${Array.from({ length: 13 }, (_, i) => {
  const t = (i + 0.5) / 13, erste = t < 0.5, u = erste ? t * 2 : t * 2 - 1;
  const [a, b, c] = erste ? [[4, 8], [155, 74], [310, 30]] : [[310, 30], [465, -14], [616, 8]];
  const p = k => (1 - u) ** 2 * a[k] + 2 * u * (1 - u) * b[k] + u * u * c[k], x = p(0), y = p(1);
  return `<path d="M${x - 16} ${y} h32 l-16 34z" fill="${FAHNEN[i % 5]}"/>`; }).join('')}</svg>`;
const aushang = seite('Wir feiern!', `<div class="aushang">${girlande}
<h1>Wir feiern!</h1>
<p>Liebe Nachbarinnen und Nachbarn,</p>
${zeile('am', '_', 'ab', '-', 'Uhr')}
${zeile('feiern wir', '_')}
${zeile('Es kommen ungefähr', '-', 'Gäste.', '')}
<p style="margin:7mm 0 0">Vielleicht wird es etwas lauter.<br><b>Ab 22 Uhr machen wir die Musik leise.</b></p>
<div class="gross"><b>Zu laut? Rufen Sie uns bitte an:</b>${zeile('_')}</div>
<p style="margin:0">Kommen Sie gern vorbei:<br>${kasten('auf ein Getränk', 'auf ein Stück Kuchen')}</p>
<p style="margin:6mm 0 0">Vielen Dank und viele Grüße</p>
${zeile('_', ', Stockwerk', '-')}</div>`);

(async () => {
  const browser = await chromium.launch();
  for (const [name, html] of [['mein-festkalender', kalender], ['aushang-treppenhaus', aushang]]) {
    const page = await browser.newPage();
    await page.setContent(html);
    await page.pdf({
      path: path.join(ZIEL, `${name}.pdf`), format: 'A4', printBackground: true, displayHeaderFooter: true, preferCSSPageSize: true,
      headerTemplate: '<span></span>',
      footerTemplate: `<div style="width:100%;font:8pt Arial;color:#5b6672;padding:0 13mm;display:flex;justify-content:space-between"><span>Lektion „Feste und Traditionen“</span><span>${ADRESSE}</span></div>`,
    });
  }
  await browser.close();
})();
