//! 설치된 Microsoft Office를 자동화해 문서를 PDF나 새 형식(docx·xlsx·pptx)으로 바꾼다(매크로는 실행하지 않는다).
use std::path::PathBuf;

fn cache_dir() -> PathBuf {
    std::env::temp_dir().join("miribogi-preview")
}

/// 변환 결과는 다음에 바로 열리도록 남겨 두되, 2주 넘게 안 쓴 것과 쓰다 만 조각은 지운다.
pub fn clean_cache() {
    let Ok(dir) = std::fs::read_dir(cache_dir()) else { return };
    for f in dir.flatten() {
        let name = f.file_name().to_string_lossy().into_owned();
        let old = f
            .metadata()
            .and_then(|m| m.modified())
            .ok()
            .and_then(|t| t.elapsed().ok())
            .is_some_and(|d| d.as_secs() > 14 * 86400);
        let done = [".pdf", ".docx", ".xlsx", ".pptx"].iter().any(|e| name.ends_with(e));
        if old || !done || name.contains(".part.") || name.contains(".src.") {
            let _ = std::fs::remove_file(f.path());
        }
    }
}

#[cfg(not(windows))]
pub fn convert(_path: &str, _slot: usize, _modern: bool) -> Result<String, String> {
    Err("Windows에서만 됩니다".into())
}

