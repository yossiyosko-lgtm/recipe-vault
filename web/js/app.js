import * as C from './core.js';
import { art } from './art.js';

const SITE = 'https://first-culinary-vault-lab.base44.app/api/apps/6abb7e76d738f8259e6c6969/entities/Recipe?sort=-created_date&limit=500';
const REPO = 'https://github.com/yossiyosko-lgtm/recipe-vault';
const native = window.Android;               // קיים רק בתוך ה-APK
const $ = s => document.querySelector(s);
const app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

const ICON = {
  book: '<path d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12M9 8h6"/>', basket: '<path d="M4 9h16l-1.5 10h-13zM8 9l3-5M16 9l-3-5"/>',
  fridge: '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M6 10h12M9 6v1.5M9 13v3"/>', more: '<path d="M4 7h16M4 12h16M4 17h16"/>', back: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  star: '<path d="M12 4l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', share: '<path d="M12 15V4M8 8l4-4 4 4M5 13v6h14v-6"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M5 13l4 4L19 7"/>', min: '<path d="M6 9l6 6 6-6"/>', stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2"/>', play: '<path d="M8 5l11 7-11 7z"/>',
};
const ico = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;

/* ---------- אחסון (IndexedDB, הכול במכשיר) ---------- */
const db = new Promise((ok, no) => {
  const q = indexedDB.open('vault', 1);
  q.onupgradeneeded = () => q.result.createObjectStore('kv');
  q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error);
});
const kv = async (mode, fn) => { const s = (await db).transaction('kv', mode).objectStore('kv'), r = fn(s); return new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); };
const EMPTY = { local: {}, remote: [], deleted: [], fav: [], cart: [], checked: {}, extra: [], have: [], timers: [], cooking: [], settings: { diners: null, autoSync: false, lastSync: null } };
let S = structuredClone(EMPTY), seed = [], recipes = [];
let writing = Promise.resolve();
const save = () => (writing = writing.then(() => kv('readwrite', s => s.put(S, 'state'))).catch(() => toast('השמירה במכשיר נכשלה. כדאי לבדוק שיש מקום פנוי')));
const rebuild = () => { recipes = C.mergeRecipes(seed, S.remote, S.local, S.deleted); };
const get = id => recipes.find(r => r.id === id);
const asState = o => ({ ...structuredClone(EMPTY), ...o, settings: { ...EMPTY.settings, ...o?.settings } });

/* ---------- עזרי ממשק ---------- */
let toastT;
function toast(msg, label, fn) {
  const d = document.createElement('div'); d.append(msg);
  if (label) { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { $('#toast').replaceChildren(); fn(); }; d.append(b); }
  $('#toast').replaceChildren(d); clearTimeout(toastT); toastT = setTimeout(() => $('#toast').replaceChildren(), label ? 7000 : 3200);
}
async function share(title, text) {
  if (native) return native.share(title, text);
  if (navigator.share) return navigator.share({ title, text }).catch(() => {});
  await navigator.clipboard.writeText(text); toast('הטקסט הועתק');
}
let lock;
async function awake(on) {
  if (native) return native.keepAwake(on);
  try { if (on) lock = await navigator.wakeLock?.request('screen'); else { await lock?.release(); lock = null; } } catch { /* לא נתמך */ }
}
const go = h => { location.hash = h; };
const uid = () => 'my-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ---------- טיימרים: נשמרים לפי שעת סיום ולכן שורדים סגירה ---------- */
let audio, ringing = new Set();
function beep() {
  try {
    audio ??= new AudioContext();
    for (let i = 0; i < 4; i++) { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .35; o.frequency.value = 880; g.gain.setValueAtTime(.3, t); g.gain.exponentialRampToValueAtTime(.001, t + .28); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .3); }
  } catch { /* אין שמע */ }
  navigator.vibrate?.([400, 200, 400]);
}
function startTimer(sec, label, rid) {
  try { audio ??= new AudioContext(); audio.resume(); } catch { /* אין שמע */ }
  const t = { id: Date.now() % 2147483647, end: Date.now() + sec * 1000, label, rid };
  S.timers.push(t); S.timers.sort((a, b) => a.end - b.end); save(); native?.timer(t.id, String(t.end), label);
  drawTimers(); toast(`טיימר הופעל: ${C.fmtTime(sec)}`);
}
function stopTimer(id) { S.timers = S.timers.filter(t => t.id !== id); ringing.delete(id); native?.cancelTimer(id); save(); drawTimers(); }
function drawTimers() {
  const box = $('#timers'), now = Date.now(), [page, open] = route();
  if (box.childElementCount !== S.timers.length || [...box.children].some((e, i) => +e.dataset.id !== S.timers[i].id)) {
    box.replaceChildren(...S.timers.map(t => {
      const d = document.createElement('div'); d.className = 'tm'; d.dataset.id = t.id;
      d.innerHTML = `<strong></strong>${t.rid && get(t.rid) ? `<button class="lbl" data-a="opencook" data-id="${esc(t.rid)}">${esc(t.label)}</button>` : `<span class="lbl">${esc(t.label)}</span>`}<button data-a="stoptimer" data-id="${t.id}"></button>`; return d;
    }));
  }
  S.timers.forEach((t, i) => {
    const e = box.children[i], left = (t.end - now) / 1000, done = left <= 0;
    e.classList.toggle('done', done);
    // טיימר שכבר רואים על המנה בצד (או בלשונית שלה) לא צריך גם פס משלו
    e.hidden = !done && !!cooking(t.rid) && S.timers.find(x => x.rid === t.rid) === t && (page === 'cook' ? open !== t.rid : !V.folded);
    e.firstChild.textContent = done ? 'נגמר!' : C.fmtTime(Math.ceil(left));
    e.lastChild.textContent = done ? 'סגור' : 'בטל';
    if (done && left > -60 && !native && (!ringing.has(t.id) || Math.floor(-left) % 6 === 0)) { ringing.add(t.id); beep(); }
  });
  for (const e of document.querySelectorAll('[data-left]')) e.textContent = leftOf(e.dataset.left);
}

