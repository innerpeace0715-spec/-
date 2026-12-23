{
const $ = s => document.querySelector(s), main = $('#main'), dlg = $('#dlg'), door = $('#door');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const TERMS = Subjects.TERMS.map(Subjects.label);
const KINDS = ['수업·교과 탐구', '수행평가', '동아리', '자율·자치', '진로', '독서', '봉사', '기타'];
const STATES = ['완료', '진행 중', '계획'], WHO = ['내가 직접', '선생님 의견 반영', 'AI 도움', '기타'];
const FEEL = { '느낌': '하면서 든 생각이나 기분', '배운 점': '새로 알게 된 것과 그 근거', '궁금한 점': '더 알아보고 싶은 질문', '어려웠던 점': '막힌 곳과 풀어 간 방법', '다음에 할 일': '이어서 해 볼 탐구' }, FEELS = Object.keys(FEEL);
const NAME = { draft: '세특', activity: '활동', note: '느낌' }, TAB = { draft: 'drafts', activity: 'activities', note: 'notes' };
const IDLE = 20 * 60e3, MAXFILE = 10 * 2 ** 20, PIECE = 180 * 1024, ROOM = 100 * 2 ** 20;
const QUICK = 'seteuk-unsaved:quick', MINE = window.MINE || {};

let db, saver, key = null, epoch = 0, stops = [], form = null, busy = false, idleT, draftT, quickT, enter1 = false, fx = '', quickLine = Promise.resolve(), composing = false, lateKey = -1e9;
let S = blank();
function blank() { return { entries: new Map(), versions: new Map(), files: new Map(), ready: new Set(), term: '', kind: '', grade: Subjects.gradeNow(MINE.entry), v: {}, quick: {}, jotted: new Set(), stale: false }; }

/* ---------- 작은 도구 ---------- */
const ICON = {
  back: 'M15 5l-7 7 7 7', plus: 'M12 5v14M5 12h14', find: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4 4', keys: 'M4 6h16a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 18H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 6zM6.5 10h.01M10 10h.01M13.5 10h.01M17 10h.01M8 14h8',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3', pen: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', flag: 'M6 21V4h11l-2 4 2 4H6', undo: 'M8 5L4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11h-3',
  side: 'M4 5h16v14H4zM12 5v14', swap: 'M7 8h12l-3-3M17 16H5l3 3', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', edit: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5', x: 'M6 6l12 12M18 6L6 18', link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1', join: 'M5 4v6h14V4M5 20v-6h14v6'
};
const ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;
const BRAND = `<div class="brand" aria-hidden="true"><svg viewBox="0 0 64 64"><rect class="sheet" x="15" y="9" width="34" height="46" rx="5"/><path class="cutout" d="M22 20h20M22 27h20M22 34h12"/><path class="fix" d="M22 41h15"/><path class="sign" d="M24 48.5l5-3 5 3.5 7-4"/></svg></div><h1>세특 기록장</h1>`;
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const when = t => new Date(t).toLocaleString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const brief = t => new Date(t).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const day = s => { const [y, m, d] = String(s || '').split('-'); return d ? `${+y}. ${+m}. ${+d}.` : ''; };
const size = n => n > 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB';
const ko = n => Math.ceil(n / 3), num = n => Number(n).toLocaleString();
const touchy = matchMedia('(pointer:coarse)'), calm = matchMedia('(prefers-reduced-motion:reduce)');
let toastT;
function toast(s) { const t = $('#toast'); t.textContent = s; try { t.hidePopover(); t.showPopover(); } catch {} t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => { t.classList.remove('on'); try { t.hidePopover(); } catch {} }, 4500); }
const why = e => e?.code === 'quota_exceeded' ? '저장 공간이 가득 찼습니다. 휴지통을 비우거나 큰 문서를 지운 뒤 다시 저장하세요.'
  : e?.code === 'revoked' || e?.code === 'not_granted' ? '저장소 연결이 끊겼습니다. 쓰던 글은 이 기기에 임시 보관됩니다. 페이지를 새로 여세요.'
  : e?.show || '저장소에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 시도하세요.';
const say = text => Object.assign(Error(text), { show: text });
async function call(fn) {
  for (let i = 0; ; i++) try { return await fn(); } catch (e) {
    if (i > 4 || !['unavailable', 'resource_exhausted'].includes(e?.code)) throw e;
    await new Promise(r => setTimeout(r, 600 * 2 ** i + Math.random() * 400));
  }
}
const local = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} }, del(k) { try { localStorage.removeItem(k); } catch {} } };
// 창 하나를 돌려쓴다. build(닫기)가 내용을 채우고, 닫히면 done을 부른다.
const shut = () => { const f = dlg.onclose; dlg.onclose = null; if (dlg.open) dlg.close(); f?.(); }; // 닫힘 처리를 바로 끝낸다.
function modal(cls, html, onClick, done) {
  shut();
  dlg.className = 'glass ' + cls; dlg.innerHTML = html;
  dlg.onclick = e => { const x = e.target.closest('[data-x]'); if (x) onClick ? onClick(x.dataset.x, x) : dlg.close(); };
  dlg.onclose = () => { if (dlg.open) return; dlg.onclick = dlg.onclose = dlg.oninput = dlg.onkeydown = null; dlg.innerHTML = ''; done?.(); };
  dlg.setAttribute('aria-label', { ask: '확인', find: '전체 검색', subs: '과목 편집', links: '활동 연결', big: '문서 보기' }[cls]); dlg.showModal();
}
function ask(text, yes, warn) {
  return new Promise(ok => { let v = false; modal('ask', `<p>${esc(text)}</p><div class="row"><button data-x="0">취소</button><button data-x="1" class="${warn ? 'warn' : 'main'}">${esc(yes)}</button></div>`, x => { v = x === '1'; dlg.close(); }, () => ok(v)); });
}
// 고른 칸 뒤의 유리 조각을 이전 자리에서 새 자리로 미끄러뜨린다.
const LENS = {};
function lenses(root = document) {
  root.querySelectorAll('.seg').forEach(s => {
    const on = s.querySelector('[aria-current],[aria-selected=true],[aria-pressed=true]'), l = s.firstElementChild, k = s.dataset.seg;
    l.style.opacity = on ? 1 : 0; if (!on || !on.offsetWidth) return;
    const now = [`translateX(${on.offsetLeft}px)`, on.offsetWidth + 'px'], old = LENS[k];
    if (!old || old[0] !== now[0] || old[1] !== now[1]) { l.style.transition = 'none'; [l.style.transform, l.style.width] = old || now; void l.offsetWidth; l.style.transition = ''; }
    else { l.style.transition = 'none'; [l.style.transform, l.style.width] = now; void l.offsetWidth; l.style.transition = ''; }
    [l.style.transform, l.style.width] = now; LENS[k] = now;
  });
}
const relens = () => { for (const k in LENS) delete LENS[k]; lenses(); };
addEventListener('resize', relens); document.fonts?.ready.then(relens);

/* ---------- 잠금 화면 ---------- */
function gate(html) { $('#app').hidden = true; $('#gate').hidden = false; door.innerHTML = BRAND + html; door.classList.remove('shake'); door.querySelector('input')?.focus(); }
const PW = '비밀번호는 10자 이상으로 정하세요. 짧은 단어 여러 개를 이으면 외우기 쉽습니다.';
function onForm(run) {
  const f = door.querySelector('form'), err = door.querySelector('.err'), b = f.querySelector('button.main'), label = b.textContent;
  f.onsubmit = async e => {
    e.preventDefault(); err.textContent = ''; b.disabled = true; b.textContent = '확인하는 중…';
    try { await run(f.elements); } catch (x) { err.textContent = why(x); door.classList.remove('shake'); void door.offsetWidth; door.classList.add('shake'); }
    b.disabled = false; b.textContent = label;
  };
}
const checkPw = (a, b) => { if ([...a].length < 10) throw say(PW); if (a !== b) throw say('두 비밀번호가 서로 다릅니다.'); };
async function readVault() {
  const s = await call(() => db.doc('meta/vault').get());
  if (s.exists) return s.data();
  if (s.metadata?.fromCache) throw { code: 'unavailable' };
  return null;
}
async function start() {
  if (!window.crypto?.subtle) return gate('<p class="err">이 브라우저는 암호화를 지원하지 않습니다. 최신 Chrome, Safari, Edge에서 여세요.</p>');
  const slow = setTimeout(() => { $('#gatemsg') && ($('#gatemsg').textContent = '연결이 늦어지고 있습니다. claude.ai에 로그인했는지 확인하세요.'); }, 10000);
  db = await window.claude?.use('db');
  window.claude?.use('downloads').then(d => saver = d);
  clearTimeout(slow);
  if (!db) return gate('<p>저장소에 연결할 수 없습니다. claude.ai에 이 기록장을 만든 계정으로 로그인한 뒤 다시 여세요.</p>');
  try {
    if (await readVault()) return unlockView();
    const some = await call(() => db.collection('entries').limit(1).get());
    if (some.size) return gate('<p class="err">기록은 남아 있지만 잠금 정보를 찾지 못했습니다. 기록을 보호하려고 새 비밀번호 설정을 막았습니다.</p>');
    setupView();
  } catch (e) { gate(`<p class="err">${esc(why(e))}</p><button class="main" id="again">다시 연결</button>`); $('#again').onclick = start; }
}
function setupView() {
  gate(`<p>처음 한 번만 비밀번호를 정합니다. 다른 기기에서도 이 비밀번호로 엽니다.</p><form>
<label><span>비밀번호</span><input type="password" name="a" autocomplete="new-password" required></label>
<label><span>비밀번호 확인</span><input type="password" name="b" autocomplete="new-password" required></label>
<p class="meta">${PW} 비밀번호는 어디에도 저장되지 않아 대신 찾아 줄 수 없습니다.</p><p class="err" role="alert"></p><button class="main">기록장 만들기</button></form>`);
  onForm(async f => {
    const pw = f.a.value; checkPw(pw, f.b.value);
    const raw = Core.rnd(32), code = Core.recoveryCode();
    const vault = { v: 1, pw: await Core.wrap(raw, pw, 'pw'), rec: await Core.wrap(raw, Core.cleanCode(code), 'rec') };
    showCode(code, '기록장 열기', async () => {
      if (await readVault()) { unlockView(); throw say('다른 기기에서 이미 만들었습니다.'); }
      await call(() => db.doc('meta/vault').set(vault));
      await enter(raw);
    });
  });
}
function showCode(code, label, go) {
  gate(`<h2>복구 코드를 적어 두세요</h2><p>비밀번호를 잊었을 때 쓸 수 있는 유일한 방법입니다. 둘 다 잃으면 기록을 되살릴 수 없습니다. 이 화면에서만 보여 줍니다.</p>
<p class="code">${code}</p><form><label class="check"><input type="checkbox" name="ok" required><span>종이나 비밀번호 관리 앱에 적어 두었습니다.</span></label><p class="err" role="alert"></p><button class="main">${label}</button></form>`);
  onForm(go);
}
function unlockView(msg = '') {
  gate(`<form><label><span>비밀번호</span><input type="password" name="a" autocomplete="current-password" required></label><p class="err" role="alert">${esc(msg)}</p><button class="main">열기</button></form><button class="text" id="forgot">비밀번호를 잊었습니다</button>`);
  onForm(async f => {
    const v = await readVault(); let raw;
    try { raw = await Core.unwrap(v.pw, f.a.value, 'pw'); } catch { f.a.select(); throw say('비밀번호가 맞지 않습니다.'); }
    await enter(raw);
  });
  $('#forgot').onclick = () => {
    gate(`<form><label><span>복구 코드</span><input name="c" autocomplete="off" autocapitalize="characters" required></label>
<label><span>새 비밀번호</span><input type="password" name="a" autocomplete="new-password" required></label><label><span>새 비밀번호 확인</span><input type="password" name="b" autocomplete="new-password" required></label>
<p class="err" role="alert"></p><button class="main">비밀번호 바꾸고 열기</button></form><button class="text" id="back">비밀번호로 열기</button>`);
    $('#back').onclick = () => unlockView();
    onForm(async f => {
      checkPw(f.a.value, f.b.value);
      const v = await readVault(); let raw;
      try { raw = await Core.unwrap(v.rec, Core.cleanCode(f.c.value), 'rec'); } catch { throw say('복구 코드가 맞지 않습니다.'); }
      const pw = await Core.wrap(raw, f.a.value, 'pw');
      await call(() => db.doc('meta/vault').update({ pw }));
      await enter(raw);
    });
  };
}
async function enter(raw) {
  key = await Core.aes(raw, ['encrypt', 'decrypt']); raw.fill(0);
  epoch++; S = blank(); Keys.load(); door.innerHTML = BRAND;
  const mine = epoch, kept = local.get(QUICK);
  if (kept) try { S.quick = await Core.openJSON(key, JSON.parse(kept), QUICK); } catch { local.del(QUICK); }
  $('#gate').hidden = true; $('#app').hidden = false; sync('불러오는 중', 'wait');
  setTimeout(() => { if (mine === epoch && S.ready.size < 3) { S.slow = true; sync('연결 지연, 최신이 아닐 수 있음', 'bad'); paint(); } }, 10000);
  for (const c of ['entries', 'versions', 'files']) stops.push(listen(c, mine));
  tips(); route(); touch();
}
const sync = (t, c) => { const s = $('#sync'); s.className = c; s.innerHTML = `<i></i><span>${t}</span>`; };
async function lock(msg) {
  if (!key) return;
  shut();
  const held = key; key = null; epoch++;
  if (form) await keepDraft(held); await keepQuick(held);
  stops.forEach(f => f()); stops = []; form = null; busy = false; S = blank(); document.body.classList.remove('writing');
  main.innerHTML = ''; dlg.innerHTML = '';
  unlockView(msg);
}
function touch() { clearTimeout(idleT); if (key) idleT = setTimeout(() => busy ? touch() : lock('20분 동안 쓰지 않아 잠갔습니다.'), IDLE); }
for (const t of ['pointerdown', 'keydown', 'scroll']) addEventListener(t, touch, { passive: true, capture: true });

