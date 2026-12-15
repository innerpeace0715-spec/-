//! 탐색기에서 파일을 고르고 스페이스를 누르면 뜨는 빠른 미리보기.
//!
//! 키보드 훅은 "탐색기 파일 목록에 초점이 있을 때의 스페이스"만 가로채고, 나머지 키는 그대로 흘려보낸다.
//! 이름 바꾸기·검색창·주소창에서는 초점이 파일 목록이 아니므로 스페이스가 정상 입력된다.
use std::io::Write;
use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::sync::mpsc::{channel, Receiver, Sender};
use std::sync::{Mutex, OnceLock};
use std::time::Duration;

use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindowBuilder};
use windows::core::{w, Interface, PCWSTR};
use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
use windows::Win32::System::Com::{
    CoCreateInstance, CoInitializeEx, CoTaskMemFree, IServiceProvider, CLSCTX_LOCAL_SERVER, COINIT_MULTITHREADED,
};
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::System::Variant::VARIANT;
use windows::Win32::UI::Input::KeyboardAndMouse::{
    GetAsyncKeyState, VK_CONTROL, VK_DOWN, VK_END, VK_ESCAPE, VK_HOME, VK_LEFT, VK_LWIN, VK_MENU, VK_NEXT, VK_PRIOR,
    VK_RIGHT, VK_RWIN, VK_SHIFT, VK_SPACE, VK_UP,
};
use windows::Win32::UI::Shell::{
    IFolderView, IShellBrowser, IShellItemArray, IShellWindows, ShellWindows, SID_STopLevelBrowser, SIGDN_FILESYSPATH,
    SVGIO_SELECTION,
};
use windows::Win32::UI::WindowsAndMessaging::{
    CallNextHookEx, DispatchMessageW, FindWindowExW, GetAncestor, GetClassNameW, GetForegroundWindow, GetGUIThreadInfo,
    GetMessageW, GetParent, GetWindowThreadProcessId, SetWindowPos, SetWindowsHookExW, ShowWindow, TranslateMessage,
    GA_ROOT, GUITHREADINFO, HWND_TOPMOST, KBDLLHOOKSTRUCT, LLKHF_INJECTED, MSG, SWP_NOACTIVATE, SWP_NOMOVE,
    SWP_NOSIZE, SW_HIDE, SW_SHOWNOACTIVATE, WH_KEYBOARD_LL, WM_KEYDOWN, WM_KEYUP,
};

static ENABLED: AtomicBool = AtomicBool::new(true);
static VISIBLE: AtomicBool = AtomicBool::new(false);
static SPACE_HELD: AtomicBool = AtomicBool::new(false);
/// 스페이스를 가로챈 시각(ms). 키를 뗀 신호를 놓쳐도 잠시 뒤 상태가 풀리게 한다.
static SPACE_AT: AtomicU32 = AtomicU32::new(0);
static TX: OnceLock<Mutex<Sender<Msg>>> = OnceLock::new();