/* ---------- כמה מנות במקביל: כל מנה שהתחילו נשמרת עם השלב והכמות שלה עד שעוצרים ---------- */
const cooking = id => S.cooking.find(c => c.id === id);
const active = () => S.cooking.filter(c => get(c.id));
const stepsOf = r => { const v = variationOf(r); return C.steps(v?.instructions || r.instructions); };
const cookHref = id => '#/cook/' + encodeURIComponent(id);
// מה שמוצג על מנה: זמן שנשאר בטיימר הקרוב שלה, ואם אין טיימר, השלב
function leftOf(id) {
  const t = S.timers.find(t => t.rid === id), c = cooking(id), r = get(id);
  if (t) { const left = (t.end - Date.now()) / 1000; return left > 0 ? C.fmtTime(Math.ceil(left)) : 'נגמר!'; }
  return c && r ? `${c.step + 1}/${stepsOf(r).length}` : '';
}
// הכמות והגרסה נשמרות עם המנה, כדי שגם אחרי סגירת האפליקציה הכמויות בהוראות יישארו נכונות
function keepCooking(id) { const c = cooking(id), r = get(id); if (c && r) { c.variation = variationOf(r)?.id || ''; c.factor = factorOf(r); c.ing = V.done[id] ??= {}; save(); } }
function loadCooking() { for (const c of S.cooking) { V.variation[c.id] = c.variation; V.factor[c.id + c.variation] = c.factor; V.done[c.id] = c.ing; } }
function drawDock() {
  const l = active(), box = $('#dock'); box.hidden = !l.length || route()[0] === 'cook';
  if (box.hidden) return box.replaceChildren();
  box.innerHTML = `${V.folded ? '' : `<ul>${l.map(c => { const r = get(c.id), n = stepsOf(r).length; return `<li><a class="dish" href="${cookHref(c.id)}" title="${name(r)}" aria-label="${name(r)}, שלב ${c.step + 1} מתוך ${n}, חזרה לבישול"><span class="face"><span class="mini">${pic(r)}</span><svg class="ring" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="28"/><circle class="p" cx="30" cy="30" r="28" pathLength="100" stroke-dasharray="${Math.round((c.step + 1) / (n || 1) * 100)} 100" transform="rotate(-90 30 30)"/></svg></span><span class="nm">${name(r)}</span><b data-left="${esc(c.id)}">${leftOf(c.id)}</b></a></li>`; }).join('')}</ul>`}
  <button class="fold" data-a="fold" aria-expanded="${!V.folded}" aria-label="${V.folded ? `הצגת ${l.length} מנות בבישול` : 'הסתרת המנות שבבישול'}">${V.folded ? `${ico('play')}<b>${l.length}</b>` : ico('min')}</button>`;
}

/* ---------- מצב תצוגה ---------- */
const V = { q: '', cat: 'הכל', factor: {}, variation: {}, done: {}, draft: null, folded: false };
const variationOf = r => r.variations?.find(v => v.id === V.variation[r.id]) || null;
const baseOf = (r, v) => C.baseServings(v?.servings || (v ? '' : r.servings));
function factorOf(r, v = variationOf(r)) {
  const k = r.id + (v?.id || ''), b = baseOf(r, v);
  const c = S.cart.find(c => c.id === r.id && (c.variation || '') === (v?.id || ''));   // אותו מספר סועדים בקניות ובמתכון
  return V.factor[k] ?? c?.factor ?? (b && S.settings.diners ? S.settings.diners / b : 1);
}
const inCart = id => S.cart.some(c => c.id === id);

function timed(text, label, id) {
  return C.timeParts(text).map(p => p.sec ? `<button class="t" data-a="timer" data-sec="${p.sec}" data-label="${esc(label)}" data-id="${esc(id)}" aria-label="הפעל טיימר ${esc(p.t.trim())}">${esc(p.t)}</button>` : esc(p.t)).join('');
}
const name = r => esc(C.plainTitle(r.title));
const pic = r => r.image ? `<img class="pic" src="${esc(r.image)}" alt="" loading="lazy">` : art(r);
const qty = t => { const [a, q, b] = C.splitQty(t); return q ? `${esc(a)}<b>${esc(q)}</b>${esc(b)}` : esc(t); };
const top = (extra = '', href = '#/') => `<div class="top"><a class="icon btn-back" href="${href}" aria-label="חזרה">${ico('back')}</a><div class="row">${extra}</div></div>`;

/* ---------- מסכים ---------- */
function cardHTML(r) {
  const on = inCart(r.id);
  return `<article class="card"><a href="#/r/${encodeURIComponent(r.id)}"><div class="sq">${pic(r)}</div><h3>${name(r)}</h3><div class="meta">${esc([r.category, r.servings].filter(Boolean).join(' · '))}</div></a>
  <button class="plus ${on ? 'on' : ''}" data-a="cart" data-id="${esc(r.id)}" aria-pressed="${on}" aria-label="${on ? 'הסר מהקניות' : 'הוסף לקניות'}: ${name(r)}">${ico(on ? 'check' : 'plus')}</button></article>`;
}
const inCat = r => V.cat === 'הכל' || (V.cat === '★' ? S.fav.includes(r.id) : (r.category || 'אחר') === V.cat);
function listHTML() {
  const l = C.search(recipes.filter(inCat), V.q);
  if (!l.length) return `<div class="empty">${art({ id: 'none', title: '' })}<h2>${V.q ? 'לא מצאתי מתכון כזה' : 'אין כאן מתכונים עדיין'}</h2><p>${V.q ? 'אפשר לחפש גם לפי מרכיב, למשל סילאן.' : 'אפשר להוסיף מתכון או לבחור קטגוריה אחרת.'}</p></div>`;
  return `<div class="grid">${l.map(cardHTML).join('')}</div>`;
}
function home() {
  const cats = [...new Set(recipes.map(r => r.category || 'אחר'))].sort((a, b) => (a === 'אחר') - (b === 'אחר') || a.localeCompare(b, 'he'));
  const face = c => { const l = recipes.filter(r => (r.category || 'אחר') === c); return pic(l.find(r => !C.missingParts(r).length) || l[0]); };
  const tiles = [['הכל', 'הכול', ico('book')], ...(S.fav.length ? [['★', 'מועדפים', ico('star')]] : []), ...cats.map(c => [c, c, face(c)])];
  if (!tiles.some(c => c[0] === V.cat)) V.cat = 'הכל';
  app.innerHTML = `<header class="homehead"><div class="brand">כספת המתכונים<a class="btn" href="#/edit/new">${ico('plus')}מתכון חדש</a></div><h1>מה מבשלים היום?</h1>
  <div class="find">${ico('search')}<input type="search" id="q" placeholder="שם של מנה או מרכיב" aria-label="חיפוש מתכון" value="${esc(V.q)}"></div></header>${updateHTML()}
  <div class="cats" role="group" aria-label="קטגוריות">${tiles.map(([k, t, p]) => `<button class="catb" data-a="cat" data-k="${esc(k)}" aria-pressed="${V.cat === k}"><span>${p}</span>${esc(t)}</button>`).join('')}</div><div id="list">${listHTML()}</div>`;
}

