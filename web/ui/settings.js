import { h, fill, icon, layer, ask, choose, toast, toggleSwitch, seg, ibtn } from './dom.js';
import { S, set, calList, commit, commitUndo, alarmText } from './state.js';
import { backend } from './backend.js';
import { SOUNDS, soundName } from './sound.js';
import { soundList } from './editor.js';
import { newId } from '../core/model.js';
import * as classroom from '../core/classroom.js';

// PC 에서는 본체(메인 프로세스)가, 그 밖에서는 이 화면이 직접 서버에 요청한다
const room = async (fn, ...a) => (backend.os === 'win' ? backend.call(fn, ...a) : classroom[fn](await backend.call('authInfo'), ...a));
const SYNC = { off: '연결 안 됨', connecting: '연결하는 중', online: '동기화됨', offline: '오프라인 — 연결되면 자동으로 올립니다', error: '오류', auth: '다시 로그인해 주세요' };
export const syncText = s => (s.state === 'error' ? s.msg : s.state === 'online' && s.pending ? `${s.pending}건 올리는 중` : SYNC[s.state]) + (s.state !== 'online' && s.pending ? ` (대기 ${s.pending}건)` : '');
const copy = async (t, msg) => { try { await backend.call('copy', t); toast(msg); } catch { toast('복사하지 못했습니다'); } };
const busy = async (b, fn) => { if (b.disabled) return; b.disabled = true; b.classList.add('busy'); try { return await fn(); } catch (e) { toast(e.message || String(e)); } finally { b.disabled = false; b.classList.remove('busy'); } };
const nav = (label, val, onclick, ic) => h('button.rw.link', { type: 'button', onclick }, ic && icon(ic), h('span.lb', null, label), h('span.val', null, val));
const sw = (label, sub, on, fn, ic) => h('div.rw', null, ic && icon(ic), h('span.lb', null, label, sub && h('small', null, sub)), toggleSwitch(on, label, fn));
const group = (t, ...k) => h('section', null, h('h2.gh', null, t), h('div.card', null, k));
const page = (title, content, o = {}) => { const l = layer('sheet page', [h('div.pg-top', null, ibtn('left', '뒤로', () => l.close()), h('h2', null, title)), content], { label: title, ...o }); return l; };

