//! 탐색기에서 스페이스(바꿀 수 있음)를 누르면 뜨는 빠른 미리보기와, 화면 어디서나 쓰는 서클 투 서치 단축키.
//!
//! 키보드 훅은 정해 둔 두 단축키만 가로채고, 나머지 키는 그대로 흘려보낸다.
//! 빠른 미리보기 키는 "탐색기가 맨 앞이고, 글자 입력 중이 아니며, 초점이나 커서가 파일 목록에 있을 때"만 가로챈다.
//! 파일을 클릭하지 않고 커서만 올려 둔 경우에는 커서 아래 파일을 보여 준다.
use std::io::Write;
use std::sync::atomic::{AtomicBool, AtomicI64, AtomicU32, Ordering};
use std::sync::mpsc::{channel, Receiver, RecvTimeoutError, Sender};
use std::sync::{Mutex, OnceLock};
use std::time::Duration;

use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};
use windows::core::{w, Interface, PCWSTR};
use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, POINT, WPARAM};
use windows::Win32::Graphics::Gdi::{
    BitBlt, CreateCompatibleBitmap, CreateCompatibleDC, DeleteDC, DeleteObject, GetDC, GetDIBits, GetMonitorInfoW,
    MonitorFromPoint, ReleaseDC, SelectObject, BITMAPINFO, BITMAPINFOHEADER, DIB_RGB_COLORS, MONITORINFO,
    MONITOR_DEFAULTTONEAREST, SRCCOPY,
};
use windows::Win32::System::Com::{
    CoCreateInstance, CoInitializeEx, CoTaskMemFree, IServiceProvider, CLSCTX_INPROC_SERVER, CLSCTX_LOCAL_SERVER,
    COINIT_MULTITHREADED,
};
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::System::Variant::VARIANT;
use windows::Win32::UI::Accessibility::{
    CUIAutomation, IUIAutomation, IUIAutomationElement, TreeScope_Children, UIA_ComboBoxControlTypeId, UIA_NamePropertyId, UIA_DocumentControlTypeId, UIA_EditControlTypeId,
    UIA_ListItemControlTypeId,
};
use windows::Win32::UI::Input::KeyboardAndMouse::{
    GetAsyncKeyState, MapVirtualKeyW, SendInput, MAPVK_VK_TO_VSC, INPUT, INPUT_0, INPUT_KEYBOARD, KEYBDINPUT, KEYEVENTF_KEYUP, VIRTUAL_KEY, VK_CONTROL, VK_DOWN, VK_END, VK_ESCAPE, VK_HOME, VK_LEFT, VK_LWIN, VK_MENU, VK_NEXT, VK_PRIOR,
    VK_RIGHT, VK_RWIN, VK_SHIFT, VK_UP,
};
use windows::Win32::UI::Shell::{
    IFolderView, IPersistFolder2, IShellBrowser, IShellItemArray, IShellWindows, SHGetPathFromIDListEx, ShellWindows, GPFIDL_DEFAULT, SID_STopLevelBrowser, SIGDN_FILESYSPATH,
    SIGDN_NORMALDISPLAY, SVGIO_ALLVIEW, SVGIO_FLAG_VIEWORDER, SVGIO_SELECTION, _SVGIO,
};
use windows::Win32::UI::WindowsAndMessaging::{
    CallNextHookEx, DispatchMessageW, FindWindowExW, GetAncestor, GetClassNameW, GetCursorPos, GetForegroundWindow,
    GetGUIThreadInfo, GetMessageW, GetParent, GetSystemMetrics, GetWindowThreadProcessId, IsWindowVisible, SetWindowPos,
    SetWindowsHookExW, ShowWindow, TranslateMessage, WindowFromPoint, GA_ROOT, GUITHREADINFO, HWND_TOPMOST,
    KBDLLHOOKSTRUCT, LLKHF_INJECTED, MSG, SM_CXVIRTUALSCREEN, SM_CYVIRTUALSCREEN, SM_XVIRTUALSCREEN,
    SM_YVIRTUALSCREEN, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SW_HIDE, SW_SHOWNOACTIVATE, WH_KEYBOARD_LL,
    WM_KEYDOWN, WM_KEYUP, WM_SYSKEYDOWN, WM_SYSKEYUP,
};

static ENABLED: AtomicBool = AtomicBool::new(true);
static PAUSED: AtomicBool = AtomicBool::new(false);
static VISIBLE: AtomicBool = AtomicBool::new(false);
/// 단축키: 가상 키 코드 | (Ctrl 1, Alt 2, Shift 4, Win 8) << 16
static QUICK_KEY: AtomicU32 = AtomicU32::new(0x20);
static CIRCLE_KEY: AtomicU32 = AtomicU32::new(0x20 | (5 << 16));
/// 가로챈 키(뗄 때도 가로채야 짝이 맞는다)와 가로챈 시각.
static HELD_VK: AtomicU32 = AtomicU32::new(0);
static HELD_AT: AtomicU32 = AtomicU32::new(0);
/// 마지막으로 방향키를 눌렀을 때의 커서 위치. 그 뒤 마우스를 안 움직였으면 키보드로 고른 파일이 우선이다.
static NAV_POS: AtomicI64 = AtomicI64::new(i64::MIN);
static TX: OnceLock<Mutex<Sender<Msg>>> = OnceLock::new();

