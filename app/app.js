{
const $ = s => document.querySelector(s), main = $('#main'), dlg = $('#dlg'), door = $('#door');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const TERMS = ['1학년 1학기', '1학년 2학기', '2학년 1학기', '2학년 2학기', '3학년 1학기', '3학년 2학기'];
const KINDS = ['수업·교과 탐구', '수행평가', '동아리', '자율·자치', '진로', '독서', '봉사', '기타'];
const STATES = ['완료', '진행 중', '계획'], FEELS = ['느낌', '배운 점', '궁금한 점', '어려웠던 점', '다음에 할 일'];
const WHO = ['내가 직접', '선생님 의견 반영', 'AI 도움', '기타'];
const NAME = { draft: '세특', activity: '활동', note: '느낌' }, TAB = { draft: 'drafts', activity: 'activities', note: 'notes' };
const IDLE = 20 * 60e3, MAXFILE = 10 * 2 ** 20, PIECE = 180 * 1024, ROOM = 100 * 2 ** 20;

let db, saver, key = null, epoch = 0, stops = [], form = null, busy = false, idleT, draftT;
let S = blank();
function blank() { return { entries: new Map(), versions: new Map(), files: new Map(), ready: new Set(), bad: 0, q: '', term: '', kind: '', ver: {}, base: {} }; }

/* ---------- 작은 도구 ---------- */
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const when = t => new Date(t).toLocaleString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const day = s => { const [y, m, d] = String(s || '').split('-'); return d ? `${+y}. ${+m}. ${+d}.` : ''; };
const size = n => n > 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB';
let toastT;
function toast(s) { const t = $('#toast'); t.textContent = s; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 4500); }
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
function ask(text, yes, warn) {
  return new Promise(done => {
    dlg.className = '';
    dlg.innerHTML = `<p>${esc(text)}</p><div class="row"><button data-x="0">취소</button><button data-x="1" class="${warn ? 'warn' : 'main'}">${esc(yes)}</button></div>`;
    let ok = false;
    dlg.onclick = e => { const x = e.target.dataset?.x; if (x) { ok = x === '1'; dlg.close(); } };
    dlg.onclose = () => { dlg.onclick = dlg.onclose = null; done(ok); };
    dlg.showModal();
  });
}

/* ---------- 잠금 화면 ---------- */
function gate(html) { $('#app').hidden = true; $('#gate').hidden = false; door.innerHTML = '<h1>세특 기록장</h1>' + html; door.querySelector('input')?.focus(); }
const PW = '비밀번호는 10자 이상으로 정하세요. 짧은 단어 여러 개를 이으면 외우기 쉽습니다.';
function onForm(run) {
  const f = door.querySelector('form'), err = door.querySelector('.err'), b = f.querySelector('button.main'), label = b.textContent;
  f.onsubmit = async e => {
    e.preventDefault(); err.textContent = ''; b.disabled = true; b.textContent = '확인하는 중…';
    try { await run(f.elements); } catch (x) { err.textContent = why(x); }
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
  epoch++; S = blank(); door.innerHTML = '<h1>세특 기록장</h1>';
  $('#gate').hidden = true; $('#app').hidden = false; $('#sync').textContent = '불러오는 중';
  const mine = epoch;
  setTimeout(() => { if (mine === epoch && S.ready.size < 3) { S.slow = true; $('#sync').textContent = '연결 지연, 최신이 아닐 수 있음'; paint(); } }, 10000);
  for (const c of ['entries', 'versions', 'files']) stops.push(listen(c, mine));
  route(); touch();
}
async function lock(msg) {
  if (!key) return;
  const held = key; key = null; epoch++;
  if (form) await keepDraft(held);
  stops.forEach(f => f()); stops = []; form = null; busy = false; S = blank();
  main.innerHTML = ''; if (dlg.open) dlg.close(); dlg.innerHTML = '';
  unlockView(msg);
}
function touch() { clearTimeout(idleT); if (key) idleT = setTimeout(() => busy ? touch() : lock('20분 동안 쓰지 않아 잠갔습니다.'), IDLE); }
for (const t of ['pointerdown', 'keydown', 'scroll']) addEventListener(t, touch, { passive: true, capture: true });
$('#lock').onclick = () => busy ? toast('저장이 끝난 뒤 잠글 수 있습니다.') : lock();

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
      if (!snap.metadata.fromCache) S.ready.add(name);
      if (S.ready.size === 3) $('#sync').textContent = '동기화됨';
      paint();
    }).catch(() => {});
  }, e => { if (mine === epoch) { $('#sync').textContent = '동기화 멈춤'; toast(why(e)); } });
}
async function put(name, id, obj) {
  const box = await Core.sealJSON(key, obj, name + '/' + id);
  await call(() => db.doc(name + '/' + id).set(box));
}
const all = type => [...S.entries.values()].filter(e => e.type === type && !e.trash);
const versOf = id => [...S.versions.values()].filter(v => v.draft === id).sort((a, b) => a.at - b.at);
const filesOf = id => [...S.files.values()].filter(f => f.parent === id).sort((a, b) => a.at - b.at);
const strip = e => { const { id, ...r } = e; return r; };
const change = (e, more) => put('entries', e.id, { ...strip(e), ...more, rev: crypto.randomUUID(), edited: Date.now() });

