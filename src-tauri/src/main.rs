#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod media;
mod archive;
mod office;
mod winocr;
#[cfg(windows)]
mod explorer;
#[cfg(windows)]
mod quick;

use std::path::PathBuf;
use std::sync::Mutex;

use tauri::ipc::{InvokeBody, Request, Response};
use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, RunEvent, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_autostart::ManagerExt;

/// 새로 만든 뷰어 창이 뜨자마자 열 파일.
static PENDING: Mutex<Option<String>> = Mutex::new(None);
/// WebView2 시작 인자. Tauri 기본값에 HEVC(H.265) 하드웨어 해독을 더한다. 모든 창이 같아야 한다.
pub const BROWSER_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --enable-features=PlatformHEVCDecoderSupport";
/// 빠른 미리보기 창이 보여 줄 파일.
pub static PEEK_PATH: Mutex<Option<String>> = Mutex::new(None);

/// 파일 전체를 읽어 바이너리 그대로 돌려준다.
/// `max`(바이트)보다 큰 파일은 읽지 않는다(미리보기에서 큰 파일을 통째로 올리지 않게).
#[tauri::command(async)]
fn read_file(path: String, max: Option<u64>) -> Result<Response, String> {
    let meta = std::fs::metadata(&path).map_err(|e| format!("{path}: {e}"))?;
    if meta.is_dir() {
        return Err("폴더는 열 수 없습니다.".into());
    }
    if max.is_some_and(|m| meta.len() > m) {
        return Err(format!("파일이 너무 큽니다. ({} MB)", meta.len() / 1_048_576));
    }
    let data = std::fs::read(&path).map_err(|e| format!("{path}: {e}"))?;
    // 서클 투 서치용으로 찍어 둔 화면 그림은 읽은 뒤 바로 지운다(화면 내용이 디스크에 남지 않게).
    let p = std::path::Path::new(&path);
    if p.file_name().and_then(|n| n.to_str()) == Some("miribogi-screen.bmp") && p.parent() == Some(std::env::temp_dir().as_path()) {
        let _ = std::fs::remove_file(p);
    }
    Ok(Response::new(data))
}

/// 파일의 앞부분만 읽는다(형식을 알아보는 데 쓴다).
#[tauri::command(async)]
fn read_head(path: String, len: u64) -> Result<Response, String> {
    use std::io::Read;
    let f = std::fs::File::open(&path).map_err(|e| format!("{path}: {e}"))?;
    let mut buf = Vec::new();
    f.take(len.min(4 * 1024 * 1024)).read_to_end(&mut buf).map_err(|e| e.to_string())?;
    Ok(Response::new(buf))
}

/// 폴더 안의 파일 이름들(앞뒤 파일로 넘기기용). 숨김·시스템 파일과 폴더는 뺀다.
#[tauri::command(async)]
fn list_dir(path: String) -> Result<Vec<String>, String> {
    let rd = std::fs::read_dir(&path).map_err(|e| format!("{path}: {e}"))?;
    Ok(rd.flatten().take(20_000).filter(|e| e.file_type().is_ok_and(|t| !t.is_dir()) && !hidden(e)).map(|e| e.file_name().to_string_lossy().into_owned()).collect())
}
#[cfg(windows)]
fn hidden(e: &std::fs::DirEntry) -> bool {
    use std::os::windows::fs::MetadataExt;
    e.metadata().is_ok_and(|m| m.file_attributes() & 0x6 != 0)   // HIDDEN | SYSTEM
}
#[cfg(not(windows))]
fn hidden(e: &std::fs::DirEntry) -> bool { e.file_name().to_string_lossy().starts_with('.') }

/// 파일·폴더 정보: 크기, 수정한 때(밀리초), 폴더인가, 폴더면 들어 있는 항목 수.
#[tauri::command(async)]
fn file_info(path: String) -> Result<serde_json::Value, String> {
    let meta = std::fs::metadata(&path).map_err(|e| format!("{path}: {e}"))?;
    let ms = |t: std::io::Result<std::time::SystemTime>| {
        t.ok().and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()).map(|d| d.as_millis() as u64)
    };
    let (files, dirs) = if meta.is_dir() {
        std::fs::read_dir(&path)
            .map(|rd| rd.flatten().take(100_000).fold((0u64, 0u64), |(f, d), e| if e.file_type().is_ok_and(|t| t.is_dir()) { (f, d + 1) } else { (f + 1, d) }))
            .unwrap_or((0, 0))
    } else {
        (0, 0)
    };
    Ok(serde_json::json!({
        "size": meta.len(), "modified": ms(meta.modified()), "created": ms(meta.created()),
        "dir": meta.is_dir(), "files": files, "dirs": dirs,
    }))
}