enum Msg {
    /// (탐색기 창, 누른 키) 보여 줄 파일이 없으면 키를 원래 받을 곳에 돌려준다.
    Toggle(isize, u32),
    /// 초점이 입력 칸일 수도 있는 곳에 있을 때: 확인해 보고 입력 칸이면 키를 돌려준다. (창, 키, Esc인가)
    Maybe(isize, u32, bool),
    Refresh,
    Close,
    Circle,
    Log(String),
}

fn send(m: Msg) {
    if let Some(tx) = TX.get() {
        if let Ok(tx) = tx.lock() {
            let _ = tx.send(m);
        }
    }
}

pub fn set_enabled(app: &AppHandle, on: bool) {
    ENABLED.store(on, Ordering::SeqCst);
    if !on {
        hide(app);
    }
}
pub fn set_keys(quick: u32, circle: u32) {
    QUICK_KEY.store(quick, Ordering::SeqCst);
    CIRCLE_KEY.store(circle, Ordering::SeqCst);
}
pub fn pause(on: bool) {
    PAUSED.store(on, Ordering::SeqCst);
}

pub fn start(app: AppHandle, enabled: bool, quick: u32, circle: u32) {
    ENABLED.store(enabled, Ordering::SeqCst);
    set_keys(quick, circle);
    let (tx, rx) = channel();
    let _ = TX.set(Mutex::new(tx));
    // 첫 스페이스에 바로 뜨도록 미리보기 창을 뒤에서 미리 만들어 둔다.
    if enabled {
        let app = app.clone();
        std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(1200));
            let _ = peek_window(&app);
        });
    }
    std::thread::spawn(move || worker(app, rx));
    // 저수준 키보드 훅은 메시지 루프가 도는 스레드에 걸어야 한다.
    std::thread::spawn(|| unsafe {
        let module = GetModuleHandleW(None).ok().map(|m| m.into());
        match SetWindowsHookExW(WH_KEYBOARD_LL, Some(hook_proc), module, 0) {
            Ok(_) => send(Msg::Log(format!(
                "시작 {}: 키보드 훅 준비됨 (빠른 미리보기 {}, 키 {:#x})",
                env!("CARGO_PKG_VERSION"),
                if ENABLED.load(Ordering::Relaxed) { "켬" } else { "끔" },
                QUICK_KEY.load(Ordering::Relaxed)
            ))),
            Err(e) => {
                send(Msg::Log(format!("키보드 훅을 걸지 못했습니다: {e}")));
                return;
            }
        }
        let mut msg = MSG::default();
        while GetMessageW(&mut msg, None, 0, 0).as_bool() {
            let _ = TranslateMessage(&msg);
            DispatchMessageW(&msg);
        }
    });
}

fn class_name(hwnd: HWND) -> String {
    let mut buf = [0u16; 80];
    let n = unsafe { GetClassNameW(hwnd, &mut buf) };
    String::from_utf16_lossy(&buf[..n.max(0) as usize])
}

fn is_explorer(hwnd: HWND) -> bool {
    let c = class_name(hwnd);
    c == "CabinetWClass" || c == "ExploreWClass"
}

/// hwnd나 그 조상 중에 탐색기의 파일 목록(SHELLDLL_DefView)이 있는가.
fn in_file_list(mut h: HWND) -> bool {
    for _ in 0..10 {
        if h.is_invalid() {
            return false;
        }
        if class_name(h) == "SHELLDLL_DefView" {
            return true;
        }
        match unsafe { GetParent(h) } {
            Ok(p) => h = p,
            Err(_) => return false,
        }
    }
    false
}

fn cursor() -> POINT {
    let mut pt = POINT::default();
    unsafe {
        let _ = GetCursorPos(&mut pt);
    }
    pt
}
fn pack(pt: POINT) -> i64 {
    ((pt.x as i64) << 32) | (pt.y as u32 as i64)
}

/// 커서가 탐색기 창 fg의 파일 목록 위에 있는가.
fn cursor_over_list(fg: HWND) -> bool {
    unsafe {
        let under = WindowFromPoint(cursor());
        !under.is_invalid() && GetAncestor(under, GA_ROOT) == fg && in_file_list(under)
    }
}

fn mods_now() -> u32 {
    let down = |vk: u16| unsafe { (GetAsyncKeyState(vk as i32) as u16 & 0x8000) != 0 };
    (down(VK_CONTROL.0) as u32)
        | (down(VK_MENU.0) as u32) << 1
        | (down(VK_SHIFT.0) as u32) << 2
        | ((down(VK_LWIN.0) || down(VK_RWIN.0)) as u32) << 3
}