function scaler(r, v) {
  const b = baseOf(r, v), f = factorOf(r, v);
  const n = b ? Math.round(b * f) : +f.toFixed(2);
  return `<div class="scale"><div><strong>${b ? 'כמה סועדים?' : 'כמה כפול?'}</strong><div class="small mute">${b ? `במקור: ${b}` : `במקור: ${esc((v || r).servings || 'בלי מספר מנות')}`}</div></div>
  <div class="step"><button data-a="scale" data-d="1" aria-label="יותר">+</button><input type="number" id="scale" inputmode="decimal" min="0" step="any" value="${n}" aria-label="${b ? 'מספר סועדים' : 'מכפיל'}"><button data-a="scale" data-d="-1" aria-label="פחות">−</button></div></div>`;
}
function setScale(r, val) {
  const v = variationOf(r), b = baseOf(r, v);
  if (!(val > 0) || val > 5000) return;
  V.factor[r.id + (v?.id || '')] = b ? val / b : val; keepCooking(r.id);
  const c = S.cart.find(c => c.id === r.id); if (c) { c.factor = factorOf(r, v); c.variation = v?.id || null; save(); }
}

const ingHTML = (r, v, f) => { const done = V.done[r.id] ??= {}; return `<ul class="panel">${C.lines(v?.ingredients || r.ingredients).map((l, i) => {
  const t = C.scaleLine(l, f).replace(/\s\|\s/g, ' – ');
  return /[:：]$/.test(l) || /^(\p{Extended_Pictographic}|מצרכים)/u.test(l) ? `<li class="sub">${esc(C.plainTitle(t.replace(/:$/, '')))}</li>` : `<li><label class="check"><input type="checkbox" data-a="ing" data-id="${esc(r.id)}" data-i="${i}" ${done[i] ? 'checked' : ''}><span>${qty(t)}</span></label></li>`;
}).join('')}</ul>`; };
const subHead = (x, prev) => x.head !== prev && x.head && !/^(אופן ההכנה|הכנה)$/.test(x.head) ? `<li class="sub">${esc(C.plainTitle(x.head))}</li>` : '';

function recipe(id) {
  const r = get(id); if (!r) return notFound();
  const v = variationOf(r), f = factorOf(r, v), ing = C.lines(v?.ingredients || r.ingredients), st = C.steps(v?.instructions || r.instructions), c = cooking(id), miss = C.missingParts(r), fav = S.fav.includes(id), link = encodeURIComponent(id);
  // כשנבחרה גרסה בלי הוראות משלה, ההוראות שייכות לכמות של המתכון הראשי ולא מוכפלות
  const insF = v && !v.instructions ? 1 : f;
  let n = 0, head = '';
  app.innerHTML = `<div class="recipe"><div class="hero"><div class="over"><a class="icon" href="#/" aria-label="חזרה">${ico('back')}</a><div class="row"><button class="icon ${fav ? 'on' : ''}" data-a="fav" data-id="${esc(id)}" aria-pressed="${fav}" aria-label="מועדף">${ico('star')}</button><button class="icon" data-a="share" data-id="${esc(id)}" aria-label="שיתוף המתכון">${ico('share')}</button><a class="icon" href="#/edit/${link}" aria-label="עריכה">${ico('edit')}</a></div></div>${pic(r)}</div>
  <div class="sheet"><h1>${name(r)}</h1><div class="pills">${[r.category, v?.servings || r.servings, st.length ? `${st.length} שלבים` : ''].filter(Boolean).map(x => `<span class="pill">${esc(x)}</span>`).join('')}</div>
  ${r.variations?.length ? `<br><div class="chips" role="group" aria-label="גרסאות">${[{ id: '', name: 'מתכון ראשי' }, ...r.variations].map(x => `<button class="chip" data-a="variation" data-id="${esc(id)}" data-v="${esc(x.id)}" aria-pressed="${(v?.id || '') === x.id}">${esc(x.name || 'גרסה')}</button>`).join('')}</div>` : ''}
  ${ing.length ? scaler(r, v) : ''}
  <div class="row actions">${st.length ? `<button class="btn main" data-a="startcook" data-id="${esc(id)}">${ico('play')}${c ? `ממשיכים משלב ${Math.min(c.step + 1, st.length)}` : 'מתחילים לבשל'}</button>` : ''}${ing.length ? `<button class="btn" data-a="cart" data-id="${esc(id)}">${ico(inCart(id) ? 'check' : 'basket')}${inCart(id) ? 'ברשימת הקניות' : 'הוסף לקניות'}</button>` : ''}</div>
  ${miss.length === 2 ? `<br><a class="btn wide" href="#/edit/${link}">${ico('edit')}הוספת מרכיבים והוראות</a>` : ''}
  ${ing.length ? `<h2>מה צריך</h2>${ingHTML(r, v, f)}` : ''}
  ${st.length ? `<h2>איך מכינים</h2>${insF !== 1 ? '<p class="note small">הכמויות בהוראות הותאמו. זמני הבישול וגודל הסירים לא השתנו, ובכמות אחרת כדאי לבדוק אותם.</p>' : v && !v.instructions ? '<p class="note small">ההוראות נכתבו למתכון הראשי. את הכמויות לוקחים מרשימת המרכיבים של הגרסה.</p>' : ''}<ol class="steps">${st.map(x => {
    const tip = /חשובים|דגשים|סיום|נקודת/.test(x.head) || /^(חשוב|הערה|דגשים|⚠)/.test(x.text), h = subHead(x, head);
    head = x.head;
    return `${h}<li><div class="n ${tip ? 'tip' : ''}">${tip ? '!' : ++n}</div><div>${timed(C.scaleStep(x.text, insF), C.plainTitle(r.title), id)}</div></li>`;
  }).join('')}</ol>` : ''}
  ${r.notes || v?.notes ? `<h2>טיפ מהמטבח</h2><p class="note">${esc(v?.notes || r.notes)}</p>` : ''}</div></div>`;
}

