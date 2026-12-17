// Builds the two printable forms for the article "Feedback geben und annehmen" (A4, German, B1).
// Usage (from the repository root): node materials/feedback/generator/erstellen.cjs
// Needs Playwright with Chromium (require('playwright')). All names and situations are invented.
const path = require('path');
const { chromium } = require('playwright');

const ZIEL = path.join(__dirname, '..');
const ADRESSE = 'edv.ruslanlomaka.org/artikel/feedback/';

const CSS = `
@page { size: A4; margin: 12mm 13mm 16mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: Arial, "Liberation Sans", Helvetica, sans-serif; color: #1d232b; font-size: 12pt; line-height: 1.4; }
h1 { font-size: 20pt; color: #1f4e79; margin: 0 0 1mm; }
h2 { font-size: 13pt; color: #1f4e79; margin: 5mm 0 1.5mm; }
.unter { color: #5b6672; margin: 0 0 3mm; }
.kasten { border: 1.5px solid #cfe0f1; background: #f5f9fd; border-radius: 3mm; padding: 2.5mm 4mm; margin: 3mm 0; }
ul.haken { list-style: none; padding: 0; margin: 0; }
ul.haken li { position: relative; padding: 1mm 0 1mm 8mm; }
ul.haken li::before { content: ""; position: absolute; left: 0; top: 1.4mm; width: 4.2mm; height: 4.2mm; border: 1.5px solid #1f4e79; border-radius: 1mm; background: #fff; }
.spalten { display: grid; grid-template-columns: 1fr 1fr; gap: 0 7mm; }
.zeile { display: flex; gap: 3mm; align-items: flex-end; margin: 3mm 0; }
.zeile span { white-space: nowrap; }
.zeile i { flex: 1; border-bottom: 1px solid #8a94a0; height: 5mm; }
.linie { border-bottom: 1px solid #8a94a0; height: 10mm; }
.hilfe { font-size: 9.5pt; color: #5b6672; margin: 0.5mm 0 0; }
.schritt { display: grid; grid-template-columns: 11mm 1fr; gap: 3mm; margin-top: 4mm; }
.nr { width: 10mm; height: 10mm; border-radius: 50%; color: #fff; font-weight: 700; font-size: 14pt; display: grid; place-items: center; }
.schritt h2 { margin: 1mm 0 0.5mm; }
table { border-collapse: collapse; width: 100%; }
th, td { border: 1px solid #8a94a0; padding: 2.6mm 2.5mm; vertical-align: top; text-align: left; }
th { background: #e8f0f8; font-size: 10.5pt; }
`;

const seite = (titel, inhalt) => `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>${titel}</title><style>${CSS}</style></head>
<body>${inhalt}</body></html>`;
const haken = (punkte) => `<ul class="haken">${punkte.map((p) => `<li>${p}</li>`).join('')}</ul>`;
const zeile = (label) => `<div class="zeile"><span>${label}</span><i></i></div>`;
const linien = (n) => '<div class="linie"></div>'.repeat(n);
const schritt = (nr, farbe, titel, hilfe, n) => `<div class="schritt"><div class="nr" style="background:${farbe}">${nr}</div>
<div><h2 style="color:${farbe}">${titel}</h2><p class="hilfe">${hilfe}</p>${linien(n)}</div></div>`;