enum Ready {
    No,
    Yes(HWND),
    /// 초점이 윈도우 11의 새 방식 영역(도구 모음·주소창·검색창 등)에 있어 입력 칸인지 여기서는 알 수 없다.
    Maybe(HWND),
}

fn fg_is_ours() -> bool {
    unsafe {
        let mut pid = 0u32;
        GetWindowThreadProcessId(GetForegroundWindow(), Some(&mut pid));
        pid == std::process::id()
    }
}

/// 맨 앞 창이 탐색기이고, 글자 입력 중이 아니며, 초점이나 커서가 파일 목록에 있는가.
/// 미리보기가 떠 있을 때는 커서 위치를 따지지 않는다(미리보기 창이 커서를 가려도 닫을 수 있게).
fn explorer_ready(log: bool) -> Ready {
    unsafe {
        let fg = GetForegroundWindow();
        if fg.is_invalid() || !is_explorer(fg) {
            return Ready::No;
        }
        let tid = GetWindowThreadProcessId(fg, None);
        let mut gi = GUITHREADINFO { cbSize: std::mem::size_of::<GUITHREADINFO>() as u32, ..Default::default() };
        let _ = GetGUIThreadInfo(tid, &mut gi);
        let focus_class = if gi.hwndFocus.is_invalid() { String::new() } else { class_name(gi.hwndFocus) };
        // 이름 바꾸기 칸(Edit)이나 글자 커서가 있는 곳에서는 절대 가로채지 않는다.
        if focus_class.eq_ignore_ascii_case("Edit") || !gi.hwndCaret.is_invalid() {
            return Ready::No;
        }
        if in_file_list(gi.hwndFocus) {
            return Ready::Yes(fg);
        }
        // 초점이 목록 밖에 있을 때. 주소창·검색창 같은 새 방식 입력 영역일 수 있으면(글자를 치는 중일 수 있다)
        // 커서가 파일 목록 위에 있거나 미리보기가 떠 있을 때만 받는다. 그 밖의 곳(폴더 나무, 초점 없음 등)은 받는다.
        // 받은 뒤에는 뒤에서 입력 칸인지 확인하고, 입력 칸이거나 보여 줄 파일이 없으면 키를 그대로 돌려준다.
        let input_like = focus_class.contains("InputSite") || focus_class.contains("TextBox") || focus_class.contains("Search");
        let take = !input_like || VISIBLE.load(Ordering::Relaxed) || cursor_over_list(fg);
        if log {
            send(Msg::Log(format!("초점이 목록 밖: {focus_class} → {}", if take { "확인 후 처리" } else { "통과" })));
        }
        if take {
            Ready::Maybe(fg)
        } else {
            Ready::No
        }
    }
}

/// 지금 초점이 글자를 넣는 칸인가(화면 접근성 정보로 확인). 알 수 없으면 입력 칸으로 본다.
fn focus_is_input() -> bool {
    unsafe {
        let Ok(uia) = CoCreateInstance::<_, IUIAutomation>(&CUIAutomation, None, CLSCTX_INPROC_SERVER) else { return true };
        let Ok(el) = uia.GetFocusedElement() else { return true };
        match el.CurrentControlType() {
            Ok(t) => t == UIA_EditControlTypeId || t == UIA_ComboBoxControlTypeId || t == UIA_DocumentControlTypeId,
            Err(_) => true,
        }
    }
}

/// 가로챘던 키를 원래 받을 곳에 다시 보낸다(우리가 보낸 키는 훅이 건드리지 않는다).
fn replay_key(vk: u32) {
    let key = |flags| INPUT {
        r#type: INPUT_KEYBOARD,
        Anonymous: INPUT_0 {
            ki: KEYBDINPUT {
                wVk: VIRTUAL_KEY(vk as u16),
                wScan: unsafe { MapVirtualKeyW(vk, MAPVK_VK_TO_VSC) } as u16,
                dwFlags: flags,
                ..Default::default()
            },
        },
    };
    unsafe {
        SendInput(&[key(Default::default()), key(KEYEVENTF_KEYUP)], std::mem::size_of::<INPUT>() as i32);
    }
}