function cook(id) {
  const r = get(id); if (!r) return notFound();
  const c = cooking(id), v = variationOf(r), f = factorOf(r, v), st = stepsOf(r), n = st.length;
  // מנה שנעצרה לא מתחילה מחדש רק כי חזרו אחורה בדפדפן
  if (!c || !n) return location.replace('#/r/' + encodeURIComponent(id));
  document.body.classList.add('cook'); awake(true);
  const i = c.step = Math.min(c.step, n - 1), s = st[i], insF = v && !v.instructions ? 1 : f, title = C.plainTitle(r.title), b = baseOf(r, v), ready = st.filter((_, k) => c.done[k]).length;
  const text = (x, k) => timed(C.scaleStep(x.text, insF), `${title}, שלב ${k + 1}`, id);
  app.innerHTML = `<div class="top"><a class="btn" href="#/">${ico('min')}הקטנה</a><button class="btn" data-a="stopcook" data-id="${esc(id)}">${ico('stop')}עצירה</button></div>
  <nav class="tabs" aria-label="מנות בבישול">${active().map(x => `<button class="tab" data-a="opencook" data-id="${esc(x.id)}" ${x.id === id ? 'aria-current="true"' : ''}><span class="mini">${pic(get(x.id))}</span><span><span class="nm">${name(get(x.id))}</span><b data-left="${esc(x.id)}">${leftOf(x.id)}</b></span></button>`).join('')}<a class="tab add" href="#/">${ico('plus')}עוד מנה</a></nav>
  <div class="who"><div class="mini">${pic(r)}</div><div><h1>${name(r)}</h1><div class="mute small">${c.all ? `${ready} מתוך ${n} שלבים בוצעו` : `שלב ${i + 1} מתוך ${n}`}${b ? ` · ${Math.round(b * f)} סועדים` : ''}</div></div></div>
  <progress max="${n}" value="${c.all ? ready : i + 1}" aria-label="התקדמות"></progress>
  <div class="seg" role="group" aria-label="תצוגה"><button data-a="cookview" data-id="${esc(id)}" data-v="" aria-pressed="${!c.all}">שלב אחרי שלב</button><button data-a="cookview" data-id="${esc(id)}" data-v="1" aria-pressed="${!!c.all}">כל השלבים</button></div>
  ${c.all ? `<ol class="steps">${st.map((x, k) => `${subHead(x, st[k - 1]?.head || '')}<li class="${c.done[k] ? 'ok' : ''}"><button class="n" data-a="tick" data-id="${esc(id)}" data-i="${k}" aria-pressed="${!!c.done[k]}" aria-label="שלב ${k + 1} בוצע">${c.done[k] ? ico('check') : k + 1}</button><div>${text(x, k)}</div></li>`).join('')}</ol>`
    : `<div class="cookcard">${s.head ? `<div class="cookhead">${esc(C.plainTitle(s.head))}</div>` : ''}<div class="big">${text(s, i)}</div></div>`}
  ${C.lines(v?.ingredients || r.ingredients).length ? `<details ${V.ingOpen ? 'open' : ''}><summary>מרכיבים</summary>${ingHTML(r, v, f)}</details>` : ''}
  <div class="foot">${c.all ? '' : `<button class="btn" data-a="step" data-id="${esc(id)}" data-d="-1" ${i ? '' : 'disabled'}>הקודם</button>`}${!c.all && i < n - 1 ? `<button class="btn main" data-a="step" data-id="${esc(id)}" data-d="1">הבא</button>` : `<button class="btn main" data-a="finish" data-id="${esc(id)}">סיימנו</button>`}</div>`;
  $('.tab[aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
}
function endCook(id, msg) {
  const old = S.cooking; S.cooking = old.filter(c => c.id !== id); save();
  // אם יש עוד מנה פעילה עוברים אליה, אחרת חוזרים למתכון
  const next = active()[0]; location.replace(next ? cookHref(next.id) : '#/r/' + encodeURIComponent(id));
  toast(msg, 'בטל', () => { const c = old.find(c => c.id === id); if (!cooking(id)) S.cooking.push(c); loadCooking(); save(); route()[0] === 'cook' ? act.opencook({ id }) : go(cookHref(id)); });
}

const cartEntries = () => S.cart.map(c => { const r = get(c.id); return r && { c, r, v: r.variations?.find(x => x.id === c.variation) }; }).filter(Boolean);
const cartList = () => C.mergeShopping(cartEntries().map(({ c, r, v }) => ({ items: C.shoppingFor(r, v), factor: c.factor, title: r.title })));
function cartText() {
  const l = cartList(); let d = '', o = '*רשימת קניות*\n' + cartEntries().map(({ c, r, v }) => { const b = baseOf(r, v); return `${r.title}${b ? ` (${Math.round(b * c.factor)} סועדים)` : c.factor !== 1 ? ` (×${+c.factor.toFixed(2)})` : ''}`; }).join(', ');
  for (const i of l) { if (S.checked[i.name]) continue; if (i.dept !== d) o += `\n\n*${d = i.dept}*`; o += `\n▫️ ${i.name}: ${i.qty}`; }
  const ex = S.extra.filter(e => !e.done); if (ex.length) o += '\n\n*עוד*' + ex.map(e => `\n▫️ ${e.t}`).join('');
  return o;
}
function cart() {
  const en = cartEntries(), l = cartList(), left = l.filter(i => !S.checked[i.name]).length + S.extra.filter(e => !e.done).length;
  app.innerHTML = `<div class="row between"><h1>רשימת הקניות</h1>${en.length || S.extra.length ? `<button class="btn" data-a="sharecart">${ico('share')}שלח</button>` : ''}</div>
  ${en.length ? `<p class="mute">${left ? `נשארו ${left} פריטים` : 'הכול נקנה'}</p>
  <div class="scale"><div><strong>סועדים לכל המתכונים</strong><div class="small mute">מעדכן בבת אחת את כל התפריט</div></div><div class="step"><input type="number" id="all" inputmode="numeric" min="1" aria-label="סועדים לכל המתכונים" placeholder="—" value="${S.menu || ''}"></div></div>
  <ul class="panel">${en.map(({ c, r, v }) => { const b = baseOf(r, v); return `<li class="set"><div class="mini">${pic(r)}</div><div class="grow"><a href="#/r/${encodeURIComponent(r.id)}">${name(r)}</a><div class="small mute">${v ? esc(v.name) + ' · ' : ''}${b ? `${Math.round(b * c.factor)} סועדים` : c.factor === 1 ? "כמות מקורית" : `פי ${+c.factor.toFixed(2)}`}</div></div><button class="icon" data-a="cart" data-id="${esc(r.id)}" aria-label="הסר ${esc(r.title)}">${ico('x')}</button></li>`; }).join('')}</ul>
  ${[...new Set(l.map(i => i.dept))].map(g => `<h2>${esc(g)}</h2><div class="panel">${l.filter(i => i.dept === g).map(i => `<label class="check"><input type="checkbox" data-a="bought" data-n="${esc(i.name)}" ${S.checked[i.name] ? 'checked' : ''}><span>${esc(i.name)}${i.from.length > 1 ? `<span class="small mute"> · ${i.from.length} מתכונים</span>` : ''}</span><span class="q">${esc(i.qty)}</span></label>`).join('')}</div>`).join('')}`
    : `<div class="empty">${art({ id: 'cart', title: '', category: 'סלטים' })}<h2>הרשימה ריקה</h2><p>מוסיפים מתכונים בלחיצה על הפלוס, והכמויות מתאחדות כאן לרשימה אחת לפי מחלקות.</p><a class="btn main" href="#/">לבחירת מתכונים</a></div>`}
  <h2>פריטים נוספים</h2><div class="${S.extra.length ? 'panel' : ''}">${S.extra.map((e, i) => `<label class="check"><input type="checkbox" data-a="extra" data-i="${i}" ${e.done ? 'checked' : ''}><span>${esc(e.t)}</span></label>`).join('')}</div><br>
  <form id="addextra" class="row"><input type="text" name="t" placeholder="למשל: מפיות" aria-label="פריט נוסף" maxlength="80"><button class="btn">הוסף</button></form>
  ${en.length || S.extra.length ? '<p><br><button class="btn bad" data-a="clearcart">ריקון הרשימה</button></p>' : ''}`;
}

function pantry() {
  const all = {}; for (const r of recipes) for (const n of C.needs(r)) all[n] = (all[n] || 0) + 1;
  const names = Object.keys(all).sort((a, b) => all[b] - all[a] || a.localeCompare(b, 'he')), res = C.matchPantry(recipes, S.have);
  app.innerHTML = `<h1>מה יש במטבח?</h1><p class="mute">מסמנים מה יש, ומקבלים את המתכונים הקרובים ביותר. מלח, שמן, סוכר ופלפל שחור נחשבים קיימים.</p>
  <div class="chips">${names.map(n => `<button class="chip" data-a="have" data-n="${esc(n)}" aria-pressed="${S.have.includes(n)}">${esc(n)}</button>`).join('')}</div>
  ${S.have.length ? `<div class="row between"><h2>אפשר להכין</h2><button class="btn" data-a="clearhave">נקה בחירה</button></div><div class="grid">${res.map(x => `<article class="card"><a href="#/r/${encodeURIComponent(x.r.id)}"><div class="sq">${pic(x.r)}</div><h3>${name(x.r)}</h3><div class="meta">${x.missing.length ? `יש ${x.got.length} מתוך ${x.got.length + x.missing.length}. חסר: ${esc(x.missing.slice(0, 3).join(', '))}${x.missing.length > 3 ? ` ועוד ${x.missing.length - 3}` : ''}` : 'יש לך הכול!'}</div></a></article>`).join('')}</div>` : ''}`;
}

function edit(id) {
  const r = id === 'new' ? { id: 'new', variations: [], shopping: [] } : get(id); if (!r) return notFound();
  const d = V.draft?.id === id ? V.draft : (V.draft = { ...structuredClone(r), id }), cats = [...new Set(recipes.map(x => x.category).filter(Boolean))];
  app.innerHTML = `${top('', id === 'new' ? '#/' : '#/r/' + encodeURIComponent(id))}<h1>${id === 'new' ? 'מתכון חדש' : 'עריכת מתכון'}</h1><br>
  ${id === 'new' ? `<details><summary>יש לך מתכון כתוב? הדבק והוא יסודר לבד</summary><textarea id="paste" aria-label="הדבקת מתכון" placeholder="הדבק כאן מתכון מוואטסאפ או מאתר"></textarea><p><button class="btn" type="button" data-a="parse">סדר לשדות</button></p></details>` : ''}
  <form id="editform"><label class="f">שם המתכון<input type="text" name="title" required maxlength="120" value="${esc(d.title)}"></label>
  <label class="f">קטגוריה<input type="text" name="category" list="cats" maxlength="40" value="${esc(d.category)}"></label><datalist id="cats">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
  <label class="f">לכמה סועדים<input type="text" name="servings" placeholder="למשל: 50 מנות" maxlength="60" value="${esc(d.servings)}"></label>
  <label class="f">מרכיבים, אחד בכל שורה<textarea name="ingredients" placeholder="2 ק״ג אורז">${esc(d.ingredients)}</textarea></label>
  <label class="f">אופן ההכנה, שלב בכל שורה<textarea name="instructions">${esc(d.instructions)}</textarea></label>
  <label class="f">הערות<textarea name="notes">${esc(d.notes)}</textarea></label>
  <label class="f">תמונה<input type="file" id="photo" accept="image/*"></label><div id="pic">${d.image ? `<img class="photo" src="${esc(d.image)}" alt=""><button type="button" class="btn" data-a="nopic">הסר תמונה</button>` : ''}</div><br>
  <button class="btn main wide">שמור</button></form>${id !== 'new' ? `<br><button class="btn bad wide" data-a="delete" data-id="${esc(id)}">מחק מתכון</button>` : ''}`;
}
const grabDraft = () => { const f = $('#editform'); if (f && V.draft) for (const [k, v] of new FormData(f)) V.draft[k] = v; };

function more() {
  const s = S.settings;
  app.innerHTML = `<h1>עוד</h1><h2>אופליין וסנכרון</h2>
  <p>כל המתכונים שמורים במכשיר. האפליקציה עובדת במלואה בלי אינטרנט.</p>
  <label class="set"><div><strong>אופליין לגמרי</strong><div class="small mute">האפליקציה לא תיגש לרשת מעצמה. כשזה כבוי, בכל פתיחה יורדים מתכונים חדשים מהאתר${native ? ' ונבדק אם יש גרסה חדשה' : ''}.</div></div><input class="sw" type="checkbox" data-a="offline" ${s.autoSync ? '' : 'checked'}></label>
  <div class="set"><div><strong>משיכת מתכונים מהאתר</strong><div class="small mute">${s.lastSync ? `עודכן לאחרונה: ${new Date(s.lastSync).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' })}` : 'חד־פעמי, רק בלחיצה. שינויים שעשית כאן נשמרים.'}</div></div><button class="btn" data-a="sync">משוך עכשיו</button></div>
  <h2>ברירת מחדל</h2><div class="set"><div><strong>כמה סועדים אצלך?</strong><div class="small mute">כל מתכון ייפתח מותאם למספר הזה. ריק = הכמות המקורית.</div></div><div class="step"><input type="number" id="diners" inputmode="numeric" min="1" max="5000" aria-label="סועדים כברירת מחדל" value="${s.diners || ''}"></div></div>
  <h2>גיבוי</h2><p class="mute">מה שמוסיפים ומשנים נשמר רק במכשיר הזה. לפני החלפת טלפון שומרים גיבוי.</p>
  <div class="row"><button class="btn" data-a="backup">שמירת גיבוי</button><button class="btn" data-a="restore">שחזור מגיבוי</button><input type="file" id="restorefile" accept=".json,application/json" hidden></div>
  ${S.deleted.length ? `<div class="set"><div>${S.deleted.length} מתכונים נמחקו מהמכשיר</div><button class="btn" data-a="undelete">החזר אותם</button></div>` : ''}
  ${native ? `<h2>גרסה</h2>${updateHTML()}<div class="set"><div><strong>עדכון האפליקציה</strong><div class="small mute">${installed() ? `מותקנת גרסה 1.0.${installed()}` : ''}</div></div><button class="btn" data-a="update">בדוק עדכון</button></div>` : `<h2>אפליקציה לאנדרואיד</h2><p>קובץ APK להתקנה ישירה, עם כל המתכונים בפנים.</p><a class="btn main" href="${REPO}/releases/latest/download/recipe-vault.apk">הורדת APK</a>`}
  <p class="small mute"><br>${recipes.length} מתכונים במכשיר</p>`;
}
const notFound = () => { app.innerHTML = `<div class="empty"><h2>המתכון לא נמצא</h2><a class="btn main" href="#/">לכל המתכונים</a></div>`; };

/* ---------- סנכרון חד-כיווני: קורא מהאתר, לעולם לא כותב אליו ---------- */
async function sync(quiet) {
  try {
    const x = await fetch(SITE, { signal: AbortSignal.timeout(15000), credentials: 'omit' });
    if (!x.ok) throw 0;
    const a = await x.json(); if (!Array.isArray(a)) throw 0;
    const before = new Map(recipes.map(r => [r.id, r.updated]));
    S.remote = a.filter(r => r && r.id && r.title).map(C.fromRemote); S.settings.lastSync = Date.now(); rebuild(); save();
    const n = recipes.filter(r => before.get(r.id) !== r.updated).length;
    if (n || !quiet) toast(n ? `${n} מתכונים נוספו או עודכנו` : 'הכול כבר מעודכן');
    if (!quiet || (n && location.hash.replace('#', '') in { '': 1, '/': 1 })) render(true);
  } catch { if (!quiet) toast('אין חיבור לאתר. המתכונים שבמכשיר זמינים כרגיל'); }
}

/* ---------- גרסה חדשה (רק ב-APK; האתר מתעדכן לבד) ---------- */
const installed = () => { try { return native.version(); } catch { return 0; } };
const updateHTML = () => V.update ? `<p class="note">יש גרסה חדשה: ${esc(V.update)}. המתכונים והשינויים שלך יישמרו.<br><br><a class="btn main" href="${REPO}/releases/latest/download/recipe-vault.apk">הורדת העדכון</a></p>` : '';
async function checkUpdate(quiet) {
  try {
    const x = await fetch(`https://api.github.com/repos/${REPO.split('/').slice(-2).join('/')}/releases/latest`, { signal: AbortSignal.timeout(15000), credentials: 'omit' });
    if (!x.ok) throw 0;
    V.update = C.newerVersion((await x.json()).tag_name, installed());
    if (!quiet) toast(V.update ? 'נמצאה גרסה חדשה' : 'זו הגרסה העדכנית');
    const p = route()[0]; if (p === 'more' || (p === '' && !V.q)) render(true);
  } catch { if (!quiet) toast('אי אפשר לבדוק עדכונים בלי חיבור'); }
}

async function shrink(file) {
  const b = await createImageBitmap(file), k = Math.min(1, 1100 / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = b.width * k; c.height = b.height * k; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .8);
}

/* ---------- אירועים ---------- */
const act = {
  cat: e => { V.cat = e.k; render(true); },
  cart: e => {
    const r = get(e.id); if (!r) return;
    if (inCart(e.id)) S.cart = S.cart.filter(c => c.id !== e.id);
    else { S.cart.push({ id: e.id, factor: factorOf(r), variation: variationOf(r)?.id || null }); toast(C.lines(r.ingredients).length ? 'נוסף לרשימת הקניות' : 'נוסף, אבל אין במתכון מרכיבים'); }
    save(); render(true);
  },
  fav: e => { S.fav = S.fav.includes(e.id) ? S.fav.filter(x => x !== e.id) : [...S.fav, e.id]; save(); render(true); },
  timer: e => startTimer(+e.sec, e.label, e.id), stoptimer: e => stopTimer(+e.id),
  scale: e => {
    const r = get(route()[1]), b = baseOf(r, variationOf(r)), cur = +$('#scale').value, st = b ? (cur + (+e.d) >= 20 ? 5 : 1) : .5;
    setScale(r, Math.max(b ? 1 : .5, b && st === 5 ? (Math.round(cur / 5) + +e.d) * 5 : cur + st * e.d)); render(true);
  },
  variation: e => { V.variation[e.id] = e.v; V.done[e.id] = {}; const k = cooking(e.id); if (k) { k.step = 0; k.done = {}; } keepCooking(e.id); const r = get(e.id), c = S.cart.find(c => c.id === e.id); if (c) { c.variation = e.v || null; c.factor = factorOf(r); save(); } render(true); },
  ing: (e, t) => { V.done[e.id][e.i] = t.checked; if (cooking(e.id)) save(); },
  startcook: e => { if (!cooking(e.id)) { S.cooking.push({ id: e.id, step: 0, done: {} }); keepCooking(e.id); } go(cookHref(e.id)); },
  // מעבר בין מנות לא נערם בהיסטוריה, כדי ש"חזרה" תצא מהבישול ולא תעבור על כל המנות
  opencook: e => { const h = cooking(e.id) ? cookHref(e.id) : '#/r/' + encodeURIComponent(e.id); route()[0] === 'cook' ? location.replace(h) : go(h); },
  step: e => { const c = cooking(e.id); if (+e.d > 0) c.done[c.step] = 1; else delete c.done[c.step - 1]; c.step += +e.d; save(); render(); },
  tick: e => { const c = cooking(e.id), n = stepsOf(get(e.id)).length; if (c.done[e.i]) delete c.done[e.i]; else c.done[e.i] = 1; c.step = 0; while (c.step < n - 1 && c.done[c.step]) c.step++; save(); render(true); },
  cookview: e => { cooking(e.id).all = !!e.v; save(); render(); },
  stopcook: e => endCook(e.id, 'הבישול נעצר'), finish: e => endCook(e.id, 'בתיאבון!'),
  fold: () => { V.folded = !V.folded; drawDock(); drawTimers(); },
  bought: (e, t) => { if (t.checked) S.checked[e.n] = 1; else delete S.checked[e.n]; save(); render(true); },
  extra: (e, t) => { S.extra[e.i].done = t.checked; save(); render(true); },
  clearcart: () => { const old = [S.cart, S.extra, S.checked]; S.cart = []; S.extra = []; S.checked = {}; S.menu = null; save(); render(); toast('הרשימה רוקנה', 'בטל', () => { [S.cart, S.extra, S.checked] = old; save(); render(); }); },
  sharecart: () => share('רשימת קניות', cartText()),
  share: e => { const r = get(e.id), v = variationOf(r), f = factorOf(r, v); share(r.title, [`*${r.title}*`, baseOf(r, v) ? `ל־${Math.round(baseOf(r, v) * f)} סועדים` : r.servings, '', C.lines(v?.ingredients || r.ingredients).map(l => C.scaleLine(l, f)).join('\n'), '', C.lines(v?.instructions || r.instructions).map(l => C.scaleStep(l, v && !v.instructions ? 1 : f)).join('\n'), r.notes].filter((x, i) => x || i === 2).join('\n').trim()); },
  have: e => { S.have = S.have.includes(e.n) ? S.have.filter(x => x !== e.n) : [...S.have, e.n]; save(); render(true); },
  clearhave: () => { S.have = []; save(); render(); },
  parse: () => { const p = C.parseText($('#paste').value); if (!p.title) return toast('אין טקסט לסדר'); Object.assign(V.draft, p); render(true); toast('המתכון סודר. כדאי לעבור עליו לפני השמירה'); },
  nopic: () => { grabDraft(); V.draft.image = ''; render(true); },
  delete: e => {
    const old = S.local[e.id], r = get(e.id), c = S.cart; delete S.local[e.id]; if (!e.id.startsWith('my-')) S.deleted.push(e.id); S.cart = S.cart.filter(x => x.id !== e.id); V.draft = null; rebuild(); save(); go('/');
    toast(`"${r.title}" נמחק מהמכשיר`, 'בטל', () => { if (old) S.local[e.id] = old; S.deleted = S.deleted.filter(x => x !== e.id); S.cart = c; rebuild(); save(); render(); });
  },
  undelete: () => { S.deleted = []; rebuild(); save(); render(); toast('המתכונים הוחזרו'); },
  offline: (e, t) => { S.settings.autoSync = !t.checked; save(); if (S.settings.autoSync) { sync(); if (native) checkUpdate(true); } }, update: () => checkUpdate(), sync: () => { toast('מושך מתכונים…'); sync(); },
  backup: () => {
    const text = JSON.stringify({ app: 'recipe-vault', v: 1, state: { ...S, timers: [], cooking: [] }, recipes }), name = `recipe-vault-${new Date().toISOString().slice(0, 10)}.json`;
    if (native) return native.saveFile(name, text);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  },
  restore: () => $('#restorefile').click(),
};
document.addEventListener('click', e => { const t = e.target.closest('[data-a]'); if (t && t.type !== 'checkbox') act[t.dataset.a](t.dataset, t); });
document.addEventListener('input', e => { if (e.target.id === 'q') { V.q = e.target.value; $('#list').innerHTML = listHTML(); } });
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.type === 'checkbox' && t.dataset.a) return act[t.dataset.a](t.dataset, t);
  if (t.id === 'scale') { setScale(get(route()[1]), +t.value); render(true); }
  if (t.id === 'diners') { S.settings.diners = +t.value > 0 ? Math.min(5000, Math.round(+t.value)) : null; V.factor = {}; loadCooking(); save(); toast('נשמר'); }
  if (t.id === 'all' && +t.value > 0) { const n = Math.min(5000, Math.round(+t.value)); for (const { c, r, v } of cartEntries()) { const b = baseOf(r, v); if (b) { c.factor = n / b; V.factor[r.id + (v?.id || '')] = c.factor; keepCooking(r.id); } } S.menu = n; save(); render(true); }
  if (t.id === 'photo' && t.files[0]) { try { const p = await shrink(t.files[0]); grabDraft(); V.draft.image = p; render(true); } catch { toast('לא הצלחתי לקרוא את התמונה'); } }
  if (t.id === 'restorefile' && t.files[0]) {
    try {
      const j = JSON.parse(await t.files[0].text()); if (j.app !== 'recipe-vault' || !j.state) throw 0;
      const old = S; S = asState(j.state); rebuild(); save(); render(); toast('הגיבוי שוחזר', 'בטל', () => { S = old; rebuild(); save(); render(); });
    } catch { toast('זה לא קובץ גיבוי של כספת המתכונים'); }
  }
});
document.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id === 'addextra') { const t = C.clean(new FormData(e.target).get('t')); if (t) { S.extra.push({ t, done: false }); save(); render(true); } }
  if (e.target.id === 'editform') {
    grabDraft(); const d = V.draft, old = get(d.id), isNew = d.id === 'new', id = isNew ? uid() : d.id, now = new Date().toISOString();
    for (const k of ['title', 'category', 'servings', 'ingredients', 'instructions', 'notes']) d[k] = C.clean(d[k]);
    if (!d.title) return toast('צריך שם למתכון');
    // אם המרכיבים השתנו, רשימת הקניות הישנה כבר לא נכונה ונגזרת מחדש
    S.local[id] = { ...d, id, image: d.image || '', shopping: !isNew && old.ingredients === d.ingredients ? old.shopping : [], created: d.created || now, updated: now };
    V.draft = null; rebuild(); save(); go('/r/' + encodeURIComponent(id)); toast('נשמר');
  }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && document.body.classList.contains('cook')) awake(true); drawTimers(); });

