// Cooking feedback in a game (```abenteuer, scene with "art: kochen"). Somebody is angry. The learner first tastes the angry words and takes
// out what is too hot (it judges, generalises or threatens), then puts three things into the pot: observation, effect and wish. At the end
// the other person answers, and the learner says with which of the four ears (Schulz von Thun) the message was heard.
// The content is checked in build.py; the rules are tested in kochen.test.js.
(function () {
  'use strict';
  const OHREN = { sach: 'Sach-Ohr', selbst: 'Selbstkundgabe-Ohr', beziehung: 'Beziehungs-Ohr', appell: 'Appell-Ohr' };
  const TOEPFE = [['Beobachtung', 'Was ist passiert?'], ['Wirkung', 'Was hat das bewirkt?'], ['Wunsch', 'Was soll anders werden?']];
  /** Parts that were judged wrongly: too hot and not marked, or marked although fine. */
  const falsch = (roh, markiert) => roh.map((r, i) => i).filter(i => !!roh[i].scharf !== markiert.includes(i));
  /** How hot the pot is, 0 (just right) to 4: what is still too hot, and every mistake. */
  const hitze = (fertig, fehler) => Math.max(0, Math.min(4, 4 - fertig + Math.min(2, fehler)));
  /** All mistakes of one dish together: one may happen, with more than three it was guessing. */
  const punkte = fehler => (fehler <= 1 ? 2 : fehler <= 3 ? 1 : 0);
  if (typeof module !== 'undefined') { module.exports = { OHREN, falsch, hitze, punkte }; return; }

  const DAMPF = ['#ffffff', '#ffe9c9', '#ffc58a', '#ff9a5c', '#ff6a4a'], GLUT = ['#2f7fd6', '#4fa3c8', '#f2a93b', '#e8762c', '#d92d20'];
  const fisch = (g, x, y, k, f, rechts) => {
    g.save(); g.translate(x, y); if (rechts) g.scale(-1, 1);
    g.fillStyle = f; g.fillRect(0, k, 6 * k, 3 * k); g.fillRect(k, 0, 4 * k, 5 * k); g.fillRect(6 * k, 2 * k, k, k); g.fillRect(7 * k, 0, 2 * k, 5 * k); g.fillStyle = '#ffffff'; g.fillRect(k, k, k, k); g.fillStyle = '#241c33'; g.fillRect(k, k * 1.4, k * 0.6, k * 0.6); g.restore();
  };
  const meer = (g, x, y, b, h, t, ruhig) => {  // a piece of the sea with fish and bubbles
    g.save(); g.beginPath(); g.rect(x, y, b, h); g.clip();
    g.fillStyle = '#1f6f9c'; g.fillRect(x, y, b, h); g.fillStyle = '#2b86b5'; g.fillRect(x, y, b, h * 0.35); g.fillStyle = '#3f9a7a'; for (let i = 0; i < b / 22; i++) g.fillRect(x + i * 22 + 5, y + h * (0.55 + (i % 3) * 0.12), 4, h);
    const s = ruhig ? 0 : t / 60; [['#f2a93b', 0.25, 1], ['#ff8f7f', 0.5, -0.7], ['#ffd34d', 0.7, 0.8]].forEach(([f, u, v], i) => { const w = b + 60, q = (((s * v + i * 97) % w) + w) % w - 30; fisch(g, x + q, y + h * u, Math.max(2, h / 40), f, v > 0); });
    g.fillStyle = 'rgba(255,255,255,0.55)'; for (let i = 0; i < 7; i++) g.fillRect(x + (i * 61) % b, y + h - ((s * 1.5 + i * 37) % h), 3, 3);
    g.restore();
  };
  const KULISSE = {
    kueche(g, b, h, t, ruhig) {
      g.fillStyle = '#d9e2ea'; g.fillRect(0, 0, b, h); g.fillStyle = '#c2ced9'; for (let x = 0; x < b; x += 16) g.fillRect(x, 0, 1, h); for (let y = 0; y < h; y += 12) g.fillRect(0, y, b, 1);
      [0.18, 0.5, 0.82].forEach(u => { const r = h * 0.2; g.fillStyle = '#7d8698'; g.beginPath(); g.arc(b * u, h * 0.28, r + 5, 0, 7); g.fill(); g.save(); g.beginPath(); g.arc(b * u, h * 0.28, r, 0, 7); g.clip(); meer(g, b * u - r, h * 0.28 - r, r * 2, r * 2, t + u * 9000, ruhig); g.restore(); });
    },
    riff(g, b, h, t, ruhig) {
      meer(g, 0, 0, b, h, t, ruhig);
      [['#ec6ba6', 0.08, 0.34], ['#e8762c', 0.36, 0.2], ['#b56bd6', 0.63, 0.24], ['#ec6ba6', 0.93, 0.36]].forEach(([f, u, hoch]) => { g.fillStyle = f; const x = b * u, y = h * 0.84; g.fillRect(x - 4, y - h * hoch, 8, h * hoch); g.fillRect(x - 18, y - h * hoch * 0.7, 6, h * hoch * 0.45); g.fillRect(x - 18, y - h * hoch * 0.3, 18, 6); g.fillRect(x + 12, y - h * hoch * 0.85, 6, h * hoch * 0.45); g.fillRect(x, y - h * hoch * 0.42, 18, 6); });
    },
    muschel(g, b, h, t, ruhig) {  // the office of the boss, inside a shell
      g.fillStyle = '#f3d3dd'; g.fillRect(0, 0, b, h); g.fillStyle = '#e8b9c8'; for (let i = -6; i <= 6; i++) { g.beginPath(); g.moveTo(b / 2 + i * 6, h); g.lineTo(b / 2 + i * b * 0.13, 0); g.lineTo(b / 2 + i * b * 0.13 + 14, 0); g.lineTo(b / 2 + i * 6 + 4, h); g.fill(); }
      const r = h * 0.2; g.fillStyle = '#c98aa0'; g.beginPath(); g.arc(b / 2, h * 0.27, r + 5, 0, 7); g.fill(); g.save(); g.beginPath(); g.arc(b / 2, h * 0.27, r, 0, 7); g.clip(); meer(g, b / 2 - r, h * 0.27 - r, r * 2, r * 2, t, ruhig); g.restore();
    },
  };

  /** kochen: kulisse, von and an (ids in team), roh [{text, scharf, grund}], toepfe [3 × {wege [right, wrong, wrong], darum}],
   *  ohr {sagt, was (sach, selbst, beziehung, appell), darum}, fertig */
  window.abenteuerSpiele.kochen = (s, w) => {
    const z = w.stand(), mische = w.kern.mische || (x => x), von = w.team[s.von], an = w.team[s.an];
    let fertig = 0, fehler = 0, nr = 0, serviert = false, seit = -9999;
    const gericht = [];
    w.buehne.closest('.abenteuer').dataset.art = 'kochen';
    z.zeilen = [6, 8];
    z.eigenesBild = (g, t, b, h) => {
      const ruhig = w.ruhig.matches, boden = h * 0.84, heiss = serviert ? 0 : hitze(fertig, fehler);
      KULISSE[s.kulisse](g, b, h, t, ruhig);
      g.fillStyle = s.kulisse === 'riff' ? '#d9c79a' : '#8a6a5a'; g.fillRect(0, boden, b, h);
      g.imageSmoothingEnabled = false;
      const stelle = (wer, x, rechts, zorn) => {
        const a = wer.aussehen, wippt = !ruhig && zorn > 2 ? Math.floor(t / 90) % 2 * 2 : 0;
        if (a.wesen) { const bild = w.bilder.figur(a, rechts ? 'rechts' : 'links', 0), k = Math.min(h * 0.6 / bild.height, b * 0.32 / bild.width); g.drawImage(bild, x - bild.width * k / 2 + wippt, h * 0.95 - bild.height * k, bild.width * k, bild.height * k); return; }
        const k = h * 0.8 / 50, bild = w.bilder.pose(a, { blick: 'an', gesicht: serviert && fehler < 4 ? 'laecheln' : zorn > 2 ? 'genervt' : 'ernst', haende: serviert ? 'offen' : zorn > 2 ? 'arme' : 'offen', haltung: 'aufrecht' });
        g.save(); g.translate(x + wippt, h * 0.97); if (!rechts) g.scale(-1, 1); g.drawImage(bild, -17 * k, -52 * k, bild.width * k, bild.height * k); g.restore();
      };
      stelle(von, b * 0.17, true, heiss); stelle(an, b * 0.85, false, serviert ? 0 : 1);
      // the pot on its fire
      const pb = Math.min(b * 0.24, h * 0.62), ph = h * 0.32, px = b * 0.5 - pb / 2, py = h * 0.52, m = Math.max(2, h / 60);
      g.fillStyle = '#3e4354'; g.fillRect(px - m * 3, py + ph + m * 4, pb + m * 6, h);
      for (let i = 0; i < 7; i++) { const hoch = m * (2 + heiss * 0.6 + (ruhig ? 0 : (Math.floor(t / 140) + i * 3) % 3)); g.fillStyle = GLUT[heiss]; g.fillRect(px + pb * (i + 0.2) / 7, py + ph + m * 4 - hoch, pb / 10, hoch); }
      g.fillStyle = '#241c33'; g.fillRect(px - m, py - m, pb + m * 2, ph + m * 2); g.fillStyle = '#8791a8'; g.fillRect(px, py, pb, ph); g.fillStyle = '#c9d0da'; g.fillRect(px + m * 2, py + m * 4, m * 2, ph - m * 7); g.fillStyle = '#565c6e'; g.fillRect(px, py + ph - m * 2, pb, m * 2); g.fillRect(px - m * 4, py + m * 4, m * 4, m * 2); g.fillRect(px + pb, py + m * 4, m * 4, m * 2);
      g.fillStyle = GLUT[heiss]; g.fillRect(px + m, py - m, pb - m * 2, m * 3);
      const neu = t - seit < 900 && !ruhig ? 3 : 0;
      for (let i = 0; i < 6 + heiss * 5 + neu * 4; i++) { const hoch = ruhig ? (i * 17) % (h * 0.4) : (t / (26 - heiss * 4) + i * 41) % (h * 0.5), r = m * (1.6 + heiss * 0.35 + (i % 3) * 0.5); g.globalAlpha = Math.max(0, 0.75 - hoch / (h * 0.62)); g.fillStyle = DAMPF[heiss]; g.fillRect(px + pb * ((i * 0.37) % 1) + Math.sin(hoch / 13 + i) * m * 2, py - m * 2 - hoch, r * 1.6, r * 1.6); }
      g.globalAlpha = 1;
      for (let i = 0; i < 3; i++) { g.fillStyle = i < fertig - 1 ? ['#4f9a42', '#ffd34d', '#ec6ba6'][i] : '#6b7391'; g.fillRect(px + pb * (0.2 + i * 0.23), py + ph * 0.45, pb * 0.13, pb * 0.13); }
    };
    const zeigeText = () => {  // on phones the picture stays in view (style.css); the text starts below it
      w.zeigeAlles();
      const text = w.feld.querySelector('.ab-dialog, .ab-auftrag, .ab-antwortkasten, .ab-frage'), verdeckt = w.buehne.getBoundingClientRect().bottom + 8 - (text ? text.getBoundingClientRect().top : Infinity);
      if (getComputedStyle(w.buehne).position === 'sticky' && verdeckt > 0) window.scrollBy({ top: -verdeckt, behavior: 'instant' });
    };
    const steuer = (text, tut, klasse = 'ab-naechste') => { const p = w.el('p', 'ab-steuer'); p.append(w.knopf('ab-knopf ' + klasse, text, tut)); return p; };
    const kasten = (ok, vorne, text) => { const e = w.el('div', 'ab-antwortkasten ' + (ok ? 'gut' : 'falsch')); e.append(w.el('strong', '', vorne), w.ersetze(text)); return e; };
    const redet = (wer, sagt, laune) => {
      const bild = w.bilder.portrait(wer.aussehen, laune), e = w.el('div', 'ab-dialog'), rede = w.el('div', 'ab-rede'), name = w.el('p', 'ab-name', wer.name);
      bild.className = 'ab-portrait'; bild.setAttribute('aria-hidden', 'true'); name.append(w.el('small', '', wer.rolle));
      rede.append(name, w.el('p', 'ab-text', w.ersetze(sagt))); e.append(bild, rede);
      return e;
    };
    const topf = () => {
      const l = w.el('ul', 'ab-wuensche');
      gericht.forEach((text, i) => { const li = w.el('li', 'ja'); li.append(w.el('strong', '', TOEPFE[i][0] + ': '), w.ersetze(text)); l.append(li); });
      return l;
    };
    const misslungen = n => { fehler += n; if (n) w.ton('nein'); else w.ton('ja'); seit = performance.now(); };
    function anfang() {
      const p = steuer('Topf auf den Herd!', probieren, 'ab-anheizen');
      p.append(w.ueberspringen(s));
      w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.frage)), p);
      zeigeText();
    }
    function probieren() {  // which parts of the angry words are too hot?
      const markiert = new Set(), teile = w.el('div', 'ab-zutaten');
      teile.append(...s.roh.map((r, i) => {
        const k = w.knopf('ab-stellung ab-teil-' + i, r.text, () => { if (!markiert.delete(i)) markiert.add(i); k.setAttribute('aria-pressed', String(markiert.has(i))); w.ton('tick'); });
        k.setAttribute('aria-pressed', 'false');
        return k;
      }));
      const p = steuer('Abschmecken', () => {
        const daneben = falsch(s.roh, [...markiert]), l = w.el('ul', 'ab-klappenliste');
        misslungen(daneben.length); fertig = 1;
        l.append(...s.roh.map((r, i) => { const ok = !daneben.includes(i), li = w.el('li', ok ? 'gut' : 'falsch'); li.append(w.el('strong', '', (ok ? '✓ ' : '✗ ') + r.text + ' '), (r.scharf ? 'Zu scharf: ' : 'Das darf bleiben: ') + r.grund); return li; }));
        w.setze(w.el('p', 'ab-frage', daneben.length ? 'Noch nicht ganz. Schauen Sie genau hin:' : 'Gut geschmeckt! Alles Scharfe ist gefunden.'), l, steuer('Jetzt kochen', kochen));
        zeigeText();
      }, 'ab-abschmecken');
      p.append(w.ueberspringen(s));
      w.setze(redet(von, s.roh.map(r => r.text).join(' '), 'verwirrt'), w.el('p', 'ab-frage', 'Was ist zu scharf? Tippen Sie auf alles, was bewertet, verallgemeinert oder droht.'), teile, p);
      zeigeText();
    }
    function kochen() {
      const q = s.toepfe[nr], e = w.el('div', 'ab-antworten');
      e.append(...mische(q.wege.map((text, i) => ({ text, i }))).map(({ text, i }) => w.knopf('ab-antwort ab-weg', text, () => {
        misslungen(i ? 1 : 0); gericht.push(q.wege[0]); fertig = nr + 2; nr += 1;
        w.setze(kasten(!i, i ? '✗ Das brennt an. Besser so: ' + q.wege[0] + ' ' : '✓ Schmeckt! ', q.darum), steuer(nr < 3 ? 'Nächste Zutat' : 'Servieren', nr < 3 ? kochen : servieren));
        zeigeText();
      })));
      w.setze(w.el('p', 'ab-frage', 'Zutat ' + (nr + 1) + ' von 3: ' + TOEPFE[nr].join('. ')), ...(gericht.length ? [topf()] : []), e, w.ueberspringen(s));
      zeigeText();
    }
    function servieren() {
      const e = w.el('div', 'ab-regler');
      serviert = true; w.ton('fund');
      e.append(...Object.entries(OHREN).map(([k, name]) => w.knopf('ab-stellung ab-ohr-' + k, name, () => {
        const ok = k === s.ohr.was;
        misslungen(ok ? 0 : 1);
        w.setze(kasten(ok, ok ? '✓ Richtig gehört! ' : '✗ Es war das ' + OHREN[s.ohr.was] + '. ', s.ohr.darum), w.el('p', 'ab-auftrag', w.ersetze(s.fertig)), steuer('Zum Ergebnis', () => w.fertig(s, punkte(fehler)), ''));
        zeigeText();
      })));
      w.setze(redet(an, s.ohr.sagt, 'froh'), topf(), w.el('p', 'ab-frage', 'Mit welchem Ohr hat ' + an.name + ' vor allem gehört?'), e, w.ueberspringen(s));
      zeigeText();
    }
    w.modus('spiel');
    anfang();
  };
})();