/* ---------- 동기화 ---------- */
function listen(name, mine) {
  const seen = new Map(); let turn = Promise.resolve();
  return db.collection(name).onSnapshot(snap => {
    turn = turn.then(async () => {
      if (mine !== epoch) return;
      const next = new Map(); let bad = 0;
      await Promise.all(snap.docs.map(async d => {
        const box = d.data(), old = seen.get(d.id);
        if (old && old.c === box.c) return next.set(d.id, old);
        try { next.set(d.id, { c: box.c, v: await Core.openJSON(key, box, name + '/' + d.id) }); } catch { bad++; }
      }));
      if (mine !== epoch) return;
      seen.clear(); next.forEach((v, k) => seen.set(k, v));
      S[name] = new Map([...next].map(([k, v]) => [k, { id: k, ...v.v }]));
      S['bad_' + name] = bad;
      const had = S.ready.size; if (!snap.metadata.fromCache) S.ready.add(name);
      if (S.ready.size === 3) sync('동기화됨', 'ok');
      if (name === 'entries') useKeys();
      if (S.ready.size === 3 && had < 3 && !form && !(main.contains(document.activeElement) && document.activeElement.matches('input,textarea,select'))) paint(true); else paint(false, had < 3);
    }).catch(() => {});
  }, e => { if (mine === epoch) { sync('동기화 멈춤', 'bad'); toast(why(e)); } });
}
function useKeys() { const k = S.entries.get('pref-keys'); if (k && k.rev !== S.keyRev && !(dlg.open && dlg.classList.contains('keys'))) { S.keyRev = k.rev; Keys.load(k.keys); tips(); } }
async function put(name, id, obj, k = key) {
  const box = await Core.sealJSON(k, obj, name + '/' + id);
  await call(() => db.doc(name + '/' + id).set(box));
}
// 설정(과목 편성, 단축키)도 기록과 똑같이 암호화해 모든 기기에 맞춘다.
async function savePref(id, make) {
  const k = key, p = 'entries/' + id, s = await call(() => db.doc(p).get());
  if (!s.exists && s.metadata?.fromCache) throw { code: 'unavailable' };
  const now = s.exists ? await Core.openJSON(k, s.data(), p) : {}, box = await Core.sealJSON(k, { ...now, ...make(now), type: 'prefs', rev: crypto.randomUUID(), edited: Date.now() }, p);
  await call(() => db.doc(p).set(box));
}
const all = type => [...S.entries.values()].filter(e => e.type === type && !e.trash);
const versOf = id => [...S.versions.values()].filter(v => v.draft === id).sort((a, b) => a.at - b.at);
const filesOf = id => [...S.files.values()].filter(f => f.parent === id).sort((a, b) => a.at - b.at);
const latest = id => versOf(id).at(-1);
const strip = e => { const { id, ...r } = e; return r; };
// 저장 직전에 최신 기록을 읽어, 고친 부분만 그 위에 얹는다.
async function change(e, more) {
  const k = key, s = await call(() => db.doc('entries/' + e.id).get()); if (!s.exists) throw s.metadata?.fromCache ? { code: 'unavailable' } : say('다른 기기에서 영구 삭제한 기록입니다.');
  const now = await Core.openJSON(k, s.data(), 'entries/' + e.id);
  await put('entries', e.id, { ...now, ...(typeof more === 'function' ? more(now) : more), rev: crypto.randomUUID(), edited: Date.now() }, k);
}
// 예전 판은 모든 과목의 한도를 1,500바이트로 저장했다. 1·2로 나뉘는 과목이면 750으로 읽는다.
const limOf = e => e.limit === 1500 && !e.own && slotOf(e)?.base ? 750 : e.limit;
const live = ids => (ids || []).map(i => S.entries.get(i)).filter(e => e && !e.trash);

/* ---------- 과목에 맞추기 ---------- */
let planOf = null, planC;
function plans() { const t = S.entries.get('pref-subjects')?.terms; if (!planC || planOf !== t) { planOf = t; planC = Subjects.GRADES.map(g => Subjects.plan(g, t, MINE.picks)); } return planC; }
const slotOf = d => Subjects.match(d.subject, d.term, plans()), sid = s => s.term + '|' + s.name;
function shelves() {
  const m = new Map(), add = (k, d) => (m.get(k) || m.set(k, []).get(k)).push(d);
  for (const d of all('draft')) { const s = slotOf(d); add(s ? sid(s) : 'etc|' + (+String(d.term)[0] || 1), d); }
  m.forEach(l => l.sort((a, b) => !!b.final - !!a.final || b.edited - a.edited)); return m;
}
const shown = d => { const vs = versOf(d.id); return vs.find(v => v.id === d.final) || vs.at(-1); };
const tile = (g, n) => `<span class="tile g-${{ 국어: 'ko', 수학: 'ma', 영어: 'en', 사회: 'so', 과학: 'sc', 예체능: 'ar', 교양: 'li', 창체: 'cr' }[g] || 'li'}" aria-hidden="true">${esc([...n.replace(/^(공통|통합)(?=.)/, '')][0])}</span>`;
const gauge = (n, lim, soft) => `<span class="meter ${n > lim ? soft ? 'near' : 'full' : ''}"><i style="width:${Math.min(100, n / lim * 100)}%"></i></span>`;
const bytesOf = ds => ds?.length ? Core.bytes(shown(ds[0])?.text || '') : 0;

/* ---------- 화면 이동과 그리기 ---------- */
let view = { tab: 'drafts' };
function route() {
  if (!key) return;
  shut();
  const h = location.hash.slice(1), m = h.match(/^(draft|activity|note)-(.+)$/), was = view;
  if (form) { flushDraft(); form = null; }
  view = m ? { type: m[1], id: m[2], tab: TAB[m[1]] } : { tab: ['drafts', 'activities', 'notes', 'manage'].includes(h) ? h : 'drafts' };
  if (!m && was.tab !== view.tab) S.term = S.kind = '';
  main.dataset.dir = was.id && !view.id ? 'back' : 'in';
  paint(true); scrollTo(0, !view.id && was.id && was.tab === view.tab ? S.top || 0 : 0);
  document.title = '세특 기록장 - ' + (view.id ? NAME[view.type] + ' 보기' : { drafts: '세특', activities: '활동', notes: '느낌', manage: '관리' }[view.tab]);
  if (!main.contains(document.activeElement)) { const h1 = main.querySelector('h1'); if (h1) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); } }
}
addEventListener('hashchange', route);
const go = h => { if (!view.id && h !== view.tab) S.top = scrollY; if (location.hash === '#' + h) route(); else location.hash = h; };
let quietTill = 0, laterT;
function paint(force, now) { // force: 화면을 옮길 때, now: 직접 누른 결과. 그 밖의 동기화는 등장 움직임이 끝난 뒤 그린다.
  if (!key || form && !force) return;
  if (!force && document.activeElement?.dataset.quick && document.activeElement.value) { S.stale = true; return; }
  clearTimeout(laterT); const left = quietTill - performance.now();
  if (!force && !now && left > 0) { laterT = setTimeout(paint, left); return; }
  if (force) quietTill = performance.now() + 700;
  S.stale = false; enter1 = !!force; document.body.classList.remove('writing');
  document.querySelectorAll('nav a').forEach(a => a.hash === '#' + view.tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (view.id) item();
  else if (view.tab === 'manage') { if (force || !main.contains(document.activeElement)) manage(); }
  else if (view.tab === 'drafts') home();
  else listView();
  lenses();
}
// 다시 그려도 누르던 자리(초점)를 지킨다.
function draw(h) {
  const id = n => n && [n.tagName, n.id, n.dataset.do, n.dataset.id, n.dataset.k, n.dataset.quick, n.dataset.slot, n.dataset.side, n.dataset.type, n.dataset.link, n.getAttribute('href')].join('|'), a = document.activeElement, k = main.contains(a) && a !== main && id(a), boxes = () => [...main.querySelectorAll('.vers ol,.scroller')], at = enter1 ? [] : boxes().map(b => [b.scrollTop, b.scrollLeft]);
  main.className = enter1 ? 'enter' : ''; enter1 = false; main.innerHTML = h;
  if (k) [...main.querySelectorAll('a,button,select,input,textarea[data-quick]')].find(n => id(n) === k)?.focus({ preventScroll: true });
  if (a?.tagName === 'H1' && !a.isConnected) { const h1 = main.querySelector('h1'); if (h1) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); } }
  if (document.activeElement.closest?.('.vers [data-do=ver]')) main.querySelector('.vers [aria-current]')?.focus({ preventScroll: true });
  boxes().forEach((b, i) => { // 목록 안의 자리를 지키고, 고른 항목이 가려졌을 때만 그만큼 움직인다.
    if (at[i]) [b.scrollTop, b.scrollLeft] = at[i];
    const c = b.querySelector('[aria-current],[aria-pressed=true]'); if (!c) return; const r = (c.closest('li') || c).getBoundingClientRect(), o = b.getBoundingClientRect();
    b.scrollTop += Math.min(0, r.top - o.top - 4) || Math.max(0, r.bottom - o.bottom + 4); b.scrollLeft += Math.min(0, r.left - o.left - 8) || Math.max(0, r.right - o.right + 8);
  });
}
const loading = () => S.ready.size < 3;
const opts = (a, v) => a.map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('');
const seg = (name, label, items, on, act) => `<div class="seg" data-seg="${name}" role="group" aria-label="${label}"><i class="lens"></i>${items.map(([v, t, tip = '']) => `<button data-do="${act}" data-k="${esc(v)}" aria-pressed="${v === on}" ${tip ? `title="${esc(t.replace(/<.*$/, '') + tip)}"` : ''}>${t}</button>`).join('')}</div>`;
const btn = (act, icon, label, cls = '', tip = '', data = '') => `<button class="${cls}" data-do="${act}" title="${label}${Keys.tip(tip)}" ${data}>${icon ? ic(icon) : ''}<span>${label}</span></button>`;
const wait = () => `<div class="empty panel rise"><p>${S.slow ? '아직 저장소에 닿지 못했습니다. 연결되면 자동으로 나타납니다.' : '기록을 불러오는 중입니다.'}</p></div>`;