/* ---------- ניתוב ---------- */
const route = () => { const p = location.hash.replace(/^#\/?/, '').split('/'); try { return [p[0], decodeURIComponent(p[1] || '')]; } catch { return [p[0], '']; } };
function render(keep) {
  const [p, id] = route(), y = scrollY, cx = $('.cats')?.scrollLeft;
  if (document.body.classList.contains('cook') && p !== 'cook') { document.body.classList.remove('cook'); awake(false); }
  if (p !== 'edit') V.draft = null;
  ({ r: recipe, cook, cart, pantry, edit, more })[p]?.(id) ?? (['r', 'cook', 'cart', 'pantry', 'edit', 'more'].includes(p) || home());
  drawDock(); drawTimers(); $('#nav').innerHTML = [['', 'book', 'מתכונים'], ['pantry', 'fridge', 'מה יש לי'], ['cart', 'basket', 'קניות'], ['more', 'more', 'עוד']].map(([h, i, t]) => `<a href="#/${h}" ${(p === h || (h === '' && ['r', 'edit'].includes(p))) ? 'aria-current="page"' : ''}><span>${ico(i)}${h === 'cart' && S.cart.length ? `<b>${S.cart.length}</b>` : ''}</span>${t}</a>`).join('');
  if (keep) { scrollTo(0, y); if (cx && $('.cats')) $('.cats').scrollLeft = cx; } else scrollTo(0, 0);
}
document.addEventListener('toggle', e => { if (e.target.matches('.cook details')) V.ingOpen = e.target.open; }, true);
window.addEventListener('hashchange', () => render());
window.vaultBack = () => { const [p] = route(); if (p === '') return false; history.length > 1 ? history.back() : go('/'); return true; };
window.vaultToast = m => toast(m);

(async () => {
  try { S = asState(await kv('readonly', s => s.get('state'))); } catch { toast('לא ניתן לשמור שינויים במכשיר הזה'); }
  seed = (await (await fetch('data/recipes.json')).json()).recipes;
  rebuild(); loadCooking(); render(); drawTimers(); setInterval(drawTimers, 1000);
  navigator.storage?.persist?.();
  if (!native && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (S.settings.autoSync) { sync(true); if (native) checkUpdate(true); }
})();