/// 본문(바이너리)을 `x-path` 헤더(퍼센트 인코딩된 UTF-8 경로)에 저장한다. 뷰어 창만 쓸 수 있다.
#[tauri::command]
fn write_file(window: tauri::WebviewWindow, request: Request<'_>) -> Result<(), String> {
    if window.label() != "main" {
        return Err("이 창에서는 저장할 수 없습니다".into());
    }
    let InvokeBody::Raw(data) = request.body() else {
        return Err("바이너리 본문이 필요합니다".into());
    };
    let raw = request
        .headers()
        .get("x-path")
        .and_then(|v| v.to_str().ok())
        .ok_or("저장 경로가 없습니다")?;
    let path = percent_decode(raw).ok_or("저장 경로를 해석할 수 없습니다")?;
    std::fs::write(&path, data).map_err(|e| format!("{path}: {e}"))
}

/// 뷰어 창이 처음 뜰 때 열 파일("연결 프로그램"으로 실행된 경우 등).
#[tauri::command]
fn initial_file() -> Option<String> {
    PENDING.lock().unwrap().take()
}

/// 화면 쪽에서 저장 여부를 확인한 뒤 부르는 진짜 끝내기.
/// 고른 부분의 그림을 Google 렌즈로 바로 보낸다: 그림을 담은 임시 웹 페이지가 기본 브라우저에서 스스로 업로드한다.
/// 편집한 문서를 저장할 기본 폴더: 바탕 화면의 "미리보기" 폴더(없으면 만든다).
#[tauri::command]
fn save_dir(app: AppHandle) -> Result<String, String> {
    let dir = app.path().desktop_dir().map_err(|e| e.to_string())?.join("미리보기");
    std::fs::create_dir_all(&dir).map_err(|e| format!("{}: {e}", dir.display()))?;
    Ok(dir.to_string_lossy().into_owned())
}

/// 재생 실패 등 화면 쪽 진단을 로그 파일에 남긴다.
#[tauri::command]
fn media_log(msg: String) {
    #[cfg(windows)]
    quick::log(&format!("media: {}", msg.chars().take(500).collect::<String>()));
    #[cfg(not(windows))]
    let _ = msg;
}

/// 동영상·소리 파일의 코덱 이름들(mp4·mov 계열만).
#[tauri::command(async)]
fn media_probe(path: String) -> Vec<String> {
    media::probe(&path)
}

/// 화면이 못 트는 파일을 재생할 수 있게 바꾸기 시작한다(뒤에서 돌고, 화면은 만들어지는 대로 읽어 튼다).
#[tauri::command(async)]
fn media_start(app: AppHandle, path: String, audio: bool) -> Result<media::JobInfo, String> {
    let ffmpeg = app.path().resource_dir().ok().map(|d| d.join("bin").join("ffmpeg.exe"));
    media::start(&path, audio, ffmpeg)
}

/// 빠른 미리보기에서 보던 동영상 위치(메인 창에서 열 때 이어서 튼다): (경로, 초, 재생 중, 기록 시각)
static RESUME: Mutex<Option<(String, f64, bool, std::time::Instant)>> = Mutex::new(None);
#[tauri::command]
fn resume_set(path: String, t: f64, playing: bool) {
    if t.is_finite() && t >= 0.0 {
        *RESUME.lock().unwrap() = Some((path, t, playing, std::time::Instant::now()));
    }
}
/// 같은 파일을 1분 안에 보던 기록이 있으면 (초, 재생 중)을 준다.
#[tauri::command]
fn resume_get(path: String) -> Option<(f64, bool)> {
    match &*RESUME.lock().unwrap() {
        Some((p, t, playing, at)) if p.eq_ignore_ascii_case(&path) && at.elapsed() < std::time::Duration::from_secs(60) => Some((*t, *playing)),
        _ => None,
    }
}
#[tauri::command]
fn resume_clear() {
    *RESUME.lock().unwrap() = None;
}
/// 동영상의 한 장면(t초)을 PNG 바이트로 준다(복사하기용).
#[tauri::command(async)]
fn media_frame_png(app: AppHandle, path: String, t: f64) -> Result<Response, String> {
    let ffmpeg = app.path().resource_dir().map_err(|e| e.to_string())?.join("bin").join("ffmpeg.exe");
    let tmp = std::env::temp_dir().join(format!("miribogi-frame-{}.png", std::process::id()));
    media::frame(&ffmpeg, &path, t, &tmp.to_string_lossy())?;
    let bytes = std::fs::read(&tmp).map_err(|e| e.to_string());
    let _ = std::fs::remove_file(&tmp);
    Ok(Response::new(bytes?))
}
/// 동영상의 한 장면(t초)을 PNG로 저장한다(앱에 든 FFmpeg로: 화면이 못 푸는 HEVC도 된다). 뷰어 창만.
#[tauri::command(async)]
fn media_frame(app: AppHandle, window: tauri::WebviewWindow, path: String, t: f64, to: String) -> Result<(), String> {
    if window.label() != "main" {
        return Err("이 창에서는 저장할 수 없습니다".into());
    }
    let ffmpeg = app.path().resource_dir().map_err(|e| e.to_string())?.join("bin").join("ffmpeg.exe");
    media::frame(&ffmpeg, &path, t, &to)
}

