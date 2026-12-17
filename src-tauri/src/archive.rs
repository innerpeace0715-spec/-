//! 압축 파일 풀기: 열면 임시 폴더에 자동으로 풀어 안의 파일을 바로 열 수 있게 하고,
//! 원하면 압축 파일 옆 폴더에 풀어 준다.
//! zip 계열은 직접(한국어 Windows의 CP949 이름도 바르게), 7z·rar·tar 등은 Windows에 든 tar.exe로 푼다.
use std::io::Read;
use std::path::{Component, Path, PathBuf};

const ZIP_LIKE: &[&str] = &["zip", "jar", "apk", "vsix", "nupkg", "xpi", "whl"];
/// 압축 폭탄 막기: 모두 합쳐 이만큼까지만 푼다.
const MAX_TOTAL: u64 = 8 * 1024 * 1024 * 1024;
const MAX_FILES: usize = 20_000;

#[derive(serde::Serialize, Clone)]
pub struct Entry {
    /// 압축 안의 경로(폴더는 /로)
    pub name: String,
    /// 풀린 파일의 실제 경로
    pub path: String,
    pub size: u64,
}

#[derive(serde::Serialize)]
pub struct Listing {
    pub dir: String,
    pub files: Vec<Entry>,
    /// 풀지 못한 항목(암호 등) 수
    pub skipped: usize,
}

fn ext_of(p: &Path) -> String {
    p.extension().and_then(|e| e.to_str()).unwrap_or("").to_ascii_lowercase()
}

/// 열 때 자동으로 푸는 곳: %TEMP%\miribogi-archive\<이름표>. 같은 파일이면 다시 풀지 않는다. 7일 지난 것은 지운다.
pub fn open(path: &str) -> Result<Listing, String> {
    use std::hash::{Hash, Hasher};
    let src = Path::new(path);
    let meta = std::fs::metadata(src).map_err(|e| e.to_string())?;
    let root = std::env::temp_dir().join("miribogi-archive");
    let _ = std::fs::create_dir_all(&root);
    if let Ok(rd) = std::fs::read_dir(&root) {
        for e in rd.flatten() {
            let old = e.metadata().and_then(|m| m.modified()).ok().and_then(|t| t.elapsed().ok()).map(|d| d.as_secs() > 7 * 86_400).unwrap_or(false);
            if old {
                let _ = std::fs::remove_dir_all(e.path());
            }
        }
    }
    let mut h = std::collections::hash_map::DefaultHasher::new();
    path.hash(&mut h);
    meta.len().hash(&mut h);
    meta.modified().ok().hash(&mut h);
    let dir = root.join(format!("{:016x}", h.finish()));
    let mark = dir.join(".miribogi-done");
    let skipped;
    if !mark.is_file() {
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        skipped = extract(src, &dir)?;
        let _ = std::fs::write(&mark, skipped.to_string());
    } else {
        skipped = std::fs::read_to_string(&mark).ok().and_then(|s| s.trim().parse().ok()).unwrap_or(0);
        let _ = std::fs::OpenOptions::new().append(true).open(&mark).and_then(|f| f.set_modified(std::time::SystemTime::now()));
        let _ = std::fs::File::open(&dir).and_then(|f| f.set_modified(std::time::SystemTime::now()));
    }
    let mut files = Vec::new();
    walk(&dir, &dir, &mut files);
    files.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    Ok(Listing { dir: dir.to_string_lossy().into_owned(), files, skipped })
}

