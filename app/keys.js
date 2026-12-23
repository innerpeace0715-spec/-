// 단축키: 목록, 겹침 검사, 자판 그림이 있는 설정 창. 조합 표기는 C(Ctrl·⌘) A(Alt) S(Shift) + 키 자리 이름
const Keys = (() => {
  const GROUPS = [
    ['any', '어디서나', '잠금을 연 뒤 모든 화면'], ['list', '목록에서', '세특, 활동, 느낌 목록'], ['grade', '과목 화면', '세특 첫 화면'],
    ['item', '기록 보기', '세특, 활동, 느낌을 열었을 때'], ['draft', '세특 보기', '세특을 열었을 때'], ['form', '글 쓰는 중', '입력 칸 안에서도 동작, Ctrl·Alt·F 키만']
  ];
  const DEF = {
    goDrafts: ['any', '세특으로 이동', 'A-Digit1'], goActs: ['any', '활동으로 이동', 'A-Digit2'], goNotes: ['any', '느낌으로 이동', 'A-Digit3'], goManage: ['any', '관리로 이동', 'A-Digit4'],
    find: ['any', '전체 검색', 'Slash'], newDraft: ['any', '새 작성안', 'KeyN'], newAct: ['any', '새 활동', 'KeyA'], newNote: ['any', '새 느낌', 'KeyF'],
    back: ['any', '뒤로, 쓰기 취소', 'Escape'], keys: ['any', '단축키 설정', 'S-Slash'], lock: ['any', '바로 잠그기', 'A-KeyL'],
    up: ['list', '위 항목 고르기', 'ArrowUp'], down: ['list', '아래 항목 고르기', 'ArrowDown'], left: ['list', '왼쪽 항목 고르기', 'ArrowLeft'], right: ['list', '오른쪽 항목 고르기', 'ArrowRight'],
    g1: ['grade', '1학년 보기', 'Digit1'], g2: ['grade', '2학년 보기', 'Digit2'], g3: ['grade', '3학년 보기', 'Digit3'], subs: ['grade', '과목 편집', 'KeyE'],
    edit: ['item', '정보 수정', 'KeyE'], upload: ['item', '문서 추가', 'KeyU'], trash: ['item', '휴지통으로 옮기기', 'Delete'],
    revise: ['draft', '고쳐 쓰기', 'KeyR'],
    t1: ['draft', '글 칸', 'Digit1'], t2: ['draft', '느낌 칸', 'Digit2'], t3: ['draft', '활동 칸', 'Digit3'], t4: ['draft', '문서 칸', 'Digit4'],
    older: ['draft', '이전 버전으로', 'ArrowLeft'], newer: ['draft', '다음 버전으로', 'ArrowRight'], first: ['draft', '원본으로', 'S-ArrowLeft'], last: ['draft', '최신 버전으로', 'S-ArrowRight'],
    side: ['draft', '옆에 띄우기, 닫기', 'KeyV'], pane: ['draft', '바꿀 쪽 고르기(왼쪽·오른쪽)', 'KeyW'], swap: ['draft', '왼쪽과 오른쪽 맞바꾸기', 'KeyX'], mark: ['draft', '첨삭 표시 바꾸기', 'KeyD'],
    half: ['draft', '1과 2 사이 이동', 'KeyH'], join: ['draft', '1과 2 이어 보기', 'KeyJ'],
    copy: ['draft', '이 버전 복사', 'KeyC'], final: ['draft', '최종본 표시, 해제', 'KeyP'], restore: ['draft', '이 버전으로 되돌리기', 'KeyZ'],
    save: ['form', '저장', 'C-KeyS']
  };
  const RESERVED = new Set('C-KeyN C-KeyT C-KeyW C-KeyQ CS-KeyN CS-KeyT CS-KeyW C-KeyR CS-KeyR F5 C-F5 F11 F12 C-Tab CS-Tab C-KeyL A-F4 C-KeyC C-KeyV C-KeyX C-KeyA C-KeyZ CS-KeyZ C-KeyY C-Minus C-Equal A-ArrowLeft A-ArrowRight C-Space A-Tab A-Space C-F4 C-PageUp C-PageDown C-Backspace C-Delete C-ArrowLeft C-ArrowRight C-ArrowUp C-ArrowDown CS-ArrowLeft CS-ArrowRight C-Home C-End CS-Home CS-End A-Home CS-KeyI CS-KeyJ CS-KeyC CS-KeyV'.split(' ').concat([...'0123456789'].map(n => 'C-Digit' + n)));
  const NATIVE = new Set(['Enter', 'Tab', 'Space', 'S-Tab', 'S-Enter', 'S-Space']);
  const ROWS = [
    [['Escape', 'Esc', 1.4], ...Array.from({ length: 12 }, (_, i) => ['F' + (i + 1), 'F' + (i + 1)])],
    [['Backquote', '`'], ...[...'1234567890'].map(n => ['Digit' + n, n]), ['Minus', '-'], ['Equal', '='], ['Backspace', '⌫', 1.8]],
    [['Tab', 'Tab', 1.5], ...[...'QWERTYUIOP'].map(k => ['Key' + k, k]), ['BracketLeft', '['], ['BracketRight', ']'], ['Backslash', '\\', 1.3]],
    [['CapsLock', 'Caps', 1.8], ...[...'ASDFGHJKL'].map(k => ['Key' + k, k]), ['Semicolon', ';'], ['Quote', "'"], ['Enter', 'Enter', 2]],
    [['Shift', 'Shift', 2.3], ...[...'ZXCVBNM'].map(k => ['Key' + k, k]), ['Comma', ','], ['Period', '.'], ['Slash', '/'], ['Shift', 'Shift', 2.5]],
    [['Control', 'Ctrl', 1.7], ['Alt', 'Alt', 1.4], ['Space', 'Space', 8], ['Alt', 'Alt', 1.4], ['Control', 'Ctrl', 1.7]]
  ];
  const NAV = [[['Insert', 'Ins'], ['Home', 'Home'], ['PageUp', 'PgUp']], [['Delete', 'Del'], ['End', 'End'], ['PageDown', 'PgDn']], [null, ['ArrowUp', '↑'], null], [['ArrowLeft', '←'], ['ArrowDown', '↓'], ['ArrowRight', '→']]];
  const LABEL = Object.fromEntries([...ROWS.flat(), ...NAV.flat().filter(Boolean)].map(([c, l]) => [c, l]));
  const MODS = { Control: 'C', Alt: 'A', Shift: 'S' }, mac = /Mac|iPhone|iPad/.test(globalThis.navigator?.platform || '');
  let map = {};
  const reset = () => { map = Object.fromEntries(Object.entries(DEF).map(([k, v]) => [k, v[2]])); }; reset();
  const cut = c => { const m = c.match(/^([CAS]+)-(.+)$/); return m ? [m[1], m[2]] : ['', c]; };
  const name = c => { if (!c) return '없음'; const [m, k] = cut(c); return [...m].map(x => ({ C: mac ? '⌘' : 'Ctrl', A: mac ? '⌥' : 'Alt', S: 'Shift' })[x]).concat(LABEL[k] || k).join(' + '); };
  function combo(e) {
    if (!e.code || /^(Control|Alt|Shift|Meta|OS|Lang|CapsLock|Convert|NonConvert|KanaMode)/.test(e.code) || ['Process', 'HangulMode', 'HanjaMode'].includes(e.key) && !e.ctrlKey && !e.altKey) return '';
    const m = (e.ctrlKey || e.metaKey ? 'C' : '') + (e.altKey ? 'A' : '') + (e.shiftKey ? 'S' : '');
    return (m && m + '-') + e.code.replace(/^Numpad(\d)$/, 'Digit$1').replace('NumpadEnter', 'Enter');
  }
  const strong = c => /^(C|A)/.test(cut(c)[0]) || /^F\d+$/.test(cut(c)[1]) || c === 'Escape';
  const clash = (a, b) => a === b || a === 'any' || b === 'any' || [a, b].sort().join() === 'grade,list' || [a, b].sort().join() === 'draft,item' || a === 'form' && ['item', 'draft'].includes(b) || b === 'form' && ['item', 'draft'].includes(a);
  function check(id, c) {
    if (!c) return '';
    if (RESERVED.has(c)) return `${name(c)}: 브라우저나 글 편집이 쓰는 키라 지정할 수 없습니다.`;
    if (NATIVE.has(c)) return `${name(c)}: 버튼을 누르거나 이동할 때 쓰는 키라 지정할 수 없습니다.`;
    if (DEF[id][0] === 'form' && !strong(c)) return `${name(c)}: 글 쓰는 중에는 Ctrl이나 Alt를 함께 누르는 키만 쓸 수 있습니다.`;
    const o = Object.keys(DEF).find(k => k !== id && map[k] === c && clash(DEF[k][0], DEF[id][0]));
    return o ? `${name(c)}: ‘${DEF[o][1]}’(${GROUPS.find(g => g[0] === DEF[o][0])[1]})에서 이미 쓰고 있습니다.` : '';
  }
  // 저장하는 값은 기본값과 다른 것뿐이다. 다른 기기에서 온 값도 형식과 겹침을 확인한다.
  function load(o) {
    reset();
    const ok = Object.entries(o || {}).filter(([k, v]) => DEF[k] && typeof v === 'string' && /^(([CAS]{1,3}-)?[A-Za-z0-9]{1,20})?$/.test(v));
    for (const [k] of ok) map[k] = ''; // 서로 맞바꾼 키도 순서와 상관없이 불러온다.
    for (const [k, v] of ok) map[k] = check(k, v) ? '' : v;
  }
  const find = (c, ctx) => c && Object.keys(DEF).find(k => map[k] === c && ctx.includes(DEF[k][0]));
  const tip = id => map[id] ? ` (${name(map[id])})` : '';

  function dialog(dlg, save) {
    const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; };
    let sel = 'goDrafts', arm = new Set(); const was = { ...map }; const lines = {}, caps = {};
    dlg.className = 'keys glass'; dlg.innerHTML = '<h2>단축키</h2><div class="kpanes"><div class="kside" role="tablist" aria-label="분류"></div><div class="klist"><div></div></div></div><div class="kbd" aria-hidden="true"><div class="kmain"></div><div class="knav"></div></div><div class="kend"><p class="knote" role="status"></p><div class="row"><button data-k="none">지정 안 함</button><button data-k="one">이 항목 기본값</button><button data-k="all">모두 기본값</button><button class="main" data-k="done">완료</button></div></div>';
    const side = dlg.querySelector('.kside'), list = dlg.querySelector('.klist>div'), note = dlg.querySelector('.knote');
    for (const [g, l, h] of GROUPS) {
      const b = el('button', '', l); b.setAttribute('role', 'tab'); b.dataset.g = g; b.onclick = () => pick(Object.keys(DEF).find(k => DEF[k][0] === g), true); side.append(b);
      const s = el('section', 'kgroup'), t = el('h3', '', l); t.append(el('small', '', h)); s.append(t); s.dataset.g = g;
      for (const id of Object.keys(DEF).filter(k => DEF[k][0] === g)) { const r = el('button', 'kline'); r.append(el('span', '', DEF[id][1]), el('kbd')); r.onclick = () => pick(id); lines[id] = r; s.append(r); }
      list.append(s);
    }
    const cap = ([c, l, w = 1]) => { const b = el('button', 'k', l); b.tabIndex = -1; b.style.flexGrow = w; b.style.flexBasis = w * 34 + 'px'; (caps[c] ||= []).push(b); b.onclick = () => { if (MODS[c]) { arm.has(MODS[c]) ? arm.delete(MODS[c]) : arm.add(MODS[c]); draw(); say(arm.size ? '이어서 함께 누를 키를 고르세요.' : ''); } else if (c !== 'CapsLock') { const m = ['C', 'A', 'S'].filter(x => arm.has(x)).join(''); set((m && m + '-') + c); } }; return b; };
    for (const r of ROWS) { const d = el('div', 'krow'); d.append(...r.map(cap)); dlg.querySelector('.kmain').append(d); }
    for (const r of NAV) { const d = el('div', 'krow'); d.append(...r.map(k => k ? cap(k) : el('span', 'k gap'))); dlg.querySelector('.knav').append(d); }
    const say = (t, bad) => { note.textContent = t || (matchMedia('(max-width:760px)').matches ? '이 기기에 키보드를 연결하면 항목을 고르고 키를 눌러 바꿀 수 있습니다.' : '') || `‘${DEF[sel][1]}’에 쓸 키를 누르세요. ${DEF[sel][0] === 'form' ? 'Ctrl이나 Alt와 함께 누릅니다. ' : ''}Esc와 Tab은 자판 그림에서 고릅니다.`; note.classList.toggle('bad', !!bad); };
    function draw() {
      const [m, c] = cut(map[sel] || ''), used = new Set(Object.keys(DEF).filter(k => map[k] && clash(DEF[k][0], DEF[sel][0])).map(k => cut(map[k])[1]));
      for (const [id, r] of Object.entries(lines)) { r.classList.toggle('sel', id === sel); r.setAttribute('aria-pressed', id === sel); const k = r.querySelector('kbd'); k.textContent = name(map[id]); k.classList.toggle('off', !map[id]); r.classList.toggle('mine', map[id] !== DEF[id][2]); }
      for (const [k, bs] of Object.entries(caps)) bs.forEach(b => { const mod = MODS[k]; b.classList.toggle('used', !mod && used.has(k)); b.classList.toggle('on', mod ? arm.has(mod) || !arm.size && m.includes(mod) : k === c); });
      side.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', b.dataset.g === DEF[sel][0]));
    }
    function pick(id, jump) { sel = id; arm.clear(); draw(); say(); const r = lines[id]; (jump ? r.parentNode : r).scrollIntoView({ block: jump ? 'start' : 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
    const pulse = (c, k) => (caps[c] || []).forEach(b => { b.classList.remove('hit', 'bad'); void b.offsetWidth; b.classList.add(k); });
    function set(c) {
      const no = check(sel, c); if (c) pulse(cut(c)[1], no ? 'bad' : 'hit');
      arm.clear(); if (no) { draw(); return say(no, true); }
      map[sel] = c; draw(); say(c ? `‘${DEF[sel][1]}’: ${name(c)}` : `‘${DEF[sel][1]}’의 단축키를 비웠습니다.`);
    }
    const act = { none: () => set(''), one: () => set(DEF[sel][2]), all: () => { reset(); arm.clear(); draw(); say('모든 단축키를 기본값으로 되돌렸습니다.'); }, done: () => dlg.close() };
    const press = e => {
      if (!dlg.open || e.isComposing) return; const c = combo(e);
      if (!c || c === 'Escape' || c === 'Tab' || c === 'S-Tab') return;
      if (['Enter', 'Space'].includes(c)) return;
      e.preventDefault(); e.stopPropagation(); if (!e.repeat) set(c);
    };
    dlg.addEventListener('keydown', press);
    dlg.onclick = e => { const k = e.target.dataset?.k; if (k) act[k](); };
    dlg.onclose = () => { if (dlg.open) return; dlg.removeEventListener('keydown', press); dlg.onclick = dlg.onclose = null; dlg.innerHTML = ''; dlg.className = ''; save(Object.fromEntries(Object.entries(map).filter(([k, v]) => v !== was[k]))); };
    dlg.setAttribute('aria-label', '단축키'); dlg.showModal(); pick(sel); lines[sel].focus({ preventScroll: true });
  }
  return { DEF, GROUPS, load, find, check, combo, name, tip, strong, dialog, get: id => map[id] };
})();
if (typeof module !== 'undefined') module.exports = Keys;
