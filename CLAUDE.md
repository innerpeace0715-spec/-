# 해원시: 이어서 만들기

three.js로 만든 오픈월드 생활·운전·범죄 게임이다. 아티팩트 "해원시 (Copy)" 로 게시되어 있다.
이 폴더는 2026-12-25 20:40까지의 작업을 옮긴 것이다. 지금 할 일은 `docs/HANDOFF.md` 의 "다음에 할 일" 순서대로 진행한다.
붙여 넣을 첫 프롬프트는 `docs/PROMPT.md` 에 있다. 단계별 상태는 `f/site/DEVELOPMENT_PROGRESS.md`, 지난 기록은 `f/site/DEV_LOG.md` 에 있고, 사용자가 지금까지 보낸 요청은 `docs/REQUESTS.md` 에 순서대로 있다.

## 사용자와 일하는 방식
- 사용자를 "행님"이라고 부르고 존댓말로 짧게 보고한다.
- 요청이 분명하면 되묻지 말고 진행한다. 계획만 내고 멈추지 않는다.
- 만들지 않았거나 시험하지 않은 것을 됐다고 말하지 않는다. 실제 휴대폰·태블릿으로 만져 본 시험은 여기서 할 수 없으니 그대로 말한다.
- 단계마다 만들기 → 시험 → 기록 갱신 → 게시 순서로 간다.

## 지켜야 할 것
- 있던 기능, 저장, 조작을 지우지 않는다. 옛 저장도 열려야 한다.
- 유료 서비스, 외부 AI 연결, 사용자가 발급하는 열쇠를 쓰지 않는다. Blender 같은 무료 도구는 써도 된다.
- 실제 제품과 캐릭터의 이름·상표·외형을 베끼지 않는다. 모양과 이름은 직접 만든다.
- 교통 규칙은 신호 지키기만 따진다.
- 운영자 코드는 연습장과 설명서에 적지 않는다.
- UI는 군더더기 없이 깔끔하게. 강조색은 노란색 하나, 고른 칸으로 미끄러지는 막대와 누른 자리 번짐을 쓴다(`f/src/ui.js`, `f/src/ui.css`).

## 처음 준비
```
python3 setup.py            # 스크립트 속 경로를 이 폴더로 맞춘다
pip install playwright numpy scipy opencv-python pillow bpy
python3 -m playwright install chromium
cd f/src && node build.js   # "syntax ok" 가 나와야 한다
python3 ../../w/up.py       # 서버 8123, 크롬 9333
python3 setup.py fetch      # 사람 모델을 이어서 만들 때만 (폴더 맨 위에서 실행)
```
- 실행에 필요한 그림과 모형은 `f/site/assets/` 에 있다. 차 모형 원본은 `bl/out.zip` 이고 `setup.py` 가 풀어 준다.
- `setup.py` 가 바꾼 경로와 `.root` 는 짝이다. 커밋할 때는 둘을 같이 올린다. 다른 컴퓨터나 다른 폴더(워크트리 포함)에서 열면 `setup.py` 를 다시 실행한다.
- 작업은 `haewon` 브랜치에서 한다. 단계가 끝날 때마다 커밋하고 올린다. 이 저장소는 공개이므로 개인 정보와 열쇠를 넣지 않는다.

