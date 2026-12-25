# 주인공 머리 실시간(WebGL) 미리 보기: 게임과 같은 방식의 빛으로 몇 초 만에 본다. 따로 띄운 크롬을 쓴다
# from herov import View; v=View(); v.tex(C4,N2,W2,M4,hairRGB,hairA); v.shot('a.png',head,hair,yaw=30,kind='day')
import numpy as np,base64,os,subprocess,io
from playwright.sync_api import sync_playwright
H='/home/user/-/hum/'
# 표정이 주름 자리(이마, 미간, 눈가·팔자, 턱)를 당기는 세기
WZD={0:(0,0,.12,0),2:(0,0,.75,0),3:(.55,.45,0,.7),4:(1,0,0,0),5:(0,1,.1,0),6:(0,0,0,.9),7:(0,.8,.7,0)}
u8=lambda a:(np.clip(a,0,1)*255+.5).astype(np.uint8)
class View:
    def __init__(s):
        f=H+'out/hero/js/node_modules/three/build/three.module.js'
        if not os.path.exists(f):os.makedirs(H+'out/hero/js',exist_ok=True);subprocess.check_call('npm init -y && npm i three@0.170.0',shell=True,cwd=H+'out/hero/js',stdout=subprocess.DEVNULL)
        s.d={};s.p=sync_playwright().start();ex=[e for e in __import__('glob').glob('/opt/pw-browsers/chromium*/chrome*/chrome*')+[s.p.chromium.executable_path] if os.path.isfile(e) and os.access(e,os.X_OK) and os.path.basename(e) in('chrome','chrome-headless-shell')];s.b=s.p.chromium.launch(executable_path=ex[0],headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']);s.g=s.b.new_page()
        s.g.on('console',lambda m:print('[화면]',m.text[:600]) if m.type in('error','warning') and 'GPU stall' not in m.text else 0)
        def rt(r):
            u=r.request.url.split('//x.t',1)[-1]
            if u=='/':r.fulfill(body=open(H+'hero/view.html',encoding='utf8').read(),content_type='text/html')
            elif u=='/three.js':r.fulfill(body=open(f,'rb').read(),content_type='text/javascript')
            elif u[:3]=='/d/' and u[3:] in s.d:r.fulfill(body=s.d[u[3:]],content_type='application/octet-stream')
            else:r.fulfill(status=404,body='')
        s.g.route('**/*',rt);s.g.goto('http://x.t/');s.g.wait_for_function('window.ready===1')
    def tex(s,C,N,W,M,A=None,B=None):
        import cv2;n=C.shape[0];s.d['tC']=u8(C).tobytes();s.d['tN']=u8(np.concatenate([N,cv2.resize(W,(n,n))],2)).tobytes();s.d['tM']=u8(M).tobytes();L=[['tC',n],['tN',n],['tM',M.shape[0]]]
        if A is not None:s.d['tH']=u8(np.concatenate([A,B[...,None]],2)).tobytes();L.append(['tH',A.shape[0]])
        s.g.evaluate('L=>loadTex(L)',L)
    def geo(s,k,V,N,uv,F,pt,ao,sh,wr=None):
        for n,a in(('position',V),('normal',N),('uv',uv),('pt',pt),('ao',ao),('sh',sh),('wr',np.zeros(len(V)) if wr is None else wr)):s.d[k+'_'+n]=np.ascontiguousarray(a,np.float32).tobytes()
        s.d[k+'_i']=np.ascontiguousarray(F,np.uint32).tobytes()
    def shot(s,f,o,hair=None,yaw=0,pitch=0,h=.26,look=(0,1.645,.06),w=600,ht=700,kind='day',ex={},lod=0,tone=(.60,.36,.24),hc=(.012,.009,.008),wk=1.,ss=1):
        V=o['V'].copy();N=o['N'].copy()
        for k,q in ex.items():V=V+o['DV'][:,k]*q;N=N+o['DN'][:,k]*q
        if 0 in ex:V=V+o['DV'][:,8]*4*ex[0]*(1-ex[0])
        N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9);s.geo('a',V,N,o['uv'],o['lod'][lod],o['p'],o['ao'],np.zeros(len(V)),np.clip(sum(o['wz'][:,j]*ex.get(k,0)*q for k,l in WZD.items() for j,q in enumerate(l)),0,1)*wk);m=['a']
        if hair is not None:s.geo('h',hair['V'],hair['N'],hair['uv'],hair['lod'][lod],np.full(len(hair['V']),20.),hair['ao'],hair['rnd']);m.append('h')
        fov=16.;d=h/2/np.tan(np.radians(fov/2));y,p=np.radians(yaw),np.radians(pitch);pos=[look[0]+np.sin(y)*np.cos(p)*d,look[1]+np.sin(p)*d,look[2]+np.cos(y)*np.cos(p)*d]
        r=s.g.evaluate('o=>shot(o)',dict(mesh=m,w=w*ss,h=ht*ss,kind=kind,tone=list(tone),hair=list(hc),wk=wk,fov=fov,pos=[float(v) for v in pos],at=list(look)));b=base64.b64decode(r.split(',')[1]);import cv2;a=cv2.imdecode(np.frombuffer(b,np.uint8),1)
        if ss>1:a=cv2.resize(a,(w,ht),interpolation=cv2.INTER_AREA)
        if f:cv2.imwrite(f,a)
        return a
    def close(s):s.b.close();s.p.stop()
