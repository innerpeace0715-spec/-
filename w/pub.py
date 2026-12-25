from t import *
# 테스트 고리가 없는 배포본이 새 저장으로 시작되는지
with P() as p:
    p.dpr(1280,720,1); p.pg.goto('http://127.0.0.1:8127/index.html'); p.pg.wait_for_timeout(15000)
    print(p.ev("()=>[typeof HW, HW&&HW.G&&HW.G.state, !!(HW&&HW.x_), document.querySelector('#mn')?.innerText.slice(0,80)]")); p.shot('pub')
