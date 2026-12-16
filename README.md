# 미리보기

PDF와 이미지를 열고, 보고, 표시하는 Windows용 뷰어 (Tauri 2, Rust + JS).

- 보기: PDF·이미지(SVG·ICO·AVIF 포함)·Word(doc/docx/rtf/odt)·Excel(xls/xlsx/ods)·PowerPoint(ppt/pptx/odp)·한글(hwp/hwpx/hwt/hwpml)·한셀·한쇼(문서에 저장된 미리보기)·텍스트와 코드·CSV·Markdown·JSON·ZIP 목록·전자책·글꼴·동영상·오디오, 그 밖의 파일과 폴더는 정보 카드, 축소판, 포인터 기준 확대(Ctrl+휠), 찾기(Ctrl+F), 인쇄(Ctrl+P)
- 표시: 펜(P), 형광펜(H), 지우개(E, 획/픽셀), 텍스트(T), 서명(G), 실행 취소/다시 실행, 표시를 입혀 저장(Ctrl+S)
- 글자: 글자 선택·복사(V), 글자 인식(Ctrl+R, Windows 글자 인식 우선), 서클 투 서치(Q, 동그라미로 둘러 글자 읽기·검색)
- 빠른 미리보기: 탐색기에서 파일에 커서를 올리거나 고르고 스페이스. 트레이에서 켜고 끌 수 있다.
- 화면 서클 투 서치: Ctrl+Shift+Space로 화면을 찍어 바로 둘러 검색
- 단축키: Ctrl+, 에서 도구·메뉴(열기, 저장, 창 닫기 Ctrl+W, 전체 화면 F11, 메인 창으로 전환 Ctrl+M 등)·전역 키를 자판 그림으로 바꿀 수 있다.

## 설치 파일 받기

[미리보기_2.4.0_x64-setup.exe](https://github.com/innerpeace0715-spec/-/raw/claude/dreamy-ptolemy-xx9ove/installer/%EB%AF%B8%EB%A6%AC%EB%B3%B4%EA%B8%B0_2.4.0_x64-setup.exe)

## 빌드

```bash
npm install
npx tauri build
```

Linux에서 Windows용으로 교차 빌드할 때는 `mingw-w64`, `nsis`, `libayatana-appindicator3-dev`, Rust 타깃 `x86_64-pc-windows-gnu`를 설치한 뒤
`npx tauri build --target x86_64-pc-windows-gnu`를 쓴다. 설치 파일은 `installer/`에 둔다.
