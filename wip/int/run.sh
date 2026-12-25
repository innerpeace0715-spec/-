#!/bin/bash
# 세 번째 크롬을 잠깐만 띄워 시험하고 바로 내린다. 메모리가 모자라면 이 크롬이 먼저 죽게 한다.
A=$(free -m | awk 'NR==2{print $7}'); echo "available ${A}MB"
if [ "$A" -lt 3800 ]; then echo "메모리 부족: 나중에 다시"; exit 3; fi
cd /home/user/wt-int && CHROME=/opt/pw-browsers/chromium python3 w/up.py >/dev/null 2>&1
( while true; do for p in $(pgrep -f "user-data-dir=/home/user/wt-int"); do echo 1000 > /proc/$p/oom_score_adj 2>/dev/null; done; sleep 1; done ) &
L=$!
cd /home/user/wt-int/w && nice -n 5 timeout "${T:-240}" python3 "$@" 2>&1 | grep -v "GL Driver\|redirector\|agent-proxy\|allowed officially\|README.md"
kill $L 2>/dev/null; pkill -f "remote-debugging-port=9335"; sleep 1; echo "available after $(free -m | awk 'NR==2{print $7}')MB"
