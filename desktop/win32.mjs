// 위젯을 바탕화면에 붙인다: 소유자를 바탕화면(Progman)으로 바꾸면 Win+D 에도 사라지지 않고,
// 맨 뒤로 보내면 다른 창을 가리지 않는다.
let u;
async function load() {
  if (u !== undefined) return u;
  try {
    const k = (await import('koffi')).default, d = k.load('user32.dll');
    u = { find: d.func('intptr __stdcall FindWindowW(str16 c, str16 t)'), long: d.func('intptr __stdcall SetWindowLongPtrW(intptr h, int i, intptr v)'),
      pos: d.func('bool __stdcall SetWindowPos(intptr h, intptr a, int x, int y, int w, int t, uint f)'),
      fg: d.func('intptr __stdcall GetForegroundWindow()'), cls: d.func('int __stdcall GetClassNameW(intptr h, void *b, int n)'),
      at: d.func('intptr __stdcall WindowFromPoint(int64 p)'), root: d.func('intptr __stdcall GetAncestor(intptr h, uint f)') };
  } catch (e) { console.error('user32', e.message); u = null; }
  return u;
}
const handle = win => win.getNativeWindowHandle().readBigInt64LE(0);
export async function attach(win, on) {
  if (process.platform !== 'win32') return false;
  const x = await load(); if (!x || win.isDestroyed()) return false;
  x.long(handle(win), -8, on ? x.find('Progman', null) : 0); if (on) sink(win); return true;
}
/** 위젯은 누르면 앞으로 나온다. 그 뒤(또는 Win+D 를 풀었을 때) 다른 창을 쓰기 시작하면 다시 맨 뒤로 보낸다 */
let last = 0n; const buf = Buffer.alloc(256);
export function settle(win) {
  if (!u || win.isDestroyed()) return; const h = BigInt(u.fg()); if (h === last) return; last = h;
  if (!h || h === handle(win)) return; const c = buf.toString('utf16le', 0, u.cls(h, buf, 127) * 2);
  if (c !== 'Progman' && c !== 'WorkerW') sink(win); // 바탕화면이 앞에 나와 있을 때 내리면 위젯이 그 밑에 깔린다
}
/** 위젯 가운데가 다른 창에 가려지지 않고 보이는가 (자동 점검용) */
export function onTop(win, x, y) { return BigInt(u.root(u.at(BigInt(y) << 32n | BigInt(x)), 2)) === handle(win); }
function sink(win) { if (u && !win.isDestroyed()) u.pos(handle(win), 1, 0, 0, 0, 0, 0x13); }
