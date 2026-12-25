# 엑스트라 소품: 안경·모자·마스크·가방·시계·우산·일터 물건. 남녀 기본 몸에 맞춰 만들고 뼈에 묶는다 → out/ex/acc.pkl
#   python3 exa.py [이름,이름…]   (이름을 주면 그것만 다시 만든다)
# 재질 p: 30 바탕색, 31 강조색, 32 쇠(강조색 빛깔), 33 어두운 고무·플라스틱, 34 흰 플라스틱·종이, 35 알(비침), 36 반사 띠, 37 화면
# 세밀도 세 벌은 꼭짓점을 따로 두고 한 묶음에 이어 붙였다: lod=[(삼각형 시작, 개수)]*3, vl=[(꼭짓점 시작, 개수)]*3
from exc import *
import ext
UV=ext.uvr
sstep=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1))
sgp=lambda c,n:np.sign(c)*np.abs(c)**(2./n)
class Ctx:
    """성별·옷 두께마다의 잴 거리"""
    def __init__(s,g,top='tee'):
        s.g=g;s.top_=top;s.q=JX[g];H=heads()[0]['hd_'+g];k=np.isin(H['p'][H['F'][:,0]],[10,11]);s.H=Surf(H['V'],H['F'][k]);s.S=dressed(g,top);V=H['V'];p=H['p']
        e=V[(p==12)&(V[:,0]>0)].mean(0);s.ex,s.ey,s.ez=float(e[0]),float(e[1]),float(e[2])
        f=V[(p==10)&(np.abs(V[:,0])>.076)&(V[:,1]>1.58)&(V[:,1]<1.70)];s.eary=float(f[:,1].max());s.earz=float(f[:,2].mean());s.earx=.0765
        s.top=float(V[p==10][:,1].max());s.B=dressed(g,top,hd=False)   # 머리를 뺀 몸(위에서 내려 쏘는 데 쓴다)
        # 팔을 뺀 몸통 겉면
        aw=s.S.W[:,[ID[a+x] for a in('arm','for','atw','ftw','han') for x in 'LR']].sum(1);kf=(aw[s.S.F]<.5).all(1);F=s.S.F[kf];u=np.unique(F);mp=np.full(len(s.S.V),-1);mp[u]=np.arange(len(u));s.T=Surf(s.S.V[u],mp[F],s.S.W[u])
    def front(s,x,y,S=None):
        d=(S or s.T).ray([x,y,.6],[0,0,-1],1.2);return -9. if np.isnan(d[0]) else .6-float(d[0])
    def back(s,x,y,S=None):
        d=(S or s.T).ray([x,y,-.6],[0,0,1],1.2);return 9. if np.isnan(d[0]) else -.6+float(d[0])
    def rad(s,o,d,S=None,far=.6,dflt=.1):
        """안쪽 점 o 에서 d 쪽으로 가장 바깥 겉면까지의 거리"""
        o=np.asarray(o,float);d=nrm(np.asarray(d,float));r=(S or s.T).ray(o+d*far,-d,far);return np.where(np.isnan(r),dflt,far-r)   # 바깥에서 안으로 쏘아 가장 바깥 겉을 잰다
_X={};_I={}
def ctx(g,top='tee'):
    if (g,top) not in _X:_X[(g,top)]=Ctx(g,top)
    return _X[(g,top)]
HEAD=dict(head=1.)
# ================= 머리에 쓰는 것 =================
def dome(c,yF,zF,yB,zB,na,ne,allow,extra=None,emax=90.,sm=2):
    """머리를 덮는 둥근 지붕: 이마 점과 뒤통수 점을 잇는 기운 평면 위쪽. 머리 겉면까지 재서 allow 만큼 띄운다
    돌려줌: 점 함수 fn(u,v) (u 둘레, v 0=테 → 1=꼭대기), 틀(C,e1,e2,n), 반지름 표"""
    C=np.array([0,(yF+yB)/2,(zF+zB)/2]);e1=nrm(np.array([0,yF-yB,zF-zB]));e2=np.array([1.,0,0]);n=np.cross(e1,e2);n=n if n[1]>0 else -n
    NA,NE=48,13;th=np.arange(NA)/NA*2*np.pi;ph=np.linspace(0,np.radians(emax),NE);R=np.zeros((NA,NE))
    for i,t in enumerate(th):
        for j,p in enumerate(ph):
            d=np.cos(p)*(np.cos(t)*e1+np.sin(t)*e2)+np.sin(p)*n;R[i,j]=c.rad(C,d,c.H,.4,.09)[0]
    for _ in range(sm):R=(np.roll(R,1,0)+2*R+np.roll(R,-1,0))/4;R[:,1:-1]=(R[:,:-2]+2*R[:,1:-1]+R[:,2:])/4
    R[:,-1]=R[:,-1].mean() if emax==90 else R[:,-1]
    def rr(u,v):
        a=(u%1)*NA;i0=np.floor(a).astype(int)%NA;fa=a-np.floor(a);b=np.clip(v,0,1)*(NE-1);j0=np.clip(np.floor(b).astype(int),0,NE-2);fb=b-j0
        return (R[i0,j0]*(1-fa)+R[(i0+1)%NA,j0]*fa)*(1-fb)+(R[i0,j0+1]*(1-fa)+R[(i0+1)%NA,j0+1]*fa)*fb
    def fn(u,v,ex=0.):
        v=np.broadcast_to(np.asarray(v,float),np.shape(u));t=u*2*np.pi;p=v*np.radians(emax);d=np.cos(p)[:,None]*(np.cos(t)[:,None]*e1+np.sin(t)[:,None]*e2)+np.sin(p)[:,None]*n;r=rr(u,v)+allow+(extra(u,v) if extra else 0)+ex;return C+d*r[:,None]
    return fn,(C,e1,e2,n),rr
def hatfix(c,fr,rr,allow,emax=90.):
    """모자 속으로 머리카락을 눌러 넣는 차이를 머리카락 조각마다 만든다"""
    C,e1,e2,n=fr;H=heads()[0];out={}
    for k,o in H.items():
        if k[:2]=='hd' or k[-1]!=c.g:continue
        V=o['V'];d=V-C;h=d@n;a=d@e1;b=d@e2;L=np.linalg.norm(d,axis=1);ph=np.arcsin(np.clip(h/np.maximum(L,1e-6),-1,1));u=(np.arctan2(b,a)/(2*np.pi))%1;v=np.clip(ph/np.radians(emax),0,1)
        lim=rr(u,v)+allow-.004;k_=np.clip(h/.012,0,1);s=np.where(L>lim,lim/np.maximum(L,1e-6),1.);out[k]=((C+d*(1-k_+k_*s)[:,None])-V).astype(np.float32)
    return out
def i_cap(c,q):
    """야구 모자"""
    m=Mk();na,ne=((30,7),(18,4),(10,3))[q];fz=c.front(0,1.722,c.H);bz=c.back(0,1.672,c.H)
    ex=lambda u,v:.010*np.exp(-((np.minimum(u,1-u))/.13)**2)*np.sin(np.clip(v,0,1)*np.pi)**.8+.004*np.sin(v*np.pi)   # 앞판이 조금 선다
    fn,fr,rr=dome(c,1.722,fz,1.672,bz,na,ne,.011,ex);P,F,uv=grid(fn,na,ne,cu=True);P,F,uv=weld(P,F,uv);m.add(P,F,uv,30,'capc',HEAD,uvr=UV('capc'))
    # 안쪽 테: 가장자리가 두께 있어 보이게
    if q<2:
        f2=lambda u,v:fn(u,v*.10,-.004*v);P,F,uv=grid(f2,na,1,cu=True,flip=True);m.add(P,F,uv*[1,.05],33,'flat',HEAD,uvr=UV('flat'),ori=False)
    # 챙
    ns,nt=((12,4),(8,2),(4,1))[q];C,e1,e2,n=fr;tm=np.radians(66);tl=np.radians(14)
    def brim(s_,t):
        s=s_*2-1;th=s*tm;u=(th/(2*np.pi))%1;B=fn(u,np.zeros_like(u),-.002);f=nrm(e1*np.cos(tl)-n*np.sin(tl));L=.074*(1-np.abs(s)**2.6)**.55;side=e2*np.sign(s)[:,None]
        return B+(f*L[:,None]+side*(.012*np.abs(s)*(1-np.abs(s)**4))[:,None])*t[:,None]-n*(.010*s*s*t+.004*t*t)[:,None]
    P,F,uv=grid(brim,ns,nt);m.shell(P,F,uv,30,'brim',HEAD,th=.004,uvr=UV('brim'),pp=(31,),ref=C)
    if q==0:
        P,F,uv=lathe([(0,.004),(.006,.003),(.008,0)],8,cap=(False,False));t=fn(np.array([0.]),np.array([1.]))[0];m.add(xf(P,Ro.from_matrix(np.stack([e2,n,e1],1)),t),F,uv,31,'flat',HEAD,uvr=UV('flat'))
    return m,dict(fr=fr,rr=rr,allow=.011)
def i_bean(c,q):
    """털모자(비니): 접은 단이 있다"""
    m=Mk();na,ne=((28,7),(16,4),(10,3))[q];fz=c.front(0,1.706,c.H);bz=c.back(0,1.640,c.H)
    ex=lambda u,v:.006+.012*sstep((v-.55)/.45)*(.6+.4*np.cos((u-.5)*2*np.pi))   # 꼭대기가 살짝 남는다
    fn,fr,rr=dome(c,1.706,fz,1.640,bz,na,ne,.012,ex,sm=4);cf=.30
    P,F,uv=grid(lambda u,v:fn(u,cf*.85+v*(1-cf*.85)),na,ne,cu=True);P,F,uv=weld(P,F,uv);m.add(P,F,uv,30,'knit',HEAD,uvr=UV('knit'))
    nc=(3,2,1)[q];P,F,uv=grid(lambda u,v:fn(u,v*cf,.006+.0025*np.sin(v*np.pi)),na,nc,cu=True);m.add(P,F,uv,30,'rib',HEAD,uvr=UV('rib'))
    P,F,uv=grid(lambda u,v:fn(u,cf,.006*(1-v)),na,1,cu=True);m.add(P,F,uv*[1,.2],30,'rib',HEAD,uvr=UV('rib'),ori=False)
    if q<2:P,F,uv=grid(lambda u,v:fn(u,v*.06,.006*(1-v)-.006*v),na,1,cu=True,flip=True);m.add(P,F,uv*[1,.2],30,'rib',HEAD,uvr=UV('rib'),ori=False)
    return m,dict(fr=fr,rr=rr,allow=.016)
