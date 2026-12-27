// Directing in a game (```abenteuer, scene with "art: regie"): a silent film. The learner sets the body language of an actor
// (eyes, face, hands, posture, distance, voice), sees it at once in the picture and then films the scene. After each take the
// page explains what the other person understood. The content is checked in build.py; the rules are tested in regie.test.js.
(function () {
  'use strict';
  /** What one can set, and the words on the buttons. build.py reads the same names from its own list (REGIE). */
  const REGLER = {
    blick: ['Blick', { an: 'die Person anschauen', boden: 'auf den Boden schauen', weg: 'zur Seite schauen', starr: 'starren, ohne Pause' }],
    gesicht: ['Gesicht', { laecheln: 'freundlich lächeln', ernst: 'ruhig und ernst', breit: 'sehr breit grinsen', genervt: 'genervt schauen' }],
    haende: ['Hände', { offen: 'ruhig und sichtbar', geben: 'kurz die Hand geben', tasche: 'in den Hosentaschen', arme: 'Arme verschränken', handy: 'am Handy', schulter: 'auf die Schulter klopfen', zeigen: 'mit dem Finger zeigen' }],
    haltung: ['Haltung', { aufrecht: 'aufrecht, Schultern locker', krumm: 'krumm, Schultern hängen', hocke: 'in die Hocke gehen', beugen: 'von oben herabbeugen' }],
    abstand: ['Abstand', { arm: 'eine Armlänge', nah: 'ganz nah', weit: 'fünf Meter' }],
    stimme: ['Stimme', { ruhig: 'ruhig und deutlich', laut: 'laut und schnell', leise: 'ganz leise' }],
  };
  /** Which settings are wrong. regler: [{was, gut}], wahl: {was: option}. */
  const falsch = (regler, wahl) => regler.filter(r => wahl[r.was] !== r.gut).map(r => r.was);
  /** All mistakes of all takes together: one may happen, with more than three it was guessing. */
  const punkte = fehler => (fehler <= 1 ? 2 : fehler <= 3 ? 1 : 0);
  if (typeof module !== 'undefined') { module.exports = { REGLER, falsch, punkte }; return; }

  // ---- the sets, made of cardboard: painted for a picture of b × h game pixels
  const KULISSE = {
    buero(g, b, h, boden) {
      g.fillStyle = '#c9d6df'; g.fillRect(0, 0, b, boden); g.fillStyle = '#b3c3ce'; for (let x = 0; x < b; x += 24) g.fillRect(x, 0, 1, boden);
      g.fillStyle = '#7b5a3c'; g.fillRect(b * 0.36, h * 0.12, h * 0.42, h * 0.32); g.fillStyle = '#9fd0ea'; g.fillRect(b * 0.36 + 3, h * 0.12 + 3, h * 0.42 - 6, h * 0.32 - 6); g.fillStyle = '#7b5a3c'; g.fillRect(b * 0.36 + h * 0.2, h * 0.12, 3, h * 0.32);
      g.fillStyle = '#5b6b86'; for (let i = 0; i < 4; i++) g.fillRect(b * 0.36 + 6 + i * h * 0.1, h * 0.28 - (i % 2) * 7, h * 0.07, h * 0.14 + (i % 2) * 7);
      g.fillStyle = '#c4622d'; g.fillRect(b * 0.9, boden - 14, 12, 14); g.fillStyle = '#4f9a42'; [[-5, -30, 9, 17], [4, -38, 8, 25], [11, -28, 9, 15]].forEach(([x, y, w, hh]) => g.fillRect(b * 0.9 + x, boden + y, w, hh));
      g.fillStyle = '#a58a6a'; g.fillRect(0, boden, b, h);
    },
    laden(g, b, h, boden) {
      g.fillStyle = '#efe2c4'; g.fillRect(0, 0, b, boden);
      const F = ['#c4622d', '#2f7fd6', '#d99a00', '#4f9a42', '#8a5aa8', '#d9486b'];
      for (let r = 0; r < 3; r++) {
        const y = h * 0.16 + r * h * 0.22;
        for (let x = 5, i = r; x < b - 8; x += 13, i++) { const hh = 9 + (i * 7) % 6; g.fillStyle = F[(i * 5 + r) % 6]; g.fillRect(x, y - hh, 9, hh); g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(x + 2, y - hh + 3, 5, 2); }
        g.fillStyle = '#8b5e3c'; g.fillRect(0, y, b, 3);
      }
      g.fillStyle = '#b8a07c'; g.fillRect(0, boden, b, h);
    },
    buehne(g, b, h, boden) {
      g.fillStyle = '#7f1d2e'; g.fillRect(0, 0, b, boden); g.fillStyle = '#9b2a3d'; for (let x = 0; x < b; x += 14) g.fillRect(x, 0, 6, boden);
      g.fillStyle = '#d99a00'; g.fillRect(0, 0, b, 5); for (let x = 0; x < b; x += 10) g.fillRect(x + 2, 5, 6, 3);
      g.fillStyle = 'rgba(255,240,190,0.2)'; g.beginPath(); g.moveTo(b * 0.45, 0); g.lineTo(b * 0.55, 0); g.lineTo(b * 0.95, boden + 6); g.lineTo(b * 0.05, boden + 6); g.fill();
      g.fillStyle = '#a5713f'; g.fillRect(0, boden, b, h); g.fillStyle = '#8a5a30'; for (let x = 0; x < b; x += 20) g.fillRect(x, boden, 1, h);
    },
  };

  /** regie: kulisse, regler [{was, gut, darum, sonst: {option: reason}}], partner (person id), spielt (person id, else the learner), titel (card of the film) */
  window.abenteuerSpiele.regie = (s, w) => {
    const z = w.stand(), wahl = {}, sicher = new Set(), mische = w.kern.mische || (x => x);
    const spieler = s.spielt ? w.person(s.spielt).aussehen : w.held().aussehen, partner = w.person(s.partner).aussehen;
    const reihe = Object.fromEntries(s.regler.map(r => [r.was, mische([r.gut, ...Object.keys(r.sonst)])]));
    let fehler = 0, klappe = 1, film = 0, urteil = '', uhr = 0;
    z.zeilen = [6, 8];
    z.ende = () => clearTimeout(uhr);
    z.eigenesBild = (g, t, b, h) => {
      const boden = Math.round(h * 0.93), k = h * 0.84 / 50, dreht = film > t, ruhig = w.ruhig.matches;
      KULISSE[s.kulisse](g, b, h, boden);
      g.imageSmoothingEnabled = false;
      const stelle = (a, haltung, x, rechts) => {
        const bild = w.bilder.pose(a, haltung), kk = a.klein ? k * 0.68 : k;
        g.fillStyle = 'rgba(20,16,40,0.28)'; g.fillRect(x - 9 * kk, boden - 1, 18 * kk, 3);
        g.save(); g.translate(x, boden + kk); if (!rechts) g.scale(-1, 1);
        g.drawImage(bild, -17 * kk, -52 * kk, bild.width * kk, bild.height * kk); g.restore();
      };
      const wippt = !ruhig && Math.floor(t / 550) % 3 === 0 ? 1 : 0, px = b * 0.74;
      const x = { arm: px - 30 * k, nah: px - 15 * k, weit: Math.max(12 * k, px - 62 * k) }[wahl.abstand || (s.regler.some(r => r.was === 'abstand') ? 'weit' : 'arm')];
      stelle(partner, { blick: 'an', gesicht: urteil === 'gut' ? 'laecheln' : urteil ? 'genervt' : s.mimik || 'ernst', haltung: 'aufrecht', haende: s.regler.some(r => r.gut === 'geben') && wahl.haende === 'geben' && wahl.abstand === 'arm' ? 'geben' : 'offen', wippt: 0 }, px, false);
      stelle(spieler, { ...wahl, wippt }, x, true);
      if (wahl.stimme) {  // the voice as a wave in front of the mouth
        const n = { ruhig: [3, 2, '#2f7fd6'], laut: [7, 5, '#d92d20'], leise: [1, 1, '#8791a8'] }[wahl.stimme];
        g.fillStyle = n[2];
        for (let i = 0; i < n[0] * 3; i++) g.fillRect(x + 9 * k + i * 3, boden - 37 * k + Math.round(Math.sin(i * 1.3 + (ruhig ? 0 : t / 120)) * n[1]), 2, 2);
      }
      if (dreht || urteil) {  // the film itself is black and white
        g.globalCompositeOperation = 'saturation'; g.fillStyle = '#808080'; g.fillRect(0, 0, b, h); g.globalCompositeOperation = 'source-over';
        g.fillStyle = 'rgba(120,90,40,0.12)'; g.fillRect(0, 0, b, h);
        g.fillStyle = '#15131c'; g.fillRect(0, 0, 8, h); g.fillRect(b - 8, 0, 8, h);
        g.fillStyle = '#f3efe2'; const lauf = dreht && !ruhig ? Math.floor(t / 40) % 10 : 0; for (let y = -10; y < h; y += 10) { g.fillRect(2, y + lauf, 4, 5); g.fillRect(b - 6, y + lauf, 4, 5); }
        if (dreht && !ruhig) { g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect((t * 7) % b, 0, 1, h); g.fillStyle = 'rgba(0,0,0,0.5)'; for (let i = 0; i < 5; i++) g.fillRect((t * (i + 3)) % b, (t * (i + 2)) % h, 2, 2); }
      }
    };
    /** On phones the picture stays in view (style.css); the text must start below it, not behind it. */
    const zeigeText = () => {
      w.zeigeAlles();
      const text = w.feld.querySelector('.ab-meldung, .ab-auftrag');
      const verdeckt = w.buehne.getBoundingClientRect().bottom + 8 - (text ? text.getBoundingClientRect().top : Infinity);
      if (getComputedStyle(w.buehne).position === 'sticky' && verdeckt > 0) window.scrollBy({ top: -verdeckt, behavior: 'instant' });
    };
    const los = w.knopf('ab-knopf ab-los', 'Film ab!', dreh);
    function zeige() {
      const gruppen = s.regler.map(r => {
        const box = w.el('div', 'ab-regler'), name = w.el('p', 'ab-reglername', REGLER[r.was][0]);
        box.setAttribute('role', 'group');
        box.setAttribute('aria-label', REGLER[r.was][0]);
        name.append(sicher.has(r.was) ? ' ✓' : '');
        box.append(name, ...reihe[r.was].map(o => {
          const b = w.knopf('ab-stellung', REGLER[r.was][1][o], () => {
            wahl[r.was] = o;
            w.ton('tick');
            box.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
            los.disabled = s.regler.some(x => !wahl[x.was]);
          });
          b.dataset.wahl = r.was + '-' + o;
          b.setAttribute('aria-pressed', wahl[r.was] === o);
          b.disabled = sicher.has(r.was);
          return b;
        }));
        return box;
      });
      los.disabled = s.regler.some(x => !wahl[x.was]);
      const steuer = w.el('p', 'ab-steuer');
      steuer.append(los, w.ueberspringen(s));
      w.setze(w.el('p', 'ab-auftrag', w.ersetze(s.frage)), ...gruppen, steuer);
      zeigeText();
    }
    function dreh() {
      const dauer = w.ruhig.matches ? 0 : 1500;
      film = performance.now() + dauer;
      w.ton('funke');
      w.setze(w.el('p', 'ab-meldung', '🎬 Klappe ' + klappe + '. Und bitte!'));
      w.zeigeBuehne();
      uhr = setTimeout(schau, dauer);
    }
    function schau() {
      const schlecht = falsch(s.regler, wahl);
      fehler += schlecht.length;
      urteil = schlecht.length ? 'schlecht' : 'gut';
      w.ton(schlecht.length ? 'nein' : 'fund');
      const liste = w.el('ul', 'ab-klappenliste');
      s.regler.forEach(r => {
        const ok = !schlecht.includes(r.was), li = w.el('li', ok ? 'gut' : 'falsch');
        if (ok) sicher.add(r.was);
        li.append(w.el('strong', '', (ok ? '✓ ' : '✗ ') + REGLER[r.was][0] + ': ' + REGLER[r.was][1][wahl[r.was]] + '. '), w.ersetze(ok ? r.darum : r.sonst[wahl[r.was]]));
        liste.append(li);
      });
      const steuer = w.el('p', 'ab-steuer'), teile = [];
      if (schlecht.length) {
        teile.push(w.el('p', 'ab-meldung', '✂ Schnitt! Das versteht das Publikum noch falsch.'), liste);
        steuer.append(w.knopf('ab-knopf ab-nochmal', 'Noch einmal drehen', () => {
          schlecht.forEach(was => { reihe[was] = reihe[was].filter(o => o !== wahl[was]); delete wahl[was]; });
          urteil = ''; klappe += 1;
          zeige();
        }), w.ueberspringen(s));
      } else {
        const karte = w.el('div', 'ab-zwischentitel');
        karte.append(...w.ersetze(s.titel).split('\n').map(x => w.el('p', '', x)));
        teile.push(w.el('p', 'ab-meldung', '🎬 Gekauft! Diese Szene kommt in den Film.'), karte, liste);
        steuer.append(w.knopf('ab-knopf', 'Zum Ergebnis', () => w.fertig(s, punkte(fehler))));
      }
      w.setze(...teile, steuer);
      zeigeText();
    }
    w.modus('spiel');
    w.buehne.closest('.abenteuer').dataset.art = 'regie';
    zeige();
  };
})();
