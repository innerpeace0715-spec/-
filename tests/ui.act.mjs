// 실제 조작 점검: 키보드 시각 입력, 터치로 넘기기, 반복 날짜 변경, 동시 편집, 숨긴 캘린더 등
import { createRequire } from 'node:module'; import assert from 'node:assert/strict'; import { serve } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright'), s = serve(5198), b = await chromium.launch(); let bad = 0;
const W = { width: 1280, height: 800 }, TAB = { width: 1280, height: 800 }, touch = { hasTouch: true, isMobile: true };
const lib = `(async()=>{window.B=(await import('./backend.js')).backend;const t=await import('../core/time.js');window.D=n=>t.fmtDay(t.today()+n);window.X=await import('./state.js');
  window.ev=(id,title,s,e,x={})=>({id,t:'event',f:{title,cal:'cal-1',w:{s,e,a:false,r:null},al:[],...x}});window.put=o=>B.call('commit',o);window.get=t=>[...X.S.recs.values()].filter(r=>r.f.title===t&&!r.f.del)})()`;
async function act(name, vp, fn, o = {}) {
  const c = await b.newContext({ viewport: vp, locale: 'ko-KR', timezoneId: 'Asia/Seoul', ...o }), p = await c.newPage(), errs = []; p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(e.message));
  try { await p.goto('http://127.0.0.1:5198/ui/'); await p.waitForSelector('.ready'); await p.evaluate(lib); await fn(p, c); assert.deepEqual(errs, []); console.log('통과 ' + name); }
  catch (e) { bad++; console.log('실패 ' + name + '\n   ' + String(e.message).split('\n').slice(0, 12).join('\n   ')); if (process.argv[2]) await p.screenshot({ path: `${process.argv[2]}/fail-${bad}.png` }); }
  await c.close();
}
const get = (p, t) => p.evaluate(t => get(t).map(r => r.f), t), wait = p => p.waitForTimeout(350);
const save = p => p.click('.sheet .tb.pri');
async function swipe(p, c, x0, x1, y) {
  const s = await c.newCDPSession(p), pt = x => [{ x, y }]; await s.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(x0) });
  for (let i = 1; i <= 12; i++) { await s.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(x0 + (x1 - x0) * i / 12) }); await p.waitForTimeout(12); }
  await s.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(700);
}
const sliderKeeps = async (p, el) => { await el.evaluate(e => { window.__el = e; }); await el.focus(); for (let i = 0; i < 5; i++) await p.keyboard.press('ArrowLeft'); await wait(p); assert.ok(await p.evaluate(() => __el.isConnected && document.activeElement === __el), '슬라이더가 다시 그려짐'); };