/* ---------- 화면 이동과 그리기 ---------- */
let view = { tab: 'drafts' };
function route() {
  if (!key) return;
  const h = location.hash.slice(1), m = h.match(/^(draft|activity|note)-(.+)$/);
  if (form) { flushDraft(); form = null; }
  view = m ? { type: m[1], id: m[2], tab: TAB[m[1]] } : { tab: ['drafts', 'activities', 'notes', 'manage'].includes(h) ? h : 'drafts' };
  if (!m) { S.q = S.term = S.kind = ''; }
  paint(true); scrollTo(0, 0);
}
addEventListener('hashchange', route);
const go = h => { if (location.hash === '#' + h) route(); else location.hash = h; };
function paint(force) {
  if (!key) return;
  if (form && !force) return;
  document.querySelectorAll('nav a').forEach(a => a.hash === '#' + view.tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (view.id) return item();
  if (view.tab === 'manage') { if (force || !main.contains(document.activeElement)) manage(); return; }
  if (force || !$('#items')) listView(); else fillList();
}
const loading = () => S.ready.size < 3;
function listView() {
  const type = { drafts: 'draft', activities: 'activity', notes: 'note' }[view.tab];
  const t = { draft: ['세특 작성안', '새 작성안'], activity: ['활동', '새 활동'], note: ['느낌과 생각', '새 기록'] }[type];
  main.innerHTML = `<div class="top"><h1>${t[0]}</h1><button class="main" data-do="new" data-type="${type}">${t[1]}</button></div>
<div class="find"><input id="q" type="search" placeholder="제목, 내용, 과목 검색" aria-label="검색"><select id="fterm" aria-label="학기"><option value="">모든 학기</option>${opts(TERMS)}</select><select id="fkind" aria-label="분류"></select></div><div id="items"></div>`;
  $('#q').oninput = e => { S.q = e.target.value; fillList(); };
  $('#fterm').onchange = e => { S.term = e.target.value; fillList(); };
  $('#fkind').onchange = e => { S.kind = e.target.value; fillList(); };
  fillList();
}
const opts = (a, v) => a.map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('');
const latest = id => versOf(id).at(-1);
function fillList() {
  const type = { drafts: 'draft', activities: 'activity', notes: 'note' }[view.tab], every = all(type);
  const kindOf = e => type === 'draft' ? e.subject : e.kind, kinds = [...new Set(every.map(kindOf).filter(Boolean))].sort();
  const sel = $('#fkind'); if (document.activeElement !== sel) sel.innerHTML = `<option value="">${type === 'draft' ? '모든 과목' : '모든 분류'}</option>` + opts(kinds, S.kind);
  const q = S.q.trim().toLowerCase();
  const text = e => [e.title, e.subject, e.kind, e.did, e.role, e.learned, e.next, e.text, type === 'draft' ? versOf(e.id).map(v => v.text + ' ' + v.why).join(' ') : '', filesOf(e.id).map(f => f.name).join(' ')].join(' ').toLowerCase();
  const rows = every.filter(e => (!S.term || e.term === S.term) && (!S.kind || kindOf(e) === S.kind) && (!q || text(e).includes(q)))
    .sort((a, b) => type === 'draft' ? b.edited - a.edited : (b.date || '').localeCompare(a.date || '') || b.edited - a.edited);
  $('#items').innerHTML = rows.length ? `<ul class="list">${rows.map(row[type]).join('')}</ul>`
    : loading() && !every.length ? `<div class="empty"><p>${S.slow ? '아직 저장소에 닿지 못했습니다. 연결되면 자동으로 나타납니다.' : '기록을 불러오는 중입니다.'}</p></div>`
    : every.length ? '<div class="empty"><h2>조건에 맞는 기록이 없습니다</h2><p>검색어를 줄이거나 학기와 분류를 전체로 바꿔 보세요.</p></div>'
    : `<div class="empty">${{ draft: '<h2>첫 작성안을 붙여 넣으세요</h2><p>처음 넣은 글이 원본으로 남습니다. 이후 고칠 때마다 버전이 쌓이고, 지운 말은 빨간색으로, 더한 말은 파란색으로 비교됩니다.</p>',
      activity: '<h2>한 일을 적어 두세요</h2><p>실제로 한 일, 내 역할, 알게 된 점을 남기고 보고서나 사진을 붙일 수 있습니다. 세특 작성안과 연결하면 문장의 근거를 바로 찾습니다.</p>',
      note: '<h2>한 줄이면 충분합니다</h2><p>활동 직후의 느낌, 궁금해진 점, 어려웠던 점을 적어 두면 나중에 구체적으로 쓸 수 있습니다.</p>' }[type]}</div>`;
}
const row = {
  draft(e) { const vs = versOf(e.id), v = vs.at(-1), n = Core.bytes(v?.text || ''); return `<li><a class="item" href="#draft-${esc(e.id)}"><div><span class="tag">${esc(e.subject)}</span> <span class="meta">${esc(e.term)}</span><h2>${esc(e.title)}</h2><p>${esc(v?.text)}</p></div><div class="side"><span class="${n > e.limit ? 'over' : ''}">${n.toLocaleString()} / ${esc(e.limit)}바이트</span><br>${vs.length > 1 ? `${vs.length - 1}번 수정` : '원본'}<br>활동 ${(e.links || []).filter(i => S.entries.get(i) && !S.entries.get(i).trash).length}개 연결</div></a></li>`; },
  activity(e) { return `<li><a class="item" href="#activity-${esc(e.id)}"><div><span class="tag">${esc(e.kind)}</span> <span class="meta">${esc([e.subject, e.term].filter(Boolean).join(', '))}</span><h2>${esc(e.title)}</h2><p>${esc(e.did)}</p></div><div class="side">${day(e.date)}<br><span class="tag ${e.state === '계획' ? 'plan' : ''}">${esc(e.state)}</span><br>문서 ${filesOf(e.id).length}개</div></a></li>`; },
  note(e) { const a = S.entries.get(e.activity); return `<li><a class="item" href="#note-${esc(e.id)}"><div><span class="tag">${esc(e.kind)}</span>${a ? ` <span class="meta">${esc(a.title)}</span>` : ''}<div class="prose">${esc(e.text)}</div></div><div class="side">${day(e.date)}</div></a></li>`; }
};

/* ---------- 상세 화면 ---------- */
function item() {
  const e = S.entries.get(view.id);
  if (!e || e.trash) { main.innerHTML = `<div class="empty"><h2>${loading() ? '기록을 불러오는 중입니다' : '이 기록을 찾지 못했습니다'}</h2>${loading() ? '' : '<p>휴지통으로 옮겼거나 다른 기기에서 지운 기록입니다.</p>'}<a class="btn" href="#${view.tab}">목록 보기</a></div>`; return; }
  const y = scrollY; ({ draft: draftPage, activity: activityPage, note: notePage })[e.type](e); scrollTo(0, y);
}
const headBar = (e, sub, extra = '') => `<div class="top"><div><p class="meta">${sub}</p><h1>${esc(e.title)}</h1></div><div class="row">${extra}<button data-do="edit">정보 수정</button><button class="warn" data-do="trash">삭제</button></div></div>`;
function draftPage(e) {
  const vs = versOf(e.id); if (!vs.length) { main.innerHTML = headBar(e, esc(e.subject)) + '<p>본문을 불러오는 중입니다.</p>'; return; }
  let i = vs.findIndex(v => v.id === S.ver[e.id]); if (i < 0) i = vs.length - 1;
  const v = vs[i], base = S.base[e.id] ?? 'prev', n = Core.bytes(v.text), pct = Math.min(100, n / e.limit * 100);
  const from = base === 'none' || !i ? null : base === 'first' ? vs[0] : vs[i - 1];
  const body = from ? Core.diff(from.text, v.text).map(([k, t]) => k === ' ' ? esc(t) : k === '-' ? `<del>${esc(t)}</del>` : `<ins>${esc(t)}</ins>`).join('') : esc(v.text);
  const acts = (e.links || []).map(x => S.entries.get(x)).filter(a => a && !a.trash);
  main.innerHTML = headBar(e, `${esc(e.subject)}, ${esc(e.term)}`, '<button class="main" data-do="revise">고쳐 쓰기</button>') +
`<div class="work"><div><h3>수정 기록</h3><ol class="vers">${vs.map((x, k) => ({ x, k })).reverse().map(({ x, k }) => `<li><button data-do="ver" data-id="${esc(x.id)}" ${k === i ? 'aria-current="true"' : ''}><b>${k ? `${k}차 수정` : '원본'}${e.final === x.id ? ' (최종본)' : ''}</b><span class="meta">${when(x.at)}</span><span class="meta">${esc(x.who)}, ${Core.bytes(x.text).toLocaleString()}바이트</span></button></li>`).join('')}</ol></div>
<div><div class="top"><div class="bytes"><b class="${n > e.limit ? 'over' : ''}">${n.toLocaleString()}</b> / ${esc(e.limit)}바이트, ${Core.chars(v.text).toLocaleString()}자${n > e.limit ? ` <span class="over">${(n - e.limit).toLocaleString()}바이트 초과</span>` : ''}<div class="meter ${n > e.limit ? 'full' : ''}"><i style="width:${pct}%"></i></div></div>
<label class="row"><span class="meta">비교</span><select id="base" style="width:auto" ${i ? '' : 'disabled'}><option value="prev">바로 앞 버전과</option><option value="first">원본과</option><option value="none">비교 없이 읽기</option></select></label></div>
${v.why ? `<p class="why"><b>${i ? '고친 이유' : '메모'}</b>${esc(v.why)}</p>` : ''}
<div class="paper">${body}</div>
<div class="row"><button data-do="copy">이 버전 복사</button>${e.final === v.id ? '<button data-do="unfinal">최종본 해제</button>' : '<button data-do="final">최종본으로 표시</button>'}${i < vs.length - 1 ? '<button data-do="restore">이 버전으로 되돌리기</button>' : ''}</div></div></div>
<section class="sec"><h2>근거가 되는 활동</h2>${acts.length ? `<ul class="list" style="border:0">${acts.map(row.activity).join('')}</ul>` : '<p class="meta">연결한 활동이 없습니다. 정보 수정에서 활동을 고르면 여기에 나타납니다.</p>'}</section>${filesSec(e)}`;
  const b = $('#base'); b.value = i ? base : 'none'; b.onchange = () => { S.base[e.id] = b.value; item(); };
}
const part = (t, s) => s ? `<div><h3>${t}</h3><div class="prose">${esc(s)}</div></div>` : '';
function activityPage(e) {
  const notes = all('note').filter(n => n.activity === e.id).sort((a, b) => (b.date || '').localeCompare(a.date || '')), ds = all('draft').filter(d => (d.links || []).includes(e.id));
  main.innerHTML = headBar(e, `${esc([day(e.date), e.kind, e.subject, e.term].filter(Boolean).join(', '))}, <span class="tag ${e.state === '계획' ? 'plan' : ''}">${esc(e.state)}</span>`) +
`<div class="pair">${part(e.state === '계획' ? '하려는 일' : '실제로 한 일', e.did)}${part('내 역할', e.role)}${part('알게 된 점과 한계', e.learned)}${part('다음에 이어 갈 것', e.next)}</div>${filesSec(e)}
<section class="sec"><div class="row" style="justify-content:space-between"><h2>느낌과 생각</h2><button data-do="new" data-type="note" data-activity="${esc(e.id)}">느낌 적기</button></div>${notes.length ? `<ul class="list" style="border:0">${notes.map(row.note).join('')}</ul>` : '<p class="meta">이 활동에 남긴 느낌이 아직 없습니다.</p>'}</section>
<section class="sec"><h2>이 활동을 쓴 세특</h2>${ds.length ? `<ul class="list" style="border:0">${ds.map(row.draft).join('')}</ul>` : '<p class="meta">연결된 작성안이 없습니다. 작성안의 정보 수정에서 이 활동을 고르세요.</p>'}</section>`;
}
function notePage(e) {
  const a = S.entries.get(e.activity);
  main.innerHTML = headBar({ title: e.kind }, day(e.date)) + `<div class="paper">${esc(e.text)}</div>${a && !a.trash ? `<p>관련 활동: <a href="#activity-${esc(a.id)}">${esc(a.title)}</a></p>` : ''}`;
}
function filesSec(e) {
  const fs = filesOf(e.id), links = (e.urls || '').split('\n').map(s => s.trim()).filter(Boolean);
  return `<section class="sec drop" data-drop="${esc(e.id)}"><div class="row" style="justify-content:space-between"><h2>관련 문서</h2><label class="filebtn">문서 추가<input type="file" id="up" multiple></label></div>
${fs.length || links.length ? `<ul class="files">${fs.map(f => `<li><div><b>${esc(f.name)}</b> <span class="meta">${size(f.size)}, ${when(f.at)}</span></div>${canView(f) ? `<button data-do="see" data-id="${esc(f.id)}">보기</button>` : ''}<button data-do="get" data-id="${esc(f.id)}">내려받기</button><button class="warn" data-do="rmfile" data-id="${esc(f.id)}">삭제</button></li>`).join('')}${links.map(u => `<li><div>${/^https:\/\//.test(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(u)}</a>` : esc(u)}</div></li>`).join('')}</ul>` : '<p class="meta">보고서, 사진, 발표 자료를 여기에 끌어다 놓거나 추가하세요.</p>'}
<p class="meta">한 개에 10MB까지입니다. PDF, 사진, docx, hwpx, pptx, 텍스트는 여기서 볼 수 있습니다. hwp는 보관하고 내려받을 수만 있습니다.</p></section>`;
}

/* ---------- 쓰기 화면 ---------- */
const field = (n, label, val, hint = '') => `<label><span>${label} ${hint && `<small>${hint}</small>`}</span><textarea name="${n}">${esc(val)}</textarea></label>`;
const inp = (n, label, val, attr = '') => `<label><span>${label}</span><input name="${n}" value="${esc(val)}" ${attr}></label>`;
const pick = (n, label, list, val) => `<label><span>${label}</span><select name="${n}">${opts(val && !list.includes(val) ? [val, ...list] : list, val)}</select></label>`;
const subjects = () => `<datalist id="subs">${[...new Set([...S.entries.values()].map(e => e.subject).filter(Boolean))].map(s => `<option value="${esc(s)}">`).join('')}</datalist>`;
async function openForm(mode, type, e, pre = {}) {
  const recent = [...S.entries.values()].filter(x => x.term).sort((a, b) => b.edited - a.edited)[0];
  const d = e || { term: recent?.term || TERMS[0], limit: 1500, date: today(), state: '완료', ...pre };
  form = { mode, type, id: e?.id || null, rev: e?.rev, tip: mode === 'revise' ? latest(e.id).id : null, slot: `seteuk-unsaved:${mode}:${type}:${e?.id || pre.activity || 'new'}`, touched: false };
  const lim = `<div class="bytes" id="count" aria-live="off"></div>`;
  const byText = `${lim}<div class="cols">${pick('who', '누가 고쳤나요', WHO, WHO[0])}${inp('why', mode === 'revise' ? '무엇을 왜 고쳤나요' : '원본에 남길 메모', '', 'maxlength="500"')}</div>`;
  let h;
  if (mode === 'revise') h = `<label><span>본문</span><textarea class="docu" name="text" required>${esc(pre.text ?? latest(e.id).text)}</textarea></label>${byText}`;
  else if (type === 'draft') h = `<div class="cols">${inp('subject', '과목 또는 영역', d.subject, 'required list="subs" maxlength="40"')}${pick('term', '학기', TERMS, d.term)}<label><span>글자 한도 <small>바이트</small></span><input name="limit" type="number" min="1" max="20000" value="${esc(d.limit)}" required></label></div>${subjects()}
<p class="meta">한도는 1,500바이트(한글 500자)로 시작합니다. 학년도와 항목에 따라 다를 수 있으니 학교의 기재 요령에 맞게 바꾸세요.</p>${inp('title', '제목', d.title, 'required maxlength="100"')}
${e ? '' : `<label><span>원본 글</span><textarea class="docu" name="text" required></textarea></label>${byText}`}
${all('activity').length ? `<fieldset class="picks"><legend class="lab">근거가 되는 활동</legend>${all('activity').sort((a, b) => (b.date || '').localeCompare(a.date || '')).map(a => `<label class="check"><input type="checkbox" name="links" value="${esc(a.id)}" ${(d.links || []).includes(a.id) ? 'checked' : ''}><span>${esc(a.title)} <small>${day(a.date)}</small></span></label>`).join('')}</fieldset>` : ''}${field('urls', '관련 링크', d.urls, '한 줄에 하나씩')}`;
  else if (type === 'activity') h = `${inp('title', '활동 이름', d.title, 'required maxlength="100"')}<div class="cols">${inp('date', '날짜', d.date, 'type="date" required')}${pick('state', '진행 상태', STATES, d.state)}${pick('kind', '분류', KINDS, d.kind)}</div><div class="cols">${inp('subject', '과목', d.subject, 'list="subs" maxlength="40"')}${pick('term', '학기', TERMS, d.term)}</div>${subjects()}
${field('did', '실제로 한 일', d.did, '언제, 무엇을, 어떻게 했는지')}${field('role', '내 역할', d.role, '선생님이나 친구가 확인할 수 있는 행동')}${field('learned', '알게 된 점과 한계', d.learned)}${field('next', '다음에 이어 갈 것', d.next)}${field('urls', '관련 링크', d.urls, '한 줄에 하나씩')}`;
  else h = `<div class="cols">${pick('kind', '종류', FEELS, d.kind)}${inp('date', '날짜', d.date, 'type="date" required')}<label><span>관련 활동</span><select name="activity"><option value="">없음</option>${all('activity').map(a => `<option value="${esc(a.id)}" ${a.id === d.activity ? 'selected' : ''}>${esc(a.title)}</option>`).join('')}</select></label></div><label><span>내용</span><textarea class="docu" name="text" required>${esc(d.text)}</textarea></label>`;
  const title = mode === 'revise' ? `${esc(e.title)} 고쳐 쓰기` : e ? `${NAME[type]} 정보 수정` : { draft: '새 작성안', activity: '새 활동', note: '느낌 적기' }[type];
  main.innerHTML = `<div class="top"><h1>${title}</h1></div><form class="form" id="f"><div class="notice" id="kept" hidden><span>저장하지 않았던 내용을 불러왔습니다.</span><button type="button" data-do="fresh">버리고 새로 쓰기</button></div>${h}<div class="row"><button class="main">${mode === 'revise' ? '새 버전으로 저장' : '저장'}</button><button type="button" data-do="cancel">취소</button></div></form>`;
  scrollTo(0, 0);
  const f = $('#f'), mine = form, limit = () => +(f.elements.limit?.value || d.limit);
  const count = () => { const c = $('#count'); if (!c) return; const s = f.elements.text.value, n = Core.bytes(s), over = n > limit(); c.innerHTML = `<b class="${over ? 'over' : ''}">${n.toLocaleString()}</b> / ${limit().toLocaleString()}바이트, ${Core.chars(s).toLocaleString()}자${over ? ` <span class="over">${(n - limit()).toLocaleString()}바이트 초과</span>` : ''}`; };
  f.oninput = () => { mine.touched = true; count(); clearTimeout(draftT); draftT = setTimeout(flushDraft, 400); };
  f.onsubmit = x => { x.preventDefault(); save(); };
  const kept = local.get(mine.slot);
  if (kept) try {
    const o = await Core.openJSON(key, JSON.parse(kept), mine.slot);
    if (form !== mine) return;
    if (!mine.touched) { for (const [n, val] of Object.entries(o.v)) { if (n === 'links') f.querySelectorAll('[name=links]').forEach(c => c.checked = val.includes(c.value)); else if (f.elements[n]) f.elements[n].value = val; } mine.rev = o.rev; mine.tip = o.tip; $('#kept').hidden = false; }
  } catch { local.del(mine.slot); }
  count();
}
function values() { const f = $('#f'), o = {}; if (!f) return o; for (const el of f.elements) if (el.name) { if (el.name === 'links') { o.links ||= []; if (el.checked) o.links.push(el.value); } else o[el.name] = el.value; } return o; }
async function keepDraft(k) {
  clearTimeout(draftT); if (!form?.touched || !$('#f') || !k) return;
  const { slot, rev, tip } = form, box = await Core.sealJSON(k, { v: values(), rev, tip }, slot); local.set(slot, JSON.stringify(box));
}
const flushDraft = () => keepDraft(key);
addEventListener('visibilitychange', () => { if (document.hidden && !busy) flushDraft(); });
async function save() {
  if (busy) return; busy = true; const F = form, v = values(), b = $('#f button.main'); b.disabled = true; b.textContent = '저장하는 중…'; clearTimeout(draftT);
  const again = () => { busy = false; if (b.isConnected) { b.disabled = false; b.textContent = F.mode === 'revise' ? '새 버전으로 저장' : '저장'; } };
  try {
    let id = F.id;
    if (F.mode === 'revise') {
      const tip = latest(id); 
      if (v.text === tip.text) { again(); return toast('바뀐 내용이 없습니다.'); }
      if (tip.id !== F.tip && !await ask('쓰는 동안 다른 기기에서 새 버전이 저장되었습니다. 이 글을 그 뒤의 버전으로 저장할까요? 두 버전 모두 남습니다.', '저장')) return again();
      await put('versions', crypto.randomUUID(), { draft: id, text: v.text, who: v.who, why: v.why.trim(), at: Math.max(Date.now(), tip.at + 1) });
      delete S.ver[id]; S.base[id] = 'prev';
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
      if (F.type === 'draft') { e.limit = +v.limit; e.links ||= []; if (!old) await put('versions', id, { draft: id, text, who, why: memo.trim(), at: Date.now() }); }
      if (F.type === 'note') e.text = text;
      await put('entries', id, { ...e, rev: crypto.randomUUID(), edited: Date.now() });
      clearDraft(F);
    }
    busy = false; if (form !== F) return;
    form = null; toast('저장했습니다.');
    if (F.type === 'note' && !F.id) { const a = v.activity; go(a ? 'activity-' + a : 'notes'); } else go(F.type + '-' + id);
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
  dlg.className = 'big'; dlg.innerHTML = `<div class="bar"><h2>${esc(f.name)}</h2><button data-x="0">닫기</button></div><div id="view"><p>문서를 여는 중입니다.</p></div>`;
  let url, pdf, gone = false; const box = $('#view');
  dlg.onclick = e => { if (e.target.dataset?.x) dlg.close(); };
  dlg.onclose = () => { gone = true; if (url) URL.revokeObjectURL(url); pdf?.destroy(); dlg.innerHTML = ''; dlg.onclick = dlg.onclose = null; };
  dlg.showModal();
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
  main.innerHTML = `<h1>관리</h1>${bad ? `<p class="err">열지 못한 기록이 ${bad}개 있습니다. 지우지 않고 그대로 두었습니다.</p>` : ''}
<section class="sec"><h2>저장 공간</h2><p>약 ${size(u)} / 100MB 사용 (암호화하면 원본보다 약 1.35배 커집니다)</p><div class="meter"><i style="width:${Math.min(100, u / ROOM * 100)}%"></i></div></section>
<section class="sec"><h2>백업</h2><p>모든 글, 수정 기록, 문서를 zip 하나로 내려받습니다. 백업 파일은 암호화되지 않으니 안전한 곳에 두세요.</p><div><button class="main" data-do="backup">전체 백업 내려받기</button></div></section>
<section class="sec"><h2>비밀번호와 복구 코드</h2><p>비밀번호를 바꾸면 모든 기기에 적용됩니다. 이미 열려 있는 기기는 잠글 때까지 열려 있습니다.</p>
<form class="form" id="pwf"><div class="cols"><label><span>지금 비밀번호</span><input type="password" name="o" autocomplete="current-password" required></label><label><span>새 비밀번호</span><input type="password" name="a" autocomplete="new-password"></label><label><span>새 비밀번호 확인</span><input type="password" name="b" autocomplete="new-password"></label></div><p class="err" role="alert"></p><div class="row"><button class="main" value="pw">비밀번호 바꾸기</button><button value="rec">복구 코드 새로 받기</button></div></form></section>
<section class="sec"><h2>휴지통</h2>${bin.length ? `<ul class="files">${bin.map(e => `<li><div><span class="tag">${NAME[e.type]}</span> ${esc(e.title || e.text?.slice(0, 40))}</div><button data-do="back" data-id="${esc(e.id)}">되살리기</button><button class="warn" data-do="purge" data-id="${esc(e.id)}">영구 삭제</button></li>`).join('')}</ul>` : '<p class="meta">비어 있습니다.</p>'}</section>`;
  $('#pwf').onsubmit = async ev => {
    ev.preventDefault(); const f = ev.target.elements, err = main.querySelector('#pwf .err'), rec = ev.submitter?.value === 'rec'; err.textContent = '';
    if (busy) return; busy = true;
    try {
      if (!rec) checkPw(f.a.value, f.b.value);
      const v = await readVault(); let raw; try { raw = await Core.unwrap(v.pw, f.o.value, 'pw'); } catch { throw say('지금 비밀번호가 맞지 않습니다.'); }
      if (rec) {
        const code = Core.recoveryCode(), w = await Core.wrap(raw, Core.cleanCode(code), 'rec'); await call(() => db.doc('meta/vault').update({ rec: w }));
        dlg.className = ''; dlg.innerHTML = `<h2>새 복구 코드</h2><p>이전 코드는 이제 쓸 수 없습니다. 이 창을 닫으면 다시 볼 수 없습니다.</p><p class="code">${code}</p><div class="row"><button class="main" data-x="1">적어 두었습니다</button></div>`;
        dlg.onclick = e => { if (e.target.dataset?.x) dlg.close(); }; dlg.onclose = () => { dlg.innerHTML = ''; dlg.onclick = dlg.onclose = null; }; dlg.showModal();
      } else { const w = await Core.wrap(raw, f.a.value, 'pw'); await call(() => db.doc('meta/vault').update({ pw: w })); toast('비밀번호를 바꿨습니다.'); }
      raw.fill(0); ev.target.reset();
    } catch (x) { err.textContent = why(x); }
    busy = false;
  };
}
async function backup() {
  const out = [], md = ['# 세특 기록장 백업', when(Date.now()), ''], live = t => [...S.entries.values()].filter(e => e.type === t), title = id => S.entries.get(id)?.title || '';
  out.push(['기록.json', JSON.stringify({ version: 1, entries: [...S.entries.values()], versions: [...S.versions.values()], files: [...S.files.values()] }, null, 1)]);
  md.push('## 세특 작성안', ''); for (const e of live('draft')) { md.push(`### ${e.subject} / ${e.title} (${e.term})`, '', '근거 활동: ' + ((e.links || []).map(title).filter(Boolean).join(', ') || '없음'), ''); versOf(e.id).forEach((v, i) => md.push(`#### ${i ? i + '차 수정' : '원본'}${e.final === v.id ? ' (최종본)' : ''}, ${when(v.at)}, ${v.who}, ${Core.bytes(v.text)}바이트`, '', v.why ? '메모: ' + v.why + '\n' : '', v.text, '')); }
  md.push('## 활동', ''); for (const e of live('activity')) md.push(`### ${e.title} (${e.date}, ${e.kind}, ${e.state})`, '', ...[['한 일', e.did], ['내 역할', e.role], ['알게 된 점과 한계', e.learned], ['이어 갈 것', e.next], ['링크', e.urls]].filter(x => x[1]).map(x => `**${x[0]}**\n\n${x[1]}\n`));
  md.push('## 느낌과 생각', ''); for (const e of live('note')) md.push(`### ${e.date}, ${e.kind}${title(e.activity) ? ', ' + title(e.activity) : ''}`, '', e.text, '');
  out.push(['읽기용.md', md.join('\n')]);
  const names = new Set(), miss = [];
  let i = 0; for (const f of S.files.values()) { toast(`문서 모으는 중 ${++i} / ${S.files.size}`); let n = f.name.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_'), k = 1; while (names.has(n)) n = `(${++k}) ` + f.name.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_'); names.add(n); try { out.push(['문서/' + n, await load(f)]); } catch { miss.push(f.name); } }
  if (miss.length) { out.push(['빠진 문서.txt', miss.join('\n')]); await ask(`문서 ${miss.length}개를 읽지 못해 백업에서 빠집니다. 목록을 zip 안에 적어 둡니다.`, '계속'); }
  await handOver(`세특기록장-${today()}.zip`, Core.zip(out));
}

