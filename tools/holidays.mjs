// 대한민국 공휴일(대체공휴일 포함) 표를 만든다 → web/core/holidays.json
import fs from 'node:fs';
import { dayNum, fmtDay, wday } from '../web/core/time.js';
const lunar = {}; const f = new Intl.DateTimeFormat('en-u-ca-dangi', { timeZone: 'UTC', month: 'numeric', day: 'numeric' });
for (let n = dayNum(2024, 1, 1); n <= dayNum(2036, 12, 31); n++) {
  const p = Object.fromEntries(f.formatToParts(new Date(n * 864e5)).map(x => [x.type, x.value]));
  const y = fmtDay(n).slice(0, 4), k = `${y}|${p.month}/${p.day}`; lunar[k] ??= n;
}
const out = {};
for (let y = 2024; y <= 2035; y++) {
  const L = (m, d) => lunar[`${y}|${m}/${d}`], day = {}, add = (n, t) => (day[n] ??= []).push(t);
  const group = (n, t) => { add(n - 1, t + ' 연휴'); add(n, t); add(n + 1, t + ' 연휴'); return [n - 1, n, n + 1]; };
  add(dayNum(y, 1, 1), '신정'); const seol = group(L(1, 1), '설날'), chu = group(L(8, 15), '추석');
  add(dayNum(y, 6, 6), '현충일');
  const sub = [[dayNum(y, 3, 1), '3·1절'], [dayNum(y, 5, 5), '어린이날'], [L(4, 8), '부처님오신날'], [dayNum(y, 8, 15), '광복절'], [dayNum(y, 10, 3), '개천절'], [dayNum(y, 10, 9), '한글날'], [dayNum(y, 12, 25), '성탄절']];
  if (y >= 2026) sub.push([dayNum(y, 5, 1), '노동절'], [dayNum(y, 7, 17), '제헌절']);
  for (const [n, t] of sub) add(n, t);
  const extra = { 2024: [[4, 10, '국회의원 선거일'], [10, 1, '임시공휴일']], 2025: [[1, 27, '임시공휴일'], [6, 3, '대통령 선거일']], 2026: [[6, 3, '지방선거일']], 2028: [[4, 12, '국회의원 선거일']] }[y] || [];
  for (const [m, d, t] of extra) add(dayNum(y, m, d), t);
  const subst = n => { while (day[n] || wday(n) === 0 || wday(n) === 6) n++; return n; };
  // 설·추석: 일요일이나 다른 공휴일과 겹칠 때, 나머지: 토·일요일이나 다른 공휴일과 겹칠 때
  for (const g of [seol, chu]) if (g.some(n => wday(n) === 0 || day[n].length > 1)) add(subst(g[2] + 1), '대체공휴일');
  const seen = new Set([...seol, ...chu]);
  for (const [n] of sub.sort((a, b) => a[0] - b[0])) {
    if (seen.has(n)) continue; seen.add(n);
    if (wday(n) === 0 || wday(n) === 6 || day[n].length > 1) add(subst(n + 1), '대체공휴일');
  }
  for (const n of Object.keys(day).sort((a, b) => a - b)) out[fmtDay(+n)] = [...new Set(day[n])].join(', ');
}
fs.writeFileSync(new URL('../web/core/holidays.json', import.meta.url), JSON.stringify(out, null, 0).replace(/","/g, '",\n"'));
for (const y of [2025, 2026, 2027, 2028]) console.log(y, Object.entries(out).filter(([k]) => k.startsWith(y)).map(([k, v]) => k.slice(5) + v).join(' '));
