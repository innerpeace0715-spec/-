import { instances, alive } from './recur.js';

export const cals = recs => [...recs].filter(r => r.t === 'cal' && alive(r)).sort((a, b) => (a.f.ord || 0) - (b.f.ord || 0) || (a.id < b.id ? -1 : 1));
export function calMap(recs) {
  const m = new Map(); for (const r of recs) if (r.t === 'cal' && alive(r)) m.set(r.id, r); return m;
}
export const shown = (r, cm) => alive(r) && !cm.get(r.f.cal)?.f.hide;
export const byTime = (a, b) => b.all - a.all || a.sm - b.sm || (a.rec.f.title || '').localeCompare(b.rec.f.title || '') || (a.id < b.id ? -1 : 1);

/** [from, to] 에 걸치는 일정과 날짜 있는 할 일 */
export function items(recs, cm, from, to) {
  const out = [];
  for (const r of recs) if (r.t !== 'cal' && shown(r, cm)) for (const o of instances(r, from, to)) out.push(o);
  return out.sort((a, b) => a.s - b.s || (b.e - b.s) - (a.e - a.s) || byTime(a, b));
}

/** 할 일 목록. 반복 할 일은 오늘 이후 아직 안 한 가장 가까운 회차 하나만 보여 준다 */
export function tasks(recs, cm, today) {
  const g = { late: [], today: [], tomorrow: [], week: [], later: [], none: [], done: [] };
  for (const r of recs) {
    if (r.t !== 'task' || !shown(r, cm)) continue;
    const w = r.f.w;
    if (!w) { (r.f.done ? g.done : g.none).push({ rec: r, id: r.id, occ: null, s: null, sm: 0, all: true, done: !!r.f.done }); continue; }
    let o;
    if (w.r) {
      const now = instances(r, today, today).find(i => i.done); if (now) g.done.push(now); // 오늘 끝낸 회차는 '완료'에서 되돌릴 수 있게 한다
      for (const span of [40, 800, 4000]) { o = instances(r, today, today + span).find(i => !i.done); if (o) break; }
      if (!o) continue;
    } else o = instances(r, -1e6, 1e6)[0];
    if (!o) continue;
    const k = o.s - today;
    (o.done ? g.done : k < 0 ? g.late : k === 0 ? g.today : k === 1 ? g.tomorrow : k < 7 ? g.week : g.later).push(o);
  }
  const at = o => (o.rec.f.w?.r ? '9' : String(o.rec.f.done || '')), star = (a, b) => !!b.rec.f.star - !!a.rec.f.star;
  for (const k in g) g[k].sort((a, b) => (k === 'done' ? (at(a) < at(b) ? 1 : -1) : k === 'none' ? star(a, b) || (a.rec.c.title < b.rec.c.title ? 1 : -1) : a.s - b.s || star(a, b) || (a.all - b.all) || a.sm - b.sm));
  return g;
}

/** 한 주(7일) 안에서 막대가 겹치지 않게 줄 번호를 매긴다 */
export function lanes(list, from) {
  const used = [], out = [];
  for (const o of list) {
    const a = Math.max(0, o.s - from), b = Math.min(6, o.e - from); if (b < 0 || a > 6) continue;
    let l = 0; while (used[l]?.some(([x, y]) => a <= y && b >= x)) l++;
    (used[l] ||= []).push([a, b]); out.push({ o, a, b, l });
  }
  return out;
}

/** 시간표에서 겹치는 일정을 나란히 놓는다 → { o, col, cols } */
export function columns(list) {
  const out = []; let group = [], end = -1;
  const flush = () => { const n = Math.max(0, ...group.map(g => g.col)) + 1; for (const g of group) g.cols = n; out.push(...group); group = []; };
  for (const o of [...list].sort((a, b) => a.t0 - b.t0 || b.t1 - a.t1)) {
    const t1 = Math.max(o.t1, o.t0 + 25);
    if (o.t0 >= end) { flush(); end = -1; }
    let col = 0; while (group.some(g => g.col === col && g.t1 > o.t0)) col++;
    group.push({ ...o, t1, col }); end = Math.max(end, t1);
  }
  flush(); return out;
}