unsafe extern "system" fn hook_proc(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    // 단축키 설정 중에는 우리 창이 맨 앞에 있을 때만 멈춘다(창을 닫아 버려도 단축키가 죽지 않게).
    if code >= 0 && !(PAUSED.load(Ordering::Relaxed) && fg_is_ours()) {
        let kb = &*(lparam.0 as *const KBDLLHOOKSTRUCT);
        let m = wparam.0 as u32;
        let down = m == WM_KEYDOWN || m == WM_SYSKEYDOWN;
        let up = m == WM_KEYUP || m == WM_SYSKEYUP;
        let vk = kb.vkCode;
        if (kb.flags.0 & LLKHF_INJECTED.0) == 0 && (down || up) {
            // 가로챈 키는 뗄 때도 가로챈다. 뗀 신호를 놓쳤으면 1.5초 뒤 저절로 풀린다.
            let held = HELD_VK.load(Ordering::SeqCst);
            if held == vk {
                if up {
                    HELD_VK.store(0, Ordering::SeqCst);
                    return LRESULT(1);
                }
                if kb.time.wrapping_sub(HELD_AT.load(Ordering::SeqCst)) < 1500 {
                    HELD_AT.store(kb.time, Ordering::SeqCst);
                    return LRESULT(1); // 누르고 있는 동안의 반복 입력
                }
                HELD_VK.store(0, Ordering::SeqCst);
            }
            if down {
                let key = vk | (mods_now() << 16);
                let hold = || {
                    HELD_VK.store(vk, Ordering::SeqCst);
                    HELD_AT.store(kb.time, Ordering::SeqCst);
                };
                if key == CIRCLE_KEY.load(Ordering::Relaxed) {
                    hold();
                    send(Msg::Circle);
                    return LRESULT(1);
                }
                if ENABLED.load(Ordering::Relaxed) {
                    let esc = VISIBLE.load(Ordering::Relaxed) && key == VK_ESCAPE.0 as u32;
                    if key == QUICK_KEY.load(Ordering::Relaxed) || esc {
                        match explorer_ready(!esc) {
                            Ready::Yes(fg) => {
                                hold();
                                send(if esc { Msg::Close } else { Msg::Toggle(fg.0 as isize, vk) });
                                return LRESULT(1);
                            }
                            Ready::Maybe(fg) => {
                                hold();
                                send(Msg::Maybe(fg.0 as isize, vk, esc));
                                return LRESULT(1);
                            }
                            Ready::No => {}
                        }
                    }
                }
            }
            if [VK_UP, VK_DOWN, VK_LEFT, VK_RIGHT, VK_HOME, VK_END, VK_PRIOR, VK_NEXT].iter().any(|k| k.0 as u32 == vk) {
                NAV_POS.store(pack(cursor()), Ordering::Relaxed);
                if up && VISIBLE.load(Ordering::Relaxed) {
                    send(Msg::Refresh); // 방향키로 다른 파일을 고르면 미리보기도 따라 바뀐다
                }
            }
        }
    }
    CallNextHookEx(None, code, wparam, lparam)
}

fn worker(app: AppHandle, rx: Receiver<Msg>) {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
    }
    let uia: Option<IUIAutomation> = match unsafe { CoCreateInstance(&CUIAutomation, None, CLSCTX_INPROC_SERVER) } {
        Ok(u) => Some(u),
        Err(e) => {
            log(&format!("화면 접근성 기능을 준비하지 못했습니다: {e}"));
            None
        }
    };
    let mut shown: Option<String> = None; // 지금 보여 주는 파일
    let mut last_sel: Option<String> = None; // 마지막으로 본 탐색기 선택
    let mut shown_at = std::time::Instant::now();
    loop {
        // 미리보기가 떠 있는 동안에는 탐색기 선택이 바뀌었는지(마우스로 다른 파일을 고른 경우) 주기적으로 본다.
        let msg = if VISIBLE.load(Ordering::SeqCst) {
            match rx.recv_timeout(Duration::from_millis(300)) {
                Ok(m) => m,
                Err(RecvTimeoutError::Timeout) => Msg::Refresh,
                Err(RecvTimeoutError::Disconnected) => return,
            }
        } else {
            match rx.recv() {
                Ok(m) => m,
                Err(_) => return,
            }
        };
        // 입력 칸일 수도 있던 경우: 확인해서 입력 칸이면 키를 돌려주고, 아니면 평소처럼 처리한다.
        let msg = match msg {
            Msg::Maybe(_, vk, _) if focus_is_input() => {
                replay_key(vk);
                continue;
            }
            Msg::Maybe(_, _, true) => Msg::Close,
            Msg::Maybe(fg, vk, false) => Msg::Toggle(fg, vk),
            m => m,
        };
        match msg {
            Msg::Maybe(..) => {}
            Msg::Toggle(fg, vk) => {
                // 표시 상태는 실제 창을 보고 판단한다(창이 다른 경로로 닫혔을 수 있다).
                let really = app
                    .get_webview_window("peek")
                    .and_then(|w| w.hwnd().ok())
                    .map(|h| unsafe { IsWindowVisible(HWND(h.0 as _)).as_bool() })
                    .unwrap_or(false);
                if VISIBLE.load(Ordering::SeqCst) && !really {
                    VISIBLE.store(false, Ordering::SeqCst);
                }
                if VISIBLE.load(Ordering::SeqCst) {
                    // 방금 띄운 직후에 밀려 들어온 같은 키는 무시한다(뜨자마자 닫히지 않게).
                    if shown_at.elapsed() < Duration::from_millis(400) {
                        continue;
                    }
                    hide(&app);
                    shown = None;
                    continue;
                }
                let fg = HWND(fg as _);
                // 마우스를 움직여 파일 위에 올려 둔 상태면 그 파일이 우선이다.
                let moved = NAV_POS.load(Ordering::Relaxed) != pack(cursor());
                let over = cursor_over_list(fg);
                log(&format!("키 받음: 마우스 움직임={moved} 커서가 목록 위={over}"));
                let (hovered, selected) = pick(uia.as_ref(), fg, moved, true);
                match hovered.clone().or_else(|| selected.clone()) {
                    Some(path) => {
                        log(&format!("미리보기 표시 ({})", if hovered.is_some() { "커서 아래 파일" } else { "고른 파일" }));
                        show(&app, &path);
                        shown = Some(path);
                        shown_at = std::time::Instant::now();
                        last_sel = selected;
                    }
                    None => {
                        log("고른 파일도 커서 아래 파일도 없어 키를 돌려줍니다");
                        replay_key(vk);
                    }
                }
            }
            Msg::Refresh => {
                if !VISIBLE.load(Ordering::SeqCst) {
                    continue;
                }
                let fg = unsafe { GetForegroundWindow() };
                let peek = app.get_webview_window("peek").and_then(|w| w.hwnd().ok()).map(|h| h.0 as isize);
                if Some(fg.0 as isize) == peek {
                    continue; // 미리보기 창을 직접 쓰는 중
                }
                if !is_explorer(fg) {
                    hide(&app); // 다른 프로그램으로 넘어가면 닫는다
                    shown = None;
                    continue;
                }
                {
                    let sel = pick(None, fg, false, false).1;
                    if sel != last_sel {
                        last_sel = sel.clone();
                        if let Some(path) = sel {
                            if shown.as_deref() != Some(path.as_str()) {
                                show(&app, &path);
                                shown = Some(path);
                            }
                        }
                    }
                }
            }
            Msg::Close => {
                hide(&app);
                shown = None;
            }
            Msg::Circle => match capture_screen() {
                Ok(path) => crate::show_main(&app, Some(path)),
                Err(e) => log(&format!("화면 캡처 실패: {e}")),
            },
            Msg::Log(s) => log(&s),
        }
    }
}

