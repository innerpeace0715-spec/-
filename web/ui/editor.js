import { h, fill, icon, layer, ask, choose, toast, toggleSwitch, seg, ibtn } from './dom.js';
import { S, calList, color, commit, commitUndo, dayText, timeText, alarmText, ruleText, WD, T } from './state.js';
import { mini } from './month.js';
import { create, update, remove, fitRule, moveRule } from '../core/edit.js';
import { expand, untilForCount } from '../core/recur.js';
import { dim, fmtDay, fmtMin, parseDay, parseMin, wday, ymd, nowMin } from '../core/time.js';
import { backend } from './backend.js';
import { SOUNDS, soundName } from './sound.js';

// 안드로이드는 마우스·키보드 커버를 붙여도 휠로 고른다 (시스템 입력칸은 앱 언어를 따르지 않는다)
const fine = { get matches() { return backend.os !== 'android' && matchMedia('(pointer: fine)').matches; } };
let lastCal = 'cal-1';
const defAl = all => { const v = all ? S.settings.defAllDay : S.settings.defAlarm; return v == null ? [] : [v]; };

export function blank(t, day = T(), min = null, more = {}) {
  let sm = min; const all = min == null && t === 'task';
  if (sm == null) sm = day === T() ? Math.min(1380, (Math.floor(nowMin() / 60) + 1) * 60) : 540;
  const isAll = more.all ?? all, end = sm + 60, ok = id => { const c = S.cm.get(id); return c && !c.f.hide; };
  return { t, title: '', all: isAll, sd: day, sm, ed: day + (end > 1440 ? 1 : 0), em: end > 1440 ? end - 1440 : Math.min(1439, end), r: null, dated: true, al: defAl(isAll), as: null, snd: null, cal: ok(lastCal) ? lastCal : (calList().find(c => !c.f.hide) || calList()[0])?.id, loc: '', notes: '', star: false, ...more };
}
function fromRec(rec, o) {
  const f = rec.f, base = blank(rec.t, o.s ?? T());
  return { ...base, title: f.title || '', all: o.all, sd: o.s ?? T(), sm: o.all ? base.sm : o.sm, ed: o.e ?? o.s ?? T(), em: o.all ? base.em : o.em, r: f.w?.r || null, dated: !!f.w, al: [...(f.al || [])], as: f.as, snd: f.snd, cal: f.cal, loc: f.loc || '', notes: f.notes || '', star: !!f.star, url: f.url };
}

/** 숨겨 둔 캘린더에 저장하면 만든 일정이 보이지 않으므로 다시 표시한다 */
export function reveal(id) { const c = S.cm.get(id); if (!c?.f.hide) return false; commit([{ id, t: 'cal', f: { hide: false } }]); toast(`숨겨 둔 ‘${c.f.name}’ 캘린더를 다시 표시했습니다`); return true; }