/* 세특 첫 화면: 편제표의 과목이 그대로 칸이 된다. */
function spot(s, ds, cls = '') {
  const d = ds?.[0], v = d && shown(d), n = v ? Core.bytes(v.text) : 0, lim = d ? limOf(d) : s.limit, sem = s.term[2] ? s.term[2] + '학기' : '1년';
  const top = `<span class="nm">${esc(s.name)}</span><span class="meta">${sem}${ds?.length > 1 ? `, 작성안 ${ds.length}개` : ''}${d?.final ? ', 최종본' : ''}</span>`;
  const foot = `${gauge(n, lim, !!s.base)}<span class="count"><b>${num(ko(n))}</b> / ${num(ko(lim))}자</span>`;
  return d ? `<a class="spot ${cls}" data-pick href="#draft-${esc(d.id)}">${top}<span class="peek">${esc(v?.text || '본문을 불러오는 중입니다.')}</span>${foot}</a>`
    : `<button class="spot blank ${cls}" data-pick data-do="new" data-type="draft" data-slot="${esc(sid(s))}">${top}<span class="peek">${ic('plus')}작성안 넣기</span>${foot}</button>`;
}
function pairSum(p, m, slot, e) { // slot·e: 지금 보는 작성안이 있으면 그 칸은 그 글로 센다.
  const ns = p.halves.map(h => bytesOf(h === slot ? [e] : m.get(sid(h)))), sum = ns.reduce((a, b) => a + b, 0), cap = 1500;
  return { ns, sum, cap, full: sum > cap, lean: sum <= cap && ns.some(n => n > 750) };
}
function home() {
  const g = S.grade, p = plans()[g - 1], m = shelves(), slots = Subjects.slots(p).filter(s => s.group !== '창체'), done = slots.filter(s => m.has(sid(s))).length, etc = m.get('etc|' + g) || []; let i = 0;
  const card = s => `<article class="card rise" style="--i:${i++}">${tile(s.group, s.name)}${spot(s, m.get(sid(s)))}</article>`;
  const pair = q => { const t = pairSum(q, m); return `<article class="card pair rise" style="--i:${i++}"><header>${tile(q.group, q.base)}<h3>${esc(q.base)}</h3><span class="sum ${t.full ? 'over' : ''}" title="${num(t.sum)} / ${num(t.cap)}바이트">합산 <b>${num(ko(t.sum))}</b> / ${ko(t.cap)}자</span></header><div class="halves">${q.halves.map(h => spot(h, m.get(sid(h)), 'half')).join('')}</div>${t.full ? '<p class="over">합산 500자를 넘었습니다.</p>' : t.lean ? '<p class="near">한쪽이 250자 초과, 합산은 500자 이내</p>' : ''}</article>`; };
  const few = g > 1 && p.terms.every(l => l.length < 2);
  draw(`<div class="top rise"><div><h1>세특</h1><p class="meta">${slots.length}과목 가운데 ${done}과목에 작성안이 있습니다.</p></div><div class="row">${seg('grade', '학년', [1, 2, 3].map(x => [String(x), x + '학년', Keys.tip('g' + x)]), String(g), 'grade')}${btn('subs', 'edit', '과목 편집', '', 'subs')}${btn('new', 'plus', '새 작성안', 'main', 'newDraft', 'data-type="draft"')}</div></div>
${loading() && !m.size ? wait() : ''}
${p.pairs.length ? `<section class="shelf"><h2>공통과목 <small>1과 2를 합쳐 500자, 학기마다 250자씩</small></h2><div class="grid wide">${p.pairs.map(pair).join('')}</div></section>` : ''}
${few ? `<div class="empty panel rise"><h2>${g}학년 선택과목을 골라 주세요</h2><p>편제표의 선택과목 목록에서 고르면 과목마다 칸이 생깁니다.</p>${btn('subs', '', '과목 고르기', 'main')}</div>` : ''}
<div class="sems">${p.terms.map((l, k) => l.length ? `<section class="shelf"><h2>${k + 1}학기 <small>과목마다 500자</small></h2><div class="grid">${l.map(card).join('')}</div></section>` : '').join('')}</div>
<section class="shelf"><h2>창의적 체험활동과 행동특성 <small>한 해에 한 번</small></h2><div class="grid">${p.areas.map(card).join('')}</div></section>
${etc.length ? `<section class="shelf"><h2>편제표에 없는 과목</h2><ul class="list panel">${etc.map(row.draft).join('')}</ul></section>` : ''}`);
}
const inTerm = e => !S.term || e.term === S.term || S.term.length === 3 && String(e.term).startsWith(S.term);
function listView() {
  const type = view.tab === 'notes' ? 'note' : 'activity', every = all(type), note = type === 'note';
  const kinds = note ? FEELS : KINDS.filter(k => every.some(e => e.kind === k));
  const rows = every.filter(e => (note || inTerm(e)) && (!S.kind || e.kind === S.kind)).sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.edited - a.edited);
  draw(`<div class="top rise"><h1>${note ? '느낌과 생각' : '활동'}</h1><div class="row">${note ? '' : `<select id="fterm" aria-label="학기"><option value="">모든 학기</option>${opts(['1학년', '2학년', '3학년'].flatMap((g, i) => [g, TERMS[i * 2], TERMS[i * 2 + 1]]), S.term)}</select>`}${btn('new', 'plus', note ? '새 느낌' : '새 활동', 'main', note ? 'newNote' : 'newAct', `data-type="${type}"`)}</div></div>
${kinds.length > 1 ? `<div class="scroller rise">${seg('kind-' + type, '분류', [['', '전체'], ...kinds.map(k => [k, `${k} <small>${every.filter(e => e.kind === k).length}</small>`])], S.kind, 'kind')}</div>` : ''}
${rows.length ? `<ul class="list panel rise" style="--i:1">${rows.map(row[type]).join('')}</ul>` : loading() && !every.length ? wait() : every.length ? '<div class="empty panel rise"><h2>조건에 맞는 기록이 없습니다</h2><p>학기와 분류를 전체로 바꿔 보세요.</p></div>'
  : `<div class="empty panel rise">${note ? '<h2>한 줄이면 충분합니다</h2><p>활동 직후의 느낌, 궁금해진 점, 어려웠던 점을 적어 두면 나중에 구체적으로 쓸 수 있습니다.</p>' : '<h2>한 일을 적어 두세요</h2><p>실제로 한 일, 내 역할, 알게 된 점을 남기고 보고서나 사진을 붙일 수 있습니다. 세특 작성안과 연결하면 문장의 근거를 바로 찾습니다.</p>'}</div>`}`);
  const t = $('#fterm'); if (t) t.onchange = () => { S.term = t.value; paint(false, true); };
}
const about = n => { const a = live([n.activity])[0], d = live([n.draft])[0]; return [d?.title, a?.title].filter(Boolean).join(', '); };
const row = {
  draft(e) { const v = shown(e), n = Core.bytes(v?.text || ''); return `<li><a class="item" data-pick href="#draft-${esc(e.id)}"><div><b>${esc(e.title)}</b> <span class="meta">${esc(e.subject)}, ${esc(e.term)}</span><p>${esc(v?.text)}</p></div><div class="aside"><span class="${n > limOf(e) ? 'over' : ''}">${num(ko(n))} / ${num(ko(limOf(e)))}자</span></div></a></li>`; },
  activity(e) { return `<li><a class="item" data-pick href="#activity-${esc(e.id)}"><div><b>${esc(e.title)}</b> <span class="meta">${esc([e.kind, e.subject, e.term].filter(Boolean).join(', '))}</span><p>${esc(e.did)}</p></div><div class="aside">${day(e.date)} <br><span class="tag ${e.state === '계획' ? 'plan' : ''}">${esc(e.state)}</span>${filesOf(e.id).length ? `, 문서 ${filesOf(e.id).length}개` : ''}</div></a></li>`; },
  note(e) { return `<li><a class="item" data-pick href="#note-${esc(e.id)}"><div><span class="tag">${esc(e.kind)}</span> <span class="meta">${esc(about(e))}</span><div class="prose">${esc(e.text)}</div></div><div class="aside">${day(e.date)}</div></a></li>`; }
};

