import sys,time,json
from playwright.sync_api import sync_playwright
class P:
    def __enter__(s):
        s.p=sync_playwright().start(); s.b=s.p.chromium.connect_over_cdp('http://127.0.0.1:9333')
        s.c=s.b.contexts[0]; s.pg=s.c.pages[0]; s.err=[]
        s.pg.on('pageerror',lambda e:s.err.append((str(e)+' '+str(getattr(e,'stack','')))[:700])); s.pg.on('console',lambda m:m.type in('error','warning') and s.err.append(m.text[:300])); return s
    def __exit__(s,*a):
        if s.err: print('ERR',list(dict.fromkeys(s.err))[:8])
        s.p.stop()
    def load(s,u='http://127.0.0.1:8123/index.html'):
        t=time.time(); s.pg.goto(u); s.pg.wait_for_function('window.HW',timeout=200000); print('loaded',round(time.time()-t,1))
    def dpr(s,w,h,r): s.cd=s.c.new_cdp_session(s.pg); s.cd.send("Emulation.setDeviceMetricsOverride",dict(width=w,height=h,deviceScaleFactor=r,mobile=False))
    def ev(s,js,*a):
        try: return s.pg.evaluate(js,*a)
        except Exception as e: print('EVFAIL',str(e)[:500]); raise SystemExit(1)
    def shot(s,n): s.pg.screenshot(path=f'/home/user/-/w/{n}.png',timeout=120000)
