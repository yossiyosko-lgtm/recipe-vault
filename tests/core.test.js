// רץ גם ב-Node (CI) וגם בדפדפן: import().then(m => m.run(data))
import * as C from '../web/js/core.js';

export function run(data) {
  const R = data.recipes, by = t => R.find(r => r.title.includes(t)), res = [];
  const eq = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); res.push({ name, ok: g === w, got: g, want: w }); };
  const ok = (name, v, got) => res.push({ name, ok: !!v, got: JSON.stringify(got ?? v) });

  eq('num mixed', [C.num('1¾'), C.num('½'), C.num('3/4'), C.num('6.75')], [1.75, .5, .75, 6.75]);
  eq('fmt', [C.fmt(1.75), C.fmt(.5), C.fmt(37.5), C.fmt(.1), C.fmt(12.5), C.fmt(3)], ['1¾', '½', '38', '0.1', '12.5', '3']);
  eq('factor 1 leaves text alone', C.scaleLine('3.1 ק״ג בצל', 1), '3.1 ק״ג בצל');
  eq('scale range', C.scaleLine('15–20 גמבות אדומות', 2), '30–40 גמבות אדומות');
  eq('scale "עד"', C.scaleLine('7.5 עד 10 כוסות', 2), '15 עד 20 כוסות');
  eq('scale mixed fraction', C.scaleLine('שמן | 1¾ כוסות', 2), 'שמן | 3½ כוסות');
  eq('cm and cut number kept', C.scaleLine('12.5 ק"ג צלעות (נתח 2) קוביות של כ-7-8 ס"מ', 2), '25 ק"ג צלעות (נתח 2) קוביות של כ-7-8 ס"מ');
  eq('steps: time kept, amount scaled', C.scaleStep('7. מוסיפים 22 ליטר מים ומבשלים 18 דקות', 2), '7. מוסיפים 44 ליטר מים ומבשלים 18 דקות');
  eq('steps: degrees kept', C.scaleStep('להגיע ל־63 מעלות', 2), 'להגיע ל־63 מעלות');
  eq('steps: eggs scaled', C.scaleStep('טורפים את 15 הביצים בקערה', 2), 'טורפים את 30 הביצים בקערה');

  eq('servings', ['40 איש', '50 מנות ל3 סעודות', 'ל־40 איש × 3 סעודות', 'סיר קטן', '50 מנות (1 קילו)', ''].map(C.baseServings), [40, 50, 40, null, 50, null]);

  const t = s => C.timeParts(s).filter(p => p.sec).map(p => p.sec);
  eq('timers', [t('טיימר ל-18 דקות.'), t('מבשלים 3–4 שעות, עד'), t('משרים כחצי שעה.'), t('כשעתיים וחצי עד 3 שעות'), t('שעה וחצי'), t('להשתמש בשעון')], [[1080], [10800], [1800], [9000, 10800], [5400], []]);
  ok('timeParts lossless', R.every(r => C.lines(r.instructions).every(l => C.timeParts(l).map(p => p.t).join('') === l)));

  eq('parse ingredient', ['גריסי פנינה 2 ק"ג', 'בצל 12 גדולים', '60 ביצים', 'מלח לפי הטעם', 'סלרי 2 צרורות'].map(C.parseIngredient),
    [{ name: 'גריסי פנינה', qty: 2, unit: 'ק"ג' }, { name: 'בצל', qty: 12, unit: '' }, { name: 'ביצים', qty: 60, unit: '' }, { name: 'מלח', qty: null, unit: '' }, { name: 'סלרי', qty: 2, unit: 'צרורות' }]);

  const soup = C.shoppingFor(by('מרק גריסים'));
  ok('soup list completed with the missing onions', soup.some(i => i.name === 'בצל' && i.qty === 12), soup);
  eq('list completion adds only real ingredients', R.map(r => C.shoppingFor(r).filter(i => i.added && r.shopping.length).map(i => i.name)).flat(), ['בצל', 'מים קרים מאוד', 'מלח דק', 'מלח']);
  const m = C.mergeShopping([{ items: soup, factor: 1, title: 'a' }, { items: C.shoppingFor(by('טשולנט')), factor: 1, title: 'b' }]);
  const g = n => m.find(x => x.name === n)?.qty;
  eq('merge grains', g('גריסים'), '3 ק״ג');
  eq('merge onions 12 + 6', g('בצל'), '18 יח׳');
  eq('garlic in heads', g('שום'), '3 ראשים');
  ok('water dropped', !g('מים'));
  ok('no NaN/undefined in any list', R.every(r => C.mergeShopping([{ items: C.shoppingFor(r), factor: 1.3, title: r.title }]).every(i => i.qty && !/NaN|undefined|Infinity/.test(i.qty))));
  eq('eggplant range buys the high end', C.mergeShopping([{ items: C.shoppingFor(by('סלט חצילים')), factor: 1, title: '' }]).find(x => x.name === 'גמבות אדומות').qty, '20 יח׳');
  eq('departments', ['בצל', 'אבקת מרק בצל', 'אבקת מרק עוף', 'סלמון', 'מלח', 'אורז בסמטי'].map(C.dept), ['ירקות ופירות', 'תבלינים', 'תבלינים', 'בשר ודגים', 'תבלינים', 'מזווה']);

  const s = q => C.search(R, q).map(r => r.title);
  ok('search title', s('חריימה')[0].includes('חריימה'));
  ok('search by ingredient', s('סילאן').length >= 4, s('סילאן'));
  ok('search typo', s('מטבוחא').some(x => x.includes('מטבוחה')), s('מטבוחא'));
  ok('search final letters / plural', s('ביצה').some(x => x.includes('ביצים')), s('ביצה'));
  eq('search nothing', s('שוקולד'), []);

  const p = C.matchPantry(R, ['ביצים', 'מיונז']);
  ok('pantry: egg salad complete', p[0].r.title === 'סלט ביצים' && p[0].pct === 1, p[0]);
  eq('incomplete recipes found', C.missingParts(by('קונפי')), ['מרכיבים', 'אופן הכנה']);

  const st = C.steps(by('מטבוחה').instructions);
  ok('matbucha steps', st.length > 12 && st[0].head.includes('הכנת העגבניות'), st.slice(0, 2));
  ok('every method yields steps', R.filter(r => r.instructions).every(r => C.steps(r.instructions).length > 2));

  const im = C.parseText('עוגת שוקולד\n12 מנות\nמצרכים:\n2 כוסות קמח\n3 ביצים\nאופן ההכנה:\nמערבבים הכל.\nאופים 40 דקות.');
  eq('import from text', im, { title: 'עוגת שוקולד', servings: '12 מנות', ingredients: '2 כוסות קמח\n3 ביצים', instructions: 'מערבבים הכל.\nאופים 40 דקות.', notes: '' });

  eq('newer version', [C.newerVersion('v1.0.10', 9), C.newerVersion('v1.0.9', 9), C.newerVersion('v1.0.9', 10), C.newerVersion('junk', 1), C.newerVersion('v1.0.9', 0)], ['1.0.10', null, null, null, null]);
  eq('split quantity', [C.splitQty('15–20 גמבות'), C.splitQty('בצל 12 גדולים'), C.splitQty('2½ ק"ג אורז'), C.splitQty('מלח')], [['', '15–20', ' גמבות'], ['בצל ', '12', ' גדולים'], ['', '2½ ק"ג', ' אורז'], ['מלח', '', '']]);
  eq('title without emoji', C.plainTitle('🌶️ רוטב חריימה'), 'רוטב חריימה');
  const mg = C.mergeRecipes([{ id: '1', updated: '1', created: '1', title: 'seed' }, { id: '2', updated: '1', created: '2' }], [{ id: '1', updated: '2', created: '1', title: 'new' }], {}, ['2']);
  eq('merge sources', mg.map(r => r.title), ['new']);
  eq('local edit wins', C.mergeRecipes([{ id: '1' }], [{ id: '1', updated: '9' }], { 1: { id: '1', title: 'mine' } }, [])[0].title, 'mine');
  eq('remote image url sanitised', C.fromRemote({ id: 1, image_url: 'javascript:alert(1)' }).image, '');
  return res;
}

if (typeof process !== 'undefined' && process.versions?.node) {
  const { readFileSync } = await import('node:fs');
  const out = run(JSON.parse(readFileSync(new URL('../web/data/recipes.json', import.meta.url))));
  for (const r of out) console.log(r.ok ? 'ok  ' : 'FAIL', r.name, r.ok ? '' : `\n   got  ${r.got}\n   want ${r.want}`);
  const bad = out.filter(r => !r.ok).length;
  console.log(`${out.length - bad}/${out.length} passed`);
  if (bad) process.exit(1);
}