def i_buck(c,q):
    """벙거지: 납작한 윗면, 아래로 처진 챙"""
    m=Mk();na,ne=((28,6),(16,4),(10,2))[q];fz=c.front(0,1.716,c.H);bz=c.back(0,1.676,c.H)
    ex=lambda u,v:.006+.016*np.sin(np.clip(v,0,1)*np.pi*.5)*np.cos(np.clip(v,0,1)*np.pi*.5)*2*.6   # 옆이 서고 위가 납작
    fn,fr,rr=dome(c,1.716,fz,1.676,bz,na,ne,.011,ex,sm=3);C,e1,e2,n=fr;P,F,uv=grid(fn,na,ne,cu=True);P,F,uv=weld(P,F,uv);m.add(P,F,uv,30,'weave',HEAD,uvr=UV('weave'))
    nb=(3,2,1)[q]
    def brim(u,t):
        B=fn(u,np.zeros_like(u));th=u*2*np.pi;o=np.cos(th)[:,None]*e1+np.sin(th)[:,None]*e2;L=.058+.006*np.cos(th);dr=np.radians(38)+.10*np.sin(th*3+1.)
        return B+(o*np.cos(dr)[:,None]-n*np.sin(dr)[:,None])*(L*t)[:,None]-n*(.006*t*t)[:,None]
    P,F,uv=grid(brim,na,nb,cu=True);m.shell(P,F,uv,30,'brim',HEAD,th=.003,uvr=UV('brim'),ref=C)
    return m,dict(fr=fr,rr=rr,allow=.013)
def i_hhat(c,q):
    """안전모: 단단한 껍데기, 가운데 등줄기, 앞 챙"""
    m=Mk();na,ne=((28,7),(16,4),(10,3))[q];fz=c.front(0,1.722,c.H);bz=c.back(0,1.690,c.H)
    def ex(u,v):
        s=np.sin(u*2*np.pi);return .014+.010*np.sin(np.clip(v,0,1)*np.pi*.5)+.006*np.exp(-(s/.16)**2)*sstep(v/.3)
    fn,fr,rr=dome(c,1.722,fz,1.690,bz,na,ne,.012,ex,sm=5);C,e1,e2,n=fr;P,F,uv=grid(fn,na,ne,cu=True);P,F,uv=weld(P,F,uv);m.add(P,F,uv,30,'hard',HEAD,uvr=UV('hard'))
    nb=(2,1,1)[q]
    def brim(u,t):
        B=fn(u,np.zeros_like(u));th=u*2*np.pi;o=np.cos(th)[:,None]*e1+np.sin(th)[:,None]*e2;L=.012+.030*np.clip(np.cos(th),0,1)**1.5
        return B+(o*.96-n*.28)*(L*t)[:,None]
    P,F,uv=grid(brim,na,nb,cu=True);m.shell(P,F,uv,30,'hard',HEAD,th=.004,uvr=UV('hard'),ref=C)
    if q<2:  # 안쪽 머리띠
        P,F,uv=grid(lambda u,v:fn(u,v*.12,-.012-.004*v),na,1,cu=True,flip=True);m.add(P,F,uv*[1,.1],33,'flat',HEAD,uvr=UV('flat'),ori=False)
    return m,dict(fr=fr,rr=rr,allow=.020)
GL=dict(gla=dict(a=.0235,b=.0225,n=2.,rim=.0012,cr=32,la=.16,ct=32,tw=.0016),
        glb=dict(a=.0262,b=.0180,n=5.,rim=.0022,cr=30,la=.16,ct=30,tw=.0024),
        glc=dict(a=.0268,b=.0232,n=3.,rim=.0015,cr=30,la=.16,ct=30,tw=.0020),
        sung=dict(a=.0278,b=.0215,n=3.6,rim=.0026,cr=30,la=.86,ct=30,tw=.0028,flat=.35))
def i_glass(c,q,kind):
    """안경: 테 둘, 코걸이, 다리, 얇은 알"""
    m=Mk();s=GL[kind];ns,np_=((22,5),(12,4),(8,3))[q];cx=c.ex+.0035;cy=c.ey-.003;zl=c.ez+.027;til=np.radians(8)
    t=np.arange(ns)/ns*2*np.pi;a=s['a']*sgp(np.cos(t),s['n']);b=s['b']*sgp(np.sin(t),s['n'])
    if s.get('flat'):b=np.where(b>0,b*(1-s['flat']*.6),b)   # 윗변이 납작한 꼴
    for sg in(1,-1):
        O=np.stack([sg*(cx+a),cy+b*np.cos(til),zl-.004*((cx+a)/(cx+s['a']))**2+b*np.sin(til)],1)
        P,F,uv=sweep(O,circ(s['rim'],np_),up=np.array([0,0,1.]),closed=True);m.add(P,F,uv,s['cr'],'flat',HEAD,uvr=UV('flat'))
        if q<2 or kind=='sung':
            ce=O.mean(0);P=np.concatenate([[ce],O-[0,0,.0006]]);F=[(0,1+i,1+(i+1)%ns)[::sg] for i in range(ns)];uv=np.concatenate([[[.5,.5]],np.stack([.5+a/s['a']*.48*sg,.5+b/s['b']*.48],1)]);m.add(P,F,uv,35,'lens',HEAD,uvr=UV('lens'),ori=False)
    # 코걸이
    nb=(5,3,2)[q];x=np.linspace(-1,1,nb+1)*(cx-s['a']*.93);y0=cy+s['b']*(.45 if kind!='sung' else .62);O=np.stack([x,y0+.003*(1-(x/x[-1])**2),zl-.001+.002*(1-(x/x[-1])**2)],1)
    P,F,uv=sweep(O,circ(s['rim']*(1.0 if kind!='sung' else 1.2),np_ if q<2 else 3),up=np.array([0,0,1.]),caps=False);m.add(P,F,uv,s['cr'],'flat',HEAD,uvr=UV('flat'))
    # 다리: 경첩 → 귀 위 → 귀 뒤로 굽음
    nt=(7,4,2)[q]
    for sg in(1,-1):
        h0=np.array([cx+s['a']+.001,cy+s['b']*.45,zl-.004]);K=np.array([h0,[c.earx-.001,cy+s['b']*.45+.002,zl-.03],[c.earx,c.eary+.0035,c.earz+.012],[c.earx-.001,c.eary-.004,c.earz-.010],[c.earx-.004,c.eary-.022,c.earz-.018]])
        O=resamp(smooth(resamp(K,24),3),nt+1);O[0]=h0;O=O*[sg,1,1];w=np.linspace(1,.75,nt+1)
        P,F,uv=sweep(O,rect(.0042,s['tw']),up=np.array([sg*1.,0,0]),scale=w);m.add(P,F,uv,s['ct'],'flat',HEAD,uvr=UV('flat'))
    return m,{}
def i_mask(c,q):
    """마스크: 얼굴을 재서 덮고 귀에 건다"""
    m=Mk();nu,nv=((12,8),(8,5),(4,3))[q];NA,NY=25,13;am=np.radians(60);ys=np.linspace(c.ey-.012,c.ey-.122,NY);A=np.linspace(-am,am,NA);R=np.zeros((NY,NA));o=lambda y:np.array([0,y,.035])
    for j,y in enumerate(ys):
        for i,a in enumerate(A):R[j,i]=c.rad(o(y),[np.sin(a),0,np.cos(a)],c.H,.3,.08)[0]
    R[-1]=R[-2]*.85;R[-2]=np.maximum(R[-2],R[-3]*.97)   # 아랫단은 턱 밑으로 감긴다
    for _ in range(2):   # 코에서 볼로 팽팽하게: 둘레에서 가장 솟은 값으로 메운 뒤 고르게
        Rm=np.maximum(R,np.maximum(np.roll(R,1,1),np.roll(R,-1,1))*.994);Rm[:,0]=R[:,0];Rm[:,-1]=R[:,-1];R=Rm
    R[1:-1]=np.maximum(R[1:-1],(R[:-2]+R[2:])/2*.99)
    for _ in range(2):R[:,1:-1]=(R[:,:-2]+2*R[:,1:-1]+R[:,2:])/4
    def fn(u,v):
        a=u*(NA-1);i=np.clip(np.floor(a).astype(int),0,NA-2);fa=a-i;b=v*(NY-1);j=np.clip(np.floor(b).astype(int),0,NY-2);fb=b-j
        r=(R[j,i]*(1-fa)+R[j,i+1]*fa)*(1-fb)+(R[j+1,i]*(1-fa)+R[j+1,i+1]*fa)*fb;an=-am+u*2*am;y=ys[0]+(ys[-1]-ys[0])*v
        y=y-.012*np.sin(u*np.pi)*(1-v)*0+.016*(np.abs(u-.5)*2)**2*(v-.45)*-1.   # 옆으로 갈수록 좁아진다
        r=r+.0045+.004*np.sin(v*np.pi)*np.sin(u*np.pi);return np.stack([np.sin(an)*r,y,.035+np.cos(an)*r],1)
    P,F,uv=grid(fn,nu,nv);uv=uv[:,[0,1]]*[1,-1]+[0,1];m.shell(P,F,uv,30,'pleat',HEAD,th=.0015,uvr=UV('pleat'),inner=q<2,ref=[0,c.ey-.05,.03])
    if q<2:   # 귀걸이 끈
        for sg in(0.,1.):
            p0=fn(np.array([sg]),np.array([.12]))[0];p1=fn(np.array([sg]),np.array([.86]))[0];k=1 if sg else -1;ex=k*(c.earx+.004)
            K=np.array([p0,[ex,c.eary+.004,c.earz+.016],[ex-k*.004,c.eary-.006,c.earz-.014],[ex-k*.003,c.eary-.040,c.earz-.016],[ex,c.eary-.056,c.earz+.006],p1]);O=resamp(smooth(resamp(K,30),2),(10,6)[q]);O[0]=p0;O[-1]=p1
            P,F,uv=sweep(O,circ(.0011,(4,3)[q]),caps=False);m.add(P,F,uv,34,'flat',HEAD,uvr=UV('flat'))
    return m,{}
