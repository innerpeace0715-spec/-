import { h, fill, ibtn, icon, toast, $ } from './dom.js';
import { S, boot, onChange, on, T, WD, commit, dayText, timeText } from './state.js';
import { row } from './lists.js';
import { blank } from './editor.js';
import { tasks, byTime } from '../core/query.js';
import { create } from '../core/edit.js';
import { parseQuick } from '../core/quick.js';
import { fmtDay, nowMin, wday, ymd } from '../core/time.js';
import { backend } from './backend.js';

await boot(); document.documentElement.dataset.os = backend.os;
const open = (o, d) => backend.call('openMain', { id: o.id, occ: o.occ, day: fmtDay(d ?? o.s ?? T()) });
const date = h('button.d', { type: 'button', title: '캘린더 열기', onclick: () => backend.call('openMain', { day: fmtDay(T()), view: 'month' }) }), body = h('div.w-b.scroll');
const q = h('input', { type: 'text', placeholder: '할 일 추가', 'aria-label': '할 일 추가', maxLength: 300, onkeydown: async e => {
  if (e.key !== 'Enter' || e.isComposing || !q.value.trim()) return; const v = q.value.trim(), p = parseQuick(v, T(), T()), dated = p.min != null || p.day !== T() || p.title !== v;
  q.value = ''; await commit(create(blank('task', p.day, p.min, { title: p.title, all: p.min == null, dated }))); toast(dated ? `${dayText(p.day)}${p.min != null ? ' ' + timeText(p.min) : ''}` : '추가했습니다');
} });
$('#w').append(h('div.w-h', null, date, ibtn('plus', '새 일정', () => backend.call('openMain', { add: true })), ibtn('close', '위젯 숨기기 (트레이에서 다시 켤 수 있습니다)', () => backend.call('widgetOff'))), body, h('div.w-q', null, q));

function draw() {
  const t = T(), d = ymd(t), s = S.settings, st = body.scrollTop, now = nowMin();
  $('#w').style.setProperty('--op', s.widgetOpacity + '%'); document.body.classList.toggle('locked', !!s.widgetLock); $('.w-q').hidden = s.widgetShow === 'events';
  fill(date, h('b', null, `${d.m}월 ${d.d}일`), h('span', null, WD[wday(t)] + '요일'));
  const out = [], sec = (name, l, day, cls) => l.length && out.push(h('section', { class: cls }, h('h2.gh', null, name), l.map(o => row(o, open, day, day == null && o.s !== t))));
  if (s.widgetShow !== 'tasks') {
    const ev = n => on(n).filter(o => o.rec.t === 'event').sort(byTime);
    sec('오늘 일정', ev(t).filter(o => o.all || o.e > t || o.em >= now), t); sec('내일 일정', ev(t + 1), t + 1);
  }
  if (s.widgetShow !== 'events') { const g = tasks(S.recs.values(), S.cm, t); sec('기한 지남', g.late, null, 'g-late'); sec('오늘 할 일', g.today); sec('다가오는 할 일', [...g.tomorrow, ...g.week]); sec('날짜 없는 할 일', g.none); }
  fill(body, out.length ? out : h('p.empty', null, icon('check'), h('br'), '오늘 남은 일이 없습니다')); body.scrollTop = st;
}
onChange(() => draw()); setInterval(draw, 60_000); draw(); document.documentElement.classList.add('ready');
