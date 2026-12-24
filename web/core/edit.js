// 편집 동작을 commit 용 ops 로 바꾸는 순수 함수들. 되돌리기용 역연산도 만든다.
import { dim, fmtDay, parseDay, fmtMin, wday, ymd } from './time.js';
import { newId, dateSet } from './model.js';
import { expand } from './recur.js';

/**
 * 폼 상태 → 필드. form: { t, title, all, sd, sm, ed, em, r, dated, al, as, snd, cal, loc, notes, star }
 * (sd/ed 는 일수, sm/em 은 분. 할 일은 dated=false 면 날짜 없음, all=true 면 시각 없음)
 */
export function fields(x) {
  const at = (d, m) => fmtDay(d) + (x.all ? '' : 'T' + fmtMin(m));
  const w = x.t === 'task' ? (x.dated ? { s: at(x.sd, x.sm), r: x.r || null } : null)
    : { s: at(x.sd, x.sm), e: at(x.ed, x.em), a: !!x.all, r: x.r || null };
  return { title: x.title.trim(), w, al: w ? [...new Set(x.al)].sort((a, b) => a - b) : [], as: x.as || null, snd: x.snd || null, cal: x.cal, loc: x.loc || '', notes: x.notes || '', ...(x.t === 'task' ? { star: !!x.star } : {}) };
}
export const create = x => { const id = newId(); return [{ id, t: x.t, f: { ...fields(x), ...(x.t === 'task' ? { done: null } : {}) } }]; };

const eq = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/** '매월 n째 요일' 을 날짜 d 에 맞춘다 */
function nthOf(r, d) {
  if (r.f !== 'M' || !r.n) return r; const x = ymd(d), n = Math.ceil(x.d / 7), last = x.d + 7 > dim(x.y, x.m);
  return { ...r, n: n > 4 || (r.n === -1 && last) ? -1 : n };
}
/** 이미 있는 반복을 통째로 n일 옮긴다(옮긴 회차의 날짜가 d). 종료일도 함께 옮겨야 마지막 회차가 잘리지 않는다 */
export const moveRule = (r, n, d) => (r && n ? nthOf({ ...r, ...(r.f === 'W' && r.d ? { d: r.d.map(d => (((d + n) % 7) + 7) % 7).sort((a, b) => a - b) } : {}), ...(r.u ? { u: fmtDay(parseDay(r.u) + n) } : {}) }, d) : r);
/** 새로 만드는 반복의 시작일을 old → d 로 바꿀 때, 시작일이 규칙에서 빠지지 않게 맞춘다 */
export function fitRule(r, d, old) {
  if (!r) return r; const w = wday(d), o = nthOf({ ...r }, d);
  if (o.f === 'W' && o.d && !o.d.includes(w)) o.d = o.d.length === 1 ? [w] : [...o.d, w].sort((a, b) => a - b);
  if (o.u && parseDay(o.u) < d) o.u = fmtDay(parseDay(o.u) + d - old);
  return o;
}
const isFirst = (rec, occ) => { const s = parseDay(rec.f.w.s), o = parseDay(occ); return !expand(s, rec.f.w.r, s, o - 1).length; };

/**
 * 기존 레코드 수정. scope: 'all' | 'one' | 'after' (반복일 때만 의미가 있다)
 * x0(편집을 연 시점의 폼)을 주면 그때와 달라진 항목만 쓴다. 그 사이 다른 기기가 고친 나머지 항목은 그대로 둔다
 */
export function update(rec, occ, x, scope = 'all', x0 = null) {
  const old = rec.f.w, n = old?.s && occ ? x.sd - parseDay(occ) : 0, moved = moveRule(old?.r, n, x.sd), same = eq(x.r, old?.r) || eq(x.r, moved);
  if (x0) { x = { ...x }; for (const k of ['title', 'cal', 'as', 'snd', 'loc', 'notes', 'star', ...(x.all === x0.all && x.dated === x0.dated ? ['al'] : [])]) if (eq(x[k], x0[k]) && rec.f[k] !== undefined) x[k] = rec.f[k]; }
  if (old?.r && scope === 'one') {
    const [op] = create({ ...x, r: null });
    if (rec.t === 'task' && dateSet(rec, 'dn/').has(occ)) op.f.done = new Date().toISOString();
    return [{ id: rec.id, t: rec.t, f: { ['x/' + occ]: true } }, op];
  }
  if (old?.r && scope === 'after' && !isFirst(rec, occ)) {
    const o = parseDay(occ), [op] = create({ ...x, r: same ? moved : x.r });
    if (op.f.w?.r) for (const p of ['x/', 'dn/']) for (const d of dateSet(rec, p)) if (parseDay(d) >= o) op.f[p + fmtDay(parseDay(d) + x.sd - o)] = true;
    return [endBefore(rec, o), op];
  }
  const f = fields(x);
  if (x0 && eq(f.w, fields(x0).w)) delete f.w;
  if (old?.r && f.w) {
    // 반복 전체: 화면에서 고친 것은 occ 회차이므로 그 이동량만큼 첫 회차를 옮긴다
    const len = x.t === 'task' ? 0 : x.ed - x.sd, s = parseDay(old.s) + n;
    f.w.s = fmtDay(s) + f.w.s.slice(10);
    if (f.w.e) f.w.e = fmtDay(s + len) + f.w.e.slice(10);
    if (n && same) {
      f.w.r = moved;
      for (const p of ['x/', 'dn/']) { const ds = [...dateSet(rec, p)]; for (const d of ds) f[p + d] = null; for (const d of ds) f[p + fmtDay(parseDay(d) + n)] = true; }
    }
  }
  return [{ id: rec.id, t: rec.t, f }];
}
const endBefore = (rec, o) => ({ id: rec.id, t: rec.t, f: { w: { ...rec.f.w, r: { ...rec.f.w.r, u: fmtDay(o - 1) } } } });

export function remove(rec, occ, scope = 'all') {
  if (rec.f.w?.r && scope === 'one') return [{ id: rec.id, t: rec.t, f: { ['x/' + occ]: true } }];
  if (rec.f.w?.r && scope === 'after' && !isFirst(rec, occ)) return [endBefore(rec, parseDay(occ))];
  return [{ id: rec.id, t: rec.t, f: { del: true } }];
}
export function toggle(rec, occ, on) {
  return [{ id: rec.id, t: rec.t, f: rec.f.w?.r ? { ['dn/' + occ]: on ? true : null } : { done: on ? new Date().toISOString() : null } }];
}
/** ops 를 적용하기 직전의 값으로 되돌리는 ops */
export function inverse(ops, get) {
  return ops.map(({ id, t, f }) => {
    const r = get(id);
    return { id, t, f: r ? Object.fromEntries(Object.keys(f).map(k => [k, r.f[k] ?? null])) : { del: true } };
  });
}
