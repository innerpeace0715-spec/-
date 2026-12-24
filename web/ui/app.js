import { h, fill, icon, ibtn, layer, back, topLayer, toast, $ } from './dom.js';
import { S, boot, onChange, set, calList, commit, commitUndo, T, dayText, timeText, WD } from './state.js';
import { Pager } from './pager.js';
import { month, mini, monthKey, firstOf, weekHead } from './month.js';
import { week, weekStart, HOUR } from './week.js';
import { dayPanel, searchResults, taskView } from './lists.js';
import { openEditor, blank, reveal } from './editor.js';
import { openSettings, settingsChanged, accountChanged, editCal, openPerms, permsChanged, syncText } from './settings.js';
import { parseQuick } from '../core/quick.js';
import { create } from '../core/edit.js';
import { dim, nowMin, wday, ymd, parseDay } from '../core/time.js';
import { backend } from './backend.js';

await boot();
document.documentElement.dataset.os = backend.os;
const VIEWS = [['month', '월', 'today'], ['week', '주', 'widget'], ['day', '일', 'clock'], ['tasks', '할 일', 'check']];
let view = S.settings.view, sel = T(), tall = 0, today = T();

const open = o => openEditor({ rec: o.rec, o });
const add = (min, more) => openEditor({ form: blank(view === 'tasks' ? 'task' : 'event', sel, min, more) });

const title = h('button.ttl', { type: 'button', 'aria-label': '날짜로 이동', onclick: jump }), main = h('main'), side = h('aside.side'), quickHint = h('span.qh');
const quick = h('input', { type: 'text', 'aria-label': '빠른 추가', maxLength: 300, enterKeyHint: 'done', oninput: hint, onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); quickAdd(); } } });
const quickBar = h('div.quick', null, h('div.qi', null, quick, quickHint), h('button.fab', { type: 'button', 'aria-label': '새로 만들기', onclick: () => { if (quick.value.trim()) quickAdd(); else add(null); } }, icon('plus')));
const tabs = cls => h('nav', { class: cls, 'aria-label': '보기' }, VIEWS.map(([k, n, ic]) => h('button', { type: 'button', 'data-v': k, onclick: () => go(k) }, icon(ic), h('span', null, n))));
const cloud = h('button.ib.sync', { type: 'button', onclick: openSettings }, icon('cloud'), h('i'));
const todayBtn = h('button.ib.tdy', { type: 'button', 'aria-label': '오늘', title: '오늘 (T)', onclick: () => select(T()) });
$('#app').append(h('header', null, ibtn('menu', '메뉴', drawer), title, h('div.arrows', null, ibtn('left', '이전', () => step(-1)), ibtn('right', '다음', () => step(1))), h('span.sp'), tabs('top'), ibtn('search', '검색 (/)', search), todayBtn, cloud), h('div.body', null, main, side), quickBar, tabs('bottom'));

const pickDay = (d, dbl) => { if (dbl) { sel = d; add(null); return; } const wide = innerWidth >= 1000 || innerHeight >= 700; if (d === sel && !wide) { select(d, 'day'); return; } select(d); };
const mp = new Pager({ wheelY: true, make: k => month(k, { sel, height: mp.el.clientHeight - 8, pick: pickDay, open: (o, d) => { select(d); open(o); } }), step: (k, d) => k + d,
  change: k => { if (monthKey(sel) !== k) { const x = ymd(sel).d, y = Math.floor(k / 12), m = (k % 12) + 1, t = T(); sel = monthKey(t) === k ? t : firstOf(k) + Math.min(x, dim(y, m)) - 1; } mark(); head(); panel(); } });
const mk = n => new Pager({ make: d => week(d, n, { open, pick: d => select(d, 'day'), create: (d, m) => { sel = d; add(m, { t: 'event', all: false }); } }), step: (k, d) => k + d * n, change: k => { sel = n === 1 ? k : k + ((wday(sel) - wday(k) + 7) % 7); head(); panel(); } });
const wp = mk(7), dp = mk(1);
const monthBox = h('div.mbox', null, h('div.whs'), mp.el);
const pager = () => ({ month: mp, week: wp, day: dp })[view];
const keyOf = d => (view === 'month' ? monthKey(d) : view === 'week' ? weekStart(d) : d);

