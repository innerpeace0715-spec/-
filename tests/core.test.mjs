import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { expand, instances, untilForCount } from '../web/core/recur.js';
import { parseDay, fmtDay, wday, dim, toMs } from '../web/core/time.js';
import { Clock, merge } from '../web/core/model.js';
import { alarmsBetween } from '../web/core/alarms.js';
import { Engine } from '../web/core/engine.js';

const V = JSON.parse(fs.readFileSync(new URL('./vectors.json', import.meta.url)));
const seed = JSON.parse(fs.readFileSync(new URL('../web/core/seed.json', import.meta.url)));
const at = s => new Date(s).getTime();
const C = '0', ev = (f, c = {}) => ({ id: 'e1', t: 'event', f: { title: 'T', ...f }, c });

test('날짜 계산', () => {
  assert.equal(fmtDay(parseDay('2026-12-23')), '2026-12-23');
  assert.equal(wday(parseDay('2026-12-23')), 3); assert.equal(dim(2028, 2), 29);
});
test('반복 규칙 600건이 dateutil 정답과 일치', () => {
  for (const v of V.recur) assert.deepEqual(expand(parseDay(v.s), v.r, parseDay(v.a), parseDay(v.b)).map(fmtDay), v.e, JSON.stringify(v));
});
test('횟수 → 종료일', () => {
  const s = parseDay('2026-12-23');
  assert.equal(untilForCount(s, { f: 'W', i: 1, d: [3] }, 3), '2027-01-06');
  assert.equal(untilForCount(s, { f: 'Y', i: 1 }, 5), '2030-12-23');
});
test('여러 날 일정, 예외 날짜, 반복 할 일 완료', () => {
  const t = ev({ w: { s: '2026-12-30', e: '2027-01-02', a: true, r: null } });
  const l = instances(t, parseDay('2027-01-01'), parseDay('2027-01-01'));
  assert.equal(l.length, 1); assert.equal(fmtDay(l[0].s), '2026-12-30'); assert.equal(fmtDay(l[0].e), '2027-01-02');
  const r = ev({ w: { s: '2026-12-21T09:00', e: '2026-12-21T10:00', a: false, r: { f: 'D', i: 1 } }, 'x/2026-12-22': true });
  assert.deepEqual(instances(r, parseDay('2026-12-21'), parseDay('2026-12-23')).map(o => o.occ), ['2026-12-21', '2026-12-23']);
  const k = { id: 'k', t: 'task', f: { w: { s: '2026-12-21', r: { f: 'D', i: 1 } }, 'dn/2026-12-21': true }, c: {} };
  assert.deepEqual(instances(k, parseDay('2026-12-21'), parseDay('2026-12-22')).map(o => o.done), [true, false]);
});
test('병합: 교환법칙·서로 다른 필드 보존·삭제 전파', () => {
  const a = new Clock('aaaaaaaa'), b = new Clock('bbbbbbbb');
  const base = { id: 'x', t: 'event', f: { title: 'A', loc: 'L' }, c: { title: a.now(1000), loc: a.now(1000) } };
  b.recv(base.c.loc);
  const p = { ...base, f: { ...base.f, title: 'PC' }, c: { ...base.c, title: a.now(2000) } };
  const q = { ...base, f: { ...base.f, loc: '갤탭' }, c: { ...base.c, loc: b.now(1500) } };
  const m1 = merge(p, q).rec, m2 = merge(q, p).rec;
  assert.deepEqual(m1.f, { title: 'PC', loc: '갤탭' }); assert.deepEqual(m1.f, m2.f); assert.deepEqual(m1.c, m2.c);
  const d = { ...base, f: { ...base.f, del: true }, c: { ...base.c, del: b.now(3000) } };
  assert.equal(merge(p, d).rec.f.del, true);
  assert.equal(merge(m1, m1).fromB, false); assert.equal(merge(m1, m1).ahead, false);
});
test('시계가 느린 기기의 나중 수정도 이긴다', () => {
  const fast = new Clock('fast', ''), h = fast.now(9e12), slow = new Clock('slow'); slow.recv(h);
  assert.ok(slow.now(1000) > h);
});
test('알림 시각', () => {
  const e = ev({ w: { s: '2026-12-24T09:00', e: '2026-12-24T10:00', a: false, r: { f: 'D', i: 1 } }, al: [10, 0] });
  assert.deepEqual(alarmsBetween([e], at('2026-12-25T08:50'), at('2026-12-26T08:50')).map(x => x.at), [at('2026-12-25T09:00'), at('2026-12-26T08:50')]);
  const day = ev({ w: { s: '2026-12-24', e: '2026-12-24', a: true, r: null }, al: [-540, 900] });
  assert.deepEqual(alarmsBetween([day], at('2026-12-20T00:00'), at('2026-12-30T00:00')).map(x => x.at), [at('2026-12-23T09:00'), at('2026-12-24T09:00')]);
  const week = ev({ w: { s: '2026-12-24T09:00', e: '2026-12-24T10:00', a: false, r: null }, al: [10080] });
  assert.equal(alarmsBetween([week], at('2026-12-17T08:59'), at('2026-12-17T09:00')).length, 1);
  const multi = ev({ w: { s: '2026-12-22T09:00', e: '2026-12-26T10:00', a: false, r: null }, al: [0] });
  assert.equal(alarmsBetween([multi], at('2026-12-23T00:00'), at('2026-12-26T00:00')).length, 0);
});