/* ---------- 상세 화면 ---------- */
function item() {
  const e = S.entries.get(view.id);
  if (!e || e.trash || !row[e.type]) return draw(`<div class="empty panel rise"><h2>${loading() ? '기록을 불러오는 중입니다' : '이 기록을 찾지 못했습니다'}</h2>${loading() ? '' : '<p>휴지통으로 옮겼거나 다른 기기에서 지운 기록입니다.</p>'}<a class="btn" href="#${view.tab}">목록 보기</a></div>`);
  const y = scrollY; ({ draft: draftPage, activity: activityPage, note: notePage })[e.type](e); lenses(main); scrollTo(0, y);
}
const headBar = (e, sub, icon, extra = '') => `<div class="top rise"><div class="title"><button class="icon" data-do="up" title="뒤로${Keys.tip('back')}" aria-label="뒤로">${ic('back')}</button>${icon}<div><h1>${esc(e.title)}</h1><p class="meta">${sub}</p></div></div><div class="row">${extra}${btn('edit', 'edit', '정보 수정', 'mini', 'edit')}${btn('trash', 'trash', '삭제', 'mini warn', 'trash')}</div></div>`;
const st = id => S.v[id] ||= { L: null, R: null, pane: 'L', side: false, base: 'prev', tab: 't1', join: false };
const nameV = k => k ? `${k}차 수정` : '원본';
function board(e) { const s = st(e.id), vs = versOf(e.id), at = x => { const i = vs.findIndex(v => v.id === x); return i < 0 ? vs.length - 1 : i; }; return { s, vs, l: at(s.L), r: at(s.R) }; }
const marked = (parts, drop) => parts.filter(x => x[0] !== drop).map(([k, t]) => k === ' ' ? esc(t) : k === '-' ? `<del>${esc(t)}</del>` : `<ins>${esc(t)}</ins>`).join('');
// 1·2로 나뉜 과목은 합산 500자를 넘을 때만 빨갛게 알리고, 한쪽만 250자를 넘으면 주황으로 알린다.
function mate(d) {
  const s = d?.subject && slotOf(d), p = s?.base && plans()[+s.term[0] - 1].pairs.find(x => x.base === s.base), h = p && p.halves.find(x => x !== s);
  return h ? { name: h.name, n: bytesOf(shelves().get(sid(h))) } : null;
}
const soft = (n, m) => !!m && n + m.n <= 1500;
const measure = (n, lim, m) => { const c = n <= lim ? '' : soft(n, m) ? 'near' : 'over'; return `<span class="bytes"><b class="${c}">${num(ko(n))}</b> / ${num(ko(lim))}자 <small>한글 기준, ${num(n)} / ${num(lim)}바이트</small>${c ? ` <span class="${c}">${num(ko(n - lim))}자 ${c === 'near' ? '넘음' : '초과'}</span>` : ''}</span>`; };
function pairBar(e, slot, m) {
  const p = plans()[+slot.term[0] - 1].pairs.find(x => x.base === slot.base), t = pairSum(p, m, slot, e); if (p.halves.length < 2) return '';
  return `<section class="pairbar panel rise" style="--i:1" aria-label="${esc(p.base)} 1과 2">${p.halves.map((h, i) => { const ds = m.get(sid(h)), on = h === slot, d = on ? e : ds?.[0], n = t.ns[i], x = `<span class="nm">${esc(h.name)}</span><span class="count"><b class="${n > 750 ? 'near' : ''}">${ko(n)}</b> / 250자</span>${gauge(n, 750, true)}`, tip = on ? '' : `title="${esc(h.name)}${Keys.tip('half')}"`;
    return d ? `<a class="${on ? 'on' : ''}" ${on ? 'aria-current="page"' : ''} ${tip} data-half href="#draft-${esc(d.id)}">${x}</a>` : `<button data-half ${tip} data-do="new" data-type="draft" data-slot="${esc(sid(h))}">${x}<span class="meta">작성안 넣기</span></button>`; }).join('')}
<div class="sumbox"><span>합산 <b class="${t.full ? 'over' : ''}">${ko(t.sum)}</b> / 500자</span><button data-do="join" aria-pressed="${st(e.id).join}" title="이어 보기${Keys.tip('join')}">${ic('join')}<span>이어 보기</span></button></div>${t.full ? '<p class="over">합산 500자를 넘었습니다. 두 글을 합쳐 1,500바이트 안으로 줄여야 합니다.</p>' : t.lean ? '<p class="near">한쪽이 250자 초과, 합산은 500자 이내</p>' : ''}</section>`;
}
function draftPage(e) {
  const { s, vs } = board(e), slot = slotOf(e), m = shelves(), sibs = slot ? m.get(sid(slot)) : [e]; S.grade = +String(e.term)[0] || S.grade;
  if (!slot?.base) s.join = false;
  const notes = feelNotes(e, 'draft'), acts = live(e.links), nf = filesOf(e.id).length + acts.reduce((a, x) => a + filesOf(x.id).length, 0), n = x => x ? ` <small>${x}</small>` : '';
  draw(headBar(e, `${esc(e.subject)}, ${esc(e.term)}`, tile(slot?.group, e.subject || '글'), vs.length ? btn('revise', 'pen', '고쳐 쓰기', 'main', 'revise') : '') +
    (slot?.base ? pairBar(e, slot, m) : '') +
    (sibs.length > 1 ? `<div class="chips rise" style="--i:1"><span class="meta">이 과목의 작성안</span>${sibs.map(d => `<a class="chip" ${d.id === e.id ? 'aria-current="true"' : ''} href="#draft-${esc(d.id)}">${esc(d.title)}${d.final ? ' (최종본)' : ''}</a>`).join('')}</div>` : '') +
    `<div class="scroller rise" style="--i:2">${seg('tab', '세특 안의 칸', [['t1', '글', Keys.tip('t1')], ['t2', '느낌' + n(notes.length), Keys.tip('t2')], ['t3', '활동' + n(acts.length), Keys.tip('t3')], ['t4', '문서' + n(nf), Keys.tip('t4')]], s.tab, 'tab')}</div>
<div class="tabbody ${fx === 'tab' ? 'fade' : ''}">${!vs.length ? '<div class="panel empty"><p>본문을 불러오는 중입니다.</p></div>' : { t1: () => s.join ? joined(slot, m, e) : textTab(e), t2: () => feels(e, 'draft', notes), t3: () => actsTab(e, acts), t4: () => filesSec(e) + acts.filter(a => filesOf(a.id).length || a.urls).map(a => filesSec(a, true)).join('') }[s.tab]()}</div>`);
  fx = '';
}
function joined(slot, m, e) {
  const p = plans()[+slot.term[0] - 1].pairs.find(x => x.base === slot.base);
  return `<div class="join panel rise"><div class="top"><h2>${esc(p.base)} 이어 보기</h2>${btn('join', 'x', '닫기', 'mini', 'join')}</div><p class="meta">학기마다 최종본을 보여 줍니다. 최종본이 없으면 가장 최근 글입니다.</p>${p.halves.map((h, i) => { const d = h === slot ? e : m.get(sid(h))?.[0], v = d && shown(d), n = v ? Core.bytes(v.text) : 0; return `${i ? '<div class="tear" role="separator"><span>여기서 끊어집니다</span></div>' : ''}<section><header><h3>${esc(h.name)}</h3>${measure(n, 750, { n: pairSum(p, m, slot, e).sum - n })}</header><div class="text">${v ? esc(v.text) : '<span class="meta">아직 작성안이 없습니다.</span>'}</div></section>`; }).join('')}</div>`;
}
function textTab(e) {
  const { s, vs, l, r } = board(e), cur = s.side && s.pane === 'R' ? r : l, v = vs[cur], other = mate(e), lim = limOf(e);
  const list = `<aside class="panel vers rise" style="--i:3"><h2>버전</h2><ol>${vs.map((x, k) => ({ x, k })).reverse().map(({ x, k }) => { const b = Core.bytes(x.text), d = k ? b - Core.bytes(vs[k - 1].text) : 0, inL = k === l, inR = s.side && k === r;
    return `<li class="${inL || inR ? 'on' : ''}"><button data-do="ver" data-id="${esc(x.id)}" ${k === cur ? 'aria-current="true"' : ''}><b>${nameV(k)}${e.final === x.id ? ' <span class="badge">최종본</span>' : ''}${s.side && inL ? ' <span class="badge">왼쪽</span>' : ''}${inR ? ' <span class="badge">오른쪽</span>' : ''}</b><span class="meta">${brief(x.at)}, ${esc(x.who)}</span><span class="meta">${ko(b)}자${d ? ` (${d > 0 ? '+' : '-'}${ko(Math.abs(d))})` : ''}</span></button>${vs.length > 1 ? `<button class="icon" data-do="beside" data-id="${esc(x.id)}" title="${nameV(k)}을 옆에 띄우기" aria-label="${nameV(k)}을 옆에 띄우기">${ic('side')}</button>` : ''}</li>`; }).join('')}</ol></aside>`;
  const doing = `<div class="row acts">${btn('copy', 'copy', '이 버전 복사', '', 'copy')}${e.final === v.id ? btn('unfinal', 'flag', '최종본 해제', '', 'final') : btn('final', 'flag', '최종본으로 표시', '', 'final')}${cur < vs.length - 1 ? btn('restore', 'undo', '이 버전으로 되돌리기', '', 'restore') : ''}</div>`;
  let body;
  if (s.side) {
    const lo = Math.min(l, r), hi = Math.max(l, r), parts = s.base === 'none' || l === r ? null : Core.diff(vs[lo].text, vs[hi].text);
    const pane = (P, k) => `<article class="paper ${s.pane === P ? 'aim' : ''} ${s.pane === P ? fx : ''}" data-pane="${P}"><header><label><span class="sr">${P === 'L' ? '왼쪽' : '오른쪽'} 버전</span><select data-side="${P}">${vs.map((x, i) => `<option value="${esc(x.id)}" ${i === k ? 'selected' : ''}>${nameV(i)}${e.final === x.id ? ' (최종본)' : ''}</option>`).reverse().join('')}</select></label><span class="badge" ${s.pane === P ? '' : 'style="visibility:hidden" aria-hidden="true"'}>바꾸는 중</span>${measure(Core.bytes(vs[k].text), lim, other)}</header><div class="text">${parts ? marked(parts, k === lo ? '+' : '-') : esc(vs[k].text)}</div>${vs[k].why ? `<p class="why">${esc(vs[k].why)}</p>` : ''}</article>`;
    body = `<div class="tools2"><div class="row">${btn('swap', 'swap', '좌우 바꾸기', 'mini', 'swap')}<button data-do="mark" aria-pressed="${s.base !== 'none'}" title="차이 표시${Keys.tip('mark')}"><span>차이 표시</span></button></div>${btn('side', 'x', '비교 닫기', '', 'side')}</div>
<p class="meta legend">${l === r ? '같은 버전을 띄웠습니다. 다른 버전을 고르세요.' : vs[l].text === vs[r].text ? '두 버전의 글이 같습니다.' : parts ? `<del>${nameV(lo)}에만 있는 말</del> <ins>${nameV(hi)}에만 있는 말</ins>` : '차이 표시를 껐습니다.'} </p><p class="meta legend">버전을 누르면 파란 테두리 쪽이 바뀝니다. 다른 쪽을 바꾸려면 그 글을 먼저 누르세요.</p><div class="flip">${seg('flip', '볼 쪽', [['L', `왼쪽 <small>${nameV(l)}</small>`], ['R', `오른쪽 <small>${nameV(r)}</small>`]], s.pane, 'flip')}</div><div class="two">${pane('L', l)}${pane('R', r)}</div>`;
  } else {
    const from = s.base === 'none' || !l ? null : s.base === 'first' ? vs[0] : vs[l - 1];
    body = `<div class="tools2">${l ? seg('base', '첨삭 표시', [['prev', '앞 버전과 비교', Keys.tip('mark')], ['first', '원본과 비교', Keys.tip('mark')], ['none', '표시 끄기', Keys.tip('mark')]], s.base, 'base') : '<span class="meta">원본</span>'}${vs.length > 1 ? btn('side', 'side', '옆에 띄우기', 'mini', 'side') : ''}</div>
<article class="paper ${fx}"><header><b>${nameV(l)}</b>${measure(Core.bytes(v.text), lim, other)}</header>${gauge(Core.bytes(v.text), lim, soft(Core.bytes(v.text), other))}<div class="text">${from ? marked(Core.diff(from.text, v.text)) : esc(v.text)}</div>${v.why ? `<p class="why">${esc(v.why)}</p>` : ''}</article>`;
  }
  return `<div class="work ${s.side ? 'wide' : ''}">${list}<div class="rise" style="--i:4">${body}${doing}</div></div>`;
}
/* 느낌: 다섯 칸으로 나누고 그 자리에서 바로 적는다. */
function feelNotes(e, by) {
  const ids = by === 'draft' ? new Set(e.links || []) : new Set();
  return all('note').filter(n => n[by] === e.id || ids.has(n.activity)).sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.edited - a.edited);
}
function feels(e, by, notes) {
  return `<div class="feels">${FEELS.map((k, i) => { const l = notes.filter(n => (FEEL[n.kind] ? n.kind : '느낌') === k), q = S.quick[e.id + '|' + k] || ''; return `<section class="panel feel rise" style="--i:${i + 3}"><h2>${k}${l.length ? ` <small>${l.length}</small>` : ''}</h2>
<div class="jot"><textarea data-quick="${esc(e.id + '|' + k)}" aria-label="${k} 적기" placeholder="${FEEL[k]}" rows="2">${esc(q)}</textarea><button class="main" data-do="jot" data-k="${k}" data-by="${by}" title="남기기${Keys.tip('save')}" ${q.trim() ? '' : 'disabled'}>남기기</button></div>
${l.length ? `<ul>${l.map(n => `<li><a href="#note-${esc(n.id)}"><span class="prose">${esc(n.text)}</span><span class="meta">${day(n.date)}${n[by] !== e.id && live([n.activity])[0] ? ', ' + esc(live([n.activity])[0].title) : ''}</span></a></li>`).join('')}</ul>` : ''}</section>`; }).join('')}</div>`;
}
function actsTab(e, acts) {
  const me = slotOf(e), near = all('activity').filter(a => !(e.links || []).includes(a.id) && me && slotOf(a) && sid(slotOf(a)) === sid(me));
  return `<section class="panel sec rise" style="--i:3"><div class="top"><h2>근거가 되는 활동</h2><div class="row">${all('activity').length ? btn('links', 'link', '활동 연결') : ''}${btn('new', 'plus', '새 활동', '', '', `data-type="activity" data-link="${esc(e.id)}"`)}</div></div>${acts.length ? `<ul class="list">${acts.map(row.activity).join('')}</ul>` : '<p class="meta">연결한 활동이 없습니다. 활동을 연결하면 그 활동의 느낌과 문서도 이 세특에서 함께 보입니다.</p>'}</section>
${near.length ? `<section class="panel sec rise" style="--i:4"><h2>같은 과목의 활동</h2><ul class="files">${near.map(a => `<li><div><b>${esc(a.title)}</b> <span class="meta">${day(a.date)}</span></div><button data-do="tie" data-id="${esc(a.id)}">연결</button></li>`).join('')}</ul></section>` : ''}`;
}
const part = (t, s) => s ? `<div><h3>${t}</h3><div class="prose">${esc(s)}</div></div>` : '';
function activityPage(e) {
  const ds = all('draft').filter(d => (d.links || []).includes(e.id)), body = part(e.state === '계획' ? '하려는 일' : '실제로 한 일', e.did) + part('내 역할', e.role) + part('알게 된 점과 한계', e.learned) + part('다음에 이어 갈 것', e.next);
  draw(headBar(e, `${esc([day(e.date), e.kind, e.subject, e.term].filter(Boolean).join(', '))}, <span class="tag ${e.state === '계획' ? 'plan' : ''}">${esc(e.state)}</span>`, tile(e.subject ? slotOf(e)?.group : '창체', e.subject || e.kind)) +
    `${body ? `<div class="panel pairs rise" style="--i:1">${body}</div>` : ''}<h2 class="gap">느낌과 생각</h2>${feels(e, 'activity', feelNotes(e, 'activity'))}${filesSec(e)}
<section class="panel sec rise" style="--i:6"><h2>이 활동을 쓴 세특</h2>${ds.length ? `<ul class="list">${ds.map(row.draft).join('')}</ul>` : '<p class="meta">연결된 작성안이 없습니다. 세특의 활동 칸에서 이 활동을 연결하세요.</p>'}</section>`);
}
function notePage(e) {
  const a = live([e.activity])[0], d = live([e.draft])[0];
  draw(headBar({ title: e.kind }, day(e.date), tile('창체', e.kind)) + `<article class="paper rise" style="--i:1"><div class="text">${esc(e.text)}</div></article>${d || a ? `<p class="chips">${d ? `<a class="chip" href="#draft-${esc(d.id)}">세특: ${esc(d.title)}</a>` : ''}${a ? `<a class="chip" href="#activity-${esc(a.id)}">활동: ${esc(a.title)}</a>` : ''}</p>` : ''}`);
}
function filesSec(e, guest) {
  const fs = filesOf(e.id), links = (e.urls || '').split('\n').map(s => s.trim()).filter(Boolean);
  return `<section class="panel sec rise ${guest ? '' : 'drop'}" style="--i:${guest ? 4 : 3}" ${guest ? '' : `data-drop="${esc(e.id)}"`}><div class="top"><h2>${guest ? `활동 문서: <a href="#activity-${esc(e.id)}">${esc(e.title)}</a>` : '관련 문서'}</h2>${guest ? '' : `${btn('pickfile', 'plus', '문서 추가', '', 'upload')}`}</div>
${fs.length || links.length ? `<ul class="files">${fs.map(f => `<li><div><b>${esc(f.name)}</b> <span class="meta">${size(f.size)}, ${brief(f.at)}</span></div>${canView(f) ? `<button data-do="see" data-id="${esc(f.id)}">보기</button>` : ''}<button data-do="get" data-id="${esc(f.id)}">내려받기</button>${guest ? '' : `<button class="warn" data-do="rmfile" data-id="${esc(f.id)}">삭제</button>`}</li>`).join('')}${links.map(u => `<li><div>${/^https:\/\//.test(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(u)}</a>` : esc(u)}</div></li>`).join('')}</ul>` : '<p class="meta">보고서, 사진, 발표 자료를 여기에 끌어다 놓거나 추가하세요.</p>'}
${guest ? '' : '<p class="meta">한 개에 10MB까지입니다. PDF, 사진, docx, hwpx, pptx, 텍스트는 여기서 볼 수 있습니다. hwp는 보관하고 내려받을 수만 있습니다.</p>'}</section>`;
}

/* ---------- 쓰기 화면 ---------- */
const field = (n, label, val, hint = '') => `<label><span>${label} ${hint && `<small>${hint}</small>`}</span><textarea name="${n}">${esc(val)}</textarea></label>`;
const inp = (n, label, val, attr = '') => `<label><span>${label}</span><input name="${n}" value="${esc(val)}" ${attr}></label>`;
const pick = (n, label, list, val) => `<label><span>${label}</span><select name="${n}">${opts(val && !list.includes(val) ? [val, ...list] : list, val)}</select></label>`;
const linkPick = (n, label, type, val) => `<label><span>${label}</span><select name="${n}"><option value="">없음</option>${all(type).sort((a, b) => b.edited - a.edited).map(a => `<option value="${esc(a.id)}" ${a.id === val ? 'selected' : ''}>${esc(a.title)}</option>`).join('')}</select></label>`;
function subjectPick(d, must) {
  const m = d.subject ? slotOf(d) : null, on = m && (m.term.length === 1 || !/학기/.test(d.term) || Subjects.label(m.term) === d.term) ? m : null, now = on ? sid(on) : d.subject ? '-' : '';
  return `<div class="cols"><label><span>과목 또는 영역</span><select name="slot" ${must ? 'required' : ''}><option value="">${must ? '고르세요' : '과목 없음'}</option>${plans().flatMap(p => [...[1, 2].map(k => [`${p.grade}학년 ${k}학기`, Subjects.slots(p).filter(s => s.term === `${p.grade}-${k}`)]), [`${p.grade}학년 창체·행특`, p.areas]]).map(([t, l]) => l.length ? `<optgroup label="${t}">${l.map(s => `<option value="${esc(sid(s))}" ${sid(s) === now ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</optgroup>` : '').join('')}<option value="-" ${now === '-' ? 'selected' : ''}>목록에 없는 과목</option></select></label>
<label data-own="subject"><span>과목 이름</span><input name="subject" value="${esc(d.subject)}" maxlength="40"></label><label data-own="term"><span>학기</span><select name="term">${opts(d.term && !TERMS.includes(d.term) ? [d.term, ...TERMS] : TERMS, d.term)}</select></label>
${must ? `<label><span>한도 <small>바이트, 한글 1자는 3</small></span><input name="limit" type="number" min="1" max="20000" value="${esc(d.id ? limOf(d) : d.limit)}" required></label>` : ''}</div>`;
}
const PAIRED = v => v.includes('|') && Subjects.limit(v.split('|')[1]) === 750;
const mark = s => { let h = 0; for (const c of s) h = Math.imul(h, 31) + c.codePointAt(0) | 0; return (h >>> 0).toString(36); };
const saveName = m => m === 'revise' ? '<span class="long">새 버전으로 </span>저장' : '저장';
async function openForm(mode, type, e, pre = {}) {
  if (form) { if (busy) return; await flushDraft(); }
  const sl = pre.slot?.split('|'), d = e || { term: `${S.grade}학년 ${[8, 9, 10, 11, 0, 1].includes(new Date().getMonth()) ? 2 : 1}학기`, limit: 1500, date: today(), state: '완료', ...pre, ...(sl ? { term: Subjects.label(sl[0]), subject: sl[1], limit: Subjects.limit(sl[1]) } : {}) };
  if (type === 'draft' && !e && d.subject) { d.limit = Subjects.limit(slotOf(d)?.name || d.subject); d.title ||= d.subject + ' 세특'; }
  form = { mode, type, pre, id: e?.id || null, rev: e?.rev, tip: mode === 'revise' ? latest(e.id).id : null, slot: `seteuk-unsaved:${mode}:${type}:${e?.id || pre.link || pre.activity || pre.draft || (pre.slot ? mark(pre.slot) : pre.subject ? mark(pre.term + pre.subject) : 'new')}`, touched: false };
  const cnt = '<div id="count"></div>', byText = `<div class="cols">${pick('who', mode === 'revise' ? '누가 고쳤나요' : '누가 썼나요', WHO, WHO[0])}${inp('why', mode === 'revise' ? '무엇을 왜 고쳤나요' : '원본에 남길 메모', '', 'maxlength="500"')}</div>`;
  let h;
  if (mode === 'revise') h = `<div class="duo"><label><span>본문</span><textarea class="docu" name="text" required>${esc(pre.text ?? latest(e.id).text)}</textarea></label>${cnt}<div class="diffbox"><span class="lab">앞 버전과 달라진 곳</span><div class="paper"><div class="text" id="live"></div></div></div></div>${byText}`;
  else if (type === 'draft') {
    const sub = `${subjectPick(d, true)}<p class="meta">과목을 고르면 한도가 정해집니다. 학교 안내와 다르면 직접 바꾸세요.</p>`, rest = inp('title', '제목', d.title, 'required maxlength="100"') + (e ? '' : byText) + field('urls', '관련 링크', d.urls, '한 줄에 하나씩');
    // 과목 칸에서 들어오면 글만 붙여 넣으면 된다. 채워진 나머지는 접어 둔다.
    h = e ? sub + rest : `${d.subject ? '' : sub}<label><span>원본 글</span><textarea class="docu" name="text" required></textarea></label>${cnt}<details><summary>과목, 제목, 한도, 메모 바꾸기</summary><div class="fields flat">${d.subject ? sub : ''}${rest}</div></details>`;
  }
  else if (type === 'activity') h = `${inp('title', '활동 이름', d.title, 'required maxlength="100"')}<div class="cols">${inp('date', '날짜', d.date, 'type="date" required')}${pick('state', '진행 상태', STATES, d.state)}${pick('kind', '분류', KINDS, d.kind)}</div>${subjectPick(d)}
${field('did', '실제로 한 일', d.did, '언제, 무엇을, 어떻게 했는지')}${field('role', '내 역할', d.role, '선생님이나 친구가 확인할 수 있는 행동')}${field('learned', '알게 된 점과 한계', d.learned)}${field('next', '다음에 이어 갈 것', d.next)}${field('urls', '관련 링크', d.urls, '한 줄에 하나씩')}`;
  else h = `<div class="cols">${pick('kind', '종류', FEELS, d.kind)}${inp('date', '날짜', d.date, 'type="date" required')}${linkPick('draft', '관련 세특', 'draft', d.draft)}${linkPick('activity', '관련 활동', 'activity', d.activity)}</div><label><span>내용</span><textarea class="docu" name="text" required>${esc(d.text)}</textarea></label>`;
  const title = mode === 'revise' ? '고쳐 쓰기' : e ? `${NAME[type]} 정보 수정` : { draft: '새 작성안', activity: '새 활동', note: '느낌 적기' }[type];
  enter1 = true; main.dataset.dir = 'in'; document.body.classList.add('writing');
  draw(`<form class="form ${mode === 'revise' ? 'broad' : ''}" id="f"><div class="top rise"><div><h1>${title}</h1><p class="meta" id="where">${mode === 'revise' ? `${esc(e.title)}, ${esc(e.subject)}` : ''}</p><span id="mini"></span></div><div class="row"><button type="button" data-do="cancel" title="취소${Keys.tip('back')}">취소</button><button class="main" title="저장${Keys.tip('save')}">${saveName(mode)}</button></div></div>
<div class="notice panel" id="kept" hidden><span>저장하지 않았던 내용을 불러왔습니다.</span><button type="button" data-do="fresh">버리고 새로 쓰기</button></div><div class="panel fields rise" style="--i:1">${h}</div></form>`);
  scrollTo(0, 0);
  const f = $('#f'), mine = form, el = f.elements, limit = () => +(el.limit?.value || (e ? limOf(e) : d.limit)), was = mode === 'revise' ? latest(e.id).text : '';
  const count = () => { const c = $('#count'), n = c && Core.bytes(el.text.value); if (c) { const o = mate(el.slot ? el.slot.value && el.slot.value !== '-' ? { subject: el.slot.value.split('|')[1], term: Subjects.label(el.slot.value.split('|')[0]) } : null : e), sum = o && n + o.n; c.innerHTML = measure(n, limit(), o) + gauge(n, limit(), soft(n, o)) + (o ? `<span class="meta ${sum > 1500 ? 'over' : ''}">합산 ${num(ko(sum))} / 500자, ${esc(o.name)} 포함</span>` : ''); $('#mini').textContent = `${num(ko(n))} / ${num(ko(limit()))}자`; } if ($('#live')) $('.diffbox').classList.toggle('same', el.text.value === was), $('#live').innerHTML = el.text.value === was ? '<span class="meta">아직 고친 곳이 없습니다.</span>' : marked(Core.diff(was, el.text.value)); };
  let auto = d.title === d.subject + ' 세특' ? d.title : '';
  const own = pickd => {
    if (!el.slot) return; const v = el.slot.value;
    f.querySelector('[data-own=subject]').hidden = v !== '-'; f.querySelector('[data-own=term]').hidden = !!v && v !== '-'; el.subject.required = v === '-'; if (type === 'draft' && !e) $('#where').textContent = v && v !== '-' ? `${v.split('|')[1]}, ${Subjects.label(v.split('|')[0])}` : '';
    if (!pickd || type !== 'draft') return;
    const n = v === '-' ? '' : v.split('|')[1]; if (n) { el.limit.value = Subjects.limit(n); if (!el.title.value || el.title.value === auto) el.title.value = auto = n + ' 세특'; }
  };
  f.oninput = x => { mine.touched = true; if (x.target === el.slot) own(true); count(); clearTimeout(draftT); draftT = setTimeout(flushDraft, 400); };
  f.onsubmit = x => { x.preventDefault(); save(); };
  f.addEventListener('invalid', x => { const o = x.target.closest('details'); if (o) o.open = true; }, true);
  own();
  const kept = local.get(mine.slot);
  if (kept) try {
    const o = await Core.openJSON(key, JSON.parse(kept), mine.slot);
    if (form !== mine) return;
    if (!mine.touched) { for (const [n, val] of Object.entries(o.v)) if (el[n] && n !== 'links') el[n].value = val; if (el.slot && o.v.slot === undefined && o.v.subject) { const t = slotOf(o.v); el.slot.value = t ? sid(t) : '-'; } mine.rev = o.rev; mine.tip = o.tip; mine.touched = true; mine.links = o.v.links; if (el.limit && o.v.slot === undefined && el.limit.value === '1500' && PAIRED(el.slot.value)) el.limit.value = 750; own(); $('#kept').hidden = false; }
  } catch { local.del(mine.slot); }
  count();
  if (!touchy.matches && !f.contains(document.activeElement)) (el.slot && !el.slot.value && must(el.slot) ? el.slot : el.text || el.title || el[0])?.focus({ preventScroll: true });
}
const must = x => x.required;
function values() { const f = $('#f'), o = {}; if (!f) return o; for (const el of f.elements) if (el.name) o[el.name] = el.value; return o; }
async function keepDraft(k) {
  clearTimeout(draftT); if (!form?.touched || !$('#f') || !k) return;
  const { slot, rev, tip, links } = form, box = await Core.sealJSON(k, { v: { ...values(), links }, rev, tip }, slot); local.set(slot, JSON.stringify(box));
}
const flushDraft = () => keepDraft(key);
function keepQuick(k) { // 이 탭에서 고친 칸만 바꾼다. 다른 탭이 남긴 글은 그대로 둔다.
  clearTimeout(quickT); if (!k || !S.jotted.size) return quickLine; const mine = [...S.jotted].map(q => [q, S.quick[q] || '']);
  return quickLine = quickLine.then(async () => {
    const box = local.get(QUICK); let q = {}; if (box) try { q = await Core.openJSON(k, JSON.parse(box), QUICK); } catch {}
    for (const [n, t] of mine) if (t.trim()) q[n] = t; else delete q[n];
    if (Object.keys(q).length) local.set(QUICK, JSON.stringify(await Core.sealJSON(k, q, QUICK))); else local.del(QUICK);
  }).catch(() => {});
}
addEventListener('visibilitychange', () => { if (document.hidden && key && !busy) { flushDraft(); keepQuick(key); } });
async function save() {
  if (busy) return; busy = true; const F = form, v = values(), b = $('#f button.main'); b.disabled = true; b.textContent = '저장하는 중…'; clearTimeout(draftT);
  const box = $('#f'), spot = document.activeElement; box.inert = true; // 저장하는 동안 이어 쓴 글이 버려지지 않게 잠시 막는다.
  const again = () => { busy = false; box.inert = false; if (box.contains(spot)) spot.focus({ preventScroll: true }); if (b.isConnected) { b.disabled = false; b.innerHTML = saveName(F.mode); } };
  try {
    await flushDraft(); let id = F.id; // 저장이 끝나기 전에 창이 닫혀도 글이 남게 한다.
    if ('slot' in v) { if (v.slot && v.slot !== '-') { const [t, n] = v.slot.split('|'); v.term = Subjects.label(t); v.subject = n; } else if (!v.slot) v.subject = ''; delete v.slot; }
    if (F.mode === 'revise') {
      const tip = latest(id);
      if (v.text === tip.text) { again(); return toast('바뀐 내용이 없습니다.'); }
      if (tip.id !== F.tip && !await ask('쓰는 동안 다른 기기에서 새 버전이 저장되었습니다. 이 글을 그 뒤의 버전으로 저장할까요? 두 버전 모두 남습니다.', '저장')) return again();
      await put('versions', crypto.randomUUID(), { draft: id, text: v.text, who: v.who, why: v.why.trim(), at: Math.max(Date.now(), tip.at + 1) });
      Object.assign(st(id), { L: null, R: null, side: false, pane: 'L', tab: 't1', join: false, base: 'prev' });
      clearDraft(F); await change(S.entries.get(id), {}).catch(() => {});
    } else {
      const old = id && S.entries.get(id), e = { ...(old ? strip(old) : { type: F.type, made: Date.now() }) };
      if (old) {
        const s = await call(() => db.doc('entries/' + id).get());
        const now = s.exists && await Core.openJSON(key, s.data(), 'entries/' + id);
        if (now && now.rev !== F.rev && !await ask('여는 동안 다른 기기에서 이 기록이 바뀌었습니다. 지금 화면의 내용으로 덮어쓸까요?', '덮어쓰기', true)) return again();
        if (now) Object.assign(e, now);
      }
      id ||= crypto.randomUUID();
      const { text, who, why: memo, ...rest } = v; Object.assign(e, rest);
      if (e.title != null) e.title = e.title.trim();
      if (F.type === 'draft') { e.limit = +v.limit; e.own = true; e.links = F.links || e.links || []; if (!old) await put('versions', id, { draft: id, text, who, why: memo.trim(), at: Date.now() }); }
      if (F.type === 'note') e.text = text;
      await put('entries', id, { ...e, rev: crypto.randomUUID(), edited: Date.now() });
      clearDraft(F);
      const to = !old && F.pre.link && live([F.pre.link])[0]; if (to) await change(to, o => ({ links: [...new Set([...(o.links || []), id])] }));
    }
    busy = false; if (form !== F) return;
    form = null; toast('저장했습니다.');
    if (F.type === 'note' && !F.id) go(v.draft ? 'draft-' + v.draft : v.activity ? 'activity-' + v.activity : 'notes'); else go(F.pre.link ? 'draft-' + F.pre.link : F.type + '-' + id);
  } catch (e) { again(); F.touched = true; flushDraft(); toast(why(e)); }
}
const clearDraft = F => { F.touched = false; local.del(F.slot); };

/* ---------- 문서 ---------- */
const ext = n => (n.match(/\.([^.]+)$/) || ['', ''])[1].toLowerCase();
const PICS = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };
const canView = f => ext(f.name) in PICS || ['pdf', 'txt', 'md', 'csv', 'docx', 'hwpx', 'pptx'].includes(ext(f.name));
async function shrink(file) {
  if (!['jpg', 'jpeg', 'png', 'webp'].includes(ext(file.name)) || file.size < 1.5 * 2 ** 20) return file;
  try {
    const im = await createImageBitmap(file), r = Math.min(1, 2400 / Math.max(im.width, im.height)), c = document.createElement('canvas');
    c.width = im.width * r; c.height = im.height * r; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .88));
    return b && b.size < file.size ? new File([b], file.name.replace(/\.[^.]+$/, '') + '.jpg') : file;
  } catch { return file; }
}
async function upload(parent, list) {
  if (busy) return toast('앞선 저장이 끝난 뒤 추가하세요.');
  busy = true; let ok = 0, note = '';
  for (const orig of list) {
    const file = await shrink(orig);
    if (!file.size) { note = `${orig.name}: 빈 파일입니다.`; continue; }
    if (file.size > MAXFILE) { note = `${orig.name}: 10MB를 넘습니다. 드라이브에 올리고 관련 링크로 남기세요.`; continue; }
    if (used() + file.size * 1.35 > ROOM) { note = '저장 공간이 부족합니다. 관리에서 사용량을 확인하세요.'; break; }
    const id = crypto.randomUUID(), u8 = new Uint8Array(await file.arrayBuffer()), n = Math.ceil(u8.length / PIECE); let done = 0;
    try {
      for (; done < n; done++) {
        toast(`${file.name} 저장 중 ${Math.round(done / n * 100)}%`);
        const p = `chunks/${id}.${done}`, box = await Core.seal(key, u8.subarray(done * PIECE, (done + 1) * PIECE), p);
        await call(() => db.doc(p).set(box));
      }
      await put('files', id, { parent, name: file.name, size: u8.length, n, at: Date.now() }); ok++;
    } catch (e) { note = why(e); for (let i = 0; i <= done && i < n; i++) await db.doc(`chunks/${id}.${i}`).delete().catch(() => {}); break; }
  }
  busy = false; touch(); toast(note || `문서 ${ok}개를 저장했습니다.`);
}
const used = () => [...S.files.values()].reduce((a, f) => a + f.size * 1.35, 0) + (S.entries.size + S.versions.size) * 4000;
async function load(f) {
  const out = new Uint8Array(f.size); let at = 0;
  for (let i = 0; i < f.n; i++) {
    const p = `chunks/${f.id}.${i}`, s = await call(() => db.doc(p).get());
    if (!s.exists) throw say(`${f.name}의 일부를 찾지 못했습니다.`);
    const b = await Core.open(key, s.data(), p); out.set(b, at); at += b.length;
  }
  if (at !== f.size) throw say(`${f.name}이 손상되었습니다.`);
  return out;
}
async function killFile(f) { await call(() => db.doc('files/' + f.id).delete()); for (let i = 0; i < f.n; i++) await call(() => db.doc(`chunks/${f.id}.${i}`).delete()); }
let pdfReady;
function pdfLib() {
  return pdfReady ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/pdf.min.js'; s.onload = ok; s.onerror = no; document.head.append(s); }).then(async () => {
    const maps = await fetch('vendor/cmaps-ko.json').then(r => r.json()).catch(() => ({}));
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
    return class { async fetch({ name }) { if (!maps[name]) throw Error('cmap'); return { cMapData: Core.unb64(maps[name]), compressionType: 1 }; } };
  }).catch(e => { pdfReady = null; throw e; });
}
async function see(f) {
  let url, pdf, gone = false;
  modal('big', `<div class="viewbar"><h2>${esc(f.name)}</h2><button data-x="0">닫기</button></div><div id="view"><p>문서를 여는 중입니다.</p></div>`, null, () => { gone = true; if (url) URL.revokeObjectURL(url); pdf?.destroy(); });
  const box = $('#view');
  try {
    const u8 = await load(f), x = ext(f.name); if (gone) return;
    if (PICS[x]) { url = URL.createObjectURL(new Blob([u8], { type: PICS[x] })); const im = new Image(); im.alt = f.name; im.src = url; box.replaceChildren(im); }
    else if (x === 'pdf') {
      const CMapReaderFactory = await pdfLib(); if (gone) return;
      pdf = pdfjsLib.getDocument({ data: u8, isEvalSupported: false, CMapReaderFactory, useWorkerFetch: false }); const doc = await pdf.promise; box.innerHTML = '';
      for (let i = 1; i <= doc.numPages && !gone; i++) {
        const p = await doc.getPage(i), w = Math.min(box.clientWidth, 960), v1 = p.getViewport({ scale: 1 }), v = p.getViewport({ scale: w / v1.width * Math.min(2, devicePixelRatio || 1) });
        const c = document.createElement('canvas'); c.width = v.width; c.height = v.height; c.style.width = w + 'px'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `${i}쪽`); box.append(c);
        const look = new Promise(r => { const seen = new IntersectionObserver(a => { if (a.some(q => q.isIntersecting)) { seen.disconnect(); r(); } }, { root: dlg, rootMargin: '1200px' }); seen.observe(c); dlg.addEventListener('close', r, { once: true }); });
        await look; if (!gone) await p.render({ canvasContext: c.getContext('2d'), viewport: v }).promise;
      }
    } else {
      const t = ['txt', 'md', 'csv'].includes(x) ? plain(u8) : await Core.officeText(u8, x); if (gone) return;
      box.innerHTML = `${['docx', 'hwpx', 'pptx'].includes(x) ? '<p class="meta">글자만 뽑아 보여 줍니다. 그림과 서식은 내려받아 확인하세요.</p>' : ''}<div class="prose"></div>`; box.querySelector('.prose').textContent = t.trim() || '글자를 찾지 못했습니다.';
    }
  } catch (e) { if (!gone) box.innerHTML = `<p class="err">${esc(e?.show || (e?.code ? why(e) : '이 문서를 열지 못했습니다. 내려받아 확인하세요.'))}</p>`; }
}
function plain(u8) { try { return new TextDecoder('utf-8', { fatal: true }).decode(u8); } catch { return new TextDecoder('euc-kr').decode(u8); } }
const OKEXT = 'gif png jpg jpeg webp mp4 webm txt json md docx pptx epub csv ttf html svg pdf xlsx zip ics mp3 m4a tif tiff psd ai'.split(' ');
async function handOver(filename, data) {
  if (!saver) return toast('이 화면에서는 내려받을 수 없습니다. 브라우저에서 claude.ai로 열어 주세요.');
  try { await saver.save({ filename, data }); toast('파일을 내보냈습니다.'); }
  catch (e) { if (e?.code !== 'declined') toast(e?.code === 'rate_limited' ? '잠시 뒤 다시 내려받으세요.' : '이 화면에서는 파일을 저장하지 못했습니다. 컴퓨터 브라우저에서 시도하세요.'); }
}