let redraw = null;
export const settingsChanged = () => redraw?.();
export function openSettings() {
  const body = h('div.ed-body');
  const draw = () => {
    const s = S.settings, p = S.plat, y = body.scrollTop, android = backend.os === 'android', win = backend.os === 'win';
    fill(body,
      group('동기화', h('div.rw', null, h('span.st', { class: S.sync.state }), h('span.lb', null, S.sync.email || '계정 연결 안 됨', h('small', null, S.sync.email ? syncText(S.sync) : '로그인하면 PC·노트북·갤럭시탭이 같은 일정을 봅니다')),
        S.sync.email && h('button.tb', { type: 'button', onclick: () => backend.call('syncNow') }, '지금 동기화')),
        nav(S.sync.email ? '계정·다른 기기 연결' : '계정 연결하기', '', openAccount, 'cloud'),
        S.sync.email && nav('Google 클래스룸 과제', '', openClassroom, 'cap')),
      group('알림', sw('알림 사용', '이 기기에서만 적용됩니다', s.alarmOn, v => set({ alarmOn: v }), 'bell'),
        h('div.rw.wrap', null, icon('widget'), h('span.lb', null, '기본 알림 방식'), seg([['full', '전체 화면'], ['noti', '알림 팝업']], s.style, v => set({ style: v }), '기본 알림 방식')),
        nav('기본 알림음', soundName(s.sound, s.soundName), openSounds, 'sound'),
        h('label.rw', null, icon('sound'), h('span.lb', null, '알림 음량'), h('input', { type: 'range', min: 0, max: 100, step: 5, value: s.volume, 'aria-label': '알림 음량', onchange: e => { set({ volume: +e.target.value }); backend.call('preview', s.sound); setTimeout(() => backend.call('stopPreview'), 1600); } })),
        p.vibrator && nav('진동', { off: '끔', basic: '기본', strong: '강하게', heart: '두 번씩' }[s.vibrate ? s.vib : 'off'], async () => { const v = await choose('진동', [['off', '끔'], ['basic', '기본'], ['strong', '강하게'], ['heart', '두 번씩']], s.vibrate ? s.vib : 'off'); if (v) set(v === 'off' ? { vibrate: false } : { vibrate: true, vib: v }); }),
        nav('울리는 시간', s.ringMin + '분', async () => { const v = await choose('울리는 시간', [1, 3, 5, 10, 15].map(n => [n, n + '분']), s.ringMin); if (v) set({ ringMin: v }); }),
        nav('다시 울림 간격', s.snoozeMin + '분', async () => { const v = await choose('다시 울림 간격', [3, 5, 10, 15, 30].map(n => [n, n + '분']), s.snoozeMin); if (v) set({ snoozeMin: v }); }),
        nav('새 일정 기본 알림', s.defAlarm == null ? '없음' : alarmText(s.defAlarm), async () => { const v = await choose('새 일정 기본 알림', [['x', '없음'], ...[0, 5, 10, 30, 60, 1440].map(n => [n, alarmText(n)])], s.defAlarm ?? 'x'); if (v !== undefined) set({ defAlarm: v === 'x' ? null : v }); }),
        nav('종일 일정 기본 알림', s.defAllDay == null ? '없음' : alarmText(s.defAllDay, true), async () => { const v = await choose('종일 일정 기본 알림', [['x', '없음'], ...[-540, -420, 180, 900].map(n => [n, alarmText(n, true)])], s.defAllDay ?? 'x'); if (v !== undefined) set({ defAllDay: v === 'x' ? null : v }); }),
        h('div.rw.wrap', null, h('span.lb', null, '알림 테스트', h('small', null, '지금 바로 울려 봅니다')), h('button.tb', { type: 'button', onclick: () => backend.call('test', 'noti') }, '알림 팝업'), h('button.tb.pri', { type: 'button', onclick: () => backend.call('test', 'full') }, '전체 화면'))),
      android && group('갤럭시 권한', p.perms?.map(q => h('div.rw', null, h('span.lb', null, q.label, h('small', null, q.why)), q.ok ? h('span.ok', null, icon('check'), '허용됨') : h('button.tb.pri', { type: 'button', onclick: () => backend.call('permit', q.id) }, '허용하기'))),
        sw('실시간 연결 유지', '화면이 꺼져 있어도 PC에서 바꾼 내용을 바로 받습니다. 끄면 15분마다 확인합니다.', s.live, v => set({ live: v }))),
      android && group('홈 화면 위젯', nav('할 일·일정 위젯 추가', '', () => backend.call('pin', 'agenda'), 'widget'), nav('월간 달력 위젯 추가', '', () => backend.call('pin', 'month'), 'today'),
        h('label.rw', null, h('span.lb', null, '배경 불투명도'), h('input', { type: 'range', min: 0, max: 100, step: 5, value: s.widgetOpacity, 'aria-label': '위젯 배경 불투명도', onchange: e => set({ widgetOpacity: +e.target.value }) }))),
      win && group('바탕화면 위젯', sw('바탕화면에 표시', '할 일과 오늘 일정을 바탕화면에 띄웁니다', s.widgetOn, v => set({ widgetOn: v }), 'widget'),
        h('div.rw.wrap', null, h('span.lb', null, '위치'), seg([['desktop', '바탕화면에 고정'], ['top', '항상 위'], ['normal', '일반 창']], s.widgetMode, v => set({ widgetMode: v }), '위젯 위치')),
        h('div.rw.wrap', null, h('span.lb', null, '표시할 내용'), seg([['both', '모두'], ['tasks', '할 일만'], ['events', '일정만']], s.widgetShow, v => set({ widgetShow: v }), '위젯 내용')),
        h('label.rw', null, h('span.lb', null, '배경 불투명도'), h('input', { type: 'range', min: 20, max: 100, step: 2, value: s.widgetOpacity, 'aria-label': '위젯 배경 불투명도', oninput: e => set({ widgetOpacity: +e.target.value }) })),
        sw('위치·크기 잠금', null, s.widgetLock, v => set({ widgetLock: v })), sw('컴퓨터를 켜면 자동 실행', '꺼져 있으면 알림이 울리지 않으니 켜 두세요', s.autostart, v => set({ autostart: v }))),
      group('화면', h('div.rw.wrap', null, icon('palette'), h('span.lb', null, '테마'), seg([['system', '시스템'], ['light', '밝게'], ['dark', '어둡게']], s.theme, v => set({ theme: v }), '테마')),
        h('div.rw.wrap', null, icon('today'), h('span.lb', null, '한 주의 시작'), seg([[0, '일요일'], [1, '월요일']], s.weekStart, v => set({ weekStart: v }), '한 주의 시작'))),
      h('p.ver', null, '하루캘린더 ' + (p.version || '1.0.0')));
    body.scrollTop = y;
  };
  // 슬라이더를 끄는 중에 다시 그리면 손에서 놓친다
  redraw = () => { const a = document.activeElement; if (a?.type === 'range' && body.contains(a)) return; draw(); }; draw();
  page('설정', body, { onclose: () => { redraw = null; backend.call('stopPreview'); } });
}