/// 압축 파일을 임시 폴더에 풀고(같은 파일이면 다시 풀지 않는다) 안의 파일 목록을 준다.
#[tauri::command(async)]
fn archive_open(path: String) -> Result<archive::Listing, String> {
    archive::open(&path)
}

/// 내려받기: 파일 사본을 사용자가 고른 곳에 만든다(같은 파일이면 아무것도 하지 않는다).
#[tauri::command(async)]
fn copy_file(from: String, to: String) -> Result<(), String> {
    let (a, b) = (std::path::Path::new(&from), std::path::Path::new(&to));
    if !a.is_file() {
        return Err("원본 파일이 없습니다".into());
    }
    if a.canonicalize().ok() == b.canonicalize().ok() {
        return Ok(());
    }
    if let Some(p) = b.parent() {
        std::fs::create_dir_all(p).map_err(|e| e.to_string())?;
    }
    std::fs::copy(a, b).map(|_| ()).map_err(|e| e.to_string())
}

/// 압축 파일 옆 폴더에 푼다.
#[tauri::command(async)]
fn archive_unpack(path: String) -> Result<String, String> {
    archive::unpack(&path)
}

/// 만들어지는 변환본 읽기(바이트 그대로 돌려준다: 웹 화면의 fetch 제한·CSP와 상관없다).
#[tauri::command(async)]
fn media_read(path: String, start: u64, len: u64) -> Result<tauri::ipc::Response, String> {
    media::read(&path, start, len).map(tauri::ipc::Response::new)
}

/// 화면에 저장하지 않은 편집이 있는가(창을 닫을 때 Rust가 직접 판단한다).
static DIRTY: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);
#[tauri::command]
fn set_dirty(on: bool) {
    DIRTY.store(on, std::sync::atomic::Ordering::Relaxed);
}
/// 저장 확인을 마친 화면이 창을 숨겨 달라고 한다.
#[tauri::command]
fn main_hide(window: tauri::WebviewWindow) {
    SHOW_GEN.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
    let _ = window.hide();
    wv_sleep_later(window.app_handle(), "main", 600, || false);
}
/// 숨은 창을 "그린 뒤 띄우기"의 예비 타이머가 늦게 창을 다시 띄우지 않게 하는 번호.
static SHOW_GEN: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);

#[tauri::command]
fn media_job(name: String) -> media::JobInfo {
    media::job(&name)
}

#[tauri::command]
fn media_cancel(name: String) {
    media::cancel(&name)
}

#[tauri::command]
fn lens_search(png_base64: String) -> Result<(), String> {
    if png_base64.is_empty() || png_base64.len() > 30_000_000 || !png_base64.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'+' || c == b'/' || c == b'=') {
        return Err("그림 자료가 올바르지 않습니다".into());
    }
    let html = format!(
        r#"<!doctype html><html lang="ko"><meta charset="utf-8"><title>Google 렌즈</title>
<body style="margin:0;height:100vh;display:grid;place-items:center;font:15px 'Segoe UI','Malgun Gothic',sans-serif;color:#5f6368;background:#f8f9fa">Google 렌즈로 보내는 중…
<form id="f" method="POST" enctype="multipart/form-data"><input type="file" name="encoded_image" id="i" hidden></form>
<script>
const b = atob("{png_base64}"), u = new Uint8Array(b.length);
for (let k = 0; k < b.length; k++) u[k] = b.charCodeAt(k);
const dt = new DataTransfer(); dt.items.add(new File([u], "image.png", {{ type: "image/png" }}));
const f = document.getElementById("f"); document.getElementById("i").files = dt.files;
f.action = "https://lens.google.com/v3/upload?hl=ko&re=df&ep=gsbubb&st=" + Date.now();
f.submit();
</script></body></html>"#
    );
    let path = std::env::temp_dir().join("miribogi-lens.html");
    std::fs::write(&path, html).map_err(|e| e.to_string())?;
    tauri_plugin_opener::open_path(&path, None::<&str>).map_err(|e| e.to_string())
}

#[tauri::command]
fn quit(app: AppHandle) {
    app.exit(0);
}

/// 워드·엑셀·파워포인트 문서를 설치된 오피스로 PDF로 바꾸고 그 경로를 돌려준다.
#[tauri::command(async)]
fn convert_office(window: tauri::WebviewWindow, path: String) -> Result<String, String> {
    office::convert(&path, (window.label() != "main") as usize, false)
}