def i_ebud(c,q):
    """귀에 꽂는 이어폰"""
    if q==2:return Mk(),{}
    m=Mk();n=(8,5)[q]
    for k in(1,-1):
        ce=np.array([k*(c.earx+.0035),c.eary-.027,c.earz+.006]);pr=[(0,-.0065),(.0045,-.0045),(.0062,0),(.0045,.0045),(0,.0065)];P,F,uv=lathe(pr,n);P,F,uv=weld(P,F,uv);P=xf(P,E('z',90),None,[1,1,1.15]);m.add(P+ce,F,uv,30,'flat',HEAD,uvr=UV('flat'))
        O=np.array([ce+[k*.003,-.002,.004],ce+[k*.004,-.014,.009],ce+[k*.004,-.027,.012]]);P,F,uv=sweep(O,circ(.0026,(6,4)[q]));m.add(P,F,uv,30,'flat',HEAD,uvr=UV('flat'))
    return m,{}
def i_hph(c,q):
    """귀를 덮는 헤드폰"""
    m=Mk();n=(16,10,6)[q];yc=c.eary-.026;zc=c.earz+.002;x0=c.earx+.008
    for k in(1,-1):
        R=Ro.from_matrix(np.stack([[0,1.,0],[k*1.,0,0],[0,0,-k*1.]],1))   # 돌림 축 y → 옆(x)
        pr=[(.022,0),(.034,.001),(.038,.008),(.035,.014)];P,F,uv=lathe(pr,n);m.add(xf(P*[1,1,1.16],R,[k*x0,yc,zc]),F,uv,33,'sole',HEAD,uvr=UV('sole'))
        pr=[(.035,.014),(.0375,.018),(.036,.028),(.026,.035),(0,.037)];P,F,uv=lathe(pr,n);P,F,uv=weld(P,F,uv);m.add(xf(P*[1,1,1.16],R,[k*x0,yc,zc]),F,uv,30,'flat',HEAD,uvr=UV('flat'))
    # 머리띠: 머리카락 위로 넘어간다
    nb=(14,8,5)[q];A=x0+.026;Bh=c.top+.028-yc;t=np.linspace(np.radians(8),np.radians(172),nb+1);O=np.stack([np.cos(t)*A,yc+np.sin(t)*Bh,zc-.004-np.sin(t)*.012],1)
    P,F,uv=sweep(O,rect(.030,.006) if q<2 else rect(.028,.005),up=rows(O-[0,yc,zc]));m.add(P,F,uv,30,'flat',HEAD,uvr=UV('flat'))
    if q<2:
        t=np.linspace(np.radians(50),np.radians(130),(7,4)[q]);O=np.stack([np.cos(t)*(A-.006),yc+np.sin(t)*(Bh-.007),zc-.004-np.sin(t)*.012],1);P,F,uv=sweep(O,rect(.032,.009),up=rows(O-[0,yc,zc]));m.add(P,F,uv,33,'sole',HEAD,uvr=UV('sole'))
    return m,{}
# ================= 목·몸통 =================
def surfw(c,P,k=6):return c.S.wts(P,k)
def i_scf(c,q):
    """목도리: 목에 감긴 고리가 어깨 위에 얹히고 한쪽 끝이 앞으로 늘어진다"""
    m=Mk();na,nt=((22,10),(14,6),(8,4))[q];nk=c.q[ID['neck']];hd=c.q[ID['head']];NA=36;th=np.arange(NA)/NA*2*np.pi;rr_,rz=.023,.044
    az=lambda y:nk[2]+(y-nk[1])*(hd[2]-nk[2])/(hd[1]-nk[1])-.004;ax=lambda y:np.array([0,y,az(y)]);R=np.zeros(NA);Y=np.zeros(NA);yb=nk[1]-.050
    for i,t in enumerate(th):
        d=np.array([np.sin(t),0,np.cos(t)]);R[i]=max(c.rad(ax(nk[1]+dy),d,c.S,.3,.06)[0] for dy in(-.020,0.,.020))+rr_-.007
    for _ in range(3):R=np.maximum(R,(np.roll(R,1)+np.roll(R,-1))/2);R=(np.roll(R,1)+2*R+np.roll(R,-1))/4
    for i,t in enumerate(th):   # 어깨·옷깃 위에 얹히는 높이
        d=np.array([np.sin(t),0,np.cos(t)]);h=[]
        for dr in(-.012,.012,.03):
            p=ax(yb)+d*(R[i]+dr);r=c.B.ray([p[0],nk[1]+.10,p[2]],[0,-1.,0],.4)[0];h.append(yb-rz if np.isnan(r) else nk[1]+.10-r)
        Y[i]=max(yb,max(h)+rz-.008)
    Y=np.minimum(Y,nk[1]-.022+.035*(1-np.cos(th))/2)        # 턱 아래로
    for _ in range(4):Y=(np.roll(Y,1)+2*Y+np.roll(Y,-1))/4
    ip=lambda A,t:np.interp(t%(2*np.pi),np.r_[th,2*np.pi],np.r_[A,A[0]])
    def fn(u,v):
        t=u*2*np.pi;a=v*2*np.pi;lump=1+.10*np.sin(t*3+.5)+.06*np.sin(t*5+2);gro=1-.22*np.exp(-((np.cos(a)-1)/.25)**2)*np.exp(-(np.sin(a)/.35)**2)   # 겹친 두 줄 사이의 골
        r=ip(R,t)+np.cos(a)*rr_*lump*gro;y=ip(Y,t)+np.sin(a)*rz*lump+.004*np.sin(t*2+1);return np.stack([np.sin(t)*r,y,az(y)+np.cos(t)*r],1)
    P,F,uv=grid(fn,na,nt,cu=True);m.add(P,F,uv,30,'knit',wt(len(P),neck=.45,chest=.55),fx=.6,uvr=UV('knit'))
    nl=(7,4,2)[q];x0=.040;y0=float(ip(Y,np.array([.4]))[0]);ys=np.linspace(y0-.004,y0-.30,nl+1);zs=np.array([max(c.front(x0+d,y,c.S) for d in(-.04,0,.04)) for y in ys])   # 늘어진 끝
    for _ in range(40):zs[1:-1]=np.maximum(zs[1:-1],(zs[:-2]+zs[2:])/2)
    O=np.stack([x0+.010*np.linspace(0,1,nl+1),ys,zs+.010+.012*np.linspace(1,0,nl+1)**2],1);O[0,2]=ax(y0)[2]+float(ip(R,np.array([.4]))[0])+.004
    P,F,uv=sweep(O,rect(.110,.013),up=np.array([0,.25,1.]));uv=np.stack([uv[:,1]*2%1,1-uv[:,0]],1);m.add(P,F,uv,30,'fringe',surfw(c,P),fx=1.,uvr=UV('fringe'))
    return m,{}
def strapw(c,P):
    """끈의 가중치: 가까운 몸통 겉면에서"""
    return c.T.wts(P,8)
def shoulder(c,sg,x0,x1,a0,a1,n,off,piv=None):
    """어깨를 넘어가는 길: 어깨 속 점에서 부채꼴로 빛줄기를 쏘아 옷 겉을 따라간다. a: 0=위, +앞, -뒤 (라디안)"""
    q=c.q;sh=q[ID['armL']];pv=np.array([sg*(x0+x1)/2,sh[1]-.085,sh[2]-.012]) if piv is None else piv;A=np.linspace(a0,a1,n);P=[];Nn=[]
    for i,a in enumerate(A):
        t=i/(n-1);x=sg*(x0+(x1-x0)*sstep(t));o=np.array([x,pv[1],pv[2]]);d=np.array([0,np.cos(a),np.sin(a)]);r=c.rad(o,d,c.T,.5,.12)[0];P.append(o+d*(r+off));Nn.append(d)
    P=np.array(P);return P,np.array(Nn)
def flank(c,sg,p0,p1,n,off):
    """가슴 앞 점에서 옆구리를 돌아 등 쪽 점까지: 세로축 둘레로 돈다"""
    zc=(p0[2]+p1[2])/2;xa=sg*.02;a0=np.arctan2(p0[0]-xa,p0[2]-zc);a1=np.arctan2(p1[0]-xa,p1[2]-zc)
    if sg>0 and a1<a0:a1+=2*np.pi
    if sg<0 and a1>a0:a1-=2*np.pi
    P=[];Nn=[]
    for t in np.linspace(0,1,n):
        a=a0+(a1-a0)*t;y=p0[1]+(p1[1]-p0[1])*t;d=np.array([np.sin(a),0,np.cos(a)]);o=np.array([xa,y,zc]);r=c.rad(o,d,c.T,.5,.15)[0];P.append(o+d*(r+off));Nn.append(d)
    P=np.array(P);P[0]=p0;P[-1]=p1;return P,np.array(Nn)