/// 압축 파일 옆에 "이름" 폴더를 만들어 푼다(이미 있으면 "이름 (2)"…). 만든 폴더 경로.
pub fn unpack(path: &str) -> Result<String, String> {
    let src = Path::new(path);
    let parent = src.parent().ok_or("폴더를 알 수 없습니다")?;
    let mut stem = src.file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_else(|| "압축 풀기".into());
    if stem.to_ascii_lowercase().ends_with(".tar") {
        stem.truncate(stem.len() - 4);
    }
    let mut dest = parent.join(&stem);
    let mut n = 2;
    while dest.exists() {
        dest = parent.join(format!("{stem} ({n})"));
        n += 1;
    }
    // 이미 임시 폴더에 풀어 둔 것이 있으면 그것을 복사한다(다시 풀지 않는다).
    let listing = open(path)?;
    std::fs::create_dir_all(&dest).map_err(|e| format!("{}: {e}", dest.display()))?;
    for f in &listing.files {
        let to = dest.join(f.name.replace('/', std::path::MAIN_SEPARATOR_STR));
        if let Some(p) = to.parent() {
            std::fs::create_dir_all(p).map_err(|e| e.to_string())?;
        }
        std::fs::copy(&f.path, &to).map_err(|e| format!("{}: {e}", f.name))?;
    }
    Ok(dest.to_string_lossy().into_owned())
}

fn walk(root: &Path, dir: &Path, out: &mut Vec<Entry>) {
    let Ok(rd) = std::fs::read_dir(dir) else { return };
    for e in rd.flatten() {
        let p = e.path();
        let Ok(m) = e.metadata() else { continue };
        if m.is_dir() {
            walk(root, &p, out);
        } else if p.file_name().map(|n| n != ".miribogi-done").unwrap_or(false) {
            let name = p.strip_prefix(root).unwrap_or(&p).to_string_lossy().replace('\\', "/");
            out.push(Entry { name, path: p.to_string_lossy().into_owned(), size: m.len() });
        }
    }
}

/// 압축 안 경로를 안전한 상대 경로로(.. · 드라이브 · 절대 경로 제거, Windows에서 못 쓰는 글자 바꾸기).
fn safe_rel(name: &str) -> Option<PathBuf> {
    let mut out = PathBuf::new();
    for part in name.split(['/', '\\']) {
        if part.is_empty() || part == "." || part == ".." {
            continue;
        }
        let clean: String = part.chars().map(|c| if "<>:\"|?*".contains(c) || (c as u32) < 32 { '_' } else { c }).collect();
        let clean = clean.trim_end_matches([' ', '.']).to_string();
        if clean.is_empty() {
            continue;
        }
        out.push(clean);
    }
    match out.components().next() {
        Some(Component::Normal(_)) => Some(out),
        _ => None,
    }
}

/// 풀기. 돌려주는 값은 풀지 못한 항목 수.
fn extract(src: &Path, dest: &Path) -> Result<usize, String> {
    let ext = ext_of(src);
    let mut sig = [0u8; 4];
    let _ = std::fs::File::open(src).and_then(|mut f| f.read(&mut sig));
    if ZIP_LIKE.contains(&ext.as_str()) || sig == [0x50, 0x4b, 0x03, 0x04] {
        match unzip(src, dest) {
            Ok(n) => return Ok(n),
            Err(e) if ZIP_LIKE.contains(&ext.as_str()) => {
                // zip 읽기 라이브러리가 못 푼 것은 tar.exe로 한 번 더
                return untar(src, dest).map(|()| 0).map_err(|t| format!("{e} / {t}"));
            }
            Err(_) => {}
        }
    }
    // .gz 한 파일(tar가 아닌 것)은 직접 푼다.
    if ext == "gz" && !src.file_stem().map(|s| s.to_string_lossy().to_ascii_lowercase().ends_with(".tar")).unwrap_or(false) {
        if gunzip(src, dest).is_ok() {
            return Ok(0);
        }
    }
    untar(src, dest).map(|()| 0)
}