/* ---------- 관리 ---------- */
function manage() {
  const bin = [...S.entries.values()].filter(e => e.trash), u = used(), bad = (S.bad_entries || 0) + (S.bad_versions || 0) + (S.bad_files || 0);
  draw(`<div class="top rise"><h1>관리</h1></div>${bad ? `<p class="err">열지 못한 기록이 ${bad}개 있습니다. 지우지 않고 그대로 두었습니다.</p>` : ''}
<div class="cards"><section class="panel sec rise"><h2>저장 공간</h2><p>약 ${size(u)} / 100MB 사용</p><span class="meter"><i style="width:${Math.min(100, u / ROOM * 100)}%"></i></span><p class="meta">암호화하면 원본보다 약 1.35배 커집니다.</p></section>
<section class="panel sec rise" style="--i:1"><h2>백업</h2><p>모든 글, 수정 기록, 문서를 zip 하나로 내려받습니다. 백업 파일은 암호화되지 않으니 안전한 곳에 두세요.</p><div><button class="main" data-do="backup">전체 백업 내려받기</button></div></section></div>
<section class="panel sec rise" style="--i:2"><h2>비밀번호와 복구 코드</h2><p>비밀번호를 바꾸면 모든 기기에 적용됩니다. 이미 열려 있는 기기는 잠글 때까지 열려 있습니다.</p>
<form class="fields flat" id="pwf"><div class="cols"><label><span>지금 비밀번호</span><input type="password" name="o" autocomplete="current-password" required></label><label><span>새 비밀번호</span><input type="password" name="a" autocomplete="new-password"></label><label><span>새 비밀번호 확인</span><input type="password" name="b" autocomplete="new-password"></label></div><p class="err" role="alert"></p><div class="row"><button class="main" value="pw">비밀번호 바꾸기</button><button value="rec">복구 코드 새로 받기</button></div></form></section>
<section class="panel sec rise" style="--i:3"><h2>휴지통</h2>${bin.length ? `<ul class="files">${bin.map(e => `<li><div><span class="tag">${NAME[e.type]}</span> ${esc(e.title || e.text?.slice(0, 40))}</div><button data-do="back" data-id="${esc(e.id)}">되살리기</button><button class="warn" data-do="purge" data-id="${esc(e.id)}">영구 삭제</button></li>`).join('')}</ul>` : '<p class="meta">비어 있습니다.</p>'}</section>`);
  $('#pwf').onsubmit = async ev => {
    ev.preventDefault(); const f = ev.target.elements, err = main.querySelector('#pwf .err'), rec = ev.submitter?.value === 'rec'; err.textContent = '';
    if (busy) return; busy = true;
    try {
      if (!rec) checkPw(f.a.value, f.b.value);
      const v = await readVault(); let raw; try { raw = await Core.unwrap(v.pw, f.o.value, 'pw'); } catch { throw say('지금 비밀번호가 맞지 않습니다.'); }
      if (rec) {
        const code = Core.recoveryCode(), w = await Core.wrap(raw, Core.cleanCode(code), 'rec'); await call(() => db.doc('meta/vault').update({ rec: w }));
        modal('ask', `<h2>새 복구 코드</h2><p>이전 코드는 이제 쓸 수 없습니다. 이 창을 닫으면 다시 볼 수 없습니다.</p><p class="code">${code}</p><div class="row"><button class="main" data-x="1">적어 두었습니다</button></div>`);
      } else { const w = await Core.wrap(raw, f.a.value, 'pw'); await call(() => db.doc('meta/vault').update({ pw: w })); toast('비밀번호를 바꿨습니다.'); }
      raw.fill(0); ev.target.reset();
    } catch (x) { err.textContent = why(x); }
    busy = false;
  };
}
async function backup() {
  const out = [], md = ['# 세특 기록장 백업', when(Date.now()), ''], every = t => [...S.entries.values()].filter(e => e.type === t), title = id => S.entries.get(id)?.title || '';
  out.push(['기록.json', JSON.stringify({ version: 1, entries: [...S.entries.values()], versions: [...S.versions.values()], files: [...S.files.values()] }, null, 1)]);
  md.push('## 세특 작성안', ''); for (const e of every('draft')) { md.push(`### ${e.subject} / ${e.title} (${e.term})`, '', '근거 활동: ' + ((e.links || []).map(title).filter(Boolean).join(', ') || '없음'), ''); versOf(e.id).forEach((v, i) => md.push(`#### ${i ? i + '차 수정' : '원본'}${e.final === v.id ? ' (최종본)' : ''}, ${when(v.at)}, ${v.who}, ${Core.bytes(v.text)}바이트`, '', v.why ? '메모: ' + v.why + '\n' : '', v.text, '')); }
  md.push('## 활동', ''); for (const e of every('activity')) md.push(`### ${e.title} (${e.date}, ${e.kind}, ${e.state})`, '', ...[['한 일', e.did], ['내 역할', e.role], ['알게 된 점과 한계', e.learned], ['이어 갈 것', e.next], ['링크', e.urls]].filter(x => x[1]).map(x => `**${x[0]}**\n\n${x[1]}\n`));
  md.push('## 느낌과 생각', ''); for (const e of every('note')) md.push(`### ${e.date}, ${e.kind}${[title(e.draft), title(e.activity)].filter(Boolean).map(t => ', ' + t).join('')}`, '', e.text, '');
  out.push(['읽기용.md', md.join('\n')]);
  const names = new Set(), miss = [];
  let i = 0; for (const f of S.files.values()) { toast(`문서 모으는 중 ${++i} / ${S.files.size}`); let n = f.name.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_'), k = 1; while (names.has(n)) n = `(${++k}) ` + f.name.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_'); names.add(n); try { out.push(['문서/' + n, await load(f)]); } catch { miss.push(f.name); } }
  if (miss.length) { out.push(['빠진 문서.txt', miss.join('\n')]); await ask(`문서 ${miss.length}개를 읽지 못해 백업에서 빠집니다. 목록을 zip 안에 적어 둡니다.`, '계속'); }
  await handOver(`세특기록장-${today()}.zip`, Core.zip(out));
}


