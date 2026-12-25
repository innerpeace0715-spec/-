cd /home/claude/w
curl -s -o /dev/null http://127.0.0.1:8123/index.html || (setsid python3 serve.py /home/claude/f/site 8123 >/dev/null 2>&1 &)
curl -s -o /dev/null http://127.0.0.1:9333/json/version || (setsid /opt/pw-browsers/chromium-1243/chrome-linux64/chrome --headless=new --no-sandbox --remote-debugging-port=9333 --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist --user-data-dir=/home/claude/w/prof --window-size=1280,720 about:blank >/dev/null 2>&1 &)
sleep 3