/// 옛 오피스 문서(doc·xls·ppt 등)를 설치된 오피스로 새 형식의 임시 파일로 바꾸고 그 경로를 돌려준다(원본은 그대로).
#[tauri::command(async)]
fn convert_new(window: tauri::WebviewWindow, path: String) -> Result<String, String> {
    office::convert(&path, (window.label() != "main") as usize, true)
}

/// 그림(PNG 본문)의 글자를 Windows 글자 인식으로 읽는다.
#[tauri::command(async)]
fn ocr_image(request: Request<'_>) -> Result<serde_json::Value, String> {
    let InvokeBody::Raw(data) = request.body() else {
        return Err("그림 본문이 필요합니다".into());
    };
    winocr::recognize(data)
}

/// 단축키 설정 화면용: 지금 설정을 돌려준다.
#[tauri::command]
fn get_hotkeys(app: AppHandle) -> serde_json::Value {
    let s = load_settings(&app);
    serde_json::json!({
        "quick": s["quick_key"].as_u64().unwrap_or(DEFAULT_QUICK_KEY as u64),
        "circle": s["circle_key"].as_u64().unwrap_or(DEFAULT_CIRCLE_KEY as u64),
    })
}

/// 전역 단축키를 바꾼다. key = 가상 키 코드 | (Ctrl 1, Alt 2, Shift 4, Win 8) << 16.
#[tauri::command]
fn set_hotkey(app: AppHandle, which: String, key: u32) -> Result<(), String> {
    let field = match which.as_str() {
        "quick" => "quick_key",
        "circle" => "circle_key",
        _ => return Err("알 수 없는 단축키".into()),
    };
    // 조합 키 규칙: Win은 쓰지 않는다. 화면 어디서나 쓰는 서클 투 서치는 Ctrl이 꼭 있어야 하고,
    // 빠른 미리보기는 키 하나만 쓰거나 Ctrl을 포함해야 한다(Shift·Alt만 쓰면 글자 입력이나 메뉴와 부딪힌다).
    let (vk, mods) = (key & 0xffff, key >> 16);
    // 화면 어디서나 쓰는 키는 다른 프로그램의 Ctrl+C 같은 단축키를 가로채지 않도록 Ctrl+Shift나 Ctrl+Alt가 있어야 한다.
    // 빠른 미리보기 키를 조합 없이 쓸 때는 글자·숫자·Enter·Tab·Backspace를 받지 않는다(탐색기에서 글자로 파일 찾기를 막지 않게).
    let plain_bad = mods == 0 && (matches!(vk, 0x08 | 0x09 | 0x0d) || (0x30..=0x5a).contains(&vk));
    if vk == 0
        || vk == 0x1b
        || mods & !7 != 0
        || (which == "circle" && (mods & 1 == 0 || mods & 6 == 0))
        || (which == "quick" && ((mods != 0 && mods & 1 == 0) || plain_bad))
    {
        return Err("사용할 수 없는 단축키입니다.".into());
    }
    let mut s = load_settings(&app);
    let other = if which == "quick" { s["circle_key"].as_u64().unwrap_or(DEFAULT_CIRCLE_KEY as u64) } else { s["quick_key"].as_u64().unwrap_or(DEFAULT_QUICK_KEY as u64) };
    if other == key as u64 {
        return Err("이미 사용 중인 단축키입니다.".into());
    }
    s[field] = key.into();
    save_settings(&app, &s);
    #[cfg(windows)]
    quick::set_keys(
        s["quick_key"].as_u64().unwrap_or(DEFAULT_QUICK_KEY as u64) as u32,
        s["circle_key"].as_u64().unwrap_or(DEFAULT_CIRCLE_KEY as u64) as u32,
    );
    Ok(())
}

/// 단축키를 새로 정하는 동안에는 전역 단축키가 먼저 반응하지 않게 잠시 멈춘다.
#[tauri::command]
fn hotkeys_pause(on: bool) {
    #[cfg(windows)]
    quick::pause(on);
    #[cfg(not(windows))]
    let _ = on;
}

/// 스페이스
const DEFAULT_QUICK_KEY: u32 = 0x20;
/// Ctrl+Shift+스페이스
const DEFAULT_CIRCLE_KEY: u32 = 0x20 | (5 << 16);

#[tauri::command]
fn peek_path() -> Option<String> {
    PEEK_PATH.lock().unwrap().clone()
}

#[tauri::command]
fn peek_hide(app: AppHandle) {
    #[cfg(windows)]
    quick::hide(&app);
    #[cfg(not(windows))]
    let _ = app;
}

