// Builds the printable forms for two lessons (A4, B1): "Der Lebenslauf" (collecting all stations, CV template) and "Den Lebenslauf
// verbessern" (career profile, achievements, advert check), the last three also in English for the English version of that lesson. Usage (from the repository root): node materials/lebenslauf/generator/erstellen.cjs [names of single forms]
// Needs Playwright with Chromium (require('playwright')). The example lines are invented.
const path = require('path');
const { chromium } = require('playwright');

const ZIEL = path.join(__dirname, '..');
const FUSS = {
  lebenslauf: ['Lektion „Der Lebenslauf“', 'edv.ruslanlomaka.org/artikel/lebenslauf/'],
  verbessern: ['Lektion „Den Lebenslauf verbessern“', 'edv.ruslanlomaka.org/artikel/lebenslauf-verbessern/'],
  en: ['Lesson “Improve your CV”', 'edv.ruslanlomaka.org/artikel/lebenslauf-verbessern/en/'],
};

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
.eng .linie { height: 8mm; }
.station { display: grid; grid-template-columns: 38mm 1fr; gap: 5mm; margin-top: 1mm; }
.punkt { display: flex; gap: 2mm; align-items: flex-end; }
.punkt i { flex: 1; border-bottom: 1px solid #8a94a0; height: 7.6mm; }
`;
const seite = (titel, inhalt, sprache = 'de') => `<!doctype html><html lang="${sprache}"><head><meta charset="utf-8"><title>${titel}</title><style>${CSS}</style></head><body>${inhalt}</body></html>`;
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

// ---- "Den Lebenslauf verbessern": the same three sheets in German and English
const zeilen = (n) => '<div class="linie"></div>'.repeat(n);
const leer = (spalten, n, hoehe) => `<tr>${`<td style="height:${hoehe}mm"></td>`.repeat(spalten)}</tr>`.repeat(n);
const TEXTE = {
  de: {
    profil: {
      titel: 'Mein Karriereprofil', unter: 'Das Dokument für Ihren KI-Assistenten. Es gehört nur Ihnen.',
      achtung: '<b>Nicht hinein:</b> Krankheiten und Geheimnisse Ihrer alten Firma. Tipp: Schreiben Sie zu jeder Firma, was für eine Firma das ist: „ein Hotel mit 80 Zimmern“.',
      stand: 'Stand (Datum):',
      teile: [
        ['1. Ziel', 'Welche Berufe? Welcher Ort? Wie viele Stunden? Ab wann? Was möchte ich nicht?', 3],
        ['2. Stationen', 'Das Neueste zuerst: Monat/Jahr – Monat/Jahr, Beruf, Firma und Art der Firma', 6],
        ['3. Erfolge', 'Mindestens zehn Zeilen: Was? Wie viel? Und dann?', 10],
        ['4. Drei Geschichten', 'Ein Problem. Was habe ich getan? Wie ging es aus?', 8],
        ['5. Kenntnisse', 'Sprachen mit Niveau, Programme, Geräte, Führerschein, Scheine mit Datum', 4],
        ['6. Lücken', 'Je eine ruhige Zeile: was war, was ich gelernt habe, seit wann ich wieder arbeiten kann', 2],
        ['7. So klinge ich', 'Fünf Sätze, die ich wirklich selbst geschrieben habe', 5],
        ['8. Grenzen', 'Das darf die KI nie über mich schreiben, z. B. „hat ein Team geleitet“', 3],
      ],
    },
    erfolge: {
      titel: 'Meine Erfolge', unter: 'Aus jeder Aufgabe wird ein Beweis. Zahlen dürfen geschätzt sein: „rund“, „etwa“.',
      kopf: ['Aufgabe', 'Was genau?', 'Wie viel? Wie oft?', 'Und dann? Was war besser?'],
      bsp: ['Regale aufgefüllt', 'Obst, Gemüse, Brot', '12 Regale pro Schicht', 'vor dem Öffnen immer fertig'],
      frage: 'Hier finden Sie Zahlen:', liste: ['Menge: Gäste, Pakete, Zimmer, Kinder, Anrufe', 'Zeit: Jahre, Tempo, Pünktlichkeit', 'Vertrauen: Schlüssel, Kasse, Vertretung', 'Lob: Was haben Chefin, Kollegen oder Kunden gesagt?'],
      drei: 'Meine drei besten Zeilen', hilfe: 'Genaues Verb, Menge, Ergebnis. Höchstens zwölf Wörter.',
    },
    check: {
      titel: 'Anzeigen-Check', unter: 'Für jede Stelle ein Blatt.', stelle: 'Stelle:', firma: 'Firma:', datum: 'Anzeige vom:',
      muss: 'Muss (rot)', kann: 'Kann (gelb)', wort: 'Signalwort', beweis: 'Mein Beweis', urteil: 'passt / fast / fehlt',
      worte: 'Fünf Schlüsselwörter aus der Anzeige', schon: 'steht schon im Lebenslauf: ja / nein', warum: 'Warum gerade diese Firma? (ein echter Grund)',
      ergebnis: 'Ich bewerbe mich:', wahl: '☐ ja &nbsp;&nbsp; ☐ ja, mit Erklärung &nbsp;&nbsp; ☐ nein', version: 'Datei mit meiner Version:', gesendet: 'Gesendet am:',
    },
  },
  en: {
    profil: {
      titel: 'My career profile', unter: 'The document for your AI assistant. It belongs to you alone.',
      achtung: '<b>Leave out:</b> illnesses and secrets of your old company. Tip: For each company, say what kind of company it is: “a hotel with 80 rooms”.',
      stand: 'Last updated:',
      teile: [
        ['1. Goal', 'Which jobs? Where? How many hours? From when? What do I not want?', 3],
        ['2. Jobs and courses', 'Newest first: month/year – month/year, job, company and kind of company', 6],
        ['3. Achievements', 'At least ten lines: What? How much? So what?', 10],
        ['4. Three stories', 'A problem. What did I do? How did it end?', 8],
        ['5. Skills', 'Languages with level, software, machines, driving licence, certificates with date', 4],
        ['6. Gaps', 'One calm line each: what it was, what I learned, since when I can work again', 2],
        ['7. How I sound', 'Five sentences I really wrote myself (German ones too, if you can)', 5],
        ['8. Limits', 'What the AI must never write about me, e.g. “led a team”', 3],
      ],
    },
    erfolge: {
      titel: 'My achievements', unter: 'Turn every duty into proof. Estimates are fine: “around”, “about” (German: „rund“, „etwa“).',
      kopf: ['Duty', 'What exactly?', 'How much? How often?', 'So what? What got better?'],
      bsp: ['Restocked shelves', 'fruit, vegetables, bread', '12 shelves per shift', 'always done before opening time'],
      frage: 'Where to find numbers:', liste: ['Amount: guests, parcels, rooms, children, calls', 'Time: years, speed, punctuality', 'Trust: keys, till, standing in for the boss', 'Praise: What did your boss, colleagues or customers say?'],
      drei: 'My three best lines', hilfe: 'Exact verb, amount, result. Twelve words at most. Then write them in German.',
    },
    check: {
      titel: 'Job advert check', unter: 'One sheet for every job.', stelle: 'Job:', firma: 'Company:', datum: 'Advert dated:',
      muss: 'Must-have (red)', kann: 'Nice to have (yellow)', wort: 'Signal word', beweis: 'My proof', urteil: 'fits / nearly / missing',
      worte: 'Five keywords from the advert (in German)', schon: 'already in my CV: yes / no', warum: 'Why this company? (a real reason)',
      ergebnis: 'I will apply:', wahl: '☐ yes &nbsp;&nbsp; ☐ yes, with an explanation &nbsp;&nbsp; ☐ no', version: 'File with my version:', gesendet: 'Sent on:',
    },
  },
};
const profil = (t, sprache) => seite(t.titel, `
<h1>${t.titel}</h1><p class="unter">${t.unter}</p><div class="kasten">${t.achtung}</div>${zeile(t.stand)}
${t.teile.map(([name, hilfe, n], i) => `<section class="eng"${i === 3 ? ' style="break-before:page"' : ''}><h2>${name}</h2><p class="hilfe">${hilfe}</p>${zeilen(n)}</section>`).join('')}`, sprache);
const erfolge = (t, sprache) => seite(t.titel, `
<h1>${t.titel}</h1><p class="unter">${t.unter}</p>
<table class="sammeln"><colgroup><col style="width:42mm"><col style="width:42mm"><col style="width:42mm"><col></colgroup><tr>${t.kopf.map(k => `<th>${k}</th>`).join('')}</tr><tr class="bsp">${t.bsp.map(k => `<td>${k}</td>`).join('')}</tr>${leer(4, 7, 16)}</table>
<div class="kasten"><b>${t.frage}</b><ol>${t.liste.map(x => `<li>${x}</li>`).join('')}</ol></div>
<h2>${t.drei}</h2><p class="hilfe">${t.hilfe}</p>${zeilen(3)}`, sprache);
const check = (t, sprache) => seite(t.titel, `
<h1>${t.titel}</h1><p class="unter">${t.unter}</p>${zeile(t.stelle)}
<div class="zeile"><span>${t.firma}</span><i></i><span>${t.datum}</span><i style="flex:0 0 32mm"></i></div>
${[[t.muss, '#fde3df', 5], [t.kann, '#fff3cd', 3]].map(([name, farbe, n]) => `<table><colgroup><col style="width:56mm"><col style="width:30mm"><col><col style="width:26mm"></colgroup><tr>${[name, t.wort, t.beweis, t.urteil].map(k => `<th style="background:${farbe}">${k}</th>`).join('')}</tr>${leer(4, n, 11.5)}</table>`).join('')}
<h2>${t.worte}</h2><p class="hilfe">${t.schon}</p><div style="columns:2;column-gap:8mm">${'<div class="punkt" style="break-inside:avoid"><span>•</span><i></i></div>'.repeat(5)}</div>
<h2>${t.warum}</h2>${zeilen(2)}
<div class="kasten"><b>${t.ergebnis}</b> &nbsp; ${t.wahl}</div>
<div class="zeile"><span>${t.version}</span><i></i><span>${t.gesendet}</span><i style="flex:0 0 32mm"></i></div>`, sprache);
module.exports = { TEXTE };

if (require.main === module) (async () => {
  const browser = await chromium.launch();
  for (const [name, html, fuss] of [['meine-stationen', stationen, FUSS.lebenslauf], ['mein-lebenslauf', vorlage, FUSS.lebenslauf],
    ['mein-karriereprofil', profil(TEXTE.de.profil), FUSS.verbessern], ['meine-erfolge', erfolge(TEXTE.de.erfolge), FUSS.verbessern], ['anzeigen-check', check(TEXTE.de.check), FUSS.verbessern],
    ['career-profile-en', profil(TEXTE.en.profil, 'en'), FUSS.en], ['achievements-en', erfolge(TEXTE.en.erfolge, 'en'), FUSS.en], ['advert-check-en', check(TEXTE.en.check, 'en'), FUSS.en]]) {
    if (process.argv[2] && !process.argv.slice(2).includes(name)) continue;  // names of single forms
    const page = await browser.newPage();
    await page.setContent(html);
    await page.pdf({
      path: path.join(ZIEL, `${name}.pdf`), format: 'A4', printBackground: true, displayHeaderFooter: true, preferCSSPageSize: true,
      headerTemplate: '<span></span>',
      footerTemplate: `<div style="width:100%;font:8pt Arial;color:#5b6672;padding:0 13mm;display:flex;justify-content:space-between"><span>${fuss[0]}</span><span>${fuss[1]}</span></div>`,
    });
  }
  await browser.close();
})();
