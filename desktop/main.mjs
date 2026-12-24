import { app, BrowserWindow, Menu, Notification, Tray, clipboard, dialog, ipcMain, nativeImage, nativeTheme, net, powerMonitor, protocol, safeStorage, screen, shell } from 'electron';
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { Files } from './files.mjs'; import { attach, settle } from './win32.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const WEB = fs.existsSync(path.join(here, 'web')) ? path.join(here, 'web') : path.join(here, '..', 'web');
const core = f => import(pathToFileURL(path.join(WEB, 'core', f)).href);
const smoke = process.argv.find(a => a.startsWith('--smoke='))?.slice(8);
if (smoke) app.setPath('userData', path.join(smoke, 'profile'));

app.setAppUserModelId('kr.haru.calendar');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
if (!app.requestSingleInstanceLock()) app.exit(0);

let eng, files, main, widget, alarm, tray, quitting = false, pendingLink = null;
const HOME = 'app://haru/ui/';
const all = () => BrowserWindow.getAllWindows();
const send = (t, d) => { for (const w of all()) if (!w.webContents.isDestroyed()) w.webContents.send('ev', t, d); };
const prefs = { preload: path.join(here, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false };
const icon = nativeImage.createFromPath(path.join(here, 'icon.png'));
const isDark = () => eng.settings.theme === 'dark' || (eng.settings.theme !== 'light' && nativeTheme.shouldUseDarkColors);
const overlay = () => ({ color: isDark() ? '#000000' : '#f2f3f7', symbolColor: isDark() ? '#f5f6f8' : '#0b0c0f', height: 44 });

function guard(w) {
  w.webContents.on('will-navigate', e => e.preventDefault());
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  return w;
}
/** 저장된 창 위치가 지금 연결된 모니터 밖이면 버린다 (모니터를 뽑았을 때) */
function onScreen(b) {
  if (!b) return null; const a = screen.getDisplayMatching(b).workArea;
  const w = Math.min(b.x + b.width, a.x + a.width) - Math.max(b.x, a.x), h = Math.min(b.y + b.height, a.y + a.height) - Math.max(b.y, a.y);
  return w > 80 && h > 60 ? b : null;
}
const remember = (w, key) => { let t; const f = () => { clearTimeout(t); t = setTimeout(() => { if (!w.isDestroyed() && !w.isMaximized() && !w.isMinimized()) eng.set({ [key]: w.getBounds() }); }, 400); }; w.on('move', f); w.on('resize', f); };

function openMain(link) {
  if (link) pendingLink = link;
  if (main) { if (main.isMinimized()) main.restore(); main.show(); main.focus(); if (link) { send('link', link); pendingLink = null; } return; }
  main = guard(new BrowserWindow({ width: 1240, height: 820, ...onScreen(eng.settings.mainBounds), minWidth: 420, minHeight: 560, show: false, icon, title: '하루캘린더', backgroundColor: overlay().color, titleBarStyle: 'hidden', titleBarOverlay: overlay(), webPreferences: prefs }));
  main.once('ready-to-show', () => main.show()); remember(main, 'mainBounds');
  main.on('close', e => {
    if (quitting) return; e.preventDefault(); main.hide();
    if (!eng.settings.trayHint) { eng.set({ trayHint: true }); new Notification({ title: '하루캘린더가 계속 실행 중입니다', body: '알림을 울리기 위해 작업 표시줄 오른쪽(트레이)에 남아 있습니다.', icon }).show(); }
  });
  main.on('closed', () => { main = null; }); main.loadURL(HOME + 'index.html');
}

// ── 바탕화면 위젯 ──
let pinned = false;
function openWidget() {
  if (widget || quitting) return; const a = screen.getPrimaryDisplay().workArea, s = eng.settings;
  const w = widget = guard(new BrowserWindow({ width: 340, height: 560, x: a.x + a.width - 364, y: a.y + 24, ...onScreen(s.widgetBounds), minWidth: 260, minHeight: 220, frame: false, transparent: true, hasShadow: false, skipTaskbar: true, maximizable: false, minimizable: false, fullscreenable: false, show: false, title: '하루캘린더 위젯', icon, webPreferences: prefs }));
  w.once('ready-to-show', async () => { w.showInactive(); await modeWidget(true); }); remember(w, 'widgetBounds');
  const t = setInterval(() => pinned && settle(w), 500); w.on('closed', () => clearInterval(t));
  w.on('closed', () => { if (widget === w) widget = null; pinned = false; if (!quitting && eng.settings.widgetOn) setTimeout(() => eng.settings.widgetOn && openWidget(), 3000); }); // 탐색기가 재시작되면 함께 닫히므로 다시 띄운다
  w.loadURL(HOME + 'widget.html');
}
let mode;
async function modeWidget(force) {
  const s = eng.settings; if (!widget) return;
  widget.setMovable(!s.widgetLock); widget.setResizable(!s.widgetLock);
  if (!force && mode === s.widgetMode) return; mode = s.widgetMode;
  widget.setAlwaysOnTop(mode === 'top'); pinned = false; const desk = mode === 'desktop'; await attach(widget, desk); pinned = desk;
}
function applyWidget() { if (eng.settings.widgetOn) { if (!widget) openWidget(); else modeWidget(); } else if (widget) { const w = widget; widget = null; w.destroy(); } }

// ── 알람 ──
let ringing = [], full = false, stopTimer;
function ring(list) {
  ringing.push(...list.filter(a => !ringing.some(b => b.key === a.key)));
  const wasFull = full; full ||= list.some(a => (a.as || eng.settings.style) === 'full');
  clearTimeout(stopTimer); stopTimer = setTimeout(() => { const l = ringing; closeAlarm(); missed(l.filter(a => a.id)); }, eng.settings.ringMin * 6e4);
  if (alarm && wasFull === full) { alarm.webContents.send('ev', 'alarm', alarmData()); return; }
  if (alarm) { const w = alarm; alarm = null; w.destroy(); }
  const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()), a = d.workArea, W = 400, H = 210;
  const w = alarm = guard(new BrowserWindow({ ...(full ? d.bounds : { x: a.x + a.width - W - 12, y: a.y + a.height - H - 12, width: W, height: H }), frame: false, transparent: !full, backgroundColor: full ? '#171c33' : '#00000000', resizable: false, movable: !full, skipTaskbar: !full, show: false, hasShadow: false, fullscreenable: true, title: '알림', icon, webPreferences: { ...prefs, backgroundThrottling: false } }));
  w.setAlwaysOnTop(true, 'screen-saver');
  w.once('ready-to-show', () => { if (full) { w.setBounds(d.bounds); w.show(); w.focus(); w.moveTop(); } else w.showInactive(); });
  w.on('closed', () => { if (alarm === w) { alarm = null; ringing = []; full = false; clearTimeout(stopTimer); } });
  w.loadURL(HOME + 'alarm.html');
}
const alarmData = () => ({ list: ringing, full, settings: eng.settings });
function closeAlarm() { clearTimeout(stopTimer); const w = alarm; alarm = null; ringing = []; full = false; w?.destroy(); }
function missed(l) {
  if (!l.length) return; const n = new Notification({ title: l.length > 1 ? `놓친 알림 ${l.length}건` : '놓친 알림', body: l.slice(0, 4).map(a => a.title || '(제목 없음)').join('\n'), icon, timeoutType: 'never' });
  keep.add(n); n.on('click', () => { keep.delete(n); openMain({ id: l[0].id, occ: l[0].occ, day: l[0].occ }); }); n.on('close', () => keep.delete(n)); n.show();
}
const keep = new Set(); // 알림 객체가 가비지 수집되면 클릭이 동작하지 않는다