/// 빠른 미리보기에서 "편집": 뷰어 창에서 열고 미리보기 창을 닫는다(뷰어가 먼저 앞으로 오게).
#[tauri::command]
fn open_in_main(app: AppHandle, path: String) {
    show_main(&app, Some(path));
    peek_hide(app);
}

/// 메인 창 전환 단축키를 키보드 훅에 알려 준다(값: 가상 키 | 조합 키 << 16, 조합 키는 Ctrl=1 Alt=2 Shift=4).
#[tauri::command]
fn set_main_key(key: u32) {
    #[cfg(windows)]
    quick::set_main_key(key);
    #[cfg(not(windows))]
    let _ = key;
}

fn percent_decode(s: &str) -> Option<String> {
    let b = s.as_bytes();
    let mut out = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        if b[i] == b'%' {
            let hex = s.get(i + 1..i + 3)?;
            out.push(u8::from_str_radix(hex, 16).ok()?);
            i += 3;
        } else {
            out.push(b[i]);
            i += 1;
        }
    }
    String::from_utf8(out).ok()
}

fn file_arg<I: IntoIterator<Item = String>>(args: I) -> Option<String> {
    args.into_iter().skip(1).find(|a| !a.starts_with("--"))
}

/// 창을 숨기면 그 안의 웹 화면도 "안 보임"으로 바꿔 그리기·애니메이션·타이머를 멈춘다(숨은 창의 CPU 사용을 없앤다).
/// 다시 보일 때 번호를 올려, 늦게 도착한 "재우기"가 막 깨운 화면을 다시 재우지 않게 한다.
static WV_GEN: [std::sync::atomic::AtomicU64; 2] = [std::sync::atomic::AtomicU64::new(0), std::sync::atomic::AtomicU64::new(0)];
fn wv_gen(label: &str) -> &'static std::sync::atomic::AtomicU64 {
    &WV_GEN[(label != "main") as usize]
}
pub fn wv_visible(w: &tauri::WebviewWindow, on: bool) {
    if on {
        wv_gen(w.label()).fetch_add(1, std::sync::atomic::Ordering::SeqCst);
    }
    #[cfg(windows)]
    let _ = w.with_webview(move |pw| unsafe {
        let _ = pw.controller().SetIsVisible(on);
    });
    #[cfg(not(windows))]
    let _ = (w, on);
}
/// 다시 보이게 될 창임을 알린다(늦게 도착한 "재우기"를 무효로 만든다).
pub fn wv_wake_gen(label: &str) {
    wv_gen(label).fetch_add(1, std::sync::atomic::Ordering::SeqCst);
}
/// 숨긴 뒤 delay_ms 기다렸다가 재운다. 그새 다시 보였거나 busy()면 그대로 둔다.
/// 마지막 확인은 창 스레드(재우는 바로 그 자리)에서 해서, 막 깨운 창을 재우는 경합이 없다.
pub fn wv_sleep_later(app: &AppHandle, label: &'static str, delay_ms: u64, busy: impl Fn() -> bool + Send + 'static) {
    let app = app.clone();
    let gen = wv_gen(label).load(std::sync::atomic::Ordering::SeqCst);
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_millis(delay_ms));
        if busy() || wv_gen(label).load(std::sync::atomic::Ordering::SeqCst) != gen {
            return;
        }
        let Some(w) = app.get_webview_window(label) else { return };
        #[cfg(windows)]
        {
            let hwnd = w.hwnd().map(|h| h.0 as isize).unwrap_or(0);
            let _ = w.with_webview(move |pw| unsafe {
                if wv_gen(label).load(std::sync::atomic::Ordering::SeqCst) != gen {
                    return;
                }
                if hwnd != 0 && windows::Win32::UI::WindowsAndMessaging::IsWindowVisible(windows::Win32::Foundation::HWND(hwnd as _)).as_bool() {
                    return;
                }
                let _ = pw.controller().SetIsVisible(false);
            });
        }
        #[cfg(not(windows))]
        let _ = w;
    });
}