def backplane(c,y0,y1,xs=(-.07,0,.07)):
    """등에 기대는 판: 등에서 가장 튀어나온 두 곳에 닿는 선. 돌려줌: 아래 점, 위쪽 방향, 바깥 방향"""
    ys=np.linspace(y0,y1,14);z=np.array([min(c.back(x,y) for x in xs) for y in ys]);pts=np.stack([ys,-z],1);h=hull2(pts);best=None
    for i in range(len(h)):
        a,b=h[i],h[(i+1)%len(h)]
        if abs(a[0]-b[0])<.05:continue
        mz=(a[1]+b[1])/2
        if best is None or mz>best[0]:best=(mz,a,b)
    _,a,b=best
    if a[0]>b[0]:a,b=b,a
    up=nrm(np.array([0,b[0]-a[0],-(b[1]-a[1])]));out=np.cross(up,[1.,0,0]);out=out if out[2]<0 else -out;p=np.array([0,a[0],-a[1]]);return p+up*((y0-a[0])/up[1]),up,out
def packbody(W_,H_,D_,n,nu,nv,top=.22,bulge=.012,tmin=.45):
    """가방 몸통: 둥근 네모 단면을 위로 밀고 위쪽은 오므린다. 좌표 (옆, 위, 바깥). 등 쪽(바깥 0)은 납작하다"""
    def fn(u,v):
        a=u*2*np.pi;h=v*H_;tp=np.clip((v-(1-top))/top,0,1);sh=np.sqrt(np.clip(1-tp**2,0,1))*(1-tmin)+tmin;bt=np.clip(v/.10,0,1);sb=.90+.10*np.sqrt(bt)
        x=W_/2*sgp(np.cos(a),n)*(sh*.25+.75)*sb;d=D_/2*(1+sgp(np.sin(a),n))*sh*sb;d=d+bulge*np.clip(np.sin(a),0,1)*np.sin(np.clip(v,0,1)*np.pi)**.7;return np.stack([x,h,d],1)
    P,F,uv=grid(fn,nu,nv,cu=True);c0=len(P);P=np.concatenate([P,[[0,0,D_/2],[0,H_,D_*.42]]]);uv=np.concatenate([uv,[[.5,0],[.5,1]]]);k=nv+1
    F=np.concatenate([F,[((i+1)*k,i*k,c0) for i in range(nu)],[(i*k+nv,(i+1)*k+nv,c0+1) for i in range(nu)]]);return P,F,uv
def pillow(W_,H_,D_,nu,nv,p=4.):
    """볼록한 덧판(주머니·덮개): 좌표 (옆, 위, 바깥)"""
    def fn(u,v):
        s=u*2-1;t=v*2-1;f=(1-np.abs(s)**p)**(1/p)*(1-np.abs(t)**p)**(1/p);return np.stack([s*W_/2,t*H_/2,D_*f**.6],1)
    return grid(fn,nu,nv)
def straps(c,m,org,up,out,xt,xb,Hh,q,pad=.052,off=.008,cls=30):
    """멜빵 둘: 가방 위에서 어깨를 넘어 가슴 앞으로, 다시 옆구리를 돌아 가방 아래로"""
    n1,n2=((12,7),(7,4),(5,3))[q];off=off+(0,.003,.012)[q]   # 거친 단계는 면이 몸을 가로지르므로 더 띄운다
    for sg in(1,-1):
        top=org+up*(Hh-.03)+np.array([sg*xt,0,0])+out*.012;P,Nn=shoulder(c,sg,xt+.03,.118,np.radians(-62),np.radians(118),n1,off);P=np.concatenate([[top],P]);Nn=np.concatenate([[nrm(up-out*.3)],Nn]);P=smooth(P,1)
        Pc,F,uv=sweep(P,rect(pad,.012) if q<2 else rect(pad,.010),up=Nn);m.add(Pc,F,uv,cls,'strap',strapw(c,Pc),fx=1.,uvr=UV('strap'))
        bot=org+up*.06+np.array([sg*xb,0,0])+out*.03;P2,N2=flank(c,sg,P[-1]-Nn[-1]*.003,bot,n2,(.004,.007,.016)[q]);N2[-1]=nrm(N2[-2]+[sg*.5,0,0])
        Pc,F,uv=sweep(P2,rect(.024,.003),up=N2);m.add(Pc,F,uv,33,'strap',strapw(c,Pc),fx=1.,uvr=UV('strap'))
def i_bpk(c,q,big=False):
    """배낭 (big: 배달 보온 가방)"""
    m=Mk();W_,H_,D_=(.285,.41,.125) if not big else (.40,.42,.30);y0=1.385-H_ if not big else 1.40-H_;org,up,out=backplane(c,max(y0,1.0),1.40);org=org+out*.006;nu,nv=((20,7),(12,4),(8,2))[q]
    Rm=np.stack([np.cross(up,out),up,out],1);cw=dict(chest=.75,sp2=.25);anc=org+up*H_*.6
    if not big:
        P,F,uv=packbody(W_,H_,D_,3.2,nu,nv);m.add(xf(P,Rm,org),F,uv,30,'weave',cw,uvr=UV('weave'),anc=anc)
        nu2,nv2=((8,6),(5,4),(2,2))[q];P,F,uv=pillow(.215,.20,.032,nu2,nv2);m.add(xf(P+[0,.13,D_-.004],Rm,org),F,uv,30,'panel',cw,uvr=UV('panel'),anc=anc,ori=False)
        if q<2:
            t=np.linspace(0,np.pi,(8,5)[q]);O=np.stack([np.cos(t)*.035,H_-.012+np.sin(t)*.032,np.full_like(t,D_*.30)],1);P,F,uv=sweep(O,rect(.022,.005),up=np.array([0,0,1.]));m.add(xf(P,Rm,org),F,uv,31,'strap',cw,uvr=UV('strap'),anc=anc)
            P,F,uv=pillow(.03,.20,.022,(2,2)[q],(4,2)[q],3.)   # 옆 주머니
            for sg in(1,-1):m.add(xf(xf(P,E('y',sg*90),[sg*(W_/2-.004),.12,D_*.5]),Rm,org),F,uv,31,'weave',cw,uvr=UV('weave'),anc=anc,ori=False)
        straps(c,m,org,up,out,.055,.125,H_,q)
    else:
        P,F,uv=packbody(W_,H_,D_,9.,nu,nv,top=.06,bulge=.004,tmin=.93);k=sgp(np.sin(uv[:,0]*2*np.pi),1.)   # 네모난 상자: 면마다 그림을 따로
        side=np.abs(np.cos(uv[:,0]*2*np.pi))>.75;u2=np.where(side,(P[:,2]/D_),P[:,0]/W_+.5);uv2=np.stack([np.clip(u2,0,1),np.clip(P[:,1]/H_,0,1)],1);m.add(xf(P,Rm,org),F,uv2,30,'quilt',cw,uvr=UV('quilt'),anc=anc)
        P,F,uv=pillow(W_*.90,D_*.88,.010,(4,2,1)[q],(4,2,1)[q],8.);m.add(xf(xf(P,E('x',-90),[0,H_-.001,D_/2]),Rm,org),F,uv,30,'quilt',cw,uvr=UV('quilt'),anc=anc,ori=False)
        straps(c,m,org,up,out,.075,.16,H_,q,pad=.058)
    return m,dict(org=org,up=up,out=out)