const mkEngine = async (kv0 = {}) => {
  const kv = kv0, rung = [], missed = [];
  const e = new Engine({ kv: { get: async k => kv[k] && structuredClone(kv[k]), set: (k, v) => { kv[k] = structuredClone(v); } }, seed, fetch: async () => { throw new Error('offline'); }, onRing: l => rung.push(...l), onMissed: l => missed.push(...l) });
  await e.init(); return { e, rung, missed, kv };
};
const put = (e, id, w, f = {}) => e.store.commit([{ id, t: 'event', f: { title: id, w, al: [0], ...f } }]);
const local = ms => { const d = new Date(ms); return fmtDay(parseDay('1970-01-01') + Math.floor((ms - d.getTimezoneOffset() * 6e4) / 864e5)) + 'T' + d.toTimeString().slice(0, 5); };

test('엔진: 한 번만 울리고, 꺼져 있던 동안의 알림은 놓친 알림으로, 다시 울림', async () => {
  const { e, rung, missed, kv } = await mkEngine();
  const now = Math.ceil(Date.now() / 6e4) * 6e4, w = ms => ({ s: local(ms), e: local(ms + 36e5), a: false, r: null });
  put(e, 'a', w(now + 6e4)); put(e, 'b', w(now + 2 * 36e5)); put(e, 'past', w(now - 36e5));
  e.tick(now); assert.equal(rung.length, 0, '과거 일정은 울리지 않음');
  e.tick(now + 61e3); e.tick(now + 62e3); assert.deepEqual(rung.map(x => x.id), ['a']);
  const again = await mkEngine(kv);
  again.e.tick(now + 63e3); assert.equal(again.rung.length, 0, '재시작 후 중복 없음');
  again.e.tick(now + 3 * 36e5); assert.deepEqual(again.missed.map(x => x.id), ['b']); assert.equal(again.rung.length, 0);
  e.snooze(rung.slice(), 5); rung.length = 0;
  e.tick(e.snoozed[0].wake + 1); assert.deepEqual(rung.map(x => x.id).filter(x => x === 'a'), ['a']);
  e.snooze(rung.filter(x => x.id === 'a'), 5); e.store.commit([{ id: 'a', t: 'event', f: { del: true } }]); rung.length = 0;
  e.tick(e.snoozed[0].wake + 1); assert.ok(!rung.some(x => x.id === 'a'), '삭제한 일정은 다시 울리지 않음');
});
test('시계를 미래로 돌렸다 되돌려도 알림이 울린다', async () => {
  const { e, rung } = await mkEngine(), now = Math.ceil(Date.now() / 6e4) * 6e4, w = ms => ({ s: local(ms), e: local(ms), a: false, r: null });
  put(e, 'a', w(now + 36e5)); e.tick(now); e.tick(now + 30 * 864e5); rung.length = 0; e.tick(now + 1000); e.tick(now + 36e5 + 1000); assert.deepEqual(rung.map(x => x.id), ['a']);
  const g = await mkEngine(); g.e.store.clock.recv((now + 30 * 864e5).toString(36).padStart(9, '0') + '-0000-aaaaaaaa'); put(g.e, 'b', w(now + 36e5)); g.e.tick(now); g.e.tick(now + 36e5 + 1000); assert.deepEqual(g.rung.map(x => x.id), ['b'], '미래 시각이 섞인 기기');
});
test('저장소 복원', async () => {
  const { e, kv } = await mkEngine(); put(e, 'z', { s: '2026-12-24', e: '2026-12-24', a: true, r: null });
  const b = await mkEngine(kv); assert.equal(b.e.store.recs.get('z').f.title, 'z'); assert.equal(b.e.store.recs.size, 5);
});