/// 뷰어 창을 앞으로 가져오고(없으면 만들고) path가 있으면 그 파일을 연다.
/// 창 만들기는 이벤트 처리기 안에서 하면 멈출 수 있어 별도 스레드에서 한다.
pub fn show_main(app: &AppHandle, path: Option<String>) {
    static BUSY: Mutex<()> = Mutex::new(());
    let app = app.clone();
    std::thread::spawn(move || {
        let _one_at_a_time = BUSY.lock();
        // 열 파일은 PENDING에 두고 화면 쪽이 initial_file로 가져간다.
        // (창이 아직 뜨는 중이어도, 이미 떠 있어도 같은 길로 전달되어 놓치지 않는다.)
        let has_file = path.is_some();
        if has_file {
            *PENDING.lock().unwrap() = path;
        }
        let w = match app.get_webview_window("main") {
            Some(w) => {
                wv_visible(&w, true);
                let _ = w.emit("open-file", ());
                w
            }
            None => match build_main(&app) {
                Some(w) => w,
                None => return,
            },
        };
        let visible = w.is_visible().unwrap_or(false) && !w.is_minimized().unwrap_or(false);
        if !has_file || visible {
            let _ = w.unminimize();
            let _ = w.show();
            let _ = w.set_focus();
            return;
        }
        // 숨어 있던 창에 파일을 연다: 시작 화면이 잠깐 보이지 않게, 화면 쪽이 파일을 그린 뒤 main_show로 띄운다.
        // 혹시 소식이 없으면 잠시 뒤 그냥 띄운다.
        let app2 = app.clone();
        let gen = SHOW_GEN.fetch_add(1, std::sync::atomic::Ordering::Relaxed) + 1;
        std::thread::spawn(move || {
            std::thread::sleep(std::time::Duration::from_millis(2500));
            if SHOW_GEN.load(std::sync::atomic::Ordering::Relaxed) != gen {
                return; // 그새 화면이 띄웠거나 사용자가 닫았다
            }
            if let Some(w) = app2.get_webview_window("main") {
                if !w.is_visible().unwrap_or(true) {
                    wv_visible(&w, true);
                    let _ = w.show();
                    let _ = w.set_focus();
                }
            }
        });
    });
}

/// 메인 창을 숨긴 채 만든다(처음 띄우는 데 1~2초 걸리므로 미리 만들어 둔다).
fn build_main(app: &AppHandle) -> Option<tauri::WebviewWindow> {
    WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
        .title("미리보기")
        .inner_size(1280.0, 820.0)
        .min_inner_size(900.0, 560.0)
        .visible(false)
        .additional_browser_args(BROWSER_ARGS)
        .build()
        .ok()
}

/// 화면 쪽이 파일을 다 그렸다: 메인 창을 띄운다.
#[tauri::command]
fn main_show(window: tauri::WebviewWindow) {
    SHOW_GEN.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
    wv_visible(&window, true);
    let _ = window.unminimize();
    let _ = window.show();
    let _ = window.set_focus();
}

// ── 설정(빠른 미리보기 켬/끔, 첫 실행 여부) ──
fn settings_path(app: &AppHandle) -> Option<PathBuf> {
    let dir = app.path().app_config_dir().ok()?;
    std::fs::create_dir_all(&dir).ok()?;
    Some(dir.join("settings.json"))
}
fn load_settings(app: &AppHandle) -> serde_json::Value {
    settings_path(app)
        .and_then(|p| std::fs::read_to_string(p).ok())
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_else(|| serde_json::json!({}))
}
fn save_settings(app: &AppHandle, v: &serde_json::Value) {
    if let Some(p) = settings_path(app) {
        let _ = std::fs::write(p, v.to_string());
    }
}

fn build_tray(app: &AppHandle, quick_on: bool, auto_on: bool) -> tauri::Result<()> {
    let open = MenuItem::with_id(app, "open", "미리보기 열기", true, None::<&str>)?;
    let quick = CheckMenuItem::with_id(app, "quick", "파일 탐색기에서 스페이스로 바로 열기", true, quick_on, None::<&str>)?;
    let auto = CheckMenuItem::with_id(app, "auto", "Windows 시작 시 자동 실행", true, auto_on, None::<&str>)?;
    let logs = MenuItem::with_id(app, "log", "진단 로그 보기", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "종료", true, None::<&str>)?;
    let menu = Menu::with_items(
        app,
        &[&open, &PredefinedMenuItem::separator(app)?, &quick, &auto, &logs, &PredefinedMenuItem::separator(app)?, &quit],
    )?;
    let (quick_item, auto_item) = (quick.clone(), auto.clone());
    let mut tray = TrayIconBuilder::with_id("tray")
        .tooltip("미리보기")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(move |app, ev| match ev.id().as_ref() {
            "open" => show_main(app, None),
            "quick" => {
                let on = quick_item.is_checked().unwrap_or(true);
                #[cfg(windows)]
                quick::set_enabled(app, on);
                let mut s = load_settings(app);
                s["quick"] = on.into();
                save_settings(app, &s);
            }
            "auto" => {
                let on = auto_item.is_checked().unwrap_or(false);
                let al = app.autolaunch();
                let ok = if on { al.enable() } else { al.disable() }.is_ok();
                if !ok {
                    let _ = auto_item.set_checked(al.is_enabled().unwrap_or(false));
                } else {
                    let mut s = load_settings(app);
                    s["auto"] = on.into();
                    save_settings(app, &s);
                }
            }
            "log" => {
                #[cfg(windows)]
                {
                    let path = quick::log_path();
                    if !path.exists() {
                        let _ = std::fs::write(&path, "아직 기록이 없습니다.\r\n");
                    }
                    let _ = std::process::Command::new("notepad.exe").arg(path).spawn();
                }
            }
            // 뷰어 창이 떠 있으면 저장하지 않은 표시가 있는지 화면 쪽에서 확인하고 끝낸다.
            "quit" => match app.get_webview_window("main") {
                Some(w) => {
                    wv_visible(&w, true);
                    let _ = w.show();
                    let _ = w.emit("quit-request", ());
                }
                None => app.exit(0),
            },
            _ => {}
        })
        .on_tray_icon_event(|tray, ev| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = ev {
                show_main(tray.app_handle(), None);
            }
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)?;
    Ok(())
}

