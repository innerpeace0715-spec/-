//! 동영상·소리 파일의 코덱 알아내기, 그리고 화면(WebView2)이 못 트는 파일을
//! 앱에 든 FFmpeg(또는 Windows 변환기)로 H.264·AAC로 바꾸기.
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};

/// mp4·mov·m4a 계열 파일의 트랙 코덱 이름(stsd 첫 항목, 예: "hvc1", "avc1", "mp4a").
/// 다른 형식이거나 읽을 수 없으면 빈 목록.
pub fn probe(path: &str) -> Vec<String> {
    let Ok(mut f) = std::fs::File::open(path) else { return vec![] };
    let len = f.metadata().map(|m| m.len()).unwrap_or(0);
    let mut pos = 0u64;
    while pos + 8 <= len {
        let mut h = [0u8; 16];
        if f.seek(SeekFrom::Start(pos)).is_err() || f.read_exact(&mut h[..8]).is_err() {
            break;
        }
        let mut size = u32::from_be_bytes([h[0], h[1], h[2], h[3]]) as u64;
        let typ = [h[4], h[5], h[6], h[7]];
        let mut head = 8u64;
        if size == 1 {
            if f.read_exact(&mut h[8..16]).is_err() {
                break;
            }
            size = u64::from_be_bytes(h[8..16].try_into().unwrap());
            head = 16;
        } else if size == 0 {
            size = len - pos;
        }
        if size < head {
            break;
        }
        if &typ == b"moov" {
            let body = size - head;
            if body > 64 * 1024 * 1024 {
                break;
            }
            let mut buf = vec![0u8; body as usize];
            if f.read_exact(&mut buf).is_err() {
                break;
            }
            let mut out = Vec::new();
            let mut i = 4;
            while i + 20 <= buf.len() {
                if &buf[i..i + 4] == b"stsd" {
                    // stsd: 버전·플래그(4) + 항목 수(4) + 첫 항목(크기 4 + 이름 4)
                    let name = &buf[i + 16..i + 20];
                    if name.iter().all(|c| c.is_ascii_graphic() || *c == b' ') {
                        let n = String::from_utf8_lossy(name).trim().to_string();
                        if !out.contains(&n) {
                            out.push(n);
                        }
                    }
                    i += 20;
                } else {
                    i += 1;
                }
            }
            return out;
        }
        pos += size;
    }
    vec![]
}

/// 변환 결과를 두는 곳(%TEMP%\miribogi-media). 7일 지난 파일은 지우고, 모두 합쳐 3GB가 넘으면 오래된 것부터 지운다.
fn cache_dir() -> PathBuf {
    let dir = std::env::temp_dir().join("miribogi-media");
    let _ = std::fs::create_dir_all(&dir);
    let mut files: Vec<(std::time::SystemTime, u64, PathBuf)> = Vec::new();
    if let Ok(rd) = std::fs::read_dir(&dir) {
        for e in rd.flatten() {
            let Ok(m) = e.metadata() else { continue };
            let t = m.modified().unwrap_or(std::time::SystemTime::UNIX_EPOCH);
            let age = t.elapsed().map(|d| d.as_secs()).unwrap_or(0);
            let name = e.file_name().to_string_lossy().into_owned();
            // 만드는 중인 파일(part-)은 하루가 지나야 버려진 것으로 본다.
            if age > if name.starts_with("part-") { 86_400 } else { 7 * 86_400 } {
                let _ = std::fs::remove_file(e.path());
            } else if !name.starts_with("part-") {
                files.push((t, m.len(), e.path()));
            }
        }
    }
    files.sort_by_key(|f| std::cmp::Reverse(f.0));
    let mut total = 0u64;
    for (_, len, p) in files {
        total += len;
        if total > 3 * 1024 * 1024 * 1024 {
            let _ = std::fs::remove_file(p);
        }
    }
    dir
}

