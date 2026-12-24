import { h, icon } from './dom.js';
import { S, range, color, T, WD, timeText } from './state.js';
import { wday, ymd, nowMin } from '../core/time.js';
import { columns, lanes } from '../core/query.js';
import { dayCls, holiday } from './month.js';

export const weekStart = d => d - ((wday(d) - S.settings.weekStart + 7) % 7);
export const HOUR = 56;

/** 시간표 (n=7 주, n=1 일) */
export function week(d0, n, { open, create, pick }) {
  const all = range(d0, d0 + n - 1), t = T();
  // 자정을 넘기는 일정은 하루가 안 되면 날짜별로 잘라 시간표에 그린다
  const span = o => o.all || (o.e - o.s) * 1440 + o.em - o.sm >= 1440;
  const top = all.filter(span), ln = lanes(top, d0).filter(b => b.a < n).map(b => ({ ...b, b: Math.min(b.b, n - 1) })), rows = Math.max(0, ...ln.map(b => b.l + 1));
  const hidden = ln.filter(b => b.l >= 4).length;
  const head = h('div.wk-head', { css: { '--n': n } }, h('span'), Array.from({ length: n }, (_, i) => { const d = d0 + i; return h('button', { type: 'button', class: [dayCls(d), d === t && 'today'].filter(Boolean).join(' '), onclick: () => pick(d), 'aria-label': `${ymd(d).m}월 ${ymd(d).d}일` }, h('small', null, WD[wday(d)]), h('b', null, String(ymd(d).d)), n === 1 && holiday(d) && h('em', null, holiday(d))); }));
  const strip = h('div.wk-all', { css: { '--n': n, '--rows': Math.min(rows, 4) }, class: rows ? '' : 'none' }, rows > 4 ? h('button.wm', { type: 'button', 'aria-label': '종일 일정 모두 보기', onclick: e => { const v = strip.classList.toggle('open'); e.currentTarget.textContent = v ? '접기' : '+' + hidden; } }, '+' + hidden) : h('span', null, rows ? '종일' : ''), h('div.scrolly', null, h('div', { css: { height: rows * 25 + 'px' } }, ln.map(({ o, a, b, l }) => bar(o, open, d0 + a, { '--a': a, '--k': b - a + 1, '--l': l, '--n': n })))));
  const cols = Array.from({ length: n }, (_, i) => {
    const d = d0 + i;
    const list = columns(all.filter(o => !span(o) && o.s <= d && o.e >= d && !(o.e === d && o.s < d && !o.em)).map(o => { const t0 = o.s < d ? 0 : o.sm; return { o, t0, t1: o.e > d ? 1440 : Math.max(o.em, t0 + (o.rec.t === 'task' ? 30 : 0)) }; }));
    return h('div.col', { class: d === t ? 'today' : '', onclick: e => { if (e.target !== e.currentTarget) return; const m = Math.floor(e.offsetY / HOUR * 2) * 30; create(d, Math.min(1410, Math.max(0, m))); } },
      list.map(({ o, t0, t1, col, cols: c }) => h('button.ev', { type: 'button', class: [o.rec.t === 'task' && 'task', o.done && 'done', t1 - t0 < 45 && 'short'].filter(Boolean).join(' '), css: { '--c': color(o.rec), top: t0 / 60 * HOUR + 'px', height: Math.max(22, (Math.min(1440, t1) - t0) / 60 * HOUR - 2) + 'px', left: `calc(${col / c * 100}% + 1px)`, width: `calc(${100 / c}% - 3px)` }, onclick: () => open(o, d) },
        h('b', null, o.rec.t === 'task' && h('i.ck', null, o.done && icon('check')), o.rec.f.title || '(제목 없음)'), h('small', null, timeText(o.sm) + (o.rec.f.loc ? ' · ' + o.rec.f.loc : '')))),
      d === t && h('i.now', { css: { top: nowMin() / 60 * HOUR + 'px' } }));
  });
  return h('div.wk', null, head, strip, h('div.scroll', null, h('div.wk-body', { css: { '--n': n, height: 24 * HOUR + 'px' } }, h('div.hours', null, Array.from({ length: 23 }, (_, i) => h('span', { css: { top: (i + 1) * HOUR + 'px' } }, `${i + 1 < 12 ? '오전' : '오후'} ${(i + 1) % 12 || 12}시`))), cols)));
}
const bar = (o, open, d, css) => h('button.bar.full', { type: 'button', class: [o.rec.t === 'task' && 'task', o.done && 'done'].filter(Boolean).join(' '), css: { ...css, '--c': color(o.rec) }, onclick: () => open(o, d) }, o.rec.t === 'task' && h('i.ck', null, o.done && icon('check')), h('span', null, o.rec.f.title || '(제목 없음)'));