def canon(Hh,start,ax):
    """닫힌 고리를 start 에서 가장 가까운 점부터, ax 좌표가 늘어나는 쪽으로 돌게 맞춘다 (옷이 달라도 꼭짓점 차례가 같도록)"""
    i=int(np.argmin(np.linalg.norm(Hh-start,axis=1)));Hh=np.roll(Hh,-i,0);k=max(2,len(Hh)//12)
    return Hh if Hh[k,ax]>Hh[-k,ax] else np.concatenate([Hh[:1],Hh[:0:-1]])
def planeloop(c,p0,p1,n,off,ymin=.8):
    """두 점을 지나고 그 사이 수평 방향에 수직인 기운 평면으로 몸통을 잘라, 팽팽한 끈이 지나는 볼록한 고리를 만든다"""
    d=p1-p0;h=nrm(np.array([-d[2],0,d[0]]));nn=nrm(np.cross(d,h));P=c.T.cutp(p0,nn);P=P[(P[:,1]>ymin)&(np.abs(P[:,0])<.26)];e1=nrm(d);e2=h;ce=P.mean(0);X=np.stack([(P-ce)@e1,(P-ce)@e2],1);Hh=hull2(X)
    Hh=resamp(Hh,96,closed=True);Hh=smooth(Hh,3,closed=True);Hh=canon(Hh,np.array([(p0-ce)@e1,(p0-ce)@e2]),1);Hh=resamp(Hh,n,closed=True);T=np.roll(Hh,-1,0)-np.roll(Hh,1,0);N2=rows(np.stack([T[:,1],-T[:,0]],1));N2*=np.sign((N2*(Hh-Hh.mean(0))).sum(1,keepdims=True))
    P3=ce+Hh[:,:1]*e1+Hh[:,1:]*e2;N3=N2[:,:1]*e1+N2[:,1:]*e2;return P3+N3*off,N3,nn
def i_xbag(c,q):
    """가로질러 메는 가방: 오른 어깨에서 왼쪽 엉덩이 뒤로"""
    m=Mk();n=(40,22,14)[q];q_=c.q;sh=q_[ID['armR']];hp=q_[ID['thiL']];p0=np.array([sh[0]*.55,sh[1]+.05,sh[2]-.01]);p1=np.array([hp[0]+.045,hp[1]+.035,hp[2]-.085])
    P,Nn,nn=planeloop(c,p0,p1,n,(.003,.005,.013)[q]);Pc,F,uv=sweep(P,rect(.032,.0035),up=Nn,closed=True);uv[:,0]=(uv[:,0]*6)%1.0001;m.add(Pc,F,uv,31,'strap',strapw(c,Pc),fx=1.,uvr=UV('strap'))
    if c.top_=='tee':_I[(c.g,q)]=int(np.argmin(P[:,1]+P[:,2]*.25))   # 가방이 달리는 자리는 얇은 옷에서 정하고 다른 옷에서도 같은 칸을 쓴다
    i0=_I[(c.g,q)];o=nrm((P[i0]-c.q[ID['hips']])*[1,0,1]);tg=np.cross([0,1.,0],o);W_,H_,D_=.215,.150,.062;org=P[i0]+o*.004+np.array([0,-H_+.035,0]);Rm=np.stack([tg,[0,1.,0],o],1);cw=dict(hips=.8,sp1=.2);anc=P[i0]   # 가방은 몸 가운데에서 바깥쪽을 본다
    nu,nv=((16,5),(10,3),(8,2))[q];Pb,F,uv=packbody(W_,H_,D_,4.,nu,nv,top=.12,bulge=.006);m.add(xf(Pb,Rm,org),F,uv,30,'leather',cw,uvr=UV('leather'),anc=anc)
    nu2,nv2=((6,4),(4,2),(2,1))[q];Pb,F,uv=pillow(W_*.94,H_*.56,.012,nu2,nv2);m.add(xf(Pb+[0,H_*.70,D_-.002],Rm,org),F,uv,30,'panel',cw,uvr=UV('panel'),anc=anc,ori=False)
    if q==0:
        Pb,Fb=hull(np.array([[x,y,z] for x in(-.011,.011) for y in(-.008,.008) for z in(0,.006)]));m.add(xf(Pb+[0,H_*.44,D_+.008],Rm,org),Fb,np.full((len(Pb),2),.5),32,'metal',cw,uvr=UV('metal'),anc=anc)
    return m,{}
def i_neck(c,q):
    """목걸이: 가는 줄과 작은 장식"""
    if q==2:return Mk(),{}
    m=Mk();n=(28,14)[q];nk=c.q[ID['neck']];yb=nk[1]-.040;p0=np.array([0,yb,c.back(0,yb,c.S)]);yf=nk[1]-.135;p1=np.array([0,yf,c.front(0,yf,c.S)])
    d=p1-p0;nn=nrm(np.cross(d,[1.,0,0]));P=c.S.cutp(p0,nn);P=P[(np.abs(P[:,0])<.14)&(P[:,1]>yf-.03)&(P[:,1]<yb+.06)];e1=nrm(d);e2=np.array([1.,0,0]);ce=P.mean(0);X=np.stack([(P-ce)@e1,(P-ce)@e2],1);Hh=resamp(canon(smooth(resamp(hull2(X),80,closed=True),2,closed=True),np.array([(p0-ce)@e1,0.]),1),n,closed=True)
    T=np.roll(Hh,-1,0)-np.roll(Hh,1,0);N2=rows(np.stack([T[:,1],-T[:,0]],1));N2*=np.sign((N2*(Hh-Hh.mean(0))).sum(1,keepdims=True));P3=ce+Hh[:,:1]*e1+Hh[:,1:]*e2;N3=N2[:,:1]*e1+N2[:,1:]*e2;P3=P3+N3*.0025
    Pc,F,uv=sweep(P3,circ(.0011,3),closed=True);m.add(Pc,F,uv,32,'metal',c.S.wts(Pc,8),fx=1.,uvr=UV('metal'))
    i0=int(np.argmin(P3[:,1]));Pb,Fb=hull(np.array([[0,.004,0],[.0045,-.003,0],[-.0045,-.003,0],[0,-.010,0],[0,-.003,.003],[0,-.003,-.002]]));Pb=Pb+P3[i0]+[0,-.004,.002];m.add(Pb,Fb,np.full((len(Pb),2),.5),32,'metal',c.S.wts(Pb,8),uvr=UV('metal'),anc=P3[i0])
    return m,{}
def i_lany(c,q):
    """목에 거는 줄과 이름표"""
    m=Mk();nb,nl=((10,9),(6,5),(3,3))[q];nk=c.q[ID['neck']];yn=nk[1]-.045;zc=nk[2]-.004;a=np.linspace(np.radians(72),np.radians(288),nb+1);Pb=[];Nb=[]
    for t in a:
        d=np.array([np.sin(t),0,np.cos(t)]);r=c.rad([0,yn,zc],d,c.S,.3,.07)[0];Pb.append(np.array([0,yn,zc])+d*(r+.003));Nb.append(d)
    Pb=np.array(Pb);Nb=np.array(Nb);ye=yn-.335;clip=np.array([0,ye,max(c.front(0,y,c.S) for y in np.linspace(ye,ye+.06,4))+.006])
    def leg(p0):
        ts=np.linspace(0,1,nl+1);x=p0[0]*(1-ts)**.9;y=p0[1]+(clip[1]-p0[1])*ts;z=np.array([max(c.front(xx+d,yy,c.S) for d in(-.012,0,.012)) for xx,yy in zip(x,y)])+.004;z[0]=p0[2];z[-1]=clip[2]
        for _ in range(60):   # 팽팽하게: 패인 곳은 건너뛴다
            z[1:-1]=np.maximum(z[1:-1],(z[:-2]*(y[1:-1]-y[2:])+z[2:]*(y[:-2]-y[1:-1]))/(y[:-2]-y[2:]))
        return np.stack([x,y,z],1)
    L0=leg(Pb[0]);L1=leg(Pb[-1]);P=np.concatenate([L0[::-1],Pb[1:-1],L1]);Nn=np.concatenate([np.tile([0,.15,1.],(len(L0),1)),Nb[1:-1],np.tile([0,.15,1.],(len(L1),1))])
    Pc,F,uv=sweep(P,rect(.011,.0018),up=Nn,caps=False);uv[:,0]=(uv[:,0]*8)%1.0001;m.add(Pc,F,uv,30,'strap',c.S.wts(Pc,8),fx=1.,uvr=UV('strap'))
    w=c.S.wts(clip[None],8);cz=clip[2]+.002
    if q<2:Pk,Fk=hull(np.array([[x,y,z] for x in(-.006,.006) for y in(-.018,0) for z in(-.002,.003)]));m.add(Pk+clip,Fk,np.full((len(Pk),2),.5),32,'metal',np.repeat(w,len(Pk),0),uvr=UV('metal'),anc=clip)
    W_,H_=.058,.090;y1=ye-.014;Pq=np.array([[-W_/2,y1-H_,cz],[W_/2,y1-H_,cz],[W_/2,y1,cz],[-W_/2,y1,cz]]);uvq=np.array([[0,0],[1,0],[1,1],[0,1.]]);m.add(Pq,[(0,1,2),(0,2,3)],uvq,34,'card',np.repeat(w,4,0),uvr=UV('card'),anc=clip,ori=False)
    m.add(Pq-[0,0,.002],[(0,2,1),(0,3,2)],uvq,34,'flat',np.repeat(w,4,0),uvr=UV('flat'),anc=clip,ori=False)
    return m,{}
def i_wat(c,q):
    """손목시계 (왼 손목)"""
    if q==2:return Mk(),{}
    m=Mk();n=(14,8)[q];s='L';q_=c.q;f=q_[ID['for'+s]];h=q_[ID['han'+s]];ax=nrm(h-f);ce=f+(h-f)*.90;fd,nb=hframe(q_,s);u=nrm(nb-ax*np.dot(nb,ax));v=np.cross(ax,u);t=np.arange(n)/n*2*np.pi;D=np.cos(t)[:,None]*u+np.sin(t)[:,None]*v
    r=np.array([c.rad(ce,d,c.S,.2,.03)[0] for d in D]);r=np.maximum(r,np.median(r)*.85);r=(np.roll(r,1)+2*r+np.roll(r,-1))/4;P=ce+D*(r+.0022)[:,None];w=c.S.wts(ce[None]+u*r[0],8)
    Pc,F,uv=sweep(P,rect(.020,.003),up=D,closed=True);uv[:,0]=(uv[:,0]*3)%1.0001;m.add(Pc,F,uv,30,'strap',np.repeat(w,len(Pc),0),uvr=UV('strap'),anc=ce)
    Rm=np.stack([np.cross(u,ax),u,ax],1);top=ce+u*(r[0]+.003);pr=[(.0185,0),(.0195,.003),(.0185,.0075),(.016,.009)];Pl,F,uv=lathe(pr,(14,8)[q]);m.add(xf(Pl,Rm,top),F,uv,32,'metal',np.repeat(w,len(Pl),0),uvr=UV('metal'),anc=ce)
    k=(12,8)[q];a=np.arange(k)/k*2*np.pi;Pd=np.concatenate([[[0,.0092,0]],np.stack([np.sin(a)*.016,np.full(k,.0092),np.cos(a)*.016],1)]);Fd=[(0,1+i,1+(i+1)%k) for i in range(k)];uvd=np.concatenate([[[.5,.5]],np.stack([.5+np.sin(a)*.46,.5+np.cos(a)*.46],1)]);m.add(xf(Pd,Rm,top),Fd,uvd,34,'dial',np.repeat(w,len(Pd),0),uvr=UV('dial'),anc=ce,ori=False)
    return m,{}
def i_vest(c,q):
    """안전 조끼: 몸통을 재서 두른다. 윗단은 V 목·겨드랑이·뒷목 선을 따라 매끈하게 자른다. 반사 띠는 그림의 A=128"""
    m=Mk();na,nv=((28,10),(18,6),(14,4))[q];y0,y1=1.0,1.385;off=(.010,.013,.024)[q];ya=c.q[ID['armL']][1]-.115;A=(np.arange(na)+.5)/na*2*np.pi
    def ytop(a):
        x=abs(np.sin(a))*.175;t=min(y1,ya+max(0.,(.150-x)/.25))                    # 겨드랑이
        return min(t,1.22+x*2.2) if np.cos(a)>0 else min(t,1.345+x*.3) if x<.07 else t   # 앞 V 목, 뒷목
    YT=np.array([ytop(a) for a in A]);zc=lambda y:(c.front(0,min(y,1.36))+c.back(0,min(y,1.36)))/2;P=np.zeros((na,nv+1,3))
    for j in range(nv+1):
        for i,a in enumerate(A):
            y=y0+(YT[i]-y0)*j/nv;z=zc(y);d=np.array([np.sin(a),0,np.cos(a)]);r=max(c.rad([0,y+dy,z],[np.sin(a+da),0,np.cos(a+da)],c.T,.5,.15)[0] for dy in(-.02,0.,.02) for da in(-.09,0.,.09));P[i,j]=[d[0]*(r+off),y,z+d[2]*(r+off)]   # 둘레의 주머니·깃도 덮게 가장 먼 값
    for j in range(nv+1):   # 둘레로 고르게
        r=np.linalg.norm(P[:,j,[0,2]]-[0,zc(y0)],axis=1);P[:,j]=(np.roll(P[:,j],1,0)+2*P[:,j]+np.roll(P[:,j],-1,0))/4
    V=P.reshape(-1,3);F=[]
    for i in range(na):
        i2=(i+1)%na
        for j in range(nv):a=i*(nv+1)+j;b=i2*(nv+1)+j;F+=[(a,b,a+1),(b,b+1,a+1)]
    F=np.array(F);uv=np.stack([np.clip(.5+V[:,0]/.46,0,1),np.clip((V[:,1]-.98)/.50,0,1)],1)
    m.shell(V,F,uv,30,'vest',c.T.wts(V,8),th=.003,uvr=UV('vest'),fx=1.,inner=q<2,ref=[0,1.2,zc(1.2)])
    n1=(10,6,5)[q]
    for sg in(1,-1):
        Ps,Nn=shoulder(c,sg,.100,.100,np.radians(-98),np.radians(100),n1,off+.002+(0,0,.006)[q]);Pc,F,uv=sweep(Ps,rect(.062,.003),up=Nn);uv=np.stack([np.clip(.5+Pc[:,0]/.46,0,1),np.full(len(Pc),.75)],1);m.add(Pc,F,uv,30,'vest',c.T.wts(Pc,8),fx=1.,uvr=UV('vest'))
    return m,{}
# ================= 손에 드는 것 =================
def hand(c,s='L'):
    """손 틀: 손바닥 가운데, 손가락 방향 fd, 손등 방향 nb, 쥐는 축 ga(왼손이면 위)"""
    fd,nb=hframe(c.q,s);k=1 if s=='L' else -1;return palm(c.q,s),fd,nb,np.cross(fd,nb)*k
def i_phone(c,q,s='L'):
    """전화기: 손바닥에 얹힌다 (왼손 기준, 오른손은 거울상)"""
    m=Mk();pc,fd,nb,ga=hand(c,s);W_,L_,T_=.072,.150,.0085;Rm=np.stack([fd,ga,-nb],1);org=pc+ga*.032+fd*.006+nb*.004;w={'han'+s:1.};r=.010;k=(4,2,1)[q]   # 긴 쪽이 쥐는 축, 화면이 손바닥 바깥쪽
    a=np.linspace(0,np.pi/2,k+1);cs=[(cx*(W_/2-r)+np.cos(t+i*np.pi/2)*r,cy*(L_/2-r)+np.sin(t+i*np.pi/2)*r) for i,(cx,cy) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))) for t in a];O=np.array(cs);n=len(O)
    P=np.concatenate([np.c_[O,np.full(n,T_/2)],np.c_[O,np.full(n,-T_/2)]]);F=[];uvs=np.concatenate([O/[W_,L_]+.5]*2)
    for i in range(n):j=(i+1)%n;F+=[(i,j,n+j),(i,n+j,n+i)]
    m.add(xf(P,Rm,org),F,uvs*0+.5,30,'flat',w,uvr=UV('flat'),anc=pc)
    for z,cls,cell,fl in((T_/2+.0002,37,'screen',0),(-T_/2-.0002,30,'flat',1)):
        Pf=np.concatenate([[[0,0,z]],np.c_[O,np.full(n,z)]]);Ff=[(0,1+i,1+(i+1)%n)[::(-1 if fl else 1)] for i in range(n)];uvf=np.concatenate([[[.5,.5]],O/[W_,L_]+.5]);m.add(xf(Pf,Rm,org),Ff,uvf,cls,cell,w,uvr=UV(cell),anc=pc,ori=False)
    if q<2:Pb,Fb=hull(np.array([[x,y,z] for x in(.008,.030) for y in(.040,.066) for z in(-T_/2-.0018,-T_/2)]));m.add(xf(Pb,Rm,org),Fb,np.full((len(Pb),2),.5),33,'flat',w,uvr=UV('flat'),anc=pc)
    return m,{}
