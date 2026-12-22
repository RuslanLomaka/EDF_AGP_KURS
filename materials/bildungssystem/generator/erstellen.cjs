// Builds the printable form for the lesson "Das Bildungssystem in Deutschland" (A4, German, B1).
// Usage (from the repository root): node materials/bildungssystem/generator/erstellen.cjs
// Needs Playwright with Chromium (require('playwright')). The example person is invented.
const path = require('path');
const { chromium } = require('playwright');

const ZIEL = path.join(__dirname, '..');
const ADRESSE = 'edv.ruslanlomaka.org/artikel/bildungssystem/';

const CSS = `
@page { size: A4; margin: 12mm 13mm 16mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: Arial, "Liberation Sans", Helvetica, sans-serif; color: #1d232b; font-size: 12pt; line-height: 1.35; }
h1 { font-size: 21pt; color: #1f4e79; margin: 0 0 1mm; }
.unter { color: #5b6672; margin: 0 0 3mm; }
.schritt { display: grid; grid-template-columns: 11mm 1fr; gap: 3mm; margin-top: 4mm; }
.nr { width: 10mm; height: 10mm; border-radius: 50%; color: #fff; font-weight: 700; font-size: 14pt; display: grid; place-items: center; }
h2 { font-size: 14pt; margin: 1.5mm 0 0.5mm; }
.hilfe { font-size: 10pt; color: #5b6672; margin: 0; }
.linie { border-bottom: 1px solid #8a94a0; height: 9mm; }
.zeile { display: flex; gap: 3mm; align-items: flex-end; margin-top: 3mm; }
.zeile span { white-space: nowrap; }
.zeile i { flex: 1; border-bottom: 1px solid #8a94a0; height: 6mm; }
.wahl { display: flex; flex-wrap: wrap; gap: 1.5mm 6mm; margin: 2mm 0 0; }
.wahl span { display: inline-flex; align-items: center; gap: 2mm; }
.wahl span::before { content: ""; width: 4.2mm; height: 4.2mm; border: 1.5px solid #1f4e79; border-radius: 1mm; }
table { border-collapse: collapse; width: 100%; margin-top: 2mm; }
th, td { border: 1px solid #8a94a0; padding: 2mm 2.5mm; text-align: left; }
th { background: #e8f0f8; font-size: 10.5pt; }
td { height: 11mm; }
td:first-child { width: 34mm; font-weight: 700; }
td:last-child, th:last-child { width: 34mm; }
.kasten { border: 1.5px solid #cfe0f1; background: #f5f9fd; border-radius: 3mm; padding: 2.5mm 4mm; margin-top: 5mm; font-size: 11pt; }
`;

const linien = (n) => '<div class="linie"></div>'.repeat(n);
const schritt = (nr, farbe, titel, hilfe, inhalt) => `<div class="schritt"><div class="nr" style="background:${farbe}">${nr}</div>
<div><h2 style="color:${farbe}">${titel}</h2><p class="hilfe">${hilfe}</p>${inhalt}</div></div>`;
const zeile = (label) => `<div class="zeile"><span>${label}</span><i></i></div>`;

const plan = `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Mein Bildungsplan</title><style>${CSS}</style></head><body>
<h1>Mein Bildungsplan</h1>
<p class="unter">Dieses Blatt gehört nur Ihnen. Niemand muss es zeigen oder vorlesen.</p>
${schritt(1, '#15803d', 'Das kann ich schon', 'Alles zählt! Zum Beispiel: 9 Jahre Schule, Koch, 3 Sprachen, Haus gebaut, Kasse geführt, gut mit Kindern',
    zeile('Schule, Ausbildung, Studium:') + zeile('Arbeit und Beruf:') + zeile('Sprachen:') + zeile('Aus dem Alltag:'))}
${schritt(2, '#1f4e79', 'Das ist mein Ziel', 'Zum Beispiel: Ich möchte in zwei Jahren als Erzieherin arbeiten.',
    '<div class="wahl"><span>Schulabschluss</span><span>Ausbildung</span><span>Anerkennung</span><span>Studium</span><span>Weiterbildung</span><span>besseres Deutsch</span></div>' + linien(2))}
${schritt(3, '#c2560a', 'Meine nächsten drei Schritte', 'Klein und genau! Nicht „Deutsch lernen“, sondern „Am Montag rufe ich bei der Volkshochschule an“.',
    '<table><tr><th>Wann?</th><th>Was mache ich?</th><th>Fertig am</th></tr><tr><td>diese Woche</td><td></td><td></td></tr><tr><td>diesen Monat</td><td></td><td></td></tr><tr><td>dieses Jahr</td><td></td><td></td></tr></table>')}
${schritt(4, '#7e3fa8', 'Wer kann mir helfen?', 'Eine Person, eine Beratung oder eine Schule',
    zeile('Name oder Stelle:') + zeile('Telefon oder Termin:') + zeile('Meine wichtigste Frage:'))}
<div class="kasten"><b>Kostenlose Beratung:</b> Berufsberatung der Agentur für Arbeit, Telefon 0800 4 555500 (auch für Erwachsene) · mein-now.de · Volkshochschule in Ihrer Stadt</div>
</body></html>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(plan);
  await page.pdf({
    path: path.join(ZIEL, 'mein-bildungsplan.pdf'), format: 'A4', printBackground: true, displayHeaderFooter: true, preferCSSPageSize: true,
    headerTemplate: '<span></span>',
    footerTemplate: `<div style="width:100%;font:8pt Arial;color:#5b6672;padding:0 13mm;display:flex;justify-content:space-between"><span>Lektion „Das Bildungssystem in Deutschland“</span><span>${ADRESSE}</span></div>`,
  });
  await browser.close();
})();
