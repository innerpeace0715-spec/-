import { h, icon } from './dom.js';
import { S, range, color, T, WD, whenText } from './state.js';
import { dayNum, dim, wday, ymd, fmtDay } from '../core/time.js';
import { byTime, lanes } from '../core/query.js';

export const monthKey = d => { const x = ymd(d); return x.y * 12 + x.m - 1; };
export const firstOf = k => dayNum(Math.floor(k / 12), (k % 12) + 1, 1);
export const grid0 = k => { const f = firstOf(k); return f - ((wday(f) - S.settings.weekStart + 7) % 7); };
export const holiday = d => S.hol[fmtDay(d)];
export const dayCls = d => (holiday(d) || wday(d) === 0 ? 'sun' : wday(d) === 6 ? 'sat' : '');
export const weekHead = () => h('div.wh', { 'aria-hidden': 'true' }, Array.from({ length: 7 }, (_, i) => { const w = (i + S.settings.weekStart) % 7; return h('span', { class: w === 0 ? 'sun' : w === 6 ? 'sat' : '' }, WD[w]); }));

/** 한 달 판. height: 판의 높이. 칸에 들어가는 막대 줄 수를 여기서 계산한다 */
export function month(k, { sel, height, pick, open }) {
  const g = grid0(k), f = firstOf(k), y = Math.floor(k / 12), m = (k % 12) + 1, last = f + dim(y, m) - 1;
  const weeks = Math.ceil((last - g + 1) / 7), rows = Math.max(1, Math.floor(((height || 600) / weeks - 31) / 21)), t = T();
  // 여러 날 일정 → 일정 → 할 일 순으로 자리를 준다
  const all = range(g, g + weeks * 7 - 1).slice().sort((a, b) => (b.e > b.s) - (a.e > a.s) || (a.rec.t === 'task') - (b.rec.t === 'task') || a.s - b.s || byTime(a, b));
  const el = h('div.month', { role: 'grid', 'aria-label': `${y}년 ${m}월`, css: { '--weeks': weeks } });
  for (let w = 0; w < weeks; w++) {
    const a = g + w * 7, bars = lanes(all.filter(o => o.s <= a + 6 && o.e >= a), a), more = new Array(7).fill(0), count = new Array(7).fill(0);
    const maxL = new Array(7).fill(0); for (const b of bars) for (let i = b.a; i <= b.b; i++) { maxL[i] = Math.max(maxL[i], b.l + 1); count[i]++; }
    const cells = Array.from({ length: 7 }, (_, i) => {
      const d = a + i, hd = holiday(d), out = d < f || d > last;
      return h('button.cell', { type: 'button', role: 'gridcell', 'data-day': d, class: [dayCls(d), out && 'out', d === t && 'today', d === sel && 'sel'].filter(Boolean).join(' '), 'aria-selected': String(d === sel), 'aria-label': `${ymd(d).m}월 ${ymd(d).d}일 ${WD[wday(d)]}요일${hd ? ' ' + hd : ''}, 일정 ${count[i]}개`, onclick: () => pick(d), ondblclick: () => pick(d, true) },
        h('span.num', null, String(ymd(d).d)), hd && h('span.hol', null, hd));
    });
    const row = h('div.week', { role: 'row' }, cells);
    for (const b of bars) {
      // 줄이 넘치는 칸은 마지막 줄을 '+n' 에 내준다
      let hide = b.l >= rows; for (let i = b.a; i <= b.b && !hide; i++) if (maxL[i] > rows && b.l >= rows - 1) hide = true;
      if (hide) { for (let i = b.a; i <= b.b; i++) more[i]++; continue; }
      const { o } = b, task = o.rec.t === 'task';
      row.append(h('button.bar', { type: 'button', tabIndex: -1, class: [o.all || o.e > o.s ? 'full' : 'timed', task && 'task', o.done && 'done', o.s < a && 'cl', o.e > a + 6 && 'cr', o.s < f && o.e < f || o.s > last ? 'out' : ''].filter(Boolean).join(' '),
        css: { '--c': color(o.rec), '--a': b.a, '--n': b.b - b.a + 1, '--l': b.l }, title: [o.rec.f.title, whenText(o)].filter(Boolean).join('\n'), onclick: () => open(o, a + b.a) },
        task && h('i.ck', null, o.done && icon('check')), h('span', null, o.rec.f.title || '(제목 없음)')));
    }
    more.forEach((n, i) => { if (n) row.append(h('span.more', { css: { '--a': i, '--l': rows - 1 } }, '+' + n)); });
    el.append(row);
  }
  return el;
}

/** 날짜 고르기용 작은 달력 */
export function mini(day, pick) {
  let k = monthKey(day); const el = h('div.mini');
  const draw = () => {
    const g = grid0(k), f = firstOf(k);
    el.replaceChildren(h('div.mh', null, h('button.ib', { type: 'button', 'aria-label': '이전 달', onclick: () => { k--; draw(); } }, icon('left')), h('b', null, `${Math.floor(k / 12)}년 ${(k % 12) + 1}월`), h('button.ib', { type: 'button', 'aria-label': '다음 달', onclick: () => { k++; draw(); } }, icon('right'))),
      weekHead(), h('div.mg', null, Array.from({ length: 42 }, (_, i) => { const d = g + i, out = monthKey(d) !== k; return h('button', { type: 'button', class: [dayCls(d), out && 'out', d === T() && 'today', d === day && 'sel'].filter(Boolean).join(' '), 'aria-label': `${ymd(d).m}월 ${ymd(d).d}일`, onclick: () => { day = d; pick(d); if (el.isConnected) { k = monthKey(d); draw(); } } }, String(ymd(d).d)); })));
  };
  draw(); return el;
}