/// 같은 파일(경로·크기·수정 시각)이면 같은 이름.
fn cache_name(path: &str, audio: bool) -> Result<String, String> {
    use std::hash::{Hash, Hasher};
    let meta = std::fs::metadata(path).map_err(|e| e.to_string())?;
    let mut h = std::collections::hash_map::DefaultHasher::new();
    path.hash(&mut h);
    meta.len().hash(&mut h);
    meta.modified().ok().hash(&mut h);
    Ok(format!("{:016x}.{}", h.finish(), if audio { "m4a" } else { "mp4" }))
}

// ───────── 변환 작업 ─────────
// 변환은 뒤에서 돌고, 화면은 만들어지는 파일(조각 mp4)을 앞부분부터 읽어 바로 튼다.

/// 화면에 알려 주는 작업 상태.
#[derive(serde::Serialize, Clone)]
pub struct JobInfo {
    pub name: String,
    /// 지금 읽을 파일(만드는 중이면 part-…, 끝났으면 완성본)
    pub file: String,
    /// 그 파일의 지금 크기
    pub size: u64,
    /// "run" 만드는 중, "done" 완성, "fail" 실패
    pub state: &'static str,
    /// 처음부터 다시 만들 때마다 1씩 는다(읽던 것을 버려야 한다).
    pub gen: u32,
    /// 만드는 중에도 앞부분부터 읽을 수 있는가(조각 mp4)
    pub stream: bool,
    pub err: String,
}

struct Job {
    info: JobInfo,
    child: Option<std::process::Child>,
    cancel: bool,
    users: u32,
}

static JOBS: std::sync::Mutex<Option<std::collections::HashMap<String, Job>>> = std::sync::Mutex::new(None);

fn with_jobs<R>(f: impl FnOnce(&mut std::collections::HashMap<String, Job>) -> R) -> R {
    let mut g = JOBS.lock().unwrap_or_else(|e| e.into_inner());
    f(g.get_or_insert_with(Default::default))
}

fn snapshot(j: &Job) -> JobInfo {
    let mut i = j.info.clone();
    i.size = std::fs::metadata(&i.file).map(|m| m.len()).unwrap_or(0);
    i
}

/// 변환을 시작한다(이미 바꿔 둔 것이 있으면 바로 "done", 같은 파일을 바꾸는 중이면 그 작업).
pub fn start(path: &str, audio: bool, ffmpeg: Option<PathBuf>) -> Result<JobInfo, String> {
    let dir = cache_dir();
    let name = cache_name(path, audio)?;
    let out = dir.join(&name);
    if out.metadata().map(|m| m.len() > 0).unwrap_or(false) {
        let _ = filetime_touch(&out);
        let size = out.metadata().map(|m| m.len()).unwrap_or(0);
        return Ok(JobInfo { name, file: out.to_string_lossy().into_owned(), size, state: "done", gen: 0, stream: false, err: String::new() });
    }
    let part = dir.join(format!("part-{name}"));
    let (info, fresh) = with_jobs(|jobs| {
        if let Some(j) = jobs.get_mut(&name) {
            if j.info.state == "run" {
                j.users += 1;
                return (snapshot(j), false);
            }
        }
        let info = JobInfo { name: name.clone(), file: part.to_string_lossy().into_owned(), size: 0, state: "run", gen: 0, stream: false, err: String::new() };
        jobs.insert(name.clone(), Job { info: info.clone(), child: None, cancel: false, users: 1 });
        (info, true)
    });
    if fresh {
        let src = PathBuf::from(path);
        std::thread::spawn(move || work(name, src, audio, ffmpeg.filter(|p| p.is_file()), part, out));
    }
    Ok(info)
}

/// 작업 상태(없으면 실패로).
pub fn job(name: &str) -> JobInfo {
    with_jobs(|jobs| match jobs.get(name) {
        Some(j) => snapshot(j),
        None => JobInfo { name: name.into(), file: String::new(), size: 0, state: "fail", gen: 0, stream: false, err: "작업 없음".into() },
    })
}

