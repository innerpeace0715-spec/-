// 날짜는 1970-01-01 부터의 일수(정수), 시각은 자정부터의 분으로 다룬다.
// 일정은 시간대 없는 '벽시계 시각'이라 어느 기기에서 봐도 같은 시각으로 보인다.
export const p2 = n => (n < 10 ? '0' : '') + n;
export const dayNum = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / 864e5);
export const parseDay = s => dayNum(+s.slice(0, 4), +s.slice(5, 7), +s.slice(8, 10));
export function ymd(n) { const d = new Date(n * 864e5); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() }; }
export function fmtDay(n) { const { y, m, d } = ymd(n); return `${y}-${p2(m)}-${p2(d)}`; }
export const wday = n => (((n + 4) % 7) + 7) % 7; // 0=일
export const dim = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const parseMin = s => +s.slice(0, 2) * 60 + +s.slice(3, 5);
export const fmtMin = m => p2(Math.floor(m / 60)) + ':' + p2(m % 60);
export const today = (now = new Date()) => dayNum(now.getFullYear(), now.getMonth() + 1, now.getDate());
export const nowMin = (now = new Date()) => now.getHours() * 60 + now.getMinutes();
/** 일수+분 → 이 기기 시간대의 epoch ms */
export function toMs(day, min) { const { y, m, d } = ymd(day); return new Date(y, m - 1, d, 0, min).getTime(); }
export const msDay = ms => today(new Date(ms));