def i_cup(c,q,s='L'):
    """들고 다니는 컵: 종이컵, 띠, 뚜껑"""
    m=Mk();pc,fd,nb,ga=hand(c,s);n=(14,9,6)[q];Rm=np.stack([fd,ga,np.cross(fd,ga)],1);org=pc-nb*.026+fd*.010-ga*.050;w={'han'+s:1.}
    P,F,uv=lathe([(0,0),(.027,0),(.030,.030),(.034,.075),(.0405,.118)],n);P,F,uv=weld(P,F,uv);m.add(xf(P,Rm,org),F,uv,34,'flat',w,uvr=UV('flat'),anc=pc)
    P,F,uv=lathe([(.0312,.030),(.0352,.075)],n);m.add(xf(P*[1.03,1,1.03],Rm,org),F,uv,30,'rib',w,uvr=UV('rib'),anc=pc,ori=False)
    pr=[(.0415,.116),(.043,.119),(.0425,.124),(.036,.127),(.034,.131),(0,.131)] if q<2 else [(.0415,.116),(.043,.124),(0,.131)];P,F,uv=lathe(pr,n);P,F,uv=weld(P,F,uv);uv=np.stack([.5+P[:,0]/.09,.5+P[:,2]/.09],1);m.add(xf(P,Rm,org),F,uv,34,'lid',w,uvr=UV('lid'),anc=pc)
    return m,{}