/// 화면이 다른 파일로 넘어갔다: 아무도 안 보면 변환을 멈춘다(앱이 띄운 ffmpeg만 끈다).
/// 바로 끄지 않고 3초 기다린다: 빠른 미리보기에서 메인 창으로 넘어갈 때 메인 창이 같은 변환을 이어받게.
pub fn cancel(name: &str) {
    let last = with_jobs(|jobs| match jobs.get_mut(name) {
        Some(j) => {
            j.users = j.users.saturating_sub(1);
            j.users == 0 && j.info.state == "run"
        }
        None => false,
    });
    if !last {
        return;
    }
    let name = name.to_string();
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_secs(3));
        with_jobs(|jobs| {
            if let Some(j) = jobs.get_mut(&name) {
                if j.users == 0 && j.info.state == "run" {
                    j.cancel = true;
                    if let Some(c) = j.child.as_mut() {
                        let _ = c.kill();
                    }
                }
            }
        });
    });
}

/// 동영상의 t초 장면 하나를 그림(PNG)으로 뽑는다.
pub fn frame(exe: &Path, src: &str, t: f64, dst: &str) -> Result<(), String> {
    if !exe.is_file() {
        return Err("해독기(FFmpeg)가 없습니다".into());
    }
    let mut cmd = std::process::Command::new(exe);
    cmd.args(["-hide_banner", "-nostdin", "-loglevel", "error", "-y", "-ss"])
        .arg(format!("{:.3}", t.max(0.0)))
        .arg("-i")
        .arg(src)
        .args(["-frames:v", "1", "-update", "1", "-f", "image2", "-c:v", "png"])
        .arg(dst);
    cmd.stdout(std::process::Stdio::null()).stderr(std::process::Stdio::piped());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000);
    }
    let out = cmd.output().map_err(|e| e.to_string())?;
    if out.status.success() && std::fs::metadata(dst).map(|m| m.len() > 0).unwrap_or(false) {
        Ok(())
    } else {
        Err(String::from_utf8_lossy(&out.stderr).lines().last().unwrap_or("장면을 뽑지 못했습니다").to_string())
    }
}

/// 만들어지는 변환본을 조금 읽는다(화면이 MediaSource로 흘려 넣는다). 변환본 폴더의 파일만 읽는다.
pub fn read(path: &str, start: u64, len: u64) -> Result<Vec<u8>, String> {
    use std::io::{Read as _, Seek as _};
    let dir = std::env::temp_dir().join("miribogi-media");
    let p = std::path::Path::new(path);
    let ok_dir = p.parent().and_then(|d| d.canonicalize().ok()) == dir.canonicalize().ok();
    if !ok_dir || p.file_name().is_none() {
        return Err("변환본만 읽을 수 있습니다".into());
    }
    let mut f = std::fs::File::open(p).map_err(|e| e.to_string())?;
    let total = f.metadata().map(|m| m.len()).unwrap_or(0);
    if start >= total {
        return Ok(Vec::new());
    }
    let n = len.min(total - start).min(8 * 1024 * 1024) as usize;
    let mut buf = vec![0u8; n];
    f.seek(std::io::SeekFrom::Start(start)).map_err(|e| e.to_string())?;
    let got = f.read(&mut buf).map_err(|e| e.to_string())?;
    buf.truncate(got);
    Ok(buf)
}

/// 앱이 뜰 때 해독기를 한 번 실행해 둔다(Windows가 처음 실행하는 프로그램을 검사하느라 첫 변환이 늦어지지 않게).
pub fn warm(ffmpeg: Option<PathBuf>) {
    let Some(exe) = ffmpeg.filter(|p| p.is_file()) else { return };
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_secs(3));
        let mut cmd = std::process::Command::new(exe);
        cmd.args(["-hide_banner", "-version"]).stdout(std::process::Stdio::null()).stderr(std::process::Stdio::null());
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            cmd.creation_flags(0x0800_0000);
        }
        let _ = cmd.status();
    });
}