/// modern이면 옛 형식(doc·xls·ppt 등)을 새 형식으로, 아니면 PDF로 바꾸고 결과 파일의 경로를 돌려준다.
#[cfg(windows)]
pub fn convert(path: &str, slot: usize, modern: bool) -> Result<String, String> {
    use std::sync::atomic::{AtomicU64, Ordering};
    // 창마다 가장 최근 요청 번호. 미리보기에서 문서를 빠르게 넘길 때 밀린 변환은 건너뛴다.
    static LATEST: [AtomicU64; 2] = [AtomicU64::new(0), AtomicU64::new(0)];
    // 설치되어 있지 않은 것으로 확인된 오피스 프로그램(워드, 엑셀, 파워포인트). 다시 시도하지 않는다.
    // 값은 확인한 시각(초). 나중에 설치했거나 잠깐의 오류였을 수 있으므로 10분이 지나면 다시 시도한다.
    static MISSING: [AtomicU64; 3] = [AtomicU64::new(0), AtomicU64::new(0), AtomicU64::new(0)];
    let now = || std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
    let missing = |i: usize| { let t = MISSING[i].load(Ordering::Relaxed); t != 0 && now().saturating_sub(t) < 600 };
    let slot = slot.min(1);
    let turn = LATEST[slot].fetch_add(1, Ordering::SeqCst) + 1;
    use std::collections::hash_map::DefaultHasher;
    use std::hash::{Hash, Hasher};
    use std::os::windows::process::CommandExt;
    use std::process::{Command, Stdio};
    use std::time::{Duration, Instant};

    let ext = std::path::Path::new(path)
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    // 인터넷에서 받은 문서(영역 표시가 붙은 파일)는 오피스가 '제한된 보기'로만 열어 PDF로 바꿀 수 없다.
    // 그래서 영역 표시 없는 임시 사본을 만들어 바꾼다. 매크로는 아래 스크립트에서 항상 끈다.
    let from_web = std::fs::metadata(format!("{path}:Zone.Identifier")).is_ok();
    // AutomationSecurity 3 = 매크로를 묻지 않고 모두 끔. 문서는 읽기 전용으로 열고,
    // 암호 문서는 보이지 않는 암호 창에서 멈추지 않도록 틀린 암호를 줘서 바로 실패하게 한다.
    // 새로 뜬 오피스 프로세스 번호를 .pid 파일에 적어 두어, 시간이 초과되면 그 프로세스만 끝낼 수 있게 한다.
    // MB_KIND가 new면 새 형식으로 저장한다(16 = docx, 51 = xlsx, 24 = pptx: 모두 매크로가 없는 형식).
    let (proc_name, new_ext, body) = match ext.as_str() {
        "doc" | "docx" | "docm" | "dot" | "dotx" | "dotm" | "rtf" | "odt" => ("WINWORD", "docx", r#"try { $a = New-Object -ComObject Word.Application } catch { exit 3 }
Note-Pid
try {
  $a.Visible = $false; $a.DisplayAlerts = 0; $a.AutomationSecurity = 3
  try { $a.Options.UpdateLinksAtOpen = $false } catch {}
  $d = $a.Documents.Open($env:MB_IN, $false, $true, $false, 'x')
  try { if ($env:MB_KIND -eq 'new') { try { $d.SaveAs2($env:MB_TMP, 16) } catch { $o = $env:MB_TMP; $k = 16; $d.SaveAs([ref]$o, [ref]$k) } } else { $d.ExportAsFixedFormat($env:MB_TMP, 17) } } finally { $d.Close($false) }
} finally { $a.Quit() }"#),
        "xls" | "xlsx" | "xlsm" | "xlsb" | "xltx" | "ods" => ("EXCEL", "xlsx", r#"try { $a = New-Object -ComObject Excel.Application } catch { exit 3 }
Note-Pid
try {
  $a.Visible = $false; $a.DisplayAlerts = $false; $a.AutomationSecurity = 3; $a.AskToUpdateLinks = $false
  $w = $a.Workbooks.Open($env:MB_IN, 0, $true, [Type]::Missing, 'x')
  try { if ($env:MB_KIND -eq 'new') { $w.SaveAs($env:MB_TMP, 51) } else { $w.ExportAsFixedFormat(0, $env:MB_TMP) } } finally { $w.Close($false) }
} finally { $a.Quit() }"#),
        // 파워포인트는 실행 중인 것에 붙으므로, 쓰던 파워포인트가 있으면 끄지 않고 보안 설정도 되돌린다.
        "ppt" | "pptx" | "pptm" | "ppsx" | "pps" | "pot" | "potx" | "odp" => ("POWERPNT", "pptx", r#"try { $a = New-Object -ComObject PowerPoint.Application } catch { exit 3 }
Note-Pid
$had = $a.Presentations.Count; $sec = $a.AutomationSecurity
try {
  $a.AutomationSecurity = 3
  $p = $a.Presentations.Open($env:MB_IN, -1, 0, 0)
  try { if ($env:MB_KIND -eq 'new') { $p.SaveAs($env:MB_TMP, 24) } else { $p.SaveAs($env:MB_TMP, 32) } } finally { $p.Close() }
} finally {
  try { $a.AutomationSecurity = $sec } catch {}
  if ($had -eq 0 -and $a.Presentations.Count -eq 0) { $a.Quit() }
}"#),
        _ => return Err("오피스 문서가 아닙니다".into()),
    };
    let app_idx = match proc_name { "WINWORD" => 0, "EXCEL" => 1, _ => 2 };
    if missing(app_idx) {
        return Err("Office가 설치되어 있지 않음".into());
    }
    let script = format!(
        r#"$ErrorActionPreference='Stop'
$before = @(Get-Process {proc_name} -ErrorAction SilentlyContinue | ForEach-Object Id)
function Note-Pid {{
  $new = @(Get-Process {proc_name} -ErrorAction SilentlyContinue | ForEach-Object Id | Where-Object {{ $before -notcontains $_ }})
  if ($new.Count -eq 1) {{ Set-Content -LiteralPath $env:MB_PID -Value $new[0] }}
}}
{body}"#
    );

    let meta = std::fs::metadata(path).map_err(|e| e.to_string())?;
    let mut h = DefaultHasher::new();
    path.hash(&mut h);
    meta.len().hash(&mut h);
    meta.modified().ok().hash(&mut h);
    let dir = cache_dir();
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let key = format!("{:016x}", h.finish());
    let to = if modern { new_ext } else { "pdf" };
    let out = dir.join(format!("{key}.{to}"));
    // 한 번에 하나씩만 변환한다(같은 문서를 동시에 바꾸다 덜 쓰인 파일을 읽는 일을 막는다).
    // 다 만들어진 파일은 이름 바꾸기로 한 번에 생기므로 기다리지 않고 바로 쓴다.
    if out.exists() {
        return Ok(out.to_string_lossy().into_owned());
    }
    static ONE: std::sync::Mutex<()> = std::sync::Mutex::new(());
    let _guard = ONE.lock();
    if out.exists() {
        return Ok(out.to_string_lossy().into_owned());
    }
    if LATEST[slot].load(Ordering::SeqCst) != turn {
        return Err("다른 문서를 여는 중이라 건너뛰었습니다".into());
    }
    if missing(app_idx) {
        return Err("Office가 설치되어 있지 않음".into());
    }
    // 영역 표시(대체 데이터 스트림)는 내용만 새로 쓰면 따라오지 않는다.
    let copy = dir.join(format!("{key}.src.{ext}"));
    let input = if from_web {
        let data = std::fs::read(path).map_err(|e| e.to_string())?;
        std::fs::write(&copy, data).map_err(|e| e.to_string())?;
        copy.to_string_lossy().into_owned()
    } else {
        path.to_string()
    };
    let tmp = dir.join(format!("{key}.part.{to}"));
    let pid_file = dir.join(format!("{key}.pid"));
    let _ = std::fs::remove_file(&tmp);
    let _ = std::fs::remove_file(&pid_file);

    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    let mut child = Command::new("powershell.exe")
        .args(["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", &script])
        .env("MB_IN", &input)
        .env("MB_TMP", &tmp)
        .env("MB_KIND", if modern { "new" } else { "pdf" })
        .env("MB_PID", &pid_file)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .creation_flags(CREATE_NO_WINDOW)
        .spawn()
        .map_err(|e| e.to_string())?;
    let start = Instant::now();
    let result = loop {
        match child.try_wait().map_err(|e| e.to_string())? {
            Some(st) if st.success() && tmp.exists() => {
                break std::fs::rename(&tmp, &out)
                    .map(|_| out.to_string_lossy().into_owned())
                    .map_err(|e| e.to_string());
            }
            Some(st) => {
                if st.code() == Some(3) {
                    MISSING[app_idx].store(now().max(1), Ordering::Relaxed);
                    break Err("Office가 설치되어 있지 않음".to_string());
                }
                break Err("변환 실패".to_string());
            }
            None if start.elapsed() > Duration::from_secs(60) => {
                let _ = child.kill();
                // 이 변환을 위해 새로 뜬 오피스만 끝낸다(사용자가 쓰던 오피스는 번호가 적히지 않는다).
                if let Ok(pid) = std::fs::read_to_string(&pid_file) {
                    if let Ok(pid) = pid.trim().parse::<u32>() {
                        let _ = Command::new("taskkill")
                            .args(["/PID", &pid.to_string(), "/F"])
                            .creation_flags(CREATE_NO_WINDOW)
                            .status();
                    }
                }
                break Err("변환 시간 초과".to_string());
            }
            None => std::thread::sleep(Duration::from_millis(120)),
        }
    };
    let _ = std::fs::remove_file(&tmp);
    let _ = std::fs::remove_file(&pid_file);
    let _ = std::fs::remove_file(&copy);
    result
}
