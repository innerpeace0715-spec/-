// 위젯을 바탕화면에 붙인다: 소유자를 바탕화면(Progman)으로 바꾸면 Win+D 에도 사라지지 않고,
// 맨 뒤로 보내면 다른 창을 가리지 않는다.
let u;
async function load() {
  if (u !== undefined) return u;
  try {
    const k = (await import('koffi')).default, d = k.load('user32.dll');
    u = { find: d.func('intptr __stdcall FindWindowW(str16 c, str16 t)'), long: d.func('intptr __stdcall SetWindowLongPtrW(intptr h, int i, intptr v)'),
      pos: d.func('bool __stdcall SetWindowPos(intptr h, intptr a, int x, int y, int w, int t, uint f)') };
  } catch (e) { console.error('user32', e.message); u = null; }
  return u;
}
const handle = win => win.getNativeWindowHandle().readBigInt64LE(0);
export async function attach(win, on) {
  if (process.platform !== 'win32') return false;
  const x = await load(); if (!x || win.isDestroyed()) return false;
  x.long(handle(win), -8, on ? x.find('Progman', null) : 0); if (on) sink(win); return true;
}
export function sink(win) { if (u && !win.isDestroyed()) u.pos(handle(win), 1, 0, 0, 0, 0, 0x13); }
