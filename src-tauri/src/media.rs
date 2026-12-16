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
pub fn convert(path: &str, audio: bool) -> Result<String, String> {
    let dir = cache_dir();
    let name = cache_name(path, audio)?;
    let out = dir.join(&name);
    if out.metadata().map(|m| m.len() > 0).unwrap_or(false) {
        return Ok(out.to_string_lossy().into_owned());
    }
    let part = dir.join(format!("part-{name}"));
    let _ = std::fs::remove_file(&part);
    match transcode(Path::new(path), &part, audio) {
        Ok(()) => {
            std::fs::rename(&part, &out).map_err(|e| e.to_string())?;
            Ok(out.to_string_lossy().into_owned())
        }
        Err(e) => {
            let _ = std::fs::remove_file(&part);
            Err(e)
        }
    }
}

#[cfg(not(windows))]
fn transcode(_src: &Path, _dst: &Path, _audio: bool) -> Result<(), String> {
    Err("Windows에서만 됩니다".into())
}

#[cfg(windows)]
fn transcode(src: &Path, dst: &Path, audio: bool) -> Result<(), String> {
    use windows::core::HSTRING;
    use windows::Media::MediaProperties::{AudioEncodingQuality, MediaEncodingProfile, VideoEncodingQuality};
    use windows::Media::Transcoding::{MediaTranscoder, TranscodeFailureReason};
    use windows::Storage::{CreationCollisionOption, StorageFile, StorageFolder};

    let run = || -> windows::core::Result<Result<(), String>> {
        let input = StorageFile::GetFileFromPathAsync(&HSTRING::from(src.as_os_str()))?.join()?;
        let folder = StorageFolder::GetFolderFromPathAsync(&HSTRING::from(dst.parent().unwrap_or(Path::new(".")).as_os_str()))?.join()?;
        let name = dst.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
        let output = folder.CreateFileAsync(&HSTRING::from(name), CreationCollisionOption::ReplaceExisting)?.join()?;
        let profile = if audio {
            MediaEncodingProfile::CreateM4a(AudioEncodingQuality::High)?
        } else {
            MediaEncodingProfile::CreateMp4(VideoEncodingQuality::Auto)?
        };
        let tc = MediaTranscoder::new()?;
        tc.SetHardwareAccelerationEnabled(true)?;
        let prep = tc.PrepareFileTranscodeAsync(&input, &output, &profile)?.join()?;
        if !prep.CanTranscode()? {
            let why = prep.FailureReason()?;
            return Ok(Err(if why == TranscodeFailureReason::CodecNotFound {
                "codec-not-found".to_string()
            } else if why == TranscodeFailureReason::InvalidProfile {
                "invalid-profile".to_string()
            } else {
                "unknown".to_string()
            }));
        }
        prep.TranscodeAsync()?.join()?;
        Ok(Ok(()))
    };
    match run() {
        Ok(r) => r,
        Err(e) => Err(format!("{} (0x{:08X})", e.message(), e.code().0 as u32)),
    }
}