/// 최근에 본 변환본이 오래된 것으로 지워지지 않게 수정 시각을 새로 한다.
fn filetime_touch(p: &Path) -> std::io::Result<()> {
    std::fs::OpenOptions::new().append(true).open(p)?.set_modified(std::time::SystemTime::now())
}

enum Plan {
    Ffmpeg { hw: bool, enc: &'static str },
    Windows,
}

fn work(name: String, src: PathBuf, audio: bool, ffmpeg: Option<PathBuf>, part: PathBuf, out: PathBuf) {
    // 앱에 든 FFmpeg를 먼저(만드는 중에도 틀 수 있고, HEVC 코덱 설치가 필요 없다): 그래픽카드로 풀기 → CPU로 풀기 → Windows 인코더,
    // 마지막으로 Windows 변환기(코덱이 깔린 PC에서만 된다).
    let mut plans = Vec::new();
    if ffmpeg.is_some() {
        if audio {
            plans.push(Plan::Ffmpeg { hw: false, enc: "none" });
        } else {
            plans.extend([Plan::Ffmpeg { hw: true, enc: "libopenh264" }, Plan::Ffmpeg { hw: false, enc: "libopenh264" }, Plan::Ffmpeg { hw: false, enc: "h264_mf" }]);
        }
    }
    plans.push(Plan::Windows);
    let mut why: Vec<String> = Vec::new();
    if ffmpeg.is_none() {
        why.push("ffmpeg 없음".into());
    }
    let cancelled = || with_jobs(|j| j.get(&name).map(|j| j.cancel).unwrap_or(true));
    for (i, plan) in plans.iter().enumerate() {
        if cancelled() {
            why.push("취소".into());
            break;
        }
        let _ = std::fs::remove_file(&part);
        with_jobs(|j| {
            if let Some(j) = j.get_mut(&name) {
                j.info.gen = i as u32 + 1; // 0은 "아직 시작 전"
                j.info.stream = matches!(plan, Plan::Ffmpeg { .. });
            }
        });
        let t0 = std::time::Instant::now();
        let r = match plan {
            Plan::Ffmpeg { hw, enc } => run_ffmpeg(&name, ffmpeg.as_deref().unwrap(), &src, &part, audio, *hw, enc),
            Plan::Windows => transcode(&src, &part, audio).and_then(|()| {
                if part.metadata().map(|m| m.len() > 0).unwrap_or(false) { Ok(()) } else { Err("빈 결과".into()) }
            }),
        };
        let label = match plan {
            Plan::Ffmpeg { hw, enc } => format!("ffmpeg {enc}{}", if *hw { "+gpu" } else { "" }),
            Plan::Windows => "windows".into(),
        };
        match r {
            Ok(()) if !cancelled() => match std::fs::rename(&part, &out) {
                Ok(()) => {
                    log(&format!("media 변환 {} -> {label} {:.1}초", src.display(), t0.elapsed().as_secs_f32()));
                    with_jobs(|j| {
                        if let Some(j) = j.get_mut(&name) {
                            j.info.state = "done";
                            j.info.file = out.to_string_lossy().into_owned();
                            j.child = None;
                        }
                    });
                    return;
                }
                Err(e) => why.push(format!("{label}: {e}")),
            },
            Ok(()) => why.push("취소".into()),
            Err(e) => why.push(format!("{label}: {e}")),
        }
    }
    let _ = std::fs::remove_file(&part);
    let err = why.join(" / ");
    log(&format!("media 변환 실패 {} -> {err}", src.display()));
    with_jobs(|j| {
        if let Some(j) = j.get_mut(&name) {
            j.info.state = "fail";
            j.info.err = err;
            j.child = None;
        }
    });
}

fn log(msg: &str) {
    #[cfg(windows)]
    crate::quick::log(msg);
    #[cfg(not(windows))]
    eprintln!("{msg}");
}

/// 앱에 든 FFmpeg로 H.264(영상)·AAC(소리) 조각 mp4를 만든다. 조각 mp4는 만드는 중에도 앞부분부터 틀 수 있다.
/// 아이폰 영상의 회전은 FFmpeg가 알아서 바로 세운다.
fn run_ffmpeg(name: &str, exe: &Path, src: &Path, dst: &Path, audio: bool, hw: bool, enc: &str) -> Result<(), String> {
    let mut cmd = std::process::Command::new(exe);
    cmd.args(["-hide_banner", "-nostdin", "-loglevel", "error", "-y"]);
    if hw {
        // 그래픽카드로 HEVC를 푼다(Store 코덱 없이도 된다). 못 하면 FFmpeg가 알아서 CPU로 푼다.
        cmd.args(["-hwaccel", "d3d11va"]);
    }
    cmd.arg("-i").arg(src);
    if audio {
        cmd.args(["-vn", "-map", "0:a:0", "-c:a", "aac", "-b:a", "256k"]);
    } else {
        // 긴 쪽을 1920으로 줄인다(4K는 변환이 너무 오래 걸린다). 10비트 HDR도 8비트로.
        let vf = "scale='if(gte(iw,ih),min(iw,1920),-2)':'if(gte(iw,ih),-2,min(ih,1920))'";
        let pix = if enc == "h264_mf" { "nv12" } else { "yuv420p" };
        cmd.args(["-map", "0:v:0", "-map", "0:a:0?", "-vf"]).arg(format!("{vf},format={pix}"));
        cmd.args(["-c:v", enc, "-b:v", "6M", "-g", "30", "-c:a", "aac", "-b:a", "192k"]);
    }
    // 0.2초마다 조각을 써서 바로 내보낸다: 첫 화면이 0.2초 분량만 바뀌면 뜬다(키프레임은 1초마다).
    cmd.args(["-frag_duration", "200000", "-flush_packets", "1", "-movflags", "empty_moov+default_base_moof", "-f", "mp4"]).arg(dst);
    cmd.stdout(std::process::Stdio::null()).stderr(std::process::Stdio::piped());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW: 검은 창이 뜨지 않게
    }
    let mut child = cmd.spawn().map_err(|e| e.to_string())?;
    let mut stderr = child.stderr.take();
    // 끝내기(취소)를 위해 작업에 맡겨 둔다.
    let kept = with_jobs(|j| match j.get_mut(name) {
        Some(j) if !j.cancel => {
            j.child = Some(child);
            None
        }
        _ => Some(child),
    });
    if let Some(mut c) = kept {
        let _ = c.kill();
        let _ = c.wait();
        return Err("취소".into());
    }
    let mut err = String::new();
    if let Some(e) = stderr.as_mut() {
        let _ = e.read_to_string(&mut err);
    }
    // stderr가 닫히면 끝난 것: 종료 코드를 받는다.
    let status = loop {
        let st = with_jobs(|j| j.get_mut(name).and_then(|j| j.child.as_mut().map(|c| c.try_wait())));
        match st {
            Some(Ok(Some(s))) => break Some(s),
            Some(Ok(None)) => std::thread::sleep(std::time::Duration::from_millis(20)),
            _ => break None,
        }
    };
    with_jobs(|j| {
        if let Some(j) = j.get_mut(name) {
            j.child = None;
        }
    });
    let ok = status.map(|s| s.success()).unwrap_or(false) && dst.metadata().map(|m| m.len() > 1024).unwrap_or(false);
    if ok {
        return Ok(());
    }
    let tail: String = err.lines().rev().take(3).collect::<Vec<_>>().into_iter().rev().collect::<Vec<_>>().join(" | ");
    Err(format!("{} {}", status.map(|s| s.to_string()).unwrap_or_else(|| "종료".into()), tail.chars().take(300).collect::<String>()))
}