import { parseQuick } from '../web/core/quick.js';
import * as ed from '../web/core/edit.js';
import { tasks, lanes, columns, calMap } from '../web/core/query.js';
test('빠른 추가 문장 해석', () => {
  const T = parseDay('2026-12-23'); // 수요일
  const q = (s, b = T) => { const r = parseQuick(s, b, T); return [r.title, fmtDay(r.day), r.min, r.end]; };
  assert.deepEqual(q('내일 오후 3시 수학학원'), ['수학학원', '2026-12-24', 900, null]);
  assert.deepEqual(q('수학학원 3시 반'), ['수학학원', '2026-12-23', 930, null]);
  assert.deepEqual(q('금요일 14:00-15:30 상담'), ['상담', '2026-12-25', 840, 930]);
  assert.deepEqual(q('다음주 월요일 9시 조회'), ['조회', '2026-12-28', 540, null]);
  assert.deepEqual(q('1/5 개학'), ['개학', '2027-01-05', null, null]);
  assert.deepEqual(q('12월 25일 크리스마스'), ['크리스마스', '2026-12-25', null, null]);
  assert.deepEqual(q('밤 12시 카운트다운'), ['카운트다운', '2026-12-24', 0, null]);
  assert.deepEqual(q('2월 30일 이상한 날'), ['2월 30일 이상한 날', '2026-12-23', null, null]);
  assert.deepEqual(q('영어 단어 100개', parseDay('2026-12-30')), ['영어 단어 100개', '2026-12-30', null, null]);
  assert.deepEqual(q('11시~1시 스터디'), ['스터디', '2026-12-23', 660, 780]);
  assert.deepEqual(q('31일 결산'), ['결산', '2026-12-31', null, null]);
  assert.deepEqual(q('중간고사 3일 전 계획 세우기'), ['중간고사 3일 전 계획 세우기', '2026-12-23', null, null]);
  assert.deepEqual(q('밤 11시-1시 통화'), ['통화', '2026-12-23', 1380, 1500]);
  assert.deepEqual(q('3일간의 여행 준비'), ['3일간의 여행 준비', '2026-12-23', null, null]);
});
test('반복 일정 편집 범위', () => {
  const D = parseDay, W = { s: '2026-12-01T09:00', e: '2026-12-01T10:00', a: false, r: { f: 'W', i: 1, d: [2, 4] } };
  const rec = { id: 'e', t: 'event', f: { title: 'A', w: W, al: [], 'x/2026-12-10': true }, c: {} };
  const form = (o = {}) => ({ t: 'event', title: 'B', all: false, sd: D('2026-12-15'), sm: 600, ed: D('2026-12-15'), em: 660, r: W.r, al: [10], cal: 'cal-1', ...o });
  const apply = ops => { const m = new Map([['e', structuredClone(rec)]]); for (const { id, t, f } of ops) { const r = m.get(id) || { id, t, f: {}, c: {} }; Object.assign(r.f, f); m.set(id, r); } return m; };
  const days = m => [...m.values()].flatMap(r => instances(r, D('2026-12-01'), D('2026-12-25')).map(o => o.occ.slice(8) + r.f.title)).sort().join(' ');
  assert.equal(days(apply(ed.update(rec, '2026-12-15', form(), 'one'))), '01A 03A 08A 15B 17A 22A 24A');
  assert.equal(days(apply(ed.update(rec, '2026-12-15', form(), 'after'))), '01A 03A 08A 15B 17B 22B 24B');
  assert.equal(days(apply(ed.update(rec, '2026-12-15', form(), 'all'))), '01B 03B 08B 15B 17B 22B 24B');
  assert.equal(days(apply(ed.update(rec, '2026-12-15', form({ sd: D('2026-12-16'), ed: D('2026-12-16') }), 'all'))), '02B 04B 09B 16B 18B 23B 25B');
  const R = { ...rec, f: { title: 'A', w: { ...W, s: '2026-12-01T09:00', e: '2026-12-01T10:00', r: { f: 'W', i: 1, d: [2], u: '2026-12-22' } } } }, mv = { r: R.f.w.r, sd: D('2026-12-23'), ed: D('2026-12-23') };
  const go = (occ, scope, x) => { const m = new Map([['e', structuredClone(R)]]); for (const { id, t, f } of ed.update(R, occ, form(x), scope)) { const r = m.get(id) || { id, t, f: {}, c: {} }; Object.assign(r.f, f); m.set(id, r); } return days(m); };
  assert.equal(go('2026-12-22', 'all', mv), '02B 09B 16B 23B'); assert.equal(go('2026-12-22', 'after', mv), '01A 08A 15A 23B');
  // 편집을 연 사이 다른 기기가 고친 항목은 덮어쓰지 않는다
  const one = { id: 'e', t: 'event', f: { title: '치과', loc: '', notes: '', cal: 'cal-1', al: [10], w: { s: '2026-12-24T16:00', e: '2026-12-24T17:00', a: false, r: null } }, c: {} }, x0 = form({ title: '치과', loc: '', notes: '', as: null, snd: null, r: null, sd: D('2026-12-24'), ed: D('2026-12-24'), sm: 960, em: 1020 });
  const now = structuredClone(one); now.f.title = '교정 치과'; now.f.w.s = '2026-12-24T15:00';
  assert.deepEqual(ed.update(now, '2026-12-24', { ...x0, loc: '2층' }, 'all', x0)[0].f, { title: '교정 치과', loc: '2층', al: [10], as: null, snd: null, cal: 'cal-1', notes: '' });
  assert.deepEqual(ed.fitRule({ f: 'W', i: 1, d: [4] }, D('2026-12-28'), D('2026-12-24')).d, [1]); assert.equal(ed.fitRule({ f: 'D', i: 1, u: '2027-01-02' }, D('2027-01-20'), D('2026-12-24')).u, '2027-01-29');
  assert.equal(ed.moveRule({ f: 'M', i: 1, n: 2 }, 7, D('2026-12-15')).n, 3);
  assert.equal(days(apply(ed.remove(rec, '2026-12-15', 'one'))), '01A 03A 08A 17A 22A 24A');
  assert.equal(days(apply(ed.remove(rec, '2026-12-15', 'after'))), '01A 03A 08A');
  assert.equal(days(apply(ed.remove(rec, '2026-12-01', 'after'))), '');
  const ops = ed.remove(rec, '2026-12-15', 'after'), m = apply(ops); for (const { id, f } of ed.inverse(ops, () => rec)) Object.assign(m.get(id).f, f);
  assert.equal(days(m), days(apply([])));
});
test('할 일 분류와 배치', () => {
  const T = parseDay('2026-12-23'), k = (id, w, f = {}) => ({ id, t: 'task', f: { title: id, w, ...f }, c: { title: id } });
  const recs = [k('a', { s: '2026-12-20', r: null }), k('b', { s: '2026-12-23T10:00', r: null }), k('c', null), k('d', { s: '2026-12-01', r: { f: 'D', i: 1 } }, { 'dn/2026-12-23': true }), k('e', { s: '2026-12-22', r: null }, { done: '2026' })];
  const g = tasks(recs, calMap(recs), T);
  assert.deepEqual(Object.fromEntries(Object.entries(g).map(([a, l]) => [a, l.map(x => x.id).join()])), { late: 'a', today: 'b', tomorrow: 'd', week: '', later: '', none: 'c', done: 'd,e' });
  assert.deepEqual(lanes([{ s: 0, e: 3 }, { s: 1, e: 1 }, { s: 4, e: 9 }], 0).map(x => [x.a, x.b, x.l]), [[0, 3, 0], [1, 1, 1], [4, 6, 0]]);
  assert.deepEqual(columns([{ t0: 0, t1: 60 }, { t0: 30, t1: 90 }, { t0: 60, t1: 120 }, { t0: 200, t1: 260 }]).map(x => [x.col, x.cols]), [[0, 2], [1, 2], [0, 2], [0, 1]]);
});
test('로그아웃하면 화면에 초기화를 알린다', async () => {
  const e = new Engine({ kv: { get: async () => null, set() {} }, seed: [{ id: 'cal-1', t: 'cal', f: {}, c: {} }], fetch, onRing() {}, onMissed() {} }); await e.init();
  const got = []; e.on((t, d) => got.push([t, d.length])); e.store.commit([{ id: 'x', t: 'event', f: { title: 'x' } }]); await e.signOut();
  assert.deepEqual(got.filter(x => x[0] === 'recs' || x[0] === 'reset'), [['recs', 1], ['reset', 1]]);
});