pub fn log_path() -> std::path::PathBuf {
    std::env::temp_dir().join("miribogi-quick.log")
}

/// 문제가 생겼을 때 원인을 찾기 위한 짧은 기록(%TEMP%\miribogi-quick.log). 누른 글자는 기록하지 않는다.
pub fn log(s: &str) {
    let path = std::env::temp_dir().join("miribogi-quick.log");
    if std::fs::metadata(&path).map(|m| m.len() > 200_000).unwrap_or(false) {
        let _ = std::fs::remove_file(&path);
    }
    if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(path) {
        let _ = writeln!(f, "{s}");
    }
}

/// 탐색기 창의 탭 하나: 폴더 보기, 그 폴더의 실제 경로(가상 폴더면 없음), 지금 보이는 탭인가.
struct View {
    folder: IFolderView,
    dir: Option<std::path::PathBuf>,
    active: bool,
}

/// 탐색기 창(fg)에 딸린 폴더 보기들. 지금 보이는 탭이 맨 앞에 온다.
/// 창을 짝짓지 못하면(윈도우 판에 따라 창 구조가 다르다) 열려 있는 모든 탐색기 보기를 후보로 돌려준다.
fn views(fg: HWND, verbose: bool) -> Vec<View> {
    let mut out = Vec::new();
    let mut others = Vec::new();
    let mut notes = Vec::new();
    unsafe {
        let windows: IShellWindows = match CoCreateInstance(&ShellWindows, None, CLSCTX_LOCAL_SERVER) {
            Ok(w) => w,
            Err(e) => {
                log(&format!("탐색기 창 목록을 얻지 못했습니다: {e}"));
                return out;
            }
        };
        // 윈도우 11의 탭: 한 창에 탭마다 항목이 따로 있고, 보이는 탭의 창이 자식 중 맨 앞에 온다.
        let active_tab = FindWindowExW(Some(fg), None, w!("ShellTabWindowClass"), PCWSTR::null()).ok();
        let count = windows.Count().unwrap_or(0);
        for i in 0..count {
            let step = (|| -> windows::core::Result<(HWND, IFolderView)> {
                let disp = windows.Item(&VARIANT::from(i))?;
                let browser = disp.cast::<IServiceProvider>()?.QueryService::<IShellBrowser>(&SID_STopLevelBrowser)?;
                let hwnd = browser.GetWindow()?;
                Ok((hwnd, browser.QueryActiveShellView()?.cast()?))
            })();
            let (hwnd, folder) = match step {
                Ok(v) => v,
                Err(e) => {
                    notes.push(format!("#{i} 실패 {e}"));
                    continue;
                }
            };
            let related = hwnd == fg || GetAncestor(hwnd, GA_ROOT) == fg;
            let active = related && active_tab.map(|t| hwnd == t).unwrap_or(true);
            let dir = view_dir(&folder);
            notes.push(format!(
                "#{i} {}{} 폴더={}",
                class_name(hwnd),
                if active { " (보이는 탭)" } else if related { " (같은 창)" } else { "" },
                if dir.is_some() { "있음" } else { "가상" }
            ));
            let v = View { folder, dir, active };
            if related {
                out.push(v);
            } else {
                others.push(v);
            }
        }
        out.sort_by_key(|v| !v.active);
        if out.is_empty() {
            notes.push("이 창과 짝지은 보기가 없어 모든 탐색기 보기를 후보로 씁니다".into());
            out = others;
        }
        if verbose {
            log(&format!("탐색기 보기 {count}개: {}", notes.join(" / ")));
        }
    }
    out
}