#[cfg(not(windows))]
fn transcode(_src: &Path, _dst: &Path, _audio: bool) -> Result<(), String> {
    Err("Windows에서만 됩니다".into())
}

/// 소리 트랙이 있는가(코덱을 읽을 수 없으면 있다고 본다).
#[cfg_attr(not(windows), allow(dead_code))]
fn has_audio(path: &Path) -> bool {
    const VIDEO: [&str; 12] = ["hvc1", "hev1", "avc1", "avc3", "av01", "vp09", "mp4v", "apcn", "apch", "ap4h", "dvh1", "dvhe"];
    let codecs = probe(&path.to_string_lossy());
    codecs.is_empty() || codecs.iter().any(|c| !VIDEO.contains(&c.as_str()) && c != "tmcd" && c != "text" && c != "tx3g")
}

#[cfg(windows)]
fn transcode(src: &Path, dst: &Path, audio: bool) -> Result<(), String> {
    use windows::core::HSTRING;
    use windows::Media::MediaProperties::{AudioEncodingProperties, AudioEncodingQuality, MediaEncodingProfile, VideoEncodingQuality};
    use windows::Media::Transcoding::{MediaTranscoder, TranscodeFailureReason};
    use windows::Storage::{CreationCollisionOption, StorageFile, StorageFolder};

    let sound = audio || has_audio(src);
    // 시도 순서: (화질, 하드웨어 가속). 실패 이유를 모두 모아 돌려준다.
    let plans: &[(Option<VideoEncodingQuality>, bool)] = if audio {
        &[(None, true)]
    } else {
        &[(Some(VideoEncodingQuality::Auto), true), (Some(VideoEncodingQuality::Auto), false), (Some(VideoEncodingQuality::HD1080p), false), (Some(VideoEncodingQuality::HD720p), false)]
    };
    let mut why = Vec::new();
    for &(quality, hw) in plans {
        let run = || -> windows::core::Result<Result<(), String>> {
            let input = StorageFile::GetFileFromPathAsync(&HSTRING::from(src.as_os_str()))?.join()?;
            let folder = StorageFolder::GetFolderFromPathAsync(&HSTRING::from(dst.parent().unwrap_or(Path::new(".")).as_os_str()))?.join()?;
            let name = dst.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
            let output = folder.CreateFileAsync(&HSTRING::from(name), CreationCollisionOption::ReplaceExisting)?.join()?;
            let profile = match quality {
                Some(q) => MediaEncodingProfile::CreateMp4(q)?,
                None => MediaEncodingProfile::CreateM4a(AudioEncodingQuality::High)?,
            };
            // 소리 트랙이 없는 동영상에 소리 설정을 남겨 두면 변환기가 "알 수 없는 이유"로 거절한다.
            if !sound {
                profile.SetAudio(None::<&AudioEncodingProperties>)?;
            }
            let tc = MediaTranscoder::new()?;
            tc.SetHardwareAccelerationEnabled(hw)?;
            let prep = tc.PrepareFileTranscodeAsync(&input, &output, &profile)?.join()?;
            if !prep.CanTranscode()? {
                let r = prep.FailureReason()?;
                return Ok(Err(if r == TranscodeFailureReason::CodecNotFound {
                    "codec-not-found".to_string()
                } else if r == TranscodeFailureReason::InvalidProfile {
                    "invalid-profile".to_string()
                } else {
                    "unknown".to_string()
                }));
            }
            prep.TranscodeAsync()?.join()?;
            Ok(Ok(()))
        };
        let r = match run() {
            Ok(r) => r,
            Err(e) => Err(format!("{} (0x{:08X})", e.message(), e.code().0 as u32)),
        };
        match r {
            Ok(()) => return Ok(()),
            Err(e) => why.push(format!("{}{}:{e}", quality.map(|q| format!("{}", q.0)).unwrap_or("m4a".into()), if hw { "+hw" } else { "" })),
        }
    }
    // 코덱이 없다는 답이 하나라도 있으면 그것을 앞에 둔다(화면이 안내 문구를 고른다).
    let all = why.join(" / ");
    Err(if all.contains("codec-not-found") { format!("codec-not-found ({all}, 소리={sound})") } else { format!("{all} (소리={sound})") })
}