/// 동영상·소리 파일을 조금씩 읽어 주는 주소(media://). 재생 위치를 옮길 때 필요한 부분 요청(Range)을 받는다.
/// 미디어 파일만 열어 준다(다른 파일은 읽지 못하게).
const MEDIA_EXT: &[&str] = &["mp4", "m4v", "mov", "webm", "mkv", "ogv", "3gp", "mpg", "mpeg", "ts", "m2ts", "avi", "wmv",
    "mp3", "wav", "m4a", "m4b", "aac", "ogg", "oga", "opus", "flac", "weba", "wma"];
fn media_response(req: &tauri::http::Request<Vec<u8>>) -> tauri::http::Response<Vec<u8>> {
    use std::io::{Read, Seek, SeekFrom};
    use tauri::http::{header, Response, StatusCode};
    let fail = |code: StatusCode| Response::builder().status(code).body(Vec::new()).unwrap();
    let raw = req.uri().path().trim_start_matches('/');
    let Some(path) = percent_decode(raw) else { return fail(StatusCode::BAD_REQUEST) };
    let ext = std::path::Path::new(&path).extension().and_then(|e| e.to_str()).unwrap_or("").to_ascii_lowercase();
    if !MEDIA_EXT.contains(&ext.as_str()) {
        return fail(StatusCode::FORBIDDEN);
    }
    let Ok(mut f) = std::fs::File::open(&path) else { return fail(StatusCode::NOT_FOUND) };
    let total = f.metadata().map(|m| m.len()).unwrap_or(0);
    let mime = match ext.as_str() {
        "mp4" | "m4v" => "video/mp4", "mov" => "video/quicktime", "webm" => "video/webm", "mkv" => "video/x-matroska",
        "ogv" => "video/ogg", "3gp" => "video/3gpp", "mpg" | "mpeg" => "video/mpeg", "ts" | "m2ts" => "video/mp2t",
        "avi" => "video/x-msvideo", "wmv" => "video/x-ms-wmv", "mp3" => "audio/mpeg", "wav" => "audio/wav",
        "m4a" | "m4b" => "audio/mp4", "aac" => "audio/aac", "ogg" | "oga" => "audio/ogg", "opus" => "audio/ogg",
        "flac" => "audio/flac", "weba" => "audio/webm", "wma" => "audio/x-ms-wma", _ => "application/octet-stream",
    };
    const CHUNK: u64 = 4 * 1024 * 1024;
    // "bytes=시작-끝" (끝은 없을 수 있다)
    let range = req.headers().get(header::RANGE).and_then(|v| v.to_str().ok()).and_then(|v| {
        let v = v.strip_prefix("bytes=")?.split(',').next()?.trim();
        let (a, b) = v.split_once('-')?;
        if a.is_empty() {
            let n: u64 = b.parse().ok()?; // 끝에서 n바이트
            Some((total.saturating_sub(n), total.saturating_sub(1)))
        } else {
            let a: u64 = a.parse().ok()?;
            Some((a, b.parse().ok().unwrap_or(u64::MAX)))
        }
    });
    let (start, end, partial) = match range {
        Some((a, _)) if a >= total && total > 0 => {
            return Response::builder()
                .status(StatusCode::RANGE_NOT_SATISFIABLE)
                .header(header::CONTENT_RANGE, format!("bytes */{total}"))
                .body(Vec::new())
                .unwrap()
        }
        Some((a, b)) => (a, b.min(total.saturating_sub(1)).min(a + CHUNK - 1), true),
        None if total > CHUNK => (0, CHUNK - 1, true),
        None => (0, total.saturating_sub(1), false),
    };
    let mut buf = vec![0u8; if total == 0 { 0 } else { (end - start + 1) as usize }];
    if f.seek(SeekFrom::Start(start)).and_then(|_| f.read_exact(&mut buf)).is_err() {
        return fail(StatusCode::INTERNAL_SERVER_ERROR);
    }
    let mut res = Response::builder()
        .header(header::CONTENT_TYPE, mime)
        .header(header::ACCEPT_RANGES, "bytes")
        .header(header::CONTENT_LENGTH, buf.len().to_string());
    res = if partial {
        res.status(StatusCode::PARTIAL_CONTENT).header(header::CONTENT_RANGE, format!("bytes {start}-{end}/{total}"))
    } else {
        res.status(StatusCode::OK)
    };
    res.body(buf).unwrap()
}

