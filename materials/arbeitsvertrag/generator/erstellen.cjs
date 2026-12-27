// Builds the two printable forms for the lesson "Arbeitsvertrag und Lohnabrechnung" (A4, German, B1): the contract check and the
// time sheet with the payslip check. Usage (from the repository root): node materials/arbeitsvertrag/generator/erstellen.cjs
// Needs Playwright with Chromium (require('playwright')). The example lines are invented.
const path = require('path');
const { chromium } = require('playwright');

const ZIEL = path.join(__dirname, '..');
const ADRESSE = 'edv.ruslanlomaka.org/artikel/arbeitsvertrag-und-lohnabrechnung/';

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
.check td { height: 15.4mm; }
.check small, .monat small { color: #5b6672; font-size: 9pt; }
.monat td { height: 6.7mm; padding: 0.7mm 2mm; font-size: 10pt; }
.monat .bsp td { color: #5b6672; font-style: italic; background: #f8f9fb; }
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

const FRAGEN = [
  ['Wer?', 'Stimmen der Name der Firma und mein Name?'],
  ['Wann ist mein erster Tag?', ''],
  ['Unbefristet oder befristet?', 'Wenn befristet: bis wann?'],
  ['Wie lange ist die Probezeit?', 'höchstens sechs Monate'],
  ['Welche Arbeit mache ich?', ''],
  ['An welchem Ort?', 'Auch an anderen Orten?'],
  ['Wie viele Stunden pro Woche?', 'An wie vielen Tagen? Samstag, Sonntag, Nacht?'],
  ['Wie viel Lohn, brutto?', 'Pro Stunde oder pro Monat? Wann kommt das Geld?'],
  ['Was gibt es für Überstunden?', 'Geld oder freie Zeit?'],
  ['Wie viele Tage Urlaub?', 'Bei 5 Tagen pro Woche mindestens 20'],
  ['Wie kündigt man?', 'Welche Frist?'],
  ['Gibt es eine Ausschlussfrist?', 'Wie viele Monate? Gilt ein Tarifvertrag?'],
];
const vertrag = seite('Mein Vertrags-Check', `
<h1>Mein Vertrags-Check</h1>
<p class="unter">Erst ausfüllen, dann unterschreiben. Dieses Blatt gehört nur Ihnen, die Firma braucht es nicht.</p>
<table class="check">
<colgroup><col style="width:9mm"><col style="width:66mm"><col><col style="width:15mm"><col style="width:19mm"></colgroup>
<tr><th>Nr.</th><th>Meine Frage</th><th>Das steht im Vertrag</th><th>Wo? (§)</th><th>In Ordnung?</th></tr>
${FRAGEN.map(([f, k], i) => `<tr><td class="mitte">${i + 1}</td><td><b>${f}</b>${k ? `<br><small>${k}</small>` : ''}</td><td></td><td></td><td></td></tr>`).join('')}
</table>
<div class="kasten"><b>In die letzte Spalte schreiben Sie:</b> ✓ = in Ordnung · <b>?</b> = Das verstehe ich nicht, ich frage nach · <b>!</b> = Das war anders besprochen</div>
<h2 style="break-before:page">Mein Stundenlohn</h2>
${zeile('Stunden pro Woche', '-', '× 13 ÷ 3 =', '-', 'Stunden pro Monat')}
${zeile('Lohn pro Monat (brutto)', '-', '€ ÷ Stunden pro Monat', '-', '=', '-', '€')}
<div class="kasten"><b>Vergleichen Sie:</b> Der Mindestlohn ist ab dem 1. Januar 2027 <b>14,60 €</b> brutto pro Stunde. Er gilt für fast alle, auch wenn im Vertrag weniger steht. In manchen Branchen ist er höher.<br><b>Beispiel:</b> 30 Stunden × 13 ÷ 3 = 130 Stunden. 2.080 € ÷ 130 = 16 €.</div>
<h2>Meine Fragen an die Firma</h2>
${zeile('1.', '_')}${zeile('2.', '_')}${zeile('3.', '_')}${zeile('4.', '_')}
<div class="kasten"><b>Gute Sätze</b>
<ul><li>„Vielen Dank, ich freue mich! Ich lese den Vertrag gern in Ruhe zu Hause.“</li>
<li>„Können Sie mir diesen Satz bitte erklären?“</li>
<li>„Wir hatten über … gesprochen. Können Sie das bitte ändern?“</li>
<li>„Bekomme ich auch ein Exemplar mit Ihrer Unterschrift?“</li></ul></div>
<h2>Hier unterschreibe ich nicht</h2>
<p><span class="box" style="margin-left:0"></span>Es sind noch Stellen leer. <span class="box"></span>Ich soll zuerst etwas bezahlen. <span class="box"></span>Man will meinen Pass behalten.</p>
<p><span class="box" style="margin-left:0"></span>Es gibt Geld nur bar, ohne Abrechnung. <span class="box"></span>Es gibt keinen Urlaub oder keinen Lohn bei Krankheit.</p>
<div class="kasten"><b>Nach der Unterschrift braucht das Lohnbüro von mir:</b> Steuer-ID und Geburtsdatum · Sozialversicherungsnummer · Name der Krankenkasse · IBAN · wenn nötig den Aufenthaltstitel (nur zeigen und kopieren lassen)</div>`);

const tage = Array.from({ length: 31 }, (_, i) => `<tr><td class="mitte">${i + 1}.</td><td></td><td></td><td></td><td></td><td></td></tr>`).join('');
const schritt = (n, titel, text) => `<div class="schritt"><b>${n}</b><div><p><b>${titel}</b></p>${text}</div></div>`;
const janein = '<span class="box"></span>ja <span class="box"></span>nein';
const stunden = seite('Mein Stundenzettel und Abrechnungs-Check', `
<h1>Mein Stundenzettel</h1>
${zeile('Monat:', '_', 'Firma:', '_')}
<table class="monat">
<colgroup><col style="width:13mm"><col style="width:23mm"><col style="width:23mm"><col style="width:27mm"><col style="width:27mm"><col></colgroup>
<tr><th>Tag</th><th>Beginn</th><th>Ende</th><th>Pause (Min.)</th><th>Stunden</th><th>Notiz <small>(Ü = Überstunde, U = Urlaub, K = krank)</small></th></tr>
<tr class="bsp"><td class="mitte">Bsp.</td><td>8:00</td><td>16:30</td><td>30</td><td>8</td><td>Ü 2: Frau Berger hat mich gebeten</td></tr>
${tage}
</table>
${zeile('Stunden zusammen:', '-', 'Überstunden:', '-', 'Urlaubstage:', '-', 'Krankheitstage:', '-')}
<h1 style="break-before:page">Mein Abrechnungs-Check</h1>
<p class="unter">Jeden Monat fünf Minuten: Legen Sie Vertrag, Stundenzettel und Abrechnung nebeneinander.</p>
${schritt(1, 'Der Kopf', `<p>Stimmen Name, Monat und Steuerklasse? ${janein}</p>`)}
${schritt(2, 'Die Stunden', `${zeile('Mein Stundenzettel:', '-', 'Abrechnung:', '-', 'Unterschied:', '-')}<p style="margin-top:1.5mm">Sind Überstunden, Urlaub und Krankheitstage dabei? ${janein}</p>`)}
${schritt(3, 'Der Lohn', `${zeile('Brutto im Vertrag:', '-', '€ &nbsp; Brutto in der Abrechnung:', '-', '€')}`)}
${schritt(4, 'Die Abzüge', `<p>Normal sind Steuern (LSt, KiSt, SolZ) und Sozialversicherung (KV, PV, RV, AV).</p>${zeile('Andere Abzüge, die ich nicht kenne:', '_')}`)}
${schritt(5, 'Das Konto', `${zeile('Netto / Auszahlung:', '-', '€ &nbsp; Auf dem Konto:', '-', '€ &nbsp; am', '-')}`)}
<h2>Etwas stimmt nicht?</h2>
${zeile('Das fehlt:', '_')}${zeile('Betrag (brutto):', '-', '€ &nbsp; Gefragt am:', '-', 'Antwort bis:', '-')}
<div class="kasten"><b>So geht es weiter</b>
<ol><li><b>Freundlich fragen:</b> „Ich glaube, in meiner Abrechnung fehlt etwas. Können wir kurz zusammen schauen?“</li>
<li><b>Schreiben:</b> eine E-Mail mit Monat, Stunden, Betrag und einem Termin in zwei Wochen. Den Stundenzettel mitschicken.</li>
<li><b>Hilfe holen:</b> Betriebsrat, Gewerkschaft oder Beratungsstelle, zum Beispiel faire-integration.de oder faire-mobilitaet.de.</li>
<li><b>Arbeitsgericht:</b> In der Rechtsantragstelle hilft man Ihnen, die Klage zu schreiben.</li></ol></div>
<div class="kasten"><b>Warten Sie nicht!</b> In vielen Verträgen steht eine Ausschlussfrist, meistens drei Monate. Danach kann das Geld weg sein.<br><b>Aufheben:</b> Verträge und Abrechnungen bis zur Rente, die Lohnsteuerbescheinigung für die Steuererklärung.</div>`);

(async () => {
  const browser = await chromium.launch();
  for (const [name, html] of [['mein-vertrags-check', vertrag], ['mein-stundenzettel', stunden]]) {
    const page = await browser.newPage();
    await page.setContent(html);
    await page.pdf({
      path: path.join(ZIEL, `${name}.pdf`), format: 'A4', printBackground: true, displayHeaderFooter: true, preferCSSPageSize: true,
      headerTemplate: '<span></span>',
      footerTemplate: `<div style="width:100%;font:8pt Arial;color:#5b6672;padding:0 13mm;display:flex;justify-content:space-between"><span>Lektion „Arbeitsvertrag und Lohnabrechnung“</span><span>${ADRESSE}</span></div>`,
    });
  }
  await browser.close();
})();