/// 폴더 보기가 보여 주는 폴더의 실제 경로.
fn view_dir(folder: &IFolderView) -> Option<std::path::PathBuf> {
    unsafe {
        if let Ok(pf) = folder.GetFolder::<IPersistFolder2>() {
            if let Ok(pidl) = pf.GetCurFolder() {
                let mut buf = [0u16; 1024];
                let ok = SHGetPathFromIDListEx(pidl, &mut buf, GPFIDL_DEFAULT).as_bool();
                CoTaskMemFree(Some(pidl as _));
                if ok {
                    let n = buf.iter().position(|&c| c == 0).unwrap_or(0);
                    if n > 0 {
                        return Some(std::path::PathBuf::from(String::from_utf16_lossy(&buf[..n])));
                    }
                }
            }
        }
        // 안 되면 목록 첫 항목의 위치로 짐작한다.
        let items: IShellItemArray = folder.Items(SVGIO_ALLVIEW).ok()?;
        let first = item_path(&items, 0)?;
        std::path::Path::new(&first).parent().map(|p| p.to_path_buf())
    }
}

fn item_path(items: &IShellItemArray, i: u32) -> Option<String> {
    unsafe {
        let name = items.GetItemAt(i).ok()?.GetDisplayName(SIGDN_FILESYSPATH).ok()?;
        let path = name.to_string().ok();
        CoTaskMemFree(Some(name.0 as _));
        path
    }
}

/// 보기에서 고른 첫 항목의 경로(탐색기에 직접 묻는다).
fn view_selection(v: &View, verbose: bool) -> Option<String> {
    unsafe {
        match v.folder.Items::<IShellItemArray>(SVGIO_SELECTION) {
            Ok(items) => {
                if items.GetCount().unwrap_or(0) == 0 {
                    return None;
                }
                item_path(&items, 0)
            }
            Err(e) => {
                if verbose {
                    log(&format!("고른 항목을 묻지 못했습니다: {e}"));
                }
                None
            }
        }
    }
}

/// el이나 그 조상 중 목록 항목을 찾아 (이름, 그 항목)을 돌려준다.
fn list_item(uia: &IUIAutomation, el: IUIAutomationElement, verbose: bool, what: &str) -> Option<(String, IUIAutomationElement)> {
    unsafe {
        let walker = uia.ControlViewWalker().ok()?;
        let mut el = el;
        let mut chain = Vec::new();
        for _ in 0..8 {
            let t = el.CurrentControlType().ok()?;
            chain.push(t.0.to_string());
            if t == UIA_ListItemControlTypeId {
                let name = el.CurrentName().ok()?.to_string();
                if !name.is_empty() {
                    return Some((name, el));
                }
            }
            match walker.GetParentElement(&el) {
                Ok(p) => el = p,
                Err(_) => break,
            }
        }
        if verbose {
            log(&format!("{what}: 목록 항목이 아닙니다 (종류 {})", chain.join(">")));
        }
        None
    }
}

/// 이름(화면에 보이는 이름)에 해당하는 파일을 보기들에서 찾는다.
fn resolve(uia: &IUIAutomation, list: &[View], name: &str, el: &IUIAutomationElement, verbose: bool) -> Option<String> {
    // 1) 폴더를 직접 읽는다: 정확히 같은 이름, 없으면 확장자를 뗀 이름이 같은 파일.
    for v in list {
        let Some(dir) = &v.dir else { continue };
        let exact = dir.join(name);
        if exact.exists() {
            return Some(exact.to_string_lossy().into_owned());
        }
        let Ok(rd) = std::fs::read_dir(dir) else { continue };
        let mut same: Vec<String> = rd
            .flatten()
            .take(50_000)
            .map(|e| e.path())
            .filter(|p| p.file_stem().and_then(|s| s.to_str()) == Some(name))
            .map(|p| p.to_string_lossy().into_owned())
            .collect();
        match same.len() {
            0 => continue,
            1 => return same.pop(),
            _ => {
                // 확장자를 숨긴 보기에서 이름이 같은 파일이 여럿: 화면 순서로 가려낸다.
                if let Some(p) = by_view_order(uia, v, name, el) {
                    return Some(p);
                }
                same.sort();
                return same.into_iter().next();
            }
        }
    }
    // 2) 실제 폴더가 아닌 곳(홈, 검색 결과 등): 탐색기에 항목을 하나씩 물어 이름이 같은 것을 찾는다.
    for v in list.iter().filter(|v| v.dir.is_none()) {
        if let Some(p) = by_view_order(uia, v, name, el) {
            return Some(p);
        }
    }
    if verbose {
        log("이름에 해당하는 파일을 폴더에서 찾지 못했습니다");
    }
    None
}

