# 미리보기

PDF와 이미지를 열고, 보고, 표시하는 Windows용 뷰어 (Tauri 2, Rust + JS).

- 보기: PDF·이미지(SVG·ICO·AVIF 포함)·Word(doc/docx/rtf/odt)·Excel(xls/xlsx/ods)·PowerPoint(ppt/pptx/odp)·한글(hwp/hwpx/hwt/hwpml)·한셀·한쇼(문서에 저장된 미리보기)·텍스트와 코드·CSV·Markdown·JSON·ZIP 목록·전자책·글꼴·동영상(mp4·mov·webm·mkv 등)·오디오(mp3·m4a·wav·flac·opus 등, Space 재생/일시 정지·←/→ 5초 이동), 그 밖의 파일과 폴더는 정보 카드, 축소판, 포인터 기준 확대(Ctrl+휠), 찾기(Ctrl+F), 인쇄(Ctrl+P)
- 표시: 펜(P), 형광펜(H), 지우개(E, 획/픽셀), 텍스트(T), 서명(G). 도구를 고르면 아래에 색·굵기 창이 뜬다(굿노트식). 한글·텍스트 등 HTML로 보이는 문서도 도구를 고르면 페이지로 바뀌어 표시하고 PDF로 저장할 수 있다.
- 글자: 글자 선택·복사(V). 스캔 문서와 사진은 고르거나 찾을 때 자동으로 텍스트를 인식한다(다시 인식 Ctrl+R). 서클 투 서치(Q): 동그라미로 두르거나 글자를 눌러 검색·번역·Google 렌즈 이미지 검색
- 빠른 미리보기: 탐색기에서 파일에 커서를 올리거나 고르고 스페이스, Enter나 Ctrl+M으로 뷰어 창에서 열기. 트레이에서 켜고 끌 수 있다.
- 화면 서클 투 서치: Ctrl+Shift+Space로 화면을 찍어 바로 둘러 검색
- 단축키: Ctrl+, 에서 도구·메뉴(열기, 저장, 창 닫기 Ctrl+W, 전체 화면 F11, 메인으로 전환 Ctrl+M 등)·전역 키를 자판 그림으로 바꿀 수 있다.

## 설치 파일 받기

[미리보기_2.5.1_x64-setup.exe](https://github.com/innerpeace0715-spec/-/raw/claude/dreamy-ptolemy-xx9ove/installer/%EB%AF%B8%EB%A6%AC%EB%B3%B4%EA%B8%B0_2.5.1_x64-setup.exe)

## 빌드

```bash
npm install
npx tauri build
```

Linux에서 Windows용으로 교차 빌드할 때는 `mingw-w64`, `nsis`, `libayatana-appindicator3-dev`, Rust 타깃 `x86_64-pc-windows-gnu`를 설치한 뒤
`npx tauri build --target x86_64-pc-windows-gnu`를 쓴다. 설치 파일은 `installer/`에 둔다.
