// 실제 Firebase 에뮬레이터(인증 + DB + 보안 규칙)로 여러 기기의 동기화를 검증한다.
import { describe, test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { Engine } from '../web/core/engine.js';
import { makeScript, linked, unlink } from '../web/core/classroom.js';

const seed = JSON.parse(fs.readFileSync(new URL('../web/core/seed.json', import.meta.url)));
const cfg = { apiKey: 'fake', dbUrl: 'http://127.0.0.1:9000?ns=demo-haru-default-rtdb', authUrl: 'http://127.0.0.1:9099' };
const all = [];
async function device(name, kv = {}) {
  const net = { on: true, conns: new Set() };
  const f = async (u, o = {}) => {
    if (!net.on) throw new TypeError('offline');
    const c = new AbortController(); net.conns.add(c); o.signal?.addEventListener('abort', () => c.abort());
    return fetch(u, { ...o, signal: c.signal });
  };
  const e = new Engine({ kv: { get: async k => kv[k] && structuredClone(kv[k]), set: (k, v) => { kv[k] = structuredClone(v); } }, seed, fetch: f, onRing() {}, onMissed() {} });
  await e.init(); if (!e.authCache) e.sync.configure(cfg);
  const d = { name, e, kv, net, offline() { net.on = false; for (const c of net.conns) c.abort(); }, online() { net.on = true; e.sync.restart(); },
    set: (id, f, t = 'event') => e.store.commit([{ id, t, f }]), get: id => e.store.recs.get(id)?.f, tok: async () => ({ cfg: e.authCache.cfg, uid: e.authCache.uid, token: await e.sync.idToken() }) };
  all.push(d); return d;
}
after(() => all.forEach(d => d.e.sync.stop()));
const until = async (fn, what, ms = 8000) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error('시간 초과: ' + what); await new Promise(r => setTimeout(r, 10)); } return Date.now() - t; };
const user = () => `u${Date.now()}${Math.random().toString(36).slice(2, 7)}@test.com`;
const online = d => until(() => d.e.sync.state === 'online' && !d.e.store.dirty.size, d.name + ' 연결');
const trio = async () => { const m = user(), l = [];
  for (const n of ['PC', '갤탭', '노트북']) { const d = await device(n); await d.e.signIn(m, 'secret12', !l.length); await online(d); l.push(d); } return [...l, m]; };