/* ---------- 창: 검색, 과목 편집, 활동 연결 ---------- */
function palette() {
  modal('find', '<input type="search" id="q" placeholder="세특, 모든 버전, 활동, 느낌, 문서 이름 검색" aria-label="전체 검색" autocomplete="off"><ul id="hits"></ul>', (x) => { dlg.close(); go(x); });
  const q = $('#q'), hits = $('#hits'), KIND = { draft: 0, activity: 1, note: 2 }; let at = 0;
  const show = () => {
    const w = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean), out = [];
    if (w.length) for (const e of S.entries.values()) {
      if (e.trash || !NAME[e.type]) continue;
      const vs = e.type === 'draft' ? versOf(e.id).reverse() : [], text = [e.title, e.subject, e.term, e.kind, e.did, e.role, e.learned, e.next, e.text, ...vs.flatMap(v => [v.text, v.why]), ...filesOf(e.id).map(f => f.name)].filter(Boolean).join('\n'), low = text.toLowerCase();
      if (!w.every(x => low.includes(x))) continue;
      const i = low.indexOf(w[0]), a = Math.max(0, i - 24); out.push({ e, bit: (a ? '…' : '') + text.slice(a, i + 90).replace(/\n/g, ' ') });
    }
    out.sort((a, b) => KIND[a.e.type] - KIND[b.e.type] || b.e.edited - a.e.edited); at = 0;
    hits.innerHTML = out.slice(0, 40).map(({ e, bit }, i) => `<li><button data-x="${e.type}-${esc(e.id)}" ${i ? '' : 'class="sel"'}><b>${esc(e.title || e.kind)}</b> <span class="tag">${NAME[e.type]}</span><span class="meta">${esc(bit)}</span></button></li>`).join('') || (w.length ? '<li class="meta">찾은 기록이 없습니다.</li>' : '');
  };
  dlg.oninput = show;
  dlg.onkeydown = e => {
    const b = [...hits.querySelectorAll('button')]; if (e.isComposing) return;
    if (e.key === 'Escape') { e.preventDefault(); return dlg.close(); } if (!b.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); b[at].classList.remove('sel'); at = (at + (e.key === 'ArrowDown' ? 1 : b.length - 1)) % b.length; b[at].classList.add('sel'); b[at].scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Enter' && e.target === q) { e.preventDefault(); b[at].click(); }
  };
}
function subjectsDialog() {
  const g = S.grade, saved = S.entries.get('pref-subjects')?.terms, now = {}; let t = `${g}-1`;
  for (const x of [`${g}-1`, `${g}-2`]) now[x] = [...Subjects.list(x, saved, MINE.picks)];
  const first = JSON.stringify(now);
  const show = () => {
    const y = dlg.querySelector('.pool')?.scrollTop || 0, off = Subjects.pool(t).filter(n => !now[t].includes(n)), chip = (n, on) => `<button class="chip" data-x="${on ? 'del' : 'add'}" data-n="${esc(n)}" aria-pressed="${on}">${esc(n)}${ic(on ? 'x' : 'plus')}</button>`;
    dlg.innerHTML = `<h2>${g}학년 과목 편집</h2><div>${seg('subt', '학기', [[`${g}-1`, '1학기'], [`${g}-2`, '2학기']], t, 'none').replace(/data-do="none" data-k/g, 'data-x="term" data-n')}</div>
<h3>듣는 과목 <small>${now[t].length}</small></h3><div class="chips">${now[t].map(n => chip(n, true)).join('') || '<span class="meta">아직 없습니다.</span>'}</div>
<h3>편제표에서 고르기</h3><div class="chips pool">${off.map(n => chip(n, false)).join('')}</div>
<form class="row addrow"><input name="n" maxlength="40" placeholder="목록에 없는 과목 이름" aria-label="과목 이름"><button>추가</button></form>
<p class="meta">과목을 빼도 써 둔 작성안은 지워지지 않고 ‘편제표에 없는 과목’에 모입니다.</p><div class="row"><button data-x="no">취소</button><button class="main" data-x="yes">저장</button></div>`;
    lenses(dlg); dlg.querySelector('.pool').scrollTop = y;
    dlg.querySelector('form').onsubmit = e => { e.preventDefault(); const n = e.target.n.value.replace(/\|/g, '').trim(); if (n && !now[t].includes(n)) { now[t].push(n); show(); dlg.querySelector('[name=n]').focus(); } };
  };
  modal('subs', '', async (x, b) => {
    const n = b.dataset.n;
    if (x === 'term') { t = n; show(); dlg.querySelector('[aria-pressed=true]').focus(); }
    else if (x === 'del') { now[t] = now[t].filter(y => y !== n); show(); }
    else if (x === 'add') { now[t].push(n); show(); }
    else if (x === 'no' || JSON.stringify(now) === first) dlg.close();
    else { b.disabled = true; try { await savePref('pref-subjects', o => { const terms = { ...o.terms }; for (const k in now) { const a = JSON.parse(first)[k], cut = a.filter(z => !now[k].includes(z)), add = now[k].filter(z => !a.includes(z)); if (cut.length || add.length) terms[k] = [...new Set([...Subjects.list(k, o.terms, MINE.picks).filter(z => !cut.includes(z)), ...add])]; } return { terms }; }); dlg.close(); toast('과목을 저장했습니다.'); } catch (e) { b.disabled = false; toast(why(e)); } }
  });
  show();
}
function linksDialog() {
  const e = S.entries.get(view.id), on = new Set(e.links || []);
  modal('links', `<h2>활동 연결</h2><div class="picks">${all('activity').sort((a, b) => (b.date || '').localeCompare(a.date || '')).map(a => `<label class="check"><input type="checkbox" value="${esc(a.id)}" ${on.has(a.id) ? 'checked' : ''}><span>${esc(a.title)} <small>${esc([a.subject, day(a.date)].filter(Boolean).join(', '))}</small></span></label>`).join('')}</div><div class="row"><button data-x="no">취소</button><button class="main" data-x="yes">저장</button></div>`, async (x, b) => {
    if (x === 'no') return dlg.close();
    b.disabled = true; const c = [...dlg.querySelectorAll('input')];
    try { const add = c.filter(n => n.checked && !on.has(n.value)).map(n => n.value), cut = c.filter(n => !n.checked && on.has(n.value)).map(n => n.value); if (add.length || cut.length) await change(e, o => ({ links: [...new Set([...(o.links || []).filter(i => !cut.includes(i)), ...add])] })); dlg.close(); toast('연결을 저장했습니다.'); } catch (z) { b.disabled = false; toast(why(z)); }
  });
}

