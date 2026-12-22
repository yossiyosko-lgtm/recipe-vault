// לוגיקה טהורה, בלי DOM: כמויות, קנה מידה, קניות, חיפוש, טיימרים, ייבוא מטקסט.

const FR = { '¼': .25, '½': .5, '¾': .75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': .125 };
const FCH = '¼½¾⅓⅔⅛';
const NUM = `(?:\\d+\\s?[${FCH}]|\\d+\\/\\d+|\\d+(?:\\.\\d+)?|[${FCH}])`;
const RANGE = `(${NUM})(?:(\\s*[–—-]\\s*|\\s+עד\\s+)(${NUM}))?`;
const Q = `["״'׳]`;
const UNIT_WORDS = `כפות|כף|כפיות|כפית|כוסות|כוס|ק${Q}{1,2}ג|קילו|קג|גרם|ליטר|מ${Q}{1,2}ל|מיליליטר|צרורות|צרור|ראשי|ראשים|ראש|יחידות|יחידה|חבילות|חבילה|קופסאות|קופסה|בקבוקי|בקבוקים|בקבוק|חתיכות|שיני|עלי`;

export const clean = s => String(s ?? '').replace(/[\u200b\u200e\u200f\ufeff]/g, '').trim();

export function num(s) {
  s = String(s).trim();
  if (/^\d+\/\d+$/.test(s)) { const [a, b] = s.split('/'); return b === '0' ? NaN : a / b; }
  const m = s.match(new RegExp(`^(\\d+(?:\\.\\d+)?)?\\s?([${FCH}])?$`));
  if (!m || (!m[1] && !m[2])) return NaN;
  return (m[1] ? +m[1] : 0) + (m[2] ? FR[m[2]] : 0);
}

// עיגול ידידותי למטבח; כשהעיגול היה מעוות את הכמות נשארת עשרונית
export function fmt(x) {
  if (!isFinite(x)) return '';
  if (x >= 20) return String(Math.round(x));
  if (x >= 10) return String(Math.round(x * 2) / 2);
  const q = Math.round(x * 4) / 4;
  if (q === 0 || Math.abs(q - x) / x > .03) return String(+x.toFixed(2));
  const w = Math.floor(q), f = { .25: '¼', .5: '½', .75: '¾' }[q - w] || '';
  return (w || '') + f || '0';
}

const NO_SCALE_AFTER = new RegExp(`^\\s*(?:ס${Q}{1,2}מ|מ${Q}{1,2}מ|מעלות|°|%|דקות|דקה|שעות|שעה|סעודות)`);
const NO_SCALE_BEFORE = /(?:נתח|מגבלת|שלב|עוצמה|×|x)\s*$/;

function scaleMatches(text, factor, re, test) {
  if (factor === 1) return text;
  return text.replace(re, (...a) => {
    const [all, n1, sep, n2] = a, off = a.find((v, i) => i > 3 && typeof v === 'number');
    const before = text.slice(0, off), after = text.slice(off + all.length);
    if (NO_SCALE_BEFORE.test(before) || NO_SCALE_AFTER.test(after) || !test(before, after)) return all;
    const lead = /^\s*/.exec(all)[0];
    return lead + fmt(num(n1) * factor) + (n2 ? sep + fmt(num(n2) * factor) : '');
  });
}

export const scaleLine = (line, factor) =>
  scaleMatches(line, factor, new RegExp(RANGE, 'g'), () => true);

// בהוראות משנים רק מספר שאחריו יחידת כמות או מצרך ספיר; זמנים, מידות ומספרי שלבים לא זזים
const AFTER_IN_STEPS = new RegExp(`^\\s*(?:ה)?(?:${UNIT_WORDS}|ביצים|גמבות|בצלים|קישואים|גזרים)(?![א-ת])`);
export const scaleStep = (line, factor) =>
  scaleMatches(line, factor, new RegExp(RANGE, 'g'), (b, a) => AFTER_IN_STEPS.test(a));

export function baseServings(s) {
  const m = clean(s).match(/(\d+)\s*(?:מנות|איש|סועדים|אנשים|נפשות)/) || clean(s).match(/^\D{0,4}(\d+)$/);
  return m ? +m[1] : null;
}

export function fmtTime(sec) {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60, p = n => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(s)}` : `${m}:${p(s)}`;
}

// מפרק שורה לקטעים: טקסט רגיל או משך זמן שאפשר להפעיל כטיימר. בטווח נבחר הזמן הקצר, כדי לבדוק מוקדם
export function timeParts(line) {
  const re = new RegExp(`${RANGE}\\s*(דקות|שעות)(?![א-ת])|(?<![א-ת])(?:[כלבו])?(חצי שעה|שעתיים(?: וחצי)?|שעה(?: וחצי)?)(?![א-ת])`, 'g');
  const words = { 'חצי שעה': 1800, 'שעה': 3600, 'שעה וחצי': 5400, 'שעתיים': 7200, 'שעתיים וחצי': 9000 };
  const out = []; let last = 0;
  for (const m of line.matchAll(re)) {
    const sec = m[5] ? words[m[5]] : num(m[1]) * (m[4] === 'דקות' ? 60 : 3600);
    if (!(sec > 0) || sec > 86400) continue;
    if (m.index > last) out.push({ t: line.slice(last, m.index) });
    out.push({ t: m[0], sec: Math.round(sec) });
    last = m.index + m[0].length;
  }
  if (last < line.length) out.push({ t: line.slice(last) });
  return out;
}

// מפריד את הכמות הראשונה בשורה (עם היחידה שלה) כדי להבליט אותה
export function splitQty(l) {
  const m = l.match(new RegExp(`${RANGE}(?:\\s*(?:${UNIT_WORDS})(?![א-ת]))?`));
  return m ? [l.slice(0, m.index), m[0], l.slice(m.index + m[0].length)] : [l, '', ''];
}
export const plainTitle = t => clean(t).replace(/^[\p{Extended_Pictographic}\ufe0f\u200d\s]+/u, '') || clean(t);

export const lines = s => clean(s).split('\n').map(clean).filter(Boolean);

export function isHeading(l) {
  if (/[:：]$/.test(l)) return true;
  if (l.length > 44 || /[.!?]$/.test(l) || /^[-•*]/.test(l)) return false;
  if (/^\p{Extended_Pictographic}/u.test(l)) return true;
  if (/^\d+\.\s/.test(l)) return true;
  if (new RegExp(`${NUM}`).test(l) || /לפי/.test(l)) return false;
  return l.split(/\s+/).length <= 3;
}

// שלבי בישול: כותרת נצמדת לשלבים שתחתיה, ושברי רשימה קצרים מצטרפים לשלב הקודם
export function steps(text) {
  const out = []; let head = '', fresh = false;
  for (const l of lines(text)) {
    if (isHeading(l)) { const h = l.replace(/[:：]$/, ''); head = fresh && head ? `${head} · ${h}` : h; fresh = true; continue; }
    fresh = false;
    const prev = out[out.length - 1];
    if (prev && prev.head === head && l.length < 32 && !/[.!?]$/.test(l) && !/^\d+\./.test(l)) prev.text += '\n' + l;
    else out.push({ head, text: l.replace(/^(\d+\.|[-•*])\s*/, '') });
  }
  return out;
}

/* ---------- קניות ---------- */
const UNIT = [
  [/^(כפית|כפיות)$/, 'ml', 5, 'spoon'], [/^(כף|כפות)$/, 'ml', 15, 'spoon'], [/^(כוס|כוסות)$/, 'ml', 240, 'cup'],
  [new RegExp(`^(מ${Q}{1,2}ל|מיליליטר)$`), 'ml', 1, 'ml'], [/^ליטר$/, 'ml', 1000, 'liter'],
  [/^(גרם)$/, 'g', 1, 'g'], [new RegExp(`^(ק${Q}{1,2}ג|קילו|קג)$`), 'g', 1000, 'kg'],
  [/^צרורו?ת?$/, 'צרורות', 1, ''], [/^(ראש|ראשי|ראשים)$/, 'ראשים', 1, ''],
  [/^חבילו?[הת]$/, 'חבילות', 1, ''], [/^קופסאו?ת?$|^קופסה$/, 'קופסאות', 1, ''], [/^בקבוק(י|ים)?$/, 'בקבוקים', 1, ''],
];
function unitOf(u) {
  for (const [re, fam, k, kind] of UNIT) if (re.test(clean(u))) return { fam, k, kind };
  return { fam: 'יח׳', k: 1, kind: '' };
}

const CANON = [
  [/^(ראשי? )?שום( קצוץ)?$/, 'שום'], [/^בצל(ים)?$/, 'בצל'], [/^גזר(ים)?$/, 'גזר'], [/^תפו(${Q})?א$|^תפו.?א$|^תפוחי אדמה$/, 'תפוחי אדמה'],
  [/^עגבניות/, 'עגבניות'], [/^(פלפלים אדומים מתוקים|גמבות.*|גמבה)$/, 'גמבות אדומות'],
  [/^(פלפלים אדומים חריפים|פלפל(ים)? חריף(ים)?)$/, 'פלפל חריף'], [/^פלפל שחור/, 'פלפל שחור'],
  [/^גריסי? פנינה$|^גריסים$/, 'גריסים'], [/^שמן לטיגון$|^שמן$/, 'שמן'], [/^טחינה( גולמית)?$/, 'טחינה גולמית'],
  [/^(ביצים|ביצה)( חיות)?$/, 'ביצים'], [/^מלח( דק)?$/, 'מלח'], [/^קישואים/, 'קישואים'], [/^חציל(ים)?$/, 'חצילים'],
  [/^מים( |$)/, 'מים'],
];
export function canon(n) {
  n = clean(n).replace(/\s+/g, ' ');
  for (const [re, to] of CANON) if (re.test(n)) return to;
  return n;
}

const DEPTS = [
  ['ירקות ופירות', /בצל(?!.*אבק)|גזר|שום|עגבני|גמבות|פלפל חריף|פלפלים|חציל|קישוא|סלרי|פטרוז|כוסברה|תפוחי|לימון|מלפפון|כרוב|שמיר|נענע/],
  ['בשר ודגים', /בשר|עוף(?!.*אבק)|סלמון|דג|צלעות|הודו|שומן/],
  ['תבלינים', /מלח|פלפל שחור|פלפל אנגלי|פפריקה|כמון|כורכום|אבקת|דפנה|בהרט|קינמון|תבלין/],
  ['ביצים ומקרר', /ביצ|מיונז|מרגרינה/],
  ['שמנים, רטבים ויין', /שמן|חומץ|סילאן|דבש|יין|טחינה|רסק|קטשופ/],
  ['מזווה', /אורז|קמח|סוכר|פירורי|גריס|שעועית|חומוס|עדשים|פסטה|לחם/],
];
export function dept(n) {
  if (/^אבקת/.test(n)) return 'תבלינים';
  for (const [d, re] of DEPTS) if (re.test(n)) return d;
  return 'אחר';
}
export const DEPT_ORDER = [...DEPTS.map(d => d[0]), 'אחר'];

export function parseIngredient(raw) {
  let l = clean(raw).replace(/^[-•*]\s*/, '');
  if (!l || /[:：]$/.test(l) || (/^\p{Extended_Pictographic}/u.test(l)) || /^(מצרכים|מרכיבים)/.test(l)) return null;
  l = l.replace(/\([^)]*\)/g, ' ').replace(/^סה.{1,2}כ/, ' ');
  // כשיש שתי כמויות ("5 קופסאות סה״כ 2.5 קילו") עדיפה זו שאחרי סה"כ
  const tot = l.match(/סה["״]כ\s+(.*)/); if (tot && /\d/.test(tot[1])) l = tot[1];
  const m = l.match(new RegExp(`(?:כ[-־])?${RANGE}\\s*(${UNIT_WORDS})?(?![א-ת])`));
  let qty = null, unit = '', name = l;
  if (m) {
    qty = num(m[3] || m[1]); unit = m[4] || '';
    const before = clean(l.slice(0, m.index)).replace(/[\s|,–—:-]+$/, '');
    const after = clean(l.slice(m.index + m[0].length));
    name = before.length > 1 ? before : after;
  }
  name = clean(name.replace(/\s[–—|]\s.*$/, '').replace(/,.*$/, '').replace(/לפי .*$/, '').replace(/[|–—-]+\s*$/, ''))
    .replace(/^(של|מלאות של|נייר של|פלסטיק מלאות של)\s+/, '').replace(/\s+(גדולים|בינוניים|קטנים|גדולות|בינוניות|קטנות)$/, '').replace(/\s+/g, ' ').trim();
  if (!name || name.length > 40) return null;
  return { name, qty: isFinite(qty) ? qty : null, unit };
}

function parseShopQty(q) {
  const m = clean(q).match(new RegExp(`^${RANGE}$`));
  return m ? num(m[3] || m[1]) : null;   // בטווח קונים לפי הגבוה
}

// הרשימה השמורה עלולה להיות חלקית, לכן משלימים מרכיבים שכתובים במתכון ואינם בה
export function shoppingFor(r, variation) {
  const src = variation || r;
  const parse = ls => ls.map(parseIngredient).filter(Boolean);
  if (!src.shopping?.length) return parse(lines(src.ingredients));
  // שורות עם נקודתיים ("ירקות: ...") הן קבוצות, לא מצרך בודד
  const parsed = parse(lines(src.ingredients).filter(l => !l.includes(':'))).filter(p => p.qty != null || STAPLE.test(canon(p.name)));
  const list = src.shopping.filter(i => clean(i.name)).map(i => {
    const q = parseShopQty(i.quantity), vague = i.unit === 'כמות';
    return { name: clean(i.name), qty: vague && (q === null || q === 1) ? null : q, unit: vague ? '' : i.unit };
  });
  const words = n => norm(canon(n)).split(' ').filter(w => w.length > 1).map(stem);
  const covered = p => list.some(i => {
    if (canon(i.name) === canon(p.name)) return true;
    const a = words(i.name), b = words(p.name);
    return dept(i.name) === dept(p.name) && (a.every(w => b.includes(w)) || b.every(w => a.includes(w)));
  });
  return [...list, ...parsed.filter(p => !covered(p)).map(p => ({ ...p, added: true }))];
}

export function mergeShopping(entries) {  // [{items, factor, title}]
  const map = new Map();
  for (const { items, factor, title } of entries) for (const it of items) {
    const name = canon(it.name);
    if (name === 'מים') continue;
    const e = map.get(name) || { name, dept: dept(name), sums: {}, kinds: new Set(), some: false, from: new Set() };
    e.from.add(title);
    if (it.qty == null) e.some = true;
    else {
      let { fam, k, kind } = unitOf(it.unit);
      if (name === 'שום' && fam === 'יח׳') fam = 'ראשים';
      e.sums[fam] = (e.sums[fam] || 0) + it.qty * k * factor;
      if (fam === 'ml') e.kinds.add(kind);
    }
    map.set(name, e);
  }
  return [...map.values()].map(e => ({ name: e.name, dept: e.dept, from: [...e.from], qty: qtyText(e) }))
    .sort((a, b) => DEPT_ORDER.indexOf(a.dept) - DEPT_ORDER.indexOf(b.dept) || a.name.localeCompare(b.name, 'he'));
}

// ברשימת קניות תמיד מעגלים כלפי מעלה
const up = (x, s) => +(Math.ceil(x / s - 1e-6) * s).toFixed(2);
function qtyText(e) {
  const p = Object.entries(e.sums).map(([fam, v]) => {
    if (fam === 'g') return v >= 1000 ? `${up(v / 1000, .1)} ק״ג` : `${up(v, 10)} גרם`;
    if (fam === 'ml') {
      const only = [...e.kinds].every(k => k === 'spoon');
      if (only && v < 480) return v < 15 ? `${up(v / 5, .5)} כפיות` : `${up(v / 15, .5)} כפות`;
      if (only) return `${up(v / 240, .5)} כוסות`;
      if (v < 1000 && [...e.kinds].every(k => k === 'ml')) return `${up(v, 10)} מ״ל`;
      return v >= 1000 ? `${up(v / 1000, .1)} ליטר` : `${up(v / 240, .25)} כוסות`;
    }
    return `${up(v, 1)} ${fam}`;
  });
  return e.some ? (p.length ? p.join(' + ') + ' ועוד לפי הצורך' : 'לפי הצורך') : p.join(' + ');
}

/* ---------- חיפוש ---------- */
export const norm = s => clean(s).toLowerCase().replace(/[\u0591-\u05c7]/g, '').replace(/["״'׳`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ')
  .replace(/[ךםןףץ]/g, c => 'כמנפצ'['ךםןףץ'.indexOf(c)]).trim();
const stem = w => w.length > 3 ? w.replace(/(ימ|ות|ה)$/, '') : w;

function near(a, b) {  // מרחק עריכה עד 1
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1 || a.length < 4) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}