describe('동기화', { concurrency: true }, () => {
test('세 기기 실시간 전파, 로그인 전 내용 업로드', async () => {
  const m = user(), a = await device('PC'); a.set('pre', { title: '로그인 전' });
  await a.e.signIn(m, 'secret12', true); await online(a);
  const b = await device('갤탭'); await b.e.signIn(m, 'secret12'); await until(() => b.get('pre'), '초기 내려받기');
  a.set('n1', { title: '실시간' }); const ms = await until(() => b.get('n1')?.title === '실시간', '전파');
  console.log('   전파 시간', ms, 'ms'); assert.ok(ms < 1500);
});
test('오프라인에서 서로 다른 항목·같은 항목 수정 후 합류', async () => {
  const [a, b, c] = await trio();
  a.set('x', { title: '원본', loc: '교실', notes: '' }); await until(() => b.get('x') && c.get('x'), '전파');
  a.offline(); b.offline();
  a.set('x', { title: 'PC제목' }); b.set('x', { loc: '도서관' }); b.set('x', { notes: '갤탭메모' });
  await new Promise(r => setTimeout(r, 5)); a.set('x', { notes: 'PC메모(나중)' });
  b.online(); await online(b); a.online(); await online(a);
  const want = { title: 'PC제목', loc: '도서관', notes: 'PC메모(나중)' };
  await until(() => [a, b, c].every(d => JSON.stringify(d.get('x')) === JSON.stringify(want)), '수렴 ' + JSON.stringify([a, b, c].map(d => d.get('x'))));
});
test('동시 난타 후 모든 기기가 같은 상태로 수렴', async () => {
  const [a, b, c] = await trio(), D = [a, b, c];
  for (let i = 0; i < 240; i++) {
    const d = D[i % 3]; d.set('r' + (i % 9), { ['f' + (i % 4)]: i, title: d.name + i });
    if (i === 60) b.offline(); if (i === 150) b.online(); if (i === 100) c.offline(); if (i === 200) c.online();
    if (i % 5 === 0) await new Promise(r => setTimeout(r, 12));
  }
  const snap = d => JSON.stringify([...d.e.store.recs.values()].map(r => [r.id, Object.entries(r.f).sort(), Object.entries(r.c).sort()]).sort());
  await until(() => D.every(d => !d.e.store.dirty.size && snap(d) === snap(a)), '수렴', 20000);
});
test('앱을 껐다 켜도 밀린 변경이 올라가고, 삭제가 전파된다', async () => {
  const [a, b] = await trio(); a.set('k', { title: '남김' }); await until(() => b.get('k'), '전파');
  b.offline(); b.set('k', { del: true }); b.e.sync.stop();
  const b2 = await device('갤탭 재실행', b.kv); await until(() => a.get('k').del === true, '삭제 전파'); await online(b2);
});
test('대량 500건 첫 동기화', async () => {
  const [a, b] = await trio(); a.e.store.commit(Array.from({ length: 500 }, (_, i) => ({ id: 'm' + i, t: 'event', f: { title: 'E' + i } })));
  const ms = await until(() => b.e.store.recs.size === 504, '500건', 15000); console.log('   500건', ms, 'ms');
});
test('다른 사용자는 읽지도 쓰지도 못하고, 낡은 rev 쓰기는 거절된다', async () => {
  const [a] = await trio(), [z] = await trio(); a.set('p', { title: '비밀' }); await online(a);
  const A = await a.tok(), Z = await z.tok(), q = t => `?ns=demo-haru-default-rtdb&auth=${t}`, U = `http://127.0.0.1:9000/users/${A.uid}/items`;
  assert.equal((await fetch(U + '.json' + q(Z.token))).status, 401); assert.equal((await fetch(U + '/p.json' + q(Z.token))).status, 401);
  const body = JSON.stringify({ d: '{}', rev: 1, srv: { '.sv': 'timestamp' } });
  assert.equal((await fetch(U + '/p.json' + q(Z.token), { method: 'PUT', body })).status, 401);
  assert.equal((await fetch(U + '/p.json' + q(A.token), { method: 'PUT', body })).status, 401);
  assert.equal((await fetch(U + '/p.json' + q(A.token), { method: 'DELETE' })).status, 401);
});
test('로그아웃하면 기기에서 지워지고, 틀린 비밀번호는 안내된다', async () => {
  const [a, , , m] = await trio(); a.set('s', { title: 's' }); await online(a); await a.e.signOut(); assert.equal(a.e.store.recs.size, 4);
  await assert.rejects(a.e.signIn(m, 'wrongpass1'), /맞지 않습니다/); await a.e.signIn(m, 'secret12'); await until(() => a.get('s'), '복원');
});
test('서버가 초기화되어도 멈추지 않는다', async () => {
  const [a, b] = await trio(); for (let i = 0; i < 4; i++) { a.set('z', { title: 'v' + i }); await online(a); } await until(() => b.get('z')?.title === 'v3', '전파');
  b.offline(); const i = await a.tok(), url = `http://127.0.0.1:9000/users/${i.uid}/items.json?ns=demo-haru-default-rtdb`;
  assert.equal((await fetch(url, { method: 'DELETE', headers: { Authorization: 'Bearer owner' } })).status, 200);
  a.e.store.fullAt = 0; a.e.sync.restart(); await until(() => a.e.store.revs.z === 1, 'A 가 다시 올림'); await online(a);
  b.set('z', { loc: 'B에서' }); b.set('new', { title: 'B 새 일정' }); b.online(); await until(() => a.get('new') && a.get('z').loc === 'B에서', 'B 도 다시 올림');
});
test('클래스룸 스크립트: 등록·기한 변경·제출·삭제, 앱에서 고친 알림 보존, 권한 제한', async () => {
  const [a, b] = await trio(); a.set('private', { title: '개인' }); await online(a);
  const code = await makeScript(await a.tok(), fs.readFileSync(new URL('../web/core/classroom.gs', import.meta.url), 'utf8'), [1440, 180]);
  assert.equal(await linked(await a.tok()), true);
  const y = new Date().getUTCFullYear() + 1;
  const work = [{ id: '1', title: '독후감', alternateLink: 'https://classroom.google.com/x', dueDate: { year: y, month: 3, day: 5 }, dueTime: { hours: 14, minutes: 59 } },
    { id: '2', title: '오전 9시', dueDate: { year: y, month: 3, day: 6 }, dueTime: {} }, { id: '3', title: '기한 없음' }, { id: '4', title: '지난 과제', dueDate: { year: 2020, month: 1, day: 1 }, dueTime: { hours: 1 } }];
  const subs = [{ courseWorkId: '1', state: 'CREATED' }], props = {}, trig = [];
  const ctx = vm.createContext({ console, Date, JSON, Logger: { log() {} }, Utilities: { sleep() {}, formatDate: (d, tz, f) => new Date(d.getTime() + 9 * 36e5).toISOString().slice(0, 16) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperties: () => ({ ...props }), setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; }, deleteAllProperties: () => { for (const k in props) delete props[k]; } }) },
    ScriptApp: { getProjectTriggers: () => trig, deleteTrigger: t => trig.splice(trig.indexOf(t), 1), newTrigger: n => ({ timeBased: () => ({ everyMinutes: () => ({ create: () => trig.push({ getHandlerFunction: () => n }) }) }) }) },
    Classroom: { Courses: { list: () => ({ courses: [{ id: 'c1', name: '국어' }] }), CourseWork: { list: () => ({ courseWork: work }), StudentSubmissions: { list: () => ({ studentSubmissions: subs }) } } } },
    UrlFetchApp: { fetch: (u, o) => { const r = execFileSync('curl', ['-s', '-g', '--noproxy', '*', '-w', '\n%{http_code}', '-X', o.method.toUpperCase(), ...(o.payload ? ['-H', 'Content-Type: application/json', '-d', o.payload] : []), u]).toString(); const i = r.lastIndexOf('\n'); return { getResponseCode: () => +r.slice(i + 1), getContentText: () => r.slice(0, i) }; } } });
  vm.runInContext(code, ctx); const run = f => vm.runInContext(f + '()', ctx);
  run('install'); assert.equal(trig.length, 1);
  await until(() => b.get('gc-1') && b.get('gc-2'), '과제 등록');
  assert.deepEqual([b.get('gc-1').title, b.get('gc-1').w.s, b.get('gc-1').loc, b.get('gc-1').al, b.get('gc-1').cal], ['독후감', `${y}-03-05T23:59`, '국어', [1440, 180], 'gc-cal']);
  assert.equal(b.get('gc-2').w.s, `${y}-03-06T09:00`); assert.ok(!b.get('gc-3') && !b.get('gc-4')); assert.equal(b.get('gc-cal').name, '클래스룸');
  b.set('gc-1', { al: [60], notes: '내 메모' }, 'task'); await online(b);
  work[0].dueDate.day = 9; run('syncClassroom'); await until(() => a.get('gc-1').w.s.startsWith(`${y}-03-09`), '기한 변경');
  assert.deepEqual(a.get('gc-1').al, [60]); assert.equal(a.get('gc-1').notes, '내 메모');
  subs[0].state = 'TURNED_IN'; run('syncClassroom'); await until(() => a.get('gc-1').done, '제출 → 완료');
  work.splice(1, 1); run('syncClassroom'); await until(() => a.get('gc-2').del === true, '삭제된 과제');
  work.push({ id: '2', title: '오전 9시', dueDate: { year: y, month: 3, day: 7 }, dueTime: { hours: 1 } }); run('syncClassroom');
  await until(() => a.get('gc-2').del === null && a.get('gc-2').w.s === `${y}-03-07T10:00`, '기한이 다시 생긴 과제');
  a.e.store.commit([{ id: 'gc-2', t: 'task', f: { del: true } }]); subs[0].state = 'CREATED'; run('syncClassroom'); await until(() => a.get('gc-1').done === null, '제출 취소');
  a.set('gc-1', { title: '내가 바꾼 제목', done: '2026-01-01' }, 'task'); await online(a); run('install'); await new Promise(r => setTimeout(r, 300));
  assert.deepEqual([a.get('gc-1').title, a.get('gc-1').done, a.get('gc-1').al, a.get('gc-2').del], ['내가 바꾼 제목', '2026-01-01', [60], true], '재설치해도 앱에서 고친 내용과 삭제를 유지');
  const conf = JSON.parse(/var CONFIG = (\{[\s\S]*?\n\});/.exec(code)[1]);
  const s = await (await fetch(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: conf.email, password: conf.password, returnSecureToken: true }) })).json();
  for (const p of ['items', 'items/private']) assert.equal((await fetch(`http://127.0.0.1:9000/users/${conf.owner}/${p}.json?ns=demo-haru-default-rtdb&auth=${s.idToken}`)).status, 401, '스크립트는 개인 일정을 못 읽음');
  await unlink(await a.tok()); assert.throws(() => { work[0].title = 'z'; run('syncClassroom'); });
});
});
