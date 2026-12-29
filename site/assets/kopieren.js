// '::: prompt' and '::: vorlage' boxes (lessons and articles): a button copies the text, so nobody has to type it.
// [Words in square brackets] become gaps to fill in on the page; the same words appear with the same text everywhere in
// the box. What learners type stays on this page: it is neither stored nor sent, only copied. After copying a prompt the
// box shows where to paste it.
(function () {
  const KI = [['Gemini', 'https://gemini.google.com'], ['ChatGPT', 'https://chatgpt.com'], ['Copilot', 'https://copilot.microsoft.com'],
    ['Claude', 'https://claude.ai'], ['Vibe (früher Le Chat)', 'https://chat.mistral.ai'], ['Duck.ai (ohne Konto)', 'https://duck.ai']];
  const DEUTSCH = { uk: 'Ukrainisch', ar: 'Arabisch', fa: 'Persisch', tr: 'Türkisch', bg: 'Bulgarisch', ro: 'Rumänisch', pl: 'Polnisch', ku: 'Kurdisch (Kurmandschi)' };
  const LUECKE = /\[([^\]\n]{1,60})\]/g;

  function luecken(box) {
    const felder = [];
    const texte = [];
    const gang = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    while (gang.nextNode()) if (gang.currentNode.nodeValue.search(LUECKE) >= 0) texte.push(gang.currentNode);
    texte.forEach(knoten => {
      const teile = knoten.nodeValue.split(LUECKE);  // text, gap, text, gap, …
      // an opening quote before the gap and the full stop after it stay on the same line as the gap
      const vorn = [], hinten = [];
      for (let i = 1; i < teile.length; i += 2) {
        teile[i - 1] = teile[i - 1].replace(/[„(]$/, z => { vorn[i] = z; return ''; });
        teile[i + 1] = teile[i + 1].replace(/^[.,:;!?“)]+/, z => { hinten[i] = z; return ''; });
      }
      knoten.replaceWith(...teile.map((t, i) => {
        if (i % 2 === 0) return t;
        const gruppe = document.createElement('span');
        gruppe.className = 'prompt-gruppe';
        const feld = document.createElement('input');
        feld.className = 'prompt-luecke';
        feld.type = 'text';
        feld.placeholder = t;
        feld.autocomplete = 'off';
        feld.maxLength = 200;
        feld.setAttribute('aria-label', 'Lücke: ' + t);
        feld.addEventListener('input', () => {
          felder.forEach(f => { if (f.placeholder === t) { f.value = feld.value; breite(f); } });
        });
        breite(feld);
        felder.push(feld);
        gruppe.append(vorn[i] || '', feld, hinten[i] || '');
        return gruppe;
      }));
    });
    return felder;
  }
  const breite = f => { f.size = Math.max(4, Math.min(34, (f.value || f.placeholder).length + 1)); };

  document.querySelectorAll('.prompt, .vorlage').forEach(box => {
    const muster = box.innerText.trim();
    const felder = luecken(box);
    const text = () => muster.replace(LUECKE, (ganz, name) => {
      const f = felder.find(x => x.placeholder === name);
      return f && f.value.trim() ? f.value.trim() : ganz;
    });
    const knopf = document.createElement('button');
    knopf.type = 'button';
    knopf.className = 'kopieren';
    knopf.textContent = 'Kopieren';
    const danach = document.createElement('p');
    danach.className = 'prompt-danach';
    danach.hidden = true;
    danach.setAttribute('role', 'status');
    const weiter = () => {
      if (!box.classList.contains('prompt')) return;
      const leer = felder.some(f => !f.value.trim());
      danach.textContent = (leer ? 'Kopiert – aber eine Lücke ist noch leer. Die KI fragt dann vielleicht nach. ' : 'Kopiert. ')
        + 'Öffnen Sie jetzt eine KI, fügen Sie den Text ein und senden Sie ihn: ';
      KI.forEach(([name, adresse], i) => {
        const a = document.createElement('a');
        a.href = adresse;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = name;
        danach.append(i ? ' · ' : '', a);
      });
      danach.hidden = false;
    };
    knopf.addEventListener('click', () => {
      const fertig = () => { knopf.textContent = 'Kopiert ✓'; weiter(); setTimeout(() => { knopf.textContent = 'Kopieren'; }, 2000); };
      const vonHand = () => {  // no clipboard: show the finished text, already selected
        const feld = document.createElement('textarea');
        feld.className = 'prompt-hand';
        feld.value = text();
        feld.readOnly = true;
        feld.rows = 6;
        const alt = box.querySelector('.prompt-hand');
        if (alt) alt.remove();
        danach.before(feld);
        feld.focus();
        feld.select();
        knopf.textContent = 'Markiert – jetzt Strg + C';
      };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text()).then(fertig, vonHand); else vonHand();
    });
    // "[meine Sprache]" is known as soon as a help language is chosen (worttipps.js)
    const sprache = () => {
      const wahl = document.getElementById('hilfe-sprache');
      const name = wahl && DEUTSCH[wahl.value];
      if (name) felder.forEach(f => { if (f.placeholder === 'meine Sprache') { f.value = name; breite(f); } });
    };
    document.addEventListener('hilfe-sprache', sprache);
    box.append(danach, knopf);
  });
})();