/** 갤럭시탭 첫 실행: 알림이 제대로 울리는 데 필요한 권한을 한 화면에서 안내한다 */
export function openPerms() {
  const body = h('div.ed-body'); const draw = () => fill(body, h('p.hint', null, '하나씩 허용하면 태블릿을 쓰는 중에도, 화면이 꺼져 있어도 알림이 제때 울립니다.'), h('div.card', null, S.plat.perms.map(q => h('div.rw', null, h('span.lb', null, q.label, h('small', null, q.why)), q.ok ? h('span.ok', null, icon('check'), '허용됨') : h('button.tb.pri', { type: 'button', onclick: () => backend.call('permit', q.id) }, '허용하기')))),
    h('p.hint', null, '‘다른 앱 위에 표시’가 회색이면 설정 > 애플리케이션 > 하루캘린더 > 오른쪽 위 ⋮ > ‘제한된 설정 허용’을 먼저 누르세요.'), h('button.tb.pri', { type: 'button', onclick: () => l.close() }, S.plat.perms.every(q => q.ok) ? '완료' : '나중에 하기'));
  permsDraw = draw; draw(); const l = page('알림 권한', body, { onclose: () => { permsDraw = null; set({ asked: true }); } });
}
let permsDraw = null;
export const permsChanged = () => permsDraw?.();

function openSounds() {
  const body = h('div.ed-body'), s = S.settings;
  const own = v => { set({ sound: v }); };
  fill(body, h('div.card', null, soundList(s.sound, own)),
    backend.os !== 'web' && h('div.card', null, nav(backend.os === 'android' ? '갤럭시 벨소리에서 고르기' : '내 음악 파일에서 고르기', '', async () => { const r = await backend.call('pickSound'); if (r) { await set({ sound: r.key, soundName: r.name }); l.close(true); toast(`알림음: ${r.name}`); } }, 'sound')),
    h('p.hint', null, '일정마다 다른 소리를 쓰려면 일정 편집 화면의 ‘알림음’에서 고르세요.'));
  const l = page('기본 알림음', body, { onclose: () => { backend.call('stopPreview'); settingsChanged(); } });
}