export function search(recipes, query) {
  const ws = norm(query).split(' ').filter(Boolean).map(stem);
  if (!ws.length) return recipes;
  const score = (text, w, pts) => {
    const n = norm(text); if (!n) return 0;
    if (n.includes(w)) return pts;
    return n.split(' ').some(t => near(stem(t), w)) ? pts * .6 : 0;
  };
  return recipes.map(r => {
    let total = 0;
    for (const w of ws) {
      const s = Math.max(score(r.title, w, 10), score(r.category, w, 6), score(r.ingredients, w, 4), score(r.notes, w, 2), score(r.instructions, w, 1));
      if (!s) return null;
      total += s;
    }
    return { r, total };
  }).filter(Boolean).sort((a, b) => b.total - a.total).map(x => x.r);
}

/* ---------- מה יש לי ---------- */
const STAPLE = /^(מים|מלח|פלפל שחור|שמן( .*)?|סוכר)$/;
export function needs(r) {
  return [...new Set(shoppingFor(r).map(i => canon(i.name)))].filter(n => !STAPLE.test(n));
}
export function matchPantry(recipes, have) {
  const h = new Set(have.map(canon));
  return recipes.map(r => {
    const n = needs(r), got = n.filter(x => h.has(x));
    return { r, got, missing: n.filter(x => !h.has(x)), pct: n.length ? got.length / n.length : 0 };
  }).filter(x => x.got.length).sort((a, b) => b.pct - a.pct || a.missing.length - b.missing.length);
}

