// Builds the two printable forms for the lesson "Briefe von Behörden" (A4, German, B1): the check of one letter and the list of all
// letters with their deadlines. Usage (from the repository root): node materials/behoerdenbriefe/generator/erstellen.cjs
// Needs Playwright with Chromium (require('playwright')). The example lines are invented.
const path = require('path');
const { chromium } = require('playwright');

const ZIEL = path.join(__dirname, '..');
const ADRESSE = 'edv.ruslanlomaka.org/artikel/briefe-von-behoerden/';

const CSS = `
@page { size: A4; margin: 11mm 13mm 15mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: Arial, "Liberation Sans", Helvetica, sans-serif; color: #1d232b; font-size: 11.5pt; line-height: 1.38; }
h1 { font-size: 21pt; color: #1f4e79; margin: 0 0 1mm; }
h2 { font-size: 13.5pt; color: #1f4e79; margin: 7mm 0 0.5mm; border-bottom: 1.5px solid #1f4e79; padding-bottom: 0.8mm; }
.unter { color: #5b6672; margin: 0 0 2mm; }
table { border-collapse: collapse; width: 100%; margin-top: 2mm; }
th, td { border: 1px solid #8a94a0; padding: 1.3mm 2mm; text-align: left; vertical-align: top; }
th { background: #e8f0f8; font-size: 10pt; }
.fristen td { height: 14.2mm; }
.fristen small, .schritt small { color: #5b6672; font-size: 9pt; }
.fristen .bsp td { color: #5b6672; font-style: italic; background: #f8f9fb; }
.mitte { text-align: center; }
.kasten { border: 1.5px solid #cfe0f1; background: #f5f9fd; border-radius: 3mm; padding: 3mm 4mm; margin-top: 5mm; font-size: 11pt; }
.kasten ol, .kasten ul { margin: 0.5mm 0 0; padding-left: 5mm; }
.zeile { display: flex; gap: 3mm; align-items: flex-end; margin-top: 1.4mm; }
.zeile span { white-space: nowrap; }
.zeile i { flex: 1; border-bottom: 1px solid #8a94a0; height: 9mm; }
.zeile i.kurz { flex: 0 1 24mm; min-width: 12mm; }
.schritt { display: grid; grid-template-columns: 9mm 1fr; gap: 3mm; margin-top: 5.6mm; break-inside: avoid; }
.schritt > b { width: 8.5mm; height: 8.5mm; border-radius: 50%; background: #1f4e79; color: #fff; text-align: center; line-height: 8.5mm; }
.schritt p { margin: 0 0 0.5mm; }
.box { display: inline-block; width: 3.8mm; height: 3.8mm; border: 1.4px solid #1d232b; border-radius: 0.7mm; margin: 0 1.2mm 0 3mm; vertical-align: -0.6mm; }
`;
const seite = (titel, inhalt) => `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>${titel}</title><style>${CSS}</style></head><body>${inhalt}</body></html>`;
const zeile = (...teile) => `<div class="zeile">${teile.map(t => (t === '_' ? '<i></i>' : t === '-' ? '<i class="kurz"></i>' : `<span>${t}</span>`)).join('')}</div>`;

const schritt = (farbe, n, titel, text) => `<div class="schritt"><b style="background:${farbe}">${n}</b><div><p><b>${titel}</b></p>${text}</div></div>`;
const kasten = (...w) => w.map((t, i) => `<span class="box"${i ? '' : ' style="margin-left:0"'}></span>${t}`).join(' ');
const BLAU = '#1f4e9e', GELB = '#a16207', ROT = '#b42318';