/// 보기의 항목을 화면 순서대로 물어 보이는 이름이 같은 것을 찾는다. 여럿이면 el이 그중 몇 번째인지로 고른다.
fn by_view_order(uia: &IUIAutomation, v: &View, name: &str, el: &IUIAutomationElement) -> Option<String> {
    unsafe {
        let items: IShellItemArray = v.folder.Items(_SVGIO(SVGIO_ALLVIEW.0 | SVGIO_FLAG_VIEWORDER.0)).ok()?;
        let count = items.GetCount().ok()?.min(20_000);
        let mut found: Vec<String> = Vec::new();
        for i in 0..count {
            let Ok(item) = items.GetItemAt(i) else { continue };
            let Ok(disp) = item.GetDisplayName(SIGDN_NORMALDISPLAY) else { continue };
            let same = disp.to_string().map(|d| d == name).unwrap_or(false);
            CoTaskMemFree(Some(disp.0 as _));
            if same {
                if let Some(path) = item_path(&items, i) {
                    found.push(path);
                    if found.len() >= 8 {
                        break;
                    }
                }
            }
        }
        if found.len() > 1 {
            if let Some(k) = same_name_index(uia, el, name, found.len()) {
                return Some(found.swap_remove(k));
            }
        }
        found.into_iter().next()
    }
}

/// 탐색기 창에서 (커서 아래 파일, 고른 파일)을 알아낸다. hover가 false면 커서 아래는 보지 않는다.
/// 고른 파일은 탐색기에 직접 묻고, 답이 없으면 초점이 있는 목록 항목의 이름으로 찾는다.
fn pick(uia: Option<&IUIAutomation>, fg: HWND, hover: bool, verbose: bool) -> (Option<String>, Option<String>) {
    let list = views(fg, verbose);
    let mut selected = list.iter().filter(|v| v.active).find_map(|v| view_selection(v, verbose));
    let mut hovered = None;
    if let Some(uia) = uia {
        unsafe {
            if selected.is_none() && verbose {
                // 주기적으로 볼 때(verbose가 아닐 때)는 부담을 줄이려고 이 길을 쓰지 않는다.
                match uia.GetFocusedElement() {
                    Ok(el) => {
                        if let Some((name, el)) = list_item(uia, el, verbose, "초점") {
                            selected = resolve(uia, &list, &name, &el, verbose);
                        }
                    }
                    Err(e) => log(&format!("초점 항목을 얻지 못했습니다: {e}")),
                }
            }
            if hover {
                match uia.ElementFromPoint(cursor()) {
                    Ok(el) => {
                        if let Some((name, el)) = list_item(uia, el, verbose, "커서 아래") {
                            hovered = resolve(uia, &list, &name, &el, verbose);
                        }
                    }
                    Err(e) => log(&format!("커서 아래 항목을 얻지 못했습니다: {e}")),
                }
            }
        }
    } else if verbose {
        log("화면 접근성 기능을 쓸 수 없어 커서 아래 파일은 알 수 없습니다");
    }
    (hovered, selected)
}

/// 화면 목록에서 이름이 같은 항목들 가운데 `hovered`가 몇 번째인지. 항목 수가 `expect`와 다르면(일부가 화면 밖 등) 알 수 없다.
fn same_name_index(uia: &IUIAutomation, hovered: &IUIAutomationElement, name: &str, expect: usize) -> Option<usize> {
    unsafe {
        let parent = uia.ControlViewWalker().ok()?.GetParentElement(hovered).ok()?;
        let cond = uia.CreatePropertyCondition(UIA_NamePropertyId, &VARIANT::from(name)).ok()?;
        let all = parent.FindAll(TreeScope_Children, &cond).ok()?;
        let mut same = Vec::new();
        for i in 0..all.Length().ok()? {
            let e = all.GetElement(i).ok()?;
            if e.CurrentControlType().ok()? == UIA_ListItemControlTypeId {
                same.push(e);
            }
        }
        if same.len() != expect {
            return None;
        }
        same.iter().position(|e| uia.CompareElements(e, hovered).map(|b| b.as_bool()).unwrap_or(false))
    }
}

