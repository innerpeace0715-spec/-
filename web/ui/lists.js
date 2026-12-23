import { h, icon } from './dom.js';
import { S, on, color, T, WD, whenText, relDay, timeText, commit, commitUndo } from './state.js';
import { byTime, tasks } from '../core/query.js';
import { toggle } from '../core/edit.js';
import { ymd, wday } from '../core/time.js';
import { holiday, dayCls } from './month.js';

export const checkBtn = (o, after) => h('button.check', { type: 'button', role: 'checkbox', 'aria-checked': String(o.done), 'aria-label': `${o.rec.f.title || '할 일'} 완료`, css: { '--c': color(o.rec) }, onclick: e => {
  e.stopPropagation(); const b = e.currentTarget, next = !o.done; b.setAttribute('aria-checked', String(next)); b.closest('.item')?.classList.toggle('done', next);
  // 체크 모양을 보여 준 뒤 목록을 다시 그린다
  setTimeout(() => { next ? commitUndo(toggle(o.rec, o.occ, true), '할 일을 완료했습니다') : commit(toggle(o.rec, o.occ, false)); after?.(); }, 220);
} }, icon('check'));

export function row(o, open, day, showDay) {
  const { f } = o.rec, task = o.rec.t === 'task', w = whenText(o, day);
  const sub = [showDay && o.s != null ? relDay(o.s) + (o.all ? '' : ' ' + timeText(o.sm)) : w, f.loc].filter(Boolean).join(' · ');
  return h('div.item', { class: [task && 'task', o.done && 'done'].filter(Boolean).join(' '), css: { '--c': color(o.rec) } }, task ? checkBtn(o) : h('i.dot'),
    h('button.tx', { type: 'button', onclick: () => open(o, day) }, h('b', null, f.star && task && icon('star'), f.title || '(제목 없음)'), sub && h('small', null, sub)),
    h('span.tags', null, f.w?.r && icon('repeat'), f.al?.length > 0 && !o.done && icon('bell')));
}

export function dayPanel(d, open) {
  const l = on(d).slice().sort((a, b) => a.done - b.done || byTime(a, b)), hd = holiday(d), k = d - T();
  return h('div.day', null, h('div.day-h', { class: dayCls(d) }, h('b', null, String(ymd(d).d)), h('span', null, WD[wday(d)] + '요일'), hd ? h('em', null, hd) : k === 0 && h('em.t', null, '오늘')),
    h('div.scroll.items', null, l.length ? l.map(o => row(o, open, d)) : h('p.empty', null, '등록된 일정이 없습니다')));
}

const G = [['late', '기한 지남'], ['today', '오늘'], ['tomorrow', '내일'], ['week', '이번 주 안에'], ['later', '나중에'], ['none', '날짜 없음'], ['done', '완료']];
let showDone = false;
export function taskView(open, redraw) {
  const g = tasks(S.recs.values(), S.cm, T()), any = G.some(([k]) => k !== 'done' && g[k].length);
  return h('div.tasks.scroll', null, h('div.inner', null,
    !any && h('div.empty.big', null, icon('check'), h('p', null, g.done.length ? '남은 할 일이 없습니다' : '아래에 할 일을 적어 보세요')),
    G.map(([k, name]) => g[k].length > 0 && h('section', { class: 'g-' + k }, k === 'done'
      ? h('button.gh', { type: 'button', 'aria-expanded': String(showDone), onclick: () => { showDone = !showDone; redraw(); } }, name, h('span', null, String(g.done.length)), icon(showDone ? 'down' : 'right')) : h('h2.gh', null, name, h('span', null, String(g[k].length))),
      (k !== 'done' || showDone) && h('div.card', null, g[k].slice(0, 100).map(o => row(o, open, null, k !== 'today' && k !== 'tomorrow' || !o.all && k !== 'today')))))));
}

export function searchResults(q, open) {
  q = q.trim().toLowerCase(); if (!q) return h('p.empty', null, '제목, 장소, 메모에서 찾습니다');
  const hit = [], t = T();
  for (const r of S.recs.values()) {
    if (r.t === 'cal' || r.f.del || ![r.f.title, r.f.loc, r.f.notes].some(x => (x || '').toLowerCase().includes(q))) continue;
    hit.push(r);
  }
  const occ = hit.map(r => near(r, t)).filter(Boolean).sort((a, b) => Math.abs((a.s ?? t) - t) - Math.abs((b.s ?? t) - t)).slice(0, 80);
  return occ.length ? h('div.card', null, occ.map(o => row(o, open, o.s, true))) : h('p.empty', null, '검색 결과가 없습니다');
}
import { instances } from '../core/recur.js';
/** 오늘에서 가장 가까운 회차 */
export function near(r, t) {
  if (!r.f.w) return { rec: r, id: r.id, occ: null, s: null, all: true, done: !!r.f.done };
  if (!r.f.w.r) return instances(r, -1e6, 1e6)[0];
  return instances(r, t, t + 800)[0] || instances(r, t - 1500, t).pop();
}
