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
    let decoder = BitmapDecoder::CreateAsync(&stream)?.join()?;
    // 인식기가 받는 최대 크기를 넘으면 줄여서 넘기고, 찾은 글자 위치는 다시 키운다.
    let (w, h) = (decoder.PixelWidth()?, decoder.PixelHeight()?);
    let max = OcrEngine::MaxImageDimension().unwrap_or(10000).max(1000);
    let k = (max as f64 / w.max(h) as f64).min(1.0);
    let bitmap = if k < 1.0 {
        use windows::Graphics::Imaging::{BitmapAlphaMode, BitmapPixelFormat, BitmapTransform, ColorManagementMode, ExifOrientationMode};
        let t = BitmapTransform::new()?;
        t.SetScaledWidth(((w as f64 * k) as u32).max(1))?;
        t.SetScaledHeight(((h as f64 * k) as u32).max(1))?;
        decoder
            .GetSoftwareBitmapTransformedAsync(BitmapPixelFormat::Bgra8, BitmapAlphaMode::Premultiplied, &t, ExifOrientationMode::IgnoreExifOrientation, ColorManagementMode::DoNotColorManage)?
            .join()?
    } else {
        decoder.GetSoftwareBitmapAsync()?.join()?
    };
    let back = 1.0 / k as f32;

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
            words.push(json!({ "t": word.Text()?.to_string(), "x": r.X * back, "y": r.Y * back, "w": r.Width * back, "h": r.Height * back }));
        }
    }
    Ok(json!({ "text": lines.join("\n"), "words": words }))
}
