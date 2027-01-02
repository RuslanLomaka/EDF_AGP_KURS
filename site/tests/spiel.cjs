// Plays one game (```abenteuer) from start to end in a page that is already open; used by browser.cjs.
//   reihe: points of the answers given one after the other in every talk, e.g. [2] or [0, 2]; tasks are always solved
//   pause: after so many scenes the page is loaded again and the saved game goes on
//   vorher(p, scene, d): called before every scene (e.g. to take a picture)
const T = t => t.replace(/\s+/g, ' ').trim();
exports.spiele = async (p, d, { reihe = [2], held: nr = 1, entdecke = false, pause = 0, fehler = [], vorher = async () => {}, nachher = async () => {} } = {}) => {
  const held = d.helden[nr], fuell = t => T(t.replace(/\{(name|vorname|anrede)\}/g, (_, k) => held[k]));
  const feld = p.locator('.ab-feld');
  // the buttons of an English version (site/englisch.yaml, as in assets/englisch.js)
  const en = await p.evaluate(() => { const e = document.getElementById('englisch'); return e && JSON.parse(e.textContent); });
  const W = t => {
    if (!en) return t;
    const r = en.muster.map(([m, e]) => [new RegExp('^(?:' + m + ')$', 's').exec(t), e]).find(x => x[0]);
    return en.texte[t] || (r ? r[1].replace(/\$(\d)/g, (_, n) => r[0][n]) : t);
  };
  const mitte = ([x, y]) => p.evaluate(([x, y]) => {  // where a tile of the map is on the screen (whole map visible)
    const r = document.querySelector('.ab-welt').getBoundingClientRect(), s = window.kursSpiel.sicht();
    return [r.left + (x + 0.5 - s.x) * r.width / s.b, r.top + (y + 0.5 - s.y) * r.height / s.h];
  }, [x, y]);
  const tippe = async o => { const [x, y] = await mitte(o); await p.mouse.move(x, y); await p.waitForTimeout(60); await p.mouse.click(x, y); };
  const weiterspielen = () => p.getByRole('button', { name: W('Weiterspielen') }).click();
  const helfen = d.nebenaufgaben || [];

  const gefunden = new Set(), geholfen = new Set();
  const umsehen = async (ort, bei) => {  // discoveries and side quests of the place we are in; not with the person of the scene (bei)
    for (const e of d.entdeckungen.filter(x => x.ort === ort && !gefunden.has(x.name))) {
      gefunden.add(e.name);
      await tippe(e.bei);
      const t = await p.locator('.ab-fund .ab-urteil').textContent({ timeout: 12000 }).catch(() => '');
      if (!t.includes(e.name)) { fehler.push('game: discovery cannot be tapped: ' + e.name); continue; }
      await weiterspielen();
    }
    const wer = id => d.personen.find(x => x.id === id);
    for (const q of helfen) {
      if (wer(q.von).ort === ort && q.von !== bei && !geholfen.has(q.id)) {
        geholfen.add(q.id);
        await tippe(wer(q.von).steht);
        await p.getByRole('button', { name: W('Ich helfe gern!') }).click({ timeout: 12000 });
        await weiterspielen();
        if (q.bei) {
          await tippe(q.bei);
          await p.getByText(W('Gefunden: ' + q.ding)).waitFor({ timeout: 9000 });
          await weiterspielen();
        }
      }
      if (wer(q.an).ort === ort && q.an !== bei && geholfen.has(q.id) && !geholfen.has(q.id + '!')) {
        geholfen.add(q.id + '!');
        await tippe(wer(q.an).steht);
        await p.getByText(W('🤝 Geholfen! ' + q.titel)).waitFor({ timeout: 9000 });
        await weiterspielen();
      }
    }
  };

  const aufgaben = {
    sammeln: async s => {
      for (let i = 0; i < s.dinge.length; i++) {
        await p.getByRole('button', { name: 'Zum nächsten Ding' }).click();
        const name = T(await feld.locator('.ab-name').textContent({ timeout: 9000 }));
        await feld.locator(s.dinge.find(x => x.name === name).gut ? '.ab-ja' : '.ab-nein').click();
        await feld.locator('.ab-steuer .ab-knopf').first().click();
      }
    },
    fangen: async s => {
      const karte = feld.locator('.ab-zettel');
      if (await karte.isVisible()) {
        for (let i = 0; i < s.faellt.length; i++) {
          const t = T(await karte.textContent());
          await feld.locator(s.faellt.find(x => x.text === t).gut ? '.ab-ja' : '.ab-nein').click();
        }
        return;
      }
      for (let i = 0; i < 600 && !(await feld.locator('.ab-merke').count()); i++) {  // follow the good ones, avoid the others
        await p.evaluate(() => {
          const cv = document.querySelector('.ab-welt'), r = cv.getBoundingClientRect(), z = parseFloat(cv.dataset.ziel);
          if (z >= 0) cv.dispatchEvent(new PointerEvent('pointermove', { clientX: r.left + (18 + z * (window.kursSpiel.sicht().b * 16 - 36)) / (window.kursSpiel.sicht().b * 16) * r.width, clientY: r.top + 20 }));
        });
        await p.waitForTimeout(90);
      }
    },
    /** Knows every answer: puts the right helper into the row of the nearest open doubt, otherwise takes a card. */
    verteidigen: async s => {
      const bereit = new Map();
      for (let n = 0; n < 150 && !(await feld.locator('.ab-merke').count()); n++) {
        const weiter = feld.locator('.ab-durch');  // the list of doubts that got through
        if (await weiter.isVisible()) { await weiter.click(); break; }
        if (!(await feld.locator('.ab-karte').isVisible())) { await p.waitForTimeout(80); continue; }
        const lage = await feld.evaluate(f => ({ wissen: parseInt(f.querySelector('.ab-wissen').textContent.replace(/\D+/, ''), 10),
          zweifel: [...f.querySelectorAll('.ab-zweifel li')].map(li => ({ nr: li.querySelector('b').textContent, satz: li.querySelector('span').textContent.replace(/[„“]/g, '').trim(), reihe: +li.dataset.reihe, x: +li.dataset.x })) }));
        const helfer = Object.entries(s.helfer).map(([id, h]) => ({ id, ...h }));
        let getan = false;
        for (const q of lage.zweifel) {
          const h = helfer.find(x => (s.zweifel[x.gegen] || []).some(t => T(t).replace(/[„“]/g, '') === T(q.satz)));
          if (!h || h.preis > lage.wissen || (bereit.get(q.reihe) || []).includes(h.id)) continue;
          for (let c = 1; c < Math.min(q.x, 7) && !getan; c++) {
            if ((bereit.get(q.reihe + ':' + c))) continue;
            await feld.locator('.ab-wer[data-id="' + h.id + '"]').click();
            await p.locator('.ab-platz[data-r="' + q.reihe + '"][data-c="' + c + '"]').click();
            bereit.set(q.reihe + ':' + c, true);
            bereit.set(q.reihe, [...(bereit.get(q.reihe) || []), h.id]);
            getan = true;
          }
          if (getan) break;
        }
        if (getan) continue;
        await feld.locator('.ab-karte').click();
        const frage = T(await feld.locator('.ab-frage').textContent()), k = s.karten.find(x => T(x.frage) === frage);
        await feld.locator('.ab-antwort').filter({ has: p.locator('span', { hasText: new RegExp('^' + T(k.antworten[0]).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') }) }).click();
      }
    },
    /** Takes the right way and the right thing every time; the die always shows 12. */
    wuerfeln: async s => {
      await p.evaluate(() => { window.kursWuerfel = () => 12; });
      for (const r of s.runden) {
        const gut = fuell(r.wege.find(x => x.gut === 2).text), alle = await feld.locator('.ab-weg > span:last-child').evaluateAll(l => l.map(e => e.firstChild.textContent));
        await feld.locator('.ab-weg').nth(alle.findIndex(x => T(x) === gut)).click();
        for (const h of r.hilft) if (await feld.locator('.ab-stueck[data-id="' + h + '"]').count()) await feld.locator('.ab-stueck[data-id="' + h + '"]').click();
        await feld.locator('.ab-wurf').click();
        await feld.locator('.ab-naechste').click({ timeout: 15000 });
      }
      if (s.aufstieg) await feld.locator('.ab-wachsen .ab-antwort').first().click();
    },
    /** Taps every clue, uses all the time for checking and takes the right stamp. */
    akte: async s => {
      for (const z of s.zeilen.filter(x => x.spur)) await feld.locator('.ab-zeile').nth(s.zeilen.indexOf(z)).click();
      await feld.locator('.ab-zu-wegen').click();
      for (let i = 0; i < s.zeit; i++) await feld.locator('.ab-weg-pruefen:enabled').first().click();
      await feld.locator('.ab-zu-stempel').click();
      await feld.locator(s.echt ? '.ab-stempel-echt' : '.ab-stempel-fake').click();
      await feld.locator('.ab-zum-ergebnis').click();
    },
    /** First a wrong program (a trap at the start), then the repaired one. */
    programm: async s => {
      const nimm = nr => feld.locator('.ab-befehle .ab-befehl[data-nr="' + nr + '"]').click();
      await nimm(s.schritte.length);
      await feld.locator('.ab-start').click();
      await feld.locator('.ab-reparieren').click({ timeout: 15000 });
      for (let i = 0; i < s.schritte.length; i++) await nimm(i);
      await feld.locator('.ab-start').click();
      await feld.getByRole('button', { name: W('Zum Ergebnis') }).click({ timeout: 9000 });
    },
    /** Puts every find where it belongs, taps the gap and fills it honestly. */
    graben: async s => {
      const lege = async (text, stelle) => {
        await feld.locator('.ab-fundstueck').filter({ hasText: text }).first().click();
        await stelle.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));  // not under the button at the bottom
        await stelle.click();
      };
      for (const [i, f] of s.funde.entries()) await lege(f.zeit, feld.locator('.ab-grube .ab-lage:not(.ab-keller)').nth(i));
      for (const f of s.keller) await lege(f.text, feld.locator('.ab-keller'));
      await feld.getByRole('button', { name: 'Prüfen' }).click();
      if (s.luecke) {
        const monat = t => { const [m, j] = t.split('/').map(Number); return j * 12 + m; }, [von] = s.luecke.zeit.split(' – ');
        await feld.locator('.ab-spalt').nth(s.funde.findIndex(f => !f.zeit.endsWith('heute') && monat(f.zeit.split(' – ')[1]) + 1 === monat(von)) - 1).click();
        await feld.locator('.ab-antwort').filter({ hasText: s.luecke.wege.find(x => x.gut).text }).click();
      }
      await feld.getByRole('button', { name: W('Zum Ergebnis') }).click();
    },
    /** Directs once with one mistake, then everything right. */
    regie: async s => {
      const stelle = (r, o) => feld.locator('.ab-stellung[data-wahl="' + r.was + '-' + o + '"]').click();
      const [erster, ...rest] = s.regler;
      for (const r of rest) await stelle(r, r.gut);
      await stelle(erster, Object.keys(erster.sonst)[0]);
      await feld.locator('.ab-los').click();
      await feld.locator('.ab-nochmal').click({ timeout: 15000 });
      await stelle(erster, erster.gut);
      await feld.locator('.ab-los').click();
      await feld.getByRole('button', { name: W('Zum Ergebnis') }).click({ timeout: 15000 });
    },
    /** Decides every line with one mistake, tries a wrong way first where one mistake is still free, then the right one. */
    abrechnen: async s => {
      for (const [i, q] of s.posten.entries()) {
        const richtig = i ? q.gut : !q.gut;
        await feld.locator('.ab-posten').filter({ has: p.locator('.ab-was', { hasText: q.text }) }).locator('.ab-stellung').nth(richtig ? 0 : 1).click();
      }
      await feld.locator('.ab-wiegen').click();
      if (await feld.locator('.ab-posten.daneben').count() !== 1) throw new Error('payday: exactly one line should be marked as wrong');
      await feld.getByRole('button', { name: 'Und jetzt?' }).click();
      await feld.locator('.ab-antwort').filter({ hasText: s.wege.find(x => x.gut).text }).click();
      await feld.getByRole('button', { name: W('Zum Ergebnis') }).click();
    },
    /** Taps one wrong line first (one mistake is allowed), then finds every line, the last day and the right way. */
    brief: async s => {
      const { letzterTag, gezaehlt } = require('../assets/abenteuer-brief.js');
      let falsch = false;
      for (const f of s.fragen) {
        await feld.locator('.ab-auftrag').filter({ hasText: fuell(f.was) }).waitFor();
        if (f.zeile) {
          if (!falsch) {
            falsch = true;
            await feld.locator(`.ab-briefzeile[data-zeile="${s.zeilen.find(q => q.id !== f.zeile).id}"]`).click();
            await feld.locator('.ab-drin').filter({ hasText: 'Nicht diese Zeile' }).waitFor();
          }
          await feld.locator(`.ab-briefzeile[data-zeile="${f.zeile}"]`).click();
        } else if (f.tag) {
          const tag = letzterTag(f.tag.ab, f.tag.plus, f.tag.frei);
          if (await feld.locator(`.ab-tag[data-tag="${gezaehlt(f.tag.ab, f.tag.plus)}"]`).count() !== 1) throw new Error('letter: the counted day is not in the calendar');
          await feld.locator(`.ab-tag[data-tag="${tag}"]`).click();
        } else await feld.locator('.ab-antwort').filter({ hasText: fuell(f.wege.find(x => x.gut).text) }).click();
        await feld.locator('.ab-steuer .ab-knopf').first().click();
      }
    },
    /** Taps every legal holiday, lays the planks badly once, then builds the longest bridge and answers the question. */
    bruecke: async s => {
      const { beste, kette, reihe } = require('../assets/abenteuer-bruecke.js');
      for (const x of s.tage.filter(q => q.frei)) await feld.locator(`.ab-fest[data-tag="${x.tag}"]`).click();
      await feld.getByRole('button', { name: 'Weiter zu den Brettern' }).click();
      const ziel = beste(s), ohne = kette(s, []), tag = t => feld.locator(`button.ab-tag[data-tag="${t}"]`);
      if (ohne.laenge >= ziel.laenge) throw new Error('bridge: no leave is as good as the best leave');
      await feld.getByRole('button', { name: 'Über die Brücke gehen' }).click();
      await feld.locator('.ab-drin').filter({ hasText: 'Platsch!' }).waitFor();
      if (await feld.locator('.ab-planken .zu').count() !== reihe(s).filter(d => d.sperre && !d.frei).length) throw new Error('bridge: blocked days are not shown');
      for (const t of ziel.urlaub) {
        await tag(t).click();
        if (await tag(t).getAttribute('aria-pressed') !== 'true') throw new Error('bridge: no plank on ' + t);
      }
      await feld.getByRole('button', { name: 'Über die Brücke gehen' }).click();
      await feld.locator('.ab-antwort').filter({ hasText: fuell(s.zusatz.wege.find(x => x.gut).text) }).click();
      await feld.getByRole('button', { name: W('Zum Ergebnis') }).click();
    },
    /** Checks a wrong plan once, then sets the wheels to one that follows the law (the first of all possible ones). */
    schicht: async s => {
      const { fehler, min } = require('../assets/abenteuer-schicht.js');
      const soll = (() => {
        for (let b = 240; b <= 900; b += 15) for (const l1 of [30, 45, 15]) for (let a1 = b + 15; a1 < 1380; a1 += 15) for (const l2 of s.pausen.length > 1 ? [0, 15, 30] : [0]) for (let a2 = l2 ? a1 + 15 : 900; a2 < (l2 ? 1380 : 901); a2 += 15) {
          const plan = { beginn: b, pausen: [{ ab: a1, lang: l1 }, ...(s.pausen.length > 1 ? [{ ab: a2, lang: l2 }] : [])] };
          if (!fehler(s, plan)) return plan;
        }
      })();
      await feld.locator('.ab-planen').click();
      await feld.locator('.ab-planpruefen').click();
      await feld.locator('.ab-planfehler.an').waitFor();
      const drehe = async (id, ist, ziel) => { for (let n = Math.abs(ziel - ist) / 15; n > 0; n--) await feld.locator(`[data-was="${id}${ziel > ist ? '+' : '−'}"]`).click(); };
      await drehe('b', min(s.beginn), soll.beginn);
      for (const [i, p] of s.pausen.entries()) { await drehe('a' + i, min(p.ab), soll.pausen[i].ab); await drehe('l' + i, p.lang, soll.pausen[i].lang); }
      await feld.locator('.ab-planpruefen').click();
      await feld.getByRole('button', { name: W('Zum Ergebnis') }).click();
    },
    /** Pays the right people, makes one mistake on purpose, and knows what is left. */
    kasse: async s => {
      await feld.locator('.ab-oeffnen').click();
      for (const [i, k] of s.kommt.entries()) {
        await feld.locator(k.recht === (i > 0) ? '.ab-zahlen' : '.ab-ablehnen').click();
        await feld.locator('.ab-naechste').click();
      }
      const netto = s.kommt.reduce((n, k) => n - (k.recht ? k.betrag : 0), s.lohn);
      await feld.locator('.ab-summe').filter({ hasText: String(netto).replace(/(\d{3})$/, '.$1') }).click();
      await feld.getByRole('button', { name: W('Zum Ergebnis') }).click();
    },
    /** Decides every case with one mistake (the first), and always takes the exact sentence. */
    pfiff: async s => {
      await feld.locator('.ab-anpfiff').click();
      for (const [i, f] of s.faelle.entries()) {
        await feld.locator('.ab-zeige-' + (i ? f.karte : f.karte === 'gelb' ? 'rot' : 'gelb')).click();
        await feld.locator('.ab-naechste').click();
        if (!f.saetze) continue;
        await feld.locator('.ab-satzwahl').filter({ hasText: f.saetze[0] }).click();
        await feld.locator('.ab-naechste').click();
      }
      await feld.getByRole('button', { name: W('Zum Ergebnis') }).click();
    },
    /** Chairs the meeting with one mistake (the step of the ladder), and the right answer everywhere else. */
    sitzung: async s => {
      await feld.locator('.ab-eroeffnen').click();
      await feld.locator('.ab-stufe-' + (s.stufe % 3 + 1)).click();
      await feld.locator('.ab-naechste').click();
      for (const r of s.runde) {
        await feld.locator('.ab-weg').filter({ hasText: r.wege[0] }).click();
        await feld.locator('.ab-naechste').click();
      }
      await feld.locator('.ab-satzwahl').filter({ hasText: s.beschluss[0] }).click();
      await feld.locator('.ab-naechste').click();
      await feld.getByRole('button', { name: W('Zum Ergebnis') }).click();
    },
    /** Puts the first letter into a wrong coffin, all others into the right one, then answers the last question. */
    gruft: async s => {
      await feld.locator('.ab-aufklappen').click();
      for (const [i, q] of s.faelle.entries()) {
        await feld.locator('.ab-sarg-' + (i ? q.fach : (q.fach + 1) % 3)).click();
        await feld.locator('.ab-naechste').click();
      }
      if (s.rechnung) {
        await feld.locator('.ab-weg').filter({ hasText: s.rechnung.wege[0] }).click();
        await feld.locator('.ab-naechste').click();
      }
      await feld.getByRole('button', { name: W('Zum Ergebnis') }).click();
    },
    /** Sends the first customer to a wrong door, all others to the right one, and gives the right answer. */
    schalter: async s => {
      await feld.locator('.ab-aufklappen').click();
      for (const [i, q] of s.kunden.entries()) {
        await feld.locator('.ab-tuer-' + (i ? q.tuer : (q.tuer + 1) % 3)).click();
        await feld.locator('.ab-naechste').click();
        await feld.locator('.ab-weg').filter({ hasText: q.dann.wege[0] }).click();
        await feld.locator('.ab-naechste').click();
      }
      await feld.getByRole('button', { name: W('Zum Ergebnis') }).click();
    },
    /** Gives every guest the right role, except the first one, then finds the good version. */
    freigeben: async s => {
      await feld.locator('.ab-aufklappen').click();
      for (const [i, q] of s.gaeste.entries()) {
        await feld.locator('.ab-rolle-' + (i ? q.rolle : q.rolle === 'lesen' ? 'bearbeiten' : 'lesen')).click();
        await feld.locator('.ab-naechste').click();
      }
      if (s.zurueck) {
        await feld.locator('.ab-version').nth(s.zurueck.versionen.findIndex(v => v.gut)).click();
        await feld.locator('.ab-naechste').click();
      }
      await feld.getByRole('button', { name: W('Zum Ergebnis') }).click();
    },
    /** Forgets to black out the first private part, then finds every mistake of the computer and takes the right way. */
    schwaerzen: async s => {
      await feld.locator('.ab-aufklappen').click();
      const weg = s.teile.flatMap((q, i) => (q.weg ? [i] : []));
      for (const i of weg.slice(1)) await feld.locator('.ab-stueck-' + i).click();
      await feld.locator('.ab-einlegen').click();
      await feld.locator('.ab-naechste').click();
      for (const [i, q] of s.antwort.entries()) if (q.falsch) await feld.locator('.ab-behauptung-' + i).click();
      await feld.locator('.ab-vergleichen').click();
      await feld.locator('.ab-naechste').click();
      await feld.locator('.ab-weg').filter({ hasText: s.dann.wege[0] }).click();
      await feld.getByRole('button', { name: W('Zum Ergebnis') }).click();
    },
    /** Sorts the first line of the advert wrongly, then chooses the best proof for every demand. */
    schneidern: async s => {
      await feld.locator('.ab-aufklappen').click();
      for (const [i, q] of s.zeilen.entries()) await feld.locator('.ab-anzeigenzeile').nth(i).locator('.ab-art-' + (i ? q.art : q.art === 'muss' ? 'kann' : 'muss')).click();
      await feld.locator('.ab-sortiert').click();
      await feld.locator('.ab-naechste').click();
      for (const q of s.teile) {
        await feld.locator('.ab-weg').filter({ hasText: q.wege[0] }).click();
        await feld.locator('.ab-naechste').click();
      }
      await feld.getByRole('button', { name: W('Zum Ergebnis') }).click();
    },
    /** Forgets the tax office of the first founder, then ticks exactly the right stations. */
    laufzettel: async s => {
      await feld.locator('.ab-aufklappen').click();
      for (const [i, q] of s.gruender.entries()) {
        const wahl = i || q.braucht.length < 2 ? q.braucht : q.braucht.filter(x => x !== 'finanzamt');
        for (const id of wahl) await feld.locator('.ab-station-' + id).click();
        await feld.locator('.ab-losgehen').click();
        await feld.locator('.ab-naechste').click();
      }
      await feld.getByRole('button', { name: W('Zum Ergebnis') }).click();
    },
    /** Plays the first song with all faders down (or shared wrongly), then every song right. */
    mischpult: async s => {
      await feld.locator('.ab-aufklappen').click();
      for (const [i, l] of s.lieder.entries()) {
        const teile = l.kanaele.map(k => (l.nach === 'koepfe' ? 1 : k.teil)), alle = teile.reduce((a, b) => a + b, 0);
        const soll = l.kanaele.map((k, n) => (l.art === 'gewinn' ? l.betrag * teile[n] / alle : k.haftet === 'voll' ? l.betrag : k.haftet === 'nichts' ? 0 : k.haftet));
        const drehe = async (n, v) => { for (let q = 0; q < Math.abs(v) / l.schritt; q++) await feld.locator(v > 0 ? '.ab-lauter' : '.ab-leiser').nth(n).click(); };
        if (!i) {  // everything to the first person: whistles
          await drehe(0, l.betrag); await feld.locator('.ab-play').click(); await feld.getByText('Es pfeift!').waitFor(); await drehe(0, -l.betrag);
        }
        for (const [n, v] of soll.entries()) await drehe(n, v);
        await feld.locator('.ab-play').click();
        await feld.locator('.ab-naechste').click();
      }
      await feld.getByRole('button', { name: W('Zum Ergebnis') }).click();
    },
    /** One wish without its first good sentence, then the right wish; finds everything the genie made up. */
    wunsch: async s => {
      await feld.locator('.ab-aufklappen').click();
      const gut = s.saetze.flatMap((q, i) => (q.art === 'gut' ? [i] : []));
      for (const i of gut.slice(1)) await feld.locator('.ab-satz-' + i).click();
      await feld.locator('.ab-aussprechen').click();
      await feld.locator('.ab-naechste').click();
      await feld.locator('.ab-satz-' + gut[0]).click();
      await feld.locator('.ab-aussprechen').click();
      await feld.locator('.ab-naechste').click();
      for (const [i, q] of s.antwort.entries()) if (q.falsch) await feld.locator('.ab-behauptung-' + i).click();
      await feld.locator('.ab-vergleichen').click();
      await feld.locator('.ab-naechste').click();
      await feld.getByRole('button', { name: W('Zum Ergebnis') }).click();
    },
    /** Marks what is too hot, one wrong thing into the pot, the right ear. */
    kochen: async s => {
      await feld.locator('.ab-anheizen').click();
      for (const [i, r] of s.roh.entries()) if (r.scharf) await feld.locator('.ab-teil-' + i).click();
      await feld.locator('.ab-abschmecken').click();
      await feld.locator('.ab-naechste').click();
      for (const [i, q] of s.toepfe.entries()) {
        await feld.locator('.ab-weg').filter({ hasText: q.wege[i ? 0 : 1] }).click();
        await feld.locator('.ab-naechste').click();
      }
      await feld.locator('.ab-ohr-' + s.ohr.was).click();
      await feld.getByRole('button', { name: W('Zum Ergebnis') }).click();
    },
    /** One wrong answer (the first question), then the package that works. */
    tarif: async s => {
      await feld.locator('.ab-eroeffnen').click();
      for (const [i, f] of s.fragen.entries()) {
        await feld.locator('.ab-weg').filter({ hasText: f.wege[i ? 0 : 1] }).click();
        await feld.locator('.ab-naechste').click();
      }
      for (const [i, n] of s.paket.entries()) await feld.locator('.ab-thema-' + i + '-' + n).click();
      await feld.locator('.ab-anbieten').click();
      await feld.getByRole('button', { name: W('Zum Ergebnis') }).click();
    },
    verbinden: async s => {
      for (const [a, b] of s.paare) {
        await feld.locator('.ab-klemme.ab-l').filter({ hasText: a }).first().click();
        await feld.locator('.ab-klemme.ab-r').filter({ hasText: b }).first().click();
      }
    },
  };

  await p.locator('.ab-held').nth(nr).click();
  let id = d.szenen[0].id;
  for (let n = 0; id !== 'ende' && n < 40; n++) {
    const s = d.szenen.find(x => x.id === id);
    await vorher(p, s, d);
    if (entdecke) await umsehen(s.ort, s.bei);
    const an = s.art ? feld.getByRole('button', { name: W('Los geht’s!') }) : p.locator('.ab-antwort').first();
    await feld.locator('.ab-knopf').first().click();
    for (let i = 0; i < 200 && !(await an.isVisible()); i++) {  // on the way: cross the lanes, as often as it takes
      const los = feld.getByRole('button', { name: 'Jetzt losgehen!' });
      if (await los.isVisible()) await los.click({ timeout: 1000 }).catch(() => {});
      await p.waitForTimeout(150);
    }
    if (!(await an.isVisible())) throw new Error('stuck on the way to scene ' + id);
    if (s.art) {
      await an.click();
      await aufgaben[s.art](s);
      const urteil = feld.locator('.ab-merke[class*="ab-merke-"]').first();
      await urteil.waitFor();
      if (!(await feld.locator('.ab-merke-2').count())) throw new Error('scene ' + s.id + ' (' + s.art + ') solved, but not with full points');
      id = s.weiter;
    } else {
      for (const punkte of reihe) {
        const a = s.antworten.find(x => x.punkte === punkte);
        const alle = await p.locator('.ab-antwort > span:last-child').allTextContents();
        await p.locator('.ab-antwort').nth(alle.findIndex(x => T(x) === fuell(a.text))).click();
        if (punkte !== reihe[reihe.length - 1]) await p.getByRole('button', { name: W('Noch einmal antworten') }).click();
        else id = a.weiter || s.weiter;
      }
    }
    await nachher(p, s, d);
    id = id || (d.szenen[d.szenen.indexOf(s) + 1] || { id: 'ende' }).id;
    await p.locator('.ab-steuer .ab-knopf', { hasText: W('Weiter') }).last().click();
    if (n + 1 === pause && id !== 'ende') {
      const kopf = () => p.locator('.ab-kopf').innerText(), davor = await kopf();
      await p.reload();
      await p.locator('.ab-alt .ab-knopf', { hasText: W('Weiterspielen') }).click();
      if (await kopf() !== davor) fehler.push('game: after loading the page again: ' + T(await kopf()) + ', before: ' + T(davor));
    }
  }
  await p.locator('.ab-ergebnis').waitFor({ timeout: 4000 });
  if (await p.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('spiel-stand:')))) fehler.push('game: the saved game is still there after the end');
  if (entdecke && helfen.length && !(await p.locator('.ab-zahl[title="' + W('Geholfen: ' + helfen.length + '/' + helfen.length) + '"]').count())) fehler.push('game: not every side quest could be finished');
};