fn main() {
    // 예기치 않게 죽으면 원인을 진단 로그에 남긴다.
    #[cfg(windows)]
    std::panic::set_hook(Box::new(|info| quick::log(&format!("오류로 종료: {info}"))));
    tauri::Builder::default()
        // 이미 실행 중이면(트레이 대기 포함) 새로 띄우지 않고 기존 프로그램이 파일을 연다.
        .plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
            show_main(app, file_arg(argv));
        }))
        // 메인 창 닫기: 화면(JS)이 멈춰 있어도 닫히도록 Rust가 직접 숨긴다. 저장 안 한 편집이 있으면 화면에 물어본다.
        .on_window_event(|w, ev| {
            if w.label() != "main" {
                return;
            }
            if let tauri::WindowEvent::CloseRequested { api, .. } = ev {
                api.prevent_close();
                if DIRTY.load(std::sync::atomic::Ordering::Relaxed) {
                    let _ = w.emit("close-ask", ());
                } else {
                    SHOW_GEN.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
                    let _ = w.hide();
                    let _ = w.emit("main-hidden", ());
                    wv_sleep_later(w.app_handle(), "main", 600, || false);
                }
            }
        })
        .register_asynchronous_uri_scheme_protocol("media", |_ctx, request, responder| {
            std::thread::spawn(move || responder.respond(media_response(&request)));
        })
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--hidden"]),
        ))
        .invoke_handler(tauri::generate_handler![
            read_file, read_head, file_info, list_dir, write_file, resume_set, resume_get, resume_clear, media_frame, media_frame_png, initial_file, quit, lens_search, set_main_key, convert_office, convert_new, ocr_image, get_hotkeys, set_hotkey, hotkeys_pause,
            peek_path, peek_hide, open_in_main, media_probe, media_start, media_job, media_cancel, archive_open, archive_unpack, copy_file, main_show, main_hide, set_dirty, media_read, media_log, save_dir
        ])
        .setup(|app| {
            let handle = app.handle().clone();
            office::clean_cache();
            media::warm(handle.path().resource_dir().ok().map(|d| d.join("bin").join("ffmpeg.exe")));

            let mut s = load_settings(&handle);
            let quick_on = s["quick"].as_bool().unwrap_or(true);
            // 첫 실행 때 한 번만 시작 프로그램에 등록한다. 트레이에서 끌 수 있다.
            if !s["installed"].as_bool().unwrap_or(false) {
                let _ = handle.autolaunch().enable();
                s["installed"] = true.into();
                s["quick"] = quick_on.into();
                save_settings(&handle, &s);
            }
            // 새 버전을 덮어 설치하면 설치 프로그램이 시작 프로그램 등록을 지운다.
            // 사용자가 끄지 않았다면(설정에 남겨 둔 값) 다시 등록한다.
            if s["auto"].as_bool().unwrap_or(true) && !handle.autolaunch().is_enabled().unwrap_or(false) {
                let _ = handle.autolaunch().enable();
            }
            let auto_on = handle.autolaunch().is_enabled().unwrap_or(false);
            build_tray(&handle, quick_on, auto_on)?;

            #[cfg(windows)]
            quick::start(
                handle.clone(),
                quick_on,
                s["quick_key"].as_u64().unwrap_or(DEFAULT_QUICK_KEY as u64) as u32,
                s["circle_key"].as_u64().unwrap_or(DEFAULT_CIRCLE_KEY as u64) as u32,
            );

            let args: Vec<String> = std::env::args().collect();
            if !args.iter().any(|a| a == "--hidden") {
                show_main(&handle, file_arg(args));
            } else {
                // 트레이로 시작했을 때: 메인 창을 숨긴 채 미리 만들어 두어 처음 열 때도 바로 뜨게 한다.
                let h = handle.clone();
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_secs(4));
                    if h.get_webview_window("main").is_none() && build_main(&h).is_some() {
                        // 다 불러온 뒤 재워 둔다(열 때 show_main이 깨운다). 번호는 지금 잡아, 그새 파일을 열면 재우지 않는다.
                        wv_sleep_later(&h, "main", 3600, || false);
                    }
                });
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("미리보기를 시작하지 못했습니다")
        .run(|_app, event| {
            // 창을 모두 닫아도 트레이에서 대기한다. "종료"(exit 호출)일 때만 끝난다.
            if let RunEvent::ExitRequested { api, code, .. } = event {
                if code.is_none() {
                    api.prevent_exit();
                }
            }
        });
}