fn unzip(src: &Path, dest: &Path) -> Result<usize, String> {
    let f = std::fs::File::open(src).map_err(|e| e.to_string())?;
    let mut zip = zip::ZipArchive::new(std::io::BufReader::new(f)).map_err(|e| e.to_string())?;
    if zip.len() > MAX_FILES {
        return Err(format!("항목이 너무 많습니다({}개)", zip.len()));
    }
    let mut total = 0u64;
    let mut skipped = 0;
    for i in 0..zip.len() {
        let mut e = match zip.by_index(i) {
            Ok(e) => e,
            Err(_) => {
                skipped += 1;
                continue;
            }
        };
        // 이름: UTF-8 표시가 있으면 그대로. 없으면 UTF-8로 읽히는지 보고(맥), 아니면 한국어 Windows(CP949)로 만든 것으로 본다.
        let raw = e.name_raw().to_vec();
        let name = if e.name().as_bytes() == raw.as_slice() {
            e.name().to_string()
        } else if let Ok(s) = std::str::from_utf8(&raw) {
            s.to_string()
        } else {
            match encoding_rs::EUC_KR.decode_without_bom_handling_and_without_replacement(&raw) {
                Some(k) => k.into_owned(),
                None => e.name().to_string(),
            }
        };
        if e.is_dir() || name.ends_with('/') || name.ends_with('\\') {
            continue;
        }
        if name.starts_with("__MACOSX/") || name.ends_with("/.DS_Store") || name == ".DS_Store" {
            continue;
        }
        let Some(rel) = safe_rel(&name) else {
            skipped += 1;
            continue;
        };
        let size = e.size();
        total += size;
        if total > MAX_TOTAL {
            return Err("압축을 푼 크기가 너무 큽니다(8GB 넘음)".into());
        }
        let to = dest.join(rel);
        if let Some(p) = to.parent() {
            std::fs::create_dir_all(p).map_err(|e| e.to_string())?;
        }
        let ok = std::fs::File::create(&to).map_err(|e| e.to_string()).and_then(|mut out| {
            // 적힌 크기보다 많이 나오면 멈춘다(크기를 속인 압축).
            let mut lim = (&mut e).take(size.saturating_add(1));
            std::io::copy(&mut lim, &mut out).map_err(|e| e.to_string())
        });
        if ok.is_err() {
            let _ = std::fs::remove_file(&to);
            skipped += 1; // 암호가 걸렸거나 손상된 항목
        }
    }
    Ok(skipped)
}

fn gunzip(src: &Path, dest: &Path) -> Result<(), String> {
    let f = std::fs::File::open(src).map_err(|e| e.to_string())?;
    let name = src.file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_else(|| "내용".into());
    let to = dest.join(safe_rel(&name).unwrap_or_else(|| PathBuf::from("내용")));
    let mut out = std::fs::File::create(&to).map_err(|e| e.to_string())?;
    let mut d = flate2::read::GzDecoder::new(std::io::BufReader::new(f)).take(MAX_TOTAL);
    std::io::copy(&mut d, &mut out).map(|_| ()).map_err(|e| {
        let _ = std::fs::remove_file(&to);
        e.to_string()
    })
}

/// Windows 10(1803)부터 들어 있는 tar.exe(libarchive): 7z·rar·tar·gz·bz2·xz·cab·iso 등을 푼다.
fn untar(src: &Path, dest: &Path) -> Result<(), String> {
    #[cfg(windows)]
    let exe = std::env::var_os("SystemRoot").map(|r| PathBuf::from(r).join("System32").join("tar.exe")).unwrap_or_else(|| PathBuf::from(r"C:\Windows\System32\tar.exe"));
    #[cfg(not(windows))]
    let exe = PathBuf::from("tar");
    let mut cmd = std::process::Command::new(&exe);
    cmd.arg("-xf").arg(src).arg("-C").arg(dest);
    cmd.stdin(std::process::Stdio::null()).stdout(std::process::Stdio::null()).stderr(std::process::Stdio::piped());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000);
    }
    let out = cmd.output().map_err(|e| format!("tar.exe를 실행할 수 없습니다: {e}"))?;
    let mut any = Vec::new();
    walk(dest, dest, &mut any);
    if out.status.success() || !any.is_empty() {
        return Ok(());
    }
    let err = String::from_utf8_lossy(&out.stderr);
    Err(format!("풀 수 없는 압축 형식입니다 ({})", err.lines().last().unwrap_or("").chars().take(200).collect::<String>()))
}
