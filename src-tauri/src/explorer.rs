//! 탐색기 창에서 "커서 아래 파일"과 "고른 파일"의 경로를 알아낸다.
//!
//! 1. 화면 접근성(UI Automation)으로 커서 아래 항목, 고른 항목, 초점 항목의 이름을 읽는다.
//! 2. 탐색기에 직접 묻는다(IShellWindows). 탐색기가 다른 입력을 처리하는 중이면(0x8001010D 등)
//!    전용 STA 스레드에서 잠깐씩 쉬며 다시 묻는다.
//! 3. 그래도 답이 없으면 탐색기에 묻지 않고 주소 표시줄·창 제목·화면 접근성 정보에서 폴더 경로를 얻어
//!    1의 이름으로 파일을 찾는다.
use std::path::{Path, PathBuf};
use std::sync::mpsc::channel;
use std::time::Duration;

use windows::core::{w, Interface, BOOL, PCWSTR};
use windows::Win32::Foundation::{HWND, LPARAM, WPARAM};
use windows::Win32::Storage::FileSystem::FILE_FLAGS_AND_ATTRIBUTES;
use windows::Win32::System::Com::{
    CoCreateInstance, CoInitializeEx, CoTaskMemFree, CoUninitialize, IServiceProvider, CLSCTX_LOCAL_SERVER,
    COINIT_APARTMENTTHREADED,
};
use windows::Win32::System::Variant::VARIANT;
use windows::Win32::UI::Accessibility::{
    IUIAutomation, IUIAutomationElement, IUIAutomationSelectionPattern, IUIAutomationValuePattern, TreeScope_Children,
    TreeScope_Descendants, UIA_ClassNamePropertyId, UIA_ComboBoxControlTypeId, UIA_ControlTypePropertyId,
    UIA_EditControlTypeId, UIA_IsOffscreenPropertyId, UIA_ListControlTypeId, UIA_ListItemControlTypeId,
    UIA_NamePropertyId, UIA_SelectionPatternId, UIA_SplitButtonControlTypeId, UIA_ToolBarControlTypeId,
    UIA_ValuePatternId,
};
use windows::Win32::UI::Shell::{
    FOLDERID_Desktop, FOLDERID_Documents, FOLDERID_Downloads, FOLDERID_Music, FOLDERID_Pictures, FOLDERID_Profile,
    FOLDERID_SkyDrive, FOLDERID_Videos, IFolderView, IPersistFolder2, IShellBrowser, IShellItemArray, IShellWindows,
    SHGetFileInfoW, SHGetKnownFolderPath, SHGetPathFromIDListEx, ShellWindows, GPFIDL_DEFAULT, KF_FLAG_DEFAULT,
    SHFILEINFOW, SHGFI_DISPLAYNAME, SID_STopLevelBrowser, SIGDN_FILESYSPATH, SIGDN_NORMALDISPLAY, SVGIO_ALLVIEW,
    SVGIO_FLAG_VIEWORDER, SVGIO_SELECTION, _SVGIO,
};
use windows::Win32::UI::WindowsAndMessaging::{
    EnumChildWindows, FindWindowExW, GetAncestor, GetClassNameW, GetWindowTextW, IsWindowVisible, SendMessageTimeoutW,
    GA_ROOT, SMTO_ABORTIFHUNG, WM_GETTEXT,
};

use crate::quick::log;

fn class_name(hwnd: HWND) -> String {
    let mut buf = [0u16; 80];
    let n = unsafe { GetClassNameW(hwnd, &mut buf) };
    String::from_utf16_lossy(&buf[..n.max(0) as usize])
}

// ───────────────────────── 화면 접근성으로 이름 읽기 ─────────────────────────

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