/* ---------- 버튼 ---------- */
const here = () => view.id && S.entries.get(view.id);
function pre(type) { // 보던 세특·활동에서 새로 만들면 과목과 연결을 이어받는다.
  const e = here(); if (!e) return {};
  if (type === 'note') return e.type === 'note' ? {} : { [e.type]: e.id };
  if (e.type === 'draft') return { subject: e.subject, term: e.term, ...(type === 'activity' ? { link: e.id } : {}) };
  return {};
}
const step = k => { const e = here(), { s, vs, l, r } = board(e), R = s.side && s.pane === 'R', i = R ? r : l, j = Math.max(0, Math.min(vs.length - 1, k(i, vs.length))); if (j !== i) toVer(vs[j].id); };
function toVer(id) {
  const { s, vs, l, r } = board(here()), R = s.side && s.pane === 'R', to = vs.findIndex(v => v.id === id); if (to < 0) return;
  fx = to > (R ? r : l) ? 'next' : to < (R ? r : l) ? 'prev' : ''; s[R ? 'R' : 'L'] = to === vs.length - 1 && !s.side ? null : id; item();
}
const bring = q => { const j = main.querySelector(q); if (j && j.getBoundingClientRect().top > innerHeight * .55) j.scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' }); };
function beside(id) { // 옆에 띄우기: 앞선 버전을 왼쪽에 두고, 새로 띄운 쪽을 고른 상태로 둔다.
  const { s, vs, l, r } = board(here()); if (vs.length < 2) return toast('버전이 두 개 이상일 때 비교할 수 있습니다.');
  const keep = s.side ? (s.pane === 'L' ? r : l) : l; let to = vs.findIndex(v => v.id === id); if (to < 0) to = keep ? keep - 1 : 1;
  if (to === keep) to = keep ? keep - 1 : 1;
  const [a, b] = [keep, to].sort((x, y) => x - y); Object.assign(s, { side: true, L: vs[a].id, R: vs[b].id, pane: to === a ? 'L' : 'R', join: false }); if (s.base === 'none') s.base = 'prev'; fx = to === a ? 'prev' : 'next'; item(); bring('.tools2');
}
const acts = {
  new: b => openForm('info', b.dataset.type, null, b.dataset.slot ? { slot: b.dataset.slot } : pre(b.dataset.type)),
  up: () => go(view.tab), subs: subjectsDialog, links: linksDialog,
  grade(b) { S.grade = +b.dataset.k; enter1 = true; main.dataset.dir = 'in'; home(); lenses(main); },
  kind(b) { S.kind = b.dataset.k; paint(false, true); },
  tab(b) { const s = st(view.id); if (s.tab !== b.dataset.k) { s.tab = b.dataset.k; fx = 'tab'; item(); } },
  base(b) { st(view.id).base = b.dataset.k; item(); },
  mark() { const s = st(view.id); s.base = s.side ? s.base === 'none' ? 'prev' : 'none' : { prev: 'first', first: 'none', none: 'prev' }[s.base]; item(); },
  join() { const s = st(view.id); s.join = !(s.join && s.tab === 't1'); s.tab = 't1'; fx = 'tab'; item(); bring('.join'); },
  flip(b) { const s = st(view.id); if (s.pane !== b.dataset.k) { s.pane = b.dataset.k; fx = s.pane === 'R' ? 'next' : 'prev'; item(); } },
  beside: b => beside(b.dataset.id),
  side() { const { s, vs, l, r } = board(here()); if (!s.side) return beside(); const k = s.pane === 'R' ? r : l; Object.assign(s, { side: false, pane: 'L', L: k === vs.length - 1 ? null : vs[k].id, R: null }); if (s.base === 'none') s.base = 'prev'; fx = 'prev'; item(); },
  swap() { const s = st(view.id); [s.L, s.R] = [s.R, s.L]; s.pane = s.pane === 'L' ? 'R' : 'L'; item(); },
  ver: b => toVer(b.dataset.id),
  async tie(b) { const e = here(); await change(e, o => ({ links: [...new Set([...(o.links || []), b.dataset.id])] })); toast('활동을 연결했습니다.'); },
  async jot(b) {
    const e = here(), k = b.dataset.k, q = e.id + '|' + k, raw = S.quick[q] || '', text = raw.trim(); if (!text) return;
    await put('entries', crypto.randomUUID(), { type: 'note', kind: k, date: today(), text, draft: '', activity: '', [b.dataset.by]: e.id, made: Date.now(), rev: crypto.randomUUID(), edited: Date.now() });
    if (composing) await new Promise(r => addEventListener('compositionend', () => setTimeout(r), { once: true })); // 조합 중인 글자를 건드리지 않는다.
    if (!key) return; const rest = S.quick[q] || ''; S.quick[q] = rest === raw ? '' : rest.startsWith(raw) ? rest.slice(raw.length).trimStart() : rest; S.jotted.add(q); keepQuick(key);
    const t = main.querySelector(`[data-quick="${CSS.escape(q)}"]`), a = document.activeElement;
    if (t) { t.value = S.quick[q]; t.parentNode.querySelector('button').disabled = !t.value.trim(); if (touchy.matches) { if (a === t && !t.value) t.blur(); } else if (!main.contains(a) || a === b) t.focus({ preventScroll: true }); }
    toast(`‘${k}’에 남겼습니다.`); paint(false, true);
  },
  edit: () => openForm('info', view.type, here()),
  revise: () => openForm('revise', 'draft', here()),
  async cancel() { if (!form || busy) return; if (form.touched && !await ask('저장하지 않은 내용을 버릴까요?', '버리기', true)) return; clearTimeout(draftT); clearDraft(form); form = null; main.dataset.dir = 'back'; paint(true); scrollTo(0, 0); },
  fresh() { const F = form; clearTimeout(draftT); clearDraft(F); form = null; openForm(F.mode, F.type, F.id && S.entries.get(F.id), F.pre); },
  async copy() { const { s, vs, l, r } = board(here()), v = vs[s.side && s.pane === 'R' ? r : l]; try { await navigator.clipboard.writeText(v.text); toast('본문을 복사했습니다.'); } catch { toast('복사하지 못했습니다. 본문을 길게 눌러 복사하세요.'); } },
  async final() { const { s, vs, l, r } = board(here()); await change(here(), { final: vs[s.side && s.pane === 'R' ? r : l].id }); toast('최종본으로 표시했습니다.'); },
  unfinal: () => change(here(), { final: null }),
  async restore() {
    const id = view.id, { s, vs, l, r } = board(here()), i = s.side && s.pane === 'R' ? r : l, v = vs[i], name = nameV(i);
    if (!await ask(`${name}의 글을 새 버전으로 저장할까요? 지금까지의 버전은 모두 남습니다.`, '되돌리기')) return;
    await put('versions', crypto.randomUUID(), { draft: id, text: v.text, who: WHO[0], why: `${name}으로 되돌림`, at: Math.max(Date.now(), vs.at(-1).at + 1) }); Object.assign(st(id), { L: null, R: null, side: false, pane: 'L' }); toast('되돌린 글을 새 버전으로 저장했습니다.'); if (view.id === id && !form) item();
  },
  async trash() { const e = here(); if (!await ask('휴지통으로 옮길까요? 관리에서 되살릴 수 있습니다.', '옮기기', true)) return; await change(e, { trash: Date.now() }); toast('휴지통으로 옮겼습니다.'); go(TAB[e.type]); },
  back: async b => { await change(S.entries.get(b.dataset.id), { trash: null }); b.blur(); toast('되살렸습니다.'); paint(true); },
  async purge(b) {
    const e = S.entries.get(b.dataset.id), fs = filesOf(e.id), vs = versOf(e.id); if (!await ask(`영구 삭제하면 되살릴 수 없습니다.${vs.length ? ` 수정 기록 ${vs.length}개` : ''}${fs.length ? ` 문서 ${fs.length}개` : ''}${vs.length || fs.length ? '도 함께 지워집니다.' : ''}`, '영구 삭제', true)) return;
    for (const f of fs) await killFile(f); for (const v of vs) await call(() => db.doc('versions/' + v.id).delete()); await call(() => db.doc('entries/' + e.id).delete()); toast('영구 삭제했습니다.'); paint(true);
  },
  pickfile() { upTo = view.id; $('#up').click(); },
  see: b => see(S.files.get(b.dataset.id)),
  async get(b) { const f = S.files.get(b.dataset.id); toast('문서를 불러오는 중입니다.'); const u8 = await load(f); OKEXT.includes(ext(f.name)) ? await handOver(f.name, u8) : await handOver(f.name + '.zip', Core.zip([[f.name, u8]])); },
  async rmfile(b) { const f = S.files.get(b.dataset.id); if (await ask(`${f.name}을 지울까요? 문서는 휴지통에 남지 않습니다.`, '지우기', true)) { await killFile(f); toast('문서를 지웠습니다.'); } },
  backup
};
const HEAVY = ['final', 'unfinal', 'restore', 'trash', 'back', 'purge', 'get', 'rmfile', 'backup', 'tie', 'jot'];
main.onclick = async e => {
  const b = e.target.closest('[data-do]');
  if (!b) { const p = e.target.closest('[data-pane]'); if (p && view.id && !e.target.closest('select') && st(view.id).pane !== p.dataset.pane && !String(getSelection())) { st(view.id).pane = p.dataset.pane; item(); } return; }
  if (b.disabled) return;
  const k = b.dataset.do, heavy = HEAVY.includes(k);
  if (heavy && busy) return toast('앞선 작업이 끝난 뒤 다시 누르세요.');
  if (heavy) { busy = true; b.disabled = true; }
  try { await acts[k](b); } catch (x) { toast(why(x)); }
  if (heavy) { busy = false; if (b.isConnected) b.disabled = false; }
};
main.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.side) { const s = st(view.id); s[t.dataset.side] = t.value; s.pane = t.dataset.side; item(); main.querySelector(`[data-side=${s.pane}]`)?.focus({ preventScroll: true }); }
});
let upTo = ''; $('#up').onchange = e => { const t = e.target, to = upTo || view.id; upTo = ''; if (key && to) upload(to, [...t.files]); t.value = ''; };
main.addEventListener('input', e => { const t = e.target, q = t.dataset.quick; if (!q) return; S.quick[q] = t.value; S.jotted.add(q); t.parentNode.querySelector('button').disabled = !t.value.trim(); clearTimeout(quickT); quickT = setTimeout(() => keepQuick(key), 400); });
main.addEventListener('focusout', e => { if (e.target.dataset?.quick) setTimeout(() => { if (S.stale && !busy) paint(); }, 400); });
main.ondragover = e => { const d = e.target.closest('[data-drop]'); if (d) { e.preventDefault(); d.classList.add('over'); } };
main.ondragleave = e => e.target.closest('[data-drop]')?.classList.remove('over');
main.ondrop = e => { const d = e.target.closest('[data-drop]'); if (d) { e.preventDefault(); d.classList.remove('over'); upload(d.dataset.drop, [...e.dataTransfer.files]); } };