export function openEditor({ rec, o, form }) {
  const x = rec ? fromRec(rec, o) : form, before = JSON.stringify(x), x0 = JSON.parse(before); let pane = null, saved = false;
  const title = h('input.title', { type: 'text', value: x.title, placeholder: '제목', 'aria-label': '제목', maxLength: 300, enterKeyHint: 'done', oninput: () => { x.title = title.value; }, onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); save(); } } });
  const loc = h('input', { type: 'text', value: x.loc, placeholder: x.t === 'task' ? '과목·장소' : '장소', 'aria-label': '장소', maxLength: 300, oninput: () => { x.loc = loc.value; } });
  const notes = h('textarea', { value: x.notes, placeholder: '메모', 'aria-label': '메모', rows: 1, maxLength: 20000, oninput: () => { x.notes = notes.value; grow(); } });
  const grow = () => { notes.style.height = 'auto'; notes.style.height = Math.min(220, notes.scrollHeight) + 'px'; };
  const body = h('div.ed-body'), open = p => { pane = pane === p ? null : p; draw(); };
  const calDot = h('button.cal', { type: 'button', 'aria-label': '캘린더 선택', onclick: () => open('cal') });

  let over = false; // 종료 시각이 시작보다 일러 자동으로 다음 날로 넘긴 상태
  const eqR = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  const setStart = (d, m) => { if (d !== x.sd && x.r) x.r = rec && eqR(x.r, moveRule(x0.r, x.sd - x0.sd, x.sd)) ? moveRule(x0.r, d - x0.sd, d) : fitRule(x.r, d, x.sd); const len = (x.ed - x.sd) * 1440 + x.em - x.sm; x.sd = d; x.sm = m; const e = d * 1440 + m + Math.max(0, len); x.ed = Math.floor(e / 1440); x.em = e % 1440; };
  const setEnd = (d, m, pick) => { if (over && !pick) d = x.sd; x.ed = Math.max(d, x.sd); x.em = m; over = !x.all && x.ed === x.sd && m < x.sm; if (over) x.ed++; };
  const setAll = v => { x.all = v; x.al = x.al.length ? defAl(v) : []; };

  const when = (which, label) => {
    const s = which === 's', d = s ? x.sd : x.ed, m = s ? x.sm : x.em, put = s ? setStart : setEnd;
    return [h('div.rw', null, h('span.lb', null, label), h('div.when', null,
      h('button.pill', { type: 'button', class: pane === which + 'd' ? 'on' : '', onclick: () => open(which + 'd') }, dayText(d)),
      !x.all && (fine.matches ? h('input.pill', { type: 'time', value: fmtMin(m), 'aria-label': label + ' 시각', onchange: e => { if (e.target.value) { put(s ? x.sd : x.ed, parseMin(e.target.value)); refresh(); } } })
        : h('button.pill', { type: 'button', class: pane === which + 't' ? 'on' : '', onclick: () => open(which + 't') }, timeText(m))))),
      pane === which + 'd' && h('div.pane', null, mini(d, v => { put(v, s ? x.sm : x.em, true); pane = null; draw(); })),
      pane === which + 't' && h('div.pane', null, wheels(m, v => { put(s ? x.sd : x.ed, v); refresh(); }))];
  };
  /** 입력 중인 칸을 새로 만들면 키보드 입력이 끊기므로 값만 바꾼다 */
  const refresh = () => { const p = body.querySelectorAll('.when'); p.forEach((el, i) => { const e = i === 1, bs = el.querySelectorAll('.pill'); bs[0].textContent = dayText(e ? x.ed : x.sd); const m = e ? x.em : x.sm; if (bs[1]?.tagName === 'BUTTON') bs[1].textContent = timeText(m); else if (bs[1] && bs[1] !== document.activeElement) bs[1].value = fmtMin(m); }); };
  const line = (ic, label, val, p, extra) => [h('button.rw.link', { type: 'button', class: pane === p ? 'on' : '', 'aria-expanded': String(pane === p), onclick: () => open(p) }, icon(ic), h('span.lb', null, label), h('span.val', null, val)), pane === p && h('div.pane', null, extra())];

  function draw() {
    calDot.style.setProperty('--c', S.cm.get(x.cal)?.f.color || '#3e82f7');
    const task = x.t === 'task', dated = !task || x.dated;
    const st = body.scrollTop;
    fill(body,
      !rec && h('div.pad', null, seg([['event', '일정'], ['task', '할 일']], x.t, v => { x.t = v; if (v === 'task') { setAll(true); x.dated = true; } else setAll(false); loc.placeholder = v === 'task' ? '과목·장소' : '장소'; draw(); }, '종류')),
      pane === 'cal' && h('div.card.pane', null, h('div.opts', null, calList().map(c => h('button.opt', { type: 'button', 'aria-checked': String(c.id === x.cal), role: 'radio', onclick: () => { x.cal = c.id; pane = null; draw(); } }, h('i.dot', { css: { '--c': c.f.color } }), c.f.name)))),
      h('div.card', null,
        task && h('div.rw', null, icon('today'), h('span.lb', null, '날짜 지정'), toggleSwitch(x.dated, '날짜 지정', v => { x.dated = v; pane = null; if (v && !x.al.length) x.al = defAl(x.all); draw(); })),
        dated && h('div.rw', null, icon('clock'), h('span.lb', null, task ? '시각 없음' : '하루 종일'), toggleSwitch(x.all, task ? '시각 없음' : '하루 종일', v => { setAll(v); pane = null; draw(); })),
        dated && when('s', task ? '기한' : '시작'), !task && when('e', '종료'),
        dated && line('repeat', '반복', ruleText(x.r, x.sd), 'r', rulePane)),
      dated && h('div.card', null,
        line('bell', '알림', x.al.length ? x.al.slice().sort((a, b) => b - a).map(m => alarmText(m, x.all)).join(', ') : '없음', 'al', alarmPane),
        x.al.length > 0 && [line('widget', '알림 방식', { full: '전체 화면', noti: '알림 팝업' }[x.as] || `기기 기본 (${S.settings.style === 'full' ? '전체 화면' : '알림 팝업'})`, 'as', () => seg([[null, '기기 기본'], ['noti', '알림 팝업'], ['full', '전체 화면']], x.as || null, v => { x.as = v; draw(); }, '알림 방식')),
          line('sound', '알림음', x.snd ? soundName(x.snd) : '기기 기본', 'snd', () => soundList(x.snd, v => { x.snd = v; body.querySelector('.link.on .val').textContent = v ? soundName(v) : '기기 기본'; }, true))]),
      h('div.card', null, task && h('div.rw', null, icon('star'), h('span.lb', null, '중요'), toggleSwitch(x.star, '중요', v => { x.star = v; })),
        h('label.rw', null, icon('pin'), loc), h('label.rw.top', null, icon('note'), notes),
        /^https:\/\/classroom\.google\.com\//.test(x.url || '') && h('button.rw.link', { type: 'button', onclick: () => backend.call('openUrl', x.url) }, icon('cap'), h('span.lb', null, '클래스룸에서 열기'))));
    body.scrollTop = st; grow();
  }

  function rulePane() {
    const r = x.r, d = ymd(x.sd), w = wday(x.sd), nth = Math.ceil(d.d / 7), last = d.d + 7 > dim(d.y, d.m);
    const setR = v => { x.r = v; draw(); }, keep = f => ({ f, i: r?.f === f ? r.i : 1, u: r?.u || null });
    const until = r?.u ? 'u' : 'none';
    return h('div.rule', null, seg([[null, '안 함'], ['D', '매일'], ['W', '매주'], ['M', '매월'], ['Y', '매년']], r?.f || null, f => setR(!f ? null : f === 'W' ? { ...keep(f), d: r?.d || [w] } : keep(f)), '반복 주기'),
      r && h('div.sub', null, h('span', null, '간격'), stepper(r.i || 1, 1, 99, v => setR({ ...r, i: v }), { D: '일마다', W: '주마다', M: '개월마다', Y: '년마다' }[r.f])),
      r?.f === 'W' && h('div.days', null, Array.from({ length: 7 }, (_, i) => (i + S.settings.weekStart) % 7).map(i => h('button', { type: 'button', 'aria-pressed': String(r.d.includes(i)), 'aria-label': WD[i] + '요일', class: i === 0 ? 'sun' : i === 6 ? 'sat' : '', onclick: () => { const s = r.d.includes(i) ? r.d.filter(q => q !== i) : [...r.d, i].sort((a, b) => a - b); if (s.length) setR({ ...r, d: s }); } }, WD[i]))),
      r?.f === 'M' && seg([[0, d.d + '일'], ...(nth < 5 ? [[nth, `${'첫둘셋넷'[nth - 1]}째 ${WD[w]}요일`]] : []), ...(last ? [[-1, `마지막 ${WD[w]}요일`]] : [])], r.n || 0, n => setR({ ...r, n: n || undefined }), '매월 기준'),
      r && h('div.sub', null, h('span', null, '종료'), seg([['none', '계속'], ['u', '날짜'], ['n', '횟수']], until, async v => {
        if (v === 'none') return setR({ ...r, u: null });
        if (v === 'u') return setR({ ...r, u: r.u || fmtDay(x.sd + 30) });
        const n = await choose('몇 번 반복할까요?', [2, 3, 4, 5, 8, 10, 12, 15, 20, 30, 50].map(k => [k, k + '회'])); if (n) setR({ ...r, u: untilForCount(x.sd, r, n) }); else draw();
      }, '반복 종료')),
      r?.u && mini(parseDay(r.u), v => setR({ ...r, u: fmtDay(Math.max(v, x.sd)) })));
  }
  function alarmPane() {
    const P = x.all ? [-540, -420, 180, 900, 2340, 9540] : [0, 5, 10, 30, 60, 180, 1440, 10080], n = h('input', { type: 'number', min: 1, max: 999, value: 15, 'aria-label': '알림 시간' }), u = h('select', { 'aria-label': '단위' }, h('option', { value: 1 }, '분 전'), h('option', { value: 60 }, '시간 전'), h('option', { value: 1440 }, '일 전'));
    const list = [...new Set([...P, ...x.al])].sort((a, b) => a - b);
    return h('div', null, h('div.chips', null, list.map(m => h('button', { type: 'button', 'aria-pressed': String(x.al.includes(m)), onclick: () => { x.al = x.al.includes(m) ? x.al.filter(q => q !== m) : [...x.al, m]; draw(); } }, alarmText(m, x.all)))),
      !x.all && h('div.sub', null, h('span', null, '직접 입력'), n, u, h('button.tb', { type: 'button', onclick: () => { const v = Math.round(+n.value * +u.value); if (v > 0 && v <= 525600 && !x.al.includes(v)) { x.al.push(v); draw(); } } }, '추가')));
  }

  let l, busy = false;
  async function save() {
    if (busy) return; title.blur();
    if (!x.title.trim()) { toast('제목을 입력해 주세요'); title.focus(); return; }
    if (x.r && (x.t === 'event' || x.dated) && !expand(x.sd, x.r, x.sd, x.sd + 5000).length) { toast('이 조건으로는 반복되는 날이 없습니다. 요일이나 종료 날짜를 확인해 주세요'); return; }
    let ops, gone = false;
    if (!rec || !S.recs.get(rec.id)) { ops = create(x); lastCal = x.cal; }
    else {
      if (JSON.stringify(x) === before) { l.close(true); return; }
      const cur = S.recs.get(rec.id); let scope = 'all'; busy = true;
      if (cur.f.w?.r) { scope = await ask('반복 일정을 수정합니다', [['이 일정만', 'one'], ['이 일정과 이후', 'after'], ['모든 일정', 'all'], ['취소', null]]); busy = false; if (!scope) return; }
      busy = false; ops = update(cur, o.occ, x, scope, x0);
      if (cur.f.del) { gone = true; ops.find(p => p.id === rec.id).f.del = null; }
    }
    saved = true; await commit(ops); l.close(true); if (gone) toast('다른 기기에서 삭제한 일정이라 다시 살려서 저장했습니다'); reveal(x.cal);
  }
  async function del() {
    const cur = S.recs.get(rec.id); let scope = 'all'; if (!cur || cur.f.del) { saved = true; l.close(true); return; }
    if (cur.f.w?.r) { scope = await ask('반복 일정을 삭제합니다', [['이 일정만', 'one'], ['이 일정과 이후', 'after'], ['모든 일정', 'all'], ['취소', null]]); if (!scope) return; }
    saved = true; l.close(true); commitUndo(remove(cur, o.occ, scope), '삭제했습니다');
  }
  draw();
  l = layer('sheet', [h('div.ed-top', null, calDot, title, rec && ibtn('trash', '삭제', del)), body, h('div.btns', null, h('button.tb', { type: 'button', onclick: () => l.close() }, '취소'), h('button.tb.pri', { type: 'button', onclick: save }, '저장'))], {
    label: rec ? '일정 편집' : '새 일정', onclose: () => backend.call('stopPreview'),
    guard: () => { if (saved || JSON.stringify(x) === before) return true; ask('변경한 내용을 저장할까요?', [['저장 안 함', 'no'], ['계속 편집', null], ['저장', 'yes', 'pri']]).then(v => { if (v === 'no') { saved = true; l.close(true); } else if (v === 'yes') save(); }); return false; },
  });
  if (!rec) title.focus(); grow();
  return l;
}

export function stepper(v, lo, hi, fn, unit) { return h('div.step', null, h('button', { type: 'button', 'aria-label': '줄이기', disabled: v <= lo, onclick: () => fn(v - 1) }, '−'), h('b', null, v + (unit || '')), h('button', { type: 'button', 'aria-label': '늘리기', disabled: v >= hi, onclick: () => fn(v + 1) }, '+')); }

export function soundList(cur, fn, def) {
  const opts = [...(def ? [[null, '기기 기본']] : []), ...SOUNDS, ['none', '소리 없음']]; if (cur && !opts.some(([k]) => k === cur)) opts.push([cur, soundName(cur, S.settings.soundName)]);
  const el = h('div.opts', { role: 'radiogroup', 'aria-label': '알림음' }, opts.map(([k, n]) => h('button.opt', { type: 'button', role: 'radio', 'aria-checked': String(k === (cur || (def ? null : 'morning'))), onclick: e => { for (const b of el.children) b.setAttribute('aria-checked', b === e.currentTarget); k && k !== 'none' ? backend.call('preview', k) : backend.call('stopPreview'); fn(k); } }, h('span.radio'), n)));
  return el;
}

/** 손가락으로 돌리는 시각 휠 */
function wheels(min, fn) {
  const mins = Array.from({ length: 12 }, (_, i) => i * 5); if (min % 5) mins.push(min % 60), mins.sort((a, b) => a - b);
  const hr = Math.floor(min / 60), st = { a: hr < 12 ? 0 : 1, h: (hr + 11) % 12, m: mins.indexOf(min % 60) };
  const out = () => fn((st.a * 12 + ((st.h + 1) % 12)) * 60 + mins[st.m]);
  const wheel = (vals, k, label) => {
    const H = 44; let t; const el = h('div.wheel', { tabIndex: 0, role: 'listbox', 'aria-label': label, onscroll: () => { const i = Math.max(0, Math.min(vals.length - 1, Math.round(el.scrollTop / H))); if (i !== st[k]) { mark(i); st[k] = i; clearTimeout(t); t = setTimeout(out, 60); } } },
      vals.map((v, i) => h('div', { onclick: () => el.scrollTo({ top: i * H, behavior: 'smooth' }) }, v)));
    const mark = i => { for (const [j, c] of [...el.children].entries()) c.classList.toggle('on', j === i); };
    mark(st[k]); requestAnimationFrame(() => { el.scrollTop = st[k] * H; }); return el;
  };
  return h('div.wheels', null, wheel(['오전', '오후'], 'a', '오전 오후'), wheel(Array.from({ length: 12 }, (_, i) => String(i + 1)), 'h', '시'), wheel(mins.map(m => String(m).padStart(2, '0')), 'm', '분'));
}