/// 탐색기 창의 파일 목록(지금 보이는 탭의 것).
fn items_view(uia: &IUIAutomation, fg: HWND, near: Option<&IUIAutomationElement>) -> Option<IUIAutomationElement> {
    unsafe {
        // 커서 아래 항목이 있으면 그 부모 목록이 곧 파일 목록이다.
        if let Some(el) = near {
            let walker = uia.ControlViewWalker().ok()?;
            let mut cur = walker.GetParentElement(el).ok();
            for _ in 0..4 {
                let Some(c) = cur else { break };
                if c.CurrentControlType().ok() == Some(UIA_ListControlTypeId) {
                    return Some(c);
                }
                cur = walker.GetParentElement(&c).ok();
            }
        }
        let root = uia.ElementFromHandle(fg).ok()?;
        let visible = uia.CreatePropertyCondition(UIA_IsOffscreenPropertyId, &VARIANT::from(false)).ok()?;
        let by_class = uia.CreatePropertyCondition(UIA_ClassNamePropertyId, &VARIANT::from("UIItemsView")).ok()?;
        let by_type = uia.CreatePropertyCondition(UIA_ControlTypePropertyId, &VARIANT::from(UIA_ListControlTypeId.0)).ok()?;
        for c in [by_class, by_type] {
            let cond = uia.CreateAndCondition(&c, &visible).ok()?;
            if let Ok(el) = root.FindFirst(TreeScope_Descendants, &cond) {
                return Some(el);
            }
        }
        None
    }
}

/// 파일 목록에서 고른 첫 항목.
fn selection_item(uia: &IUIAutomation, list: &IUIAutomationElement) -> Option<(String, IUIAutomationElement)> {
    unsafe {
        let pat: IUIAutomationSelectionPattern = list.GetCurrentPatternAs(UIA_SelectionPatternId).ok()?;
        let arr = pat.GetCurrentSelection().ok()?;
        if arr.Length().ok()? < 1 {
            return None;
        }
        list_item(uia, arr.GetElement(0).ok()?, false, "고른 항목")
    }
}

// ───────────────────────── 탐색기에 직접 묻기 (전용 STA 스레드) ─────────────────────────

/// 탐색기 탭 하나에서 알아낸 것.
#[derive(Default)]
struct ViewInfo {
    /// 폴더의 실제 경로(가상 폴더면 없음)
    dir: Option<PathBuf>,
    /// 지금 보이는 탭인가
    active: bool,
    /// 탐색기가 알려 준 고른 파일
    selected: Option<String>,
    /// 찾아 달라고 넘긴 이름마다, 화면 순서대로 보이는 이름이 같은 파일들
    matches: Vec<Vec<String>>,
}

/// 탐색기가 잠시 바빠서 거절한 경우인가.
fn busy(e: &windows::core::Error) -> bool {
    matches!(e.code().0 as u32, 0x8001010D | 0x80010001 | 0x8001010A)
}