/* ---------- 버튼 ---------- */
const acts = {
  new: b => openForm('info', b.dataset.type, null, b.dataset.activity ? { activity: b.dataset.activity } : {}),
  edit: () => openForm('info', view.type, S.entries.get(view.id)),
  revise: () => openForm('revise', 'draft', S.entries.get(view.id)),
  async cancel() { if (form.touched && !await ask('저장하지 않은 내용을 버릴까요?', '버리기', true)) return; clearTimeout(draftT); clearDraft(form); form = null; paint(true); scrollTo(0, 0); },
  fresh() { const F = form; clearTimeout(draftT); clearDraft(F); openForm(F.mode, F.type, F.id && S.entries.get(F.id), F.slot.split(':')[3] !== 'new' && !F.id ? { activity: F.slot.split(':')[3] } : {}); },
  ver(b) { S.ver[view.id] = b.dataset.id; item(); main.querySelector('.vers [aria-current]')?.focus({ preventScroll: true }); },
  async copy() { const vs = versOf(view.id), v = vs.find(x => x.id === S.ver[view.id]) || vs.at(-1); try { await navigator.clipboard.writeText(v.text); toast('본문을 복사했습니다.'); } catch { toast('복사하지 못했습니다. 본문을 길게 눌러 복사하세요.'); } },
  async final() { const vs = versOf(view.id); await change(S.entries.get(view.id), { final: S.ver[view.id] || vs.at(-1).id }); toast('최종본으로 표시했습니다.'); },
  unfinal: () => change(S.entries.get(view.id), { final: null }),
  async restore() {
    const id = view.id, vs = versOf(id), i = vs.findIndex(x => x.id === S.ver[id]), v = vs[i], name = i ? `${i}차 수정` : '원본';
    if (!await ask(`${name}의 글을 새 버전으로 저장할까요? 지금까지의 버전은 모두 남습니다.`, '되돌리기')) return;
    await put('versions', crypto.randomUUID(), { draft: id, text: v.text, who: WHO[0], why: `${name}으로 되돌림`, at: Math.max(Date.now(), vs.at(-1).at + 1) }); delete S.ver[id]; toast('되돌린 글을 새 버전으로 저장했습니다.'); item();
  },
  async trash() { const e = S.entries.get(view.id); if (!await ask('휴지통으로 옮길까요? 관리에서 되살릴 수 있습니다.', '옮기기', true)) return; await change(e, { trash: Date.now() }); toast('휴지통으로 옮겼습니다.'); go(TAB[e.type]); },
  back: async b => { await change(S.entries.get(b.dataset.id), { trash: null }); b.blur(); toast('되살렸습니다.'); paint(true); },
  async purge(b) {
    const e = S.entries.get(b.dataset.id), fs = filesOf(e.id), vs = versOf(e.id); if (!await ask(`영구 삭제하면 되살릴 수 없습니다.${vs.length ? ` 수정 기록 ${vs.length}개` : ''}${fs.length ? ` 문서 ${fs.length}개` : ''}${vs.length || fs.length ? '도 함께 지워집니다.' : ''}`, '영구 삭제', true)) return;
    for (const f of fs) await killFile(f); for (const v of vs) await call(() => db.doc('versions/' + v.id).delete()); await call(() => db.doc('entries/' + e.id).delete()); toast('영구 삭제했습니다.'); paint(true);
  },
  see: b => see(S.files.get(b.dataset.id)),
  async get(b) { const f = S.files.get(b.dataset.id); toast('문서를 불러오는 중입니다.'); const u8 = await load(f); OKEXT.includes(ext(f.name)) ? await handOver(f.name, u8) : await handOver(f.name + '.zip', Core.zip([[f.name, u8]])); },
  async rmfile(b) { const f = S.files.get(b.dataset.id); if (await ask(`${f.name}을 지울까요? 문서는 휴지통에 남지 않습니다.`, '지우기', true)) { await killFile(f); toast('문서를 지웠습니다.'); } },
  backup
};
main.onclick = async e => {
  const b = e.target.closest('[data-do]'); if (!b || b.disabled) return;
  const k = b.dataset.do, heavy = ['final', 'unfinal', 'restore', 'trash', 'back', 'purge', 'get', 'rmfile', 'backup'].includes(k);
  if (heavy && busy) return toast('앞선 작업이 끝난 뒤 다시 누르세요.');
  if (heavy) { busy = true; b.disabled = true; }
  try { await acts[k](b); } catch (x) { toast(why(x)); }
  if (heavy) { busy = false; if (b.isConnected) b.disabled = false; }
};
main.addEventListener('change', e => { if (e.target.id === 'up') { upload(view.id, [...e.target.files]); e.target.value = ''; } });
main.ondragover = e => { const d = e.target.closest('[data-drop]'); if (d) { e.preventDefault(); d.classList.add('over'); } };
main.ondragleave = e => e.target.closest('[data-drop]')?.classList.remove('over');
main.ondrop = e => { const d = e.target.closest('[data-drop]'); if (d) { e.preventDefault(); d.classList.remove('over'); upload(d.dataset.drop, [...e.dataTransfer.files]); } };
start();
}