export function openAccount() {
  const body = h('div.ed-body'), input = (label, o) => h('input.field', { 'aria-label': label, placeholder: label, autocomplete: 'off', spellcheck: false, ...o });
  const draw = () => {
    const s = S.sync;
    if (s.email) return fill(body, h('div.card', null, h('div.rw', null, h('span.st', { class: s.state }), h('span.lb', null, s.email, h('small', null, syncText(s))))),
      s.state === 'auth' && (() => { const again = input('비밀번호', { type: 'password', autocomplete: 'current-password' });
        return h('form.card.padd', { onsubmit: e => e.preventDefault() }, h('p', null, '로그인이 만료되었습니다. 비밀번호를 다시 입력하면 이 기기에서 바꾼 내용까지 그대로 이어집니다.'), again, h('button.tb.pri', { type: 'submit', onclick: e => busy(e.currentTarget, async () => { await backend.call('signIn', s.email, again.value, false); toast('다시 연결했습니다'); draw(); }) }, '다시 로그인')); })(),
      h('h2.gh', null, '다른 기기 연결'), h('div.card.padd', null, h('p', null, '다른 기기의 하루캘린더에서 ‘계정 연결하기’를 열고 아래 연결 코드를 붙여넣은 뒤, 같은 이메일로 로그인하세요.'), h('code', null, s.code), h('button.tb.pri', { type: 'button', onclick: () => copy(s.code, '연결 코드를 복사했습니다') }, '연결 코드 복사'), h('small', null, '코드에는 비밀번호가 들어 있지 않습니다.')),
      h('div.card', null, h('button.rw.link.danger', { type: 'button', onclick: async () => { const v = await ask('로그아웃할까요?', [['취소', null], ['로그아웃', 1, 'danger']], s.pending ? `아직 올리지 못한 변경 ${s.pending}건이 사라집니다.` : '이 기기에 저장된 일정이 지워집니다. 서버의 일정은 그대로 남습니다.'); if (v) { await backend.call('signOut'); draw(); } } }, h('span.lb', null, '로그아웃'))));
    if (!s.configured) {
      const code = h('textarea.field', { rows: 3, placeholder: '연결 코드 또는 firebaseConfig 붙여넣기', 'aria-label': '연결 코드', spellcheck: false }), key = input('API 키 (AIza…)'), url = input('데이터베이스 주소 (https://….firebasedatabase.app)');
      return fill(body, h('h2.gh', null, '1단계 · 서버 연결'), h('div.card.padd', null, h('p', null, '이미 연결한 기기가 있으면 그 기기의 연결 코드를, 처음이면 Firebase 설정(firebaseConfig)을 붙여넣으세요.'), code, h('details', null, h('summary', null, '직접 입력'), key, url),
        h('button.tb.pri', { type: 'button', onclick: e => busy(e.currentTarget, async () => { await backend.call('configure', code.value.trim() || { apiKey: key.value, dbUrl: url.value }); draw(); }) }, '다음')), h('p.hint', null, '처음 한 번만 하면 됩니다. 만드는 방법은 설치 안내서(docs/설치안내.md)에 있습니다.'));
    }
    const mail = input('이메일', { type: 'email', autocomplete: 'username' }), pw = input('비밀번호 (6자 이상)', { type: 'password', autocomplete: 'current-password' });
    const go = create => e => busy(e.currentTarget, async () => { await backend.call('signIn', mail.value, pw.value, create); toast(create ? '계정을 만들고 연결했습니다' : '연결했습니다'); draw(); });
    fill(body, h('h2.gh', null, '2단계 · 로그인'), h('form.card.padd', { onsubmit: e => e.preventDefault() }, h('p', null, '모든 기기에서 같은 이메일로 로그인하세요. 첫 기기에서는 ‘새로 만들기’를 누르세요.'), mail, pw,
      h('div.btns', null, h('button.tb', { type: 'button', onclick: go(true) }, '새로 만들기'), h('button.tb.pri', { type: 'submit', onclick: go(false) }, '로그인')),
      h('button.lnk', { type: 'button', onclick: e => busy(e.currentTarget, async () => { await backend.call('resetPassword', mail.value); toast('비밀번호 재설정 메일을 보냈습니다'); }) }, '비밀번호를 잊었어요')),
      h('div.card', null, h('button.rw.link', { type: 'button', onclick: () => { S.sync.configured = false; draw(); } }, h('span.lb', null, '서버 연결 정보 다시 입력'))));
  };
  draw(); const l = page('계정 연결', body, { onclose: () => { accountDraw = null; } }); accountDraw = () => { if (S.sync.email) draw(); }; return l;
}
let accountDraw = null;
export const accountChanged = () => accountDraw?.();