def i_umbo(c,q,s='L'):
    """펼친 우산: 손잡이를 손에 쥔다. 살 여덟"""
    m=Mk();pc,fd,nb,ga=hand(c,s);w={'han'+s:1.};Rm=np.stack([fd,ga,np.cross(fd,ga)],1);org=pc-nb*.010+fd*.012;nr=8;Rr=.53;dep=.20;top=.70;ks=(6,4,2)[q];T=lambda P:xf(P,Rm,org)
    P,F,uv=lathe([(0,-.075),(.014,-.072),(.0165,-.04),(.015,.03),(.012,.05),(0,.052)],(8,6,4)[q]);P,F,uv=weld(P,F,uv);m.add(T(P),F,uv,33,'sole',w,uvr=UV('sole'),anc=pc)
    P,F,uv=lathe([(.0045,.05),(.0045,top+.002)],(6,4,3)[q]);m.add(T(P),F,uv,32,'metal',w,uvr=UV('metal'),anc=pc,ori=False)
    P,F,uv=lathe([(.006,top-.004),(.004,top+.045),(0,top+.05)],(6,4,3)[q]);P,F,uv=weld(P,F,uv);m.add(T(P),F,uv,33,'flat',w,uvr=UV('flat'),anc=pc)
    rib=lambda t:np.stack([Rr*np.sin(t*1.18)/np.sin(1.18),top-dep*(1-np.cos(t*1.18))/(1-np.cos(1.18))],1)   # 살의 굽은 꼴 (반지름, 높이)
    ts=np.linspace(0,1,ks+1);pr=rib(ts);nc=(2,2,1)[q];V=[];uvs=[];F=[]
    for g in range(nr):
        a0=g/nr*2*np.pi;a1=(g+1)/nr*2*np.pi
        for i in range(ks+1):
            for j in range(nc+1):
                f=j/nc;e0=np.array([np.sin(a0),np.cos(a0)]);e1=np.array([np.sin(a1),np.cos(a1)]);xz=(e0*(1-f)+e1*f)*pr[i,0];sag=.020*np.sin(f*np.pi)*ts[i]**1.5;V.append([xz[0],pr[i,1]-sag,xz[1]]);uvs.append((f,1-ts[i]))
        o=g*(ks+1)*(nc+1)
        for i in range(ks):
            for j in range(nc):a=o+i*(nc+1)+j;b=a+nc+1;F+=[(a,a+1,b),(a+1,b+1,b)]
    V=np.array(V);F=np.array(F);m.shell(T(V),F,np.array(uvs),30,'umb',w,th=.002,uvr=UV('umb'),anc=pc,ref=org)
    if q==0:   # 살과 받침살
        for g in range(nr):
            a=g/nr*2*np.pi;e=np.array([np.sin(a),0,np.cos(a)]);O=np.stack([e[0]*pr[:,0],pr[:,1]-.004,e[2]*pr[:,0]],1);P,F,uv=sweep(O[1:],circ(.0022,3),caps=False);m.add(T(P),F,uv,32,'metal',w,uvr=UV('metal'),anc=pc,ori=False)
            O2=np.array([[e[0]*.012,top-.30,e[2]*.012],[e[0]*pr[ks//2,0],pr[ks//2,1]-.006,e[2]*pr[ks//2,0]]]);P,F,uv=sweep(O2,circ(.0018,3),caps=False);m.add(T(P),F,uv,32,'metal',w,uvr=UV('metal'),anc=pc,ori=False)
    return m,{}
def hangf(c,s):
    """손에 매달리는 것의 틀: 손바닥 가운데에서 세계 축 그대로 (x 옆, y 위, z 앞)"""
    return palm(c.q,s),{'han'+s:1.}
def i_umbc(c,q,s='L'):
    """접은 우산: 굽은 손잡이가 손가락에 걸려 아래로 늘어진다"""
    m=Mk();pc,w=hangf(c,s);n=(8,6,4)[q];L_=.64;r=.022;th=np.linspace(0,np.pi,(8,5,3)[q]);hook=np.stack([0*th,r*np.sin(th),r-r*np.cos(th)],1)
    O=np.concatenate([[[0,-.02,2*r]],hook[::-1],[[0,-.10,0]]])+[0,.012-r,-r];P,F,uv=sweep(O,circ(.0085,(7,5,4)[q]));m.add(P+pc,F,uv,33,'sole',w,uvr=UV('sole'),anc=pc)
    y0=O[-1,1];o=pc+[0,0,-r];pr=[(.006,y0),(.021,y0-.02),(.027,y0-.10),(.022,y0-.34),(.011,y0-L_+.06),(.006,y0-L_+.05)];P,F,uv=lathe(pr,n)
    a=np.arctan2(P[:,0],P[:,2]);f=1+.10*np.cos(a*4+(P[:,1]-y0)*9);P[:,0]*=f;P[:,2]*=f;m.add(P+o,F,uv,30,'umb',w,uvr=UV('umb'),anc=pc)
    P,F,uv=lathe([(.006,y0-L_+.05),(.004,y0-L_),(0,y0-L_-.004)],(6,4,3)[q]);P,F,uv=weld(P,F,uv);m.add(P+o,F,uv,32,'metal',w,uvr=UV('metal'),anc=pc)
    if q<2:P,F,uv=lathe([(.0285,y0-.185),(.0285,y0-.16)],n);m.add(P+o,F,uv,31,'strap',w,uvr=UV('strap'),anc=pc,ori=False)
    return m,{}
def bagbox(W_,H_,D_,n,nu,nv,sag=.0,taper=0.):
    """손가방 몸통: 좌표 (두께 x, 위 y, 길이 z). 위는 열려 있고 바닥은 막혔다. 맨 위가 y=0"""
    def fn(u,v):
        a=u*2*np.pi;k=1-taper*v;x=D_/2*sgp(np.cos(a),n)*(1+sag*np.sin(v*np.pi)*.8)*(.86+.14*(1-v));z=W_/2*sgp(np.sin(a),n)*k*(1+sag*.25*np.sin(v*np.pi));return np.stack([x,-H_*(1-v),z],1)
    P,F,uv=grid(fn,nu,nv,cu=True);c0=len(P);P=np.concatenate([P,[[0,-H_,0]]]);uv=np.concatenate([uv,[[.5,0]]]);k=nv+1;F=np.concatenate([F,[((i+1)*k,i*k,c0) for i in range(nu)]]);return P,F,uv
def uloop(x,y0,zh,n,r=.008):
    """손잡이 끈: 가방 위 두 점에서 손까지 올라오는 U 꼴"""
    t=np.linspace(-1,1,n);z=zh*np.sign(t)*np.abs(t)**1.4;y=y0*np.abs(t)**1.8+r*(1-np.abs(t)**2);return np.stack([x*np.abs(t)**1.2,y,z],1)
def i_tote(c,q,s='R',kind='tote'):
    """손에 든 가방. kind: tote 천 가방, shop 종이 가방, hbag 손잡이 달린 핸드백"""
    m=Mk();pc,w=hangf(c,s);K=dict(tote=(.36,.35,.085,5.,.18,.5,'weave'),shop=(.30,.36,.11,14.,.10,0.,'paper'),hbag=(.255,.165,.092,5.,.095,.15,'leather'))[kind];W_,H_,D_,n,dr,sag,cell=K;nu,nv=((20,5),(12,3),(8,2))[q]
    P,F,uv=bagbox(W_,H_,D_,n,nu,nv,sag*.12,.12 if kind=='hbag' else 0);u2=np.where(np.abs(P[:,0])>D_*.3,P[:,2]/W_+.5,P[:,0]/D_*.3+.5);uv=np.stack([np.clip(u2,0,1),np.clip(1+P[:,1]/H_,0,1)],1);m.add(P+pc+[0,-dr,0],F,uv,30,cell,w,uvr=UV(cell),anc=pc)
    if q<2 and kind!='hbag':   # 열린 윗면 안쪽
        nn=nu;a=np.arange(nn)/nn*2*np.pi;Pt=np.stack([D_/2*sgp(np.cos(a),n)*.86,np.zeros(nn),W_/2*sgp(np.sin(a),n)],1);Pi=np.concatenate([Pt,Pt*[.9,1,.97]-[0,.05,0]]);Fi=[];
        for i in range(nn):j=(i+1)%nn;Fi+=[(i,nn+i,j),(j,nn+i,nn+j)]
        m.add(Pi+pc+[0,-dr,0],Fi,np.full((len(Pi),2),.5),33 if kind=='tote' else 34,'flat',w,uvr=UV('flat'),anc=pc,ori=False)
        ce=len(Pi);Pc_=np.concatenate([Pt*[.9,1,.97]-[0,.05,0],[[0,-.05,0]]]);m.add(Pc_+pc+[0,-dr,0],[((i+1)%nn,i,nn) for i in range(nn)],np.full((nn+1,2),.5),33,'flat',w,uvr=UV('flat'),anc=pc,ori=False)
    nh=(9,5,3)[q]
    if kind=='hbag':
        P,F,uv=pillow(W_*.90,H_*.62,.010,(6,4,2)[q],(4,2,1)[q]);m.add(xf(P,E('y',90),[D_/2*.93,-dr-H_*.34,0])+pc,F,uv,30,'panel',w,uvr=UV('panel'),anc=pc,ori=False)
        nn=(12,8,6)[q];a=np.arange(nn)/nn*2*np.pi;Pt=np.stack([D_/2*sgp(np.cos(a),n)*.86,np.zeros(nn),W_/2*sgp(np.sin(a),n)],1);Pt=np.concatenate([Pt,[[0,.012,0]]]);m.add(Pt+pc+[0,-dr,0],[((i+1)%nn,i,nn) for i in range(nn)],np.full((nn+1,2),.5),30,'flat',w,uvr=UV('flat'),anc=pc,ori=False)
        O=uloop(0,-dr,W_*.30,nh+2);P,F,uv=sweep(O,circ(.0065,(6,4,3)[q]));m.add(P+pc,F,uv,30,'flat',w,uvr=UV('flat'),anc=pc)
        if q==0:
            for z in(-1,1):Pb,Fb=hull(np.array([[x,y,zz] for x in(-.008,.008) for y in(0,.014) for zz in(-.006,.006)]));m.add(Pb+pc+[0,-dr-.002,z*W_*.30],Fb,np.full((len(Pb),2),.5),32,'metal',w,uvr=UV('metal'),anc=pc)
            Pb,Fb=hull(np.array([[x,y,zz] for x in(0,.008) for y in(-.012,.012) for zz in(-.014,.014)]));m.add(Pb+pc+[D_/2+.008,-dr-H_*.60,0],Fb,np.full((len(Pb),2),.5),32,'metal',w,uvr=UV('metal'),anc=pc)
    else:
        for sx in(1,-1):
            O=uloop(sx*D_*.40,-dr,W_*.21,nh+2)
            if kind=='tote':P,F,uv=sweep(O,rect(.003,.024),up=np.array([1.,0,0]));m.add(P+pc,F,uv,31,'strap',w,uvr=UV('strap'),anc=pc)
            else:P,F,uv=sweep(O,circ(.0032,(5,4,3)[q]));m.add(P+pc,F,uv,31,'flat',w,uvr=UV('flat'),anc=pc)
    return m,{}
# ================= 목록과 붙이는 규칙 =================
THICK=['puf','cot','jkt','hod','sut','fld']     # 소매·깃이 두꺼운 윗옷
HANDS=dict(hide=['aim','drive','fight','climb','swim','ragdoll'])   # 손에 든 것은 겨눌 때·운전할 때·싸울 때 감춘다
HANG=dict(hide=HANDS['hide']+['seat'])   # 매달린 것은 앉으면 감춘다(무릎을 뚫는다)
GRIP=dict(ix=(62,70),fg=(68,78),th=(18,25))     # 쥔 손가락 굽힘(도)
R=dict(   # fn, 인자, 규칙
 gla=(i_glass,('gla',),dict(slot='eyes',bone='head',ko='둥근 안경',cols='강조색=쇠테 빛깔, 알 비침 .16')),
 glb=(i_glass,('glb',),dict(slot='eyes',bone='head',ko='네모 뿔테 안경',cols='바탕색=테')),
 glc=(i_glass,('glc',),dict(slot='eyes',bone='head',ko='큰 둥근네모 안경',cols='바탕색=테')),
 sung=(i_glass,('sung',),dict(slot='eyes',bone='head',ko='색안경',cols='바탕색=테와 알, 알 비침 .86',alpha=.86)),
 cap=(i_cap,(),dict(slot='hat',bone='head',ko='야구 모자',hairfix=1,no_acc=['hph'],cols='바탕색=몸통, 강조색=챙 아랫면·단추')),
 bean=(i_bean,(),dict(slot='hat',bone='head',ko='털모자',hairfix=1,no_acc=['hph'],cols='바탕색')),
 buck=(i_buck,(),dict(slot='hat',bone='head',ko='벙거지',hairfix=1,no_acc=['hph'],cols='바탕색')),
 hhat=(i_hhat,(),dict(slot='hat',bone='head',ko='안전모',hairfix=1,no_acc=['hph'],cols='바탕색(노랑·흰색·파랑)')),
 mask=(i_mask,(),dict(slot='face',bone='head',ko='마스크',cols='바탕색(흰색·검정·하늘색), 끈은 흰색',note='입 벌림·웃음 표정은 0.4 배로 줄인다')),
 ebud=(i_ebud,(),dict(slot='ears',bone='head',ko='이어폰',no_acc=['hph'],cols='바탕색(흰색·검정)')),
 hph=(i_hph,(),dict(slot='ears',bone='head',ko='헤드폰',no_acc=['cap','bean','buck','hhat','ebud'],cols='바탕색=껍데기와 머리띠')),
 scf=(i_scf,(),dict(slot='neck',bone='neck+chest',ko='목도리',bulk=1,no_top=['hod'],no_acc=['neck','lany'],cols='바탕색')),
 bpk=(i_bpk,(),dict(slot='back',bone='chest',ko='배낭',bulk=1,no_acc=['dbag','vest'],hide=['drive','ragdoll'],note='등받이 있는 자리에 앉으면 감춘다',cols='바탕색=몸통·멜빵, 강조색=손잡이·옆주머니')),
 dbag=(i_bpk,(True,),dict(slot='back',bone='chest',ko='배달 보온 가방',bulk=1,no_acc=['bpk','vest'],hide=['ragdoll'],note='오토바이에서는 그대로, 차 운전석에서는 감춘다',cols='바탕색=몸통, 강조색=둘레 테. 반사 띠는 고정')),
 xbag=(i_xbag,(),dict(slot='side',bone='hips',ko='가로질러 메는 가방',bulk=1,no_acc=['dbag'],hide=['ragdoll'],cols='바탕색=가방, 강조색=끈')),
 neck=(i_neck,(),dict(slot='chest',bone='chest',ko='목걸이',no_top=THICK+['ttl'],no_acc=['scf','lany','vest'],cols='강조색=금·은')),
 lany=(i_lany,(),dict(slot='chest',bone='chest',ko='사원증 목걸이',bulk=1,no_top=['puf','hod'],no_acc=['scf','neck','vest'],cols='바탕색=줄, 강조색=이름표 머리띠')),
 wat=(i_wat,(),dict(slot='wristL',bone='ftwL',ko='손목시계',no_top=THICK+['lng','ttl'],cols='바탕색=줄, 강조색=쇠 빛깔',note='긴소매에서는 소매에 가려 뺀다')),
 vest=(i_vest,(),dict(slot='torso',bone='chest',ko='안전 조끼',bulk=1,no_top=['puf','cot','sut'],no_acc=['bpk','dbag','xbag','scf','neck','lany'],cols='바탕색=형광 노랑·주황')),
 phone=(i_phone,(),dict(slot='hand',hand='L',mir=1,mode='skin',bone='hanL',ko='전화기',grip=dict(ix=(38,34),fg=(44,40),th=(6,8)),arm=dict(wrist=(.175,1.185,.265),fd=(-.8,.3,.3),nb=(.1,-.6,.8),pole=(.6,-.6,-.5),head=(10,24),note='게임 자세 6 의 손 자리(.17,1.335,.33)보다 낮춰 화면이 얼굴을 보게 했다'),cols='바탕색=몸체',**HANDS)),
 cup=(i_cup,(),dict(slot='hand',hand='L',mir=1,mode='skin',bone='hanL',ko='들고 다니는 컵',grip=dict(ix=(46,48),fg=(50,52),th=(10,14)),arm=dict(wrist=(.215,1.11,.20),fd=(-.15,.12,1.),nb=(1.,0,.1),pole=(.5,-.5,-.7)),cols='바탕색=띠',**HANDS)),
 umbo=(i_umbo,(),dict(slot='hand',hand='L',mir=1,mode='skin',bone='hanL',ko='펼친 우산',grip=GRIP,arm=dict(wrist=(.205,1.30,.25),fd=(-.1,.2,1.),nb=(1.,0,0),pole=(.5,-.7,-.5),note='게임 자세 6 우산: 손바닥이 (.2,1.32,.33) 에 온다'),cols='바탕색=천',no_acc=[],**HANDS)),
 umbc=(i_umbc,(),dict(slot='hand',hand='L',mir=1,mode='hang',bone='hanL',ko='접은 우산',grip=GRIP,cols='바탕색=천, 강조색=묶는 띠',**HANG)),
 tote=(i_tote,('R','tote'),dict(slot='hand',hand='R',mir=1,mode='hang',bone='hanR',ko='천 가방',grip=GRIP,cols='바탕색=천, 강조색=손잡이',**HANG)),
 shop=(i_tote,('R','shop'),dict(slot='hand',hand='R',mir=1,mode='hang',bone='hanR',ko='종이 가방',grip=GRIP,cols='바탕색=종이, 강조색=끈',**HANG)),
 hbag=(i_tote,('R','hbag'),dict(slot='hand',hand='R',mir=1,mode='hang',bone='hanR',ko='핸드백',grip=GRIP,cols='바탕색=가죽, 쇠 장식은 강조색',**HANG)),
)
def cells(o):
    """칸 이름 목록을 지우고 uv 가 이미 칸 안에 있음을 확인"""
    assert o['uv'].min()>=-1e-6 and o['uv'].max()<=1+1e-6;o.pop('c');return o
def build(nm):
    fn,args,rule=R[nm];out={};rule=dict(rule);rule.setdefault('mode','skin');rule.setdefault('hide',['ragdoll'] if rule['slot'] in('eyes',) else []);hf={}
    for g in 'mf':
        c=ctx(g);L=[];info=None
        for q in range(3):
            m,info_=fn(c,q,*args);L.append(m.done());info=info or info_
        o=join(L)
        if rule.get('bulk'):   # 두꺼운 옷(패딩) 위에 맞춘 것과의 차이
            c2=ctx(g,'puf');L2=[fn(c2,q,*args)[0].done() for q in range(3)];o2=join(L2);assert o2['V'].shape==o['V'].shape,(nm,o2['V'].shape,o['V'].shape);o['B']=(o2['V']-o['V']).astype(np.float32)
        if rule.get('hairfix'):hf|=hatfix(c,info['fr'],info['rr'],info['allow'])
        o['g']=g;out[nm+'_'+g]=cells(o)
    o=out[nm+'_m'];rule['tris']=[int(n) for _,n in o['lod']];rule['verts']=[int(n) for _,n in o['vl']];return out,rule,hf
def calib(D):
    """윗옷마다·소품마다: 그 옷 위에 다시 맞춘 자리와 (얇은 옷 + B*세기)의 차이가 가장 작은 세기를 찾는다
    → D['bulk'][윗옷][소품]=세기, D['bulk_err'][윗옷][소품]=남는 어긋남(m, 95%)"""
    tops=['tee','ssh','sht','lng','ttl','fld','jkt','hod','sut','cot','puf'];res={};err={};names=[n for n in D['rules'] if D['rules'][n].get('bulk')]
    for top in tops:
        res[top]={};err[top]={}
        for nm in names:
            fn,args,_=R[nm];S_=[];E_=[]
            for g in 'mf':
                o=D['items'][nm+'_'+g];V=join([fn(ctx(g,top),q,*args)[0].done() for q in range(3)])['V'];o.setdefault('Bt',{})[top]=(V-o['V']).astype(np.float16);d=(V-o['V']).ravel();b_=o['B'].ravel();S_.append(float(d@b_/max(b_@b_,1e-9)))
                E_.append((V-o['V'],o['B']))
            sm=float(np.clip(np.mean(S_),0,1.3));res[top][nm]=round(sm,2);err[top][nm]=round(float(max(np.percentile(np.linalg.norm(d-b_*sm,axis=1),95) for d,b_ in E_)),4)
        print(f"  {top}: "+' '.join(f"{n} {res[top][n]:.2f}({err[top][n]*1000:.0f}mm)" for n in names),flush=True)
    for nm in names:   # 원피스(여자만)
        fn,args,_=R[nm];o=D['items'][nm+'_f'];o['Bt']['drs']=(join([fn(ctx('f','drs'),q,*args)[0].done() for q in range(3)])['V']-o['V']).astype(np.float16)
    res['drs']=dict(res['tee']);D['bulk']=res;D['bulk_err']=err;return res
def mirror(o):
    """왼손용 ↔ 오른손용: x 를 뒤집고 좌우 뼈를 바꾼다"""
    r=dict(o);r['V']=o['V']*[-1,1,1];r['N']=o['N']*[-1,1,1];r['ap']=o['ap']*[-1,1,1];r['F']=o['F'][:,::-1].copy();W=o['W'].copy()
    for i,(n,_) in enumerate(B):
        if n[-1]=='L':j=ID[n[:-1]+'R'];W[:,[i,j]]=o['W'][:,[j,i]]
    r['W']=W
    if 'B' in o:r['B']=o['B']*[-1,1,1]
    if 'Bt' in o:r['Bt']={k:v*np.array([-1,1,1],np.float16) for k,v in o['Bt'].items()}
    return r
def main(only=None):
    p=EX+'acc.pkl';D=pickle.load(open(p,'rb')) if os.path.exists(p) and only else dict(items={},rules={},hair={})
    for nm in(only or R):
        import time;t=time.time();it,rule,hf=build(nm);D['items']|=it;D['rules'][nm]=rule
        if hf:D['hair'][nm]=hf
        print(f"{nm:6s}{rule['ko']:12s} 삼각형 {rule['tris']} 꼭짓점 {rule['verts']} {time.time()-t:.1f}초",flush=True)
    if not only or 'calib' in sys.argv:calib(D)
    D['mats']={30:'바탕색',31:'강조색',32:'쇠(강조색 빛깔)',33:'어두운 고무·플라스틱',34:'흰 플라스틱·종이',35:'알(비침, A=반사)',36:'반사 띠',37:'화면(A=빛)'}
    D['cells']=ext.CELL;D['tex']='acc_tex.npy';D['grip']=GRIP;D['note']='자리 = V + B*옷 두께(0~1) + fat*shape.pkl[fat] + Σ 체형. hang 은 손바닥 자리로만 옮기고 방향은 몸 방향만 따른다'
    pickle.dump(D,open(p,'wb'));T=np.array([D['rules'][k]['tris'] for k in D['rules']]);print('저장',p,os.path.getsize(p)//1024,'KB · 소품',len(D['rules']),'· 삼각형 합',T.sum(0))
if __name__=='__main__':main(sys.argv[1].split(',') if len(sys.argv)>1 else None)
