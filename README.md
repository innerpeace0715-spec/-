# 하루캘린더

PC·노트북(Windows)·갤럭시탭이 실시간으로 동기화되는 캘린더와 할 일 앱.

- 화면 전체를 덮는 알림과 알림 팝업, 일정마다 다른 알림음, 다시 울림, 진동
- PC: 바탕화면에 붙는 할 일·일정 위젯 / 갤럭시탭: 홈 화면 위젯(할 일·일정, 월간 달력)
- 학교 Google 클래스룸의 과제 기한을 자동 등록하고, 제출하면 완료 처리

설치 방법: [docs/설치안내.md](docs/설치안내.md)

| 폴더 | 내용 |
|---|---|
| `web/` | 모든 기기가 함께 쓰는 화면(`ui`)과 데이터·동기화 로직(`core`) |
| `desktop/` | Windows 앱 (Electron) |
| `android/` | 갤럭시탭 앱 (Kotlin). `core`는 저장·동기화·알림 계산, `app`은 알람·위젯·화면 |
| `firebase/` | 서버 보안 규칙 |
| `tests/` | `npm test`(로직), `npm run test:sync`(Firebase 에뮬레이터 동기화), `node tests/ui.act.mjs`(화면 조작) |

글꼴 Pretendard는 SIL OFL 1.1(`web/fonts/LICENSE.txt`), 알림음은 `tools/sounds.py`로 직접 합성했다.