enum Msg {
    Toggle(isize),
    Refresh(isize),
    Close,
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

pub fn start(app: AppHandle, enabled: bool) {
    ENABLED.store(enabled, Ordering::SeqCst);
    let (tx, rx) = channel();
    let _ = TX.set(Mutex::new(tx));
    std::thread::spawn(move || worker(app, rx));
    // 저수준 키보드 훅은 메시지 루프가 도는 스레드에 걸어야 한다.
    std::thread::spawn(|| unsafe {
        let module = GetModuleHandleW(None).ok().map(|m| m.into());
        if SetWindowsHookExW(WH_KEYBOARD_LL, Some(hook_proc), module, 0).is_err() {
            send(Msg::Log("키보드 훅을 걸지 못했습니다".into()));
            return;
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

fn key_down(vk: u16) -> bool {
    unsafe { (GetAsyncKeyState(vk as i32) as u16 & 0x8000) != 0 }
}

/// 맨 앞 창이 탐색기이고 초점이 파일 목록(글자 입력 칸이 아닌 곳)에 있으면 그 창을 돌려준다.
fn explorer_list_focused(log: bool) -> Option<HWND> {
    unsafe {
        let fg = GetForegroundWindow();
        if fg.is_invalid() {
            return None;
        }
        let fg_class = class_name(fg);
        if fg_class != "CabinetWClass" && fg_class != "ExploreWClass" {
            return None;
        }
        let tid = GetWindowThreadProcessId(fg, None);
        let mut gi = GUITHREADINFO { cbSize: std::mem::size_of::<GUITHREADINFO>() as u32, ..Default::default() };
        if GetGUIThreadInfo(tid, &mut gi).is_err() || gi.hwndFocus.is_invalid() {
            return None;
        }
        let focus_class = class_name(gi.hwndFocus);
        let mut in_view = false;
        let mut h = gi.hwndFocus;
        for _ in 0..10 {
            if class_name(h) == "SHELLDLL_DefView" {
                in_view = true;
                break;
            }
            match GetParent(h) {
                Ok(p) if !p.is_invalid() => h = p,
                _ => break,
            }
        }
        let typing = focus_class.eq_ignore_ascii_case("Edit") || !gi.hwndCaret.is_invalid();
        if in_view && !typing {
            Some(fg)
        } else {
            // 글자를 입력하는 중이 아닌데도 조건이 안 맞은 경우만 남긴다(원인 추적용).
            if log && !typing {
                send(Msg::Log(format!("스페이스 통과: 초점={focus_class} 목록안={in_view}")));
            }
            None
        }
    }
}

unsafe extern "system" fn hook_proc(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    if code >= 0 && ENABLED.load(Ordering::Relaxed) {
        let kb = &*(lparam.0 as *const KBDLLHOOKSTRUCT);
        let down = wparam.0 as u32 == WM_KEYDOWN;
        let up = wparam.0 as u32 == WM_KEYUP;
        let vk = kb.vkCode as u16;
        if (kb.flags.0 & LLKHF_INJECTED.0) == 0 && (down || up) {
            if vk == VK_SPACE.0 {
                if up && SPACE_HELD.swap(false, Ordering::SeqCst) {
                    return LRESULT(1);
                }
                let modifier = key_down(VK_CONTROL.0) || key_down(VK_MENU.0) || key_down(VK_SHIFT.0) || key_down(VK_LWIN.0) || key_down(VK_RWIN.0);
                if down && !modifier {
                    if SPACE_HELD.load(Ordering::SeqCst) {
                        if kb.time.wrapping_sub(SPACE_AT.load(Ordering::SeqCst)) < 1500 {
                            SPACE_AT.store(kb.time, Ordering::SeqCst);
                            return LRESULT(1); // 누르고 있는 동안의 반복 입력
                        }
                        SPACE_HELD.store(false, Ordering::SeqCst); // 뗀 신호를 놓친 경우
                    }
                    if let Some(fg) = explorer_list_focused(true) {
                        SPACE_HELD.store(true, Ordering::SeqCst);
                        SPACE_AT.store(kb.time, Ordering::SeqCst);
                        send(Msg::Toggle(fg.0 as isize));
                        return LRESULT(1);
                    }
                }
            } else if VISIBLE.load(Ordering::Relaxed) {
                if vk == VK_ESCAPE.0 {
                    if explorer_list_focused(false).is_some() {
                        if down {
                            send(Msg::Close);
                        }
                        return LRESULT(1);
                    }
                } else if up && [VK_UP, VK_DOWN, VK_LEFT, VK_RIGHT, VK_HOME, VK_END, VK_PRIOR, VK_NEXT].iter().any(|k| k.0 == vk) {
                    // 방향키로 다른 파일을 고르면 미리보기도 따라 바뀐다.
                    if let Some(fg) = explorer_list_focused(false) {
                        send(Msg::Refresh(fg.0 as isize));
                    }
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
    let mut shown: Option<String> = None;
    while let Ok(msg) = rx.recv() {
        match msg {
            Msg::Toggle(fg) => {
                if VISIBLE.load(Ordering::SeqCst) {
                    hide(&app);
                    shown = None;
                } else {
                    match selected_path(HWND(fg as _)) {
                        Ok(Some(path)) => {
                            show(&app, &path);
                            shown = Some(path);
                        }
                        Ok(None) => log("고른 파일이 없습니다"),
                        Err(e) => log(&format!("선택 읽기 실패: {e}")),
                    }
                }
            }
            Msg::Refresh(fg) => {
                if !VISIBLE.load(Ordering::SeqCst) {
                    continue;
                }
                std::thread::sleep(Duration::from_millis(70)); // 탐색기가 선택을 바꿀 시간을 준다
                if let Ok(Some(path)) = selected_path(HWND(fg as _)) {
                    if shown.as_deref() != Some(path.as_str()) {
                        show(&app, &path);
                        shown = Some(path);
                    }
                }
            }
            Msg::Close => {
                hide(&app);
                shown = None;
            }
            Msg::Log(s) => log(&s),
        }
    }
}

/// 문제가 생겼을 때 원인을 찾기 위한 짧은 기록(%TEMP%\miribogi-quick.log). 누른 글자는 기록하지 않는다.
fn log(s: &str) {
    let path = std::env::temp_dir().join("miribogi-quick.log");
    if std::fs::metadata(&path).map(|m| m.len() > 200_000).unwrap_or(false) {
        let _ = std::fs::remove_file(&path);
    }
    if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(path) {
        let _ = writeln!(f, "{s}");
    }
}

/// 탐색기 창(fg)의 현재 탭에서 고른 첫 항목의 경로.
fn selected_path(fg: HWND) -> windows::core::Result<Option<String>> {
    unsafe {
        let windows: IShellWindows = CoCreateInstance(&ShellWindows, None, CLSCTX_LOCAL_SERVER)?;
        // 윈도우 11의 탭: 한 창에 탭마다 항목이 따로 있고, 보이는 탭의 창이 자식 중 맨 앞에 온다.
        let active_tab = FindWindowExW(Some(fg), None, w!("ShellTabWindowClass"), PCWSTR::null()).ok();
        for i in 0..windows.Count()? {
            let Ok(disp) = windows.Item(&VARIANT::from(i)) else { continue };
            let Ok(sp) = disp.cast::<IServiceProvider>() else { continue };
            let Ok(browser) = sp.QueryService::<IShellBrowser>(&SID_STopLevelBrowser) else { continue };
            let Ok(hwnd) = browser.GetWindow() else { continue };
            if hwnd != fg && GetAncestor(hwnd, GA_ROOT) != fg {
                continue;
            }
            if let Some(tab) = active_tab {
                if hwnd != tab && hwnd != fg {
                    continue;
                }
            }
            let view = browser.QueryActiveShellView()?;
            let folder: IFolderView = view.cast()?;
            let Ok(items) = folder.Items::<IShellItemArray>(SVGIO_SELECTION) else { return Ok(None) };
            if items.GetCount()? == 0 {
                return Ok(None);
            }
            let name = items.GetItemAt(0)?.GetDisplayName(SIGDN_FILESYSPATH)?;
            let path = name.to_string().ok();
            CoTaskMemFree(Some(name.0 as _));
            return Ok(path);
        }
        Ok(None)
    }
}

fn show(app: &AppHandle, path: &str) {
    *crate::PEEK_PATH.lock().unwrap() = Some(path.to_string());
    let win = match app.get_webview_window("peek") {
        Some(w) => {
            let _ = w.emit("peek-open", path);
            w
        }
        // 처음 쓸 때만 만든다. 창이 뜨면 화면 쪽에서 peek_path로 경로를 가져간다.
        None => match WebviewWindowBuilder::new(app, "peek", WebviewUrl::App("index.html?peek=1".into()))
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
            Ok(w) => w,
            Err(e) => return log(&format!("미리보기 창 만들기 실패: {e}")),
        },
    };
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
