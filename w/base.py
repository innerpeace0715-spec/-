from t import *
def start(p,w=1280,h=720,u='http://127.0.0.1:8123/index.html',out=1):
    p.dpr(w,h,1); p.load(u); p.ev(open('/home/claude/w/boot2.js').read()); p.ev(open('/home/claude/w/lib.js').read())
    if out: p.ev("async()=>{HW.x_('xs')(true);const q=HW.x_('bi')(875,1125);await go(q.x,q.z,q.y+1)}")
