//! 동영상·소리 파일의 코덱 알아내기, 그리고 화면(WebView2)이 못 트는 파일을
//! Windows에 들어 있는 변환기(Media Foundation)로 H.264·AAC로 바꾸기.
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

/// 변환 결과를 두는 곳(%TEMP%\miribogi-media). 하루 지난 파일은 지운다.
fn cache_dir() -> PathBuf {
    let dir = std::env::temp_dir().join("miribogi-media");
    let _ = std::fs::create_dir_all(&dir);
    if let Ok(rd) = std::fs::read_dir(&dir) {
        for e in rd.flatten() {
            let old = e.metadata().and_then(|m| m.modified()).ok().and_then(|t| t.elapsed().ok()).map(|d| d.as_secs() > 86_400).unwrap_or(false);
            if old {
                let _ = std::fs::remove_file(e.path());
            }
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

/// 재생할 수 있는 형식으로 바꾼 파일의 경로. 이미 바꿔 둔 것이 있으면 그것을 돌려준다.
pub fn convert(path: &str, audio: bool, ffmpeg: Option<PathBuf>) -> Result<String, String> {
    let dir = cache_dir();
    let name = cache_name(path, audio)?;
    let out = dir.join(&name);
    if out.metadata().map(|m| m.len() > 0).unwrap_or(false) {
        return Ok(out.to_string_lossy().into_owned());
    }
    let part = dir.join(format!("part-{name}"));
    let _ = std::fs::remove_file(&part);
    // 1) Windows 변환기(코덱이 있으면 빠르다) 2) 앱에 든 FFmpeg(HEVC 해독기 포함)
    let mut why = match transcode(Path::new(path), &part, audio) {
        Ok(()) if part.metadata().map(|m| m.len() > 0).unwrap_or(false) => {
            std::fs::rename(&part, &out).map_err(|e| e.to_string())?;
            return Ok(out.to_string_lossy().into_owned());
        }
        Ok(()) => "windows: 빈 결과".to_string(),
        Err(e) => format!("windows: {e}"),
    };
    let _ = std::fs::remove_file(&part);
    if let Some(exe) = ffmpeg.filter(|p| p.is_file()) {
        let encoders: &[&str] = if audio { &["none"] } else { &["libopenh264", "h264_mf"] };
        for enc in encoders {
            match run_ffmpeg(&exe, Path::new(path), &part, audio, enc) {
                Ok(()) => {
                    std::fs::rename(&part, &out).map_err(|e| e.to_string())?;
                    return Ok(out.to_string_lossy().into_owned());
                }
                Err(e) => {
                    let _ = std::fs::remove_file(&part);
                    why.push_str(&format!(" / ffmpeg {enc}: {e}"));
                }
            }
        }
    } else {
        why.push_str(" / ffmpeg 없음");
    }
    Err(why)
}

/// 앱에 든 FFmpeg로 H.264(영상)·AAC(소리) mp4를 만든다. 아이폰 영상의 회전은 FFmpeg가 알아서 바로 세운다.
fn run_ffmpeg(exe: &Path, src: &Path, dst: &Path, audio: bool, enc: &str) -> Result<(), String> {
    let mut cmd = std::process::Command::new(exe);
    cmd.args(["-hide_banner", "-nostdin", "-loglevel", "error", "-y", "-i"]).arg(src);
    if audio {
        cmd.args(["-vn", "-map", "0:a:0", "-c:a", "aac", "-b:a", "256k"]);
    } else {
        // 긴 쪽을 1920으로 줄인다(4K는 변환이 너무 오래 걸린다). 10비트 HDR도 8비트로.
        let vf = "scale='if(gte(iw,ih),min(iw,1920),-2)':'if(gte(iw,ih),-2,min(ih,1920))'";
        let pix = if enc == "h264_mf" { "nv12" } else { "yuv420p" };
        cmd.args(["-map", "0:v:0", "-map", "0:a:0?", "-vf"]).arg(format!("{vf},format={pix}"));
        cmd.args(["-c:v", enc, "-b:v", "6M", "-c:a", "aac", "-b:a", "192k"]);
    }
    cmd.args(["-movflags", "+faststart", "-f", "mp4"]).arg(dst);
    cmd.stdout(std::process::Stdio::null()).stderr(std::process::Stdio::piped());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW: 검은 창이 뜨지 않게
    }
    let out = cmd.output().map_err(|e| e.to_string())?;
    let ok = out.status.success() && dst.metadata().map(|m| m.len() > 1024).unwrap_or(false);
    if ok {
        return Ok(());
    }
    let err = String::from_utf8_lossy(&out.stderr);
    let tail: String = err.lines().rev().take(3).collect::<Vec<_>>().into_iter().rev().collect::<Vec<_>>().join(" | ");
    Err(format!("{} {}", out.status, tail.chars().take(300).collect::<String>()))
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
