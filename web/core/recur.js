import { dayNum, dim, parseDay, parseMin, wday, ymd, fmtDay } from './time.js';
import { dateSet } from './model.js';

// 반복 규칙 r: { f:'D'|'W'|'M'|'Y', i:간격, d:[요일](W), n:몇째 주(M, 1~4 또는 -1=마지막), u:종료일 }

function nthDay(y, m, n, wd) {
  if (n > 0) return dayNum(y, m, 1) + ((wd - wday(dayNum(y, m, 1)) + 7) % 7) + (n - 1) * 7;
  const last = dayNum(y, m, dim(y, m));
  return last - ((wday(last) - wd + 7) % 7);
}

/** start 에서 시작하는 규칙 r 의 발생일 중 [from, to] 에 드는 것 (오름차순) */
export function expand(start, r, from, to) {
  if (!r) return start >= from && start <= to ? [start] : [];
  const out = [], i = Math.max(1, r.i | 0);
  if (r.u) to = Math.min(to, parseDay(r.u));
  from = Math.max(from, start);
  if (from > to) return out;
  const push = d => { if (d >= from && d <= to) out.push(d); };
  if (r.f === 'D') {
    for (let d = start + Math.ceil((from - start) / i) * i; d <= to; d += i) out.push(d);
  } else if (r.f === 'W') {
    const days = [...new Set(r.d && r.d.length ? r.d : [wday(start)])].sort((a, b) => a - b);
    const w0 = start - wday(start), step = 7 * i;
    for (let w = w0 + Math.max(0, Math.floor((from - w0) / step)) * step; w <= to; w += step)
      for (const x of days) push(w + x);
  } else if (r.f === 'M') {
    const s = ymd(start), a = ymd(from), base = s.y * 12 + s.m - 1;
    for (let k = Math.max(0, Math.floor((a.y * 12 + a.m - 1 - base) / i)); ; k++) {
      const t = base + k * i, y = Math.floor(t / 12), m = (t % 12) + 1;
      if (dayNum(y, m, 1) > to) break;
      if (r.n) push(nthDay(y, m, r.n, wday(start)));
      else if (s.d <= dim(y, m)) push(dayNum(y, m, s.d));
    }
  } else if (r.f === 'Y') {
    const s = ymd(start), a = ymd(from);
    for (let k = Math.max(0, Math.floor((a.y - s.y) / i)); ; k++) {
      const y = s.y + k * i;
      if (dayNum(y, 1, 1) > to) break;
      if (s.d <= dim(y, s.m)) push(dayNum(y, s.m, s.d));
    }
  }
  return out;
}

/** n회 반복을 종료일로 바꾼다 */
export function untilForCount(start, r, n) {
  const rule = { ...r, u: null };
  for (let span = 400; ; span *= 3) {
    const l = expand(start, rule, start, start + span);
    if (l.length >= n) return fmtDay(l[n - 1]);
    if (span > 1e5) return l.length ? fmtDay(l[l.length - 1]) : fmtDay(start);
  }
}

export const alive = r => !r.f.del;

/**
 * 레코드의 [from, to] 범위 인스턴스. occ 는 원래 발생일(예외·완료의 열쇠).
 * w(일정): { s:'YYYY-MM-DD[THH:MM]', e:..., a:종일, r }   w(할 일): { s:'YYYY-MM-DD[THH:MM]', r } 또는 null
 */
export function instances(rec, from, to) {
  const w = rec.f.w;
  if (!w || !w.s || !alive(rec)) return [];
  const s = parseDay(w.s), timed = w.s.length > 10 && !w.a;
  const task = rec.t === 'task';
  const span = task || !w.e ? 0 : Math.max(0, parseDay(w.e) - s);
  const sm = timed ? parseMin(w.s.slice(11)) : 0;
  const em = timed ? (task || !w.e ? sm : parseMin(w.e.slice(11))) : 1440;
  const days = expand(s, w.r, from - span, to);
  if (!days.length) return [];
  const ex = w.r ? dateSet(rec, 'x/') : null, dn = task && w.r ? dateSet(rec, 'dn/') : null;
  const out = [];
  for (const d of days) {
    const occ = fmtDay(d);
    if (ex && ex.has(occ)) continue;
    out.push({ rec, id: rec.id, occ, s: d, e: d + span, sm, em, all: !timed, done: task && (dn ? dn.has(occ) : !!rec.f.done) });
  }
  return out;
}
