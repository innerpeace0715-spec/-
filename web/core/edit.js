// 편집 동작을 commit 용 ops 로 바꾸는 순수 함수들. 되돌리기용 역연산도 만든다.
import { fmtDay, parseDay, fmtMin } from './time.js';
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
/** 반복을 n일 옮긴다. 종료일도 함께 옮겨야 마지막 회차가 잘리지 않는다 */
const shiftRule = (r, n) => (r && n ? { ...r, ...(r.f === 'W' && r.d ? { d: r.d.map(d => (((d + n) % 7) + 7) % 7).sort((a, b) => a - b) } : {}), ...(r.u ? { u: fmtDay(parseDay(r.u) + n) } : {}) } : r);
const isFirst = (rec, occ) => { const s = parseDay(rec.f.w.s), o = parseDay(occ); return !expand(s, rec.f.w.r, s, o - 1).length; };

/** 기존 레코드 수정. scope: 'all' | 'one' | 'after' (반복일 때만 의미가 있다) */
export function update(rec, occ, x, scope = 'all') {
  const old = rec.f.w;
  if (old?.r && scope === 'one') {
    const [op] = create({ ...x, r: null });
    if (rec.t === 'task' && dateSet(rec, 'dn/').has(occ)) op.f.done = new Date().toISOString();
    return [{ id: rec.id, t: rec.t, f: { ['x/' + occ]: true } }, op];
  }
  if (old?.r && scope === 'after' && !isFirst(rec, occ)) {
    const o = parseDay(occ), [op] = create({ ...x, r: eq(x.r, old.r) ? shiftRule(x.r, x.sd - o) : x.r });
    if (op.f.w?.r) for (const p of ['x/', 'dn/']) for (const d of dateSet(rec, p)) if (parseDay(d) >= o) op.f[p + fmtDay(parseDay(d) + x.sd - o)] = true;
    return [endBefore(rec, o), op];
  }
  const f = fields(x);
  if (old?.r && f.w) {
    // 반복 전체: 화면에서 고친 것은 occ 회차이므로 그 이동량만큼 첫 회차를 옮긴다
    const n = x.sd - parseDay(occ), len = x.t === 'task' ? 0 : x.ed - x.sd, s = parseDay(old.s) + n;
    f.w.s = fmtDay(s) + f.w.s.slice(10);
    if (f.w.e) f.w.e = fmtDay(s + len) + f.w.e.slice(10);
    if (n && eq(x.r, old.r)) {
      f.w.r = shiftRule(x.r, n);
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