function go(v) { if (v === view) { if (v !== 'tasks') select(T()); return; } view = v; set({ view: v }); render(); }
function step(d) { pager()?.go(d); }
function select(d, v) {
  sel = d; if (v && v !== view) { view = v; set({ view: v }); render(); return; }
  const p = pager(); if (!p) { panel(); return; }
  p.finish(); const k = keyOf(d);
  if (k === p.key) { mark(); head(); panel(); return; }
  for (const x of [-1, 1]) if (p.o.step(p.key, x) === k) { p.go(x); mark(); panel(); return; }
  p.show(k); scrollNow(); head(); panel();
}
function mark() { for (const c of mp.el.querySelectorAll('.cell')) { const on = +c.dataset.day === sel; c.classList.toggle('sel', on); c.setAttribute('aria-selected', on); } }

function head() {
  const a = ymd(sel);
  fill(title, view === 'tasks' ? h('b', null, '할 일') : [h('b', null, view === 'day' ? `${a.m}월 ${a.d}일 ${WD[wday(sel)]}요일` : `${a.m}월`), h('span', null, String(a.y)), icon('down')]);
  title.disabled = view === 'tasks';
  fill(todayBtn, icon('today'), h('span', null, String(ymd(T()).d)));
  for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-current', b.dataset.v === view ? 'page' : 'false');
  $('.arrows').hidden = view === 'tasks'; todayBtn.classList.toggle('here', sel === T()); hint();
}
function panel() { const s = side.querySelector('.scroll')?.scrollTop, same = side.dataset.day === String(sel); side.dataset.day = sel; fill(side, dayPanel(sel, open)); if (same && s) side.querySelector('.scroll').scrollTop = s; }
function sync() { const s = S.sync; cloud.dataset.st = s.state; cloud.title = s.email ? syncText(s) : '계정 연결 안 됨'; cloud.setAttribute('aria-label', '동기화: ' + cloud.title); }
function measure() { const n = mp.el.clientHeight; if (n !== tall) { tall = n; return true; } }
function scrollNow() { const s = pager()?.cur?.querySelector('.scroll'); if (s) for (const x of pager().el.querySelectorAll('.scroll')) x.scrollTop = Math.max(0, nowMin() / 60 * HOUR - s.clientHeight / 3); }

function render(keep) {
  document.body.dataset.view = view; head(); sync();
  if (view === 'tasks') { const s = keep && $('.tasks')?.scrollTop; fill(main, taskView(open, () => render(true))); if (s) $('.tasks').scrollTop = s; }
  else {
    const p = pager(), st = p.cur?.querySelector('.scroll')?.scrollTop, host = view === 'month' ? monthBox : p.el;
    if (main.firstChild !== host) fill(main, host);
    if (view === 'month') { fill($('.whs'), weekHead()); measure(); }
    p.show(keyOf(sel)); if (keep && st != null) for (const x of p.el.querySelectorAll('.scroll')) x.scrollTop = st; else scrollNow();
  }
  panel();
}

function plan() { const v = quick.value.trim(); return v ? parseQuick(v, view === 'tasks' ? T() : sel, T()) : null; }
function hint() {
  const p = plan(), task = view === 'tasks', d = ymd(sel);
  quick.placeholder = task ? '할 일 추가' : `${d.m}월 ${d.d}일에 추가`;
  const dated = p && (p.min != null || !task || p.day !== T() || p.title !== quick.value.trim());
  quickHint.textContent = p ? (task ? (dated ? dayText(p.day) + (p.min != null ? ' ' + timeText(p.min) : '') : '날짜 없음') : `${dayText(p.day)} ${p.min == null ? '하루 종일' : timeText(p.min) + (p.end ? ' – ' + timeText(p.end % 1440) : '')}`) : '';
  quickHint.dataset.dated = dated ? 1 : '';
}
async function quickAdd() {
  const p = plan(); if (!p) return; const task = view === 'tasks', dated = !task || quickHint.dataset.dated === '1';
  const f = blank(task ? 'task' : 'event', p.day, p.min, { title: p.title, all: p.min == null, dated });
  if (p.end) { f.ed = p.day + (p.end >= 1440 ? 1 : 0); f.em = p.end % 1440; }
  await commit(create(f)); quick.value = ''; hint(); if (!reveal(f.cal)) toast(dated ? `${dayText(p.day)}에 추가했습니다` : '추가했습니다');
  if (!task) select(p.day);
}