export const missingParts = r => [!lines(r.ingredients).length && 'מרכיבים', !lines(r.instructions).length && 'אופן הכנה'].filter(Boolean);

/* ---------- ייבוא מטקסט חופשי ---------- */
export function parseText(text) {
  const ls = lines(text), r = { title: '', servings: '', ingredients: '', instructions: '', notes: '' };
  if (!ls.length) return r;
  const isIng = l => /(מצרכים|מרכיבים|רכיבים)/.test(l) && l.length < 45;
  const isIns = l => /(אופן ה?הכנה|הוראות|^\W*הכנה|דרך ההכנה|שלב 1)/.test(l) && l.length < 45;
  const isNote = l => /^\W*(הערות|הערה|טיפים|טיפ)\s*:?$/.test(l);
  if (!isIng(ls[0]) && !isIns(ls[0])) r.title = ls.shift().replace(/^#+\s*/, '');
  const sv = clean(text).match(/(\d+)\s*(מנות|איש|סועדים|אנשים)/); if (sv) r.servings = sv[0];
  const marked = ls.some(isIng) || ls.some(isIns);
  let mode = 'ingredients'; const b = { ingredients: [], instructions: [], notes: [] };
  for (const l of ls) {
    if (isIng(l)) { mode = 'ingredients'; continue; }
    if (isIns(l)) { mode = 'instructions'; if (/שלב 1/.test(l)) b.instructions.push(l); continue; }
    if (isNote(l)) { mode = 'notes'; continue; }
    if (sv && l.length < 25 && l.includes(sv[0])) continue;
    if (!marked) mode = l.length < 45 && !/[.]$/.test(l) && (new RegExp(NUM).test(l) || l.split(' ').length < 4) ? 'ingredients' : 'instructions';
    b[mode].push(l);
  }
  for (const k in b) r[k] = b[k].join('\n');
  return r;
}

// v1.0.<מספר בנייה>; מחזיר את מספר הגרסה רק אם היא חדשה מהמותקנת
export function newerVersion(tag, installed) {
  const m = /^v(1\.0\.(\d+))$/.exec(String(tag));
  return m && installed > 0 && +m[2] > installed ? m[1] : null;
}

/* ---------- מיזוג מקורות: ארוז באפליקציה < סנכרון < עריכה מקומית ---------- */
export function mergeRecipes(seed, remote, local, deleted) {
  const m = new Map(seed.map(r => [r.id, r]));
  for (const r of remote) { const o = m.get(r.id); if (!o || String(r.updated) >= String(o.updated)) m.set(r.id, r); }
  for (const r of Object.values(local)) m.set(r.id, r);
  for (const id of deleted) m.delete(id);
  return [...m.values()].sort((a, b) => String(b.created).localeCompare(String(a.created)));
}

export function fromRemote(x) {
  const shop = a => (Array.isArray(a) ? a : []).map(i => ({ name: clean(i?.name), quantity: clean(i?.quantity), unit: clean(i?.unit) }));
  const url = u => /^https:\/\//.test(u || '') ? u : '';
  return {
    id: String(x.id), title: clean(x.title), category: clean(x.category), servings: clean(x.servings), ingredients: clean(x.ingredients),
    instructions: clean(x.instructions), notes: clean(x.notes), image: url(x.image_url), shopping: shop(x.shopping_items),
    variations: (Array.isArray(x.variations) ? x.variations : []).map(v => ({ id: String(v.id), name: clean(v.name), servings: clean(v.servings), ingredients: clean(v.ingredients), instructions: clean(v.instructions), notes: clean(v.notes), shopping: shop(v.shopping_items) })),
    created: String(x.created_date || ''), updated: String(x.updated_date || ''),
  };
}
