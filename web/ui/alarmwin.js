// PC 알람 창 (전체 화면 / 오른쪽 아래 팝업)
import { h, icon, ibtn } from './dom.js'; import { alarmView } from './alarm.js'; import { backend } from './backend.js'; import * as sound from './sound.js';
let v, playing;
const act = (n, a) => { sound.stop(); backend.call('alarmAct', n, a); };
function show({ list, full, settings: s }) {
  v?.stop(); document.documentElement.dataset.theme = s.theme === 'dark' || (s.theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light'; document.body.style.background = 'transparent';
  const k = (list[0].snd || s.sound) + full; if (playing !== k) { playing = k; sound.play(list[0].snd || s.sound, s.volume, full); }
  if (full) { v = alarmView(list, s, act); document.body.replaceChildren(v.el); return; }
  const a = list[0], d = new Date(a.start), t = `${d.getHours() < 12 ? '오전' : '오후'} ${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`;
  v = { stop() {} };
  document.body.replaceChildren(h('div.pop', { role: 'alertdialog', 'aria-label': '알림 ' + a.title }, h('div.p-h', null, icon('bell'), h('span', null, '하루캘린더'), ibtn('close', '닫기', () => act('dismiss'))),
    h('button.p-b', { type: 'button', onclick: () => act('open') }, h('b', null, a.title || '(제목 없음)'), h('small', null, [a.all ? '하루 종일' : t, a.loc, list.length > 1 && `외 ${list.length - 1}건`].filter(Boolean).join(' · '))),
    h('div.btns', null, h('button.tb', { type: 'button', onclick: () => act('snooze', s.snoozeMin) }, `${s.snoozeMin}분 뒤 다시`), a.t === 'task' && list.length === 1 ? h('button.tb.pri', { type: 'button', onclick: () => act('done') }, '완료') : h('button.tb.pri', { type: 'button', onclick: () => act('dismiss') }, '확인'))));
}
window.__playing = () => sound.isPlaying();
backend.on((t, d) => { if (t === 'alarm') show(d); }); show(await backend.call('alarmData'));
addEventListener('keydown', e => { if (e.key === 'Escape') act('dismiss'); });
