// Builds the two printable forms for the lesson "Der Lebenslauf" (A4, German, B1): the worksheet for collecting all stations
// and the CV template. Usage (from the repository root): node materials/lebenslauf/generator/erstellen.cjs
// Needs Playwright with Chromium (require('playwright')). The example lines are invented.
const path = require('path');
const { chromium } = require('playwright');

const ZIEL = path.join(__dirname, '..');
const ADRESSE = 'edv.ruslanlomaka.org/artikel/lebenslauf/';

const CSS = `
@page { size: A4; margin: 12mm 13mm 16mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: Arial, "Liberation Sans", Helvetica, sans-serif; color: #1d232b; font-size: 11.5pt; line-height: 1.35; }
h1 { font-size: 21pt; color: #1f4e79; margin: 0 0 1mm; }
h2 { font-size: 13.5pt; color: #1f4e79; margin: 4.5mm 0 0.5mm; border-bottom: 1.5px solid #1f4e79; padding-bottom: 0.8mm; }
.unter, .hilfe { color: #5b6672; margin: 0 0 2mm; }
.hilfe { font-size: 9.5pt; margin: 0.8mm 0 0; }
table { border-collapse: collapse; width: 100%; margin-top: 2.5mm; }
th, td { border: 1px solid #8a94a0; padding: 1.6mm 2mm; text-align: left; vertical-align: top; }
th { background: #e8f0f8; font-size: 10pt; }
.sammeln td { height: 14.2mm; }
.sammeln .bsp td { height: auto; color: #5b6672; font-style: italic; font-size: 10pt; background: #f8f9fb; }
.kasten { border: 1.5px solid #cfe0f1; background: #f5f9fd; border-radius: 3mm; padding: 2.2mm 4mm; margin-top: 3.5mm; font-size: 10.5pt; }
.kasten ol { margin: 0.5mm 0 0; padding-left: 5mm; }
.zeile { display: flex; gap: 3mm; align-items: flex-end; margin-top: 1.6mm; }
.zeile span { white-space: nowrap; }
.zeile i { flex: 1; border-bottom: 1px solid #8a94a0; height: 7.2mm; }
.linie { border-bottom: 1px solid #8a94a0; height: 9mm; }
.station { display: grid; grid-template-columns: 38mm 1fr; gap: 5mm; margin-top: 1mm; }
.punkt { display: flex; gap: 2mm; align-items: flex-end; }
.punkt i { flex: 1; border-bottom: 1px solid #8a94a0; height: 7.6mm; }
`;
const seite = (titel, inhalt) => `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>${titel}</title><style>${CSS}</style></head><body>${inhalt}</body></html>`;
const zeile = (label) => `<div class="zeile"><span>${label}</span><i></i></div>`;
const punkte = (n) => '<div class="punkt"><span>•</span><i></i></div>'.repeat(n);
const station = (n) => `<div class="station"><div><div class="linie"></div><p class="hilfe">Monat/Jahr – Monat/Jahr</p></div>
<div><div class="linie"></div><p class="hilfe">Beruf oder Kurs, Firma oder Schule, Ort</p>${punkte(n)}</div></div>`;

