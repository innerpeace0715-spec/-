# 미리보기

PDF와 이미지를 열고, 보고, 표시하는 Windows용 뷰어 (Tauri 2, Rust + JS).

- 보기: PDF·이미지(SVG·ICO·AVIF 포함)·Word(doc/docx/rtf/odt)·Excel(xls/xlsx/ods)·PowerPoint(ppt/pptx/odp)·한글(hwp/hwpx/hwt/hwpml)·한셀·한쇼(문서에 저장된 미리보기)·텍스트와 코드·CSV·Markdown·JSON·ZIP 목록·전자책·글꼴·동영상(mp4·mov·webm·mkv 등)·오디오(mp3·m4a·wav·flac·opus 등), 그 밖의 파일과 폴더는 정보 카드, 축소판, 포인터 기준 확대(Ctrl+휠), 찾기(Ctrl+F), 인쇄(Ctrl+P)
- 표시: 펜(P), 형광펜(H), 지우개(E, 획/픽셀), 텍스트(T), 서명(G). 도구를 고르면 아래에 색·굵기 창이 뜬다(굿노트식). 한글·텍스트 등 HTML로 보이는 문서도 도구를 고르면 페이지로 바뀌어 표시하고 PDF로 저장할 수 있다.
- 글자: 글자 선택·복사(V). 스캔 문서와 사진은 고르거나 찾을 때 자동으로 텍스트를 인식한다(다시 인식 Ctrl+R). 서클 투 서치(Q): 동그라미로 두르거나 글자를 눌러 검색·번역·Google 렌즈 이미지 검색
- 빠른 미리보기: 탐색기에서 파일에 커서를 올리거나 고르고 스페이스, Enter나 Ctrl+M으로 뷰어 창에서 열기. 트레이에서 켜고 끌 수 있다.
- 화면 서클 투 서치: Ctrl+Shift+Space로 화면을 찍어 바로 둘러 검색
- 내려받기(위 막대의 ↓ 단추, Ctrl+Shift+S): 지금 보는 파일의 사본을 원하는 곳(기본: 바탕 화면\미리보기)에 저장한다. 압축 파일 안의 파일, HEVC 동영상을 바꾼 재생용 MP4, 필기를 넣은 PDF도 내려받을 수 있고, 압축 목록의 각 줄 끝 ↓ 단추로 파일 하나씩도 받는다.
- 압축 파일(zip·7z·rar·tar·gz 등): 열면 자동으로 풀어 안의 파일 목록을 보여 주고, 누르면 그 파일을 바로 연다(파일이 하나뿐이면 곧장 연다). 왼쪽 아래 단추나 마우스 뒤로 단추로 목록으로 돌아가고, ‘폴더에 압축 풀기’로 압축 파일 옆에 풀 수 있다. 한국어 Windows에서 만든 zip의 한글 이름도 바르게 나온다. 7z·rar 등은 Windows에 든 tar.exe로 푼다.
- 재생: 화면에서 바로 못 트는 코덱(아이폰 HEVC 등)은 앱에 든 해독기(FFmpeg·OpenH264, src-tauri/bin/ffmpeg-README.txt, 그래픽카드 우선)로 H.264로 바꾸면서 0.2초 단위로 만들어지는 앞부분부터 바로 재생하고(변환본은 7일 보관, 다시 열면 즉시), 해독기로 안 되면 Windows 변환기를 쓰며, 그래도 안 되면 코덱 이름과 해결 방법을 알려 준다. 유리 재생 막대(재생 위치·남은 시간, 10초 건너뛰기, 재생 속도 0.5~2×, 소리, 반복, PIP, 전체 화면). 기본 키는 Space 재생/일시 정지, ←/→ 5초, J/L 10초, Shift+</> 속도, = 기본 속도, ↑/↓ 소리, M 음소거, R 반복, I PIP, F 전체 화면, ,/. 한 프레임.
- 도구: 고른 도구를 다시 누르거나(키 포함) 쪽 밖 빈 곳을 누르면 선택(커서) 도구로 돌아간다. 도구 옵션·찾기·서클 투 서치 결과·속도 메뉴는 한 번에 하나만 뜬다.
- 저장: 편집한 문서는 바탕 화면의 "미리보기" 폴더(없으면 만든다)를 먼저 보여 준다.
- 빠른 미리보기는 다른 프로그램으로 넘어가면 닫히지만, 화면 캡처 도구(캡처 도구·ShareX 등)가 앞에 나올 때는 그대로 둔다.
- 단축키: Ctrl+, 에서 모든 단축키(파일·보기·편집·도구·쪽 이동·찾기 칸·서클 투 서치·동영상·정보 카드·시작 화면·단축키 설정 창 자체·Windows 전체)를 묶음별로 보고 자판 그림으로 바꿀 수 있다. 쓰이는 상황이 겹치는 키끼리만 충돌을 막고, 항목별·전체 기본값 되돌리기가 있다.

## 설치 파일 받기

[미리보기_2.8.2_x64-setup.exe](https://github.com/innerpeace0715-spec/-/raw/claude/dreamy-ptolemy-xx9ove/installer/%EB%AF%B8%EB%A6%AC%EB%B3%B4%EA%B8%B0_2.8.2_x64-setup.exe)

## 빌드

```bash
npm install
npx tauri build
```

Linux에서 Windows용으로 교차 빌드할 때는 `mingw-w64`, `nsis`, `libayatana-appindicator3-dev`, Rust 타깃 `x86_64-pc-windows-gnu`를 설치한 뒤
`npx tauri build --target x86_64-pc-windows-gnu`를 쓴다. 설치 파일은 `installer/`에 둔다.
