// 전체 화면 알람과 알림 팝업의 내용. 데스크톱 알람 창과 브라우저가 같이 쓴다.
import { h, icon } from './dom.js';
import * as sound from './sound.js';
import { p2 } from '../core/time.js';

const clock = d => { const x = d.getHours(); return [x < 12 ? '오전' : '오후', `${x % 12 || 12}:${p2(d.getMinutes())}`]; };
const startText = a => { if (a.all) return a.t === 'task' ? '기한' : '하루 종일'; const [p, t] = clock(new Date(a.start)); return `${p} ${t}${a.t === 'task' ? '까지' : ''}`; };

/** act(name, arg): 'dismiss' | 'snooze' | 'done' */
export function alarmView(list, { snoozeMin }, act) {
  const now = new Date(), [ap, tm] = clock(now), a = list[0], t = h('b', null, tm), p = h('small', null, ap);
  const time = setInterval(() => { const [x, y] = clock(new Date()); t.textContent = y; p.textContent = x; }, 1000);
  let min = snoozeMin; const label = h('b', null, min + '분');
  const knob = h('button.knob', { type: 'button', 'aria-label': '알림 끄기' }, icon('close')), ring = h('div.ring', null, h('i'), h('i'), knob);
  // 원을 바깥으로 밀어서 끄기 (마우스는 클릭으로도 끈다)
  let s = null;
  knob.addEventListener('pointerdown', e => { s = { x: e.clientX, y: e.clientY }; knob.setPointerCapture(e.pointerId); });
  knob.addEventListener('pointermove', e => { if (!s) return; const d = Math.hypot(e.clientX - s.x, e.clientY - s.y); ring.style.setProperty('--d', Math.min(1.5, d / 90)); if (d > 90) { s = null; act('dismiss'); } });
  knob.addEventListener('pointerup', () => { s = null; ring.style.setProperty('--d', 0); }); knob.addEventListener('pointercancel', () => { s = null; ring.style.setProperty('--d', 0); });
  knob.addEventListener('click', () => act('dismiss'));
  const el = h('div.alarm', { role: 'alertdialog', 'aria-label': '알림 ' + a.title }, h('div.a-top', null, h('div.a-date', null, `${now.getMonth() + 1}월 ${now.getDate()}일 ${'일월화수목금토'[now.getDay()]}요일`), h('div.a-time', null, p, t)),
    h('div.a-mid', null, h('h1', null, a.title || '(제목 없음)'), h('p', null, [startText(a), a.loc].filter(Boolean).join(' · ')), list.length > 1 && h('ul', null, list.slice(1, 5).map(x => h('li', null, x.title, h('span', null, startText(x)))), list.length > 5 && h('li', null, `외 ${list.length - 5}건`))),
    h('div.a-bot', null, ring, h('div.a-row', null, h('div.snz', null, h('button', { type: 'button', 'aria-label': '줄이기', onclick: () => { min = Math.max(1, min - (min > 5 ? 5 : 1)); label.textContent = min + '분'; } }, '−'), h('button.go', { type: 'button', onclick: () => act('snooze', min) }, label, ' 뒤 다시 울림'), h('button', { type: 'button', 'aria-label': '늘리기', onclick: () => { min = Math.min(120, min + (min >= 5 ? 5 : 1)); label.textContent = min + '분'; } }, '+')),
      list.length === 1 && a.t === 'task' && h('button.dn', { type: 'button', onclick: () => act('done') }, icon('check'), '완료'))));
  return { el, stop: () => clearInterval(time) };
}

export function webAlarm(backend, layer) {
  backend.on((type, list) => {
    if (type !== 'ring' && type !== 'missed') return;
    const s = backend.engine.settings, full = type === 'ring' && list.some(a => (a.as || s.style) === 'full');
    if (type === 'missed') { import('./dom.js').then(d => d.toast(`놓친 알림: ${list.map(a => a.title).join(', ')}`)); return; }
    sound.play(list[0].snd || s.sound, s.volume, full);
    if (!full) { import('./dom.js').then(d => d.toast(list.map(a => a.title).join(', '))); return; }
    let l, timer; const v = alarmView(list, s, (n, arg) => { if (n === 'snooze') backend.engine.snooze(list, arg); if (n === 'done') backend.engine.complete(list[0].id, list[0].occ); l.close(true); });
    l = layer('alarm-layer', v.el, { label: '알림', onclose: () => { v.stop(); sound.stop(); clearTimeout(timer); } });
    timer = setTimeout(() => l.close(true), s.ringMin * 6e4);
  });
}