/// 커서가 있는 화면을 찍어 임시 폴더에 BMP로 저장하고 그 경로를 돌려준다(서클 투 서치용).
fn capture_screen() -> Result<String, String> {
    unsafe {
        // 커서가 있는 모니터만 찍는다(여러 모니터를 한 장에 담으면 글자가 너무 작아진다).
        let mut mi = MONITORINFO { cbSize: std::mem::size_of::<MONITORINFO>() as u32, ..Default::default() };
        let (x, y, w, h) = if GetMonitorInfoW(MonitorFromPoint(cursor(), MONITOR_DEFAULTTONEAREST), &mut mi).as_bool() {
            let r = mi.rcMonitor;
            (r.left, r.top, r.right - r.left, r.bottom - r.top)
        } else {
            (
                GetSystemMetrics(SM_XVIRTUALSCREEN),
                GetSystemMetrics(SM_YVIRTUALSCREEN),
                GetSystemMetrics(SM_CXVIRTUALSCREEN),
                GetSystemMetrics(SM_CYVIRTUALSCREEN),
            )
        };
        if w <= 0 || h <= 0 {
            return Err("화면 크기를 알 수 없습니다".into());
        }
        let screen = GetDC(None);
        let mem = CreateCompatibleDC(Some(screen));
        let bmp = CreateCompatibleBitmap(screen, w, h);
        let old = SelectObject(mem, bmp.into());
        let ok = BitBlt(mem, 0, 0, w, h, Some(screen), x, y, SRCCOPY).is_ok();
        SelectObject(mem, old);

        let stride = ((w as usize * 3) + 3) & !3;
        let mut pixels = vec![0u8; stride * h as usize];
        let mut info = BITMAPINFO {
            bmiHeader: BITMAPINFOHEADER {
                biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: w,
                biHeight: h, // 아래에서 위로(표준 BMP 순서)
                biPlanes: 1,
                biBitCount: 24,
                ..Default::default()
            },
            ..Default::default()
        };
        let lines = if ok { GetDIBits(mem, bmp, 0, h as u32, Some(pixels.as_mut_ptr() as _), &mut info, DIB_RGB_COLORS) } else { 0 };
        let _ = DeleteObject(bmp.into());
        let _ = DeleteDC(mem);
        ReleaseDC(None, screen);
        if lines == 0 {
            return Err("화면을 읽지 못했습니다".into());
        }

        let mut file = Vec::with_capacity(54 + pixels.len());
        file.extend_from_slice(b"BM");
        file.extend_from_slice(&((54 + pixels.len()) as u32).to_le_bytes());
        file.extend_from_slice(&[0; 4]);
        file.extend_from_slice(&54u32.to_le_bytes());
        file.extend_from_slice(&40u32.to_le_bytes());
        file.extend_from_slice(&w.to_le_bytes());
        file.extend_from_slice(&h.to_le_bytes());
        file.extend_from_slice(&1u16.to_le_bytes());
        file.extend_from_slice(&24u16.to_le_bytes());
        file.extend_from_slice(&[0; 24]);
        file.extend_from_slice(&pixels);
        let path = std::env::temp_dir().join("miribogi-screen.bmp");
        std::fs::write(&path, file).map_err(|e| e.to_string())?;
        Ok(path.to_string_lossy().into_owned())
    }
}

/// 미리보기 창(없으면 숨긴 채로 만든다).
fn peek_window(app: &AppHandle) -> Option<WebviewWindow> {
    static MAKING: Mutex<()> = Mutex::new(());
    let _one = MAKING.lock();
    if let Some(w) = app.get_webview_window("peek") {
        return Some(w);
    }
    match WebviewWindowBuilder::new(app, "peek", WebviewUrl::App("index.html?peek=1".into()))
        .title("미리보기")
        .inner_size(900.0, 680.0)
        .min_inner_size(480.0, 360.0)
        .always_on_top(true)
        .skip_taskbar(true)
        .focused(false)
        .visible(false)
        .center()
        .build()
    {
        Ok(w) => Some(w),
        Err(e) => {
            log(&format!("미리보기 창 만들기 실패: {e}"));
            None
        }
    }
}

fn show(app: &AppHandle, path: &str) {
    *crate::PEEK_PATH.lock().unwrap() = Some(path.to_string());
    let existed = app.get_webview_window("peek").is_some();
    let Some(win) = peek_window(app) else {
        log("미리보기 창이 없어 표시하지 못했습니다");
        return;
    };
    // 이미 떠 있던 창에는 바로 알리고, 방금 만든 창은 화면 쪽이 준비되면 peek_path로 가져간다.
    if existed {
        let _ = win.emit("peek-open", path);
    }
    // 탐색기의 초점을 뺏지 않고 보여 준다(방향키로 계속 다른 파일을 고를 수 있게).
    if let Ok(h) = win.hwnd() {
        let hwnd = HWND(h.0 as _);
        unsafe {
            let _ = ShowWindow(hwnd, SW_SHOWNOACTIVATE);
            let _ = SetWindowPos(hwnd, Some(HWND_TOPMOST), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
        }
    } else {
        let _ = win.show();
    }
    VISIBLE.store(true, Ordering::SeqCst);
}

pub fn hide(app: &AppHandle) {
    VISIBLE.store(false, Ordering::SeqCst);
    *crate::PEEK_PATH.lock().unwrap() = None;
    if let Some(w) = app.get_webview_window("peek") {
        // show()에서 Win32로 직접 띄웠으므로 숨길 때도 직접 숨긴다(창 라이브러리는 이 창을 숨겨진 것으로 알고 있다).
        match w.hwnd() {
            Ok(h) => unsafe {
                let _ = ShowWindow(HWND(h.0 as _), SW_HIDE);
            },
            Err(_) => {
                let _ = w.hide();
            }
        }
        let _ = w.emit("peek-clear", ());
    }
}
