import { createRequire } from 'node:module'; import { serve } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright'), out = process.argv[2] || '.', s = serve(5199);
const b = await chromium.launch(), errs = [];
const seed = `(async()=>{const {backend:B}=await import('./backend.js');const {today,fmtDay}=await import('../core/time.js');const t=today(),d=n=>fmtDay(t+n);const ev=(id,title,cal,s,e,a,r,x={})=>({id,t:'event',f:{title,cal,w:{s,e,a,r:r||null},al:[10],...x}});const tk=(id,title,cal,s,x={},r)=>({id,t:'task',f:{title,cal,w:s?{s,r:r||null}:null,al:s?[60]:[],done:null,...x}});
await B.call('commit',[ev('a','수학학원','cal-3',d(0)+'T18:00',d(0)+'T20:00',false,{f:'W',i:1,d:[1,3,5]},{loc:'2층 3강의실'}),ev('b','기말고사','cal-2',d(2),d(5),true),ev('c','생명과학 동아리','cal-2',d(1)+'T16:30',d(1)+'T17:30',false),ev('c2','상담','cal-1',d(1)+'T17:00',d(1)+'T18:00',false),ev('d','가족 여행','cal-4',d(8),d(10),true),ev('e','치과','cal-4',d(0)+'T16:00',d(0)+'T16:30',false),ev('f','봉사활동','cal-1',d(0)+'T10:00',d(0)+'T12:00',false),ev('g','스터디','cal-1',d(0)+'T13:00',d(0)+'T14:00',false),
tk('t1','영어 단어 100개','cal-1',d(0),{},{f:'D',i:1}),tk('t2','통합과학 보고서','cal-2',d(1)+'T23:59',{star:true,loc:'통합과학'}),tk('t3','국어 학습지','cal-2',d(-2)),tk('t4','책 반납하기','cal-4',null),tk('t5','체육복 챙기기','cal-4',d(0),{done:new Date().toISOString()})])})()`;
async function shot(name, vp, fn, o = {}) {
  const c = await b.newContext({ viewport: vp, locale: 'ko-KR', timezoneId: 'Asia/Seoul', ...o }), p = await c.newPage();
  p.on('pageerror', e => errs.push(name + ': ' + e.message)); p.on('console', m => m.type() === 'error' && errs.push(name + ': ' + m.text()));
  await p.goto('http://127.0.0.1:5199/ui/'); await p.waitForSelector('.ready'); await p.evaluate(seed); await p.waitForTimeout(150); await fn?.(p); await p.waitForTimeout(450); await p.screenshot({ path: `${out}/${name}.png` }); await c.close();
}
const W = { width: 1280, height: 800 }, P = { width: 800, height: 1280 }, t = { hasTouch: true, isMobile: true };
await Promise.all([shot('month', W), shot('month-dark', W, null, { colorScheme: 'dark' }), shot('tab-portrait', P, null, t), shot('phone', { width: 390, height: 844 }, null, t),
  shot('week', W, p => p.click('nav.top [data-v=week]')), shot('tasks', W, p => p.click('nav.top [data-v=tasks]')),
  shot('editor', W, async p => { await p.click('.side .item .tx >> nth=0'); await p.click('text=반복 >> nth=0'); }), shot('editor-touch', P, async p => { await p.tap('.fab'); await p.tap('.when .pill >> nth=1'); }, t),
  shot('settings', W, p => p.click('.sync')), shot('drawer', W, p => p.click('[aria-label=메뉴]')), shot('alarm', W, async p => { await p.click('.sync'); await p.click('text=전체 화면 >> nth=-1'); }),
  shot('quick', W, p => p.fill('.qi input', '내일 오후 3시 수학 보강'))]);
await b.close(); s.close(); console.log(errs.length ? errs.join('\n') : '콘솔 오류 없음');