/* ---------- 단축키 ---------- */
const hit = q => { const b = main.querySelector(q); if (b && !b.disabled) b.click(); };
function move(dx, dy) {
  const l = [...main.querySelectorAll('[data-pick]')], a = document.activeElement; if (!l.length) return;
  if (!l.includes(a)) return l[0].focus();
  const c = r => [r.left + r.width / 2, r.top + r.height / 2], [x, y] = c(a.getBoundingClientRect()); let best, d0 = 1e9;
  for (const n of l) { if (n === a) continue; const [u, v] = c(n.getBoundingClientRect()), along = dx ? (u - x) * dx : (v - y) * dy, off = Math.abs(dx ? v - y : u - x); if (along > 8 && along + off * 3 < d0) { d0 = along + off * 3; best = n; } }
  best?.focus({ preventScroll: true }); best?.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' });
}
const tab = k => hit(`[data-do=tab][data-k=${k}]`);
const CMD = {
  goDrafts: () => go('drafts'), goActs: () => go('activities'), goNotes: () => go('notes'), goManage: () => go('manage'), find: palette,
  newDraft: () => openForm('info', 'draft', null, pre('draft')), newAct: () => openForm('info', 'activity', null, pre('activity')), newNote: () => openForm('info', 'note', null, pre('note')),
  back() { if (form) hit('[data-do=cancel]'); else if (document.activeElement?.dataset.quick) document.activeElement.blur(); else if (view.id) go(view.tab); },
  keys: () => Keys.dialog(dlg, d => { if (!Object.keys(d).length) return useKeys(); tips(); paint(); savePref('pref-keys', o => { const k = { ...o.keys, ...d }; for (const i in d) if (d[i] === Keys.DEF[i][2]) delete k[i]; return { keys: k }; }).then(() => toast('단축키를 저장했습니다.'), e => toast(why(e))); }),
  lock: () => busy ? toast('저장이 끝난 뒤 잠글 수 있습니다.') : lock(),
  up: () => move(0, -1), down: () => move(0, 1), left: () => move(-1, 0), right: () => move(1, 0),
  g1: () => hit('[data-do=grade][data-k="1"]'), g2: () => hit('[data-do=grade][data-k="2"]'), g3: () => hit('[data-do=grade][data-k="3"]'), subs: subjectsDialog,
  edit: () => hit('[data-do=edit]'), trash: () => hit('[data-do=trash]'), upload() { if (view.type === 'draft') tab('t4'); const e = here(); if (e && !e.trash && e.type !== 'note') acts.pickfile(); },
  revise: () => hit('[data-do=revise]'), t1: () => tab('t1'), t2: () => tab('t2'), t3: () => tab('t3'), t4: () => tab('t4'),
  older: () => text() && step(i => i - 1), newer: () => text() && step(i => i + 1), first: () => text() && step(() => 0), last: () => text() && step((i, n) => n - 1),
  side: () => text() && acts.side(), pane() { const s = st(view.id); if (text() && s.side) { s.pane = s.pane === 'L' ? 'R' : 'L'; item(); } }, swap: () => hit('[data-do=swap]'), mark: () => text() && acts.mark(),
  half: () => hit('[data-half]:not(.on)'), join: () => hit('.pairbar [data-do=join]'),
  copy: () => hit('[data-do=copy]'), final: () => hit('[data-do=final],[data-do=unfinal]'), restore: () => hit('[data-do=restore]'),
  save() { if (form) $('#f')?.requestSubmit(); else document.activeElement?.closest?.('.jot')?.querySelector('button').click(); }
};
// 글 칸이 아니면 글 칸으로 옮긴 뒤 동작한다.
const text = () => { const s = st(view.id); if (!versOf(view.id).length) return false; if (s.tab !== 't1' || s.join) { s.tab = 't1'; s.join = false; item(); } return true; };
addEventListener('compositionstart', () => composing = true); addEventListener('compositionend', () => composing = false);
addEventListener('keydown', e => {
  if (!key || dlg.open || e.defaultPrevented) return;
  if (e.isComposing) { if (Keys.combo(e) === Keys.get('save')) { e.preventDefault(); e.target.addEventListener('compositionend', () => setTimeout(CMD.save), { once: true }); } return; } // 한글 조합 중이면 글자를 끝낸 뒤 저장한다.
  const c = Keys.combo(e), t = e.target, typing = t.matches?.('input:not([type=checkbox]):not([type=file]),textarea,select'), write = form || typing; if (!c || write && !Keys.strong(c)) { if (busy && write) lateKey = performance.now(); return; }
  if (!Keys.strong(c) && performance.now() - lateKey < 800) { lateKey = performance.now(); return; } // 저장하는 동안 이어 친 글자가 단축키로 먹지 않게 한다.
  const id = Keys.find(c, [...(form || t.dataset?.quick ? ['form'] : []), ...(form ? [] : view.id ? ['item', ...(here()?.type === 'draft' ? ['draft'] : [])] : view.tab === 'manage' ? [] : ['list', ...(view.tab === 'drafts' ? ['grade'] : [])]), 'any']);
  if (!id) return; e.preventDefault(); if (e.repeat && !['up', 'down', 'left', 'right', 'older', 'newer'].includes(id)) return; touch(); CMD[id]();
});
$('.bar').onclick = e => { const b = e.target.closest('[data-cmd]'); if (b) CMD[b.dataset.cmd](); };
document.querySelectorAll('nav a,.logo').forEach(a => a.addEventListener('click', e => { if (a.hash === (location.hash || '#drafts')) { e.preventDefault(); route(); } }));
function tips() {
  for (const [k, l] of [['find', '전체 검색'], ['keys', '단축키 설정'], ['lock', '잠그기']]) { const b = $(`[data-cmd=${k}]`); b.title = l + Keys.tip(k); b.setAttribute('aria-label', l); }
  document.querySelectorAll('nav [data-tip]').forEach(a => a.title = a.textContent + Keys.tip(a.dataset.tip));
}
for (const k of ['find', 'keys', 'lock']) $(`[data-cmd=${k}]`).innerHTML = ic(k);
$('.logo').innerHTML = BRAND.replace(/<h1>.*$/, '');
start();
}