const tick = () => { try { eng.tick(); } catch (e) { console.error('tick', e); } };
function autostart() { if (app.isPackaged && !smoke) app.setLoginItemSettings({ openAtLogin: !!eng.settings.autostart, args: ['--hidden'] }); }
function trayMenu() {
  tray.setContextMenu(Menu.buildFromTemplate([{ label: '하루캘린더 열기', click: () => openMain() }, { label: '새 일정', click: () => openMain({ add: true }) }, { type: 'separator' },
    { label: '바탕화면 위젯', type: 'checkbox', checked: eng.settings.widgetOn, click: i => eng.set({ widgetOn: i.checked }) }, { label: '지금 동기화', click: () => eng.sync.restart() }, { type: 'separator' }, { label: '종료 (알림이 울리지 않습니다)', click: () => { quitting = true; app.quit(); } }]));
}

async function start() {
  const enc = safeStorage.isEncryptionAvailable() ? { wrap: s => safeStorage.encryptString(s).toString('base64'), unwrap: s => safeStorage.decryptString(Buffer.from(s, 'base64')) } : { wrap: s => s, unwrap: s => s };
  const userDir = app.getPath('userData'), sounds = path.join(userDir, 'sounds'); files = new Files(path.join(userDir, 'haru'), enc);
  protocol.handle('app', req => {
    const p = decodeURIComponent(new URL(req.url).pathname), user = p.startsWith('/user-sound/'), root = user ? sounds : WEB, f = path.join(root, path.normalize(user ? p.slice(12) : p));
    if (!f.startsWith(root + path.sep) || !fs.existsSync(f)) return new Response('', { status: 404 });
    return net.fetch(pathToFileURL(f).href);
  });

  const [{ Engine }, { api }, room] = await Promise.all([core('engine.js'), core('api.js'), core('classroom.js')]);
  eng = new Engine({ kv: files, seed: JSON.parse(fs.readFileSync(path.join(WEB, 'core/seed.json'), 'utf8')), fetch: (...a) => fetch(...a), onRing: ring, onMissed: missed });
  await eng.init();
  const calls = { ...api(eng), platform: () => ({ version: app.getVersion() }), ready: () => { const l = pendingLink; pendingLink = null; return l; },
    preview: k => send('preview', k), stopPreview: () => send('preview', null), copy: s => clipboard.writeText(String(s)),
    openUrl: u => { if (/^https:\/\//.test(u)) shell.openExternal(u); }, openMain: l => openMain(l || undefined), widgetOff: () => eng.set({ widgetOn: false }),
    test: style => ring([{ key: 'test' + Date.now(), id: null, title: '알림 테스트', start: Date.now(), as: style, snd: null }]),
    alarmData, alarmAct: (name, arg) => { const l = ringing; closeAlarm(); if (name === 'snooze') eng.snooze(l, arg); else if (name === 'done' && l[0]?.id) eng.complete(l[0].id, l[0].occ); else if (name === 'open' && l[0]?.id) openMain({ id: l[0].id, occ: l[0].occ, day: l[0].occ }); },
    makeScript: async (t, al) => room.makeScript(await calls.authInfo(), t, al), linked: async () => room.linked(await calls.authInfo()), unlink: async () => room.unlink(await calls.authInfo()),
    pickSound: async () => {
      const r = await dialog.showOpenDialog(main, { title: '알림음 고르기', properties: ['openFile'], filters: [{ name: '소리 파일', extensions: ['mp3', 'ogg', 'wav', 'm4a', 'flac', 'aac'] }] }); if (r.canceled) return null;
      const src = r.filePaths[0], ext = path.extname(src).toLowerCase(); if (fs.statSync(src).size > 30e6) throw new Error('30MB 이하 파일만 쓸 수 있습니다.');
      const name = crypto.createHash('sha1').update(src).digest('hex').slice(0, 16) + ext; fs.mkdirSync(sounds, { recursive: true }); fs.copyFileSync(src, path.join(sounds, name)); return { key: 'file:' + name, name: path.basename(src, path.extname(src)) };
    } };
  ipcMain.handle('call', async (e, name, args) => {
    if (!e.senderFrame?.url.startsWith(HOME) || !Object.hasOwn(calls, name)) return { error: '허용되지 않은 요청입니다.' };
    try { return { value: await calls[name](...args) }; } catch (x) { return { error: x.message }; }
  });

  let look = JSON.stringify(overlay()), auto = eng.settings.autostart;
  eng.on((t, d) => {
    send(t, d); if (t === 'recs' || t === 'reset') tick();
    if (t === 'settings') { applyWidget(); trayMenu(); const o = JSON.stringify(overlay()); if (o !== look) { look = o; main?.setTitleBarOverlay(overlay()); } if (auto !== d.autostart) { auto = d.autostart; autostart(); } }
  });
  nativeTheme.on('updated', () => { look = JSON.stringify(overlay()); main?.setTitleBarOverlay(overlay()); });
  tray = new Tray(icon.resize({ width: 32, height: 32 })); tray.setToolTip('하루캘린더'); tray.on('click', () => openMain()); trayMenu(); autostart();

  setInterval(tick, 2000); tick();
  let wasOn = net.isOnline(); setInterval(() => { const on = net.isOnline(); if (on !== wasOn) { wasOn = on; eng.sync.restart(); } }, 3000);
  powerMonitor.on('resume', () => { tick(); eng.sync.restart(); }); powerMonitor.on('unlock-screen', tick);
  const relocate = () => { if (widget && !onScreen(widget.getBounds())) { const a = screen.getPrimaryDisplay().workArea; widget.setPosition(a.x + a.width - 364, a.y + 24); } }; screen.on('display-removed', relocate); screen.on('display-metrics-changed', relocate);
  if (!process.argv.includes('--hidden')) openMain();
  applyWidget();
  if (smoke) (await import('./smoke.mjs')).run({ dir: smoke, eng, calls, win: () => ({ main, widget, alarm }), quit: () => { quitting = true; app.quit(); } });
}
app.whenReady().then(start).catch(e => { console.error(e); dialog.showErrorBox('하루캘린더를 시작하지 못했습니다', String(e?.stack || e)); app.exit(1); });
app.on('second-instance', () => openMain());
app.on('window-all-closed', () => {});
app.on('before-quit', () => { quitting = true; files?.flush(); });
app.on('will-quit', () => files?.flush());