function jump() { const l = layer('dialog', [mini(sel, d => { l.close(true); select(d); }), h('div.btns', null, h('button.tb', { type: 'button', onclick: () => { l.close(true); select(T()); } }, '오늘'), h('button.tb', { type: 'button', onclick: () => l.close(true) }, '닫기'))], { label: '날짜로 이동' }); }
function search() {
  const out = h('div.ed-body'), q = h('input', { type: 'search', placeholder: '검색', 'aria-label': '검색', oninput: () => draw() }), draw = () => fill(out, searchResults(q.value, (o) => { l.close(true); if (o.s != null) select(o.s, view === 'tasks' ? 'month' : view); open(o); }));
  const l = layer('sheet page', [h('div.pg-top', null, ibtn('left', '뒤로', () => l.close()), q), out], { label: '검색' }); draw(); q.focus();
}
function drawer() {
  const list = h('div'), draw = () => fill(list, calList().map(c => h('div.rw', null, h('button.check', { type: 'button', role: 'checkbox', 'aria-checked': String(!c.f.hide), 'aria-label': c.f.name + ' 표시', css: { '--c': c.f.color }, onclick: async () => { await commit([{ id: c.id, t: 'cal', f: { hide: !c.f.hide } }]); } }, icon('check')), h('button.lb', { type: 'button', onclick: () => editCal(c) }, c.f.name))));
  drawCals = draw; draw();
  const l = layer('drawer', [h('div.dr-top', null, h('b', null, '하루캘린더'), ibtn('gear', '설정', () => { l.close(); openSettings(); })), h('div.card', null, h('h2.gh', null, '캘린더'), list, h('button.rw.link', { type: 'button', onclick: () => editCal() }, icon('plus'), h('span.lb', null, '캘린더 추가'))),
    h('button.rw.link.card', { type: 'button', onclick: () => { l.close(); openSettings(); } }, h('span.st', { class: S.sync.state }), h('span.lb', null, S.sync.email || '계정 연결하기', h('small', null, S.sync.email ? syncText(S.sync) : 'PC와 갤럭시탭에서 같이 보기')))], { label: '메뉴', onclose: () => { drawCals = null; } });
}
let drawCals = null;

onChange(what => {
  if (what.has('recs')) { render(true); drawCals?.(); }
  if (what.has('settings')) { if (!what.has('recs')) render(true); settingsChanged(); }
  if (what.has('platform')) { settingsChanged(); permsChanged(); }
  if (what.has('sync')) { sync(); settingsChanged(); accountChanged(); }
});
let rt; new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { if (view === 'month' && measure()) mp.show(mp.key); }, 60); }).observe(main);

// 자정이 지나면 '오늘'을 옮기고, 현재 시각 선을 움직인다
setInterval(() => { const t = T(); if (t !== today) { if (sel === today) sel = t; today = t; render(true); } else for (const n of document.querySelectorAll('.now')) n.style.top = nowMin() / 60 * HOUR + 'px'; }, 20_000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && T() !== today) { today = sel = T(); render(); } });

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (back()) e.preventDefault(); else document.activeElement?.blur(); return; }
  if (topLayer() || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || e.isComposing) return;
  const k = e.code, mv = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[k];
  if (mv && view !== 'tasks') { if (view === 'month') select(sel + mv); else if (Math.abs(mv) === 1) step(mv); else return; }
  else if (k === 'PageUp') step(-1); else if (k === 'PageDown') step(1);
  else if (k === 'KeyN') add(null); else if (k === 'KeyT') select(T()); else if (k === 'Slash') search(); else if (/^Digit[1-4]$/.test(k)) go(VIEWS[+k[5] - 1][0]);
  else if (k === 'Enter' && document.activeElement === document.body) add(null); else return;
  e.preventDefault();
});

// 위젯·알림에서 열 때: { day:'2026-12-23', id, occ, add:true, view }
function link(x) {
  if (!x) return; while (topLayer()) topLayer().close(true);
  const r = x.id && S.recs.get(x.id);
  if (x.view) { view = x.view; render(); } if (x.day) select(parseDay(x.day), x.id || view === 'tasks' && !x.view ? 'month' : undefined);
  if (r && !r.f.del) import('./lists.js').then(m => import('../core/recur.js').then(({ instances }) => { const d = x.occ && parseDay(x.occ), o = d != null && instances(r, d, d).find(i => i.occ === x.occ) || m.near(r, T()); if (o) open(o); }));
  else if (x.add) openEditor({ form: blank(x.add === 'task' ? 'task' : 'event', x.day ? sel : T()) });
}
backend.on((t, d) => { if (t === 'link') link(d); });
if (backend.os === 'web') { const { webAlarm } = await import('./alarm.js'); webAlarm(backend, layer, h); }
window.__haruBack = () => { if (back()) return true; if (view !== 'month') { go('month'); return true; } return false; };
render(); document.documentElement.classList.add('ready');
backend.call('ready').then(x => { link(x); if (!x && S.plat.perms?.some(p => !p.ok) && !S.settings.asked) openPerms(); }).catch(() => {});
