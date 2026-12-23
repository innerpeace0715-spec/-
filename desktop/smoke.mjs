// 자동 점검: 실제 앱을 띄워 위젯·알람 창을 열고 캡처한 뒤 결과를 남긴다 (--smoke=폴더)
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const wait = ms => new Promise(r => setTimeout(r, ms));
export async function run({ dir, eng, calls, win, quit }) {
  const out = {}, ok = (k, v) => { out[k] = v; console.log((v ? 'ok   ' : 'FAIL ') + k); };
  const until = async (f, ms = 8000) => { for (const t = Date.now(); Date.now() - t < ms; await wait(50)) if (await f()) return true; return false; };
  const shot = async (n, w) => fs.writeFileSync(path.join(dir, n + '.png'), (await w.webContents.capturePage()).toPNG());
  const desk = n => { if (process.platform === 'win32') try { execFileSync('powershell', ['-NoProfile', '-Command', `Add-Type -A System.Windows.Forms,System.Drawing;$b=[Windows.Forms.Screen]::PrimaryScreen.Bounds;$i=New-Object Drawing.Bitmap $b.Width,$b.Height;[Drawing.Graphics]::FromImage($i).CopyFromScreen(0,0,0,0,$i.Size);$i.Save('${path.join(dir, n + '.png')}')`]); } catch (e) { console.log(e.message); } };
  const key = s => { if (process.platform === 'win32') execFileSync('powershell', ['-NoProfile', '-Command', s]); };
  const js = (w, c) => w.webContents.executeJavaScript(c);
  try {
    const now = new Date(Math.ceil((Date.now() + 3000) / 6e4) * 6e4), p = n => String(n).padStart(2, '0'), d = `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`, hm = `${p(now.getHours())}:${p(now.getMinutes())}`;
    ok('메인 창', await until(() => win().main?.isVisible())); ok('위젯 창', await until(() => win().widget?.isVisible()));
    await until(() => js(win().main, "document.documentElement.classList.contains('ready')")); await until(() => js(win().widget, "document.documentElement.classList.contains('ready')"));
    calls.commit([{ id: 's1', t: 'event', f: { title: '스모크 일정', cal: 'cal-2', w: { s: `${d}T${hm}`, e: `${d}T${hm}`, a: false, r: null }, al: [0], as: 'full' } }, { id: 's2', t: 'task', f: { title: '스모크 할 일', cal: 'cal-1', w: { s: d, r: null }, al: [], done: null } }]);
    ok('메인에 표시', await until(() => js(win().main, "document.body.innerText.includes('스모크 일정')"))); ok('위젯에 표시', await until(() => js(win().widget, "document.body.innerText.includes('스모크 할 일')")));
    await wait(700); await shot('main', win().main); await shot('widget', win().widget);
    win().main.hide(); await wait(500); desk('desktop-widget');
    if (process.platform === 'win32') { key('(New-Object -ComObject Shell.Application).ToggleDesktop()'); await wait(1200); desk('desktop-after-win-d'); key('(New-Object -ComObject Shell.Application).ToggleDesktop()'); await wait(800); }
    await js(win().widget, "document.querySelector('.check').click()"); ok('위젯에서 완료', await until(() => !!eng.store.recs.get('s2').f.done));
    calls.test('noti'); ok('알림 팝업', await until(() => win().alarm?.isVisible())); await wait(700); await shot('popup', win().alarm); desk('desktop-popup'); calls.alarmAct('dismiss');
    ok('예약 알람이 전체 화면으로 울림', await until(() => win().alarm?.isVisible(), 70000)); await wait(900);
    const sz = win().alarm.getBounds(), { screen } = await import('electron'); ok('화면 전체를 덮음', sz.width >= screen.getPrimaryDisplay().bounds.width - 2 && sz.height >= screen.getPrimaryDisplay().bounds.height - 2);
    ok('알람 제목', await js(win().alarm, "document.body.innerText.includes('스모크 일정')")); ok('소리 재생', await js(win().alarm, 'window.__playing()'));
    await shot('alarm', win().alarm); desk('desktop-alarm'); calls.alarmAct('snooze', 5); ok('다시 울림 예약', eng.snoozed.length === 1 && !win().alarm);
  } catch (e) { out.error = String(e.stack); console.log(e.stack); }
  fs.writeFileSync(path.join(dir, 'result.json'), JSON.stringify(out, null, 1)); console.log(Object.values(out).every(v => v === true) ? 'SMOKE PASS' : 'SMOKE FAIL'); quit();
}
