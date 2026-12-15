#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::ipc::{InvokeBody, Request, Response};

/// 파일 전체를 읽어 바이너리 그대로 돌려준다.
#[tauri::command]
fn read_file(path: String) -> Result<Response, String> {
    std::fs::read(&path)
        .map(Response::new)
        .map_err(|e| format!("{path}: {e}"))
}

/// 본문(바이너리)을 `x-path` 헤더(퍼센트 인코딩된 UTF-8 경로)에 저장한다.
#[tauri::command]
fn write_file(request: Request<'_>) -> Result<(), String> {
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

/// "연결 프로그램"으로 실행됐을 때 넘어온 파일 경로.
#[tauri::command]
fn initial_file() -> Option<String> {
    std::env::args().skip(1).find(|a| !a.starts_with('-'))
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

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![read_file, write_file, initial_file])
        .run(tauri::generate_context!())
        .expect("미리보기를 시작하지 못했습니다");
}
