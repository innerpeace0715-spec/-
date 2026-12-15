//! 설치된 Microsoft Office를 자동화해 문서를 PDF로 바꾼다(매크로는 실행하지 않는다).
use std::path::PathBuf;

fn cache_dir() -> PathBuf {
    std::env::temp_dir().join("miribogi-preview")
}

/// 지난 실행에서 남은 변환 결과를 지운다.
pub fn clean_cache() {
    let _ = std::fs::remove_dir_all(cache_dir());
}

#[cfg(not(windows))]
pub fn to_pdf(_path: &str) -> Result<String, String> {
    Err("Windows에서만 됩니다".into())
}

#[cfg(windows)]
pub fn to_pdf(path: &str) -> Result<String, String> {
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
    // AutomationSecurity 3 = 매크로를 묻지 않고 모두 끔. 문서는 읽기 전용으로 연다.
    let script = match ext.as_str() {
        "doc" | "docx" => r#"$ErrorActionPreference='Stop'
$a = New-Object -ComObject Word.Application
try {
  $a.Visible = $false; $a.DisplayAlerts = 0; $a.AutomationSecurity = 3
  $d = $a.Documents.Open($env:MB_IN, $false, $true, $false)
  try { $d.ExportAsFixedFormat($env:MB_OUT, 17) } finally { $d.Close($false) }
} finally { $a.Quit() }"#,
        "xls" | "xlsx" => r#"$ErrorActionPreference='Stop'
$a = New-Object -ComObject Excel.Application
try {
  $a.Visible = $false; $a.DisplayAlerts = $false; $a.AutomationSecurity = 3
  $w = $a.Workbooks.Open($env:MB_IN, 0, $true)
  try { $w.ExportAsFixedFormat(0, $env:MB_OUT) } finally { $w.Close($false) }
} finally { $a.Quit() }"#,
        // 파워포인트는 실행 중인 것에 붙으므로, 원래 열려 있던 발표가 있으면 프로그램을 끄지 않는다.
        "ppt" | "pptx" => r#"$ErrorActionPreference='Stop'
$a = New-Object -ComObject PowerPoint.Application
$had = $a.Presentations.Count
try {
  $a.AutomationSecurity = 3
  $p = $a.Presentations.Open($env:MB_IN, -1, 0, 0)
  try { $p.SaveAs($env:MB_OUT, 32) } finally { $p.Close() }
} finally { if ($had -eq 0) { $a.Quit() } }"#,
        _ => return Err("오피스 문서가 아닙니다".into()),
    };

    let meta = std::fs::metadata(path).map_err(|e| e.to_string())?;
    let mut h = DefaultHasher::new();
    path.hash(&mut h);
    meta.len().hash(&mut h);
    meta.modified().ok().hash(&mut h);
    let dir = cache_dir();
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let out = dir.join(format!("{:016x}.pdf", h.finish()));
    if out.exists() {
        return Ok(out.to_string_lossy().into_owned());
    }

    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    let mut child = Command::new("powershell.exe")
        .args(["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", script])
        .env("MB_IN", path)
        .env("MB_OUT", &out)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .creation_flags(CREATE_NO_WINDOW)
        .spawn()
        .map_err(|e| e.to_string())?;
    let start = Instant::now();
    loop {
        match child.try_wait().map_err(|e| e.to_string())? {
            Some(st) if st.success() && out.exists() => return Ok(out.to_string_lossy().into_owned()),
            Some(_) => {
                let _ = std::fs::remove_file(&out);
                return Err("오피스로 변환하지 못했습니다".into());
            }
            None if start.elapsed() > Duration::from_secs(90) => {
                let _ = child.kill();
                let _ = std::fs::remove_file(&out);
                return Err("변환 시간이 너무 오래 걸립니다".into());
            }
            None => std::thread::sleep(Duration::from_millis(120)),
        }
    }
}
