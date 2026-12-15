# 미리보기

PDF와 이미지를 열고, 보고, 표시하는 Windows용 뷰어 (Tauri 2, Rust + JS).

- 보기: 연속 스크롤, 축소판, 포인터 기준 확대(Ctrl+휠), 문서 내 찾기(Ctrl+F)
- 표시: 펜(P), 형광펜(H), 지우개(E), 글자(T), 실행 취소/다시 실행
- 저장: 표시를 원본 위에 덧그려 새 파일로 저장(Ctrl+S). PDF의 글자는 그대로 남는다.

## 빌드

```bash
npm install
npx tauri build
```

Linux에서 Windows용으로 교차 빌드할 때는 `mingw-w64`, `nsis`, Rust 타깃 `x86_64-pc-windows-gnu`를 설치한 뒤
`npx tauri build --target x86_64-pc-windows-gnu`를 쓴다. 설치 파일은 `installer/`에 둔다.
