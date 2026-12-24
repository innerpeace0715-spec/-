import { backend } from './backend.js';
import { calMap, cals, items } from '../core/query.js';
import { inverse } from '../core/edit.js';
import { today, ymd, wday, fmtMin, p2 } from '../core/time.js';
import { toast } from './dom.js';

export const S = { recs: new Map(), settings: {}, sync: { state: 'off' }, cm: new Map(), plat: {}, hol: {} };
const subs = new Set(); let queued = null, cache = new Map();
export const onChange = cb => { subs.add(cb); };
function notify(what) {
  if (queued) { queued.add(what); return; }
  queued = new Set([what]); let id, t;
  const run = () => { cancelAnimationFrame(id); clearTimeout(t); const q = queued; queued = null; for (const cb of subs) cb(q); };
  id = requestAnimationFrame(run); t = setTimeout(run, 120); // 다른 창에 가려져 있으면 다음 프레임이 오지 않는다
}
const setRecs = l => { for (const r of l) S.recs.set(r.id, r); S.cm = calMap(S.recs.values()); cache = new Map(); };

export async function boot() {
  const [s, hol, plat] = await Promise.all([backend.call('snapshot'), fetch('../core/holidays.json').then(r => r.json()), backend.call('platform')]);
  setRecs(s.recs); S.settings = s.settings; S.sync = s.sync; S.hol = hol; S.plat = plat; theme();
  backend.on((t, d) => {
    if (t === 'recs') { setRecs(d); notify('recs'); }
    else if (t === 'reset') { S.recs.clear(); setRecs(d); notify('recs'); }
    else if (t === 'settings') { S.settings = d; theme(); notify('settings'); }
    else if (t === 'sync') { S.sync = d; notify('sync'); }
    else if (t === 'preview') import('./sound.js').then(m => (d ? document.hasFocus() && m.play(d, S.settings.volume) : m.stop()));
    else if (t === 'platform') { S.plat = d; notify('platform'); }
  });
}
const dark = matchMedia('(prefers-color-scheme: dark)');
export function theme() {
  const t = S.settings.theme, d = t === 'dark' || (t !== 'light' && dark.matches);
  document.documentElement.dataset.theme = d ? 'dark' : 'light';
}
dark.addEventListener('change', theme);

export const commit = ops => backend.call('commit', ops);
/** 실행하고 '실행 취소'를 띄운다 */
export function commitUndo(ops, msg) {
  const undo = inverse(ops, id => S.recs.get(id)); commit(ops); toast(msg, '실행 취소', () => commit(undo));
}
export const set = patch => backend.call('set', patch);
export const calList = () => cals(S.recs.values());
export const color = rec => S.cm.get(rec.f.cal)?.f.color || '#3e82f7';
export function range(from, to) {
  const k = from + ':' + to; if (!cache.has(k)) { if (cache.size > 60) cache.clear(); cache.set(k, items(S.recs.values(), S.cm, from, to)); } return cache.get(k);
}
export const on = d => range(d, d);

export const WD = '일월화수목금토';
export const T = () => today();
export const timeText = m => { if (m >= 1440) return '오전 12:00'; const x = Math.floor(m / 60); return `${x < 12 ? '오전' : '오후'} ${x % 12 || 12}:${p2(m % 60)}`; };
export const dayText = (n, full) => { const d = ymd(n), y = ymd(T()).y; return `${full || d.y !== y ? d.y + '년 ' : ''}${d.m}월 ${d.d}일 (${WD[wday(n)]})`; };
export const relDay = n => ({ '-1': '어제', 0: '오늘', 1: '내일' })[n - T()] || dayText(n);
export function whenText(o, day) {
  if (o.rec.t === 'task') return o.s == null ? '' : o.all ? '' : timeText(o.sm);
  if (o.all) return o.e > o.s ? `${dayText(o.s)} – ${dayText(o.e)}` : '하루 종일';
  if (o.e > o.s) return `${day === o.s ? '' : dayText(o.s) + ' '}${timeText(o.sm)} – ${dayText(o.e)} ${timeText(o.em)}`;
  return o.sm === o.em ? timeText(o.sm) : `${timeText(o.sm)} – ${timeText(o.em)}`;
}
const U = m => (m % 10080 === 0 ? m / 10080 + '주' : m % 1440 === 0 ? m / 1440 + '일' : m % 60 === 0 ? m / 60 + '시간' : m + '분');
export function alarmText(m, all) {
  if (!all) return m === 0 ? '정시' : U(m) + ' 전';
  const d = Math.max(0, Math.ceil(m / 1440)), min = d * 1440 - m;
  return `${d === 0 ? '당일' : d === 1 ? '전날' : d % 7 === 0 ? d / 7 + '주 전' : d + '일 전'} ${timeText(min).replace(':00', '시')}`;
}
export function ruleText(r, s) {
  if (!r) return '반복 안 함';
  const i = r.i || 1, d = ymd(s), n = { '-1': '마지막', 1: '첫째', 2: '둘째', 3: '셋째', 4: '넷째' }[r.n];
  const t = r.f === 'D' ? (i > 1 ? `${i}일마다` : '매일') : r.f === 'W' ? `${i > 1 ? i + '주마다' : '매주'} ${(r.d || [wday(s)]).map(x => WD[x]).join('·')}`
    : r.f === 'M' ? `${i > 1 ? i + '개월마다' : '매월'} ${r.n ? `${n} ${WD[wday(s)]}요일` : d.d + '일'}` : `${i > 1 ? i + '년마다' : '매년'} ${d.m}월 ${d.d}일`;
  return t + (r.u ? ` (${+r.u.slice(5, 7)}/${+r.u.slice(8)}까지)` : '');
}
export { fmtMin };
