// Short sounds for the games (```abenteuer), made by the browser itself (Web Audio): no sound files, nothing is loaded.
// abenteuerTon.spiele(name) plays one, abenteuerTon.an switches them for all games on the page. Nothing is stored. The sounds
// only repeat what the page also shows, so nobody misses anything without them.
(function () {
  'use strict';
  // one tone: [pitch in Hz, start in s, length in s, volume, wave, pitch at the end]; pitch 0 is a soft noise
  const TOENE = {
    schritt: [[0, 0, 0.035, 0.05]],
    tick: [[620, 0, 0.05, 0.1, 'triangle']],
    rede: [[300, 0, 0.05, 0.09, 'triangle'], [350, 0.08, 0.05, 0.09, 'triangle'], [280, 0.16, 0.07, 0.09, 'triangle']],
    handy: [[880, 0, 0.09, 0.09, 'sine'], [1175, 0.12, 0.14, 0.09, 'sine']],
    ja: [[660, 0, 0.08, 0.13, 'triangle'], [880, 0.08, 0.14, 0.13, 'triangle']],
    nein: [[240, 0, 0.12, 0.13, 'triangle'], [190, 0.12, 0.2, 0.13, 'triangle']],
    gut: [[523, 0, 0.12, 0.14, 'triangle'], [659, 0.1, 0.12, 0.14, 'triangle'], [784, 0.2, 0.28, 0.14, 'triangle']],
    geht: [[523, 0, 0.12, 0.12, 'triangle'], [587, 0.12, 0.2, 0.12, 'triangle']],
    aufstieg: [[523, 0, 0.12, 0.14, 'triangle'], [659, 0.1, 0.12, 0.14, 'triangle'], [784, 0.2, 0.12, 0.14, 'triangle'], [1047, 0.3, 0.45, 0.15, 'triangle'], [1319, 0.3, 0.45, 0.06, 'sine']],
    fund: [[988, 0, 0.08, 0.09, 'sine'], [1319, 0.07, 0.08, 0.09, 'sine'], [1760, 0.14, 0.3, 0.08, 'sine']],
    kapitel: [[196, 0, 0.35, 0.13, 'triangle'], [294, 0.16, 0.35, 0.11, 'triangle'], [392, 0.32, 0.6, 0.1, 'triangle']],
    pfiff: [[2350, 0, 0.09, 0.07, 'square'], [2500, 0.08, 0.2, 0.07, 'square']],
    klingel: [[1568, 0, 0.18, 0.08, 'sine'], [1568, 0.2, 0.35, 0.08, 'sine']],
    funke: [[900, 0, 0.16, 0.05, 'sawtooth', 120], [0, 0, 0.12, 0.08]],
    graben: [[0, 0, 0.09, 0.13], [170, 0.07, 0.08, 0.1, 'sine', 90]],
    stempel: [[130, 0, 0.14, 0.3, 'sine', 60], [0, 0, 0.05, 0.12]],
    wurf: [[0, 0, 0.04, 0.12], [0, 0.13, 0.04, 0.1], [0, 0.3, 0.04, 0.09], [0, 0.52, 0.04, 0.07], [0, 0.8, 0.05, 0.06]],
    muenze: [[1760, 0, 0.05, 0.07, 'triangle'], [2093, 0.05, 0.12, 0.06, 'triangle']],
    muenzen: [[1760, 0, 0.05, 0.08, 'triangle'], [2093, 0.06, 0.05, 0.08, 'triangle'], [1568, 0.13, 0.05, 0.08, 'triangle'], [2349, 0.2, 0.22, 0.07, 'triangle']],
    ende: [[392, 0, 0.16, 0.13, 'triangle'], [523, 0.15, 0.16, 0.13, 'triangle'], [659, 0.3, 0.16, 0.13, 'triangle'], [784, 0.45, 0.6, 0.14, 'triangle'], [523, 0.45, 0.6, 0.08, 'sine']],
  };
  const Klang = window.AudioContext || window.webkitAudioContext;
  let kontext = null, schlaf = 0;
  /** Writes one sound into an audio context; hoehe changes the pitch (every person has an own voice). */
  function schreibe(k, name, hoehe) {
    const jetzt = k.currentTime + 0.01;
    TOENE[name].forEach(([ton, ab, dauer, laut, welle, bis]) => {
      const start = jetzt + ab, ende = start + dauer, regler = k.createGain();
      let quelle;
      if (ton) {
        quelle = k.createOscillator();
        quelle.type = welle;
        quelle.frequency.setValueAtTime(ton * hoehe, start);
        if (bis) quelle.frequency.exponentialRampToValueAtTime(bis, ende);
      } else {
        const probe = k.createBuffer(1, Math.ceil(k.sampleRate * dauer), k.sampleRate), werte = probe.getChannelData(0);
        for (let i = 1; i < werte.length; i++) werte[i] = werte[i - 1] * 0.6 + (Math.random() * 2 - 1) * 0.4;
        quelle = k.createBufferSource();
        quelle.buffer = probe;
      }
      regler.gain.setValueAtTime(0.0001, start);
      regler.gain.exponentialRampToValueAtTime(laut, start + 0.008);
      regler.gain.exponentialRampToValueAtTime(0.0001, ende);
      quelle.connect(regler).connect(k.destination);
      quelle.start(start);
      quelle.stop(ende + 0.02);
    });
  }
  window.abenteuerTon = {
    gibtEs: !!Klang,
    an: true,
    namen: Object.keys(TOENE),
    schreibe,
    spiele(name, hoehe = 1) {
      if (!this.an || !Klang || document.hidden) return;
      try {  // a game must go on without sound
        kontext = kontext || new Klang();  // first needed after a click, so the browser allows it
        if (kontext.state !== 'running') kontext.resume();
        schreibe(kontext, name, hoehe);
        clearTimeout(schlaf);  // the audio output sleeps between the sounds: less work and battery
        schlaf = setTimeout(() => kontext.suspend(), 2000);
      } catch (e) { this.an = false; }
    },
  };
})();
