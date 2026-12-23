// 실행: node test/e2e.js  (Playwright 필요). 기기 두 대가 한 저장소를 쓰는 상황을 재현한다.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), http = require('http'), os = require('os'), assert = require('assert');
const Core = require('../app/core.js'), root = path.join(__dirname, '../app'), out = process.env.SHOTS || fs.mkdtempSync(os.tmpdir() + '/setuk-');
// 단위 시험
assert.equal(Core.bytes('가나 a\n'), 6 + 1 + 1 + 2);
for (const [a, b] of [['나는 많은 것을 느꼈다.', '나는 효소 농도를 비교했다.'], ['', 'a b'], ['a b', ''], ['가 나 다\n라', '가 다\n라 마'], ['같다', '같다']]) {
  const d = Core.diff(a, b); assert.equal(d.filter(x => x[0] !== '+').map(x => x[1]).join(''), a); assert.equal(d.filter(x => x[0] !== '-').map(x => x[1]).join(''), b);
}
const store = new Map(); let ver = 0, down = false;
const mock = () => {
  const snap = (id, r, full) => ({ id, exists: !!r, data: () => r && r.d, metadata: { fromCache: false } });
  const err = async p => { const r = await p; if (r && r.err) throw { code: r.err }; return r; };
  const doc = p => ({ get: async () => snap(p.split('/').pop(), (await err(_db('get', p))).r), set: d => err(_db('set', p, d)), update: d => err(_db('update', p, d)), delete: () => err(_db('delete', p)) });
  const coll = p => ({ limit: () => coll(p), get: async () => { const r = (await err(_db('list', p))).r; return { size: r.length, docs: r.map(x => snap(x.id, x)) }; },
    onSnapshot(f) { let last = -1, on = true; (async () => { while (on) { const q = await _db('list', p); if (on && !q.err && q.ver !== last) { last = q.ver; f({ docs: q.r.map(x => snap(x.id, x)), size: q.r.length, metadata: { fromCache: false } }); } await new Promise(r => setTimeout(r, 60)); } })(); return () => on = false; } });
  window.claude = { use: async n => n === 'db' ? { doc, collection: coll } : n === 'downloads' ? { save: async ({ filename, data }) => { const u = new Uint8Array(await new Blob([data]).arrayBuffer()); let s = ''; for (const b of u) s += String.fromCharCode(b); await _save(filename, btoa(s)); } } : null };
};
const saved = {};
const api = (op, p, d) => {
  if (down) return { err: 'revoked' };
  if (op === 'list') return { ver, r: [...store].filter(([k]) => k.slice(0, k.lastIndexOf('/')) === p).map(([k, v]) => ({ id: k.split('/').pop(), d: v })) };
  if (op === 'get') return { r: store.has(p) ? { d: store.get(p) } : null };
  ver++; if (op === 'delete') store.delete(p); else { assert(JSON.stringify(d).length <= 262144, '문서 크기 초과'); store.set(p, op === 'update' ? { ...store.get(p), ...d } : d); } return {};
};
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' }[path.extname(f)] || 'text/plain' }); fs.createReadStream(f).pipe(r); }).listen(0);
  const url = 'http://localhost:' + srv.address().port + '/', br = await chromium.launch(), errs = [];
  const device = async o => { const c = await br.newContext({ locale: 'ko-KR', ...o }), p = await c.newPage(); await p.route(/fonts\.g/, r => r.abort()); p.on('pageerror', e => errs.push(e.message)); await p.exposeFunction('_db', api); await p.exposeFunction('_save', (n, b) => { saved[n] = Buffer.from(b, 'base64'); }); await p.addInitScript(mock); await p.goto(url); return p; };
  const wide = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const A = await device({ viewport: { width: 1280, height: 860 } }), PASS = '초록 연필 아홉 자루';
  await A.fill('[name=a]', '짧다'); await A.fill('[name=b]', '짧다'); await A.click('button.main'); await A.waitForSelector('.err:has-text("10자")');
  await A.fill('[name=a]', PASS); await A.fill('[name=b]', PASS); await A.click('button.main');
  const code = await A.textContent('.code'); await A.check('[name=ok]'); await A.click('button.main'); await A.waitForSelector('text=첫 작성안을');
  // 활동
  await A.click('nav >> text=활동'); await A.click('text=새 활동'); await A.fill('[name=title]', '카탈레이스 반응 속도 실험'); await A.fill('[name=subject]', '통합과학'); await A.fill('[name=did]', '과산화수소 농도를 네 단계로 나누어 기체 발생량을 쟀다. <img src=x onerror=alert(1)>'); await A.fill('[name=role]', '측정 간격을 정하고 표로 정리함'); await A.fill('[name=urls]', 'https://example.com/a\njavascript:alert(1)'); await A.click('#f button.main');
  await A.waitForSelector('h1:has-text("카탈레이스")'); assert.equal(await A.locator('a[href^=javascript]').count(), 0); assert.equal(await A.locator('main img').count(), 0);
  // 문서
  const maker = await br.newPage(); await maker.setContent('<h1>보고서 PDF</h1><p>본문</p>'); const pdf = await maker.pdf(); await maker.close();
  const u8 = async b => Buffer.from(await b.arrayBuffer());
  const hwpx = await u8(Core.zip([['Contents/section0.xml', '<s xmlns:hp="x"><hp:p><hp:run><hp:t>한글 문서 본문</hp:t></hp:run></hp:p></s>']]));
  const big = Buffer.alloc(700000, 7);
  await A.setInputFiles('#up', [{ name: '보고서.pdf', mimeType: 'application/pdf', buffer: pdf }, { name: '초안.hwpx', mimeType: '', buffer: hwpx }, { name: '원본.hwp', mimeType: '', buffer: big }]);
  await A.waitForSelector('text=문서 3개를 저장했습니다.'); await A.waitForSelector('.files >> text=원본.hwp');
  const li = n => A.locator('.files li', { hasText: n });
  await li('초안.hwpx').getByText('보기').click(); await A.waitForSelector('#view >> text=한글 문서 본문'); await A.click('dialog >> text=닫기');
  await li('보고서.pdf').getByText('보기').click(); await A.waitForSelector('#view canvas'); await A.waitForTimeout(700);
  assert(await A.evaluate(() => { const c = document.querySelector('#view canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; return d.some((x, i) => i % 4 < 3 && x < 90 && d[i - i % 4 + 3] > 200); }), 'PDF 글자가 그려지지 않음');
  await A.screenshot({ path: out + '/pdf.png' }); await A.click('dialog >> text=닫기');
  await li('원본.hwp').getByText('내려받기').click(); await A.waitForSelector('text=파일을 내보냈습니다.'); fs.writeFileSync(out + '/h.zip', saved['원본.hwp.zip']);
  // 느낌
  await A.click('text=느낌 적기'); await A.fill('[name=text]', '농도를 높여도 속도가 계속 오르지 않는 점이 이상했다.'); await A.click('#f button.main'); await A.waitForSelector('.list >> text=이상했다');
  // 세특
  await A.click('nav >> text=세특'); await A.click('text=새 작성안'); await A.fill('[name=subject]', '통합과학'); await A.fill('[name=title]', '효소 실험 세특'); await A.fill('[name=text]', '효소 실험을 하며 많은 것을 느꼈다. 결과를 표로 정리함.'); await A.check('[name=links]'); await A.click('#f button.main'); await A.waitForSelector('h1:has-text("효소 실험 세특")');
  await A.click('text=고쳐 쓰기'); await A.fill('[name=text]', '효소 실험을 하며 과산화수소 농도에 따른 반응 속도를 비교함. 결과를 표로 정리하고 오차 원인을 분석함.'); await A.fill('[name=why]', '막연한 표현을 실제로 한 일로 바꿈'); await A.click('#f button.main');
  await A.waitForSelector('.paper del'); await A.waitForSelector('.vers >> text=1차 수정'); assert(await wide(A)); await A.waitForTimeout(4600); await A.screenshot({ path: out + '/draft.png', fullPage: true });
  // 저장소에 평문이 없어야 한다
  const dump = JSON.stringify([...store]); for (const w of ['효소', '보고서', '통합과학', PASS, code, code.replace(/-/g, '')]) assert(!dump.includes(w), '평문 노출: ' + w);
  // 기기 B
  const B = await device({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true }); await B.waitForSelector('text=비밀번호를 잊었습니다'); await B.screenshot({ path: out + '/lock-m.png' });
  await B.fill('[name=a]', '틀린 비밀번호입니다'); await B.click('button.main'); await B.waitForSelector('text=비밀번호가 맞지 않습니다'); await B.fill('[name=a]', PASS); await B.click('button.main');
  await B.waitForSelector('.item >> text=효소 실험 세특'); assert(await wide(B)); await B.screenshot({ path: out + '/list-m.png' }); await B.click('.item'); await B.waitForSelector('.paper ins'); assert(await wide(B)); await B.screenshot({ path: out + '/draft-m.png', fullPage: true });
  // 동시 수정: A가 쓰는 동안 B가 저장
  await A.click('text=고쳐 쓰기'); await A.fill('[name=text]', 'A가 쓴 글'); await B.click('text=고쳐 쓰기'); assert(await wide(B)); await B.fill('[name=text]', 'B가 쓴 글'); await B.click('#f button.main'); await B.waitForSelector('.vers >> text=2차 수정');
  await A.waitForTimeout(300); assert.equal(await A.inputValue('[name=text]'), 'A가 쓴 글'); await A.click('#f button.main'); await A.waitForSelector('text=다른 기기에서 새 버전'); await A.click('dialog >> text=저장 >> nth=-1'); await A.waitForSelector('.vers >> text=3차 수정'); await B.waitForSelector('.vers >> text=3차 수정');
  // 되돌리기
  await A.click('.vers li:last-child button'); await A.click('text=이 버전으로 되돌리기'); await A.click('dialog button.main'); await A.waitForSelector('.vers >> text=4차 수정'); assert((await A.textContent('.paper')).includes('많은 것을 느꼈다'));
  // 저장 실패 → 임시 보관 → 새로고침 뒤 복원
  await A.click('text=고쳐 쓰기'); await A.fill('[name=text]', '끊긴 동안 쓴 글'); down = true; await A.click('#f button.main'); await A.waitForSelector('text=임시 보관'); down = false;
  assert(!(await A.evaluate(() => JSON.stringify(localStorage))).includes('끊긴')); await A.reload(); await A.fill('[name=a]', PASS); await A.click('button.main'); await A.waitForSelector('.vers'); await A.click('text=고쳐 쓰기'); await A.waitForSelector('#kept:not([hidden])'); assert.equal(await A.inputValue('[name=text]'), '끊긴 동안 쓴 글'); await A.click('text=취소'); await A.waitForTimeout(100); if (await A.locator('dialog[open]').count()) await A.click('dialog >> text=버리기');
  // 백업
  await A.click('nav >> text=관리'); await A.click('text=전체 백업'); await A.waitForSelector('text=파일을 내보냈습니다.'); const bk = Object.keys(saved).find(x => x.startsWith('세특기록장')); fs.writeFileSync(out + '/b.zip', saved[bk]);
  // 비밀번호 변경, 복구 코드
  await A.fill('[name=o]', PASS); await A.fill('#pwf [name=a]', '새로 정한 비밀번호 하나'); await A.fill('#pwf [name=b]', '새로 정한 비밀번호 하나'); await A.click('text=비밀번호 바꾸기'); await A.waitForSelector('text=비밀번호를 바꿨습니다.'); await A.click('#lock'); assert.equal((await A.innerHTML('#main')), '');
  await A.fill('[name=a]', PASS); await A.click('button.main'); await A.waitForSelector('text=맞지 않습니다'); await A.click('#forgot'); await A.fill('[name=c]', code.toLowerCase()); await A.fill('[name=a]', '복구로 정한 비밀번호'); await A.fill('[name=b]', '복구로 정한 비밀번호'); await A.click('button.main'); await A.waitForSelector('#app:not([hidden])');
  // 삭제
  await A.click('nav >> text=활동'); await A.click('.item'); await A.click('button.warn:has-text("삭제") >> nth=0'); await A.click('dialog >> text=옮기기'); await A.waitForSelector('text=한 일을 적어 두세요'); await A.click('nav >> text=관리'); await A.click('text=영구 삭제'); await A.click('dialog >> text=영구 삭제 >> nth=-1'); await A.waitForSelector('text=비어 있습니다.'); assert.equal([...store.keys()].filter(k => /^(chunks|files)/.test(k)).length, 0);
  await A.emulateMedia({ colorScheme: 'dark' }); await A.click('nav >> text=세특'); await A.click('.item'); await A.waitForSelector('.paper'); await A.screenshot({ path: out + '/dark.png' });
  await A.emulateMedia({ colorScheme: 'light' }); await A.click('#lock'); await A.screenshot({ path: out + '/lock.png' });
  assert.deepEqual(errs, []); console.log('모두 통과', out); await br.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
