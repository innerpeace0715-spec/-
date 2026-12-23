// 시험 공통 부품: window.claude 흉내, 저장소, 기기 만들기
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), http = require('http'), assert = require('assert'), root = path.join(__dirname, '../app');
const store = new Map(), net = { down: false, slow: 0 }; let ver = 0;
const mock = () => {
  const snap = (id, r, full) => ({ id, exists: !!r, data: () => r && r.d, metadata: { fromCache: false } });
  const err = async p => { const r = await p; if (r && r.err) throw { code: r.err }; return r; };
  const doc = p => ({ get: async () => snap(p.split('/').pop(), (await err(_db('get', p))).r), set: d => err(_db('set', p, d)), update: d => err(_db('update', p, d)), delete: () => err(_db('delete', p)) });
  const coll = p => ({ limit: () => coll(p), get: async () => { const r = (await err(_db('list', p))).r; return { size: r.length, docs: r.map(x => snap(x.id, x)) }; },
    onSnapshot(f) { let last = -1, on = true; (async () => { while (on) { const q = await _db('list', p); if (on && !q.err && q.ver !== last) { last = q.ver; f({ docs: q.r.map(x => snap(x.id, x)), size: q.r.length, metadata: { fromCache: false } }); } await new Promise(r => setTimeout(r, 60)); } })(); return () => on = false; } });
  window.claude = { use: async n => n === 'db' ? { doc, collection: coll } : n === 'downloads' ? { save: async ({ filename, data }) => { const u = new Uint8Array(await new Blob([data]).arrayBuffer()); let s = ''; for (const b of u) s += String.fromCharCode(b); await _save(filename, btoa(s)); } } : null };
};
const saved = {};
const api = async (op, p, d) => {
  if (net.slow && op !== 'list') await new Promise(r => setTimeout(r, net.slow));
  if (net.down) return { err: 'revoked' };
  if (op === 'list') return { ver, r: [...store].filter(([k]) => k.slice(0, k.lastIndexOf('/')) === p).map(([k, v]) => ({ id: k.split('/').pop(), d: v })) };
  if (op === 'get') return { r: store.has(p) ? { d: store.get(p) } : null };
  ver++; if (op === 'delete') store.delete(p); else { assert(JSON.stringify(d).length <= 262144, '문서 크기 초과'); store.set(p, op === 'update' ? { ...store.get(p), ...d } : d); } return {};
};
const touch = () => { ver++; };
async function start() {
  const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' }[path.extname(f)] || 'text/plain' }); fs.createReadStream(f).pipe(r); }).listen(0);
  const url = 'http://localhost:' + srv.address().port + '/', br = await chromium.launch(), errs = [];
  const device = async (o, same) => { const c = same || await br.newContext({ locale: 'ko-KR', ...o }), p = await c.newPage(); p.setDefaultTimeout(8000); await p.route(/fonts\.g/, r => r.abort()); p.on('pageerror', e => errs.push(e.message)); await p.route(/mine\.js/, r => r.fulfill({ contentType: 'text/javascript', body: "window.MINE={entry:2026,picks:{'1-1':['일본어'],'1-2':['심화 일본어'],'2-1':['화법과 언어','대수'],'2-2':['문학','기하']}}" })); await p.clock.install({ time: new Date('2026-12-23T12:00:00+09:00') }); await p.exposeFunction('_db', api); await p.exposeFunction('_save', (n, b) => { saved[n] = Buffer.from(b, 'base64'); }); await p.addInitScript(mock); await p.goto(url); return p; };
  return { br, srv, errs, device };
}
module.exports = { store, net, saved, touch, start };
