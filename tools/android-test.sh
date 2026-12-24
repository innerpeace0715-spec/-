#!/usr/bin/env bash
# 연결된 기기/에뮬레이터에서 DeviceTest 를 돌리고 화면 캡처를 shots/ 로 가져온다
set -u
OUT=${1:-shots}; P=kr.haru.calendar; mkdir -p "$OUT"
adb install -r -g android/app/build/outputs/apk/debug/app-debug.apk && adb install -r -t android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk || exit 1
adb logcat -c
adb shell am instrument -w -r $P.test/androidx.test.runner.AndroidJUnitRunner | tee "$OUT/result.txt"
adb pull /sdcard/Android/data/$P/files/. "$OUT/" || true
adb logcat -d -v time > "$OUT/logcat.txt"
grep -aoE "(첫 화면|첫 그리기|두 번째 그리기|알람 지연) [0-9]+ms" "$OUT/logcat.txt"
grep -q "^OK (" "$OUT/result.txt"
