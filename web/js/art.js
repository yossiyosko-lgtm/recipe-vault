// איורי מנות במבט מלמעלה. נוצרים בקוד, ולכן קטנים, חדים בכל גודל וזמינים אופליין.
// כל מתכון מקבל ציור קבוע לפי השם, הקטגוריה והמזהה שלו.

const f = n => +n.toFixed(1);
function rng(seed) {
  let h = 2166136261; for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
const dot = (x, y, r, c, o) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${c}"${o ? ` opacity="${o}"` : ''}/>`;
const ring = (x, y, r, c, w, o) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="none" stroke="${c}" stroke-width="${w}"${o ? ` opacity="${o}"` : ''}/>`;
const line = (d, c, w, o) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${o ? ` opacity="${o}"` : ''}/>`;
const shape = (d, c, o) => `<path d="${d}" fill="${c}"${o ? ` opacity="${o}"` : ''}/>`;
const box = (w, h, r, c) => `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
const at = (x, y, a, s, body) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(a)}) scale(${f(s * 10) / 10})">${body}</g>`;

/* ---------- מצרכים, מצוירים סביב 0,0 ---------- */
const I = {
  parsley: () => shape('M0 1C-8 -1-9-8-4-9-3-14 3-14 4-9 9-8 8-1 0 1Z', '#3f9a4b') + line('M0-7V7', '#2b7338', 1.4),
  leaf: (c = '#4d8a3c') => shape('M0-13C8-7 8 6 0 13-8 6-8-7 0-13Z', c) + line('M0-10V11', '#ffffff', 1, .35),
  rosemary: () => line('M0-16V16', '#3d6b3f', 2) + [-12, -7, -2, 3, 8].map(y => line(`M0 ${y + 4}L-7 ${y}M0 ${y + 4}L7 ${y}`, '#5b9457', 2.6)).join(''),
  carrot: () => dot(0, 0, 8, '#f08a24') + dot(0, 0, 5.4, '#f9a647') + dot(0, 0, 2, '#e87b14'),
  potato: () => box(17, 14, 5, '#f3d275') + box(11, 8, 3, '#fae3a0'),
  barley: () => shape('M0-3.6C3-2 3 2 0 3.6-3 2-3-2 0-3.6Z', '#fff3d3') + line('M0-2V2', '#d9b877', .9),
  bean: () => shape('M-7-2C-6-7 6-7 7-1 8 4 3 6 1 2-1 0-3 5-6 4-9 3-8 0-7-2Z', '#f1ddb8') + shape('M-5-2C-4-4 1-5 3-3', '#fff', .5),
  redbean: () => shape('M-7-2C-6-7 6-7 7-1 8 4 3 6 1 2-1 0-3 5-6 4-9 3-8 0-7-2Z', '#8d2f26') + dot(-3, -2, 1.3, '#fff', .45),
  chickpea: () => dot(0, 0, 5.6, '#e3b45c') + dot(-1.2, -1.2, 3.8, '#f0ca7d') + line('M2 1Q4 3 3 5', '#b98835', 1.2),
  garlic: () => shape('M0-11C5-6 8 1 6 7 4 11-4 11-6 7-8 1-5-6 0-11Z', '#fff6e2') + shape('M1-8C5-3 6 3 4 8 2 9 1 9 0 9 3 3 3-3 1-8Z', '#e9d3a8'),
  roastgarlic: () => shape('M0-11C5-6 8 1 6 7 4 11-4 11-6 7-8 1-5-6 0-11Z', '#f0bf62') + shape('M1-8C5-3 6 3 4 8 2 9 1 9 0 9 3 3 3-3 1-8Z', '#cf8f35') + shape('M-3-2C-4 1-4 4-3 6', '#fff', .5),
  onion: () => ring(0, 0, 8, '#f6e6f0', 2.6) + ring(0, 0, 4, '#e7bfd8', 2),
  pepper: (c = '#d8301f') => ring(0, 0, 7, c, 3.4) + line('M0-5V-2M4 3L2 1M-4 3L-2 1', c, 2),
  redsquare: () => box(12, 11, 2.5, '#d93a24') + box(8, 3, 1.5, '#f2705a'),
  chili: () => shape('M-15 3C-8-7 6-9 15-2 8-3-2 0-15 3Z', '#c9201a') + shape('M-9-1C-3-5 5-6 10-3', '#ff8a70', .7) + line('M14-2Q18-4 19-8', '#4b8b3b', 2.6),
  chiliring: () => ring(0, 0, 4, '#d42a1d', 2.4) + dot(0, 0, 1.3, '#ffe9b0'),
  tomato: () => shape('M-9-3C-7-9 6-10 9-4 11 3 5 9-2 8-9 8-11 3-9-3Z', '#e2402a') + shape('M-5-3C-3-6 3-6 5-3 3 0-3 1-5-3Z', '#f77d5c'),
  eggplant: () => box(16, 14, 3, '#5b2a63') + box(11, 9, 2.5, '#d9b98a') + dot(-2, 0, .9, '#9c7444') + dot(2, 1.6, .9, '#9c7444'),
  egg: () => shape('M0-13C9-13 12-2 11 4 9 13-9 13-11 4-12-2-9-13 0-13Z', '#fffdf6') + dot(0, 2, 6.4, '#f7b52c') + dot(-1.8, .4, 2, '#ffd873'),
  brownegg: () => shape('M0-14C9-13 12-2 11 4 9 13-9 13-11 4-12-2-9-13 0-14Z', '#b5713f') + shape('M-6-5C-4-9-1-10 1-10', '#fff', .45),
  zucchini: () => dot(0, 0, 10, '#3f7d3a') + dot(0, 0, 8, '#d5e7a4') + [0, 72, 144, 216, 288].map(a => dot(4 * Math.cos(a / 57.3), 4 * Math.sin(a / 57.3), 1, '#a3bf66')).join(''),
  lemon: () => dot(0, 0, 12, '#f5c928') + dot(0, 0, 10, '#fff3b8') + [0, 60, 120, 180, 240, 300].map(a => `<g transform="rotate(${a})">${shape('M0-1.5L3-8Q0-9.6-3-8Z', '#f9d94a')}</g>`).join(''),
  meat: () => box(26, 22, 6, '#6e2f1e') + box(21, 16, 5, '#94452b') + line('M-6-4Q0-7 6-3M-7 2Q0-1 7 3', '#c4714c', 1.8, .8),
  drum: () => shape('M-4-20C10-24 20-10 14 4 10 13 4 13 2 20L-6 18C-5 10-14 4-15-6-15-13-11-18-4-20Z', '#b8601f') + shape('M-3-15C6-17 12-9 9-2', '#e79a48', .7) + line('M-2 19L-4 29', '#fff4e0', 5) + dot(-6, 31, 3.4, '#fff4e0') + dot(-1.6, 31.6, 3.4, '#fff4e0'),
  salmon: () => shape('M-27-10C-14-16 16-15 27-7 29 0 27 8 18 11 2 15-18 14-27 9-30 3-30-5-27-10Z', '#f0805a') + line('M-18-9Q-12 0-18 9M-7-11Q-1 0-7 11M4-11Q10 0 4 11M15-9Q20 0 15 8', '#ffc3a3', 2),
  crumbsalmon: r => I.salmon() + Array.from({ length: 26 }, () => dot(-21 + r() * 42, -8 + r() * 16, 1.2 + r() * 1.6, r() < .5 ? '#c98a35' : '#ecc06d')).join(''),
  kishke: () => dot(0, 0, 21, '#8a4a22') + dot(0, 0, 17.5, '#d1893f') + line('M0 0C4-4 9 1 5 6 0 11-9 7-9 0-9-9 2-13 9-9', '#a5602a', 2.4, .75) + dot(-6, -8, 1.4, '#f4cf8e') + dot(9, 4, 1.4, '#f4cf8e'),
  bay: () => I.leaf('#6c8449'),
};
const spoon = (x, y, a) => at(x, y, a, 1, line('M0 8V70', '#e9e2d2', 6) + shape('M0-18C10-18 12 2 0 10-12 2-10-18 0-18Z', '#f7f1e4') + shape('M0-13C6-13 7 0 0 5-7 0-6-13 0-13Z', '#d8cfba'));

/* ---------- כלים ---------- */
const shadow = r => dot(105, 109, r, '#000', .2);
const V = {
  bowl: (fill, rim = '#fffaf0', edge = '#e6dcc8') => shadow(76) + dot(100, 100, 75, edge) + dot(100, 100, 73, rim) + dot(100, 100, 62, '#000', .12) + dot(100, 101, 61, fill),
  pot: (fill, c = '#2f3f45') => at(105, 109, 0, 1, `<g opacity=".2">${box(196, 40, 14, '#000')}</g>`) + shadow(76) + at(100, 100, 0, 1, box(192, 36, 13, c)) + at(100, 100, 0, 1, box(178, 16, 7, '#000000').replace('/>', ' opacity=".28"/>')) + dot(100, 100, 75, c) + ring(100, 100, 71, '#ffffff', 2.4, .3) + dot(100, 100, 65, '#000', .35) + dot(100, 101, 64, fill),
  plate: (ringc = '#dfe8e4') => shadow(80) + dot(100, 100, 79, '#fff') + ring(100, 100, 73, ringc, 3) + dot(100, 100, 58, '#eef2ef') + dot(100, 100, 56, '#fbfcfa'),
  tray: () => at(106, 110, 0, 1, `<g opacity=".2">${box(170, 136, 18, '#000')}</g>`) + at(100, 100, 0, 1, box(170, 136, 18, '#aab7b8') + box(158, 124, 13, '#5d6d70') + box(150, 116, 10, '#f3ead6')),
  board: () => at(106, 110, -8, 1, `<g opacity=".2">${box(176, 126, 20, '#000')}</g>`) + at(100, 100, -8, 1, box(176, 126, 20, '#a8693a') + box(168, 118, 17, '#c98a53') + line('M-74-30H60M-60-6H74M-76 20H50M-40 42H72', '#b47640', 2) + dot(74, 0, 6, '#8a5128')),
};

function scatter(r, list, R, gap, keep = [], cx = 100, cy = 101) {
  const pts = [...keep]; let out = '';
  for (const [name, n, s = 1] of list) for (let i = 0; i < n; i++) for (let t = 0; t < 40; t++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * R, x = cx + d * Math.cos(a), y = cy + d * Math.sin(a), g = gap[name] || 9;
    if (pts.some(p => Math.hypot(p[0] - x, p[1] - y) < (p[2] + g) * .92)) continue;
    pts.push([x, y, g]); out += at(x, y, r() * 360, s, I[name](r)); break;
  }
  return out;
}
const GAP = { barley: 3.4, parsley: 7, chiliring: 5, chickpea: 6, garlic: 9, roastgarlic: 9, bean: 7.5, redbean: 7.5, carrot: 8.5, potato: 10, tomato: 10, eggplant: 9.5, redsquare: 7.5, meat: 15, onion: 8, pepper: 8, zucchini: 10, leaf: 9, bay: 9, egg: 12, brownegg: 12, chili: 14, rosemary: 12 };
const S = (r, list, R = 50, keep) => scatter(r, list, R, GAP, keep);
const bubbles = (r, c, n = 9) => Array.from({ length: n }, () => { const a = r() * 6.3, d = 20 + r() * 34; return ring(100 + d * Math.cos(a), 101 + d * Math.sin(a), 2 + r() * 3, c, 1.4, .55); }).join('');
const swirl = (base, hi, lo) => dot(100, 101, 58, base) + line('M100 101C108 92 122 100 116 114 108 130 82 126 78 106 74 82 98 68 118 74 142 82 150 108 138 128', lo, 9, .55) + line('M100 98C108 89 122 97 116 111 108 127 82 123 78 103 74 79 98 65 118 71 142 79 150 105 138 125', hi, 5);

/* ---------- מנות: [זיהוי, צבע רקע, ציור] ---------- */
const DISHES = [
  [/קונפי|^שום/, '#2e6b57', r => V.bowl('#e0a02c') + dot(88, 88, 30, '#f4c65a', .5) + S(r, [['rosemary', 2, 1.1], ['roastgarlic', 15, 1.15]], 50) + at(22, 172, 30, 1.7, I.garlic()) + at(180, 24, -40, 1.6, I.garlic())],
  [/מרק גריס/, '#f2b632', r => V.pot('#d98a2b', '#c2411c') + bubbles(r, '#ffe2a3') + S(r, [['carrot', 7], ['potato', 5], ['parsley', 6], ['barley', 46]], 56) + at(16, 26, 20, 1.5, I.parsley())],
  [/מרק/, '#357a6b', r => V.bowl('#ee8f2e', '#fdf3df') + line('M66 92C78 74 112 70 130 88 146 108 124 132 100 128', '#ffd9a0', 6, .85) + S(r, [['parsley', 7], ['carrot', 5, .8]], 48) + spoon(176, 60, -28)],
  [/חריימה/, '#1f5f66', r => V.pot('#c8321b', '#24343a') + bubbles(r, '#ff9a6b') + at(82, 78, -14, 1, I.salmon()) + at(122, 104, 24, 1, I.salmon()) + at(84, 130, 6, 1, I.salmon()) + S(r, [['pepper', 4], ['parsley', 6], ['chiliring', 6]], 54, [[82, 78, 21], [122, 104, 21], [84, 130, 21]])],
  [/חריף|סחוג|אריסה/, '#f4a92b', r => V.bowl('#b8241a') + dot(92, 90, 34, '#d43b26', .7) + S(r, [['chili', 4, 1.1], ['chiliring', 12], ['parsley', 4, .8]], 48) + at(26, 172, -35, 1.7, I.chili()) + at(178, 30, 140, 1.5, I.chili())],
  [/מטבוחה|שקשוקה/, '#17705c', r => V.bowl('#c9341c', '#fff6e6') + dot(94, 92, 38, '#e04c2c', .6) + S(r, [['tomato', 9], ['chiliring', 8], ['garlic', 4, .7], ['parsley', 3, .8]], 50) + at(24, 28, 30, 1.8, I.tomato()) + at(178, 176, 200, 1.5, I.chili())],
  [/חומוס/, '#d9582b', r => V.plate('#cfe0da') + swirl('#ecd2a0', '#f8e6c1', '#cfa965') + dot(100, 100, 15, '#cf9a21') + dot(96, 96, 6, '#f1cb58', .8) + S(r, [['chickpea', 8], ['parsley', 4, .8]], 46, [[100, 100, 17]]) + Array.from({ length: 18 }, () => dot(62 + r() * 76, 64 + r() * 76, 1.3, '#b5341c')).join('')],
  [/טחינה/, '#4c8f45', r => V.bowl('#f2e6cd', '#2f6d78', '#245560') + swirl('#f0e2c6', '#fffaee', '#d8c39a') + S(r, [['parsley', 8, .9]], 44) + at(24, 172, 0, 1.6, I.lemon()) + at(180, 28, 25, 1.4, I.parsley())],
  [/ביצ/, '#3f86a8', r => V.bowl('#f7dd83') + dot(90, 92, 36, '#fdeba8', .8) + S(r, [['egg', 5, 1.1], ['onion', 3, .7], ['parsley', 8, .7]], 47) + at(22, 26, -20, 1.7, I.brownegg()) + at(182, 172, 30, 1.7, I.egg())],
  [/אורז/, '#c9452a', r => V.bowl('#fbf6ea', '#2e6f8a', '#235870') + Array.from({ length: 190 }, () => { const a = r() * 6.283, d = Math.sqrt(r()) * 57; return at(100 + d * Math.cos(a), 101 + d * Math.sin(a), r() * 180, 1, `<ellipse rx="4.6" ry="1.5" fill="${r() < .5 ? '#ffffff' : '#ece0c4'}"/>`); }).join('') + S(r, [['parsley', 5, .9]], 38)],
  [/קישקע/, '#e59a2c', () => V.board() + [[56, 82, 0], [96, 72, 30], [136, 68, 60], [76, 122, 80], [118, 112, 10]].map(([x, y, a]) => dot(x + 3, y + 4, 21, '#000', .22) + at(x, y, a, 1, I.kishke())).join('') + at(156, 118, 40, 1.2, I.rosemary())],
  [/טשולנט|חמין/, '#d98324', r => V.pot('#7a3c1b', '#26343a') + bubbles(r, '#d99657', 7) + at(80, 82, 20, 1, I.meat()) + at(126, 92, -25, 1.1, I.brownegg()) + S(r, [['potato', 5, 1.2], ['redbean', 9], ['bean', 9], ['barley', 26]], 55, [[80, 82, 15], [126, 92, 13]])],
  [/קישוא|כבד/, '#b9c94a', r => V.bowl('#8a6a35', '#fffaf0') + dot(92, 92, 36, '#a07f45', .8) + S(r, [['onion', 6, .9], ['zucchini', 6], ['parsley', 5, .8]], 48) + at(24, 170, 0, 1.7, I.zucchini()) + at(54, 186, 20, 1.5, I.zucchini())],
  [/סלמון|סלומון|דג/, '#2c7a86', r => V.tray() + [[66, 74, -6], [134, 82, 8], [70, 126, 5], [134, 130, -8]].map(([x, y, a]) => at(x + 2, y + 3, a, 1, shape('M-27-10C-14-16 16-15 27-7 29 0 27 8 18 11 2 15-18 14-27 9-30 3-30-5-27-10Z', '#000', .18)) + at(x, y, a, 1, I.crumbsalmon(r))).join('') + at(100, 102, 0, .9, I.lemon()) + at(180, 24, 0, 1.6, I.lemon())],
  [/חציל/, '#e8a534', r => V.bowl('#7d2f2a', '#fdf4e3') + S(r, [['eggplant', 14], ['redsquare', 11], ['onion', 3, .7], ['parsley', 4, .8]], 52)],
  [/עוף|פרגי|שניצל/, '#e6a01f', r => V.plate('#f0d9a8') + at(78, 90, -35, 1.05, I.drum()) + at(126, 86, 28, 1.05, I.drum()) + at(100, 122, 160, 1, I.drum()) + S(r, [['parsley', 5]], 50, [[78, 90, 24], [126, 86, 24], [100, 122, 24]]) + at(24, 172, 0, 1.6, I.lemon()) + at(178, 178, 35, 1.4, I.rosemary())],
  [/בשר|בקר|צלי|קציצ|צלעות/, '#7d2340', r => V.pot('#5a1f18', '#e0761f') + bubbles(r, '#b8604a', 6) + S(r, [['meat', 6], ['carrot', 6], ['bay', 3], ['onion', 3, .8]], 50)],
  [/עוג|קינוח|שוקולד|מתוק/, '#b8456b', r => V.plate('#f3cfdc') + dot(103, 104, 48, '#000', .15) + dot(100, 100, 47, '#6b3520') + dot(100, 100, 42, '#8a4a2d') + line('M100 100L100 54M100 100L140 122M100 100L60 122', '#5a2a18', 2.4) + Array.from({ length: 9 }, (_, i) => dot(100 + 34 * Math.cos(i * .698), 100 + 34 * Math.sin(i * .698), 5.5, i % 2 ? '#fff1e4' : '#d92f45')).join('')],
  [/פסטה|ספגטי|לזניה/, '#2f7d5d', r => V.bowl('#f3d483') + Array.from({ length: 16 }, () => { const x = 62 + r() * 60, y = 66 + r() * 62; return line(`M${f(x)} ${f(y)}q${f(12 + r() * 14)} ${f(-14 + r() * 28)} ${f(24 * r())} ${f(12 - r() * 24)}`, r() < .5 ? '#ffe9ab' : '#dfb454', 4); }).join('') + S(r, [['tomato', 5], ['parsley', 5]], 44)],
];
const BY_CAT = [
  [/סלט/, '#e0672f', r => V.bowl('#8fbf5a') + S(r, [['tomato', 6], ['zucchini', 5], ['onion', 5], ['redsquare', 5], ['parsley', 8]], 52)],
  [/תוספ/, '#2f7d5d', r => V.tray() + scatter(r, [['potato', 15, 1.4], ['rosemary', 3], ['carrot', 6]], 52, { potato: 13, rosemary: 11, carrot: 9 })],
];
const ANY = ['', '#dd8a2a', r => V.plate() + S(r, [['zucchini', 4], ['tomato', 5], ['carrot', 5], ['potato', 4], ['parsley', 7]], 46) + spoon(184, 66, 0)];

export function dishFor(r) {
  return DISHES.find(d => d[0].test(r.title)) || DISHES.find(d => d[0].test(r.category || '')) || BY_CAT.find(d => d[0].test(r.category || '')) || ANY;
}
const memo = new Map();
export function art(r) {
  const key = r.id + '|' + r.title + '|' + r.category;
  if (!memo.has(key)) {
    const [, bg, draw] = dishFor(r);
    memo.set(key, `<svg class="art" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect x="-150" y="-150" width="500" height="500" fill="${bg}"/>${draw(rng(r.id))}</svg>`);
  }
  return memo.get(key);
}