await Promise.all([
  act('키보드로 시각을 입력한다 (17:45~19:05)', W, async p => {
    await p.click('.fab'); await p.keyboard.type('키보드'); const t = p.locator('.when input[type=time]'); await t.nth(0).click({ position: { x: 18, y: 18 } }); await p.keyboard.type('0545PM'); await t.nth(1).click({ position: { x: 18, y: 18 } }); await p.keyboard.type('0705PM'); await save(p); await wait(p);
    const [f] = await get(p, '키보드'); assert.deepEqual([f.w.s.slice(11), f.w.e.slice(11), f.w.s.slice(0, 10) === f.w.e.slice(0, 10)], ['17:45', '19:05', true]);
  }),
  act('종료를 시작보다 이르게 고르면 다음 날로 넘기고, 되돌리면 같은 날로 돌아온다', W, async p => {
    await p.click('.fab'); await p.fill('.title', '종료'); const t = p.locator('.when input[type=time]'); await t.nth(0).fill('10:00'); await t.nth(1).fill('08:00'); await t.nth(1).fill('12:00'); await save(p); await wait(p);
    const [f] = await get(p, '종료'); assert.equal(f.w.s.slice(0, 10), f.w.e.slice(0, 10)); assert.equal(f.w.e.slice(11), '12:00');
  }),
  ...['주', '일'].map((n, i) => act(`손가락으로 ${n} 화면을 넘긴다`, TAB, async (p, c) => {
    await p.click(`nav.top [data-v=${i ? 'day' : 'week'}]`); await wait(p); const day = () => p.evaluate(() => [...document.querySelectorAll('.pg:nth-child(2) .wk-head button')].map(e => e.getAttribute('aria-label'))[0]), a = await day();
    await swipe(p, c, 900, 300, 450); const n1 = await day(); assert.notEqual(n1, a, '왼쪽으로 밀어도 안 넘어감'); await swipe(p, c, 300, 900, 450); assert.equal(await day(), a);
    const top = () => p.evaluate(() => document.querySelector('.pg:nth-child(2) .scroll').scrollTop); assert.ok(await p.evaluate(() => { const t = [...document.querySelectorAll('.pg .scroll')].map(e => e.scrollTop); return Math.max(...t) - Math.min(...t) < 2; }), '이웃 장의 스크롤 위치가 다름'); assert.ok(await top() >= 0);
  }, touch)),
  act('연속으로 빠르게 넘겨도 빈 장이 없다', W, async p => {
    for (let i = 0; i < 9; i++) { await p.click('[aria-label=다음]'); await p.waitForTimeout(30); assert.ok(await p.evaluate(() => document.querySelectorAll('.pg:nth-child(2) .cell').length >= 28)); }
    await p.waitForTimeout(900); assert.ok(await p.evaluate(() => [...document.querySelectorAll('.pg')].every(e => e.querySelectorAll('.cell').length >= 28)));
  }),
  act('매주 반복을 정한 뒤 날짜를 바꾸면 요일이 따라온다', W, async p => {
    await p.click('.fab'); await p.fill('.title', '반복'); await p.click('.ed-body >> text=반복 >> nth=0'); await p.click('.rule >> text=매주'); await p.click('.when .pill >> nth=0'); await p.locator('.pane .mg button:not(.out):not(.sel)').nth(3).click(); await save(p); await wait(p);
    const [f] = await get(p, '반복'), [y, m, d] = f.w.s.slice(0, 10).split('-').map(Number); assert.deepEqual(f.w.r.d, [new Date(Date.UTC(y, m - 1, d)).getUTCDay()]);
  }),
  act('편집하는 사이 다른 기기가 바꾼 항목을 덮어쓰지 않는다', W, async p => {
    await p.evaluate(() => put([ev('m', '치과', D(0) + 'T16:00', D(0) + 'T17:00')])); await p.click('.side .tx'); await p.evaluate(() => put([{ id: 'm', t: 'event', f: { title: '교정 치과', w: { s: D(0) + 'T15:00', e: D(0) + 'T16:00', a: false, r: null } } }]));
    await p.fill('[aria-label=장소]', '2층'); await save(p); await wait(p); const [f] = await get(p, '교정 치과'); assert.equal(f.loc, '2층'); assert.equal(f.w.s.slice(11), '15:00');
  }),
  act('편집하는 사이 삭제된 일정을 저장하면 다시 살린다', W, async p => {
    await p.evaluate(() => put([ev('k', '삭제됨', D(0) + 'T16:00', D(0) + 'T17:00')])); await p.click('.side .tx'); await p.evaluate(() => put([{ id: 'k', t: 'event', f: { del: true } }]));
    await p.fill('[aria-label=장소]', '3층'); await save(p); await wait(p); assert.equal((await get(p, '삭제됨')).length, 1); assert.match(await p.textContent('.toast'), /다시 살려서/);
  }),
  act('숨긴 캘린더에는 새로 만들지 않고, 모두 숨겼으면 다시 표시한다', W, async p => {
    const hide = i => p.evaluate(i => { const c = X.calList()[i]; return put([{ id: c.id, t: 'cal', f: { hide: true } }]); }, i); await hide(0); await wait(p);
    await p.fill('.qi input', '첫째'); await p.keyboard.press('Enter'); await wait(p); assert.match(await p.textContent('.side'), /첫째/); const n = await p.evaluate(() => X.calList().length); for (let i = 1; i < n; i++) await hide(i); await wait(p);
    await p.fill('.qi input', '둘째'); await p.keyboard.press('Enter'); await wait(p); assert.match(await p.textContent('.side'), /둘째/); assert.match(await p.textContent('.toast'), /다시 표시/);
  }),
  act('설정의 슬라이더를 끄는 동안 놓치지 않는다', W, async p => {
    await p.click('.sync'); const r = p.locator('input[type=range]'), n = await r.count(); assert.ok(n > 0); for (let i = 0; i < n; i++) await sliderKeeps(p, r.nth(i));
  }),
  act('자정을 넘기는 일정은 시간표에 이틀로 나눠 그린다', W, async p => {
    await p.evaluate(() => put([ev('n', '심야', D(0) + 'T23:00', D(1) + 'T01:00')])); await p.click('nav.top [data-v=day]'); await wait(p); assert.ok(await p.locator('.pg:nth-child(2) .ev >> text=심야').count() === 1); assert.ok(await p.locator('.pg:nth-child(3) .ev >> text=심야').count() === 1); assert.equal(await p.locator('.wk-all .bar').count(), 0);
  }),
  act('종일 일정이 많으면 +n 을 눌러 모두 본다', W, async p => {
    await p.evaluate(() => put(Array.from({ length: 7 }, (_, i) => ev('z' + i, '종일' + i, D(0), D(0), { w: { s: D(0), e: D(0), a: true, r: null } })))); await p.click('nav.top [data-v=week]'); await wait(p); const m = p.locator('.pg:nth-child(2) .wm'); assert.equal(await m.textContent(), '+3'); await m.click();
    assert.ok(await p.evaluate(() => { const s = document.querySelector('.pg:nth-child(2) .scrolly'); return s.scrollHeight <= s.clientHeight + 1; }), '펼쳐도 잘림');
  }),
  act('선택 창의 단추가 누를 만큼 크다', W, async p => {
    await p.evaluate(() => put([ev('q', '큰단추', D(0) + 'T16:00', D(0) + 'T17:00', { w: { s: D(0) + 'T16:00', e: D(0) + 'T17:00', a: false, r: { f: 'D', i: 1 } } })])); await p.click('.side .tx'); await p.click('[aria-label=삭제]'); await wait(p);
    const hs = await p.locator('.dialog .btns .tb').evaluateAll(l => l.map(e => e.offsetHeight)); assert.ok(hs.length === 4 && hs.every(h => h >= 44), hs.join());
    await p.click('text=이 일정만'); await wait(p); assert.equal(await p.locator('.side .tx >> text=큰단추').count(), 0); await p.click('.toast button'); await wait(p); assert.equal(await p.locator('.side .tx >> text=큰단추').count(), 1);
  }),
  act('오늘 끝낸 반복 할 일을 완료 목록에서 되돌린다', W, async p => {
    await p.evaluate(() => put([{ id: 'w', t: 'task', f: { title: '단어', cal: 'cal-1', al: [], done: null, w: { s: D(0), r: { f: 'D', i: 1 } } } }])); await p.click('nav.top [data-v=tasks]'); await p.click('.g-today .check'); await p.waitForTimeout(500);
    assert.equal(await p.locator('.g-today').count(), 0); await p.click('.g-done .gh'); await p.click('.g-done .check'); await p.waitForTimeout(500); assert.equal(await p.locator('.g-today .item').count(), 1); assert.equal(await p.locator('.g-done').count(), 0);
  }),
  act('캘린더 삭제를 되돌린다', W, async p => {
    await p.evaluate(() => put([ev('c', '지워질일', D(0) + 'T16:00', D(0) + 'T17:00')])); await p.click('[aria-label=메뉴]'); await p.locator('.drawer button.lb').first().click(); const n = await p.evaluate(() => X.calList().length);
    await p.locator('.layer:last-of-type >> text=삭제').first().click(); await wait(p); const yes = p.locator('.dialog .btns .tb >> text=삭제'); if (await yes.count()) await yes.last().click(); await wait(p);
    assert.equal(await p.evaluate(() => X.calList().length), n - 1); await p.click('.toast button'); await wait(p); assert.equal(await p.evaluate(() => X.calList().length), n); assert.equal((await get(p, '지워질일')).length, 1);
  }),
  act('760px 창에서 달력 막대에 제목이 보인다', { width: 760, height: 560 }, async p => {
    await p.evaluate(() => put([ev('s', '좁은창', D(0) + 'T16:00', D(0) + 'T17:00')])); await wait(p); await p.setViewportSize({ width: 761, height: 600 }); await wait(p); assert.ok(await p.locator('.pg:nth-child(2) .bar').count() > 0, '막대 없음'); const hs = await p.locator('nav.top button').evaluateAll(l => l.map(e => e.scrollHeight)); assert.ok(hs.every(h => h <= 40), '탭 글자가 두 줄');
    if (process.argv[2]) await p.screenshot({ path: process.argv[2] + '/narrow.png' });
  }),
  act('긴 제목은 세 줄까지만', W, async p => { await p.evaluate(() => put([ev('l', '긴제목'.repeat(60), D(0) + 'T16:00', D(0) + 'T17:00')])); await wait(p); assert.ok(await p.locator('.side .item b').evaluate(e => e.offsetHeight) <= 72); }),
]);
await b.close(); s.close(); console.log(bad ? `실패 ${bad}건` : '조작 점검 모두 통과'); process.exit(bad ? 1 : 0);