function openClassroom() {
  const body = h('div.ed-body'); let al = [1440, 180];
  const P = [60, 180, 720, 1440, 2880, 4320];
  const draw = on => fill(body, h('div.card', null, h('div.rw', null, h('span.st', { class: on ? 'online' : 'off' }), h('span.lb', null, on ? '스크립트를 만들었습니다' : '연결 안 됨', h('small', null, on ? '학교 계정에서 설치를 마치면 15분마다 과제를 확인합니다' : '학교 계정의 과제 기한과 제출 여부를 자동으로 가져옵니다')))),
    h('h2.gh', null, '과제 기본 알림'), h('div.card.padd', null, h('div.chips', null, P.map(m => h('button', { type: 'button', 'aria-pressed': String(al.includes(m)), onclick: () => { al = al.includes(m) ? al.filter(x => x !== m) : [...al, m]; draw(on); } }, alarmText(m)))), h('small', null, '기한을 기준으로 울립니다. 과제마다 따로 바꿀 수도 있습니다.')),
    h('h2.gh', null, '설치 (한 번만)'), h('ol.card.padd', null,
      h('li', null, h('span', null, '스크립트를 복사합니다. 다시 복사하면 예전 스크립트는 작동을 멈춥니다.'), h('button.tb.pri', { type: 'button', onclick: e => busy(e.currentTarget, async () => { const t = await (await fetch('../core/classroom.gs')).text(); await copy(await room('makeScript', t, al.slice().sort((a, b) => a - b)), '스크립트를 복사했습니다'); draw(true); }) }, '스크립트 복사')),
      h('li', null, h('span', null, '브라우저에서 학교 계정으로 script.google.com 을 열고 ‘새 프로젝트’를 만들어, 있던 내용을 지우고 붙여넣습니다.'), h('button.tb', { type: 'button', onclick: () => backend.call('openUrl', 'https://script.google.com/home') }, '사이트 열기')),
      h('li', null, h('span', null, '왼쪽 ‘서비스’ 옆 + 를 눌러 Google Classroom API 를 추가합니다.')),
      h('li', null, h('span', null, '저장한 뒤 위쪽 함수 목록에서 install 을 고르고 ‘실행’ → 권한을 허용합니다.'))),
    h('p.hint', null, '스크립트는 학교 계정 안에서만 돌고, 앱에는 과제 제목·과목·기한·제출 여부만 전달합니다. 개인 일정은 읽을 수 없습니다. 학교에서 Apps Script 사용을 막아 두었다면 권한 허용 단계에서 차단될 수 있습니다.'),
    on && h('div.card', null, h('button.rw.link.danger', { type: 'button', onclick: async e => { const b = e.currentTarget; if (await ask('클래스룸 연결을 끊을까요?', [['취소', null], ['연결 끊기', 1, 'danger']], '이미 등록된 과제는 그대로 남습니다.')) busy(b, async () => { await room('unlink'); draw(false); }); } }, h('span.lb', null, '연결 끊기'))));
  draw(false); page('Google 클래스룸', body);
  room('linked').then(on => { if (on) draw(true); }).catch(() => {});
}

const COLORS = ['#3e82f7', '#12a37f', '#f08c2e', '#a566e8', '#ee5a5a', '#e8619a', '#1e9e58', '#1ba7b8', '#c79a00', '#8d6e55', '#6b7a90', '#5a5fe0'];
export function editCal(rec) {
  let c = rec?.f.color || COLORS[calList().length % COLORS.length]; const name = h('input.field', { value: rec?.f.name || '', placeholder: '캘린더 이름', 'aria-label': '캘린더 이름', maxLength: 40 });
  const dots = h('div.colors', { role: 'radiogroup', 'aria-label': '색' }, COLORS.map((x, i) => h('button', { type: 'button', role: 'radio', 'aria-label': `색 ${i + 1}`, 'aria-checked': String(x === c), css: { '--c': x }, onclick: e => { c = x; for (const b of dots.children) b.setAttribute('aria-checked', b === e.currentTarget); } }, icon('check'))));
  const l = layer('dialog', [h('h3', null, rec ? '캘린더 편집' : '새 캘린더'), name, dots, h('div.btns', null,
    rec && calList().length > 1 && h('button.tb.danger', { type: 'button', onclick: async () => {
      const mine = [...S.recs.values()].filter(r => r.f.cal === rec.id && !r.f.del);
      if (!await ask(`‘${rec.f.name}’ 캘린더를 삭제할까요?`, [['취소', null], ['삭제', 1, 'danger']], mine.length ? `이 캘린더의 일정 ${mine.length}건도 함께 삭제됩니다.` : '')) return;
      l.close(true); commitUndo([rec, ...mine].map(r => ({ id: r.id, t: r.t, f: { del: true } })), `‘${rec.f.name}’ 캘린더를 삭제했습니다`);
    } }, '삭제'), h('button.tb', { type: 'button', onclick: () => l.close(true) }, '취소'),
    h('button.tb.pri', { type: 'button', onclick: () => { if (!name.value.trim()) { toast('이름을 입력해 주세요'); return; } commit([{ id: rec?.id || newId(), t: 'cal', f: { name: name.value.trim(), color: c, ...(rec ? {} : { ord: Date.now() }) } }]); l.close(true); } }, '저장'))], { label: '캘린더 편집' });
  if (!rec) name.focus();
}