// 1 -- prepare one piece of feedback: observation, effect, wish, question
const vorbereiten = seite('Feedback vorbereiten', `
<h1>Mein Feedback vorbereiten</h1>
<p class="unter">Ein Thema, eine Person. Schreiben Sie kurz – Sie sollen es später frei sagen können.</p>
<div class="spalten">${zeile('Für wen?')}${zeile('Wann und wo?')}</div>
${zeile('Worum geht es (ein Thema)?')}
${schritt(1, '#1f4e79', 'Beobachtung: Was habe ich gesehen oder gehört?',
    'Nur beschreiben, nicht bewerten. Ohne „immer“, „nie“, „typisch“. Zum Beispiel: „Du warst heute 20 Minuten zu spät.“', 2)}
${schritt(2, '#b26a00', 'Wirkung: Was hat das bewirkt – bei mir, im Team, bei Kunden?',
    'Mit „ich“ beginnen. Zum Beispiel: „Ich war allein an der Kasse, und die Kunden mussten warten.“', 2)}
${schritt(3, '#2e7d32', 'Wunsch: Was wünsche ich mir?',
    'Konkret und machbar. Zum Beispiel: „Sag mir bitte vorher Bescheid, wenn du später kommst.“', 2)}
${schritt(4, '#5b6672', 'Meine Frage an die Person',
    'Zum Beispiel: „Wie siehst du das?“ oder „Was brauchst du dafür?“', 1)}
<div class="kasten"><b>Vor dem Gespräch – prüfen Sie:</b>
${haken(['Unter vier Augen und zu einem ruhigen Zeitpunkt', 'Ich habe gefragt: „Hast du kurz Zeit?“',
    'Ich spreche über das Verhalten, nicht über den Menschen', 'Ich-Botschaft statt Du-Botschaft',
    'Ein Thema, nicht alles auf einmal', 'Ich höre danach zu'])}
</div>`);

// 2 -- observation sheet for the role play (giving and receiving)
const KRITERIEN = [
  ['Einstieg', 'gefragt, ob es gerade passt; ruhiger Ort'],
  ['Beobachtung', 'beschrieben, nicht bewertet; kein „immer“ oder „nie“'],
  ['Wirkung', 'mit Ich-Botschaft gesagt'],
  ['Wunsch', 'konkret und machbar'],
  ['Frage', 'die andere Person durfte antworten'],
  ['Ton und Körper', 'ruhige Stimme, Blickkontakt, offen'],
  ['Annehmen: zuhören', 'ausreden lassen, nicht sofort rechtfertigen'],
  ['Annehmen: nachfragen', 'Beispiel erfragt oder zusammengefasst'],
  ['Annehmen: Danke', 'bedankt, Zeit zum Nachdenken genommen'],
];
const beobachtung = seite('Beobachtungsbogen Feedback', `
<style>th, td { padding: 2.1mm 2.5mm; }</style>
<h1>Beobachtungsbogen: Feedback-Gespräch</h1>
<p class="unter">Sie beobachten und sagen während des Gesprächs nichts. Machen Sie in jeder Zeile ein Kreuz.</p>
<div class="spalten">${zeile('Runde:')}${zeile('Situation (Karte):')}</div>
<div class="spalten">${zeile('Gibt Feedback:')}${zeile('Nimmt Feedback an:')}</div>
<table>
<tr><th style="width:24%">Was?</th><th>Darauf achten Sie</th><th style="width:10%;text-align:center">gut</th><th style="width:11%;text-align:center">geht so</th><th style="width:10%;text-align:center">üben</th></tr>
${KRITERIEN.map(([was, worauf]) => `<tr><td><b>${was}</b></td><td>${worauf}</td><td></td><td></td><td></td></tr>`).join('')}
</table>
<h2>2 Dinge waren gut</h2>
${zeile('1.')}${zeile('2.')}
<h2>1 Tipp für das nächste Mal</h2>
${linien(2)}
<div class="kasten"><b>Feedback-Regel – auch für Sie:</b> Erst 2 gute Dinge, dann 1 Tipp. Beschreiben Sie genau, was Sie gesehen
oder gehört haben – zum Beispiel „Dein Wunsch war sehr klar.“ Nie: „Das war schlecht.“</div>`);

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const [name, html] of [['feedback-vorbereiten', vorbereiten], ['beobachtungsbogen-feedback', beobachtung]]) {
    await page.setContent(html, { waitUntil: 'load' });
    await page.pdf({
      path: path.join(ZIEL, `${name}.pdf`), format: 'A4', printBackground: true, preferCSSPageSize: true,
      displayHeaderFooter: true, headerTemplate: '<span></span>',
      footerTemplate: `<div style="width:100%;margin:0 13mm;font:8px Arial,'Liberation Sans',sans-serif;color:#5b6672;display:flex;justify-content:space-between">
        <span>Kursmaterial: Feedback geben und annehmen</span><span>${ADRESSE} · Seite <span class="pageNumber"></span>/<span class="totalPages"></span></span></div>`,
    });
    console.log(`${name}.pdf`);
  }
  await browser.close();
})();
