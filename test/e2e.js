// 실행: node test/e2e.js  (Playwright 필요). 기기 두 대가 한 저장소를 쓰는 상황을 재현한다.
const fs = require('fs'), path = require('path'), os = require('os'), assert = require('assert'), { store, net, saved, touch, start } = require('./kit.js');
const Core = require('../app/core.js'), Subjects = require('../app/subjects.js'), Keys = require('../app/keys.js'), out = process.env.SHOTS || fs.mkdtempSync(os.tmpdir() + '/setuk-');
// 단위 시험
assert.equal(Core.bytes('가나 a\n'), 6 + 1 + 1 + 2);
for (const [a, b] of [['나는 많은 것을 느꼈다.', '나는 효소 농도를 비교했다.'], ['', 'a b'], ['a b', ''], ['가 나 다\n라', '가 다\n라 마'], ['같다', '같다']]) {
  const d = Core.diff(a, b); assert.equal(d.filter(x => x[0] !== '+').map(x => x[1]).join(''), a); assert.equal(d.filter(x => x[0] !== '-').map(x => x[1]).join(''), b);
}
{ // 과목 맞춤과 단축키
  const P = Subjects.GRADES.map(g => Subjects.plan(g, null, { '1-1': ['일본어'], '2-1': ['영어Ⅰ'] })), m = (a, b) => Subjects.match(a, b, P)?.name;
  assert.equal(P[0].pairs.length, 7); assert(P[0].pairs.every(x => x.halves.length === 2 && x.halves.every(h => h.limit === 750)));
  assert.equal(m('통합사회', '1학년 1학기'), '통합사회1'); assert.equal(m('통합사회', '1학년 2학기'), '통합사회2'); assert.equal(m('통합사회2', '1학년 1학기'), '통합사회2'); assert.equal(m('체육', '1학년 2학기'), '체육2'); assert.equal(m('영어I', '2학년 1학기'), '영어Ⅰ'); assert.equal(m('진로', '1학년 1학기'), '진로활동'); assert.equal(m('행특', '3학년 2학기'), '행동특성 및 종합의견'); assert.equal(m('천문학', '1학년 1학기'), undefined);
  for (const k in Keys.DEF) assert.equal(Keys.check(k, Keys.DEF[k][2]), '', k);
  Keys.load({ find: 'KeyN', newDraft: 'Slash' }); assert.equal(Keys.get('find'), 'KeyN'); assert.equal(Keys.get('newDraft'), 'Slash'); Keys.load({ find: 'KeyN', x: 'KeyQ', lock: '<b>' }); assert.equal(Keys.get('find'), ''); assert.equal(Keys.get('lock'), 'A-KeyL'); Keys.load();
}
(async () => {
  const { br, srv, errs, device } = await start();
  const wide = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), shot = (p, n, o) => p.waitForTimeout(process.env.SHOTS ? 1000 : 0).then(() => p.screenshot({ path: `${out}/${n}.png`, ...o }));
  const A = await device({ viewport: { width: 1280, height: 860 } }), PASS = '초록 연필 아홉 자루', saveF = p => p.click('#f button.main'), tab = (p, t) => p.click(`[data-do=tab][data-k=${t}]`);
  await shot(A, 'lock');
  await A.fill('[name=a]', '짧다'); await A.fill('[name=b]', '짧다'); await A.click('button.main'); await A.waitForSelector('.err:has-text("10자")');
  await A.fill('[name=a]', PASS); await A.fill('[name=b]', PASS); await A.click('button.main');
  const code = await A.textContent('.code'); await A.check('[name=ok]'); await A.click('button.main'); await A.waitForSelector('.pair >> text=통합사회2');
  assert.equal(await A.locator('.pair').count(), 7); assert.equal(await A.locator('.pair .half').count(), 14); await shot(A, 'home0', { fullPage: true });
  // 과목 칸에서 바로 작성: 과목, 학기, 한도가 정해져 있다
  await A.click('.half:has-text("통합사회1")'); await A.click('summary'); assert.equal(await A.inputValue('[name=slot]'), '1-1|통합사회1'); assert.equal(await A.inputValue('[name=limit]'), '750'); assert.equal(await A.inputValue('[name=title]'), '통합사회1 세특');
  await A.selectOption('[name=slot]', '1-1|통합과학1'); assert.equal(await A.inputValue('[name=title]'), '통합과학1 세특'); await A.selectOption('[name=slot]', '1|행동특성 및 종합의견'); assert.equal(await A.inputValue('[name=limit]'), '900'); await A.selectOption('[name=slot]', '1-1|통합과학1');
  await A.fill('[name=title]', '효소 실험 세특'); await A.fill('[name=text]', '효소 실험을 하며 많은 것을 느꼈다. 결과를 표로 정리함.'); await A.keyboard.press('Control+s'); await A.waitForSelector('h1:has-text("효소 실험 세특")');
  await A.waitForSelector('.pairbar .on:has-text("통합과학1")'); assert(await wide(A));
  // 고쳐 쓰기 세 번
  const T = ['효소 실험을 하며 과산화수소 농도에 따른 반응 속도를 비교함. 결과를 표로 정리함.', '효소 실험에서 과산화수소 농도를 네 단계로 나누어 반응 속도를 비교함. 결과를 표로 정리하고 오차 원인을 분석함.', '효소 실험에서 과산화수소 농도를 네 단계로 나누어 반응 속도를 비교함. 오차 원인을 분석하고 기질 포화 개념과 연결해 설명함.'];
  for (const [i, t] of T.entries()) { await A.keyboard.press('r'); await A.fill('[name=text]', t); if (!i) { await A.waitForSelector('#live del'); await A.fill('[name=why]', '막연한 표현을 실제로 한 일로 바꿈'); await shot(A, 'revise'); } await saveF(A); await A.waitForSelector(`.vers >> text=${i + 1}차 수정`); }
  // 버전 고르기: 누르면 바뀐다
  const paper = () => A.locator('.paper .text').first().textContent(), cur = p => p.textContent('.vers [aria-current] b');
  await A.click('.vers li:last-child button >> nth=0'); assert.equal((await cur(A)).trim(), '원본'); assert.equal(await paper(), '효소 실험을 하며 많은 것을 느꼈다. 결과를 표로 정리함.');
  await A.keyboard.press('ArrowRight'); assert.equal((await cur(A)).trim(), '1차 수정'); await A.waitForSelector('.paper del'); await A.keyboard.press('Shift+ArrowRight'); assert.equal((await cur(A)).trim(), '3차 수정'); await shot(A, 'draft', { fullPage: true });
  // 옆에 띄우기: 아무 두 버전이나
  await A.click('.vers li:last-child .icon'); await A.waitForSelector('.two'); const side = async () => [await A.locator('[data-side=L]').evaluate(x => x.selectedOptions[0].text), await A.locator('[data-side=R]').evaluate(x => x.selectedOptions[0].text)];
  assert.deepEqual(await side(), ['원본', '3차 수정']); assert(await A.locator('.two .paper >> nth=0 >> del').count()); assert(await A.locator('.two .paper >> nth=1 >> ins').count()); assert.equal(await A.locator('.two .paper >> nth=0 >> ins').count(), 0);
  await A.click('.vers li:has-text("1차 수정") button >> nth=0'); assert.deepEqual(await side(), ['1차 수정', '3차 수정']); await A.keyboard.press('w'); await A.keyboard.press('ArrowLeft'); assert.deepEqual(await side(), ['1차 수정', '2차 수정']); await shot(A, 'compare');
  await A.keyboard.press('x'); assert.deepEqual(await side(), ['2차 수정', '1차 수정']); assert(await A.locator('.two .paper >> nth=1 >> del').count(), '앞선 버전이 오른쪽에 있어도 빨강은 앞선 버전에'); await A.selectOption('[data-side=R]', { label: '원본' }); assert.deepEqual(await side(), ['2차 수정', '원본']); await A.keyboard.press('v').catch(() => {}); await A.locator('.two h2, .legend').first().click(); await A.click('text=비교 닫기'); assert.equal(await A.locator('.two').count(), 0);
  // 활동 칸: 새 활동을 만들면 자동으로 연결된다
  await tab(A, 't3'); await A.click('.tabbody >> text=새 활동'); assert.equal(await A.inputValue('[name=slot]'), '1-1|통합과학1'); await A.fill('[name=title]', '카탈레이스 반응 속도 실험'); await A.fill('[name=did]', '과산화수소 농도를 네 단계로 나누어 기체 발생량을 쟀다. <img src=x onerror=alert(1)>'); await A.fill('[name=role]', '측정 간격을 정하고 표로 정리함'); await A.fill('[name=urls]', 'https://example.com/a\njavascript:alert(1)'); await saveF(A);
  await A.waitForSelector('.tabbody .item:has-text("카탈레이스")'); await A.click('.item:has-text("카탈레이스")'); await A.waitForSelector('h1:has-text("카탈레이스")'); assert.equal(await A.locator('a[href^=javascript]').count(), 0); assert.equal(await A.locator('main img').count(), 0);
  // 문서
  const maker = await br.newPage(); await maker.setContent('<h1>보고서 PDF</h1><p>본문</p>'); const pdf = await maker.pdf(); await maker.close();
  const u8 = async b => Buffer.from(await b.arrayBuffer());
  const hwpx = await u8(Core.zip([['Contents/section0.xml', '<s xmlns:hp="x"><hp:p><hp:run><hp:t>한글 문서 본문</hp:t></hp:run></hp:p></s>']]));
  await A.setInputFiles('#up', [{ name: '보고서.pdf', mimeType: 'application/pdf', buffer: pdf }, { name: '초안.hwpx', mimeType: '', buffer: hwpx }, { name: '원본.hwp', mimeType: '', buffer: Buffer.alloc(700000, 7) }]);
  await A.waitForSelector('text=문서 3개를 저장했습니다.'); await A.waitForSelector('.files >> text=원본.hwp');
  const li = n => A.locator('.files li', { hasText: n });
  await li('초안.hwpx').getByText('보기').click(); await A.waitForSelector('#view >> text=한글 문서 본문'); await A.click('dialog >> text=닫기');
  await li('보고서.pdf').getByText('보기').click(); await A.waitForSelector('#view canvas'); await A.waitForTimeout(700);
  assert(await A.evaluate(() => { const c = document.querySelector('#view canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; return d.some((x, i) => i % 4 < 3 && x < 90 && d[i - i % 4 + 3] > 200); }), 'PDF 글자가 그려지지 않음');
  await A.click('dialog >> text=닫기'); await li('원본.hwp').getByText('내려받기').click(); await A.waitForSelector('text=파일을 내보냈습니다.'); fs.writeFileSync(out + '/h.zip', saved['원본.hwp.zip']);
  // 느낌: 다섯 칸에서 바로 적기. 활동에 적은 것도 세특에 함께 보인다
  const jot = (p, k) => p.locator(`textarea[aria-label="${k} 적기"]`);
  await jot(A, '궁금한 점').fill('농도를 높여도 속도가 계속 오르지 않는 점이 이상했다.'); await A.keyboard.press('Control+s'); await A.waitForSelector('.feel:has-text("궁금한 점") li >> text=이상했다');
  await A.goBack(); await A.waitForSelector('.pairbar'); await tab(A, 't2'); assert.equal(await A.locator('.feel').count(), 5); await A.waitForSelector('.feel:has-text("궁금한 점") li >> text=카탈레이스');
  await jot(A, '배운 점').fill('기질이 많아도 효소가 모두 쓰이면 속도가 더 오르지 않는다.'); await A.click('.feel:has-text("배운 점") button.main'); await A.waitForSelector('.feel:has-text("배운 점") li >> text=기질이 많아도'); assert.equal(await jot(A, '배운 점').inputValue(), ''); await shot(A, 'feel', { fullPage: true });
  await tab(A, 't4'); await A.waitForSelector('.tabbody >> text=보고서.pdf'); await shot(A, 'docs');
  // 1과 2: 두 번째 과목, 합산, 이어 보기
  await A.keyboard.press('h'); assert.equal(await A.inputValue('[name=slot]'), '1-2|통합과학2'); await A.fill('[name=text]', '나'.repeat(260)); await A.waitForSelector('#count .near'); assert.equal(await A.locator('#count .over').count(), 0); await A.fill('[name=text]', '나'.repeat(460)); await A.waitForSelector('#count .over'); await A.fill('[name=text]', '나'.repeat(260)); await saveF(A); await A.waitForSelector('.pairbar .on:has-text("통합과학2")'); await A.waitForSelector('.pairbar .near >> text=250자 초과, 합산'); await A.keyboard.press('j'); await A.waitForSelector('.tear'); assert.equal(await A.locator('.join section').count(), 2); await shot(A, 'join'); await A.keyboard.press('h'); await A.waitForSelector('.pairbar .on:has-text("통합과학1")');
  await A.keyboard.press('Escape'); await A.waitForSelector('.pair:has-text("통합과학") .near'); await shot(A, 'home', { fullPage: true });
  // 목록 이동 키와 학년
  await A.keyboard.press('ArrowDown'); await A.keyboard.press('ArrowRight'); assert(await A.evaluate(() => document.activeElement.matches('[data-pick]'))); await A.keyboard.press('2'); await A.waitForSelector('.card >> text=화법과 언어'); await shot(A, 'grade2');
  // 과목 편집
  await A.keyboard.press('e'); await A.click('.pool >> text=물리학'); await A.fill('.addrow input', '<b>천문</b>'); await A.click('.addrow button'); await A.click('.chip:has-text("대수")'); await shot(A, 'subs'); await A.click('dialog >> text=저장 >> nth=-1'); await A.waitForSelector('.card >> text=물리학'); await A.waitForSelector('.card >> text=<b>천문</b>'); assert.equal(await A.locator('.card >> text=대수').count(), 0); await A.keyboard.press('1');
  // 전체 검색
  await A.keyboard.press('/'); await A.fill('#q', '많은 것을'); await A.waitForSelector('#hits >> text=효소 실험 세특'); await shot(A, 'find'); await A.keyboard.press('Enter'); await A.waitForSelector('.pairbar');
  // 단축키 바꾸기
  await A.keyboard.press('Shift+/'); await A.waitForSelector('.kbd'); await A.click('.kline:has-text("고쳐 쓰기")'); await A.keyboard.press('c'); await A.waitForSelector('.knote.bad >> text=이 버전 복사'); await A.keyboard.press('Control+w').catch(() => {}); await A.keyboard.press('q'); await A.waitForSelector('.kline.sel.mine kbd:text-is("Q")'); await shot(A, 'keys'); await A.click('dialog >> text=완료'); await A.waitForSelector('text=단축키를 저장했습니다.'); await A.keyboard.press('r'); assert.equal(await A.locator('#f').count(), 0); await A.keyboard.press('q'); await A.waitForSelector('#f'); await A.keyboard.press('Escape'); await A.waitForSelector('.pairbar');
  // 저장소에 평문이 없어야 한다
  const dump = JSON.stringify([...store]); for (const w of ['효소', '보고서', '통합과학', '천문', 'KeyQ', PASS, code, code.replace(/-/g, '')]) assert(!dump.includes(w), '평문 노출: ' + w);
  // 기기 B (휴대전화 폭)
  const B = await device({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true }); await B.waitForSelector('text=비밀번호를 잊었습니다'); await shot(B, 'lock-m');
  await B.fill('[name=a]', '틀린 비밀번호입니다'); await B.click('button.main'); await B.waitForSelector('text=비밀번호가 맞지 않습니다'); await B.fill('[name=a]', PASS); await B.click('button.main');
  await B.waitForSelector('.half >> text=오차 원인을'); assert(await wide(B)); await shot(B, 'home-m'); await B.click('[data-k="2"]'); await B.waitForSelector('.card >> text=물리학'); await B.click('[data-k="1"]'); await B.click('.half:has-text("통합과학1")'); await B.waitForSelector('.paper ins'); assert(await wide(B)); await shot(B, 'draft-m', { fullPage: true });
  await B.click('[data-do=side]'); await B.waitForSelector('.two'); assert(await wide(B)); await shot(B, 'compare-m', { fullPage: true }); await B.click('text=비교 닫기'); await tab(B, 't2'); assert(await wide(B)); await shot(B, 'feel-m');
  assert.equal(await B.evaluate(() => Keys.get('revise')), 'KeyQ', '단축키 동기화');
  // 적는 중에 다른 기기가 저장해도 쓰던 글과 초점이 남는다
  await jot(B, '느낌').tap(); await B.keyboard.type('쓰는 중'); const nt = async p => { await p.keyboard.press('Alt+3'); await p.click('text=새 느낌'); await p.fill('[name=text]', '다른 기기에서 적은 느낌'); await saveF(p); await p.waitForSelector('.list >> text=다른 기기에서'); }; await nt(A); await B.waitForTimeout(300); assert.equal(await jot(B, '느낌').inputValue(), '쓰는 중'); assert(await B.evaluate(() => document.activeElement.dataset.quick)); await B.keyboard.type(' 계속'); await B.locator('#main h1').tap(); await B.waitForTimeout(500); assert.equal(await jot(B, '느낌').inputValue(), '쓰는 중 계속');
  assert(!(await B.evaluate(() => JSON.stringify(localStorage))).includes('쓰는 중')); await B.reload(); await B.fill('[name=a]', PASS); await B.click('button.main'); await B.waitForSelector('.pairbar'); await tab(B, 't2'); assert.equal(await jot(B, '느낌').inputValue(), '쓰는 중 계속', '새로고침 뒤 복원'); await tab(B, 't1');
  // 동시 수정
  await A.click('nav >> text=세특'); await A.click('.half:has-text("통합과학1")'); await A.click('text=고쳐 쓰기'); await A.fill('[name=text]', 'A가 쓴 글'); await B.click('[data-do=revise]'); assert(await wide(B)); await B.fill('[name=text]', 'B가 쓴 글'); await shot(B, 'revise-m'); await saveF(B); await B.waitForSelector('.vers >> text=4차 수정');
  await A.waitForTimeout(300); assert.equal(await A.inputValue('[name=text]'), 'A가 쓴 글'); await saveF(A); await A.waitForSelector('text=다른 기기에서 새 버전'); await A.click('dialog >> text=저장 >> nth=-1'); await A.waitForSelector('.vers >> text=5차 수정'); await B.waitForSelector('.vers >> text=5차 수정');
  // 최종본, 되돌리기
  await A.click('.vers li:last-child button >> nth=0'); await A.click('text=최종본으로 표시'); await A.waitForSelector('.vers .badge'); await A.click('text=이 버전으로 되돌리기'); await A.click('dialog button.main'); await A.waitForSelector('.vers >> text=6차 수정'); assert((await A.textContent('.paper .text')).includes('많은 것을 느꼈다'));
  // 저장 실패 → 임시 보관 → 새로고침 뒤 복원
  await A.click('text=고쳐 쓰기'); await A.fill('[name=text]', '끊긴 동안 쓴 글'); net.down = true; await saveF(A); await A.waitForSelector('text=임시 보관'); net.down = false;
  assert(!(await A.evaluate(() => JSON.stringify(localStorage))).includes('끊긴')); await A.reload(); await A.fill('[name=a]', PASS); await A.click('button.main'); await A.waitForSelector('.vers'); await A.click('text=고쳐 쓰기'); await A.waitForSelector('#kept:not([hidden])'); assert.equal(await A.inputValue('[name=text]'), '끊긴 동안 쓴 글'); await A.click('text=취소'); await A.waitForTimeout(100); if (await A.locator('dialog[open]').count()) await A.click('dialog >> text=버리기'); await A.waitForSelector('.vers');
  // 예전 형식(과목을 자유롭게 적은 글, 활동에만 묶인 느낌)도 그대로 보인다
  const K = await Core.aes(await Core.unwrap(store.get('meta/vault').pw, PASS, 'pw'), ['encrypt', 'decrypt']), lay = async (c, id, o) => { store.set(`${c}/${id}`, await Core.sealJSON(K, o, `${c}/${id}`)); touch(); };
  for (const [i, s, t] of [['o1', '통합사회', '1학년 2학기'], ['o2', '우주 탐사', '1학년 1학기']]) { await lay('versions', i, { draft: i, text: s + ' 예전 글', who: '내가 직접', why: '', at: 1 }); await lay('entries', i, { type: 'draft', subject: s, term: t, limit: 1500, title: s + ' 예전', links: [], urls: '', made: 1, edited: 1, rev: 'x' }); }
  await A.click('nav >> text=세특'); await A.click('[data-do=grade][data-k="1"]'); await A.waitForSelector('.half:has-text("통합사회2") >> text=통합사회 예전 글'); await A.waitForSelector('.shelf:has-text("편제표에 없는 과목") >> text=우주 탐사 예전');
  // 백업
  await A.click('nav >> text=관리'); await shot(A, 'manage'); await A.click('text=전체 백업'); await A.waitForSelector('text=파일을 내보냈습니다.'); const bk = Object.keys(saved).find(x => x.startsWith('세특기록장')); fs.writeFileSync(out + '/b.zip', saved[bk]);
  // 비밀번호 변경, 복구 코드
  await A.fill('[name=o]', PASS); await A.fill('#pwf [name=a]', '새로 정한 비밀번호 하나'); await A.fill('#pwf [name=b]', '새로 정한 비밀번호 하나'); await A.click('text=비밀번호 바꾸기'); await A.waitForSelector('text=비밀번호를 바꿨습니다.'); await A.click('#lock'); assert.equal((await A.innerHTML('#main')), '');
  await A.fill('[name=a]', PASS); await A.click('button.main'); await A.waitForSelector('text=맞지 않습니다'); await A.click('#forgot'); await A.fill('[name=c]', code.toLowerCase()); await A.fill('[name=a]', '복구로 정한 비밀번호'); await A.fill('[name=b]', '복구로 정한 비밀번호'); await A.click('button.main'); await A.waitForSelector('#app:not([hidden])');
  // 삭제
  await A.click('nav >> text=활동'); await A.click('.item'); await A.click('.top button.warn'); await A.click('dialog >> text=옮기기'); await A.waitForSelector('text=한 일을 적어 두세요'); await A.click('nav >> text=관리'); await A.click('text=영구 삭제'); await A.click('dialog >> text=영구 삭제 >> nth=-1'); await A.waitForSelector('text=비어 있습니다.'); assert.equal([...store.keys()].filter(k => /^(chunks|files)/.test(k)).length, 0);
  await A.emulateMedia({ colorScheme: 'dark' }); await A.click('nav >> text=세특'); await shot(A, 'home-dark'); await A.click('.half:has-text("통합과학1")'); await A.waitForSelector('.paper'); await A.click('.vers li:last-child .icon'); await shot(A, 'dark');
  assert.deepEqual(errs, []); console.log('모두 통과', out); await br.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