const check = seite('Mein Brief-Check', `
<h1>Mein Brief-Check</h1>
<p class="unter">Ein Blatt für jeden wichtigen Brief. Heften Sie es vorne an den Brief.</p>
${zeile('Ich habe den Brief bekommen am:', '-', 'Datum auf dem Brief:', '-')}
<p style="margin:2.5mm 0 0">${kasten('normaler Brief', 'gelber Umschlag, Datum außen: ______________', 'online')}</p>
${schritt(BLAU, 1, 'Wer schreibt mir? <small>(blau)</small>', `${zeile('Amt:', '_')}${zeile('Aktenzeichen:', '_')}`)}
${schritt(BLAU, 2, 'Worum geht es? <small>(blau)</small>', `<p>${kasten('Einladung', 'fehlende Unterlagen', 'Anhörung', 'Bescheid')}</p><p>${kasten('Mahnung', 'Mahnbescheid', 'Bußgeld', 'nur Information')}</p>${zeile('In meinen Worten:', '_')}`)}
${schritt(GELB, 3, 'Was soll ich tun? <small>(gelb)</small>', `<p>${kasten('kommen', 'schicken', 'antworten', 'bezahlen', 'nichts')}</p>${zeile('Genau:', '_')}${zeile('_')}`)}
${schritt(ROT, 4, 'Bis wann? <small>(rot)</small>', `${zeile('Das muss beim Amt sein am:', '-', 'Ich schicke es ab am:', '-')}<p style="margin-top:2mm">${kasten('steht im Kalender', 'Erinnerung drei Tage vorher')}</p>`)}
${schritt(BLAU, 5, 'Wen kann ich fragen? <small>(blau)</small>', `${zeile('Name:', '_', 'Telefon:', '_')}`)}
<div class="kasten"><b>So rechnen Sie den letzten Tag aus:</b> 1 Monat = gleiche Zahl, nächster Monat (10. Mai → 10. Juni). Samstag, Sonntag oder Feiertag? Dann der nächste Arbeitstag. Gelber Umschlag: 2 Wochen ab dem Datum außen.</div>
<h1 style="break-before:page">Mein Anruf beim Amt</h1>
<p class="unter">Legen Sie den Brief, einen Stift und einen Kalender bereit. Schreiben Sie Ihre Fragen vorher auf.</p>
<h2>Vor dem Anruf</h2>
${zeile('Mein Aktenzeichen:', '_')}${zeile('Frage 1:', '_')}${zeile('Frage 2:', '_')}${zeile('Frage 3:', '_')}
<h2>Beim Anruf</h2>
${zeile('Datum und Uhrzeit:', '_', 'Mit wem?', '_')}${zeile('Das wurde gesagt:', '_')}${zeile('_')}${zeile('_')}${zeile('Das mache ich jetzt:', '_', 'bis:', '-')}
<div class="kasten"><b>Sätze, die helfen</b>
<ul><li>„Guten Tag, mein Name ist … Mein Aktenzeichen ist … Ich habe eine Frage zu Ihrem Brief vom …“</li>
<li>„Können Sie mir das bitte einfacher erklären?“</li>
<li>„Was genau soll ich schicken, und bis wann?“</li>
<li>„Ich schaffe es nicht bis zum … Können Sie die Frist bitte bis zum … verlängern?“</li>
<li>„Einen Moment bitte, ich schreibe mit.“ · „Mit wem habe ich gesprochen?“</li>
<li>„Bekomme ich das schriftlich?“</li></ul></div>
<h2>Bevor ich antworte</h2>
<p>${kasten('Aktenzeichen steht oben', 'Datum vom Brief steht dabei', 'nur Kopien, keine Originale')}</p>
<p>${kasten('unterschrieben', 'eine Kopie für mich gemacht', 'mit Beweis: Stempel, Einschreiben oder Online-Portal')}</p>
<div class="kasten"><b>Hilfe:</b> Behördennummer <b>115</b> (Montag bis Freitag, 8 bis 18 Uhr) · Migrationsberatung: migrationsberatung.org und mbeon.de · bis 27 Jahre: jugendmigrationsdienste.de</div>`);

const leer = Array.from({ length: 15 }, () => '<tr><td></td><td></td><td></td><td></td><td></td><td></td></tr>').join('');
const fristen = seite('Meine Briefe und Fristen', `
<h1>Meine Briefe und Fristen</h1>
<p class="unter">Hängen Sie die Liste an den Kühlschrank. Jeder neue Brief kommt am selben Tag auf die Liste. Keine Nummern und keine Gründe: Vielleicht liest sie auch Ihr Besuch.</p>
<table class="fristen">
<colgroup><col style="width:21mm"><col style="width:38mm"><col><col style="width:25mm"><col style="width:23mm"><col style="width:17mm"></colgroup>
<tr><th>Gekommen am</th><th>Von wem?</th><th>Was muss ich tun?</th><th>Letzter Tag</th><th>Erledigt am</th><th>Beweis?</th></tr>
<tr class="bsp"><td>15.4.</td><td>Wohngeldstelle</td><td>Lohnabrechnungen und Mietvertrag schicken (Kopien)</td><td>4.5.</td><td>28.4.</td><td>Stempel</td></tr>
${leer}
</table>`);

(async () => {
  const browser = await chromium.launch();
  for (const [name, html] of [['mein-brief-check', check], ['meine-fristen', fristen]]) {
    const page = await browser.newPage();
    await page.setContent(html);
    await page.pdf({
      path: path.join(ZIEL, `${name}.pdf`), format: 'A4', printBackground: true, displayHeaderFooter: true, preferCSSPageSize: true,
      headerTemplate: '<span></span>',
      footerTemplate: `<div style="width:100%;font:8pt Arial;color:#5b6672;padding:0 13mm;display:flex;justify-content:space-between"><span>Lektion „Briefe von Behörden“</span><span>${ADRESSE}</span></div>`,
    });
  }
  await browser.close();
})();
