//! Windows에 들어 있는 글자 인식(Windows.Media.Ocr). 한국어 인식률이 높고 빠르다.
use serde_json::{json, Value};

#[cfg(not(windows))]
pub fn recognize(_png: &[u8]) -> Result<Value, String> {
    Err("Windows에서만 됩니다".into())
}

#[cfg(windows)]
pub fn recognize(png: &[u8]) -> Result<Value, String> {
    run(png).map_err(|e| e.message().to_string())
}

#[cfg(windows)]
fn run(png: &[u8]) -> windows::core::Result<Value> {
    use windows::core::HSTRING;
    use windows::Globalization::Language;
    use windows::Graphics::Imaging::BitmapDecoder;
    use windows::Media::Ocr::OcrEngine;
    use windows::Storage::Streams::{DataWriter, InMemoryRandomAccessStream};

    let stream = InMemoryRandomAccessStream::new()?;
    let writer = DataWriter::CreateDataWriter(&stream)?;
    writer.WriteBytes(png)?;
    writer.StoreAsync()?.join()?;
    writer.FlushAsync()?.join()?;
    writer.DetachStream()?;
    stream.Seek(0)?;
    let bitmap = BitmapDecoder::CreateAsync(&stream)?.join()?.GetSoftwareBitmapAsync()?.join()?;

    // 한국어 엔진이 있으면 그것을 쓴다(한글과 영문·숫자를 함께 읽는다). 없으면 사용자 언어 설정을 따른다.
    let korean = Language::CreateLanguage(&HSTRING::from("ko"))
        .ok()
        .filter(|l| OcrEngine::IsLanguageSupported(l).unwrap_or(false))
        .and_then(|l| OcrEngine::TryCreateFromLanguage(&l).ok());
    let engine = match korean {
        Some(e) => e,
        None => OcrEngine::TryCreateFromUserProfileLanguages()?,
    };
    let result = engine.RecognizeAsync(&bitmap)?.join()?;

    let mut words = Vec::new();
    let mut lines = Vec::new();
    for line in result.Lines()? {
        lines.push(line.Text()?.to_string());
        for word in line.Words()? {
            let r = word.BoundingRect()?;
            words.push(json!({ "t": word.Text()?.to_string(), "x": r.X, "y": r.Y, "w": r.Width, "h": r.Height }));
        }
    }
    Ok(json!({ "text": lines.join("\n"), "words": words }))
}
