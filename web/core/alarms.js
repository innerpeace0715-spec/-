import { instances, alive } from './recur.js';
import { hlcMs } from './model.js';
import { msDay, toMs } from './time.js';

export const DAY = 864e5;
/**
 * (from, to] 사이에 울려야 할 알림을 시간순으로 돌려준다.
 * al: [분] — 시작 몇 분 전. 종일 일정은 그날 0시 기준이라 -540 이면 당일 오전 9시다.
 * 알림 시각이 지난 뒤에 만들거나 고친 일정은 울리지 않는다.
 */
export function alarmsBetween(recs, from, to) {
  const out = [];
  for (const r of recs) {
    const al = r.f.al;
    if ((r.t !== 'event' && r.t !== 'task') || !Array.isArray(al) || !al.length || !r.f.w || !alive(r)) continue;
    const hi = Math.max(...al), lo = Math.min(...al);
    const a = msDay(from + Math.min(0, lo) * 6e4) - 1, b = msDay(to + Math.max(0, hi) * 6e4) + 1;
    let edited = Math.max(hlcMs(r.c.w), hlcMs(r.c.al)); if (edited > to) edited = 0; // 시계가 빠른 기기가 남긴 미래 시각은 믿지 않는다
    for (const o of instances(r, a, b)) {
      // instances 는 여러 날 일정의 중간 날짜도 포함하므로 시작일 기준으로만 계산한다
      if (o.done) continue;
      const start = toMs(o.s, o.sm);
      for (const m of new Set(al)) {
        const at = start - m * 6e4;
        if (at > from && at <= to && at > edited)
          out.push({ key: `${r.id}|${o.occ}|${m}|${at}`, at, id: r.id, t: r.t, occ: o.occ, start, all: o.all, title: r.f.title || '', loc: r.f.loc || '', as: r.f.as || null, snd: r.f.snd || null });
      }
    }
  }
  return out.sort((x, y) => x.at - y.at || (x.key < y.key ? -1 : 1));
}