/// 탐색기가 바쁘다며 거절하면 잠깐씩 쉬며 다시 묻는다.
fn retry<T>(tries: &mut u32, mut f: impl FnMut() -> windows::core::Result<T>) -> windows::core::Result<T> {
    let mut n = 0;
    loop {
        match f() {
            Ok(v) => return Ok(v),
            Err(e) if busy(&e) && n < 10 => {
                n += 1;
                *tries += 1;
                std::thread::sleep(Duration::from_millis(15 * n as u64));
            }
            Err(e) => return Err(e),
        }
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

fn view_dir(folder: &IFolderView, tries: &mut u32) -> Option<PathBuf> {
    unsafe {
        if let Ok(pf) = retry(tries, || folder.GetFolder::<IPersistFolder2>()) {
            if let Ok(pidl) = retry(tries, || pf.GetCurFolder()) {
                let mut buf = [0u16; 1024];
                let ok = SHGetPathFromIDListEx(pidl, &mut buf, GPFIDL_DEFAULT).as_bool();
                CoTaskMemFree(Some(pidl as _));
                if ok {
                    let n = buf.iter().position(|&c| c == 0).unwrap_or(0);
                    if n > 0 {
                        return Some(PathBuf::from(String::from_utf16_lossy(&buf[..n])));
                    }
                }
            }
        }
        let items: IShellItemArray = retry(tries, || folder.Items(SVGIO_ALLVIEW)).ok()?;
        let first = item_path(&items, 0)?;
        Path::new(&first).parent().map(Path::to_path_buf)
    }
}

/// 화면 순서대로 항목을 훑어 보이는 이름이 name인 파일들을 모은다.
fn by_view_order(folder: &IFolderView, name: &str, tries: &mut u32) -> Vec<String> {
    let mut found = Vec::new();
    unsafe {
        let Ok(items) = retry(tries, || folder.Items::<IShellItemArray>(_SVGIO(SVGIO_ALLVIEW.0 | SVGIO_FLAG_VIEWORDER.0)))
        else {
            return found;
        };
        let count = items.GetCount().unwrap_or(0).min(20_000);
        for i in 0..count {
            let Ok(item) = items.GetItemAt(i) else { continue };
            let Ok(disp) = item.GetDisplayName(SIGDN_NORMALDISPLAY) else { continue };
            let same = disp.to_string().map(|d| d == name).unwrap_or(false);
            CoTaskMemFree(Some(disp.0 as _));
            if same {
                if let Some(p) = item_path(&items, i) {
                    found.push(p);
                    if found.len() >= 8 {
                        break;
                    }
                }
            }
        }
    }
    found
}

/// 실제 폴더에서 보이는 이름 name에 맞는 파일들(정확히 같은 이름 우선, 없으면 확장자를 뗀 이름이 같은 파일).
fn in_dir(dir: &Path, name: &str) -> Vec<String> {
    let exact = dir.join(name);
    if exact.exists() {
        return vec![exact.to_string_lossy().into_owned()];
    }
    let Ok(rd) = std::fs::read_dir(dir) else { return Vec::new() };
    let mut same: Vec<String> = rd
        .flatten()
        .take(50_000)
        .map(|e| e.path())
        .filter(|p| p.file_stem().and_then(|s| s.to_str()) == Some(name))
        .map(|p| p.to_string_lossy().into_owned())
        .collect();
    same.sort();
    same
}

fn snapshot_sta(fg: HWND, names: &[String], verbose: bool) -> Vec<ViewInfo> {
    let mut out = Vec::new();
    let mut others = Vec::new();
    let mut notes = Vec::new();
    let mut tries = 0u32;
    unsafe {
        let windows: IShellWindows = match retry(&mut tries, || CoCreateInstance(&ShellWindows, None, CLSCTX_LOCAL_SERVER)) {
            Ok(w) => w,
            Err(e) => {
                log(&format!("탐색기 창 목록을 얻지 못했습니다: {e}"));
                return out;
            }
        };
        // 윈도우 11의 탭: 한 창에 탭마다 항목이 따로 있고, 보이는 탭의 창이 자식 중 맨 앞에 온다.
        let active_tab = FindWindowExW(Some(fg), None, w!("ShellTabWindowClass"), PCWSTR::null()).ok();
        let count = retry(&mut tries, || windows.Count()).unwrap_or(0);
        for i in 0..count {
            let step = (|| -> windows::core::Result<(HWND, IFolderView)> {
                let disp = retry(&mut tries, || windows.Item(&VARIANT::from(i)))?;
                let sp: IServiceProvider = disp.cast()?;
                let browser: IShellBrowser = retry(&mut tries, || sp.QueryService(&SID_STopLevelBrowser))?;
                let hwnd = retry(&mut tries, || browser.GetWindow())?;
                let view = retry(&mut tries, || browser.QueryActiveShellView())?;
                Ok((hwnd, view.cast()?))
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
            let dir = view_dir(&folder, &mut tries);
            let selected = if active {
                retry(&mut tries, || folder.Items::<IShellItemArray>(SVGIO_SELECTION))
                    .ok()
                    .filter(|items| items.GetCount().unwrap_or(0) > 0)
                    .and_then(|items| item_path(&items, 0))
            } else {
                None
            };
            let matches = names
                .iter()
                .map(|n| {
                    let local = dir.as_deref().map(|d| in_dir(d, n)).unwrap_or_default();
                    // 이름이 같은 파일이 여럿이거나 실제 폴더가 아니면 화면 순서를 탐색기에 묻는다.
                    if local.len() == 1 || (!related && local.is_empty()) {
                        local
                    } else {
                        let ordered = by_view_order(&folder, n, &mut tries);
                        if ordered.is_empty() { local } else { ordered }
                    }
                })
                .collect();
            notes.push(format!(
                "#{i} {}{} 폴더={} 고른파일={}",
                class_name(hwnd),
                if active { " (보이는 탭)" } else if related { " (같은 창)" } else { "" },
                if dir.is_some() { "있음" } else { "가상" },
                if selected.is_some() { "있음" } else { "없음" }
            ));
            let v = ViewInfo { dir, active, selected, matches };
            if related { out.push(v) } else { others.push(v) }
        }
        out.sort_by_key(|v| !v.active);
        if out.is_empty() && !others.is_empty() {
            notes.push("이 창과 짝지은 보기가 없어 다른 탐색기 보기를 후보로 씁니다".into());
            out = others;
        }
    }
    if verbose {
        log(&format!(
            "탐색기 보기 {}개{}: {}",
            out.len(),
            if tries > 0 { format!(" (바빠서 {tries}번 다시 물음)") } else { String::new() },
            notes.join(" / ")
        ));
    }
    out
}

/// 탐색기에 직접 묻는다. 전용 STA 스레드에서 하고, 2.5초 안에 답이 없으면 포기한다.
fn snapshot(fg: HWND, names: Vec<String>, verbose: bool) -> Vec<ViewInfo> {
    let fgv = fg.0 as isize;
    let (tx, rx) = channel();
    std::thread::spawn(move || {
        unsafe {
            let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        }
        let r = snapshot_sta(HWND(fgv as _), &names, verbose);
        let _ = tx.send(r);
        unsafe { CoUninitialize() };
    });
    match rx.recv_timeout(Duration::from_millis(2500)) {
        Ok(r) => r,
        Err(_) => {
            log("탐색기가 제때 답하지 않았습니다");
            Vec::new()
        }
    }
}

// ───────────────────────── 탐색기에 묻지 않고 폴더 경로 얻기 ─────────────────────────

/// 글에서 "C:\..."나 "\\서버\..." 꼴의 실제 폴더 경로를 찾는다.
fn path_in(text: &str) -> Option<PathBuf> {
    let b = text.as_bytes();
    for i in 0..b.len() {
        let drive = i + 2 < b.len() && b[i].is_ascii_alphabetic() && b[i + 1] == b':' && b[i + 2] == b'\\';
        let unc = i + 1 < b.len() && b[i] == b'\\' && b[i + 1] == b'\\';
        if (drive || unc) && text.is_char_boundary(i) {
            let p = PathBuf::from(text[i..].trim());
            if p.is_dir() {
                return Some(p);
            }
        }
    }
    None
}

unsafe extern "system" fn collect_child(h: HWND, lp: LPARAM) -> BOOL {
    let v = &mut *(lp.0 as *mut Vec<HWND>);
    v.push(h);
    BOOL(1)
}

/// 주소 표시줄(옛 방식 도구 모음)의 글 "주소: C:\..."에서 경로를 얻는다.
fn address_bar_dir(fg: HWND) -> Option<PathBuf> {
    let mut kids: Vec<HWND> = Vec::new();
    unsafe {
        let _ = EnumChildWindows(Some(fg), Some(collect_child), LPARAM(&mut kids as *mut _ as isize));
        for h in kids {
            if !IsWindowVisible(h).as_bool() {
                continue;
            }
            let c = class_name(h);
            if c != "ToolbarWindow32" && c != "Edit" && c != "ComboBoxEx32" {
                continue;
            }
            let mut buf = [0u16; 1024];
            let mut got = 0usize;
            let ok = SendMessageTimeoutW(
                h,
                WM_GETTEXT,
                WPARAM(buf.len()),
                LPARAM(buf.as_mut_ptr() as isize),
                SMTO_ABORTIFHUNG,
                120,
                Some(&mut got),
            );
            if ok.0 == 0 || got == 0 {
                continue;
            }
            if let Some(p) = path_in(&String::from_utf16_lossy(&buf[..got.min(buf.len())])) {
                return Some(p);
            }
        }
    }
    None
}

fn known_folders() -> Vec<PathBuf> {
    let ids = [
        FOLDERID_Downloads,
        FOLDERID_Desktop,
        FOLDERID_Documents,
        FOLDERID_Pictures,
        FOLDERID_Videos,
        FOLDERID_Music,
        FOLDERID_SkyDrive,
        FOLDERID_Profile,
    ];
    let mut out = Vec::new();
    for id in ids {
        unsafe {
            if let Ok(p) = SHGetKnownFolderPath(&id, KF_FLAG_DEFAULT, None) {
                if let Ok(s) = p.to_string() {
                    out.push(PathBuf::from(s));
                }
                CoTaskMemFree(Some(p.0 as _));
            }
        }
    }
    out
}

/// 폴더가 탐색기에 보이는 이름(예: Downloads → 다운로드).
fn display_name(p: &Path) -> String {
    let wide: Vec<u16> = p.as_os_str().to_string_lossy().encode_utf16().chain(Some(0)).collect();
    let mut info = SHFILEINFOW::default();
    unsafe {
        SHGetFileInfoW(
            PCWSTR(wide.as_ptr()),
            FILE_FLAGS_AND_ATTRIBUTES(0),
            Some(&mut info),
            std::mem::size_of::<SHFILEINFOW>() as u32,
            SHGFI_DISPLAYNAME,
        );
    }
    let n = info.szDisplayName.iter().position(|&c| c == 0).unwrap_or(0);
    String::from_utf16_lossy(&info.szDisplayName[..n])
}

/// 창 제목에서 폴더를 알아낸다: 전체 경로를 보여 주는 설정이면 그 경로, 아니면 드라이브나 자주 쓰는 폴더 이름.
fn title_dir(fg: HWND) -> Option<PathBuf> {
    let mut buf = [0u16; 512];
    let n = unsafe { GetWindowTextW(fg, &mut buf) };
    let title = String::from_utf16_lossy(&buf[..n.max(0) as usize]);
    let title = title.split(" - ").next().unwrap_or("").trim().to_string();
    if title.is_empty() {
        return None;
    }
    if let Some(p) = path_in(&title) {
        return Some(p);
    }
    // "로컬 디스크 (C:)" 같은 드라이브
    if let Some(i) = title.rfind(":)") {
        if i >= 2 && title.is_char_boundary(i - 1) {
            let letter = &title[i - 1..i];
            let p = PathBuf::from(format!("{letter}:\\"));
            if p.is_dir() {
                return Some(p);
            }
        }
    }
    known_folders().into_iter().find(|p| display_name(p) == title || p.file_name().and_then(|s| s.to_str()) == Some(title.as_str()))
}

/// 화면 접근성 정보에서 경로가 적힌 곳(주소 표시줄 등)을 찾는다.
fn uia_dir(uia: &IUIAutomation, fg: HWND) -> Option<PathBuf> {
    unsafe {
        let root = uia.ElementFromHandle(fg).ok()?;
        let mut cond = None;
        for t in [UIA_EditControlTypeId, UIA_ComboBoxControlTypeId, UIA_ToolBarControlTypeId, UIA_SplitButtonControlTypeId] {
            let c = uia.CreatePropertyCondition(UIA_ControlTypePropertyId, &VARIANT::from(t.0)).ok()?;
            cond = Some(match cond {
                None => c,
                Some(prev) => uia.CreateOrCondition(&prev, &c).ok()?,
            });
        }
        let all = root.FindAll(TreeScope_Descendants, &cond?).ok()?;
        for i in 0..all.Length().ok()?.min(400) {
            let Ok(el) = all.GetElement(i) else { continue };
            if let Ok(name) = el.CurrentName() {
                if let Some(p) = path_in(&name.to_string()) {
                    return Some(p);
                }
            }
            if let Ok(v) = el.GetCurrentPatternAs::<IUIAutomationValuePattern>(UIA_ValuePatternId) {
                if let Ok(val) = v.CurrentValue() {
                    if let Some(p) = path_in(&val.to_string()) {
                        return Some(p);
                    }
                }
            }
        }
        None
    }
}

fn fallback_dir(uia: Option<&IUIAutomation>, fg: HWND, verbose: bool) -> Option<PathBuf> {
    let (dir, how) = if let Some(d) = address_bar_dir(fg) {
        (Some(d), "주소 표시줄")
    } else if let Some(d) = title_dir(fg) {
        (Some(d), "창 제목")
    } else if let Some(d) = uia.and_then(|u| uia_dir(u, fg)) {
        (Some(d), "화면 접근성 정보")
    } else {
        (None, "")
    };
    if verbose {
        log(&match &dir {
            Some(_) => format!("탐색기에 묻지 않고 폴더를 알아냈습니다 ({how})"),
            None => "탐색기에 묻지 않고는 폴더를 알 수 없습니다 (주소 표시줄·창 제목·화면 정보 모두 실패)".into(),
        });
    }
    dir
}

// ───────────────────────── 합치기 ─────────────────────────

/// 화면 목록에서 이름이 같은 항목들 가운데 `el`이 몇 번째인지. 항목 수가 `expect`와 다르면 알 수 없다.
fn same_name_index(uia: &IUIAutomation, el: &IUIAutomationElement, name: &str, expect: usize) -> Option<usize> {
    unsafe {
        let parent = uia.ControlViewWalker().ok()?.GetParentElement(el).ok()?;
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
        same.iter().position(|e| uia.CompareElements(e, el).map(|b| b.as_bool()).unwrap_or(false))
    }
}

/// 후보가 여럿이면 화면 순서로 고르고, 알 수 없으면 첫째를 쓴다.
fn choose(uia: Option<&IUIAutomation>, mut cands: Vec<String>, name: &str, el: &IUIAutomationElement) -> Option<String> {
    if cands.len() > 1 {
        if let Some(k) = uia.and_then(|u| same_name_index(u, el, name, cands.len())) {
            return Some(cands.swap_remove(k));
        }
    }
    cands.into_iter().next()
}

/// 탐색기 창 fg에서 (커서 아래 파일, 고른 파일)을 알아낸다. hover가 false면 커서 아래는 보지 않는다.
pub fn pick(uia: Option<&IUIAutomation>, fg: HWND, hover: bool, verbose: bool) -> (Option<String>, Option<String>) {
    // 1. 화면 접근성으로 이름을 읽는다.
    let mut hov: Option<(String, IUIAutomationElement)> = None;
    let mut sel: Option<(String, IUIAutomationElement)> = None;
    if let Some(u) = uia {
        unsafe {
            if hover {
                match u.ElementFromPoint(crate::quick::cursor()) {
                    Ok(el) => hov = list_item(u, el, verbose, "커서 아래"),
                    Err(e) => log(&format!("커서 아래 항목을 얻지 못했습니다: {e}")),
                }
            }
            if let Some(list) = items_view(u, fg, hov.as_ref().map(|h| &h.1)) {
                sel = selection_item(u, &list);
            }
            if sel.is_none() {
                if let Ok(el) = u.GetFocusedElement() {
                    sel = list_item(u, el, false, "초점");
                }
            }
        }
    }
    if verbose {
        log(&format!(
            "화면에서 읽음: 커서 아래 항목={} 고른 항목={}",
            if hov.is_some() { "있음" } else { "없음" },
            if sel.is_some() { "있음" } else { "없음" }
        ));
    }

    // 2. 탐색기에 직접 묻는다.
    let names: Vec<String> = [&hov, &sel].iter().filter_map(|x| x.as_ref().map(|x| x.0.clone())).collect();
    let views = snapshot(fg, names.clone(), verbose);
    let lookup = |n: &str, el: &IUIAutomationElement| -> Option<String> {
        let k = names.iter().position(|x| x == n)?;
        views.iter().find_map(|v| choose(uia, v.matches.get(k).cloned().unwrap_or_default(), n, el))
    };
    let mut selected = views.iter().filter(|v| v.active).find_map(|v| v.selected.clone());
    let mut hovered = hov.as_ref().and_then(|(n, el)| lookup(n, el));
    if selected.is_none() {
        selected = sel.as_ref().and_then(|(n, el)| lookup(n, el));
    }

    // 3. 탐색기가 답하지 않았으면 폴더 경로를 따로 알아내 이름으로 찾는다.
    let need = (hov.is_some() && hovered.is_none()) || (sel.is_some() && selected.is_none());
    if need && !views.iter().any(|v| v.dir.is_some()) {
        if let Some(dir) = fallback_dir(uia, fg, verbose) {
            if hovered.is_none() {
                hovered = hov.as_ref().and_then(|(n, el)| choose(uia, in_dir(&dir, n), n, el));
            }
            if selected.is_none() {
                selected = sel.as_ref().and_then(|(n, el)| choose(uia, in_dir(&dir, n), n, el));
            }
        }
    }
    if verbose && (hov.is_some() || sel.is_some()) && hovered.is_none() && selected.is_none() {
        log("이름에 해당하는 파일을 찾지 못했습니다");
    }
    (hovered, selected)
}
