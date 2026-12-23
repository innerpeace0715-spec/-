// 브라우저 미리보기용 정적 서버: npm run web → http://127.0.0.1:5173/ui/
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = new URL('../web/', import.meta.url).pathname, T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.gs': 'text/plain' };
export const serve = port => http.createServer((q, r) => {
  const f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0])) + (q.url.split('?')[0].endsWith('/') ? 'index.html' : ''));
  if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404).end(); return; }
  r.writeHead(200, { 'Content-Type': (T[path.extname(f)] || 'application/octet-stream') + '; charset=utf-8', 'Cache-Control': 'no-store' }); fs.createReadStream(f).pipe(r);
}).listen(port, '127.0.0.1');
if (process.argv[1] === new URL(import.meta.url).pathname) { serve(5173); console.log('http://127.0.0.1:5173/ui/'); }