## 빌드 구조
- `f/f.js` 압축된 원본 + `f/work/{pairs,rep}.json`, `f/work/m3/` 병합 자료 → `f/src/patch.js` 의 `P('옛글','새글')` 치환 → `f/src/*.js` 모듈을 순서대로 붙인다. 순서는 `build.js` 의 배열에 있다.
- 결과는 `f/site/`(시험용, `window.HW` 있음)와 `f/pub/`(게시용). **`site/app.js`, `pub/app.js`, `index.html` 을 직접 고치지 않는다.** 다음 빌드에서 사라진다.
- 모양은 `f/src/x.css` 다음에 `ui.css` 가 붙는다.
- `PATCH count=0` 은 치환할 글이 없어졌다는 뜻이다. `python3 f/work/ss.py "찾을 글" 앞글자수 뒷글자수 [개수]` 로 지금 글을 찾아 맞춘다(정규식은 `(?` 로 시작).
- 패치 추가: `f/work` 에서 `from ap import add; add(["P('옛글','새글');"])`.
- 원본 함수 바꾸기: `{let k=함수;함수=function(...a){...k(...a)...}}`. 이름이 겹치지 않게 모듈마다 접두어를 쓴다: hxp 경찰, hxq 충돌, hxr 램프, hxg 설명서, hxc 만화, hxt·hxb 연습장, hxs 이야기, hxu 버스, hxv 대화, hxz 싸움, hxw 무기 창, hxk UI. 새 모듈은 새 접두어를 쓴다.

## 자주 쓰는 이름
`N` THREE, `g` 전체 상태, `S` 주인공, `M` 저장, `B` 입력, `ks` 눌린 키, `yt` 카메라, `ee` 무기, `ie` 차 제원, `Wt` 행인, `an` 다른 차, `Bi` 경찰차, `sn` 물리 차, `Xt` 미션, `Mi()` 미션 시작, `$n` 조건 기다리기(메뉴가 열리면 멈춤), `_e` 할 일 표시, `Lt()` 메뉴, `on/qt` 닫기, `Yo/gc` 대화, `L0(k)` 무기 들기, `ri()` 지금 무기, `Pe()` 가진 무기, `Le/Ue` 땅 높이, `Un` 막힘, `Nn` 상점, `Se` 날씨, `XA` 주요 인물 차림, `nf()` 사람 그리기, `Na()` 손에 든 무기 그리기, `JS()` 사람 모형 넣기, `Ji/Ai` 인스턴스 묶음.

## 시험
- 시험 도구는 `w/`. **한 번에 하나만 돌린다**(같은 크롬 창을 쓴다). 그래픽 카드 없이 돌리면 첫 화면을 그리는 데 1분 안팎 걸린다. 그래픽 카드가 있으면 `ANGLE=d3d11`(윈도우), `ANGLE=metal`(맥)로 `w/up.py` 를 띄운다.
- 게시 전 회귀: `sm.py`(건물 출입), `sv.py`(저장), `soak.py`(60초 무작위 조작), `arm2.py`(무기 창). 화면 모양은 `uia.py 가로 세로 이름`, UI 동작은 `uib.py`.
- `HW.x_('식')` 으로 게임 안쪽 변수를 읽고 실행한다. `w/lib.js` 의 `go, car, foot, R(프레임), shot`, `w/bot.js` 의 `kd, tap, mi, dlg` 를 쓴다.
- 끝에 `favicon` 404가 하나 나올 수 있다. 어떤 주소인지 확인하지는 못했다.

## 게시
- 주소 https://claude.ai/artifact/4rjXybw2z5GKUCeLfhKUkJ , slug `1f3d12c1-2f2c-4838-bd16-ec72cb2047eb`, 넘길 때의 판 `1798198514-9eda`.
- 이미 공개(public)된 아티팩트다. 올릴 때 `shared_live: "public"`, `artifact_title: "해원시 (Copy)"`, `base_version` 은 그때의 최신 판을 읽어서 쓴다. **공개 범위는 바꾸지 않는다.**
- 보통 `f/pub/index.html`, `f/pub/app.js`, 바뀐 md만 올린다. `f/site/*.md` 를 `f/pub/` 으로 먼저 복사한다. 목록에 없는 파일은 그대로 남는다. 한 번에 256개, 파일당 32MB, 합계 64MB까지.
- 아티팩트 도구가 없는 환경이면 `f/pub/` 파일과 바뀐 `assets/` 를 사용자에게 넘기고, 게시하지 못했다고 말한다.
- 친구가 같은 게임의 다른 판을 고치기도 한다. 올리기 전에 최신 판이 위의 판과 다르면 먼저 내려받아 비교한다.
