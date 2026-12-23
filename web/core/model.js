// 레코드 모델과 충돌 병합. Kotlin 쪽 Core.kt 와 같은 규칙이며 tests/vectors.json 으로 함께 검증한다.
//
// 레코드: { id, t:'event'|'task'|'cal', f:{필드:값}, c:{필드:HLC} }
// 필드마다 HLC(하이브리드 논리 시계)를 따로 가지므로, 두 기기가 오프라인에서 같은 일정의
// 서로 다른 항목을 고쳐도 둘 다 살아남는다. 같은 항목이면 나중에 고친 쪽이 이긴다.

export class Clock {
  constructor(node, last = '') { this.node = node; this.ms = 0; this.n = 0; if (last) this.recv(last); }
  now(wall = Date.now()) {
    if (wall > this.ms) { this.ms = wall; this.n = 0; } else this.n++;
    return this.str();
  }
  str() { return fmt(this.ms, this.n, this.node); }
  recv(h) {
    const ms = hlcMs(h), n = parseInt(h.slice(10, 14), 36) || 0;
    if (ms > this.ms) { this.ms = ms; this.n = n; } else if (ms === this.ms && n > this.n) this.n = n;
  }
}
const fmt = (ms, n, node) => ms.toString(36).padStart(9, '0') + '-' + n.toString(36).padStart(4, '0') + '-' + node;
export const hlcMs = h => (h && h.length > 9 ? parseInt(h.slice(0, 9), 36) || 0 : 0);

/** b 를 a 에 병합한다. 반환: { rec, fromB: b에서 새로 가져온 것이 있음, ahead: 결과가 b보다 앞섬 } */
export function merge(a, b) {
  if (!a) return { rec: b, fromB: true, ahead: false };
  const f = { ...a.f }, c = { ...a.c };
  let fromB = false, ahead = false;
  for (const k of Object.keys(b.c)) {
    if (!(k in c) || b.c[k] > c[k]) { c[k] = b.c[k]; f[k] = b.f[k] === undefined ? null : b.f[k]; fromB = true; }
    else if (b.c[k] < c[k]) ahead = true;
  }
  for (const k of Object.keys(a.c)) if (!(k in b.c)) ahead = true;
  return { rec: { id: a.id, t: a.t, f, c }, fromB, ahead };
}

export const newId = () => {
  const b = new Uint8Array(12); globalThis.crypto.getRandomValues(b);
  return Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
};

export const isRec = r => !!r && typeof r.id === 'string' && ['event', 'task', 'cal'].includes(r.t)
  && r.f && typeof r.f === 'object' && r.c && typeof r.c === 'object';

/** 'x/2026-12-23' 처럼 접두사로 저장한 날짜 집합 (반복 예외, 반복 할 일 완료) */
export function dateSet(rec, prefix) {
  const s = new Set();
  for (const k in rec.f) if (rec.f[k] === true && k.startsWith(prefix)) s.add(k.slice(prefix.length));
  return s;
}