const stationen = seite('Meine Stationen', `
<h1>Meine Stationen</h1>
<p class="unter">Dieses Blatt gehört nur Ihnen. Schreiben Sie alles auf, die Reihenfolge ist noch egal: Arbeit, Kurse, Schule, Ehrenamt, Familie.</p>
<table class="sammeln">
<colgroup><col style="width:11mm"><col style="width:24mm"><col style="width:24mm"><col style="width:56mm"><col></colgroup>
<tr><th>Nr.</th><th>Anfang<br>Monat/Jahr</th><th>Ende<br>Monat/Jahr</th><th>Was und wo?</th><th>Was habe ich dort gemacht?</th></tr>
<tr class="bsp"><td>2</td><td>05/2021</td><td>02/2025</td><td>Verkäufer, Supermarkt, Köln</td><td>Kasse gemacht, Ware bestellt, 2 neue Kollegen eingearbeitet</td></tr>
${'<tr><td></td><td></td><td></td><td></td><td></td></tr>'.repeat(10)}
</table>
<div class="kasten"><b>Wenn alles auf dem Blatt steht:</b>
<ol><li>Schreiben Sie Nummern vorn hin. <b>Die 1 bekommt das Neueste.</b> Laufen zwei Dinge gleichzeitig, ist neuer, was später begonnen hat.</li>
<li>Vergleichen Sie Ende und Anfang. Fehlen irgendwo <b>mehr als drei Monate</b>? Das ist eine Lücke.</li>
<li>Schreiben Sie für die Lücke ein kurzes, ehrliches Wort: arbeitsuchend, Familienzeit, Deutsch gelernt, Umzug nach Deutschland …</li></ol></div>
<h2>Meine Lücken</h2>
<div class="zeile"><span>von</span><i style="flex:0 0 26mm"></i><span>bis</span><i style="flex:0 0 26mm"></i><span>Das schreibe ich:</span><i></i></div>
<div class="zeile"><span>von</span><i style="flex:0 0 26mm"></i><span>bis</span><i style="flex:0 0 26mm"></i><span>Das schreibe ich:</span><i></i></div>`);

const vorlage = seite('Mein Lebenslauf', `
<h1>Lebenslauf (Entwurf)</h1>
<p class="unter">Kein Foto, kein Geburtsdatum nötig. Das Neueste steht immer oben.</p>
${zeile('Name:')}${zeile('Adresse:')}
<div class="zeile"><span>Telefon:</span><i style="flex:0 0 52mm"></i><span>E-Mail:</span><i></i></div>
<h2>Kurzprofil</h2><p class="hilfe">Zuletzt ausfüllen! Zwei oder drei kurze Sätze ohne „ich“: Beruf und Erfahrung. Was können Sie gut? Was suchen Sie?</p>
<div class="linie"></div><div class="linie"></div><div class="linie"></div>
<h2>Berufserfahrung</h2>
${station(3)}${station(3)}${station(2)}${station(1)}
<h2 style="break-before:page">Kurse und Ausbildung</h2>
${station(1)}${station(1)}${station(1)}${station(1)}
<h2>Kenntnisse</h2>
<p class="hilfe">In Worten, nicht mit Sternen. Sprachen mit Niveau A1 bis C2, die erste Sprache heißt „Muttersprache“.</p>
${zeile('Sprachen:')}${zeile('')}${zeile('Computer:')}${zeile('Führerschein:')}${zeile('Sonstiges:')}
<h2>Ort und Datum</h2>
${zeile('')}
<div class="kasten"><b>Prüfen Sie vor dem Abschicken:</b>
<ol><li>Stimmt die Telefonnummer? Klingt die E-Mail-Adresse ernst?</li>
<li>Steht überall Monat und Jahr? Ist jede längere Lücke kurz erklärt?</li>
<li>Kommen wichtige Wörter aus der Stellenanzeige vor?</li>
<li>Stimmt alles? Können Sie jede Zeile im Gespräch erklären?</li>
<li>Hat eine zweite Person auf Tippfehler gelesen?</li>
<li>Ist alles auf höchstens zwei Seiten, als PDF gespeichert?</li></ol></div>`);

(async () => {
  const browser = await chromium.launch();
  for (const [name, html] of [['meine-stationen', stationen], ['mein-lebenslauf', vorlage]]) {
    const page = await browser.newPage();
    await page.setContent(html);
    await page.pdf({
      path: path.join(ZIEL, `${name}.pdf`), format: 'A4', printBackground: true, displayHeaderFooter: true, preferCSSPageSize: true,
      headerTemplate: '<span></span>',
      footerTemplate: `<div style="width:100%;font:8pt Arial;color:#5b6672;padding:0 13mm;display:flex;justify-content:space-between"><span>Lektion „Der Lebenslauf“</span><span>${ADRESSE}</span></div>`,
    });
  }
  await browser.close();
})();
