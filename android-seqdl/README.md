# 순차 다운로더 (Android)

`seqdl.py` 와 같은 동작을 하는 안드로이드 앱. 주소가 번호 규칙을 따르는
이미지를 회차 단위로 내려받는다.

## 설치

`app-debug.apk` 를 폰으로 옮겨 설치한다. 디버그 서명이라 설치할 때
**설정 > 보안 > 출처를 알 수 없는 앱** 허용이 필요하다.

| 항목 | 값 |
|---|---|
| 패키지 | `app.seqdl` |
| 최소 버전 | Android 7.0 (API 24) |
| 대상 버전 | Android 15 (API 35) |
| 서명 | 디버그 키 (Play 스토어 배포 불가) |

## 쓰는 법

1. **저장 폴더 선택** — 처음 한 번만. 고른 폴더의 영구 권한을 받아두므로
   다음 실행 때 다시 고르지 않아도 된다.
2. **URL 템플릿** 입력 — `https://사이트/c{ch:03d}/{p:03d}.jpg`
3. **회차** 입력 — `1-20` 또는 `1,3,5-8`
4. 시작

받는 동안 알림에 진행 상황이 뜬다. 알림의 "중지" 를 눌러 멈출 수 있다.
같은 설정으로 다시 시작하면 **이미 받은 쪽은 건너뛴다.**

## 구조

| 파일 | 역할 |
|---|---|
| `Template.kt` | URL 템플릿 전개, 회차 범위 파싱, 이미지 포맷 판별 (안드로이드 의존성 없음) |
| `DownloadWorker.kt` | 실제 다운로드. `CoroutineWorker` + 포그라운드 알림 |
| `MainActivity.kt` | Compose UI |
| `Prefs.kt` | 입력값 보관 |

### 왜 WorkManager 인가

- 앱을 닫거나 화면이 꺼져도 계속된다
- 시스템이 프로세스를 정리해도 재개된다
- Doze 모드 대응을 직접 하지 않아도 된다

`DownloadManager`(시스템 서비스)는 파일당 1요청이라 "연속 404면 회차 종료"
같은 판단을 할 수 없어 쓰지 않았다.

### 왜 SAF 인가

Android 10부터 Scoped Storage 때문에 임의 폴더에 못 쓴다.
`ACTION_OPEN_DOCUMENT_TREE` 로 사용자가 폴더를 고르게 하고
`takePersistableUriPermission()` 으로 권한을 유지한다.
저장소 권한(`WRITE_EXTERNAL_STORAGE`)은 필요 없다.

폴더를 다 읽어오는 `findFile()` 을 쪽마다 호출하면 파일이 쌓일수록 급격히
느려지므로, 회차마다 한 번만 목록을 읽어 메모리에서 대조한다.

## 평문 HTTP 사이트인 경우

Android 9+ 는 `http://` 를 기본 차단한다. 대상이 https 가 아니면
`app/src/main/res/xml/network_security_config.xml` 에 호스트를 추가하고
다시 빌드해야 한다.

```xml
<domain includeSubdomains="true">example.com</domain>
```

## 직접 빌드하기

```bash
export ANDROID_HOME=/path/to/android-sdk
./gradlew assembleDebug        # 또는 gradle assembleDebug
./gradlew testDebugUnitTest    # 단위 테스트
```

`local.properties` 에 `sdk.dir=/path/to/android-sdk` 가 필요하다.
이 파일은 환경마다 다르므로 커밋하지 않는다.

## 검증 상태

| 항목 | 상태 |
|---|---|
| 컴파일 | 통과 (AGP 8.7.3, Kotlin 2.0.21) |
| 단위 테스트 | 20개 통과 (템플릿 전개, 범위 파싱, 포맷 판별, 경계값) |
| 서명 | 디버그 키로 서명 확인 |
| **실기기 동작** | **미검증** |

빌드 환경에 에뮬레이터와 실기기가 없어 실행 테스트를 하지 못했다.
SAF 폴더 선택, 알림 권한, 포그라운드 서비스 동작은 실제 폰에서 확인해야 한다.

## 주의

접근 권한이 있는 자료에만 사용한다. 간격(기본 400ms)을 줄이면 상대 서버에
부담을 주고 차단당하기 쉽다.
