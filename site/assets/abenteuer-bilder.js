// Pictures of the game (```abenteuer): people, portraits, tiles of the map, small things, animals and vehicles.
// Everything is drawn here with rectangles: no image files, no foreign graphics. abenteuer.js runs the game.
(function () {
  'use strict';
  const T = 16;  // one map tile in game pixels
  const flaeche = (b, h) => {
    const c = document.createElement('canvas');
    c.width = b;
    c.height = h;
    return c;
  };

  // ------------------------------------------------------------------ people
  const DUNKEL = '#241c33';
  /** Dark outline around everything already drawn: makes small figures readable on any floor. */
  function umriss(quelle) {
    const c = flaeche(quelle.width, quelle.height), g = c.getContext('2d');
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([x, y]) => g.drawImage(quelle, x, y));
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = DUNKEL;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-over';
    g.drawImage(quelle, 0, 0);
    return c;
  }
  const schatten = (hex, f) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(hex.substr(i, 2), 16) * f)))
    .toString(16).padStart(2, '0')).join('');

  const figurenLager = new Map();
  // ---- creatures and hats of the fairy tale: aussehen may hold wesen (drache, geist, irrlicht, roboter, yeti, papagei, schnecke, ameise, grille, wespe, marienkaefer, muecke, krake, hai, krabbe, storch, eule, besen, kannengeist, zwerg, maulwurf, hase, gans, rechner, fledermaus, monster with farbe, schneemann with farbe = scarf, pinguin), hut (narr = jester's cap with bells, helm, spitz, zipfel, krone, kapitaen, cowboy, pharao, koch), troll
  /** Filled ellipse with hard pixel edges. */
  const oval = (g, cx, cy, rx, ry, f) => { g.fillStyle = f; for (let y = Math.ceil(cy - ry); y <= cy + ry; y++) { const b = rx * Math.sqrt(Math.max(0, 1 - ((y - cy) / ry) ** 2)); g.fillRect(Math.round(cx - b), y, Math.max(1, Math.round(2 * b)), 1); } };
  const WESEN = {
    // an alien in any colour with a big head and eyes on stalks, 20 × 29
    alien: [20, 29, (g, p, schritt, f = '#7ed957') => {
      const d = schatten(f, 0.7);
      p(4, 0, 1, 6, d); p(15, 0, 1, 6, d); [[3, 0], [14, 0]].forEach(([x, y]) => { p(x, y, 3, 3, '#ffffff'); p(x + 1, y + 1, 1, 1, DUNKEL); });
      oval(g, 9.5, 10, 8, 6, f); p(4, 6, 5, 2, 'rgba(255,255,255,0.3)');
      p(5, 8, 4, 5, DUNKEL); p(11, 8, 4, 5, DUNKEL); p(5, 8, 2, 2, '#ffffff'); p(11, 8, 2, 2, '#ffffff'); p(8, 14, 4, 1, d);
      p(6, 16, 8, 8, '#e8edf5'); p(6, 16, 8, 1, '#aeb9cc'); p(9, 18, 2, 2, '#ec6ba6'); p(3, 17, 3, 5, f); p(14, 17, 3, 5, f); p(2, 21, 3, 2, d); p(15, 21, 3, 2, d);
      p(6, 24, 3, 4, f); p(11, 24, 3, 4, f); p(4, 27, 5, 2, d); p(11, 27, 5, 2, d);
    }],
    // a shaggy monster from under the bed in any colour; the colour also decides whether it has one, two or three eyes, 24 × 30
    monster: [24, 30, (g, p, schritt, f = '#4fae5b') => {
      const d = schatten(f, 0.72), n = 1 + parseInt(f.slice(1, 3), 16) % 3;
      p(5, 1, 2, 5, '#f3e6c4'); p(4, 0, 2, 2, '#f3e6c4'); p(17, 1, 2, 5, '#f3e6c4'); p(18, 0, 2, 2, '#f3e6c4');  // horns
      oval(g, 11.5, 14, 9, 11, f); [1, 4, 8, 13, 17, 20].forEach((x, i) => p(x, 12 + (i % 3) * 4, 2, 4, f)); [6, 9, 12, 15].forEach((x, i) => p(x, 3 - (i % 2), 2, 3, f));  // fur in tufts
      p(0, 15, 4, 8, d); p(20, 15, 4, 8, d); [0, 2, 20, 22].forEach(x => p(x, 23, 1, 2, '#ffffff'));  // arms with claws
      p(5, 24, 5, 4, d); p(14, 24, 5, 4, d); p(4, 27, 7, 2, d); p(13, 27, 7, 2, d); [[7, 22], [11, 23], [15, 22]].forEach(([x, y]) => p(x, y, 2, 2, d));
      (n === 1 ? [[8, 6]] : n === 2 ? [[5, 7], [13, 7]] : [[4, 8], [10, 5], [15, 8]]).forEach(([x, y]) => { const b = n === 1 ? 8 : n === 2 ? 6 : 5; p(x, y, b, b, '#ffffff'); p(x + 1, y + 2, b >> 1, b >> 1, DUNKEL); p(x + 1, y + 2, 1, 1, '#ffffff'); });
      p(6, 16, 12, 4, '#5a1f2e'); p(7, 20, 10, 1, '#5a1f2e'); [7, 11, 15].forEach(x => p(x, 16, 2, 2, '#ffffff')); p(10, 19, 5, 2, '#ec6ba6');  // smile
    }],
    // a small bat with big ears and a red bow tie, 30 × 20
    fledermaus: [30, 20, (g, p, schritt) => {
      const [a, d] = ['#5b5270', '#453d57'], y = schritt ? 3 : 0;  // the wings go up and down
      [[0, 4, 5], [5, 2, 8], [9, 4, 7]].forEach(([x, o, h]) => { p(x, o + y, 5, h, d); p(29 - x - 4, o + y, 5, h, d); }); [[1, 9], [6, 10], [10, 11]].forEach(([x, o]) => { p(x, o + y, 2, 2, d); p(28 - x - 1, o + y, 2, 2, d); });
      oval(g, 14.5, 10, 5, 6, a); p(9, 0, 3, 6, a); p(18, 0, 3, 6, a); p(10, 2, 1, 3, '#ec9aa8'); p(19, 2, 1, 3, '#ec9aa8');
      p(11, 7, 3, 3, '#ffffff'); p(16, 7, 3, 3, '#ffffff'); p(12, 8, 2, 2, DUNKEL); p(16, 8, 2, 2, DUNKEL); p(13, 11, 4, 1, DUNKEL); p(13, 12, 1, 1, '#ffffff'); p(16, 12, 1, 1, '#ffffff'); p(12, 14, 2, 2, '#d92d20'); p(16, 14, 2, 2, '#d92d20'); p(14, 14, 2, 1, '#a01c12'); p(12, 17, 1, 2, d); p(17, 17, 1, 2, d);
    }],
    // an enchanted broom with eyes and thin arms, 20 × 38
    // a genie made of steam with a tea towel around his head, 26 × 32
    kannengeist: [26, 32, (g, p) => {
      const [a, d, l] = ['#7fd1cf', '#4a9fa3', '#c9f3ee'];
      oval(g, 13, 18, 9, 7, a); oval(g, 13, 9, 7, 7, a); p(8, 23, 11, 3, a); p(11, 26, 8, 2, a); p(14, 28, 6, 2, d); p(12, 30, 4, 2, d);  // body ends in a tail of steam
      p(1, 14, 5, 5, a); p(0, 11, 4, 4, a); p(20, 14, 5, 5, a); p(22, 11, 4, 4, a); p(9, 14, 3, 6, l); p(6, 20, 14, 1, d);
      p(6, 1, 15, 4, '#ffffff'); p(8, 0, 11, 2, '#ffffff'); [8, 12, 16].forEach(x => p(x, 0, 2, 5, '#d92d20')); p(6, 3, 15, 1, '#d92d20'); p(20, 4, 3, 5, '#ffffff'); p(20, 6, 3, 1, '#d92d20');
      p(8, 7, 3, 4, '#ffffff'); p(15, 7, 3, 4, '#ffffff'); p(8, 8, 2, 2, DUNKEL); p(15, 8, 2, 2, DUNKEL); p(8, 6, 4, 1, d); p(15, 6, 4, 1, d); p(9, 12, 8, 2, '#2c5a5e'); p(10, 12, 6, 1, '#ffffff');
    }],
    // a computer from 1962, as big as a wardrobe: two reels of tape, a green face, a doily and a flower pot on top, 36 × 44
    rechner: [36, 44, (g, p, schritt) => {
      p(14, 0, 6, 4, '#4f9a42'); p(12, 2, 3, 3, '#6cc25c'); p(19, 1, 3, 3, '#6cc25c'); p(16, 0, 2, 2, '#ec6ba6'); p(14, 4, 6, 4, '#c4622d'); p(5, 7, 26, 2, '#ffffff'); for (let x = 5; x < 31; x += 4) p(x, 9, 2, 2, '#ffffff');  // flower, doily
      p(1, 9, 34, 33, '#8fa3b8'); p(5, 8, 26, 2, '#ffffff'); for (let x = 5; x < 31; x += 4) p(x, 10, 2, 1, '#ffffff'); p(1, 9, 1, 33, '#b9c8d8'); p(34, 9, 1, 33, '#647689'); p(1, 41, 34, 1, '#647689'); p(3, 42, 5, 2, '#3a4152'); p(28, 42, 5, 2, '#3a4152');
      [9, 26].forEach(x => { oval(g, x, 17, 5, 5, '#2b3346'); oval(g, x, 17, 3.5, 3.5, '#c9713a'); p(x - 1, 16, 2, 2, '#f3f5f8'); p(x - (schritt ? 3 : 0), 17 - (schritt ? 0 : 3), 1, 1, '#f3f5f8'); }); p(13, 13, 9, 1, '#2b3346');  // reels and tape
      p(5, 24, 18, 11, '#2b3346'); p(6, 25, 16, 9, '#0f3b33'); p(9, 27, 2, 3, '#7cf0c0'); p(16, 27, 2, 3, '#7cf0c0'); p(10, 31, 7, 1, '#7cf0c0'); p(9, 30, 1, 1, '#7cf0c0'); p(17, 30, 1, 1, '#7cf0c0');  // face
      ['#d92d20', '#ffd34d', '#22c55e', '#ffd34d', '#d92d20', '#22c55e'].forEach((f, i) => p(25 + (i % 3) * 3, 25 + Math.floor(i / 3) * 3, 2, 2, f)); p(25, 32, 8, 1, '#2b3346'); p(5, 37, 18, 2, '#2b3346'); p(7, 38, 13, 5, '#fffdf2'); p(8, 40, 9, 1, '#a9b0bf'); p(25, 35, 8, 5, '#d8c49a'); p(26, 36, 6, 1, '#8b7a55'); p(26, 38, 6, 1, '#8b7a55');
    }],
    // a garden gnome with a fishing rod, 20 × 28
    zwerg: [20, 28, (g, p) => {
      p(9, 0, 3, 3, '#d92d20'); p(7, 3, 7, 3, '#d92d20'); p(5, 6, 11, 3, '#d92d20'); p(5, 8, 11, 1, '#a01c12'); p(6, 9, 9, 5, '#f3c6a0'); p(7, 10, 2, 2, DUNKEL); p(12, 10, 2, 2, DUNKEL); p(9, 11, 3, 2, '#e08a70');
      p(5, 13, 11, 6, '#ffffff'); p(7, 19, 7, 2, '#ffffff'); p(9, 14, 3, 1, '#a8505a'); p(4, 17, 2, 6, '#2563eb'); p(15, 17, 2, 6, '#2563eb'); p(5, 19, 2, 5, '#2563eb'); p(14, 19, 2, 5, '#2563eb'); p(7, 21, 7, 3, '#2563eb'); p(5, 23, 11, 1, '#5a3d27'); p(9, 23, 3, 1, '#ffd34d');
      p(6, 24, 4, 2, '#15803d'); p(11, 24, 4, 2, '#15803d'); p(4, 26, 6, 2, '#5a3d27'); p(11, 26, 6, 2, '#5a3d27'); p(2, 6, 1, 17, '#a8703f'); p(2, 22, 3, 2, '#f3c6a0'); p(0, 7, 2, 1, '#a8703f'); p(0, 8, 1, 8, '#c9d0da');
    }],
    // a mole with thick glasses in his heap of earth, 26 × 24
    maulwurf: [26, 24, (g, p) => {
      oval(g, 13, 12, 8, 10, '#3e3a4a'); oval(g, 12, 14, 5, 6, '#57526a'); p(3, 8, 5, 4, '#ec9aa8'); p(2, 9, 2, 2, '#d6697d');  // body, nose
      p(7, 5, 6, 5, '#ffd34d'); p(15, 5, 6, 5, '#ffd34d'); p(8, 6, 4, 3, '#e9f7ff'); p(16, 6, 4, 3, '#e9f7ff'); p(9, 7, 1, 1, DUNKEL); p(17, 7, 1, 1, DUNKEL); p(13, 6, 2, 1, '#ffd34d'); p(8, 12, 6, 1, '#1d1a28');
      p(2, 14, 6, 4, '#ec9aa8'); p(18, 14, 6, 4, '#ec9aa8'); [2, 4, 6].forEach(x => p(x, 18, 1, 1, '#ffffff')); [18, 20, 22].forEach(x => p(x, 18, 1, 1, '#ffffff'));
      p(1, 20, 24, 4, '#6b4327'); p(4, 18, 6, 3, '#7d5236'); p(15, 19, 7, 2, '#7d5236'); p(0, 22, 26, 2, '#56351f'); [[4, 21], [11, 20], [19, 21]].forEach(([x, y]) => p(x, y, 2, 1, '#a9764a'));
    }],
    besen: [20, 38, (g, p) => {
      p(9, 0, 3, 22, '#a8703f'); p(9, 0, 1, 22, '#d39a63'); p(5, 6, 5, 5, '#ffffff'); p(11, 6, 5, 5, '#ffffff'); p(6, 8, 2, 2, DUNKEL); p(12, 8, 2, 2, DUNKEL); p(8, 13, 5, 1, DUNKEL);
      p(2, 17, 7, 2, '#a8703f'); p(1, 14, 2, 4, '#a8703f'); p(12, 17, 6, 2, '#a8703f'); p(17, 18, 2, 4, '#a8703f');
      p(6, 21, 9, 3, '#d92d20'); for (let y = 24; y < 36; y++) { const b = 9 + Math.floor((y - 24) * 0.8); p(10 - Math.floor(b / 2), y, b, 1, y % 3 ? '#e3b85c' : '#c08f36'); } [3, 7, 11, 15].forEach(x => p(x, 30, 1, 7, '#a87500'));
    }],
    // an owl with glasses, the librarian, facing left, 26 × 32
    eule: [26, 32, (g, p) => {
      const [f, h, d, b] = ['#8b5e3c', '#b98a5c', '#5a3d27', '#f0dfc0'];
      oval(g, 13, 20, 10, 10, f); oval(g, 11, 22, 6, 8, b); for (let y = 17; y < 28; y += 3) for (let x = 7 + (y % 2); x < 16; x += 3) p(x, y, 1, 1, h);  // body
      p(20, 14, 4, 12, d); p(21, 12, 2, 3, d); oval(g, 12, 9, 10, 8, f); p(2, 0, 3, 5, d); p(4, 2, 3, 3, f); p(19, 0, 3, 5, d); p(17, 2, 3, 3, f);  // wing, head, ears
      oval(g, 7, 10, 4, 4, b); oval(g, 16, 10, 4, 4, b); p(6, 9, 3, 3, DUNKEL); p(15, 9, 3, 3, DUNKEL); p(6, 9, 1, 1, '#ffffff'); p(15, 9, 1, 1, '#ffffff');
      p(3, 6, 9, 1, '#ffd34d'); p(12, 6, 9, 1, '#ffd34d'); p(11, 9, 1, 2, '#ffd34d'); p(10, 12, 3, 4, '#f2a93b'); p(11, 15, 1, 2, '#c4622d');  // glasses, beak
      p(8, 29, 4, 2, '#f2a93b'); p(14, 29, 4, 2, '#f2a93b');
    }],
    // a round green dragon with reading glasses and a stamp on a chain, facing left, 48 × 44
    drache: [48, 44, (g, p) => {
      const [f, h, d, bauch] = ['#4f9a5b', '#7cc47f', '#357043', '#f0dc9a'];
      oval(g, 37, 14, 9, 8, '#c4622d'); p(29, 9, 4, 12, '#c4622d'); [31, 36, 41].forEach((x, i) => p(x, 6 + i * 2, 1, 14 - i * 2, '#8f431b')); p(44, 13, 3, 3, '#c4622d');  // wing
      p(38, 35, 7, 4, f); p(43, 31, 3, 6, f); p(44, 28, 3, 4, d); p(43, 27, 5, 2, d);  // tail
      oval(g, 27, 30, 13, 11, f); oval(g, 22, 32, 7, 8, bauch); [28, 32, 36].forEach(y => p(16, y, 11, 1, '#d9bd6b'));  // body
      p(15, 39, 9, 3, d); p(28, 39, 9, 3, d); [15, 18, 21, 28, 31, 34].forEach(x => p(x, 41, 2, 1, '#fff3c9'));  // feet
      p(15, 15, 12, 10, f); oval(g, 17, 12, 10, 8, f); oval(g, 8, 15, 7, 4, h); p(2, 13, 1, 1, d); p(5, 12, 1, 1, d); p(3, 17, 11, 1, d); p(5, 18, 1, 1, '#ffffff'); p(9, 18, 1, 1, '#ffffff');  // head
      p(20, 1, 2, 5, '#fff3c9'); p(25, 3, 2, 5, '#fff3c9'); [[26, 9], [28, 14], [29, 19]].forEach(([x, y]) => p(x, y, 3, 3, '#f2a93b'));  // horns, back
      p(9, 7, 6, 6, '#ffffff'); p(17, 7, 6, 6, '#ffffff'); p(10, 9, 2, 3, DUNKEL); p(18, 9, 2, 3, DUNKEL);  // eyes behind glasses
      g.strokeStyle = '#39406b'; g.lineWidth = 1; g.strokeRect(8.5, 6.5, 7, 7); g.strokeRect(16.5, 6.5, 7, 7); p(24, 9, 4, 1, '#39406b');
      p(17, 23, 8, 1, '#ffd34d'); p(19, 24, 4, 3, '#7b4a2a'); p(18, 27, 6, 2, '#d92d20');  // chain with the stamp
      p(11, 27, 5, 3, d); p(10, 28, 2, 2, d);
    }],
    // somebody who has been waiting for his money since 1974, 20 × 28
    geist: [20, 28, (g, p) => {
      oval(g, 9.5, 9, 7, 7, '#e9f1fb'); p(3, 9, 14, 13, '#e9f1fb'); [3, 8, 13].forEach(x => p(x, 22, 4, 3, '#e9f1fb')); p(14, 8, 3, 14, '#c5d6ec');
      p(6, 8, 2, 3, DUNKEL); p(12, 8, 2, 3, DUNKEL); p(8, 13, 4, 2, '#8aa0c0'); p(5, 6, 3, 1, '#8aa0c0'); p(12, 6, 3, 1, '#8aa0c0');
      p(1, 13, 3, 3, '#e9f1fb'); p(0, 15, 3, 5, '#ffffff'); p(0, 16, 2, 1, '#8791a8'); p(0, 18, 2, 1, '#8791a8');
    }],
    // a cheeky blue flame that leads people the wrong way, 20 × 26
    irrlicht: [20, 26, (g, p) => {
      oval(g, 9.5, 15, 7, 8, '#2f7fd6'); p(8, 1, 3, 8, '#2f7fd6'); p(6, 4, 6, 6, '#2f7fd6'); p(13, 5, 2, 6, '#2f7fd6'); oval(g, 9.5, 16, 5, 6, '#7cc8ff'); p(8, 7, 3, 5, '#7cc8ff'); oval(g, 9.5, 18, 3, 3, '#e9f7ff');
      p(5, 13, 3, 4, '#ffffff'); p(11, 13, 3, 4, '#ffffff'); p(5, 14, 2, 2, DUNKEL); p(11, 14, 2, 2, DUNKEL); p(4, 11, 4, 1, DUNKEL); p(11, 10, 4, 1, DUNKEL); p(7, 19, 6, 1, DUNKEL); p(12, 18, 1, 1, DUNKEL);
    }],
    // an old letter robot: paper comes out of his belly, 20 × 28
    roboter: [20, 28, (g, p) => {
      p(9, 0, 2, 4, '#8a93a6'); p(8, 0, 4, 2, '#e5484d');  // antenna
      p(3, 4, 14, 9, '#b9c2d2'); p(3, 4, 14, 1, '#dfe5ee'); p(3, 12, 14, 1, '#8a93a6'); p(5, 6, 4, 4, '#1d2233'); p(11, 6, 4, 4, '#1d2233'); p(6, 7, 2, 2, '#7cf0c0'); p(12, 7, 2, 2, '#7cf0c0'); p(7, 11, 6, 1, '#5b6478');
      p(1, 7, 2, 4, '#d99a2b'); p(17, 7, 2, 4, '#d99a2b'); p(8, 13, 4, 1, '#5b6478');
      p(3, 14, 14, 9, '#d9743b'); p(3, 14, 14, 1, '#f0986a'); p(3, 22, 14, 1, '#a9532a'); p(5, 17, 10, 1, '#3a2430'); p(6, 18, 8, 4, '#ffffff'); p(7, 19, 6, 1, '#8791a8'); p(14, 15, 1, 1, '#ffd34d');
      p(0, 15, 3, 6, '#8a93a6'); p(17, 15, 3, 6, '#8a93a6'); p(0, 21, 3, 2, '#5b6478'); p(17, 21, 3, 2, '#5b6478'); p(5, 23, 3, 3, '#8a93a6'); p(12, 23, 3, 3, '#8a93a6'); p(4, 26, 5, 2, '#3a4152'); p(11, 26, 5, 2, '#3a4152');
    }],
    // a friendly yeti with a scarf, 24 × 32
    yeti: [24, 32, (g, p) => {
      oval(g, 11.5, 21, 9.5, 9, '#e6eef8'); oval(g, 11.5, 9, 8, 8, '#f4f8fd'); p(3, 27, 7, 4, '#e6eef8'); p(14, 27, 7, 4, '#e6eef8'); p(3, 30, 7, 1, '#9fb2cc'); p(14, 30, 7, 1, '#9fb2cc');
      [[4, 2], [9, 0], [15, 1], [18, 5]].forEach(([x, y]) => p(x, y, 2, 3, '#f4f8fd')); [[4, 20], [7, 24], [15, 22], [18, 19], [11, 27]].forEach(([x, y]) => p(x, y, 2, 1, '#b9cbe2'));
      p(6, 6, 12, 7, '#9fc3e6'); p(8, 7, 2, 3, DUNKEL); p(14, 7, 2, 3, DUNKEL); p(8, 7, 1, 1, '#ffffff'); p(14, 7, 1, 1, '#ffffff'); p(11, 10, 2, 1, '#4d6f96'); p(9, 12, 6, 1, '#2f4a6b'); p(10, 12, 1, 2, '#ffffff'); p(13, 12, 1, 2, '#ffffff');
      p(3, 15, 17, 3, '#e5484d'); p(14, 17, 4, 7, '#e5484d'); [4, 9, 14].forEach(x => p(x, 15, 2, 3, '#ffd34d')); p(14, 21, 4, 1, '#ffd34d'); p(0, 18, 4, 8, '#e6eef8'); p(20, 18, 4, 8, '#e6eef8');
    }],
    // a parrot with reading glasses on his perch, facing left, 20 × 30
    papagei: [20, 30, (g, p) => {
      p(9, 21, 2, 8, '#8b5e3c'); p(5, 28, 10, 1, '#6b4a2f'); p(2, 20, 16, 2, '#b07a46'); p(2, 20, 16, 1, '#d8a570');  // perch
      p(12, 17, 3, 9, '#2563eb'); p(14, 18, 2, 6, '#d92d20'); oval(g, 10, 13, 5, 7, '#d92d20'); oval(g, 12.5, 13, 3, 5, '#1c9a57'); p(12, 15, 4, 2, '#ffd34d'); p(12, 17, 3, 1, '#2563eb');  // tail, body, wing
      oval(g, 8, 5, 5, 4.5, '#d92d20'); p(8, 0, 2, 2, '#d92d20'); p(11, 1, 2, 2, '#a01c12'); p(4, 3, 5, 4, '#ffffff'); p(5, 4, 2, 2, DUNKEL); p(1, 4, 3, 3, '#f0c04a'); p(1, 7, 2, 2, '#d99a00');  // head, beak
      g.strokeStyle = '#39406b'; g.lineWidth = 1; g.strokeRect(3.5, 2.5, 5, 5); p(9, 4, 3, 1, '#39406b'); p(7, 19, 2, 2, '#d99a00'); p(11, 19, 2, 2, '#d99a00');
    }],
    // the small people of the meadow. A snail as postman: cap, post horn and saddle bag, facing left, 36 × 26
    schnecke: [36, 26, (g, p) => {
      p(3, 21, 30, 4, '#e8c79a'); p(31, 22, 4, 2, '#e8c79a'); p(3, 24, 31, 1, '#b98f5f'); oval(g, 7, 15, 5, 7, '#e8c79a'); p(4, 4, 2, 6, '#e8c79a'); p(9, 3, 2, 7, '#e8c79a');  // body, neck, stalks
      oval(g, 4.5, 4, 2, 2, '#ffffff'); oval(g, 9.5, 3, 2, 2, '#ffffff'); p(3, 4, 2, 2, DUNKEL); p(8, 3, 2, 2, DUNKEL); p(2, 15, 4, 1, '#8a5a3a'); p(4, 9, 9, 2, '#1f4e9e'); p(6, 7, 7, 3, '#2563eb'); p(9, 8, 2, 1, '#ffd34d');
      oval(g, 22, 13, 9.5, 9.5, '#a8623a'); oval(g, 22, 13, 7, 7, '#c98350'); oval(g, 22.5, 13.5, 4.5, 4.5, '#a8623a'); oval(g, 22.5, 13.5, 2, 2, '#e6ab78');  // shell
      p(13, 17, 9, 6, '#ffd34d'); p(13, 17, 9, 2, '#d99a00'); p(16, 20, 3, 1, '#7a5600'); p(12, 14, 4, 4, '#ffffff'); p(13, 15, 2, 1, '#8791a8');
    }],
    // an ant who works at the counter: glasses, tie and four hands, 22 × 28
    ameise: [22, 28, (g, p) => {
      p(5, 0, 1, 5, '#6b2f1e'); p(15, 0, 1, 5, '#6b2f1e'); p(3, 0, 3, 1, '#6b2f1e'); p(15, 0, 3, 1, '#6b2f1e'); oval(g, 10.5, 8, 6.5, 5.5, '#a24a2c'); p(7, 3, 6, 1, '#c96a45');
      p(5, 6, 5, 5, '#ffffff'); p(11, 6, 5, 5, '#ffffff'); p(6, 8, 2, 2, DUNKEL); p(12, 8, 2, 2, DUNKEL); g.strokeStyle = '#39406b'; g.lineWidth = 1; g.strokeRect(4.5, 5.5, 5, 5); g.strokeRect(11.5, 5.5, 5, 5); p(8, 12, 5, 1, '#5a2416');
      oval(g, 10.5, 16, 3.5, 3, '#a24a2c'); oval(g, 10.5, 22, 5, 5, '#8a3c23'); p(8, 20, 5, 1, '#b85c3a'); p(8, 24, 5, 1, '#6b2f1e'); p(10, 14, 2, 6, '#2563eb');
      p(4, 15, 4, 1, '#6b2f1e'); p(2, 16, 3, 1, '#6b2f1e'); p(14, 15, 4, 1, '#6b2f1e'); p(17, 13, 2, 3, '#6b2f1e'); p(3, 19, 4, 1, '#6b2f1e'); p(15, 19, 4, 1, '#6b2f1e'); p(6, 26, 2, 2, '#6b2f1e'); p(14, 26, 2, 2, '#6b2f1e');
      p(0, 14, 4, 5, '#ffffff'); p(1, 15, 2, 1, '#8791a8'); p(1, 17, 2, 1, '#8791a8');
    }],
    // the Easter bunny with a basket of eggs on his back and a pencil behind his ear, facing left, 26 × 38
    hase: [26, 38, (g, p) => {
      const [f, h, d] = ['#b98a5c', '#dcb58a', '#8b5e3c'];
      p(6, 0, 4, 13, f); p(7, 2, 2, 10, '#f3b6c0'); p(12, 1, 4, 12, f); p(13, 3, 2, 9, '#f3b6c0'); p(15, 0, 4, 3, f);  // ears, one of them bent
      p(17, 19, 8, 10, '#c98f56'); p(16, 17, 10, 3, '#a8703f'); [[17, 13, '#ec6ba6'], [21, 12, '#2563eb'], [23, 15, '#ffd34d'], [19, 15, '#4f9a42']].forEach(([x, y, c]) => { p(x, y, 4, 5, c); p(x, y + 2, 4, 1, '#ffffff'); });  // basket
      oval(g, 11, 26, 6.5, 8, f); oval(g, 9, 27, 4, 6, h); oval(g, 10, 15, 6.5, 5.5, f); oval(g, 7, 18, 4, 3, h);  // body, head
      p(5, 13, 3, 3, '#ffffff'); p(11, 13, 3, 3, '#ffffff'); p(5, 14, 2, 2, DUNKEL); p(11, 14, 2, 2, DUNKEL); p(6, 17, 2, 1, '#d6697d'); p(6, 19, 3, 2, '#ffffff'); p(7, 19, 1, 2, '#c9c2b2'); p(1, 17, 4, 1, d); p(1, 19, 4, 1, d);
      p(6, 21, 9, 2, '#2563eb'); p(8, 23, 2, 4, '#2563eb'); p(3, 24, 4, 3, f); p(14, 25, 3, 5, d); p(4, 34, 6, 3, d); p(12, 34, 6, 3, d); p(20, 30, 4, 4, '#ffffff');  // scarf, paws, tail
    }],
    // a goose in disguise: sunglasses and a woollen scarf, facing left, 28 × 34
    gans: [28, 34, (g, p) => {
      p(13, 28, 2, 4, '#e8762c'); p(19, 28, 2, 4, '#e8762c'); p(10, 32, 6, 2, '#e8762c'); p(17, 32, 6, 2, '#e8762c');
      oval(g, 17, 22, 9, 7, '#ffffff'); p(24, 15, 4, 5, '#ffffff'); p(16, 20, 9, 4, '#dfe6ee'); p(18, 24, 7, 1, '#c5d0dc');  // body, tail, wing
      p(8, 7, 5, 14, '#ffffff'); p(12, 9, 1, 10, '#dfe6ee'); oval(g, 9, 6, 5, 4.5, '#ffffff'); p(0, 6, 5, 3, '#e8762c'); p(1, 8, 4, 1, '#b4481c');  // neck, head, beak
      p(4, 4, 4, 3, '#1b1622'); p(9, 4, 4, 3, '#1b1622'); p(3, 4, 11, 1, '#1b1622'); p(5, 5, 1, 1, '#8fd0ff'); p(10, 5, 1, 1, '#8fd0ff');
      p(6, 13, 9, 4, '#7c3aed'); [7, 11].forEach(x => p(x, 13, 2, 4, '#ffd34d')); p(12, 17, 4, 7, '#7c3aed'); p(12, 21, 4, 1, '#ffd34d');
    }],
    // a cricket with a violin, 24 × 30
    grille: [24, 30, (g, p) => {
      p(5, 0, 1, 6, '#3f7a34'); p(3, 0, 2, 1, '#3f7a34'); p(13, 0, 1, 6, '#3f7a34'); p(14, 0, 3, 1, '#3f7a34'); oval(g, 9, 9, 6, 5, '#7cbf4f'); p(5, 7, 3, 4, '#ffffff'); p(10, 7, 3, 4, '#ffffff'); p(5, 8, 2, 2, DUNKEL); p(10, 8, 2, 2, DUNKEL); p(6, 12, 5, 1, '#3f6b2a');
      p(5, 3, 9, 2, '#5b3a86'); p(7, 1, 5, 3, '#6d47a0');  // beret
      oval(g, 10, 19, 5, 6, '#5fa33a'); p(13, 14, 4, 10, '#4c8a2e'); p(15, 16, 1, 7, '#8fd06a'); p(16, 13, 2, 9, '#5fa33a'); p(18, 12, 2, 8, '#7cbf4f'); p(19, 19, 2, 9, '#4c8a2e'); p(18, 27, 4, 1, '#3f6b2a'); p(6, 24, 2, 5, '#4c8a2e'); p(11, 24, 2, 5, '#4c8a2e'); p(4, 28, 4, 1, '#3f6b2a'); p(10, 28, 4, 1, '#3f6b2a');
      p(1, 15, 8, 4, '#b0622d'); p(0, 14, 4, 6, '#b0622d'); p(6, 14, 3, 6, '#b0622d'); p(8, 16, 7, 1, '#3a2418'); p(3, 16, 4, 1, '#3a2418'); p(5, 10, 1, 13, '#f4ecd6');
    }],
    // a wasp who brings yellow envelopes, 28 × 26
    wespe: [28, 26, (g, p) => {
      oval(g, 17, 5, 8, 4, '#cfe8f5'); oval(g, 13, 7, 5, 4, '#e6f4fb'); p(5, 0, 1, 5, DUNKEL); p(9, 0, 1, 5, DUNKEL); oval(g, 7, 9, 5.5, 5, '#ffd34d'); p(3, 7, 3, 4, '#ffffff'); p(8, 7, 3, 4, '#ffffff'); p(3, 8, 2, 2, DUNKEL); p(8, 8, 2, 2, DUNKEL); p(5, 12, 4, 1, '#7a5600');
      oval(g, 18, 15, 8, 6.5, '#ffd34d'); [13, 17, 21].forEach(x => p(x, 9 + (x === 17 ? 0 : 1), 2, x === 17 ? 13 : 11, '#2b2333')); p(25, 15, 3, 1, '#2b2333'); [12, 16, 20].forEach(x => p(x, 21, 1, 4, DUNKEL));
      p(1, 15, 11, 8, '#ffb800'); p(1, 15, 11, 1, '#ffe08a'); p(3, 17, 2, 1, '#7a5600'); p(5, 18, 3, 1, '#7a5600'); p(8, 17, 2, 1, '#7a5600'); p(6, 20, 4, 1, '#ffffff');
    }],
    // a ladybird who gives advice, 24 × 26
    marienkaefer: [24, 26, (g, p) => {
      p(6, 0, 1, 4, DUNKEL); p(16, 0, 1, 4, DUNKEL); oval(g, 11.5, 7, 6, 5, '#2b2333'); p(7, 5, 4, 4, '#ffffff'); p(13, 5, 4, 4, '#ffffff'); p(8, 6, 2, 2, DUNKEL); p(14, 6, 2, 2, DUNKEL); p(9, 10, 6, 1, '#ff8f7f');
      oval(g, 11.5, 17, 9.5, 7.5, '#d92d20'); p(11, 10, 1, 15, '#7a1a12'); [[5, 13], [16, 13], [3, 18], [18, 18], [7, 21], [14, 21], [10, 11]].forEach(([x, y]) => p(x, y, 3, 3, '#2b2333')); p(5, 11, 4, 1, '#ff8f7f'); p(6, 24, 3, 2, DUNKEL); p(14, 24, 3, 2, DUNKEL);
    }],
    // a mosquito in a good suit, 22 × 30
    muecke: [22, 30, (g, p) => {
      p(7, 0, 8, 4, '#2b2333'); p(5, 4, 12, 1, '#2b2333'); p(7, 3, 8, 1, '#d92d20'); oval(g, 10.5, 9, 4.5, 4, '#8f95a8'); p(7, 7, 3, 3, '#ffffff'); p(12, 7, 3, 3, '#ffffff'); p(7, 8, 2, 2, '#d92d20'); p(12, 8, 2, 2, '#d92d20'); p(1, 11, 7, 1, '#565c6e'); p(0, 12, 2, 1, '#565c6e');
      oval(g, 16.5, 16, 4.5, 6, '#dfe8f5'); oval(g, 10, 18, 4, 5.5, '#39406b'); p(8, 13, 3, 6, '#ffffff'); p(9, 14, 1, 5, '#d92d20'); p(7, 23, 1, 6, '#565c6e'); p(12, 23, 1, 6, '#565c6e'); p(5, 28, 3, 1, '#565c6e'); p(12, 28, 3, 1, '#565c6e'); p(4, 16, 3, 1, '#565c6e'); p(1, 17, 5, 5, '#7b4a2a'); p(2, 16, 3, 1, '#ffd34d');
    }],
  };
  Object.assign(WESEN, {
    // the boss of the restaurant on the sea floor: an octopus with a chef's hat and a spoon in every second arm, 34 × 38
    krake: [34, 38, (g, p) => {
      const [f, d, l] = ['#b0508f', '#873a6d', '#d77fb8'];
      [[1, 26, 5], [6, 29, 4], [11, 30, 4], [16, 31, 4], [21, 30, 4], [26, 27, 5]].forEach(([x, y, b], i) => { p(x, y, b, 37 - y, i % 2 ? d : f); p(x + (i < 3 ? -1 : 2), 35, b, 2, i % 2 ? d : f); [y + 3, y + 6].forEach(q => p(x + 1, q, 2, 1, l)); });
      oval(g, 16, 19, 11.5, 11, f); p(6, 26, 20, 5, f); [[8, 14], [22, 12], [25, 20]].forEach(([x, y]) => p(x, y, 2, 2, l));
      p(9, 15, 7, 8, '#ffffff'); p(18, 15, 7, 8, '#ffffff'); p(10, 18, 3, 4, DUNKEL); p(19, 18, 3, 4, DUNKEL); p(10, 18, 1, 1, '#ffffff'); p(19, 18, 1, 1, '#ffffff'); p(8, 13, 7, 2, d); p(18, 13, 7, 2, d); p(13, 25, 8, 2, '#5a2447'); p(15, 27, 4, 1, '#ff9bc8');
      p(8, 6, 16, 4, '#ffffff'); p(6, 0, 20, 7, '#ffffff'); p(9, 6, 1, 3, '#c9d5e0'); p(15, 6, 1, 3, '#c9d5e0'); p(21, 6, 1, 3, '#c9d5e0'); p(8, 9, 16, 1, '#c9d5e0');
      p(1, 10, 2, 17, '#8791a8'); p(0, 7, 4, 4, '#c9d0da'); p(30, 13, 2, 15, '#b98550'); p(29, 9, 4, 5, '#d8a570');
    }],
    // a shy shark who writes about restaurants, with tie and notebook, 32 × 34
    hai: [32, 34, (g, p) => {
      const [f, d] = ['#6f8fa8', '#4f6d85'];
      p(20, 0, 3, 3, d); p(18, 2, 6, 3, d); p(17, 4, 8, 3, d); p(26, 23, 5, 4, d); p(29, 18, 3, 6, d); p(29, 26, 3, 6, d);  // fins
      oval(g, 16, 18, 11.5, 13, f); oval(g, 12, 21, 7.5, 9.5, '#eef3f7'); p(7, 9, 5, 5, '#ffffff'); p(15, 9, 5, 5, '#ffffff'); p(8, 11, 2, 3, DUNKEL); p(16, 11, 2, 3, DUNKEL); p(6, 8, 4, 1, d); p(17, 8, 4, 1, d);
      p(6, 17, 13, 3, '#7a2e3a'); [6, 9, 12, 15].forEach(x => { p(x, 17, 2, 1, '#ffffff'); p(x + 1, 19, 2, 1, '#ffffff'); }); p(12, 22, 2, 3, '#d92d20'); p(11, 25, 4, 5, '#d92d20');
      p(2, 21, 5, 4, f); p(0, 18, 6, 8, '#ffd34d'); p(1, 20, 4, 1, '#7a5600'); p(1, 22, 3, 1, '#7a5600'); p(24, 20, 3, 6, d); p(10, 31, 5, 3, d); p(18, 31, 5, 3, d); p(4, 14, 1, 3, '#8fd0ff');
    }],
    // a crab as a waiter: he can only walk sideways, bow tie and tray, 34 × 26
    krabbe: [34, 26, (g, p) => {
      const [f, d] = ['#e5583a', '#b03a22'];
      [[4, 19], [8, 21], [22, 21], [26, 19]].forEach(([x, y]) => p(x, y, 3, 25 - y, d)); oval(g, 16, 16, 11, 6.5, f); p(8, 12, 5, 1, '#ff9a7f'); p(12, 5, 1, 6, d); p(20, 5, 1, 6, d);
      p(10, 2, 5, 5, '#ffffff'); p(18, 2, 5, 5, '#ffffff'); p(11, 4, 2, 2, DUNKEL); p(19, 4, 2, 2, DUNKEL); p(13, 15, 8, 1, '#5a1a10'); p(13, 19, 3, 3, DUNKEL); p(18, 19, 3, 3, DUNKEL); p(16, 20, 2, 1, '#ffffff');
      p(27, 11, 3, 5, d); p(27, 5, 6, 6, f); p(29, 5, 2, 3, '#7a2415'); p(3, 11, 3, 5, d); p(1, 8, 6, 4, f); p(0, 6, 10, 2, '#c9d0da'); p(2, 2, 5, 4, '#ffffff'); p(3, 0, 1, 2, '#c9d5e0'); p(5, 0, 1, 2, '#c9d5e0');
    }],
    // a snowman with a hat, carrot and a scarf in any colour, 24 × 34
    schneemann: [24, 34, (g, p, _, f = '#d92d20') => {
      oval(g, 12, 26, 9.5, 7.5, '#ffffff'); oval(g, 12, 17, 7, 6, '#ffffff'); oval(g, 12, 10, 5.5, 5, '#ffffff'); p(5, 30, 14, 2, '#cfe0ec'); p(6, 20, 12, 1, '#dbe8f1');
      p(1, 13, 5, 1, '#7a5230'); p(1, 11, 1, 3, '#7a5230'); p(18, 13, 5, 1, '#7a5230'); p(22, 11, 1, 3, '#7a5230');  // arms
      p(6, 5, 12, 2, '#2b2f3d'); p(8, 0, 8, 5, '#2b2f3d'); p(8, 4, 8, 1, f); p(9, 8, 2, 2, DUNKEL); p(14, 8, 2, 2, DUNKEL); p(12, 10, 2, 2, '#f97316'); p(13, 11, 4, 1, '#f97316');
      p(7, 13, 10, 2, f); p(14, 15, 3, 5, f); p(14, 19, 3, 1, '#ffffff'); p(11, 18, 2, 2, DUNKEL); p(11, 23, 2, 2, DUNKEL); p(11, 27, 2, 2, DUNKEL);
    }],
    // a penguin with a bow tie, 20 × 26
    pinguin: [20, 26, (g, p) => {
      oval(g, 10, 15, 7.5, 9, '#232a3d'); oval(g, 10, 7, 5.5, 5.5, '#232a3d'); oval(g, 10, 17, 5, 7, '#ffffff'); p(6, 6, 3, 4, '#ffffff'); p(11, 6, 3, 4, '#ffffff'); p(7, 7, 1, 2, DUNKEL); p(12, 7, 1, 2, DUNKEL);
      p(8, 9, 4, 2, '#f59e0b'); p(9, 11, 2, 1, '#d97706'); p(1, 12, 2, 8, '#232a3d'); p(17, 12, 2, 8, '#232a3d'); p(7, 13, 2, 2, '#d92d20'); p(11, 13, 2, 2, '#d92d20'); p(9, 13, 2, 1, '#9f1d1d'); p(4, 23, 5, 2, '#f59e0b'); p(11, 23, 5, 2, '#f59e0b');
    }],
    // a stork as a pilot: cap, goggles and a mail bag with papers, facing left, 28 × 38
    storch: [28, 38, (g, p) => {
      p(14, 27, 2, 9, '#e5484d'); p(19, 27, 2, 9, '#e5484d'); p(11, 35, 5, 2, '#c4302f'); p(17, 35, 5, 2, '#c4302f');  // legs
      oval(g, 17, 21, 7.5, 6.5, '#ffffff'); p(20, 16, 6, 4, '#ffffff'); p(20, 19, 7, 6, '#2b2333'); p(23, 24, 4, 3, '#2b2333'); p(18, 18, 5, 4, '#e6eaf0'); p(21, 21, 5, 1, '#5a5066');  // body and black wing tip
      p(11, 10, 5, 11, '#ffffff'); p(15, 12, 1, 8, '#d6dde6'); oval(g, 12.5, 8, 4.5, 4, '#ffffff');  // neck, head
      p(0, 9, 9, 2, '#e5484d'); p(2, 11, 7, 1, '#c4302f'); p(9, 6, 4, 4, '#ffd34d'); p(10, 7, 2, 2, DUNKEL); p(13, 7, 4, 1, '#7a5a3c');  // beak, goggles
      p(8, 2, 9, 3, '#1f4e9e'); p(10, 0, 7, 3, '#2563eb'); p(6, 4, 6, 1, '#1b2a52'); p(12, 2, 2, 2, '#ffd34d');  // cap
      p(9, 18, 8, 7, '#b0622d'); p(9, 18, 8, 2, '#8b4a20'); p(11, 15, 5, 4, '#ffffff'); p(12, 16, 3, 1, '#8791a8'); p(12, 21, 2, 2, '#ffd34d');  // bag
    }],
  });
  function wesen(name, rechts, farbe) {
    const [b, h, zeichne] = WESEN[name], c = flaeche(b, h), g = c.getContext('2d');
    zeichne(g, (x, y, bb, hh, f) => { g.fillStyle = f; g.fillRect(x, y, bb, hh); }, 0, farbe && farbe[0] === '#' ? farbe : undefined);
    if (farbe === 'rosa') { const weiss = flaeche(b, h); weiss.getContext('2d').drawImage(c, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#ffc9dc'; g.fillRect(0, 0, b, h); g.globalCompositeOperation = 'destination-in'; g.drawImage(weiss, 0, 0); }
    const fertig = umriss(c);
    if (!rechts) return fertig;
    const s = flaeche(b, h), sg = s.getContext('2d');
    sg.translate(b, 0); sg.scale(-1, 1); sg.drawImage(fertig, 0, 0);
    return s;
  }
  /** Hats, drawn over the head. p: painter of the figure; big: the portrait. */
  function hutAuf(a, p, gross) {
    if (a.hut === 'helm') {
      if (gross) { p(11, 4, 26, 13, '#aeb6c4'); p(11, 4, 26, 2, '#dfe4ec'); p(9, 14, 30, 4, '#7d8698'); p(9, 17, 5, 16, '#aeb6c4'); p(34, 17, 5, 16, '#aeb6c4'); p(22, 4, 4, 14, '#7d8698'); p(21, 0, 6, 5, '#d92d20'); p(24, 0, 9, 3, '#d92d20'); }
      else { p(2, 0, 12, 6, '#aeb6c4'); p(3, 0, 10, 1, '#dfe4ec'); p(2, 5, 12, 1, '#7d8698'); p(2, 6, 1, 5, '#aeb6c4'); p(13, 6, 1, 5, '#aeb6c4'); p(7, -4, 2, 4, '#d92d20'); p(8, -5, 5, 2, '#d92d20'); }
    } else if (a.hut === 'spitz') {
      if (gross) { p(5, 10, 38, 4, '#5b3a86'); p(13, 5, 22, 6, '#6d47a0'); p(17, 1, 14, 5, '#6d47a0'); p(21, 0, 7, 2, '#5b3a86'); p(13, 8, 22, 3, '#ffd34d'); }
      else { p(0, 3, 16, 2, '#5b3a86'); p(3, 0, 10, 3, '#6d47a0'); p(5, -3, 6, 3, '#6d47a0'); p(7, -6, 3, 3, '#6d47a0'); p(9, -7, 3, 2, '#5b3a86'); p(3, 1, 10, 1, '#ffd34d'); }
    } else if (a.hut === 'kapitaen') {  // hat of a pirate captain
      if (gross) { p(3, 8, 42, 6, '#1f2430'); p(8, 4, 32, 5, '#1f2430'); p(15, 0, 18, 5, '#1f2430'); p(3, 13, 42, 2, '#ffd34d'); p(21, 3, 6, 4, '#ffffff'); p(22, 7, 4, 2, '#ffffff'); p(22, 4, 1, 2, '#1f2430'); p(25, 4, 1, 2, '#1f2430'); }
      else { p(0, 2, 16, 2, '#1f2430'); p(2, 0, 12, 2, '#1f2430'); p(4, -3, 8, 3, '#1f2430'); p(0, 4, 16, 1, '#ffd34d'); p(7, -1, 2, 2, '#ffffff'); }
    } else if (a.hut === 'cowboy') {
      if (gross) { p(3, 10, 42, 4, '#7a4a26'); p(3, 8, 5, 3, '#7a4a26'); p(40, 8, 5, 3, '#7a4a26'); p(13, 2, 22, 9, '#94602f'); p(15, 0, 7, 3, '#94602f'); p(26, 0, 7, 3, '#94602f'); p(13, 8, 22, 2, '#3a2418'); p(22, 7, 4, 4, '#ffd34d'); }
      else { p(-1, 3, 18, 2, '#7a4a26'); p(-1, 2, 2, 1, '#7a4a26'); p(15, 2, 2, 1, '#7a4a26'); p(4, -2, 8, 5, '#94602f'); p(5, -3, 2, 1, '#94602f'); p(9, -3, 2, 1, '#94602f'); p(4, 1, 8, 1, '#3a2418'); p(7, 1, 2, 1, '#ffd34d'); }
    } else if (a.hut === 'zipfel') {  // knitted cap with a bobble, in the colour hutfarbe
      const f = a.hutfarbe || '#d92d20', f2 = schatten(f, 0.78);
      if (gross) { p(10, 9, 28, 5, '#ffffff'); p(12, 4, 24, 6, f); p(18, 1, 19, 4, f); p(12, 8, 24, 1, f2); p(35, 2, 6, 9, f2); p(35, 10, 7, 6, '#ffffff'); }
      else { p(2, 2, 12, 2, '#ffffff'); p(3, -1, 10, 3, f); p(5, -4, 8, 3, f); p(3, 1, 10, 1, f2); p(12, -3, 3, 4, f2); p(13, 1, 3, 3, '#ffffff'); }
    } else if (a.hut === 'pharao') {  // striped cloth of a pharaoh, down to the shoulders, with a small golden snake
      if (gross) { p(10, 3, 28, 9, '#ffd34d'); p(7, 8, 6, 26, '#ffd34d'); p(35, 8, 6, 26, '#ffd34d'); [5, 9].forEach(y => p(10, y, 28, 2, '#2563a8')); [13, 18, 23, 28].forEach(y => { p(7, y, 6, 2, '#2563a8'); p(35, y, 6, 2, '#2563a8'); }); p(22, 1, 4, 8, '#d99a00'); p(23, 2, 2, 2, '#d92d20'); }
      else { p(2, 0, 12, 4, '#ffd34d'); p(1, 2, 2, 11, '#ffd34d'); p(13, 2, 2, 11, '#ffd34d'); p(2, 2, 12, 1, '#2563a8'); [5, 8, 11].forEach(y => { p(1, y, 2, 1, '#2563a8'); p(13, y, 2, 1, '#2563a8'); }); p(7, -2, 2, 4, '#d99a00'); }
    } else if (a.hut === 'narr') {  // jester's cap with bells
      if (gross) { p(11, 8, 26, 6, '#d92d20'); p(24, 8, 13, 6, '#2563eb'); p(6, 3, 12, 7, '#d92d20'); p(3, 7, 5, 8, '#d92d20'); p(30, 3, 12, 7, '#2563eb'); p(40, 7, 5, 8, '#2563eb'); p(19, 1, 10, 8, '#ffd34d'); p(2, 14, 6, 5, '#ffd34d'); p(40, 14, 6, 5, '#ffd34d'); p(21, 0, 6, 3, '#fff3c9'); p(11, 12, 26, 2, '#ffd34d'); }
      else { p(2, 1, 12, 3, '#d92d20'); p(8, 1, 6, 3, '#2563eb'); p(0, -2, 6, 4, '#d92d20'); p(-2, 0, 3, 4, '#d92d20'); p(10, -2, 6, 4, '#2563eb'); p(15, 0, 3, 4, '#2563eb'); p(6, -4, 4, 5, '#ffd34d'); p(-3, 4, 3, 3, '#ffd34d'); p(16, 4, 3, 3, '#ffd34d'); p(7, -6, 2, 2, '#fff3c9'); p(2, 3, 12, 1, '#ffd34d'); }
    } else if (a.hut === 'koch') {  // hat of a cook
      if (gross) { p(12, 6, 24, 7, '#ffffff'); p(9, 0, 30, 7, '#ffffff'); [17, 24, 30].forEach(x => p(x, 3, 1, 7, '#c9d5e0')); p(12, 12, 24, 1, '#c9d5e0'); }
      else { p(3, 0, 10, 3, '#ffffff'); p(2, -5, 12, 5, '#ffffff'); p(5, -3, 1, 4, '#c9d5e0'); p(10, -3, 1, 4, '#c9d5e0'); p(3, 2, 10, 1, '#c9d5e0'); }
    } else if (a.hut === 'krone') {
      if (gross) { p(14, 3, 20, 5, '#ffd34d'); [14, 20, 26, 32].forEach(x => p(x, 0, 3, 4, '#ffd34d')); p(14, 7, 20, 1, '#d99a00'); p(18, 4, 2, 2, '#d92d20'); p(27, 4, 2, 2, '#2563eb'); }
      else { p(4, -2, 8, 3, '#ffd34d'); p(4, -4, 1, 2, '#ffd34d'); p(7, -4, 2, 2, '#ffd34d'); p(11, -4, 1, 2, '#ffd34d'); p(6, -1, 1, 1, '#d92d20'); p(9, -1, 1, 1, '#2563eb'); }
    }
    if (a.troll) {
      const h = a.haut, d = schatten(h, 0.75);
      if (gross) { p(3, 16, 9, 6, h); p(1, 14, 5, 5, h); p(36, 16, 9, 6, h); p(42, 14, 5, 5, h); p(5, 18, 5, 2, d); p(38, 18, 5, 2, d); p(20, 22, 9, 6, d); p(21, 22, 6, 4, schatten(h, 1.15)); p(18, 33, 3, 3, '#fff9e0'); p(28, 33, 3, 3, '#fff9e0'); }
      else { p(0, 6, 3, 3, h); p(-1, 5, 2, 2, h); p(13, 6, 3, 3, h); p(15, 5, 2, 2, h); p(6, 8, 4, 3, d); }
    }
  }

  /** Walking figure, 18 × 26 game pixels (34 high with a hat; creatures have their own size). richtung: unten, oben, links, rechts; schritt: 0 (stands), 1, 2. */
  function figur(a, richtung, schritt) {
    const key = JSON.stringify(a) + richtung + schritt;
    if (figurenLager.has(key)) return figurenLager.get(key);
    if (a.wesen) { figurenLager.set(key, wesen(a.wesen, richtung === 'rechts', a.farbe)); return figurenLager.get(key); }
    const hoch = a.hut ? 8 : 0, c = flaeche(18, 26 + hoch), g = c.getContext('2d');
    const p = (x, y, b, h, f) => { g.fillStyle = f; g.fillRect(x + 1, y + 1 + hoch, b, h); };
    const haut2 = schatten(a.haut, 0.86), hemd2 = schatten(a.hemd, 0.8), haar2 = schatten(a.haar, 0.78);
    const seite = richtung === 'links' || richtung === 'rechts';
    const l = schritt === 1 ? 1 : 0, r = schritt === 2 ? 1 : 0;
    if (a.umhang && richtung !== 'oben') { if (seite) { p(10, 12, 5, 9, a.umhang); p(12, 13, 3 + l, 9, schatten(a.umhang, 0.8)); } else { p(1, 12, 14, 10, a.umhang); p(1, 20, 14, 2, schatten(a.umhang, 0.8)); } }  // cape
    // legs and shoes
    if (seite) {
      p(5 - l + r, 19, 3, 4, a.hose);
      p(8 + l - r, 19, 3, 4, schatten(a.hose, 0.85));
      p(5 - l + r, 22, 4, 1, DUNKEL);
      p(8 + l - r, 22, 4, 1, DUNKEL);
    } else {
      p(4, 19, 3, 4 - l, a.hose);
      p(9, 19, 3, 4 - r, a.hose);
      p(4, 22 - l, 3, 1, DUNKEL);
      p(9, 22 - r, 3, 1, DUNKEL);
    }
    // body and arms
    if (seite) {
      p(4, 12, 8, 8, a.hemd);
      p(4, 18, 8, 2, hemd2);
      p(6 + l - r, 13, 3, 5, hemd2);
      p(6 + l - r, 18, 3, 1, a.haut);
    } else {
      p(3, 12, 10, 8, a.hemd);
      p(3, 18, 10, 2, hemd2);
      p(2, 13, 2, 4 + r, hemd2);
      p(12, 13, 2, 4 + l, hemd2);
      p(2, 17 + r, 2, 1, a.haut);
      p(12, 17 + l, 2, 1, a.haut);
      if (richtung === 'unten' && a.jacke) { p(7, 12, 2, 7, '#f4f4f8'); p(7, 13, 2, 3, a.jacke); }
    }
    if (a.umhang && richtung === 'oben') { p(2, 12, 12, 10, a.umhang); p(5, 13, 1, 9, schatten(a.umhang, 0.8)); p(10, 13, 1, 9, schatten(a.umhang, 0.8)); }
    // head
    p(3, 3, 10, 9, a.haut);
    p(4, 12, 8, 1, haut2);
    if (a.maske && richtung !== 'oben') p(3, 6, seite ? 8 : 10, 3, a.maske);
    if (a.schal) { p(4, 11, 8, 2, a.schal); if (richtung !== 'oben') p(seite ? 9 : 10, 13, 2, 4, schatten(a.schal, 0.85)); }  // a scarf
    const auge = (x) => { p(x, 7, 1, 2, DUNKEL); };
    if (richtung === 'unten') {
      auge(5); auge(10);
      p(7, 10, 2, 1, schatten(a.haut, 0.7));
      if (a.brille) { p(4, 7, 3, 1, '#39406b'); p(9, 7, 3, 1, '#39406b'); p(7, 7, 2, 1, '#39406b'); auge(5); auge(10); }
      if (a.bart) { p(3, 9, 10, 3, a.haar); p(6, 9, 4, 1, a.haut); p(7, 10, 2, 1, haut2); }
    } else if (seite) {
      auge(5);
      p(3, 10, 2, 1, schatten(a.haut, 0.7));
      if (a.brille) { p(4, 7, 3, 1, '#39406b'); p(7, 7, 5, 1, '#39406b'); auge(5); }
      if (a.bart) { p(3, 10, 7, 2, a.haar); }
    }
    // hair
    const oben = richtung === 'oben';
    if (a.frisur === 'tuch') {
      p(3, 1, 10, 3, a.haar);
      p(2, 2, 2, 11, a.haar);
      p(12, 2, 2, 11, a.haar);
      p(3, 11, 10, 3, a.haar);
      p(3, 13, 10, 1, haar2);
      if (oben) { p(3, 1, 10, 13, a.haar); p(3, 10, 10, 1, haar2); }
      if (seite) { p(8, 2, 6, 11, a.haar); p(9, 6, 1, 6, haar2); }
    } else if (a.frisur === 'glatze') {
      p(4, 2, 8, 1, a.haut);
      p(2, 6, 1, 4, a.haar);
      p(13, 6, 1, 4, a.haar);
      if (oben) p(3, 7, 10, 4, a.haar);
      if (seite) p(9, 6, 4, 4, a.haar);
    } else {
      p(3, 1, 10, 4, a.haar);
      p(2, 2, 1, 5, a.haar);
      p(13, 2, 1, 5, a.haar);
      p(4, 1, 5, 1, schatten(a.haar, 1.25));
      if (richtung === 'unten') { p(3, 4, 4, 1, a.haar); p(11, 4, 2, 2, a.haar); }
      if (oben) p(3, 1, 10, 10, a.haar);
      if (seite) { p(8, 2, 6, 6, a.haar); p(4, 4, 3, 1, a.haar); }
      if (a.frisur === 'lang') {
        p(2, 4, 2, 10, a.haar);
        p(12, 4, 2, 10, a.haar);
        if (oben) { p(2, 4, 12, 11, a.haar); p(5, 8, 1, 6, haar2); p(10, 8, 1, 6, haar2); }
        if (seite) { p(9, 4, 5, 10, a.haar); p(10, 8, 1, 6, haar2); }
      }
      if (a.frisur === 'dutt') { p(6, -1, 4, 3, a.haar); p(7, -1, 2, 1, schatten(a.haar, 1.25)); }
      if (a.frisur === 'locken') { p(1, 3, 2, 5, a.haar); p(13, 3, 2, 5, a.haar); p(4, 0, 3, 1, a.haar); p(9, 0, 3, 1, a.haar); }
    }
    hutAuf(a, p, false);
    let fertig = umriss(c);
    if (richtung === 'rechts') {  // drawn facing left; mirror it
      const s = flaeche(18, 26 + hoch), sg = s.getContext('2d');
      sg.translate(18, 0);
      sg.scale(-1, 1);
      sg.drawImage(fertig, 0, 0);
      fertig = s;
    }
    figurenLager.set(key, fertig);
    return fertig;
  }

  /** Portrait for the dialogue, 48 × 48. miene: neutral, froh, verwirrt. */
  function portrait(a, miene) {
    const c = flaeche(48, 48), g = c.getContext('2d');
    const p = (x, y, b, h, f) => { g.fillStyle = f; g.fillRect(x, y, b, h); };
    if (a.wesen) {  // the head of a creature, enlarged
      const bild = wesen(a.wesen, false, a.farbe), k = a.wesen === 'drache' ? 1.6 : Math.min(1.7, 47 / bild.width);
      g.imageSmoothingEnabled = false;
      g.drawImage(bild, a.wesen === 'drache' ? 0 : 24 - bild.width * k / 2, a.wesen === 'drache' ? 0 : 2 + (miene === 'froh' ? 0 : 1), bild.width * k, bild.height * k);
      return c;
    }
    const haut2 = schatten(a.haut, 0.86), haut3 = schatten(a.haut, 0.7), haar2 = schatten(a.haar, 0.78), haar3 = schatten(a.haar, 1.3);
    if (a.frisur === 'lang') { p(9, 12, 30, 32, haar2); }
    if (a.frisur === 'locken') { p(6, 9, 36, 22, haar2); p(8, 6, 32, 28, haar2); }
    if (a.umhang) { p(3, 38, 42, 10, a.umhang); p(3, 38, 42, 2, schatten(a.umhang, 1.2)); }
    p(7, 40, 34, 8, a.hemd); p(10, 38, 28, 3, a.hemd); p(7, 45, 34, 3, schatten(a.hemd, 0.85));
    p(20, 33, 8, 7, haut2);
    if (a.jacke) { p(20, 39, 8, 9, '#f4f4f8'); p(23, 40, 3, 8, a.jacke); }
    p(13, 11, 22, 23, a.haut); p(12, 14, 24, 16, a.haut); p(15, 34, 18, 2, a.haut); p(17, 35, 14, 1, haut2);
    if (a.frisur !== 'tuch') { p(10, 20, 2, 6, haut2); p(36, 20, 2, 6, haut2); }
    if (a.maske) p(12, 17, 24, 9, a.maske);
    if (a.schal) { p(13, 35, 22, 6, a.schal); p(13, 39, 22, 2, schatten(a.schal, 0.8)); p(28, 40, 6, 8, schatten(a.schal, 0.9)); }
    const y = 20;
    [17, 27].forEach((x, i) => {
      p(x, y, 5, 4, '#ffffff');
      p(x + 2, y, 2, 4, DUNKEL);
      p(x + 2, y, 1, 1, '#ffffff');
      if (miene === 'froh') p(x, y + 3, 5, 1, haut2);
      p(x, miene === 'verwirrt' && i ? 14 : miene === 'verwirrt' ? 17 : 16, 5, 1, a.frisur === 'tuch' ? '#4a3527' : haar2);
    });
    p(23, 24, 2, 3, haut3);
    p(14, 26, 3, 2, schatten(a.haut, 0.93)); p(31, 26, 3, 2, schatten(a.haut, 0.93));
    if (a.bart) { p(13, 26, 3, 7, a.haar); p(32, 26, 3, 7, a.haar); p(14, 30, 20, 6, a.haar); p(18, 27, 12, 2, a.haar); }
    if (miene === 'froh') { p(19, 29, 10, 1, '#7a2e3a'); p(20, 30, 8, 2, '#ffffff'); p(21, 32, 6, 1, '#7a2e3a'); }
    else if (miene === 'verwirrt') { p(22, 30, 4, 3, '#7a2e3a'); }
    else { p(20, 30, 8, 1, '#7a2e3a'); p(28, 29, 1, 1, '#7a2e3a'); }
    if (a.brille) {
      g.strokeStyle = '#39406b';
      g.strokeRect(15.5, 18.5, 8, 7);
      g.strokeRect(25.5, 18.5, 8, 7);
      p(23, 21, 3, 1, '#39406b');
    }
    if (a.frisur === 'tuch') {
      p(11, 5, 26, 8, a.haar); p(9, 8, 5, 30, a.haar); p(34, 8, 5, 30, a.haar); p(13, 34, 22, 6, a.haar); p(11, 38, 26, 5, a.haar);
      p(14, 5, 14, 1, haar3); p(13, 12, 22, 1, haar2); p(12, 40, 24, 1, haar2); p(13, 13, 1, 20, haar2); p(34, 13, 1, 20, haar2);
    } else if (a.frisur === 'glatze') {
      p(15, 9, 18, 2, a.haut); p(18, 9, 8, 1, schatten(a.haut, 1.12)); p(10, 16, 3, 8, a.haar); p(35, 16, 3, 8, a.haar);
    } else {
      p(13, 6, 22, 7, a.haar); p(11, 9, 4, 11, a.haar); p(33, 9, 4, 11, a.haar); p(15, 6, 11, 1, haar3); p(17, 8, 7, 1, haar3);
      p(13, 13, 11, 2, a.haar); p(29, 13, 6, 1, a.haar);
      if (a.frisur === 'lang') { p(9, 14, 5, 28, a.haar); p(34, 14, 5, 28, a.haar); p(11, 20, 1, 20, haar2); p(36, 20, 1, 20, haar2); }
      if (a.frisur === 'dutt') { p(18, 0, 12, 7, a.haar); p(20, 0, 6, 1, haar3); p(18, 6, 12, 1, haar2); }
      if (a.frisur === 'locken') { p(8, 8, 6, 6, a.haar); p(34, 8, 6, 6, a.haar); p(14, 3, 8, 5, a.haar); p(25, 3, 9, 5, a.haar); p(7, 16, 5, 7, a.haar); p(36, 16, 5, 7, a.haar); }
    }
    hutAuf(a, p, true);
    return umriss(c);
  }

  /** The two "people" that are things: the phone at the bus stop. */
  function handyBild() {
    const c = flaeche(48, 48), g = c.getContext('2d');
    const p = (x, y, b, h, f) => { g.fillStyle = f; g.fillRect(x, y, b, h); };
    p(14, 3, 20, 42, '#2f3550'); p(16, 7, 16, 32, '#dff1ff'); p(21, 41, 6, 2, '#6b7391'); p(20, 4, 8, 1, '#6b7391');
    p(18, 10, 12, 6, '#ffffff'); p(19, 12, 8, 1, '#d92d20'); p(19, 14, 10, 1, '#8a94ad');
    p(18, 19, 12, 9, '#f6c445'); p(19, 21, 4, 3, '#dff1ff'); p(25, 21, 4, 3, '#dff1ff'); p(20, 27, 2, 2, DUNKEL); p(26, 27, 2, 2, DUNKEL);
    p(18, 32, 12, 4, '#15803d');
    return umriss(c);
  }

  // ------------------------------------------------------------------ the world
  const zufall = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };

  const WAND = 'WFUwTNxldI!°';  // tiles drawn as the front of a wall inside
  const AUSSEN = 'gpshvao9()';   // floors outdoors
  const JAHR = {  // grass (floor, light, dark) and trees (dark, middle, light) in each season
    winter: { gras: ['#eef3f8', '#ffffff', '#c3d3e2'], baum: ['#3f7a34', '#4f9a42', '#6cc25c'] },
    fruehling: { gras: ['#93c973', '#b4e08f', '#73ad58'], baum: ['#e58fb4', '#f4b3cd', '#ffdce9'] },
    sommer: { gras: ['#79b45f', '#8fc873', '#5f9a4a'], baum: ['#3f7a34', '#4f9a42', '#6cc25c'] },
    herbst: { gras: ['#a9a653', '#c4bd69', '#8c873d'], baum: ['#b4481c', '#d9741f', '#f2a93b'] },
    meer: { gras: ['#d9c79a', '#ecdfb8', '#bfa974'], baum: ['#c8407a', '#ec6ba6', '#ff9bc8'] },
    wueste: { gras: ['#e3b778', '#f0cd97', '#c99a58'], baum: ['#8a7a3a', '#a39247', '#c2b063'] },
  };

  /** Draws every tile of a place once into one big picture. ort: karte (rows of characters, see KACHELN in build.py),
   *  jahreszeit, licht, farben (mauer, wand, boden, fassade). */
  function maleWelt(ort) {
    const karte = ort.karte, h = karte.length, b = karte[0].length, farben = ort.farben || {};
    const schnee = ort.jahreszeit === 'winter', jahr = JAHR[ort.jahreszeit] || JAHR.sommer;
    const hell = ort.licht === 'abend' || ort.licht === 'nacht';  // light in the windows
    const mauer = farben.mauer || '#3a3357', holz = farben.boden || '#d6a873', ziegel = farben.fassade || '#b5674d';
    const c = flaeche(b * T, h * T), g = c.getContext('2d');
    const an = (x, y) => (karte[y] || '')[x] || '#';
    const boden = (x, y) => {  // which floor lies under an object: the floor of the nearest free neighbour
      const z = an(x, y);
      if (('.,:_*' + AUSSEN).includes(z)) return z;
      if (z === 'D') return '.';
      if (z === '4') return 'o';
      for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0], [0, 2]]) {
        const n = an(x + dx, y + dy);
        if (('.,:_*' + AUSSEN).includes(n)) return n;
      }
      return '.';
    };
    for (let y = 0; y < h; y++) {
      const breit = [];  // things wider than a tile come after their row, or the ground of the next tile cuts them off
      for (let x = 0; x < b; x++) {
        const X = x * T, Y = y * T, z = an(x, y);
        const p = (px, py, pb, ph, f) => { g.fillStyle = f; g.fillRect(X + px, Y + py, pb, ph); };
        if (z === '#') {
          p(0, 0, 16, 16, mauer);
          p(0, 0, 16, 1, schatten(mauer, 1.28));
          continue;
        }
        if (farben.dach && 'XEf'.includes(z)) {  // a striped tent (roof and walls)
          p(0, 0, 16, 16, '#f3e4c4'); p(0, 0, 8, 16, farben.dach);
          if (z === 'X') { p(7, 0, 1, 16, schatten(farben.dach, 0.8)); if (an(x, y - 1) !== 'X') p(0, 0, 16, 2, '#ffd34d'); }
          else { if (an(x, y - 1) === 'X') { p(0, 0, 16, 2, 'rgba(36,28,51,0.35)'); p(1, 2, 6, 2, '#ffd34d'); p(9, 2, 6, 2, '#ffd34d'); } p(0, 14, 16, 2, 'rgba(36,28,51,0.25)'); }
          if (z === 'f') { p(4, 5, 8, 7, '#3b2140'); p(5, 6, 6, 5, '#ffe9a8'); }
          continue;
        }
        if (z === 'X') {  // roof
          p(0, 0, 16, 16, '#5b4a5e');
          for (let i = 0; i < 4; i++) { p(0, i * 4 + 3, 16, 1, '#453748'); p((i % 2) * 4 + 1, i * 4, 1, 3, '#453748'); p((i % 2) * 4 + 9, i * 4, 1, 3, '#453748'); }
          if (schnee) { p(0, 0, 16, 11, '#f4f8fc'); p(0, 11, 5, 2, '#f4f8fc'); p(8, 11, 6, 1, '#f4f8fc'); p(0, 9, 16, 1, '#dbe6f0'); }
          continue;
        }
        const neben = (an(x - 1, y) + an(x + 1, y) + an(x - 2, y) + an(x + 2, y));
        if ('EfZ'.includes(z) || (z === 'd' && /[EfZ]/.test(neben))) {  // the front of a building, seen from outside
          p(0, 0, 16, 16, ziegel);
          for (let i = 0; i < 4; i++) { p(0, i * 4 + 3, 16, 1, schatten(ziegel, 0.84)); p((i % 2) * 5 + 2, i * 4, 1, 3, schatten(ziegel, 0.84)); p((i % 2) * 5 + 10, i * 4, 1, 3, schatten(ziegel, 0.84)); }
          p(0, 14, 16, 2, schatten(ziegel, 0.62));
          if (z === 'f') {
            p(2, 1, 12, 12, '#f3efe6'); p(3, 2, 10, 9, hell ? '#ffdf80' : '#8fbcd8'); p(7, 2, 2, 9, '#f3efe6'); p(3, 6, 10, 1, '#f3efe6');
            if (!hell) { p(4, 3, 2, 1, '#d8edf8'); p(10, 3, 2, 1, '#d8edf8'); }
            if (schnee) p(1, 12, 14, 2, '#ffffff'); else p(1, 12, 14, 1, '#d8d0c0');
          } else if (z === 'Z') {
            p(3, 0, 10, 16, '#d8d0c0'); p(4, 1, 8, 13, '#f3efe6'); p(6, 1, 1, 13, '#d8d0c0'); p(9, 1, 1, 13, '#d8d0c0'); p(2, 14, 12, 2, '#c2b8a5');
          } else if (z === 'd') {
            p(1, 0, 14, 16, '#f3efe6'); p(2, 1, 12, 15, '#2f6b4f'); p(4, 2, 8, 6, hell ? '#ffdf80' : '#9cc4dd'); p(3, 10, 10, 1, '#24543e'); p(an(x - 1, y) === 'd' ? 3 : 11, 9, 1, 3, '#ffd34d');
          }
          continue;
        }
        if ('%?!'.includes(z)) {  // Stone Age: a cliff, the mouth of a cave, a wall inside the cave with paintings
          const fels = z === '!' ? farben.wand || '#8a7460' : farben.fels || '#9a8d7c', oben = !'%?!'.includes(an(x, y - 1)), unten = !'%?!'.includes(an(x, y + 1));
          p(0, 0, 16, 16, fels);
          for (let i = 0; i < 4; i++) { const a = Math.floor(zufall(x * 3 + i, y * 5) * 11), c2 = Math.floor(zufall(y * 3 + i, x * 7) * 13); p(a, c2, 5, 2, schatten(fels, i % 2 ? 1.12 : 0.88)); p(a + 1, c2 + 2, 4, 1, schatten(fels, 0.78)); }
          if (oben && z !== '!') { p(0, 0, 16, 3, schatten(fels, 1.25)); p(Math.floor(zufall(x, y) * 8), -3, 7, 3, schatten(fels, 1.18)); }
          if (unten) { p(0, 13, 16, 3, schatten(fels, 0.62)); p(Math.floor(zufall(y, x) * 9), 11, 6, 2, schatten(fels, 0.75)); }
          if (z === '?') { const li = an(x - 1, y) !== '?', re = an(x + 1, y) !== '?'; p(li ? 3 : 0, oben || an(x, y - 1) !== '?' ? 4 : 0, 16 - (li ? 3 : 0) - (re ? 3 : 0), 16, '#2a1f1c'); if (an(x, y - 1) !== '?') p(li ? 5 : 0, 2, 16 - (li ? 5 : 0) - (re ? 5 : 0), 3, '#2a1f1c'); p(li ? 3 : 0, 13, 16 - (li ? 3 : 0) - (re ? 3 : 0), 3, '#4a382f'); }
          if (z === '!') {
            const rot = '#7a2e1a', bild = [0, 3, 1, 3, 2, 2, 3][(x + y * 3) % 7];
            if (bild === 0) { p(4, 5, 5, 4, rot); [4, 6, 8].forEach((dx, i) => p(dx, 2 + i % 2, 1, 4, rot)); p(10, 6, 2, 1, rot); }  // hand
            else if (bild === 1) { p(3, 4, 9, 5, rot); p(1, 5, 3, 3, rot); p(0, 8, 1, 3, rot); p(1, 10, 2, 1, '#e9dcc0'); [4, 7, 10].forEach(dx => p(dx, 9, 2, 3, rot)); }  // mammoth
            else if (bild === 2) { p(4, 6, 7, 3, rot); p(2, 4, 3, 2, rot); p(1, 1, 1, 3, rot); p(4, 1, 1, 3, rot); p(4, 9, 1, 3, rot); p(10, 9, 1, 3, rot); }  // deer
          }
          continue;
        }
        if (WAND.includes(z)) {
          const innen = farben.wand || (an(x, y + 1) !== '.' ? '#d9e2ea' : '#efe3cf');
          p(0, 0, 16, 16, innen);
          p(0, 0, 16, 1, '#ffffff');
          p(0, 13, 16, 3, schatten(innen, 0.72));
          p(0, 12, 16, 1, schatten(innen, 0.88));
          if (z === 'F') {
            p(2, 1, 12, 10, '#7a5a3c'); p(3, 2, 10, 8, ort.licht === 'nacht' ? '#232a55' : '#9cc4dd'); p(3, 7, 10, 3, ort.licht === 'nacht' ? '#1b2146' : '#7fa9c4'); p(7, 2, 1, 8, '#7a5a3c'); p(4, 3, 2, 1, '#d8edf8'); p(9, 4, 3, 1, '#d8edf8');
          } else if (z === 'U') {
            p(4, 1, 8, 9, DUNKEL); p(5, 2, 6, 7, '#ffffff'); p(8, 3, 1, 3, DUNKEL); p(8, 5, 2, 1, '#d92d20');
          } else if (z === 'w' && farben.leinwand) {  // the screen of a cinema; the film is over
            let nr = 0; while (an(x - 1 - nr, y) === 'w') nr++;
            p(0, 0, 16, 14, '#1b1622'); p(nr ? 0 : 2, 1, an(x + 1, y) === 'w' ? 16 : 14, 12, '#ece8da');
            const E = [[0, 0, 1, 7], [1, 0, 3, 1], [1, 3, 2, 1], [1, 6, 3, 1]], buchstabe = [E, [[0, 0, 1, 7], [4, 0, 1, 7], [1, 1, 1, 2], [2, 3, 1, 1], [3, 4, 1, 2]], [[0, 0, 1, 7], [1, 0, 2, 1], [1, 6, 2, 1], [3, 1, 1, 5]], E][nr - 2];
            if (buchstabe) buchstabe.forEach(([dx, dy, bb, hh]) => p(6 + dx, 4 + dy, bb, hh, '#1b1622'));
          } else if (z === 'w') {
            p(0, 1, 16, 10, '#8791a8'); p(0, 2, 16, 8, '#ffffff');
            if (an(x - 1, y) !== 'w') { p(0, 1, 1, 10, '#8791a8'); p(3, 4, 9, 1, '#2563eb'); p(3, 6, 6, 1, '#2563eb'); p(3, 8, 8, 1, '#a3a9ba'); }
            else { p(3, 8, 2, 1, '#15803d'); p(5, 6, 2, 3, '#15803d'); p(8, 4, 2, 5, '#15803d'); p(11, 3, 2, 6, '#d99a00'); }
          } else if (z === 'T') {
            p(0, 1, 16, 11, '#7a5a3c'); p(0, 2, 16, 8, '#2f6b4f');
            if (an(x - 1, y) !== 'T') { p(0, 1, 1, 11, '#7a5a3c'); p(3, 4, 1, 4, '#ffffff'); p(2, 5, 1, 1, '#ffffff'); p(6, 5, 3, 1, '#cfe8da'); p(6, 7, 3, 1, '#cfe8da'); p(11, 4, 3, 1, '#ffd34d'); p(11, 6, 2, 1, '#ffd34d'); }
            else {
              if (an(x + 1, y) !== 'T') p(15, 1, 1, 11, '#7a5a3c');
              if (x % 2) { p(2, 4, 8, 1, '#cfe8da'); p(2, 6, 6, 1, '#cfe8da'); p(3, 10, 3, 1, '#ffffff'); p(8, 10, 2, 1, '#ff8f7f'); }
              else { p(3, 3, 1, 5, '#ffd34d'); p(3, 7, 9, 1, '#ffd34d'); p(5, 5, 2, 1, '#ffd34d'); p(7, 4, 2, 1, '#ffd34d'); p(9, 3, 2, 1, '#ffd34d'); }
            }
          } else if (z === 'N') {  // cork board with notices
            p(0, 1, 16, 11, '#7a5a3c'); p(1, 2, 14, 9, '#c99a62'); p(2, 3, 4, 5, '#ffffff'); p(3, 4, 2, 1, '#8791a8'); p(3, 6, 2, 1, '#8791a8'); p(7, 3, 4, 3, '#ffd34d'); p(7, 7, 3, 3, '#8fd0ff'); p(12, 3, 2, 6, '#ff9bc8'); p(3, 3, 1, 1, '#d92d20'); p(8, 3, 1, 1, '#d92d20');
          } else if (z === 'x') {  // fuse box
            p(2, 0, 12, 12, '#565c6e'); p(3, 1, 10, 10, '#8791a8'); p(8, 2, 2, 3, '#ffd34d'); p(6, 4, 4, 2, '#ffd34d'); p(6, 6, 2, 3, '#ffd34d'); p(4, 10, 8, 1, '#3e4354'); p(4, 12, 2, 2, '#d92d20'); p(7, 12, 2, 3, '#2563eb'); p(10, 12, 2, 2, '#15803d');
          } else if (z === '°') {  // porthole of a house on the sea floor
            const f = ['#f2a93b', '#ff8f7f', '#ffd34d'][(x * 5 + y) % 3], q = (x * 3) % 4;
            p(3, 0, 10, 12, '#7d8698'); p(2, 1, 12, 10, '#7d8698'); p(4, 1, 8, 10, '#1f6f9c'); p(3, 2, 10, 8, '#1f6f9c'); p(4, 2, 7, 2, '#3b92bf'); p(4 + q, 5, 4, 3, f); p(8 + q, 4, 1, 1, f); p(8 + q, 7, 1, 1, f); p(5 + q, 5, 1, 1, DUNKEL); p(5, 9, 1, 1, '#ffffff'); p(10, 3, 1, 1, '#ffffff');
          } else if (z === 'I') {  // torch
            p(7, 5, 3, 7, '#7b4a2a'); p(5, 0, 7, 6, '#e8762c'); p(7, -2, 3, 3, '#e8762c'); p(7, 2, 3, 4, '#ffd34d');
          } else if (z === 'l') {  // lockers
            [0, 8].forEach((dx, i) => { const f = ['#4f83b8', '#d98a2b', '#4f9a7a', '#b8566b'][(x * 2 + i) % 4]; p(dx, 0, 8, 15, schatten(f, 0.72)); p(dx + 1, 1, 6, 13, f); p(dx + 2, 3, 4, 1, schatten(f, 0.72)); p(dx + 2, 5, 4, 1, schatten(f, 0.72)); p(dx + 5, 8, 1, 2, '#ffffff'); });
          } else if (z === 'd') {  // a closed door inside
            const f = ['#9a6238', '#3f7a8c', '#a04b52', '#5e7f43'][x % 4];
            p(1, 0, 14, 16, '#5a3d27'); p(2, 1, 12, 15, f); p(4, 3, 8, 4, schatten(f, 0.82)); p(4, 9, 8, 5, schatten(f, 0.82)); p(11, 8, 2, 2, '#ffd34d'); p(6, 1, 4, 2, '#ffffff');
          }
          continue;
        }
        const u = boden(x, y);
        if (u === 'g') {
          p(0, 0, 16, 16, jahr.gras[0]);
          for (let i = 0; i < 5; i++) p(Math.floor(zufall(x + i, y * 3 + i) * 15), Math.floor(zufall(y + i, x * 5 + i) * 14), 1, 2, jahr.gras[i % 2 ? 1 : 2]);
          if (ort.jahreszeit === 'herbst' && zufall(x * 7, y * 3) > 0.45) { p(Math.floor(zufall(x, y) * 12), Math.floor(zufall(y, x) * 12), 3, 2, '#d9741f'); p(Math.floor(zufall(x + 9, y) * 12), Math.floor(zufall(y + 9, x) * 12), 2, 2, '#b4481c'); }
          if (ort.jahreszeit === 'fruehling' && zufall(x * 5, y * 11) > 0.72) { const a = Math.floor(zufall(x, y) * 11), c2 = Math.floor(zufall(y, x) * 11); p(a, c2 + 1, 3, 1, '#ffffff'); p(a + 1, c2, 1, 3, '#ffffff'); p(a + 1, c2 + 1, 1, 1, '#ffd34d'); }
        } else if (u === 'h') {  // gravel path
          p(0, 0, 16, 16, schnee ? '#cfd3d8' : '#d8c59a');
          for (let i = 0; i < 6; i++) p(Math.floor(zufall(x * 3 + i, y + i) * 15), Math.floor(zufall(y * 3 + i, x + i) * 15), 1, 1, i % 2 ? '#efe0ba' : '#b7a273');
        } else if (u === 'v') {  // cycle path
          p(0, 0, 16, 16, '#a94a3c');
          if (an(x, y - 1) !== 'v') p(0, 0, 16, 1, '#f3efe6');
          if (an(x, y + 1) !== 'v') p(0, 15, 16, 1, '#f3efe6'); else if (x % 2) p(2, 15, 11, 1, '#f3d9d2');
        } else if (u === 'a') {  // crossing with white stripes
          p(0, 0, 16, 16, '#565c6e'); p(1, 0, 6, 16, '#eef0f6'); p(9, 0, 6, 16, '#eef0f6');
        } else if (u === 'p') {
          p(0, 0, 16, 16, '#c4c8d2'); p(0, 0, 16, 1, '#d6d9e1'); p(0, 15, 16, 1, '#a9aebb'); p(y % 2 ? 7 : 15, 0, 1, 16, '#a9aebb');
        } else if (u === 's') {
          p(0, 0, 16, 16, '#565c6e');
          if (an(x, y - 1) !== 's') { p(0, 0, 16, 2, '#e3e6ef'); p(0, 2, 16, 1, '#3e4354'); } else p(x % 2 ? 2 : 0, 12, x % 2 ? 0 : 11, 2, '#e8e2b0');
        } else if (u === '_') {  // stone floor of a castle
          if (farben.stein) {  // the floor of a cave: earth and flat stones
            p(0, 0, 16, 16, farben.stein); for (let i = 0; i < 3; i++) p(Math.floor(zufall(x * 2 + i, y * 3) * 11), Math.floor(zufall(y * 2 + i, x * 5) * 14), 3 + i, 1, schatten(farben.stein, i % 2 ? 1.16 : 0.84));
          } else {
          p(0, 0, 16, 16, '#7b7791'); p(0, 15, 16, 1, '#625e78'); p(y % 2 ? 7 : 15, 0, 1, 16, '#625e78'); p(0, 0, 16, 1, '#8d89a3');
          if (zufall(x * 3, y * 7) > 0.7) p(Math.floor(zufall(x, y) * 10) + 2, 6, 3, 1, '#625e78');
          }
        } else if (u === 'o') {  // wooden bridge
          p(0, 0, 16, 16, '#b07a46'); [0, 5, 10, 15].forEach(dx => p(dx, 0, 1, 16, '#7d5230')); if (an(x, y - 1) !== 'o') p(0, 0, 16, 2, '#8b5e3c'); if (an(x, y + 1) !== 'o') p(0, 14, 16, 2, '#6b4a2f'); p(2, 6, 2, 1, '#7d5230'); p(12, 9, 2, 1, '#7d5230');
        } else if (u === '(' || u === ')') {  // football pitch, mown in stripes, with white lines
          p(0, 0, 16, 16, x % 4 < 2 ? '#5aa84b' : '#4f9a42'); for (let i = 0; i < 3; i++) p(Math.floor(zufall(x + i, y * 3) * 15), Math.floor(zufall(y + i, x * 5) * 14), 1, 2, i % 2 ? '#6dbb5c' : '#458a3a');
          if (u === ')') { if (an(x, y - 1) === ')') p(7, 0, 2, 9, '#ffffff'); if (an(x, y + 1) === ')') p(7, 7, 2, 9, '#ffffff'); if (an(x - 1, y) === ')') p(0, 7, 9, 2, '#ffffff'); if (an(x + 1, y) === ')') p(7, 7, 9, 2, '#ffffff'); p(7, 7, 2, 2, '#ffffff'); }
        } else if (u === '9') {  // floor of cloud, with a soft rim where the sky begins
          p(0, 0, 16, 16, '#eef4fa'); p(Math.floor(zufall(x, y) * 9), Math.floor(zufall(y, x) * 12) + 1, 6, 2, '#ffffff'); p(Math.floor(zufall(x + 5, y) * 10), Math.floor(zufall(y + 5, x) * 12) + 2, 5, 1, '#d3e0ec');
          if (an(x, y + 1) === '8') { p(0, 11, 16, 5, '#c9d9e8'); p(0, 9, 16, 3, '#dfeaf4'); }
        } else if (u === '*') {  // sawdust ring of a circus with a red rim
          p(0, 0, 16, 16, '#e3bd7c');
          for (let i = 0; i < 6; i++) p(Math.floor(zufall(x * 2 + i, y + i) * 14), Math.floor(zufall(y * 2 + i, x + i) * 15), 2, 1, i % 2 ? '#f0d09a' : '#c99f5c');
          [[0, -1, 0, 0, 16, 4], [0, 1, 0, 12, 16, 4], [-1, 0, 0, 0, 4, 16], [1, 0, 12, 0, 4, 16]].forEach(([dx, dy, a, c2, br, ho]) => {
            if (an(x + dx, y + dy) !== '*') { p(a, c2, br, ho, '#c0392b'); if (dy) p(4, c2 + 1, 5, 2, '#f7e3b0'); else p(a + 1, 5, 2, 5, '#f7e3b0'); }
          });
        } else if (u === ',') {
          p(0, 0, 16, 16, '#e9eef1'); p(0, 0, 8, 8, '#d3dde3'); p(8, 8, 8, 8, '#d3dde3');
        } else if (u === ':') {
          p(0, 0, 16, 16, '#6d8fb3');
          for (let i = 0; i < 4; i++) p(Math.floor(zufall(x * 2 + i, y + i) * 16), Math.floor(zufall(y * 2 + i, x + i) * 16), 1, 1, i % 2 ? '#7c9dc0' : '#5f80a4');
        } else {
          p(0, 0, 16, 16, holz);
          for (let i = 0; i < 4; i++) { p(0, i * 4 + 3, 16, 1, schatten(holz, 0.88)); p(Math.floor(zufall(x, y * 4 + i) * 15), i * 4, 1, 3, schatten(holz, 0.88)); }
        }
        if ((WAND + 'EfZ').includes(an(x, y - 1)) && u !== 'g') { g.fillStyle = 'rgba(36,28,51,0.16)'; g.fillRect(X, Y, 16, 3); }
        if (an(x - 1, y) === '#' && u !== 'g') { g.fillStyle = 'rgba(36,28,51,0.10)'; g.fillRect(X, Y, 2, 16); }

        if (z === 'D' && an(x, y - 1) === '#' && an(x, y + 1) === '#') {  // entrance in an outside wall
          p(0, 0, 16, 16, '#8a8fa3'); p(2, 3, 12, 10, '#5f6478'); p(3, 4, 10, 8, '#6d7288'); p(0, 0, 16, 2, '#6b4a2f'); p(0, 14, 16, 2, '#6b4a2f');
        } else if (z === 'D') {
          p(0, 0, 1, 16, '#6b4a2f'); p(15, 0, 1, 16, '#6b4a2f');
        } else if (z === 'c') {
          p(0, 2, 16, 14, '#8b5e3c'); p(0, 2, 16, 4, '#e8d3b0'); p(0, 6, 16, 1, '#6b4a2f'); p(0, 15, 16, 1, '#5a3d27');
          if (an(x - 1, y) !== 'c') { p(3, 0, 6, 4, '#2f3550'); p(4, 1, 4, 2, '#9fd3ff'); }
          if (an(x + 1, y) !== 'c') { p(5, 1, 5, 3, '#d92d20'); p(6, 0, 3, 1, '#ff8f7f'); p(5, 4, 5, 1, '#a01c12'); }
        } else if (z === 'M') {
          const links = an(x - 1, y) !== 'M';
          p(0, 4, 16, 10, '#c98f56'); p(0, 4, 16, 1, '#e3b27d'); p(0, 13, 16, 3, '#8b5e3c');
          if (links) { p(4, 0, 11, 8, '#2f3550'); p(5, 1, 9, 6, '#8fd0ff'); p(6, 2, 5, 1, '#ffffff'); p(6, 4, 7, 1, '#d8f0ff'); p(8, 8, 3, 2, '#2f3550'); }
          else { p(2, 6, 7, 5, '#ffffff'); p(3, 7, 5, 1, '#a3a9ba'); p(3, 9, 4, 1, '#a3a9ba'); p(11, 6, 3, 4, '#db2777'); p(14, 7, 1, 2, '#db2777'); }
        } else if (z === 'J') {  // forge: fire in a stone oven, anvil in front
          p(0, -8, 16, 20, '#6b7080'); p(0, -8, 16, 2, '#8d93a5'); p(3, -3, 10, 9, '#2b2430'); p(4, 0, 8, 6, '#e8762c'); p(6, 2, 4, 4, '#ffd34d'); p(5, -14, 6, 6, '#565c6e'); p(2, 10, 12, 3, '#3e4354'); p(5, 13, 6, 3, '#2b2e3a');
        } else if (z === 'n') {  // toadstool
          p(6, 8, 4, 7, '#fff9e8'); p(2, 4, 12, 5, '#d92d20'); p(4, 2, 8, 3, '#d92d20'); p(4, 5, 2, 2, '#ffffff'); p(9, 3, 2, 2, '#ffffff'); p(11, 6, 2, 2, '#ffffff'); p(2, 8, 12, 1, '#a01c12');
        } else if (z === 'Y') {  // a heap of forms
          p(1, 9, 14, 6, '#e6dfcc'); p(2, 4, 11, 6, '#fffdf2'); p(4, 0, 9, 5, '#f3ecd9'); p(3, -3, 8, 3, '#fffdf2'); [[2, 11, 11], [4, 13, 9], [3, 6, 8], [5, 8, 6], [5, 2, 6]].forEach(([dx, dy, bb]) => p(dx, dy, bb, 1, '#a9b0bf')); p(10, 6, 3, 3, '#d92d20'); p(1, 14, 14, 1, '#b8b09a');
        } else if (z === '0') {  // an excavation: a deep pit with layers of earth, seen from the edge
          const vorn = an(x, y - 1) !== '0', tief = an(x, y - 2) !== '0' && !vorn;
          p(0, 0, 16, 16, vorn ? '#a87646' : tief ? '#5a3b26' : '#3d2718');
          if (vorn) { p(0, 0, 16, 2, '#d8b07a'); p(0, 5, 16, 2, '#94643a'); p(0, 10, 16, 3, '#7f5331'); p(3, 7, 3, 1, '#e9dcc0'); p(10, 12, 2, 1, '#e9dcc0'); }
          else { p(4, 4, 2, 1, '#6a4329'); p(11, 9, 2, 1, '#6a4329'); if (zufall(x, y) > 0.6) { p(5, 9, 5, 2, '#e9dcc0'); p(4, 8, 2, 4, '#e9dcc0'); p(9, 8, 2, 4, '#e9dcc0'); } }
          if (an(x - 1, y) !== '0') { p(0, 0, 2, 16, '#c9a06a'); if (vorn) { p(5, -5, 1, 21, '#e3b27d'); p(9, -5, 1, 21, '#e3b27d'); [-3, 1, 5, 9, 13].forEach(q => p(5, q, 5, 1, '#e3b27d')); } }
          if (an(x + 1, y) !== '0') p(14, 0, 2, 16, '#8a6238');
          if (an(x, y + 1) !== '0') p(0, 14, 16, 2, '#c9a06a');
        } else if (z === 'O') {  // a pile of parcels
          const karton = (dx, dy, b, hh, f) => { p(dx, dy, b, hh, f); p(dx, dy, b, 2, schatten(f, 1.2)); p(dx, dy + hh - 1, b, 1, schatten(f, 0.7)); p(dx + Math.floor(b / 2) - 1, dy, 2, hh, '#f0d9a8'); };
          if ((x * 3 + y) % 2) { karton(0, 6, 9, 9, '#b98550'); karton(9, 8, 7, 7, '#a06f3e'); karton(3, -2, 10, 8, '#c9975f'); p(4, 2, 3, 2, '#ffffff'); }
          else { karton(1, 4, 14, 11, '#b98550'); karton(4, -3, 8, 7, '#a06f3e'); p(3, 8, 4, 3, '#ffffff'); p(3, 9, 3, 1, '#8791a8'); }
        } else if (z === 'S') {
          p(3, 0, 10, 9, '#3f4a7a'); p(4, 1, 8, 6, '#5a68a8'); p(7, 9, 2, 4, '#2f3550'); p(4, 13, 8, 1, '#2f3550');
        } else if (z === 't') {
          p(0, 0, 16, 16, '#a8703f'); p(0, 0, 16, 1, '#c98f56');
          if (an(x, y - 1) !== 't') p(0, 0, 16, 2, '#dba873');
          if (an(x, y + 1) !== 't') p(0, 13, 16, 3, '#7d5230');
          if (an(x - 1, y) !== 't') p(0, 0, 1, 16, '#dba873');
          if ((x + y) % 2) { p(4, 5, 7, 5, '#ffffff'); p(5, 6, 5, 1, '#a3a9ba'); p(5, 8, 3, 1, '#a3a9ba'); } else { p(6, 5, 4, 4, '#ffffff'); p(7, 6, 2, 2, '#6b4a2f'); p(10, 6, 1, 2, '#ffffff'); }
        } else if (z === 'K') {
          p(0, 3, 16, 13, '#f3f5f8'); p(0, 3, 16, 3, '#b9c1cd'); p(0, 15, 16, 1, '#8791a8'); p(7, 7, 1, 8, '#c9d0da');
          if (an(x - 1, y) !== 'K') { p(3, 0, 10, 6, '#2f3550'); p(4, 1, 3, 2, '#d92d20'); p(8, 1, 4, 1, '#8791a8'); p(6, 4, 4, 2, '#ffffff'); }
          else { p(3, 1, 3, 4, '#2563eb'); p(8, 1, 3, 4, '#15803d'); p(12, 2, 3, 3, '#d99a00'); }
        } else if (z === 'Q') {
          p(1, 0, 14, 16, '#e3e8ee'); p(1, 0, 14, 1, '#ffffff'); p(1, 6, 14, 1, '#8791a8'); p(12, 2, 1, 3, '#8791a8'); p(12, 8, 1, 4, '#8791a8');
          p(4, 8, 5, 4, '#fde68a'); p(5, 9, 3, 1, '#8b5e3c'); p(3, 2, 2, 2, '#d92d20'); p(1, 15, 14, 1, '#8791a8');
        } else if (z === 'B') {
          p(0, 5, 16, 10, '#c98f56'); p(0, 5, 16, 1, '#e3b27d'); p(0, 13, 16, 2, '#8b5e3c');
          p(3, 3, 10, 6, '#7b4a2a'); p(3, 2, 10, 2, '#ffffff'); p(4, 4, 1, 2, '#ffffff'); p(8, 4, 1, 1, '#ffffff'); p(11, 4, 1, 2, '#ffffff');
          p(6, -1, 1, 3, '#db2777'); p(9, -1, 1, 3, '#2563eb'); p(6, -2, 1, 1, '#ffd34d'); p(9, -2, 1, 1, '#ffd34d');
        } else if (z === 'R') {
          [['#2563eb', 0], ['#d99a00', 4], ['#7b4a2a', 8], ['#565c6e', 12]].forEach(([f, dx]) => { p(dx, 5, 4, 10, f); p(dx, 4, 4, 2, schatten(f, 0.7)); p(dx, 6, 1, 8, schatten(f, 1.25)); });
        } else if (z === '8') {  // the open sky, with the round edges of the cloud reaching into it
          const nachts = ort.licht === 'nacht';
          p(0, 0, 16, 16, nachts ? '#1d2a55' : '#7cc0ea'); if (zufall(x * 3, y * 7) > 0.8) p(Math.floor(zufall(x, y) * 12), Math.floor(zufall(y, x) * 12), nachts ? 2 : 6, nachts ? 2 : 1, nachts ? '#ffe9a3' : '#a9d8f3');
          if (an(x, y - 1) === '9') { p(0, 0, 16, 2, '#b4c8da'); p(2, 2, 12, 3, '#c9d9e8'); p(4, 5, 8, 2, '#c9d9e8'); }
          if (an(x, y + 1) === '9') { p(1, 13, 14, 3, '#ffffff'); p(4, 10, 8, 3, '#ffffff'); }
          if (an(x - 1, y) === '9') { p(0, 2, 3, 12, '#eef4fa'); p(3, 5, 2, 6, '#eef4fa'); }
          if (an(x + 1, y) === '9') { p(13, 2, 3, 12, '#eef4fa'); p(11, 5, 2, 6, '#eef4fa'); }
        } else if (z === '3') {  // the open sea
          p(0, 0, 16, 16, '#2f7fb0'); [[2, 3, 5], [9, 8, 4], [4, 13, 6]].forEach(([dx, dy, l]) => p((dx + Math.floor(zufall(x, y) * 6)) % 11, dy, l, 1, zufall(y, x + dy) > 0.5 ? '#6fb3d9' : '#24688f'));
          if ('h6g'.includes(an(x, y - 1))) p(0, 0, 16, 3, '#e8f6fb'); if ('h6g'.includes(an(x, y + 1))) p(0, 13, 16, 3, '#e8f6fb');
          if ('h6g'.includes(an(x - 1, y))) p(0, 0, 3, 16, '#e8f6fb'); if ('h6g'.includes(an(x + 1, y))) p(13, 0, 3, 16, '#e8f6fb');
        } else if (z === '4') {  // rail of a ship
          const unten = an(x, y + 1) === '3', seite = an(x, y - 1) === '4' || an(x, y + 1) === '4';
          if (seite) { p(5, 0, 6, 16, '#7b4a2a'); p(5, 0, 2, 16, '#a8703f'); p(4, 5, 8, 4, '#5a3d27'); }
          else { p(0, unten ? 6 : 2, 16, 3, '#a8703f'); p(0, unten ? 9 : 5, 16, 1, '#5a3d27'); [2, 10].forEach(dx => p(dx, unten ? 9 : 5, 3, 7, '#7b4a2a')); if (unten) { p(0, 14, 16, 2, '#5a3d27'); } }
        } else if (z === '5') {  // mast with its sail
          breit.push(() => {
          p(6, -44, 4, 60, '#7b4a2a'); p(6, -44, 1, 60, '#a8703f'); p(-18, -40, 52, 3, '#5a3d27'); p(-16, -37, 48, 20, '#f4ecd6'); p(-14, -17, 44, 3, '#e2d6b6'); [-4, 8, 20].forEach(dx => p(dx, -37, 1, 20, '#dccfae')); p(4, 12, 8, 4, '#5a3d27');
          p(2, -32, 12, 10, '#ffd34d'); p(4, -30, 8, 1, '#a87500'); p(4, -27, 8, 1, '#a87500'); p(4, -24, 8, 1, '#a87500'); p(1, -31, 1, 8, '#d99a00'); p(14, -31, 1, 8, '#d99a00');
          });
        } else if (z === '6') {  // palm tree
          breit.push(() => {
          p(6, -10, 4, 25, '#9a6b3f'); [-6, -1, 4, 9].forEach(dy => p(6, dy, 4, 1, '#6b4a2f')); p(-3, -17, 10, 4, '#3f9a4a'); p(9, -17, 10, 4, '#3f9a4a'); p(-6, -14, 5, 4, '#2f7a3a'); p(17, -14, 5, 4, '#2f7a3a'); p(4, -21, 8, 5, '#5fb95f'); p(0, -11, 5, 5, '#2f7a3a'); p(11, -11, 5, 5, '#2f7a3a'); p(6, -12, 2, 3, '#7b4a2a'); p(9, -12, 2, 3, '#7b4a2a');
          });
        } else if (z === '7') {  // chest full of coins
          p(1, 2, 14, 5, '#ffd34d'); p(3, 0, 4, 3, '#ffe9a3'); p(8, 1, 5, 2, '#d99a00'); p(0, 6, 16, 9, '#7b4a2a'); p(0, 6, 16, 2, '#a8703f'); p(2, 6, 2, 9, '#d99a00'); p(12, 6, 2, 9, '#d99a00'); p(7, 9, 2, 3, '#ffd34d'); p(0, 14, 16, 1, '#5a3d27');
        } else if (z === '=') {  // tent of hides on wooden poles
          breit.push(() => {
          p(-12, 13, 41, 3, 'rgba(36,28,51,0.22)');
          for (let k = 0; k < 11; k++) [-1, 0, 1].forEach(r => p(7 + Math.round(r * k * 0.55), -24 - k + (r ? 0 : 2), 2, 1, r > 0 ? '#5a3d27' : '#8b5e3c'));  // the poles cross at the tip
          for (let k = 0; k < 39; k++) {  // k rows below the tip; the light comes from the left, seams run down from the tip
            const h = 2 + Math.round(k * 0.45), yy = -24 + k, naht = Math.round(h * 0.55);
            p(8 - h, yy, h * 2, 1, '#c98f56'); p(8 - h, yy, h - naht, 1, '#dcae7d'); p(8 + naht, yy, h - naht, 1, '#a8703f');
            if (k > 7) { p(8 - naht, yy, 1, 1, '#a8703f'); p(7 + naht, yy, 1, 1, '#8b5a34'); }
            p(7 - h, yy, 1, 1, '#5a3d27'); p(8 + h, yy, 1, 1, '#5a3d27');
            if (k === 11 || k === 16) p(8 - h, yy, h * 2, 1, '#a8432c');
            if (k > 11 && k < 16) for (let q = 8 - h; q < 8 + h; q++) if (((q + 40) % 6 < 3 ? (q + 40) % 6 : 5 - (q + 40) % 6) === k - 12 - (k > 14 ? 1 : 0)) p(q, yy, 1, 1, '#a8432c');  // painted band
          }
          p(6, -24, 4, 2, '#5a3d27');
          for (let k = 0; k < 17; k++) { const h = 1 + Math.floor(k * 0.36); p(7 - h, -2 + k, h * 2 + 2, 1, '#8b5a34'); p(8 - h, -2 + k, h * 2, 1, '#2f1f16'); if (k > 3) p(8 + h - Math.ceil(h / 2), -2 + k, Math.ceil(h / 2), 1, '#e8c596'); }  // door with a flap folded back
          [-13, 27].forEach(a => p(a, 12, 2, 3, '#6b4a2f'));
          });
        } else if (z === '+') {  // campfire with a pot of soup
          [[1, 12], [5, 14], [9, 14], [13, 12]].forEach(([a, c2]) => p(a - 1, c2, 4, 2, '#8d8f99')); p(2, 11, 12, 2, '#6b4a2f'); p(4, 10, 9, 1, '#8b5e3c');
          p(4, 4, 8, 7, '#e8762c'); p(6, 2, 4, 8, '#ffb03a'); p(7, 5, 2, 5, '#fff0b8'); p(0, -6, 1, 19, '#6b4a2f'); p(15, -6, 1, 19, '#6b4a2f'); p(0, -7, 16, 2, '#8b5e3c'); p(4, -4, 8, 6, '#3e4354'); p(4, -4, 8, 1, '#c98f56'); p(7, -6, 2, 2, '#565c6e');
        } else if (z === '&') {  // skull of a mammoth with its tusks
          p(4, 2, 8, 9, '#e9dcc0'); p(5, 0, 6, 3, '#f5ecd8'); p(5, 5, 2, 2, '#4a382f'); p(9, 5, 2, 2, '#4a382f'); p(7, 9, 2, 4, '#cbb994'); [[2, 9], [1, 11], [0, 13], [-1, 11], [-2, 8]].forEach(([a, c2]) => { p(a, c2, 3, 2, '#f5ecd8'); p(13 - a, c2, 3, 2, '#f5ecd8'); });
        } else if (z === 'Δ') {  // pyramid: as big as the rectangle of these signs, built in steps
          let x0 = x, y0 = y, b0 = 1, h0 = 1; while (an(x0 - 1, y) === 'Δ') x0 -= 1; while (an(x, y0 - 1) === 'Δ') y0 -= 1; while (an(x0 + b0, y) === 'Δ') b0 += 1; while (an(x, y0 + h0) === 'Δ') h0 += 1;
          for (let i = 0; i < 4; i++) {
            const v = ((y - y0) * 16 + i * 4 + 4) / (h0 * 16), mitte = b0 * 8 - (x - x0) * 16, halb = v * b0 * 8, li = Math.max(0, Math.round(mitte - halb)), re = Math.min(16, Math.round(mitte + halb));
            if (re <= li) continue;
            p(li, i * 4, re - li, 4, '#e0ae62'); const m = Math.min(re, Math.max(li, mitte + 2)); if (re > m) p(m, i * 4, re - m, 4, '#b98544'); p(li, i * 4 + 3, re - li, 1, '#9a6b35');
            for (let q = (i % 2) * 5 + 3; q < 16; q += 9) if (q > li && q < re) p(q, i * 4, 1, 3, '#9a6b35');
          }
        } else if (z === '§' || z === '£') {  // sphinx, two tiles: § is the head, £ the back; it looks like a cat
          if (z === '£') { p(0, 4, 13, 9, '#d9a860'); p(0, 4, 13, 1, '#f0cd97'); p(9, 6, 5, 7, '#c79148'); p(13, 3, 2, 6, '#c79148'); p(0, 13, 16, 2, '#a8783f'); }
          else { p(3, 4, 13, 9, '#d9a860'); p(0, 10, 10, 3, '#d9a860'); p(0, 12, 10, 1, '#c79148'); p(3, -8, 11, 14, '#ffd34d'); [-6, -2, 2].forEach(q => p(3, q, 11, 1, '#2563a8')); p(5, -6, 7, 9, '#d9a860'); p(3, -11, 3, 4, '#d9a860'); p(11, -11, 3, 4, '#d9a860'); p(6, -3, 1, 2, '#3a2618'); p(10, -3, 1, 2, '#3a2618'); p(8, 0, 1, 1, '#7a4a26'); p(0, 13, 16, 2, '#a8783f'); }
        } else if (z === '¦') {  // obelisk with signs
          p(2, 14, 12, 2, 'rgba(36,28,51,0.2)'); p(3, 11, 10, 4, '#c79148'); p(5, -17, 6, 28, '#e0ae62'); p(10, -17, 1, 28, '#b98544'); p(6, -20, 4, 3, '#ffd34d'); p(7, -22, 2, 2, '#ffd34d'); [[6, -13, 3, 1], [7, -11, 1, 3], [6, -6, 3, 2], [6, -1, 1, 3], [8, -1, 1, 3], [6, 5, 3, 1]].forEach(q => p(...q, '#7a4a26'));
        } else if (z === '¤') {  // sacks of grain
          [[0, 6], [8, 6], [4, 0]].forEach(([a, c2]) => { p(a, c2, 8, 9, '#8b5e3c'); p(a + 1, c2 + 1, 6, 7, '#d9b98a'); p(a + 2, c2, 4, 2, '#f0d9ae'); p(a + 3, c2 + 4, 2, 3, '#d99a00'); });
        } else if (z === '$') {  // cactus
          p(2, 14, 12, 2, 'rgba(36,28,51,0.2)'); p(6, -9, 5, 24, '#3f8a4a'); p(1, -1, 3, 7, '#3f8a4a'); p(1, 4, 6, 3, '#3f8a4a'); p(13, -5, 3, 8, '#3f8a4a'); p(10, 1, 6, 3, '#3f8a4a');
          p(7, -8, 1, 22, '#6dbb6a'); p(2, 0, 1, 5, '#6dbb6a'); p(14, -4, 1, 5, '#6dbb6a'); p(10, -8, 1, 22, '#2f6b3a'); [[8, -5], [9, 1], [8, 7], [9, 11]].forEach(([a, c2]) => p(a, c2, 1, 1, '#f3f7d8')); p(6, -11, 5, 2, '#e85d8a'); p(8, -12, 1, 1, '#ffd34d');
        } else if (z === '@') {  // boulder
          p(2, 4, 12, 11, '#9a9384'); p(4, 1, 8, 4, '#aaa292'); p(1, 8, 14, 7, '#8d8677'); p(5, 2, 4, 1, '#c9c2b2'); p(3, 6, 3, 1, '#b8b0a0'); p(9, 10, 5, 1, '#6f695c'); p(1, 14, 14, 1, '#6f695c');
        } else if (z === '/') {  // stand with fans
          p(0, 0, 16, 16, '#565c6e'); p(0, 7, 16, 1, '#3e4354'); p(0, 15, 16, 1, '#3e4354');
          [[1, 0], [9, 0], [5, 8], [13, 8]].forEach(([a, c2], i) => { if (zufall(x * 3 + i, y * 7 + i) < 0.12) return; const f = Math.floor(zufall(x * 5 + i, y * 3) * 5), n = Math.floor(zufall(y * 5 + i, x * 3) * 5), br = a > 12 ? 3 : 5; p(a, c2 + 4, br, 3, ['#d92d20', '#ffffff', '#d92d20', '#ffd34d', '#2563eb'][f]); p(a + 1, c2 + 1, Math.min(3, br), 3, ['#f1c9a5', '#8d5a3a', '#e2b48c', '#6b4327', '#f6d5bb'][n]); p(a + 1, c2, Math.min(3, br), 1, ['#3a2430', '#d8a441', '#1b1720', '#7b4a2a', '#d92d20'][(f + n) % 5]); });
        } else if (z === '|') {  // goal, seen from the front (as many tiles as there are signs side by side)
          for (let i = 0; i < 4; i++) { p(0, -10 + i * 6, 16, 1, 'rgba(255,255,255,0.6)'); p(i * 4 + 1, -14, 1, 28, 'rgba(255,255,255,0.6)'); }
          p(0, -16, 16, 3, '#ffffff'); if (an(x - 1, y) !== '|') p(0, -16, 3, 31, '#ffffff'); if (an(x + 1, y) !== '|') p(13, -16, 3, 31, '#ffffff');
        } else if (z === '[' || z === ']') {  // a big red sleigh, two tiles: [ is the back with the sack, ] the front
          const l = z === '['; p(0, 13, 16, 2, '#d99a00'); if (!l) { p(14, 5, 2, 9, '#d99a00'); p(11, 3, 4, 2, '#d99a00'); }
          p(l ? 1 : 0, 3, l ? 15 : 12, 8, '#d92d20'); p(l ? 1 : 0, 9, l ? 15 : 12, 2, '#a01c12'); p(l ? 1 : 0, 3, l ? 15 : 12, 1, '#ffd34d'); p(4, 11, 2, 2, '#7d5230'); p(10, 11, 2, 2, '#7d5230');
          if (l) { p(1, -4, 4, 8, '#d92d20'); p(6, -7, 9, 10, '#a8703f'); p(8, -9, 5, 3, '#8b5e3c'); p(7, -5, 2, 6, '#c08a55'); p(3, 5, 5, 3, '#ffd34d'); } else { p(3, 0, 7, 4, '#7b4a2a'); p(3, 0, 7, 1, '#a8703f'); }
        } else if (z === '<') {  // tall grass, much higher than the people
          [[1, 34, 0], [5, 46, 1], [9, 38, 2], [13, 42, 0]].forEach(([dx, hoch, f], i) => { const biegt = Math.floor(zufall(x + i, y) * 5) - 2, l = hoch - Math.floor(zufall(y, x + i) * 12); for (let k = 0; k < l; k += 2) p(dx + Math.round(biegt * (k / l) ** 2 * 2), 14 - k, k > l * 0.7 ? 1 : k > l * 0.35 ? 2 : 3, 2, ['#4f9a42', '#6cc25c', '#3f7a34'][f]); });
          p(0, 14, 16, 2, '#4c8a3c');
        } else if (z === '>') {  // toadstool with a door
          breit.push(() => {
          p(2, -4, 12, 19, '#f4ecd6'); p(2, -4, 2, 19, '#ddd0ae'); p(6, 5, 5, 10, '#7b4a2a'); p(9, 10, 1, 1, '#ffd34d'); p(4, 0, 3, 3, '#8fd0ff'); p(10, 0, 3, 3, '#8fd0ff');
          p(-7, -9, 30, 6, '#d92d20'); p(-5, -14, 26, 5, '#d92d20'); p(-1, -18, 18, 4, '#d92d20'); p(-7, -4, 30, 1, '#a01c12'); [[-3, -12, 4, 3], [5, -16, 5, 3], [15, -13, 4, 3], [9, -8, 4, 3], [0, -7, 3, 2], [19, -7, 3, 2]].forEach(([a, c2, bb, hh]) => p(a, c2, bb, hh, '#fffdf2'));
          });
        } else if (z === '{') {  // daisy as high as a street lamp
          p(7, -20, 2, 35, '#4f9a42'); p(3, 2, 5, 2, '#4f9a42'); p(9, -4, 5, 2, '#4f9a42'); p(6, -34, 4, 16, '#ffffff'); p(0, -28, 16, 4, '#ffffff'); p(1, -33, 4, 4, '#ffffff'); p(11, -33, 4, 4, '#ffffff'); p(1, -23, 4, 4, '#ffffff'); p(11, -23, 4, 4, '#ffffff'); p(5, -29, 6, 6, '#ffd34d'); p(5, -24, 6, 1, '#d99a00');
        } else if (z === '}') {  // dewdrop
          p(3, 5, 10, 9, '#7cc0ea'); p(5, 3, 6, 12, '#7cc0ea'); p(6, 1, 4, 3, '#a9d8f3'); p(5, 6, 3, 3, '#ffffff'); p(5, 13, 7, 1, '#3b82b5'); p(12, 7, 1, 5, '#4a9acb'); p(2, 15, 12, 1, 'rgba(36,28,51,0.18)');
        } else if (z === ';') {  // clover
          p(7, 2, 2, 13, '#3f7a34'); p(1, -5, 6, 6, '#4f9a42'); p(9, -5, 6, 6, '#4f9a42'); p(5, -10, 6, 6, '#5fb050'); p(4, 0, 3, 2, '#4f9a42'); p(9, 0, 3, 2, '#4f9a42'); p(3, -3, 2, 1, '#a8e08f'); p(11, -3, 2, 1, '#a8e08f'); p(7, -8, 2, 1, '#a8e08f'); p(11, 8, 4, 4, '#4f9a42'); p(12, 11, 1, 4, '#3f7a34');
        } else if (z === '-') {  // a twig like a fallen tree
          p(0, 7, 16, 6, '#7d5a3a'); p(0, 7, 16, 1, '#a98256'); p(0, 12, 16, 1, '#56391f'); if (an(x - 1, y) !== '-') { p(0, 6, 3, 8, '#d9b88a'); p(1, 9, 1, 2, '#8b5e3c'); } if ((x + y) % 3 === 0) { p(8, 1, 2, 7, '#7d5a3a'); p(9, -2, 5, 4, '#6cc25c'); } else p(5, 10, 4, 1, '#56391f');
        } else if (z === '^') {  // fir tree with candles
          p(7, 11, 3, 4, '#7b4a2a'); p(2, 6, 13, 6, '#2f6b3a'); p(3, 1, 11, 6, '#3f7a34'); p(5, -4, 7, 6, '#4f9a42'); p(7, -8, 3, 5, '#4f9a42'); p(7, -11, 3, 3, '#ffd34d'); [[4, 9, '#d92d20'], [11, 8, '#ffd34d'], [7, 5, '#2563eb'], [5, 3, '#ffd34d'], [11, 3, '#d92d20'], [8, 0, '#ffffff'], [8, 10, '#ffffff']].forEach(([a, c2, f]) => p(a, c2, 2, 2, f));
        } else if (z === '1') {  // film camera on three legs
          p(2, 2, 9, 7, '#2b2e3a'); p(11, 3, 4, 5, '#565c6e'); p(14, 4, 1, 3, '#8fd0ff'); p(1, -3, 5, 5, '#3e4354'); p(7, -3, 5, 5, '#3e4354'); p(3, -1, 1, 1, '#a9b2c4'); p(9, -1, 1, 1, '#a9b2c4'); p(6, 9, 2, 6, '#8791a8'); p(3, 12, 2, 4, '#8791a8'); p(10, 12, 2, 4, '#8791a8'); p(4, 10, 7, 2, '#8791a8');
        } else if (z === '2') {  // spotlight
          p(4, -8, 9, 8, '#3e4354'); p(3, -7, 2, 6, '#ffe9a3'); p(1, -6, 2, 4, '#fff6d6'); p(7, 0, 2, 13, '#8791a8'); p(4, 13, 8, 2, '#565c6e');
        } else if (z === 'P') {
          p(4, 10, 8, 6, '#c4622d'); p(4, 10, 8, 1, '#e58a55'); p(5, 15, 6, 1, '#8f431b');
          p(7, 2, 2, 9, '#3f7a34'); p(2, 1, 5, 3, '#4f9a42'); p(9, 0, 5, 3, '#4f9a42'); p(1, 5, 6, 3, '#5fb050'); p(9, 4, 6, 3, '#5fb050'); p(5, -3, 5, 4, '#6cc25c'); p(4, 8, 8, 2, '#3f7a34');
        } else if (z === 'C') {
          p(1, 1, 14, 14, '#dfe4ea'); p(1, 1, 14, 3, '#565c6e'); p(3, 2, 5, 1, '#8fd0ff'); p(11, 2, 2, 1, '#d92d20'); p(1, 9, 14, 1, '#a3a9ba'); p(4, 6, 9, 2, '#ffffff'); p(5, 5, 7, 1, '#ffffff'); p(1, 14, 14, 1, '#8791a8');
        } else if (z === 'H') {
          p(7, 0, 2, 16, '#6b7391'); p(2, -6, 12, 9, '#15803d'); p(3, -5, 10, 7, '#ffd34d'); p(5, -4, 1, 5, '#15803d'); p(10, -4, 1, 5, '#15803d'); p(6, -2, 4, 1, '#15803d'); p(4, 5, 8, 6, '#ffffff'); p(5, 6, 6, 1, '#8791a8'); p(5, 8, 6, 1, '#8791a8');
        } else if (z === 'b') {
          g.strokeStyle = DUNKEL;
          g.beginPath(); g.arc(X + 4.5, Y + 11, 3.5, 0, 7); g.stroke();
          g.beginPath(); g.arc(X + 12, Y + 11, 3.5, 0, 7); g.stroke();
          p(4, 6, 1, 5, '#d92d20'); p(5, 6, 6, 1, '#d92d20'); p(11, 4, 1, 7, '#d92d20'); p(6, 9, 5, 1, '#d92d20'); p(3, 4, 4, 1, DUNKEL); p(10, 3, 4, 1, DUNKEL);
        } else if (z === 'A') {
          p(6, 9, 4, 7, '#7b4a2a'); p(6, 9, 1, 7, '#5a3d27');
          const [b1, b2, b3] = jahr.baum;
          p(1, -4, 14, 13, b1); p(3, -7, 10, 5, b1); p(3, -5, 7, 6, b2); p(5, -4, 3, 2, b3); p(10, 0, 3, 2, b2); p(4, 3, 2, 2, b3); p(2, 6, 12, 3, schatten(b1, 0.76));
          if (schnee) { p(3, -8, 10, 3, '#ffffff'); p(2, -5, 4, 2, '#ffffff'); p(9, -5, 5, 1, '#ffffff'); p(1, 1, 5, 2, '#ffffff'); p(10, 2, 4, 1, '#ffffff'); }
        } else if (z === 'k') {  // toy blocks
          p(1, 8, 6, 7, '#d92d20'); p(1, 8, 6, 1, '#ff8f7f'); p(3, 10, 2, 3, '#ffffff'); p(8, 9, 6, 6, '#2563eb'); p(8, 9, 6, 1, '#8fb4ff'); p(10, 11, 2, 2, '#ffffff');
          p(4, 2, 6, 6, '#ffd34d'); p(4, 2, 6, 1, '#fff0b3'); p(6, 4, 2, 2, '#8a5a00');
        } else if (z === 'e') {  // work bench with tools
          p(0, 4, 16, 9, '#b98550'); p(0, 4, 16, 1, '#e3b27d'); p(1, 13, 3, 3, '#6b4a2f'); p(12, 13, 3, 3, '#6b4a2f'); p(0, 12, 16, 1, '#8b5e3c');
          if (an(x - 1, y) !== 'e') { p(2, 5, 7, 2, '#8791a8'); p(8, 4, 3, 4, '#3e4354'); p(3, 8, 1, 3, '#d99a00'); p(6, 9, 6, 1, '#d92d20'); p(12, 8, 2, 3, '#565c6e'); }
          else { p(2, 1, 9, 6, '#d92d20'); p(2, 1, 9, 1, '#ff8f7f'); p(5, -1, 3, 2, '#3e4354'); p(2, 4, 9, 1, '#a01c12'); p(12, 7, 2, 4, '#ffd34d'); p(4, 9, 5, 1, '#8791a8'); }
        } else if (z === 'G') {  // globe
          p(3, 12, 10, 2, '#7a5a3c'); p(7, 10, 2, 3, '#7a5a3c'); p(3, 0, 10, 10, '#3b82f6'); p(2, 2, 12, 6, '#3b82f6'); p(4, 1, 4, 3, '#4f9a42'); p(8, 4, 4, 4, '#4f9a42'); p(3, 5, 3, 2, '#4f9a42'); p(5, 1, 2, 1, '#93c5fd'); p(13, 1, 1, 9, '#d99a00');
        } else if (z === 'y') {  // the big paper cone for the first day at school
          p(3, 1, 10, 3, '#db2777'); p(4, 0, 3, 1, '#ff9bc8'); p(9, 0, 2, 1, '#ff9bc8'); p(3, 4, 10, 1, '#ffffff');
          p(3, 5, 10, 2, '#2563eb'); p(4, 7, 8, 2, '#ffd34d'); p(5, 9, 6, 2, '#2563eb'); p(6, 11, 4, 2, '#ffd34d'); p(7, 13, 2, 3, '#2563eb');
        } else if (z === '~') {  // pond with a stone rim
          p(0, 0, 16, 16, schnee ? '#a9cfe6' : '#4a8fc2'); p(3, 5, 5, 1, '#8fc4e6'); p(9, 10, 4, 1, '#8fc4e6');
          if (an(x, y - 1) !== '~') { p(0, 0, 16, 3, '#b9bfcb'); p(0, 3, 16, 1, '#34719f'); }
          if (an(x, y + 1) !== '~') p(0, 13, 16, 3, '#9aa1b0');
          if (an(x - 1, y) !== '~') p(0, 0, 3, 16, '#b9bfcb');
          if (an(x + 1, y) !== '~') p(13, 0, 3, 16, '#9aa1b0');
        } else if (z === 'Θ') {  // washing machine; the laundry goes round in the window
          p(1, -3, 14, 18, '#ffffff'); p(1, -3, 14, 4, '#dfe5ee'); p(3, -2, 2, 2, '#d92d20'); p(6, -2, 2, 2, '#2563eb'); p(10, -2, 4, 2, '#2f3550'); p(4, 3, 8, 9, '#6b7890'); p(3, 4, 10, 7, '#6b7890'); p(5, 4, 6, 7, '#8fd0ff'); p(4, 5, 8, 5, '#8fd0ff');
          const f = ['#ec6ba6', '#ffd34d', '#22c55e', '#7c3aed'][(x * 3 + y) % 4]; p(5, 7, 4, 3, f); p(8, 8, 3, 2, schatten(f, 0.8)); p(5, 5, 2, 1, '#ffffff'); p(1, 14, 14, 1, '#a3a9ba'); p(14, 1, 1, 13, '#c4ccd8');
        } else if (z === 'Ж') {  // dish antenna on the roof
          p(7, 2, 2, 12, '#a3a9ba'); p(3, 13, 10, 2, '#6b7180'); p(1, -9, 4, 10, '#dfe4ea'); p(3, -11, 5, 13, '#dfe4ea'); p(7, -9, 3, 12, '#b9c1cd'); p(9, -6, 2, 8, '#8791a8'); p(4, -7, 1, 6, '#ffffff'); p(-3, -6, 6, 1, '#6b7180'); p(-4, -7, 3, 3, '#d92d20');
        } else if (z === 'Д') {  // amphora
          p(4, 14, 9, 2, 'rgba(36,28,51,0.2)'); p(6, -6, 5, 3, '#c4581a'); p(7, -3, 3, 4, '#a8461a'); p(4, 0, 9, 9, '#c4581a'); p(5, 9, 7, 3, '#c4581a'); p(6, 12, 5, 3, '#a8461a'); p(2, -4, 2, 7, '#a8461a'); p(13, -4, 2, 7, '#a8461a'); p(3, -5, 4, 1, '#a8461a'); p(10, -5, 4, 1, '#a8461a'); p(4, 3, 9, 3, '#2b2430'); [5, 8, 11].forEach(dx => p(dx, 4, 1, 1, '#ffd9a0')); p(5, 1, 1, 7, '#e07a3c');
        } else if (z === 'Ю') {  // marble statue on its base
          p(2, 9, 12, 6, '#c2b8a5'); p(1, 14, 14, 2, '#a89f8e'); p(3, 8, 10, 2, '#efe9db'); p(5, -10, 6, 18, '#efe9db'); p(4, -8, 8, 8, '#efe9db'); p(6, -17, 5, 6, '#efe9db'); p(5, -18, 7, 3, '#d8d0c0'); p(12, -16, 2, 10, '#efe9db'); p(11, -18, 4, 3, '#ffd34d'); p(10, -10, 1, 18, '#cfc7b5'); p(7, -15, 1, 1, '#a89f8e'); p(9, -15, 1, 1, '#a89f8e'); p(5, 0, 6, 1, '#cfc7b5');
        } else if (z === 'Э') {  // tower of loudspeakers
          p(1, 14, 15, 2, 'rgba(36,28,51,0.25)'); p(1, -16, 14, 31, '#241c33'); p(1, -16, 14, 1, '#5b5270'); p(12, -15, 1, 30, '#171126');
          [-14, -4, 6].forEach(dy => { p(4, dy, 7, 7, '#4b415e'); p(3, dy + 1, 9, 5, '#4b415e'); p(5, dy + 1, 5, 5, '#6f6488'); p(6, dy + 2, 3, 3, '#241c33'); }); p(1, -6, 14, 1, '#0f0b1a'); p(1, 4, 14, 1, '#0f0b1a');
        } else if (z === 'Ф') {  // drum kit
          p(0, 14, 16, 2, 'rgba(36,28,51,0.22)'); p(4, 4, 9, 11, '#d92d20'); p(3, 6, 11, 7, '#d92d20'); p(5, 5, 7, 9, '#f3efe6'); p(4, 7, 9, 5, '#f3efe6'); p(7, 7, 3, 1, '#d92d20'); p(8, 8, 1, 3, '#d92d20');
          p(1, 1, 6, 4, '#2563eb'); p(1, 0, 6, 1, '#f3efe6'); p(10, 1, 6, 4, '#2563eb'); p(10, 0, 6, 1, '#f3efe6'); p(-1, -5, 6, 1, '#ffd34d'); p(1, -5, 1, 19, '#8791a8'); p(12, -7, 6, 1, '#ffd34d'); p(14, -7, 1, 21, '#8791a8');
        } else if (z === 'Ш') {  // the old tour bus, as long as there are signs side by side
          const vorn = an(x - 1, y) !== 'Ш', ende = an(x + 1, y) !== 'Ш', ab = vorn ? 1 : 0, bis = ende ? 15 : 16;
          p(0, 14, 16, 2, 'rgba(36,28,51,0.25)'); p(ab, -14, bis - ab, 27, '#e8762c'); p(ab, -14, bis - ab, 3, '#fbe3b5'); p(ab, 0, bis - ab, 2, '#fbe3b5'); p(ab, 2, bis - ab, 3, '#a8461a'); p(ab, 11, bis - ab, 2, '#4b3050');
          if (vorn) { p(2, -10, 6, 9, '#bfe4f5'); p(2, -10, 2, 9, '#e6f6fd'); p(9, -10, 6, 20, '#a8461a'); p(10, -9, 4, 9, '#bfe4f5'); p(0, 7, 3, 3, '#ffd34d'); } else { p(2, -10, 12, 8, '#bfe4f5'); p(2, -10, 12, 1, '#8791a8'); p(4, -8, 2, 5, '#e6f6fd'); }
          if (ende) p(14, 6, 2, 4, '#d92d20');
          if (vorn || ende) { const r = vorn ? 3 : 5; p(r, 9, 7, 7, '#241c33'); p(r - 1, 10, 9, 5, '#241c33'); p(r + 2, 11, 3, 3, '#c4ccd8'); } else { p(3, 6, 10, 4, '#ffd34d'); p(4, 7, 8, 1, '#d92d20'); }
        } else if (z === 'Γ') {  // garden gnome
          p(4, 14, 9, 2, 'rgba(36,28,51,0.2)'); p(7, -5, 3, 3, '#d92d20'); p(5, -2, 7, 3, '#d92d20'); p(4, 1, 9, 2, '#d92d20'); p(5, 3, 7, 3, '#f3c6a0'); p(6, 4, 1, 1, DUNKEL); p(10, 4, 1, 1, DUNKEL); p(5, 6, 7, 4, '#ffffff'); p(4, 8, 2, 5, '#2563eb'); p(11, 8, 2, 5, '#2563eb'); p(6, 10, 5, 3, '#2563eb'); p(5, 13, 3, 2, '#5a3d27'); p(9, 13, 3, 2, '#5a3d27');
        } else if (z === 'Φ') {  // sunflower, taller than the people
          p(7, -12, 2, 27, '#3f7a34'); p(2, 2, 6, 3, '#4f9a42'); p(8, -4, 6, 3, '#4f9a42'); p(2, -24, 12, 13, '#ffc531'); p(4, -26, 8, 17, '#ffc531'); p(0, -22, 16, 9, '#ffc531'); p(4, -22, 8, 9, '#7b4a2a'); p(5, -21, 6, 3, '#9a6238'); p(5, -10, 6, 1, '#d99a00');
        } else if (z === 'Π') {  // giant pumpkin (one or more side by side)
          const l = an(x - 1, y) === 'Π', r = an(x + 1, y) === 'Π', a = l ? 0 : 2, e = r ? 16 : 14;
          p(a, 13, e - a, 3, 'rgba(36,28,51,0.25)'); p(a, 0, e - a, 14, '#e8762c'); p(l ? 0 : 4, -4, (r ? 16 : 12) - (l ? 0 : 4), 5, '#e8762c'); for (let i = a + 2; i < e; i += 4) p(i, -3, 1, 16, '#c4581a'); p(a, 12, e - a, 2, '#c4581a'); p(l ? 1 : 5, -2, 4, 2, '#ff9f5a'); if (l || !r) p(l ? 0 : 7, -8, 3, 5, '#3f7a34');
        } else if (z === 'Λ') {  // beans on poles
          p(1, -14, 1, 29, '#a8703f'); p(14, -14, 1, 29, '#a8703f'); p(7, -17, 2, 32, '#a8703f'); p(1, -12, 14, 1, '#a8703f'); [[0, -9], [4, -13], [10, -11], [1, 0], [6, -4], [11, -1], [3, 7], [9, 6]].forEach(([a, c2], i) => { p(a, c2, 5, 4, i % 2 ? '#4f9a42' : '#6cc25c'); if (i % 3 === 0) p(a + 2, c2 + 4, 1, 4, '#d92d20'); });
        } else if (z === 'ψ') {  // coral
          const f = ['#ec6ba6', '#e8762c', '#b56bd6'][(x * 2 + y) % 3], f2 = schatten(f, 0.78), f3 = schatten(f, 1.25);
          p(2, 14, 12, 2, 'rgba(36,28,51,0.2)'); p(6, -8, 4, 23, f); p(1, -3, 3, 9, f); p(1, 5, 6, 3, f); p(12, -6, 3, 10, f); p(9, 3, 6, 3, f); p(9, -8, 1, 23, f2); p(3, -3, 1, 8, f2); p(14, -6, 1, 9, f2); p(6, -9, 3, 2, f3); p(1, -4, 2, 2, f3); p(12, -7, 2, 2, f3);
        } else if (z === 'ƒ') {  // seaweed, taller than the people
          [[2, 26, 0], [6, 34, 1], [10, 28, 0], [13, 20, 1]].forEach(([dx, hoch, f]) => { for (let i = 0; i < hoch; i += 2) p(dx + Math.round(Math.sin(i / 4 + dx) * 1.5), 14 - i, 3, 2, f ? '#3f9a6a' : '#2f7a55'); });
        } else if (z === 'µ') {  // stove with a boiling pot
          p(0, 3, 16, 13, '#565c6e'); p(0, 3, 16, 2, '#7d8698'); p(2, 8, 12, 6, '#2b2430'); p(4, 10, 8, 4, '#e8762c'); p(6, 11, 4, 3, '#ffd34d'); p(2, -5, 12, 8, '#8791a8'); p(2, -5, 12, 2, '#4f9a42'); p(3, -2, 2, 4, '#c9d0da'); p(0, -3, 2, 2, '#565c6e'); p(14, -3, 2, 2, '#565c6e'); p(5, -10, 2, 3, 'rgba(255,255,255,0.7)'); p(9, -13, 2, 4, 'rgba(255,255,255,0.7)');
        } else if (z === 'ø') {  // round table for guests, a candle in the middle
          p(7, 9, 2, 6, '#7b4a2a'); p(4, 14, 8, 1, '#5a3d27'); p(1, 1, 14, 9, '#ffffff'); p(0, 3, 16, 5, '#ffffff'); p(1, 9, 14, 2, '#c9d5e0'); p(2, 3, 4, 3, '#8fd0ff'); p(10, 4, 4, 3, '#8fd0ff'); p(7, 0, 2, 5, '#fff3c9'); p(7, -2, 2, 2, '#ffb03a');
        } else if (z === '¶') {  // giant shell with a pearl
          p(0, 9, 16, 6, '#e8b9c8'); p(1, -5, 14, 9, '#f3d3dd'); p(3, -8, 10, 4, '#f3d3dd'); [2, 5, 8, 11, 14].forEach(dx => p(dx, -5, 1, 9, '#c98aa0')); p(2, 4, 12, 6, '#8a4a62'); p(6, 4, 5, 5, '#ffffff'); p(9, 7, 2, 2, '#c9d0da'); p(0, 9, 16, 1, '#fff0f4'); p(1, 14, 14, 1, '#c98aa0');
        } else if (z === 'Ω') {  // a stork's nest with two eggs
          p(1, 7, 14, 7, '#8b5e3c'); p(0, 9, 16, 3, '#a9764a'); p(3, 14, 10, 1, '#6b4327'); [[1, 6, 5], [8, 5, 6], [2, 12, 6], [9, 13, 6], [5, 10, 7]].forEach(([a, c2, br], i) => p(a, c2, br, 1, i % 2 ? '#d8b07c' : '#6b4327')); p(4, 3, 4, 5, '#ffffff'); p(8, 4, 4, 4, '#f4ecd6'); p(5, 3, 1, 2, '#dbe6f0');
        } else if (z === '¥') {  // windsock
          p(3, -14, 2, 29, '#8791a8'); p(1, 14, 6, 2, '#565c6e'); [[5, -13, 4, 7, '#e8762c'], [9, -12, 4, 6, '#ffffff'], [13, -11, 3, 5, '#e8762c']].forEach(q => p(...q));
        } else if (z === '¢') {  // trolley with suitcases
          p(1, 11, 14, 2, '#8791a8'); p(14, 0, 1, 12, '#8791a8'); p(2, 13, 3, 3, DUNKEL); p(10, 13, 3, 3, DUNKEL); p(1, 5, 12, 6, '#0f766e'); p(1, 7, 12, 1, '#0b5a54'); p(3, 0, 9, 5, '#d92d20'); p(6, -1, 3, 1, '#7a1a12'); p(3, 2, 9, 1, '#a01c12'); p(5, 8, 3, 2, '#ffd34d');
        } else if (z === 'm') {  // snowman
          p(2, 6, 12, 10, '#ffffff'); p(1, 8, 14, 6, '#ffffff'); p(4, -2, 8, 9, '#ffffff'); p(2, 14, 12, 2, '#cfdbe8'); p(11, 0, 1, 6, '#dbe6f0');
          p(3, -4, 10, 2, DUNKEL); p(5, -9, 6, 5, DUNKEL); p(5, -6, 6, 1, '#d92d20'); p(5, 1, 1, 2, DUNKEL); p(9, 1, 1, 2, DUNKEL); p(7, 3, 4, 1, '#e8762c'); p(4, 6, 8, 2, '#d92d20'); p(10, 7, 2, 5, '#d92d20'); p(7, 10, 1, 1, DUNKEL); p(7, 13, 1, 1, DUNKEL); p(-2, 7, 4, 1, '#7b4a2a'); p(14, 6, 4, 1, '#7b4a2a');
        } else if (z === 'r') {  // slide: ladder on the left tile, slope on the right one
          if (an(x - 1, y) !== 'r') { p(4, -8, 2, 24, '#8791a8'); p(12, -8, 2, 24, '#8791a8'); for (let i = 0; i < 5; i++) p(5, -5 + i * 4, 8, 1, '#565c6e'); p(3, -9, 13, 2, '#d92d20'); }
          else { for (let i = 0; i < 14; i++) p(i, -7 + i * 1.5, 3, 4, '#ffd34d'); for (let i = 0; i < 14; i++) p(i, -8 + i * 1.5, 2, 1, '#d99a00'); p(12, 13, 5, 3, '#ffd34d'); }
        } else if (z === 'z') {  // fence
          p(0, 4, 16, 2, '#8b5e3c'); p(0, 10, 16, 2, '#8b5e3c'); [1, 6, 11].forEach(dx => { p(dx, 1, 4, 14, '#b98550'); p(dx + 1, 0, 2, 1, '#b98550'); p(dx + 3, 1, 1, 14, '#8b5e3c'); if (schnee) p(dx, -1, 4, 2, '#ffffff'); });
        } else if (z === 'i') {  // bench
          p(0, 3, 16, 3, '#a8703f'); p(0, 3, 16, 1, '#c98f56'); p(0, 8, 16, 4, '#a8703f'); p(0, 8, 16, 1, '#c98f56'); p(2, 6, 1, 9, '#3e4354'); p(13, 6, 1, 9, '#3e4354');
          if (schnee) p(1, 1, 14, 2, '#ffffff');
        } else if (z === 'j') {  // hedge
          const f = ort.jahreszeit === 'herbst' ? '#7d7a2f' : '#3f7a34';
          p(0, 1, 16, 15, f); p(0, 13, 16, 3, schatten(f, 0.7));
          for (let i = 0; i < 6; i++) p(Math.floor(zufall(x + i, y) * 14), 2 + Math.floor(zufall(y + i, x) * 10), 2, 1, schatten(f, i % 2 ? 1.3 : 0.8));
          if (schnee) p(0, -1, 16, 4, '#ffffff'); else p(0, 1, 16, 1, schatten(f, 1.3));
        } else if (z === 'V') {  // vending machine
          p(1, -8, 14, 23, '#b3261e'); p(1, -8, 14, 1, '#ff8f7f'); p(2, -6, 9, 13, '#142043'); [0, 4, 8].forEach((dy, i) => { ['#ffd34d', '#4f9a42', '#8fd0ff', '#ff9bc8'].forEach((f, k) => p(3 + k * 2, -5 + dy, 1, 3, k % 2 === i % 2 ? f : '#ffffff')); p(2, -2 + dy, 9, 1, '#565c6e'); }); p(12, -4, 2, 3, '#ffffff'); p(12, 1, 2, 1, '#241c33'); p(3, 10, 8, 3, '#241c33'); p(2, 15, 12, 1, '#5e120d');
        } else if (z === 'q') {  // big machine
          p(0, 5, 16, 11, '#4f7f6b'); p(0, 5, 16, 1, '#7fb09b'); p(2, -5, 9, 10, '#4f7f6b'); p(2, -5, 9, 1, '#7fb09b'); p(5, 5, 3, 5, '#c9d0da'); p(6, 10, 1, 3, '#8791a8'); p(12, 8, 2, 2, '#d92d20'); p(12, 11, 2, 2, '#15803d'); p(4, -3, 5, 3, '#ffd34d'); p(5, -2, 1, 1, DUNKEL); p(7, -2, 1, 1, DUNKEL); p(0, 14, 16, 2, '#2f4f43');
        } else if (z === 'u') {  // cable drum
          p(1, 2, 14, 13, '#c98f56'); p(3, 0, 10, 16, '#c98f56'); p(4, 4, 8, 8, '#e3b27d'); p(6, 6, 4, 4, '#7b4a2a'); p(1, 13, 13, 2, '#8b5e3c'); p(13, 12, 3, 2, '#2563eb'); p(3, 2, 10, 1, '#2563eb'); p(3, 13, 9, 1, '#2563eb');
        } else if (z === 'Ξ') {  // a giant painted Easter egg
          breit.push(() => {
          p(0, 13, 17, 3, 'rgba(36,28,51,0.2)');
          for (let k = 0; k < 28; k++) { const v = (k + 0.5) / 28, h = Math.round(9 * Math.sqrt(Math.max(0, 1 - ((v - 0.58) / (v < 0.58 ? 0.58 : 0.42)) ** 2))); if (!h) continue; const f = k < 7 ? '#ffd34d' : k < 10 ? '#ffffff' : k < 16 ? '#ec6ba6' : k < 19 ? '#ffffff' : '#2f9ec4'; p(8 - h, -13 + k, h * 2, 1, f); p(8 - h, -13 + k, Math.max(1, h >> 2), 1, 'rgba(255,255,255,0.45)'); p(8 + h - Math.max(1, h >> 1), -13 + k, Math.max(1, h >> 1), 1, 'rgba(36,28,51,0.12)'); }
          [[1, 0], [6, 1], [11, 0]].forEach(([a, c2]) => { p(a + 1, c2 - 1, 3, 3, '#ffffff'); p(a + 2, c2, 1, 1, '#ffd34d'); });
          });
        } else if (z === 'Ы') {  // ripe wheat
          p(0, 0, 16, 16, '#d9ab3e'); for (let k = 0; k < 8; k++) { const h2 = (k * 5 + x * 3 + y * 7) % 5; p(k * 2, h2, 1, 16 - h2, k % 2 ? '#c08c28' : '#edc864'); p(k * 2, h2 - 1, 1, 3, '#f7e08e'); }
          if (an(x, y + 1) !== 'Ы') p(0, 14, 16, 2, '#9a6d1e');
        } else if (z === 'Л') {  // a flying saucer on three legs, five tiles wide
          breit.push(() => {
          p(-24, 13, 64, 3, 'rgba(36,28,51,0.22)'); [-14, 7, 28].forEach(a => { p(a, 4, 2, 11, '#64748b'); p(a - 2, 14, 6, 2, '#475569'); });
          oval(g, X + 8, Y - 12, 15, 13, '#8ff0dc'); oval(g, X + 4, Y - 16, 5, 5, '#d5fff6'); oval(g, X + 8, Y - 1, 33, 8, '#94a3b8'); oval(g, X + 8, Y - 3, 31, 5, '#cbd5e1');
          [-18, -7, 5, 17, 28].forEach((a, i) => p(a, 1, 4, 3, ['#ffd34d', '#ec6ba6'][i % 2]));
          });
        } else if (z === 'Я') {  // a desk full of buttons with a lever
          p(0, 2, 16, 13, '#475569'); p(0, 2, 16, 2, '#94a3b8'); p(1, -6, 14, 8, '#0f172a'); p(2, -5, 12, 6, '#134e4a'); p(3, -3, 3, 1, '#5eead4'); p(6, -2, 4, 1, '#5eead4'); p(10, -4, 3, 1, '#5eead4');
          [[2, 6, '#f87171'], [6, 6, '#facc15'], [10, 6, '#4ade80'], [2, 10, '#60a5fa'], [6, 10, '#f87171']].forEach(([a, c2, f]) => p(a, c2, 3, 2, f)); p(12, 7, 1, 5, '#e2e8f0'); p(11, 5, 3, 3, '#d92d20');
        } else if (z === 'Ъ') {  // a tower of giant building blocks
          [[1, 5, '#2563eb', 'A'], [3, -5, '#ffd34d', 'B'], [2, -15, '#d92d20', 'C']].forEach(([a, c2, f, b]) => { p(a, c2, 11, 10, f); p(a, c2, 11, 1, 'rgba(255,255,255,0.45)'); p(a + 10, c2, 1, 10, 'rgba(36,28,51,0.25)'); p(a + 2, c2 + 2, 7, 6, '#fffdf2');
            const s = b === 'A' ? ['010', '101', '111', '101'] : b === 'B' ? ['110', '111', '101', '110'] : ['111', '100', '100', '111']; s.forEach((r, j) => [...r].forEach((k, i) => k === '1' && p(a + 4 + i, c2 + 3 + j, 1, 1, f))); });
        } else if (z === 'Й') {  // a giant slipper with a face
          p(0, 14, 16, 2, 'rgba(36,28,51,0.25)'); p(0, 4, 16, 10, '#c0579a'); p(1, 1, 9, 5, '#c0579a'); p(0, 12, 16, 2, '#7a2f5e'); p(10, 5, 5, 3, '#5a1f45'); p(1, 1, 9, 1, '#e089bf'); p(2, 4, 2, 3, '#ffffff'); p(6, 4, 2, 3, '#ffffff'); p(2, 5, 1, 2, DUNKEL); p(6, 5, 1, 2, DUNKEL); p(3, 9, 5, 1, DUNKEL); p(0, -3, 3, 5, '#e089bf'); p(7, -3, 3, 5, '#e089bf');
        } else if (z === 'Ч') {  // a coffin leaning on the wall, with a pillow and a name plate
          p(1, 14, 14, 2, 'rgba(36,28,51,0.25)'); p(4, -9, 8, 24, '#3b2417'); p(2, -5, 12, 14, '#3b2417'); p(3, 8, 10, 6, '#3b2417'); p(5, -8, 6, 22, '#8a5a36'); p(3, -4, 10, 12, '#8a5a36'); p(4, 8, 8, 5, '#8a5a36'); p(3, -4, 1, 12, '#a8703f'); p(5, -8, 6, 1, '#a8703f'); p(6, -3, 4, 3, '#ffd34d'); p(7, -2, 2, 1, '#a87500'); p(11, 3, 1, 3, '#ffd34d');
        } else if (z === 'И') {  // tomatoes on a stake
          p(3, 14, 10, 2, 'rgba(36,28,51,0.2)'); p(8, -9, 1, 24, '#a8703f'); p(4, -5, 8, 18, '#2f6b3c'); p(2, -1, 12, 11, '#3a7d47'); p(3, -3, 4, 3, '#57a35f'); p(9, 2, 4, 3, '#57a35f'); [[4, 0], [10, -3], [7, 4], [3, 7], [11, 8]].forEach(([a, c2]) => { p(a, c2, 3, 3, '#e23b2e'); p(a, c2, 1, 1, '#ff8a7a'); p(a + 1, c2 - 1, 1, 1, '#1f4d2a'); });
        } else if (z === 'Б') {  // tailor's dummy with a half-finished suit
          const f = ['#2563eb', '#d92d20', '#7c3aed', '#15803d'][(x * 3 + y) % 4];
          p(3, 14, 10, 2, 'rgba(36,28,51,0.25)'); p(7, 8, 2, 7, '#7b4a2a'); p(4, 14, 8, 1, '#7b4a2a'); p(4, -5, 8, 13, '#e6d3b0'); p(3, -4, 10, 6, '#e6d3b0'); p(8, -5, 4, 13, f); p(12, -4, 1, 6, f); p(6, -8, 4, 3, '#c9a06a'); p(7, -9, 2, 1, '#7b4a2a'); p(4, 6, 4, 1, '#ffffff'); p(5, -1, 1, 1, '#d92d20'); p(6, 2, 1, 1, '#d92d20'); p(8, -4, 1, 11, schatten(f, 0.75));
        } else if (z === 'Ц') {  // a rail with superhero costumes
          p(0, -7, 16, 1, '#8791a8'); if (an(x - 1, y) !== 'Ц') p(0, -7, 1, 23, '#565c6e'); if (an(x + 1, y) !== 'Ц') p(15, -7, 1, 23, '#565c6e');
          [0, 1, 2].forEach(i => { const f = ['#d92d20', '#2563eb', '#ffd34d', '#22c55e', '#7c3aed', '#ec6ba6', '#e8762c'][(x * 3 + i + y) % 7], q = 1 + i * 5; p(q + 1, -6, 1, 2, '#3e4354'); p(q, -4, 4, 14 + (i % 2) * 2, f); p(q + 3, -3, 1, 13, schatten(f, 0.72)); p(q + 1, 0, 2, 2, '#ffffff'); });
        } else if (z === 'Σ') {  // a paper lantern on a pole
          p(7, -6, 2, 21, '#7b4a2a'); p(5, 14, 6, 2, '#5a3d27'); p(7, -20, 2, 3, '#5a3d27'); oval(g, X + 7.5, Y - 11, 7, 7, '#f2a93b'); oval(g, X + 7.5, Y - 11, 5, 6, '#ffd34d'); p(4, -13, 2, 2, '#7a4a10'); p(9, -13, 2, 2, '#7a4a10'); p(5, -9, 5, 1, '#7a4a10'); p(2, -18, 12, 1, '#d92d20'); p(2, -5, 12, 1, '#d92d20');
        } else if (z === 'Ψ') {  // maypole with a wreath and ribbons
          breit.push(() => {
          p(3, 13, 11, 3, '#5a3d27'); p(7, -46, 3, 60, '#ffffff'); for (let k = 0; k < 10; k++) p(7, -46 + k * 6, 3, 3, '#2563eb');
          p(-2, -36, 21, 4, '#3f7a34'); p(-1, -37, 19, 1, '#6cc25c'); p(-2, -32, 21, 1, '#2f5f27'); [['#d92d20', -1], ['#ffd34d', 3], ['#ec6ba6', 12], ['#2563eb', 16]].forEach(([f, a], i) => p(a, -31, 2, 14 + (i % 2) * 5, f)); p(5, -54, 7, 9, '#3f7a34'); p(6, -57, 5, 4, '#4f9a42'); p(1, -36, 2, 2, '#ffd34d'); p(13, -36, 2, 2, '#ec6ba6');
          });
        } else if (z === 'L') {
          p(7, -8, 2, 24, '#3e4354'); p(4, -11, 8, 4, '#565c6e'); p(5, -8, 6, 2, '#ffe9a3'); p(5, 14, 6, 2, '#3e4354');
        }
      }
      breit.forEach(male => male());
    }
    return c;
  }

  /** For every tile: is it outdoors? Snow, leaves and the dark of the night fall only there. */
  function draussen(karte) {
    const an = (x, y) => (karte[y] || '')[x] || '#';
    return karte.map((zeile, y) => [...zeile].map((z, x) => {
      if (AUSSEN.includes(z) || 'EfZXzj34568%?=+&@/|'.includes(z)) return true;
      if (WAND.includes(z) || '#.,:_D'.includes(z)) return false;
      return [[0, 1], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0]].map(([dx, dy]) => an(x + dx, y + dy)).filter(n => ('.,:_*' + AUSSEN).includes(n)).slice(0, 1).some(n => AUSSEN.includes(n));
    }));
  }

  // ------------------------------------------------------------------ small things to find (12 × 12)
  const FARBEN = { k: DUNKEL, w: '#ffffff', r: '#d92d20', R: '#a01c12', b: '#2563eb', B: '#1f3f8f', g: '#4f9a42', G: '#2f5f27', y: '#ffd34d', Y: '#d99a00',
    o: '#e8762c', n: '#7b4a2a', N: '#5a3d27', h: '#c9d0da', d: '#565c6e', p: '#ec6ba6', s: '#f1c9a5' };
  const DINGE = {
    glocke: ['.....yy.....', '....y..y....', '.....yy.....', '....yyyy....', '...yywyyY...', '...ywyyyY...', '..yywyyyYY..', '..yyyyyyYY..', '.yyyyyyyyYY.', '.YYYYYYYYYY.', '.....nn.....', '............'],
    blume: ['...rr..yy...', '..rRRryYYy..', '..rRRryYYy..', '...rrppyy...', '....pppp.g..', '..g.ppppgg..', '..gg.gg.g...', '...gggggg...', '....wwww....', '....wggw....', '....wggw....', '.....ww.....'],
    ei: ['............', '....yyyy....', '...yyyyyy...', '..wwwwwwww..', '..pppppppp..', '.pppwppwppp.', '.pppppppppp.', '.wwwwwwwwww.', '.bbbbbbbbbb.', '..bbbbbbbb..', '...bbbbbb...', '............'],
    stiefel: ['....gg.oo...', '...ggyyoo...', '..wwwwwwww..', '..rrrrrrrr..', '..rrrrrrrr..', '..rrrrrrr...', '..rrrrrrr...', '..rrrrrrrr..', '..rrrrrrrrr.', '..rrrrrrrrrr', '..nnnnnnnnnn', '............'],
    laterne: ['.....nn.....', '....rrrr....', '...yyyyyy...', '..yyooooyy..', '..yokookoy..', '..yooooooy..', '..yokkkkoy..', '..yyooooyy..', '...yyyyyy...', '....rrrr....', '............', '............'],
    moehre: ['........g.g.', '.......ggg..', '......googg.', '.....oooo...', '....ooooo...', '...oorooo...', '...ooooo....', '..ooroo.....', '..oooo......', '.oooo.......', '.oo.........', '............'],
    pfeife: ['............', '..yy........', '.y..y.......', '.y..y.......', '..yyhhhhhhhh', '...hhhhhhhhh', '..hhhhkkhhhh', '..hhhhkkhh..', '..hhhhhhhh..', '..dhhhhhhd..', '...dhhhhd...', '....dddd....'],
    wurst: ['............', '............', '.........oo.', '........oooo', '..ssss.oooRs', '.ssssooooRss', 'sssooooRsss.', 'ssooooRsss..', '.oooRssss...', '.ooRssss....', '..oo........', '............'],
    mond: ['....yyyy....', '..yyyyy.....', '.yyyyy......', '.yyyy.....w.', 'yyyyy.......', 'yyyyy..w....', 'yyyyy.......', 'yyyyyy....y.', '.yyyyyyyyyy.', '.yyyyyyyyy..', '..yyyyyyy...', '....yyyy....'],
    stern: ['.....yy.....', '.....yy.....', '....yyyy....', '....yyyy....', 'yyyyyyyyyyyy', '.yyyywwyyyy.', '..yyywyyyy..', '...yyyyyy...', '...yyyyyy...', '..yyyYYyyy..', '..yyY..Yyy..', '.yY......Yy.'],
    sonne: ['.....yy.....', '.y...yy...y.', '..y......y..', '....yyyy....', '...yyyyyy...', 'yy.yyyyyy.yy', 'yy.yyyyyy.yy', '...yyyyyy...', '....yyyy....', '..y......y..', '.y...yy...y.', '.....yy.....'],
    muenzen: ['....yyyy....', '..yyYYYYyy..', '..yYyyyyYy..', '..yyYYYYyy..', '..YyyyyyyY..', '..yyYYYYyy..', '..YyyyyyyY..', '..yyYYYYyy..', '..YyyyyyyY..', '..yyYYYYyy..', '...YYYYYY...', '............'],
    urkunde: ['wwwwwwwwwwww', 'whhhhhhhhhhw', 'wwwwwwwwwwww', 'wwhhhhhhhhww', 'wwwwwwwwwwww', 'wwhhhhhhhhww', 'wwwwwwwwwwww', 'wwwwwwwwrrww', 'whhhhwwrrrrw', 'wwwwwwwwrrww', 'wwwwwwwrwwrw', '.......r..r.'],
    helm: ['............', '....yyyy....', '...yyYYyy...', '..yyyYYyyy..', '.yyyyYYyyyy.', '.yyyyYYyyyy.', '.yyyyYYyyyy.', 'YYYYYYYYYYYY', 'yyyyyyyyyyyy', '............', '............', '............'],
    gruppe: ['............', '.nn......kk.', 'nnnn.yy.kkkk', 'npp.yyyy.ppk', '.pp.yppy.pp.', '.pp..pp..pp.', 'rrrr.pp.gggg', 'rrrrbbbbgggg', 'rrrrbbbbgggg', 'rrrbbbbbbggg', 'rrrbbbbbbggg', '............'],
    stifte: ['.k..k..k....', '.r..b..g....', 'rrRbbBggG...', 'rrRbbBggG...', 'rrRbbBggG...', 'rrRbbBggG...', 'rrRbbBggG...', 'rrRbbBggG...', 'yyyyyyyyyyyy', 'yYyyyyyyyyYy', 'yyyyyyyyyyyy', 'YYYYYYYYYYYY'],
    radierer: ['............', '......bbbb..', '.....bbbbBB.', '....bbbbBBB.', '...wwbbBBB..', '..ppwwBBB...', '.pppppwB....', 'ppppppp.....', 'pppppp......', '.pppp.......', '..pp....h.h.', '.........h..'],
    schokolade: ['............', '.nnNnnNnnN..', '.nnNnnNnnN..', '.NNNNNNNNN..', '.nnNnnNnnN..', '.nnNnnNnnN..', '.rrrrrrrrr..', '.rywywywyr..', '.rwywywywr..', '.rrrrrrrrr..', '.RRRRRRRRR..', '............'],
    seil: ['rr........rr', 'rr........rr', 'rr........rr', '.y........y.', '.Y........Y.', '.y........y.', '.Y........Y.', '.y........y.', '..Y......Y..', '..yY....Yy..', '....yYyY....', '............'],
    ball: ['....rrrr....', '..rrrrwwww..', '.rrrrwwwwww.', '.rrrwwwwwbb.', 'rrrwwwwwbbbb', 'rrywwwwbbbbb', 'yyyywwbbbbbb', 'yyyyyybbbbbb', '.yyyyygbbbb.', '.yyyyggggbb.', '..yyggggg...', '....gggg....'],
    kaffee: ['..h..h......', '...h..h.....', '..h..h......', '............', 'wwwwwwwww...', 'wnnnnnnnwww.', 'wwwwwwwww.w.', 'wwwwwwwww.w.', 'wwwwwwwwwww.', '.wwwwwww....', '.hhhhhhh....', '............'],
    hammer: ['............', '.ddddddd....', 'dddddddddd..', 'dhhddddddd..', '.ddddddd....', '....nn......', '....nn......', '....nn......', '....nN......', '....nN......', '....nN......', '....NN......'],
    brokkoli: ['....gggg....', '..ggGggGgg..', '.gGggggggGg.', 'ggggGggGgggg', 'gGggggggggGg', '.gggGggGggg.', '..ggggggg...', '...gyyyg....', '....yyy.....', '....yyy.....', '....yyy.....', '.....y......'],
    brief: ['............', '.wwwwwwwwww.', '.whhhhhhhhw.', '.wwwwwwwwww.', '.whhhhhhwww.', '.wwwwwwwwww.', '.wrrrrrrrrw.', '.wwwwwwwwww.', '.whhhhwwrrw.', '.wwwwwwwrrw.', '.wwwwwwwwww.', '............'],
    buch: ['............', '.bbbbbbbbb..', '.bBbbbbbbbw.', '.bBbyyyybbw.', '.bBbbbbbbbw.', '.bBbyyybbbw.', '.bBbbbbbbbw.', '.bBbbbbbbbw.', '.bBbbbbbbbw.', '.bbbbbbbbbw.', '..wwwwwwwww.', '............'],
    schluessel: ['............', '...yyy......', '..y...y.....', '..y...y.....', '..y...y.....', '...yyy......', '....y.......', '....y.......', '....yyy.....', '....y.......', '....yyy.....', '............'],
    ordner: ['rrrrrrrr....', 'rrrrrrrrr...', 'rwwwwwwrr...', 'rwkkkkwrr...', 'rwwwwwwrr...', 'rrrrrrrrr...', 'rrrkkrrrr...', 'rrkwwkrrr...', 'rrkwwkrrr...', 'rrrkkrrrr...', 'rrrrrrrrr...', 'RRRRRRRRR...'],
    handschuh: ['............', '...r.r.r....', '...r.r.r.r..', '...rrrrr.r..', '.r.rrrrrrr..', '.rrrrrrrrr..', '..rrrrrrrr..', '...rrrrrr...', '...rrrrr....', '...wwwww....', '...wwwww....', '............'],
    paket: ['............', '.nnnnyynnnn.', '.nnnnyynnnn.', '.nnnnyynnnn.', '.NNNNYYNNNN.', '.nnnnyynnnn.', '.nnnnnnnnnn.', '.nwwwwnnnnn.', '.nwhhwnnnnn.', '.nwwwwnnnnn.', '.NNNNNNNNNN.', '............'],
    handy: ['..kkkkkkk...', '..kbbbbbk...', '..kbwwbbk...', '..kbbbbbk...', '..kbbwwbk...', '..kbbbbbk...', '..kbwwbbk...', '..kbbbbbk...', '..kkkkkkk...', '..kkkhkkk...', '..kkkkkkk...', '............'],
    klammer: ['....bbbb....', '...b....b...', '...b.bb.b...', '...bb..bb...', '...bb..bb...', '...bb..bb...', '...bb..bb...', '...bb..bb...', '...b...bb...', '...b....b...', '....bbbb....', '............'],
    lupe: ['...dddd.....', '..dwwbbd....', '.dwwbbbbd...', '.dwbbbbbd...', '.dbbbbbbd...', '.dbbbbbwd...', '..dbbbwd....', '...ddddnn...', '........nn..', '.........nn.', '..........nn', '............'],
    stempel: ['....nnn.....', '...nnnnn....', '...nnnnn....', '....nnn.....', '....NNN.....', '....NNN.....', '...nnnnn....', '..nnnnnnn...', '..NNNNNNN...', '..kkkkkkk...', '............', '.rrrrrrrrr..'],
  };
  const lager = new Map();
  /** One of the DINGE as a small canvas with a dark outline (14 × 14). */
  function ding(name) {
    if (!lager.has(name)) {
      const c = flaeche(14, 14), g = c.getContext('2d');
      (DINGE[name] || DINGE.brief).forEach((zeile, y) => [...zeile].forEach((f, x) => { if (f !== '.') { g.fillStyle = FARBEN[f]; g.fillRect(x + 1, y + 1, 1, 1); } }));
      lager.set(name, umriss(c));
    }
    return lager.get(name);
  }

  // ------------------------------------------------------------------ animals and vehicles, drawn facing left
  function gespiegelt(name, breite, hoehe, rechts, phase, zeichne) {
    const key = name + rechts + phase;
    if (!lager.has(key)) {
      const c = flaeche(breite, hoehe), g = c.getContext('2d');
      zeichne((x, y, b, h, f) => { g.fillStyle = f; g.fillRect(x + 1, y + 1, b, h); }, g);
      let fertig = umriss(c);
      if (rechts) {
        const s = flaeche(breite, hoehe), sg = s.getContext('2d');
        sg.translate(breite, 0);
        sg.scale(-1, 1);
        sg.drawImage(fertig, 0, 0);
        fertig = s;
      }
      lager.set(key, fertig);
    }
    return lager.get(key);
  }
  /** hund, katze, ente, schmetterling, ren, kamel, fisch or mammut (bigger than a tile); phase 0 or 1 moves the legs. */
  const tier = (art, rechts, phase) => art === 'mammut' ? gespiegelt(art, 32, 24, rechts, phase, p => {
    const f = '#8a5a36', f2 = '#6b4327', f3 = '#a87347';
    p(9, 4, 19, 12, f); p(13, 1, 12, 4, f); p(28, 7, 2, 7, f2); p(3, 3, 10, 10, f); p(5, 0, 7, 4, f3); p(9, 5, 4, 6, f2); p(5, 6, 1, 2, DUNKEL);
    p(1, 9, 3, 9, f); p(0, 16, 2, 4, f2); [[4, 12], [3, 14], [2, 16], [4, 17]].forEach(([x, y]) => p(x, y, 3, 2, '#f5ecd8'));
    for (let x = 9; x < 28; x += 3) p(x, 15, 2, 3 + x % 2, f2); p(14, 3, 8, 1, f3);
    p(10 + phase, 17, 4, 6, f); p(15 - phase, 17, 3, 6, f2); p(21 + phase, 17, 4, 6, f); p(26 - phase, 17, 3, 6, f2);
  }) : gespiegelt(art, 18, 14, rechts, phase, p => {
    if (art === 'fisch') { const f = '#f2a93b', f2 = '#ffffff'; p(3, 3 + phase, 9, 6, f); p(1, 5 + phase, 3, 3, f); p(5, 2 + phase, 5, 1, '#d9741f'); p(6, 3 + phase, 2, 6, f2); p(10, 4 + phase, 1, 4, f2); p(12, 5 + phase, 2, 2, f); p(13, 2 + phase, 3, 3, '#d9741f'); p(13, 7 + phase, 3, 3, '#d9741f'); p(3, 5 + phase, 1, 1, DUNKEL); return; }
    if (art === 'kamel') { const f = '#c98f56', f2 = '#a8703f'; p(5, 5, 11, 4, f); p(8, 2, 5, 3, f); p(9, 1, 3, 1, f); p(3, 2, 2, 6, f); p(0, 1, 5, 3, f); p(0, 3, 1, 1, f2); p(2, 1, 1, 1, DUNKEL); p(7, 4, 7, 2, '#d92d20'); p(7, 5, 7, 1, '#ffd34d'); p(6 + phase, 9, 1, 4, f2); p(8 - phase, 9, 1, 4, f); p(12 + phase, 9, 1, 4, f2); p(15 - phase, 9, 1, 4, f); return; }
    if (art === 'ren') { const f = '#8a5a36', f2 = '#6b4327'; p(5, 5, 11, 4, f); p(14, 4, 3, 2, '#f3efe6'); p(4, 3, 4, 4, f); p(1, 3, 5, 3, f); p(0, 4, 2, 2, '#d92d20'); p(3, 3, 1, 1, DUNKEL); p(5, 0, 1, 3, '#d9b98a'); p(3, 0, 5, 1, '#d9b98a'); p(3, -1, 1, 1, '#d9b98a'); p(7, -1, 1, 1, '#d9b98a'); p(6 + phase, 9, 2, 4, f2); p(8 - phase, 9, 1, 4, f); p(12 - phase, 9, 2, 4, f2); p(15, 9, 1, 4 - phase, f); return; }
    if (art === 'schmetterling') { const h = phase ? 3 : 7; p(8, 5, 2, 7, DUNKEL); p(6, 3, 1, 2, DUNKEL); p(11, 3, 1, 2, DUNKEL); p(8 - h, 2, h, 5, '#f2a93b'); p(10, 2, h, 5, '#f2a93b'); p(9 - h, 7, h - 1, 4, '#d9612b'); p(10, 7, h - 1, 4, '#d9612b'); p(9 - h, 3, 2, 2, '#2563eb'); p(8 + h, 3, 2, 2, '#2563eb'); return; }
    if (art === 'ente') { p(5, 6, 9, 4, '#f3efe6'); p(13, 5, 2, 2, '#f3efe6'); p(4, 2, 4, 5, '#2f7a4f'); p(2, 4, 2, 1, '#e8762c'); p(5, 3, 1, 1, DUNKEL); p(7, 10, 1, 2, '#e8762c'); p(10, 10, 1, 2 - phase, '#e8762c'); return; }
    const [f, f2] = art === 'hund' ? ['#b9783f', '#8b5529'] : ['#6b7080', '#4b5060'];
    p(4, 5, 10, 4, f); p(1, 2, 5, 5, f); p(1, art === 'hund' ? 2 : 1, 1, 2, f2); p(5, art === 'hund' ? 2 : 1, 1, art === 'hund' ? 3 : 2, f2); p(2, 4, 1, 1, DUNKEL); p(0, 5, 1, 1, DUNKEL);
    p(4 + phase, 9, 2, 3, f2); p(7 - phase, 9, 1, 3, f); p(11 - phase, 9, 2, 3, f2); p(13, 9, 1, 3 - phase, f);
    if (art === 'hund') p(14, 3, 1, 3, f2); else { p(14, 1, 1, 5, f2); p(13, 0, 2, 1, f2); }
  });
  /** rad (somebody on a bicycle) or auto; nr chooses the colours. */
  const fahrzeug = (art, rechts, phase, nr) => art === 'auto'
    ? gespiegelt('auto' + nr % 4, 34, 20, rechts, 0, p => {
      const f = ['#d92d20', '#2563eb', '#e9eef4', '#d99a00'][nr % 4];
      p(1, 7, 30, 8, f); p(8, 1, 16, 7, f); p(9, 2, 6, 5, '#9cc4dd'); p(17, 2, 6, 5, '#9cc4dd'); p(1, 12, 30, 3, schatten(f, 0.75)); p(0, 9, 2, 2, '#ffe9a3'); p(30, 9, 2, 2, '#ff8f7f');
      [5, 22].forEach(x => { p(x, 12, 6, 6, '#2b2e3a'); p(x + 2, 14, 2, 2, '#c9d0da'); });
    })
    : gespiegelt('rad' + nr % 5, 26, 28, rechts, phase, (p, g) => {
      const [jacke, haar, haut, helm] = [['#d99a00', '#6b4a2f', '#f1c9a5', '#d92d20'], ['#15803d', '#d8a441', '#f3d0b0', null], ['#4338ca', '#2b2230', '#c98d5e', '#ffffff'], ['#db2777', '#8b4a22', '#f1c9a5', '#2563eb'], ['#565c6e', '#a9adba', '#f3cdb4', null]][nr % 5];
      g.strokeStyle = '#2b2e3a'; g.lineWidth = 1.6;
      [6.5, 18.5].forEach(x => { g.beginPath(); g.arc(x, 20.5, 4.6, 0, 7); g.stroke(); });
      p(6, 14, 2, 6, '#d92d20'); p(7, 15, 9, 1, '#d92d20'); p(11, 19, 7, 1, '#d92d20'); p(4, 12, 5, 1, '#3e4354'); p(14, 13, 4, 1, '#3e4354');
      p(11, 14, 4, 2, '#39406b'); p(phase ? 9 : 11, 15, 2, 5, '#39406b'); p(phase ? 8 : 10, 20, 3, 1, DUNKEL);
      p(10, 7, 6, 8, jacke); p(6, 9, 6, 2, schatten(jacke, 0.82)); p(4, 10, 2, 2, haut);
      p(9, 0, 6, 7, haut); p(10, 3, 1, 2, DUNKEL); p(12, 1, 4, 5, haar); p(9, 0, 7, 2, helm || haar);
    });

  /** A big actor for the silent film, 46 × 54, looking to the right. h: blick, gesicht, haende, haltung (names in abenteuer-regie.js). */
  const posen = new Map();
  function pose(a, h) {
    const key = JSON.stringify([a, h.blick, h.gesicht, h.haende, h.haltung, h.wippt]);
    if (posen.has(key)) return posen.get(key);
    const c = flaeche(46, 54), g = c.getContext('2d');
    const krumm = h.haltung === 'krumm', hocke = h.haltung === 'hocke', beugt = h.haltung === 'beugen';
    const dy = (hocke ? 11 : krumm ? 2 : 0) + (h.wippt || 0);
    const roh = (x, y, b, hh, f) => { g.fillStyle = f; g.fillRect(x + 1, y + 1, b, hh); };
    const p = (x, y, b, hh, f) => roh(x, y + dy, b, hh, f);
    const hose2 = schatten(a.hose, 0.82), hemd = a.jacke || a.hemd, hemd2 = schatten(hemd, 0.8);
    if (a.umhang) for (let y = 22; y < 47; y++) roh(3 + Math.round((47 - y) * 0.18), y + (hocke ? 6 : krumm ? 2 : 0), 12, 1, y % 9 < 2 ? schatten(a.umhang, 0.82) : a.umhang);  // cape
    // legs
    if (hocke) { roh(9, 43, 9, 5, hose2); roh(14, 42, 11, 5, a.hose); roh(21, 45, 4, 6, a.hose); roh(10, 47, 4, 4, hose2); roh(9, 50, 7, 2, DUNKEL); roh(21, 50, 7, 2, DUNKEL); }
    else { roh(11, 36, 4, 15, hose2); roh(17, 36, 4, 15, a.hose); roh(10, 50, 6, 2, DUNKEL); roh(17, 50, 6, 2, DUNKEL); }
    // body; bent over it leans to the right in slices
    const vor = y => (beugt ? Math.round((37 - y) * 0.42) : krumm ? Math.round((37 - y) * 0.12) : 0);
    for (let y = 22; y < 38; y++) p(10 + vor(y), y, 12, 1, y > 35 ? hemd2 : hemd);
    if (a.jacke) { p(15 + vor(24), 22, 4, 12, '#f4f4f8'); p(16 + vor(24), 23, 2, 7, a.hemd); }
    const S = vor(24), k = (beugt ? 7 : krumm ? 3 : 0), ky = beugt ? 5 : krumm ? 3 : 0;
    // head, three quarters to the right
    const q = (x, y, b, hh, f) => p(x + k, y + ky, b, hh, f);
    q(13, 20, 6, 3, schatten(a.haut, 0.82)); q(9, 8, 14, 13, a.haut); q(10, 20, 12, 1, schatten(a.haut, 0.88)); q(8, 13, 2, 4, schatten(a.haut, 0.9));
    if (a.frisur === 'lang' || a.frisur === 'tuch') q(6, 7, 5, 19, a.haar);
    if (a.frisur === 'glatze') { q(8, 11, 2, 7, a.haar); q(10, 7, 12, 1, a.haut); } else {
      q(9, 5, 14, 5, a.haar); q(7, 6, 4, 9, a.haar); q(11, 5, 7, 1, schatten(a.haar, 1.25)); q(20, 9, 3, 2, a.haar);
      if (a.frisur === 'dutt') { q(11, 1, 7, 5, a.haar); q(12, 1, 4, 1, schatten(a.haar, 1.25)); }
      if (a.frisur === 'locken') { q(6, 5, 4, 12, a.haar); [8, 13, 18].forEach(x => q(x, 3, 4, 3, a.haar)); q(22, 7, 2, 4, a.haar); }
    }
    if (a.bart) { q(10, 17, 13, 4, a.haar); q(15, 17, 7, 2, a.haut); }
    // eyes: white with a pupil that shows where one looks
    if (a.maske) q(9, 9, 14, 7, a.maske);
    if (a.schal) { q(10, 20, 12, 4, a.schal); q(18, 23, 4, 7, schatten(a.schal, 0.85)); }
    const [ax, ay] = { an: [2, 1], boden: [1, 2], weg: [0, 1], starr: [2, 1] }[h.blick] || [1, 1], gross = h.blick === 'starr' ? 1 : 0;
    [13, 18].forEach(x => {
      q(x, 11 - gross, 4, 4 + gross, '#ffffff');
      q(x + ax, 11 + ay, 2, 2, DUNKEL);
      if (h.blick === 'boden') q(x, 10, 4, 2, schatten(a.haut, 0.85));
      const zorn = h.gesicht === 'genervt';
      q(x, zorn ? (x === 13 ? 9 : 10) : 9 - gross, 4, 1, schatten(a.haar, 0.7));
      if (a.brille) { q(x, 15, 4, 1, '#39406b'); q(x - 1, 11, 1, 4, '#39406b'); q(x + 4, 11, 1, 4, '#39406b'); }
    });
    const rot = '#8f2d2d';
    if (h.gesicht === 'laecheln') { q(15, 17, 1, 1, rot); q(16, 18, 4, 1, rot); q(20, 17, 1, 1, rot); }
    else if (h.gesicht === 'breit') { q(13, 16, 9, 1, rot); q(13, 17, 9, 2, '#ffffff'); q(14, 19, 7, 1, rot); }
    else if (h.gesicht === 'genervt') { q(16, 17, 4, 1, rot); q(15, 18, 1, 1, rot); q(20, 18, 1, 1, rot); }
    else q(16, 18, 4, 1, rot);
    hutGross(a, q);
    // arms
    const arm = (x, y, b, hh) => p(x + S, y, b, hh, hemd2), hand = (x, y) => p(x + S, y, 3, 3, a.haut), hinten = () => { arm(8, 23, 3, 12); hand(8, 34); };
    const was = h.haende;
    if (was === 'geben') { hinten(); arm(20, 25, 10, 3); hand(30, 25); }
    else if (was === 'schulter') { hinten(); arm(20, 22, 13, 3); hand(33, 21); hand(33, 23); }
    else if (was === 'zeigen') { hinten(); arm(20, 24, 9, 3); hand(29, 24); p(32 + S, 24, 4, 1, a.haut); }
    else if (was === 'arme') { arm(8, 23, 3, 6); arm(21, 23, 3, 6); arm(8, 28, 16, 3); arm(10, 26, 12, 2); hand(21, 25); hand(8, 29); p(9 + S, 28, 14, 1, schatten(hemd, 0.6)); }
    else if (was === 'tasche') { arm(8, 23, 3, 12); arm(21, 23, 3, 12); p(9, 35, 4, 3, hose2); p(19, 35, 4, 3, hose2); }
    else if (was === 'handy') { hinten(); arm(20, 24, 3, 7); arm(21, 29, 6, 3); hand(26, 28); p(26 + S, 23, 4, 6, DUNKEL); p(27 + S, 24, 2, 4, '#8fd0ff'); }
    else if (was === 'offen') { arm(8, 23, 3, 7); arm(9, 29, 6, 3); hand(14, 29); arm(21, 23, 3, 7); arm(21, 29, 4, 3); hand(25, 28); }
    else { hinten(); arm(21, 23, 3, 12); hand(21, 34); }
    const fertig = umriss(c);
    posen.set(key, fertig);
    return fertig;
  }
  function hutGross(a, q) { if (a.hut === 'koch') { q(9, 4, 14, 4, '#ffffff'); q(7, 0, 18, 5, '#ffffff'); q(12, 2, 1, 5, '#c9d5e0'); q(18, 2, 1, 5, '#c9d5e0'); q(9, 7, 14, 1, '#c9d5e0'); } if (a.hut === 'zipfel') { const f = a.hutfarbe || '#d92d20'; q(8, 5, 16, 3, '#ffffff'); q(9, 1, 14, 4, f); q(6, 0, 11, 3, f); q(5, 2, 3, 6, schatten(f, 0.78)); q(4, 7, 4, 4, '#ffffff'); } if (a.hut === 'pharao') { q(8, 0, 16, 6, '#ffd34d'); q(8, 2, 16, 1, '#2563a8'); q(6, 3, 4, 17, '#ffd34d'); q(22, 3, 3, 17, '#ffd34d'); [7, 11, 15].forEach(y => { q(6, y, 4, 1, '#2563a8'); q(22, y, 3, 1, '#2563a8'); }); q(16, 0, 2, 4, '#d99a00'); } if (a.hut === 'krone') { q(10, 2, 12, 4, '#ffd34d'); [10, 15, 20].forEach(x => q(x, 0, 2, 3, '#ffd34d')); } }

  window.abenteuerBilder = { T, flaeche, figur, pose, portrait, handyBild, schatten, maleWelt, draussen, ding, DINGE, tier, fahrzeug, AUSSEN };
})();
