# 옷 2판 그림 굽기: 층마다 c 그림(R 밝기 비율, GB 법선, A 부위 가림)과 m 그림(R 틈 그늘, G 천 종류, B 높이)을 2048 과 1024 로 만든다
# 쓰기 (hum 폴더에서): python3 exm.py 층,층|all [2048]  →  out/ex/tx2/c층_크기.png, m층_크기.png, maps.pkl
# 색은 굽지 않는다. A: 255 고른 색, 170 흰 천(셔츠·끈·고무 옆창), 85 강조색(넥타이), 0 어두운 고정색(밑창·허리띠·쇠붙이·단추)
import sys,os,pickle,glob
os.chdir(os.path.dirname(os.path.abspath(__file__)))
import exg
from exg import *
ATT=('hem','cuf','neck','waist','leg','open')
def vnz(x,y,seed=0):
    xi=np.floor(x).astype(np.int64);yi=np.floor(y).astype(np.int64);fx=x-xi;fy=y-yi;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy)
    def h(a,b):
        t=(a*374761393+b*668265263+seed*974711)&0xFFFFFFFF;t=((t^(t>>13))*1274126177)&0xFFFFFFFF;return ((t^(t>>16))&0xFFFF)/65535.
    return (h(xi,yi)*(1-fx)+h(xi+1,yi)*fx)*(1-fy)+(h(xi,yi+1)*(1-fx)+h(xi+1,yi+1)*fx)*fy
def fbm(x,y,seed=0,o=3):return sum(vnz(x*2**i,y*2**i,seed+i*13)/2**i for i in range(o))/(2-2**(1-o))
def pdist(x,y,p):
    """점에서 꺾은선까지 거리와 선을 따라 간 길이"""
    d=np.full(len(x),9.);a=np.zeros(len(x));L=0
    for i in range(len(p)-1):
        e=p[i+1]-p[i];l=max(np.hypot(*e),1e-9);t=np.clip(((x-p[i,0])*e[0]+(y-p[i,1])*e[1])/(l*l),0,1);dd=np.hypot(x-p[i,0]-t*e[0],y-p[i,1]-t*e[1]);m=dd<d;d=np.where(m,dd,d);a=np.where(m,L+t*l,a);L+=l
    return d,a
def inside(x,y,p):
    c=np.zeros(len(x),bool)
    for i in range(len(p)):
        a,b=p[i],p[(i+1)%len(p)];c^=((a[1]>y)!=(b[1]>y))&(x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1]+1e-12)+a[0])
    return c
def vatt(pt):
    """꼭짓점 값: 자리 3, 통 5, 가장자리까지 거리 6, 코트 아랫단 1, 띠 좌표 4, 법선 y 1"""
    n=pt.n;x=pt.x;f=np.full(n,9.);d=lambda *k:np.minimum.reduce([x.get('d_'+a,f) for a in k]);N=pt.N if pt.N is not None else vn(pt.V,pt.F)
    return np.concatenate([pt.V,x.get('al',np.tile([1.,0,0,0,0],(n,1))),np.stack([d('hem'),d('cufL','cufR'),d('neck'),d('waist'),d('legL','legR'),d('open')],1),x.get('cx',np.zeros(n))[:,None],x.get('q',np.zeros((n,4))),N[:,1:2]],1).astype(np.float32)
def collect():
    """(층, 본 이름)마다 대표 조각의 부품들을 고른다 (같은 본을 쓰는 남녀·긴팔 짧은팔은 한 번만 굽는다)"""
    C={}
    for f in sorted(glob.glob(OD+'g2/*.pkl')):
        nm=os.path.basename(f)[:-4]
        for pt in pickle.load(open(f,'rb'))['parts']:
            if pt.key=='skin':continue
            for l in np.unique(pt.l):C.setdefault((int(l),pt.key),{}).setdefault(nm,[]).append(pt)
    R={}
    for (l,key),d in sorted(C.items()):
        nm=max(sorted(d),key=lambda k:(sum(int((p.l==l).sum()) for p in d[k]),k[-1]=='m'));R.setdefault(l,[]).append((key,nm,d[nm]))
    return R
_V1=[None]
def v1map(l,n):
    """옛 그림(1024)을 n 으로 키운 것: 밝기 비율, 법선 xy, 가림 단계(0 어두움,1 강조,2 흰,3 고른 색)"""
    if _V1[0] is None:_V1[0]=np.load('out/tx/cloth.npy',mmap_mode='r')
    c=np.asarray(_V1[0][l]).astype(np.float32);up=lambda a:cv2.resize(a,(n,n),interpolation=cv2.INTER_LINEAR);a=c[...,3];K=np.stack([up(((a>=lo)&(a<hi)).astype(np.float32)) for lo,hi in((0,26),(26,115),(115,205),(205,256))]).argmax(0)
    return (up(c[...,0])/255*1.6)**2,up(c[...,1])/255*2-1,up(c[...,2])/255*2-1,K
class Tx:
    """한 본의 그림 점들. 값: x yy z 자리, th r 몸통 각·반지름, sa tha ra 팔(0 어깨→1 손목), sl thl rl 다리(0 엉덩이→1 발목), at aa ll 통 가중치, d[...] 가장자리까지 거리, q 띠 좌표"""
    def __init__(s,A,ix,iy,Mu,Mv,B,key,g,n,l):
        s.P=A[:,:3].astype(np.float64);s.al=A[:,3:8];s.d=dict(zip(ATT,A[:,8:14].T.astype(np.float64)));s.cx=A[:,14];s.q=A[:,15:19].astype(np.float64);s.ny=A[:,19];s.ix=ix;s.iy=iy;s.Mu=Mu;s.Mv=Mv;s.B=B;s.key=key;s.g=g;s.n=n;s.l=l;m=len(A)
        s.H=np.zeros(m);s.T=np.ones(m);s.A=np.full(m,255,np.uint8);s.F=np.zeros(m,np.uint8);s.N1=np.zeros((m,2));s.x=s.P[:,0];s.yy=s.P[:,1];s.z=s.P[:,2];s.um=ix*Mu;s.vm=iy*Mv
        y,th,r,_=B.co('t',s.P);s.th=th;s.r=r;s.at=s.al[:,0];s.aa=s.al[:,1]+s.al[:,2];s.ll=s.al[:,3]+s.al[:,4];s.front=np.cos(th)>0
        k=np.where(s.x>=0,1.,-1.);Pm=s.P*np.stack([k,k*0+1,k*0+1],1);S,t2,r2,_=B.co('aL',Pm);s.sa=S/B.La;s.tha=t2;s.ra=r2;S,t3,r3,_=B.co('lL',Pm);s.sl=S/B.Ll;s.thl=t3;s.rl=r3
        s.ys=B.q[ID['armL']][1];s.one=np.ones(m)
    def ref(s,k,sel=None,d=.006):
        m=s.d[k]<d
        if sel is not None:m&=sel
        return float(np.median(s.yy[m])) if m.any() else float('nan')
    def seam(s,d,w=.0016,dep=.0007,m=1.):
        g=np.exp(-(d/w)**2)*m;s.H+=-dep*g+.4*dep*np.exp(-((np.abs(d)-2.3*w)/(1.3*w))**2)*m;s.T*=1-.2*g
    def stitch(s,d,a,pitch=.0045,w=.0011,h=.00045,lt=.10,m=1.):
        g=np.exp(-(d/w)**2)*m;k=sst(.2,.7,.5+.5*np.cos(2*np.pi*a/pitch));s.H+=h*g*(k-.35);s.T*=1+lt*g*k-.06*g
    def edge(s,d,h=.0008,w=.0013,m=1.):
        """겹친 천의 턱: d>0 쪽이 높다"""
        s.H+=h*sst(-w,w,d)*m;s.T*=1-.16*np.exp(-((d+w)/(1.5*w))**2)*m
    def rib(s,m,a,per=.006,h=.0007,fab='rib'):
        c=np.cos(2*np.pi*a/per);s.H+=h*m*c;s.T*=1-.10*m*(.5-.5*c);s.F=np.where(m>.5,FAB[fab],s.F).astype(np.uint8)
    def grain(s,amp=.00012,sc=.004,tone=.04,sx=1.,sy=1.,seed=1):
        s.H+=amp*(fbm(s.um/sc/sx,s.vm/sc/sy,seed)-.5)*2;s.T*=1+tone*(fbm(s.um/sc/3/sx,s.vm/sc/3/sy,seed+7)-.5)*2
    def folds(s,m,a,per,h,seed=3,wp=.5,lt=.10):
        nz=fbm(s.um/.03,s.vm/.03,seed)-.5;k=(.5+.5*np.cos(2*np.pi*(a/per+wp*nz*2)))**1.5;s.H+=h*m*(k-.4);s.T*=1+lt*m*(k-.45)
    def path(s,pts,front=True,mir=True,seam=False,st=(),edge=0.,**kw):
        """앞(또는 뒤) 몸판에 꺾은선 (x,y) 를 따라 솔기·박음질을 넣는다"""
        p=np.array(pts,float);sel=(s.front==front) if front is not None else np.ones(len(s.x),bool)
        for sg in((1,-1) if mir else (1,)):
            q=p*[sg,1];ii=np.nonzero(sel&(s.x>q[:,0].min()-.02)&(s.x<q[:,0].max()+.02)&(s.yy>q[:,1].min()-.02)&(s.yy<q[:,1].max()+.02))[0]
            if not len(ii):continue
            d,a=pdist(s.x[ii],s.yy[ii],q);D=np.full(len(s.x),9.);Aa=np.zeros(len(s.x));D[ii]=d;Aa[ii]=a
            if seam:s.seam(D)
            for o in st:s.stitch(np.abs(D)-o,Aa,**kw)
    def patch(s,pts,front=True,mir=True,h=.0007,st=(.004,),flap=0.):
        """덧댄 조각(주머니): 안쪽을 조금 높이고 둘레를 박는다"""
        p=np.array(pts,float);sel=(s.front==front)
        for sg in((1,-1) if mir else (1,)):
            q=p*[sg,1];ii=np.nonzero(sel&(s.x>q[:,0].min()-.02)&(s.x<q[:,0].max()+.02)&(s.yy>q[:,1].min()-.02)&(s.yy<q[:,1].max()+.02))[0]
            if not len(ii):continue
            d,a=pdist(s.x[ii],s.yy[ii],np.concatenate([q,q[:1]]));ins=inside(s.x[ii],s.yy[ii],q);sd=np.where(ins,d,-d);D=np.full(len(s.x),-9.);Aa=np.zeros(len(s.x));D[ii]=sd;Aa[ii]=a;s.edge(D,h)
            for o in st:s.stitch(D-o,Aa)
    def dot(s,cx,cy,r,front=True,h=.0008,A=None,fab=None,mir=False):
        for sg in((1,-1) if mir else (1,)):
            d=np.hypot(s.x-cx*sg,s.yy-cy);m=(d<r*1.3)&(s.front==front);k=sst(r*1.15,r*.8,d)*m;s.H+=h*k*(1-.5*sst(r*.5,0,d));s.T*=1-.25*np.exp(-((d-r)/(r*.25))**2)*m
            if A is not None:s.A=np.where(k>.5,A,s.A).astype(np.uint8)
            if fab is not None:s.F=np.where(k>.5,FAB[fab],s.F).astype(np.uint8)
    def old(s,k=.8,nk=.7,lo=.6,hi=1.3,alpha=True,tie=None,fade=False):
        """옛 그림을 밑그림으로 쓴다 (정장의 깃·셔츠·넥타이 자리, 야전 점퍼 주머니)"""
        r,nx,ny,K=v1map(s.l,s.n);i=(s.iy,s.ix);f=sst(.0,.08,s.d['hem']) if fade else 1.;s.T*=1+(np.clip(r[i],lo,hi)**k-1)*f;s.N1=np.stack([nx[i],ny[i]],1)*nk*np.reshape(f,(-1,1) if fade else ())
        if alpha:
            K=K[i].copy()
            if tie is not None:K[(K==1)&~tie]=3
            s.A=np.array([0,85,170,255],np.uint8)[K]
        return K
    def edt(s,mask):
        """mask 인 점까지의 거리 (m)"""
        c=np.ones((s.n,s.n),bool);c[s.iy[mask],s.ix[mask]]=False;return nd.distance_transform_edt(c)[s.iy,s.ix]*(s.Mu+s.Mv)/2
    def topseams(s,side=True,under=True,arm=True,w=.0016):
        tm=sst(.3,.6,s.at)
        if side:s.seam((np.abs(s.th)-np.pi/2)*s.r,w,m=tm)
        if arm:s.seam((s.aa-.5)*.07,w)
        if under:s.seam(wrap(s.tha-np.pi/2)*s.ra,w,m=sst(.5,.8,s.aa))
    def hems(s,o=(.020,.026),cuf=True,hem=True,up=.0003):
        for a in o:
            if hem:s.stitch(s.d['hem']-a,s.th*s.r)
            if cuf:s.stitch(s.d['cuf']-a+.003,s.tha*s.ra)
        if hem:s.edge(o[-1]+.003-s.d['hem'],up)
        if cuf:s.edge(o[-1]-s.d['cuf'],up)
    def armfolds(s,h=.0006):
        """팔꿈치 안쪽 접힘과 겨드랑이에서 퍼지는 당김 주름"""
        s.folds(np.exp(-((s.sa-.5)/.09)**2)*np.clip(np.cos(s.tha),0,1)*sst(.5,.8,s.aa),s.sa*s.B.La+.2*s.tha*s.ra,.022,h,5)
        s.folds(np.exp(-((s.sa-.06)/.10)**2)*np.clip(np.sin(s.tha),0,1)*sst(.3,.6,s.aa),s.tha*s.ra+.5*s.sa*s.B.La,.016,h*.8,6)
    def ribband(s,k,w,a,per=.006,h=.0007,st=True):
        d=s.d[k];s.rib(sst(w,w-.004,d),a,per,h);s.seam(d-w,.0014)
        if st:s.stitch(d-w-.004,a)
    def zipf(s,y0,y1,w=.0035):
        """앞 가운데 지퍼: 쇠 이, 양옆 테이프와 박음질"""
        m=s.front&(s.yy>y0)&(s.yy<y1)&(s.at>.3);d=np.where(m,np.abs(s.x),9.);t=d<w;c=np.cos(2*np.pi*s.yy/.0042);s.H+=np.where(t,.0006*c+.0005,0);s.T*=np.where(t,.9+.25*(.5+.5*c),1);s.A=np.where(t,0,s.A).astype(np.uint8);s.F=np.where(t,FAB['metal'],s.F).astype(np.uint8)
        s.edge(d-w-.006,-.0005,m=m);s.stitch(d-.013,s.yy,m=m);s.seam(d-w-.001,.001,m=m)
    def foot(s):
        """신발 좌표 (그물에서 잰다): fz 뒤꿈치→앞코(m), fx 가운데 줄에서 옆으로(+ 바깥), fy 바닥에서 높이, fL 길이"""
        V=np.concatenate([p.V for p in s.parts]);V=V[V[:,0]>0];X=V[:,[0,2]];c=X.mean(0);ax=np.linalg.svd(X-c,full_matrices=False)[2][0];ax=ax*np.sign(ax[1]);la=np.array([ax[1],-ax[0]]);f=(X-c)@ax;l=(X-c)@la;f0=f.min();L=f.max()-f0
        b=np.clip(((f-f0)/L*24).astype(int),0,23);mid=nd.gaussian_filter1d(np.array([(l[b==i].min()+l[b==i].max())/2 if (b==i).any() else 0 for i in range(24)]),1.5)
        k=np.where(s.x>=0,1.,-1.);Xt=np.stack([s.x*k,s.z],1);s.fz=(Xt-c)@ax-f0;s.fx=(Xt-c)@la-np.interp(s.fz/L*24-.5,np.arange(24),mid);s.y0=float(V[:,1].min());s.fy=s.yy-s.y0;s.fL=float(L)
# ---------- 본마다 꾸미기 ----------
def d_tee(s):
    s.F[:]=FAB['cotton'];s.grain(.00010,.003,.03);s.topseams();s.ribband('neck',.020,s.th*.08,.005,.0005);s.hems();s.armfolds(.0003)
    s.folds(sst(.3,.6,s.at)*np.exp(-((s.yy-(s.ys-.14))/.07)**2)*np.sin(s.th)**2,s.yy+.3*np.abs(s.x),.03,.0004,8)
def d_knit(s):
    s.F[:]=FAB['knit'];s.grain(.00008,.003,.03);s.topseams(w=.0013);s.H+=.00018*np.cos(2*np.pi*s.um/.0045)
    s.ribband('cuf',.055,s.tha*s.ra);s.ribband('hem',.055,s.th*s.r);s.ribband('neck',.022,s.th*.08,.005,.0005);s.armfolds(.0006)
def d_colrib(s):
    s.F[:]=FAB['rib'];al,ac,L,W=s.q.T;s.rib(s.one,al,.0055,.0007);s.seam(ac-.003,.0012);s.seam(ac-W+.003,.0012);s.grain(.0001,.003,.03)
def d_jkt(s):
    s.F[:]=FAB['cotton'];s.grain(.00012,.0035,.04);s.topseams();yh=s.ref('hem',s.front);s.ribband('cuf',.05,s.tha*s.ra);s.ribband('hem',.05,s.th*s.r);s.zipf(yh,1.7)
    s.path([(.085,yh+.215),(.118,yh+.085)],seam=True,st=(.005,));s.path([(-.22,s.ys-.085),(.22,s.ys-.085)],front=False,mir=False,seam=True,st=(.004,));s.path([(.03,s.ys-.07),(.2,s.ys-.085)],seam=True,st=(.004,))
    s.stitch((np.abs(s.th)-np.pi/2)*s.r-.004,s.yy,m=sst(.3,.6,s.at));s.armfolds(.0007)
def d_hod(s):
    s.F[:]=FAB['fleece'];s.grain(.00016,.005,.04);s.topseams();yh=s.ref('hem',s.front);s.ribband('cuf',.055,s.tha*s.ra);s.ribband('hem',.055,s.th*s.r)
    t,m,b=yh+.215,yh+.135,yh+.068;s.patch([(-.085,t),(.085,t),(.14,m),(.14,b),(-.14,b),(-.14,m)],mir=False,h=.0009,st=(.004,.009));s.armfolds(.0007)
def d_hood(s):
    s.F[:]=FAB['fleece'];al,ac,L,W=s.q.T;s.grain(.00016,.005,.04);s.seam(np.minimum(al,L-al),.0016);s.stitch(ac-.012,al);s.stitch(ac-W+.02,al);s.edge(ac-W+.024,-.0004)
def d_cord(s):
    al,ac,L,W=s.q.T;s.F[:]=FAB['cotton'];s.A[:]=170;s.H+=.0005*np.cos(2*np.pi*(al/.004+ac/.003))
def d_inner(s):
    s.F[:]=FAB['cotton'];al,ac,L,W=s.q.T;s.grain(.00008,.003,.02);m=sst(W-.02,W-.016,ac);s.rib(m,al,.005,.0005);s.seam(ac-W+.019,.0012)
def d_metal(s):s.F[:]=FAB['metal'];s.A[:]=0;s.T*=1.15
def d_btn(s):
    u0,v0,u1,v1=RECT[s.key.split(':')[0]]['btn'];u=(s.ix+.5)/s.n;v=1-(s.iy+.5)/s.n;cx,cy=(u0+u1)/2,(v0+v1)/2;x=(u-cx)/((u1-u0)/2);y=(v-cy)/((v1-v0)/2);r=np.hypot(x,y);s.F[:]=FAB['rubber'];s.A[:]=170 if s.key[:3] in('c03','fel') else 0
    s.H+=.0005*sst(.5,.78,r)-.0004*sst(.86,1.,r);s.T*=1.05-.2*sst(.5,.6,r)*sst(.75,.62,r)
    for a,b in((.2,.2),(-.2,.2),(.2,-.2),(-.2,-.2)):k=np.exp(-(np.hypot(x-a,y-b)/.11)**2);s.H-=.0007*k;s.T*=1-.5*k
def d_belt(s):
    al,ac,L,W=s.q.T;s.F[:]=FAB['leather'];s.A[:]=0;s.grain(.00005,.003,.05);e=np.minimum(ac,W-ac);s.stitch(e-.0045,al,pitch=.004,lt=.25);s.H+=.0004*sst(0,.004,e);s.T*=1.1
def d_loop(s):
    al,ac,L,W=s.q.T;s.F[:]=FAB['denim' if s.key[:3]=='c04' else 'wool'];s.grain(.0001,.003,.03);e=np.minimum(al,L-al);s.stitch(e-.002,ac,pitch=.003)
def d_puf(s):
    s.F[:]=FAB['nylon'];s.grain(.00006,.004,.02);yh=s.ref('hem',s.front);am=sst(.4,.6,s.aa);c=np.where(am>.5,s.sa*s.B.La/.062,(s.yy-yh)/.072);f=c-np.floor(c);dl=np.minimum(f,1-f)*.067;al=np.where(am>.5,s.tha*s.ra,s.th*s.r)
    bd=sst(.03,.045,s.d['cuf'])*sst(.03,.045,s.d['hem']);pf=np.sqrt(np.clip(1-(2*f-1)**2,0,1));s.H+=.0045*pf*bd;s.T*=1-.22*np.exp(-(dl/.004)**2)*bd
    s.H+=.0008*np.exp(-(dl/.013)**2)*np.cos(2*np.pi*al/.012+5*fbm(s.um/.02,s.vm/.02,4))*bd;s.stitch(dl,al,pitch=.004,h=.0002,m=bd);s.seam((s.aa-.5)*.07,.0016)
    s.ribband('cuf',.032,s.tha*s.ra,.005,.0006);s.seam(s.d['hem']-.035,.0016);s.stitch(s.d['hem']-.030,s.th*s.r);s.zipf(yh,1.7)
    s.path([(.09,yh+.20),(.12,yh+.08)],seam=True,st=(.004,))
def d_pufcol(s):
    al,ac,L,W=s.q.T;s.F[:]=FAB['nylon'];s.grain(.00006,.004,.02);f=np.clip(ac/W,0,1);s.H+=.003*np.sin(np.pi*np.clip(f*2%1.0001,0,1))**.6;k=np.abs(f-.5)*W;s.stitch(k,al,pitch=.004,h=.0002);s.T*=1-.2*np.exp(-(k/.004)**2)
    z=np.abs(al-L/2)<.0035;c=np.cos(2*np.pi*ac/.0042);s.H+=np.where(z,.0006*c+.0005,0);s.A=np.where(z,0,s.A).astype(np.uint8);s.F=np.where(z,FAB['metal'],s.F).astype(np.uint8)
def d_sht(s):
    s.F[:]=FAB['cotton'];s.grain(.00007,.0025,.025);s.topseams(w=.0013);do=s.d['open'];s.stitch(do-.005,s.yy+s.x);s.stitch(s.d['hem']-.008,s.th*s.r);s.stitch(s.d['neck']-.005,s.th*.08)
    m=s.front&(s.at>.4)&(s.yy<s.ys+.03);d=np.where(m,np.abs(s.x),9.);s.edge(.017-d,.0006);s.stitch(d-.013,s.yy)
    dc=s.d['cuf'];s.seam(dc-.06,.0013);s.stitch(dc-.056,s.tha*s.ra);s.stitch(dc-.006,s.tha*s.ra);s.edge(.06-dc,.0005);s.folds(np.exp(-((dc-.09)/.03)**2),s.tha*s.ra,.018,.0005,9)
    y=s.ys-.045;s.path([(-.23,y),(.23,y)],front=False,mir=False,seam=True,st=(.004,));y=s.ys-.115;s.patch([(.05,y),(.135,y),(.135,y-.085),(.0925,y-.11),(.05,y-.085)],mir=False,h=.0005,st=(.003,));s.armfolds(.0006)
def d_fld(s):
    s.F[:]=FAB['cotton'];s.old(.9,.9);s.grain(.00012,.003,.04);s.stitch(s.d['open']-.006,s.yy+s.x);s.stitch(s.d['cuf']-.02,s.tha*s.ra);s.stitch(s.d['hem']-.02,s.th*s.r);s.topseams();s.armfolds(.0006)
def d_in(s):s.F[:]=FAB['cotton'];s.old(.8,.8);s.grain(.00007,.0025,.02)
def d_cot2(s):
    s.F[:]=FAB['wool'];s.grain(.00009,.0022,.03);k=1. if s.g=='m' else -1.;m=s.front*1.;d=(s.x*k+.035);s.edge(np.where(s.front,d,9.),.0012);s.stitch(np.where(s.front,d-.007,9.),s.yy)
    bk=(~s.front)&(s.yy<.72);s.seam(np.where(bk,np.abs(s.x),9.),.002,.001);s.stitch((s.cx-.955)*.45,s.th*s.r,lt=.05)
    s.patch([(.08,.90),(.17,.905),(.171,.85),(.081,.845)],h=.0007,st=(.004,))
def d_sut(s):
    if s.l==LAY['cot2']:return d_cot2(s)
    s.F[:]=FAB['wool'];tie=s.front&(np.abs(s.x)<.06)&(s.yy>s.ys-.42)&(s.at>.5);K=s.old(.85,.9,tie=tie,fade=True);s.F=np.where(K<3,FAB['cotton'],s.F).astype(np.uint8);s.grain(.00009,.0022,.03);w=(K==3)*1.
    s.T*=np.where(K==1,1+.12*np.cos(2*np.pi*(s.x+s.yy)/.014),1);m=sst(.3,.6,s.at)*w;s.seam(wrap(s.th-np.pi)*s.r,m=m*(s.yy<s.ys+.05));s.seam(wrap(s.tha+np.pi/2)*s.ra,.0013,m=sst(.5,.8,s.aa))
    yh=s.ref('hem',s.front&(np.abs(s.x)>.08));y=yh+.13 if yh==yh else .98;s.patch([(.075,y),(.165,y+.008),(.166,y-.045),(.076,y-.052)],h=.0006,st=(.003,));s.path([(.055,s.ys-.14),(.125,s.ys-.134)],mir=False,seam=True,st=(.004,))
    for i in range(3):
        d=np.hypot((s.sa-.89-.035*i)*s.B.La,wrap(s.tha+2.3)*s.ra);k=sst(.0065,.005,d)*(s.aa>.6);s.H+=.0008*k;s.A=np.where(k>.5,0,s.A).astype(np.uint8);s.T*=1-.2*np.exp(-((d-.006)/.0015)**2)*(s.aa>.6)
    if s.g=='m':
        for y in(yh+.16,yh+.25):s.dot(0.,y,.009,A=0,fab='rubber')
    else:s.stitch(s.d['open']-.005,s.yy+s.x,lt=.04)
    s.armfolds(.0005)
def pants(s,fab,dn):
    s.F[:]=FAB[fab];dw=s.d['waist'];a=s.th*s.r;lm=sst(.3,.6,s.ll);s.yf=s.ref('waist',s.front&(np.abs(s.x)<.06));s.yb=s.ref('waist',~s.front&(np.abs(s.x)<.06));s.lm=lm
    s.seam(dw-.038,.0014);s.edge(.038-dw,.0005)
    if dn:s.stitch(dw-.004,a);s.stitch(dw-.034,a);s.stitch(dw-.042,a)
    s.seam(wrap(s.thl+np.pi/2)*s.rl,m=lm);s.seam(wrap(s.thl-np.pi/2)*s.rl,m=lm);s.seam((np.abs(s.th)-np.pi/2)*s.r,m=(1-lm)*sst(.3,.6,s.at))
    s.path([(0,s.yf-.038),(0,s.yf-.21)],mir=False,seam=True);s.path([(0,s.yb-.038),(0,s.yb-.27)],front=False,mir=False,seam=True,st=(.004,) if dn else ())
    s.path(cr([(-.03,s.yf-.04),(-.03,s.yf-.15),(-.021,s.yf-.175),(0,s.yf-.19)]),mir=False,st=(0.,.006) if dn else (0.,),lt=.10 if dn else .03)
def d_jen(s):
    pants(s,'denim',1);yf,yb,lm=s.yf,s.yb,s.lm;fr=np.cos(s.thl);fd=.22*np.exp(-((s.sl-.22)/.16)**2)*np.clip(fr,0,1)**1.5+.16*np.exp(-((s.sl-.5)/.08)**2)*np.clip(fr,0,1)**2+.13*np.exp(-((s.sl-.08)/.12)**2)*np.clip(-fr,0,1)**1.5
    s.T*=(1+fd*lm)*(1+.07*(fbm(s.um/.0013,s.vm/.03,5)-.5)*2);s.grain(.00013,.0028,.03)
    s.stitch(wrap(s.thl-np.pi/2)*s.rl-.004,s.yy,m=lm);s.stitch(wrap(s.thl-np.pi/2)*s.rl+.004,s.yy,m=lm);s.stitch(wrap(s.thl+np.pi/2)*s.rl+.004,s.yy,m=lm*sst(.3,.2,s.sl))
    sc=cr([(.062,yf-.038),(.082,yf-.085),(.122,yf-.105),(.17,yf-.11)]);s.path(sc,st=(.003,));s.path(sc,seam=True);s.dot(.064,yf-.045,.0035,A=0,fab='metal',mir=True);s.dot(.162,yf-.106,.0035,A=0,fab='metal',mir=True)
    s.path([(-.045,yf-.07),(-.12,yf-.075)],mir=False,st=(0.,));s.dot(0.,yf-.019,.0085,A=0,fab='metal')
    s.path([(.19,yb-.07),(0,yb-.115)],front=False,seam=True,st=(.004,));yt=yb-.135;pk=[(.045,yt),(.152,yt+.006),(.155,yt-.10),(.10,yt-.132),(.043,yt-.10)];s.patch(pk,front=False,h=.0007,st=(.003,.008))
    s.stitch(s.d['leg']-.012,s.thl*s.rl,pitch=.0035);s.edge(.016-s.d['leg'],.0004)
    s.folds(np.exp(-((s.sl-.05)/.07)**2)*np.clip(fr,0,1)*lm,s.yy+.35*np.abs(s.x),.024,.0006,3,lt=.16);s.folds(np.exp(-((s.sl-.5)/.06)**2)*np.clip(-fr,0,1)*lm,s.yy+.4*s.thl*s.rl,.02,.0006,4,lt=.14);s.folds(sst(.84,.96,s.sl)*lm,s.sl*s.B.Ll,.028,.0007,6)
def d_slk(s):
    pants(s,'wool',0);yf,yb,lm=s.yf,s.yb,s.lm;s.grain(.00008,.0022,.03);c=(np.exp(-((wrap(s.thl)*s.rl)/.0035)**2)+np.exp(-((wrap(s.thl-np.pi)*s.rl)/.0035)**2))*lm*sst(.06,.16,s.sl);s.H+=.0009*c;s.T*=1+.06*c
    s.path([(.095,yf-.038),(.172,yf-.20)],seam=True,st=(.005,),lt=.04)
    for o in(0,.009):s.path([(.05,yb-.095-o),(.15,yb-.09-o)],front=False,seam=True)
    s.path([(.10,yb-.038),(.10,yb-.09)],front=False,seam=True);s.edge(.035-s.d['leg'],.0004);s.folds(np.exp(-((s.sl-.52)/.07)**2)*np.clip(-np.cos(s.thl),0,1)*lm,s.sl*s.B.Ll,.03,.0005,4)
def d_shf(s):
    pants(s,'cotton',1);yf,yb=s.yf,s.yb;s.grain(.0001,.003,.03);sc=cr([(.062,yf-.038),(.085,yf-.08),(.125,yf-.095),(.17,yf-.10)]);s.path(sc,seam=True,st=(.004,));yt=yb-.11;s.patch([(.045,yt),(.14,yt+.005),(.142,yt-.085),(.044,yt-.09)],front=False,h=.0006,st=(.003,))
    s.stitch(s.d['leg']-.022,s.thl*s.rl);s.edge(.026-s.d['leg'],.0006);s.dot(0.,yf-.019,.008,A=0,fab='rubber')
def d_ski(s):
    s.F[:]=FAB['cotton'];s.grain(.0001,.003,.03);dw=s.d['waist'];a=s.th*s.r;s.seam(dw-.03,.0014);s.edge(.03-dw,.0005);s.stitch(dw-.026,a);yw=s.ref('waist')
    f=(s.th*22/(2*np.pi))%1;k=np.where(f<.25,f/.25,(1-f)/.75);pm=sst(yw-.05,yw-.11,s.yy);s.H+=.0022*(k-.5)*pm;s.T*=1-.18*pm*np.exp(-((f-.25)/.045)**2);s.stitch(s.d['hem']-.015,a)
def d_lsk(s):
    s.F[:]=FAB['cotton'];s.grain(.00008,.003,.03);dw=s.d['waist'];a=s.th*s.r;s.seam(dw-.035,.0014);s.edge(.035-dw,.0005);f=(s.th*24/(2*np.pi))%1;k=np.where(f<.22,f/.22,(1-f)/.78);pm=sst(1.0,.88,s.yy);s.H+=.0014*(k-.5)*pm;s.T*=1-.12*pm*np.exp(-((f-.22)/.05)**2)
    s.stitch(s.d['hem']-.012,a);s.folds(sst(.9,.6,s.yy),a+.1*s.yy,.045,.0004,7,1.)
def d_drs(s):
    s.F[:]=FAB['cotton'];s.grain(.0001,.003,.03);s.topseams();dn=s.d['neck'];s.seam(dn-.012,.0012);s.stitch(dn-.008,s.th*.1);s.hems((.018,));m=sst(.3,.6,s.at);yw=s.ys-.335
    s.seam(s.yy-yw,m=m);s.stitch(s.yy-yw-.004,s.th*s.r,m=m);s.folds(m*np.exp(-((s.yy-yw+.05)/.05)**2),s.th*s.r,.018,.0006,5);s.folds(m*sst(yw-.1,yw-.45,s.yy),s.th*s.r,.06,.0006,6,1.)
def d_sock(s):
    s.F[:]=FAB['rib'];s.rib(s.one,s.thl*s.rl,.005,.0005);s.seam(s.yy-.185,.0015)
def d_shoe(s):
    kind=s.key[5:];s.foot();L=s.fL;t=s.fz/L;ys=dict(snk=.010,drs=.024,hel=.016)[kind];sole=(s.yy<ys+.004*t**3)|((s.ny>.75)&(s.yy<ys+.008));ds=s.edt(sole) if sole.any() else np.full(len(t),9.);up=~sole;top=up&(s.ny>.45);u=up*1.;bot=sole&(s.ny<-.6);side=sole&~bot
    s.F[sole]=FAB['rubber'];s.A[sole]=0;s.H+=np.where(bot,.001*np.sign(np.cos(2*np.pi*s.fz/.012)*np.cos(2*np.pi*s.fx/.012)),0)
    if kind=='snk':
        s.F[up]=FAB['cotton'];s.grain(.00012,.0025,.04);s.A[side]=170;s.H+=np.where(side,.0005*np.cos(2*np.pi*s.fy/.009),0);s.T*=np.where(side,1-.10*sst(.3,.9,np.cos(2*np.pi*s.fy/.009)),1);s.seam(ds-.0015,.001,m=u);s.stitch(ds-.006,s.fz+s.fx,m=u)
        d=(t-.80)*L+6*s.fx**2;s.seam(d,m=u);s.stitch(d+.004,s.fx,m=u);d=(t-.25)*L+.3*(s.fy-.04);s.seam(d,m=u);s.stitch(d-.004,s.fy,m=u)
        lm=top&(t>.44)&(t<.73);l=lm*1.;s.seam(np.abs(s.fx)-.020,m=l);s.stitch(np.abs(s.fx)-.024,s.fz,m=l);bar=lm&(np.abs(((s.fz/.017)%1)-.5)<.17)&(np.abs(s.fx)<.017);s.H+=bar*.0013;s.A[bar]=170;s.T*=np.where(lm&~bar&(np.abs(s.fx)<.017),.80,1)
        s.H+=.0012*sst(.092,.104,s.fy)*u;s.seam(s.fy-.092,.0012,m=u*(t<.42))
    elif kind=='drs':
        s.F[up]=FAB['leather'];s.grain(.00005,.003,.03);s.H+=np.where(side,.0004*np.cos(2*np.pi*s.fy/.005),0);s.seam(ds-.0012,.0009,m=u);s.stitch(ds-.0035,s.fz+s.fx,pitch=.003,m=u,lt=.14)
        d=(t-.78)*L+5*s.fx**2;s.seam(d,m=u);s.stitch(np.abs(d)-.004,s.fx,m=u);lm=top&(t>.47)&(t<.68);l=lm*1.;s.seam(np.abs(s.fx)-.016,m=l);bar=lm&(np.abs(((s.fz/.014)%1)-.5)<.14)&(np.abs(s.fx)<.014);s.H+=bar*.001;s.A[bar]=0
        d=(t-.42)*L-.8*(s.fy-.04);s.seam(d,m=u*~lm);s.stitch(d-.004,s.fy,m=u*~lm);s.T*=1+.10*np.exp(-((t-.9)/.08)**2)*u
    else:
        s.F[up]=FAB['leather'];s.grain(.00005,.003,.03);s.seam(ds-.0012,.0009,m=u);s.stitch(ds-.0035,s.fz+s.fx,pitch=.003,m=u,lt=.10);d=(t-.36)*L-.5*(s.fy-.05);s.seam(d,m=u);s.stitch(d-.004,s.fy,m=u);s.T*=1+.10*np.exp(-((t-.92)/.07)**2)*u
        d=(t-.62)*L+4*s.fx**2;s.seam(d,m=u*top);s.stitch(d+.004,s.fx,m=u*top)
DES={'c04:tee':d_tee,'fc02:tee':d_tee,'c02:lng':d_knit,'c02:col':d_colrib,'jkt:body':d_jkt,'jkt:col':d_colrib,'hod:body':d_hod,'hod:hood':d_hood,'hod:cord':d_cord,'puf:body':d_puf,'puf:col':d_pufcol,'c03:sht':d_sht,'fel:sht':d_sht,'c05:fld':d_fld,'c05:in':d_in,'fsuit:in':d_in,
 'eleg:sut':d_sut,'fsuit:sut':d_sut,'eleg:slk':d_slk,'c04:jen':d_jen,'fc02:sho':d_shf,'fel:ski':d_ski,'halt:lsk':d_lsk,'tunic:drs':d_drs,'shoe:snk':d_shoe,'shoe:drs':d_shoe,'shoe:hel':d_shoe,'shoe:sock':d_sock}
SUF=dict(btn=d_btn,belt=d_belt,loop=d_loop,metal=d_metal,inner=d_inner)
def des(key):return DES.get(key) or SUF[key.split(':')[1]]
# ---------- 굽기 ----------
def small(c,m,n):
    """절반 크기: 밝기·법선은 넓이 평균, 가림과 천 종류는 가장 많은 값"""
    R=lambda a:cv2.resize(a,(n,n),interpolation=cv2.INTER_AREA);mode=lambda a:(lambda v:v[np.stack([R((a==x).astype(np.float32)) for x in v]).argmax(0)])(np.unique(a))
    return np.dstack([R(c[...,:3]),mode(c[...,3])]),np.dstack([R(m[...,0]),mode(m[...,1]),R(m[...,2])])
def bake(l,items,n=2048):
    nm=[k for k,v in LAY.items() if v==l][0];H=np.zeros((n,n),np.float32);T=np.ones((n,n),np.float32);A=np.full((n,n),255,np.uint8);Fb=np.zeros((n,n),np.uint8);MU=np.full((n,n),.0012,np.float32);MV=MU.copy();N1=np.zeros((n,n,2),np.float32);ok=np.zeros((n,n),bool);info=[]
    for key,pc,parts in sorted(items,key=lambda x:-sum(len(p.F) for p in x[2])):
        g=pc[-1];B,_=bodies(g);tid=np.full((n,n),-1,np.int32);TA=[];TU=[]
        for pt in parts:m=pt.l==l;TA.append(vatt(pt)[pt.F[m]]);TU.append(pt.uv[pt.U[m]]*[n,-n]+[-.5,n-.5])
        TA=np.concatenate(TA);TU=np.concatenate(TU)
        for k,t in enumerate(TU):cv2.fillConvexPoly(tid,np.round(t*16).astype(np.int32),int(k),cv2.LINE_8,4)
        tid[ok]=-1;iy,ix=np.nonzero(tid>=0)
        if not len(iy):continue
        k=tid[iy,ix];t=TU[k];e1=t[:,1]-t[:,0];e2=t[:,2]-t[:,0];d=np.stack([ix,iy],1)-t[:,0];det=e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0];det=np.where(np.abs(det)<1e-9,1e-9,det);b1=(d[:,0]*e2[:,1]-d[:,1]*e2[:,0])/det;b2=(e1[:,0]*d[:,1]-e1[:,1]*d[:,0])/det
        b=np.clip(np.stack([1-b1-b2,b1,b2],1),0,1);b=(b/b.sum(1,keepdims=True)).astype(np.float32);At=np.zeros((len(k),TA.shape[2]),np.float32)
        for c in range(3):At+=TA[k,c]*b[:,c:c+1]
        E1=TA[:,1,:3]-TA[:,0,:3];E2=TA[:,2,:3]-TA[:,0,:3];f1=TU[:,1]-TU[:,0];f2=TU[:,2]-TU[:,0];dt=f1[:,0]*f2[:,1]-f1[:,1]*f2[:,0];gd=np.abs(dt)>.05;dt=dt[gd][:,None]
        Mu=float(np.median(np.linalg.norm((E1[gd]*f2[gd][:,1:2]-E2[gd]*f1[gd][:,1:2])/dt,axis=1)));Mv=float(np.median(np.linalg.norm((-E1[gd]*f2[gd][:,0:1]+E2[gd]*f1[gd][:,0:1])/dt,axis=1)))
        X=Tx(At,ix,iy,Mu,Mv,B,key,g,n,l);X.parts=parts;des(key)(X);H[iy,ix]=X.H;T[iy,ix]=X.T;A[iy,ix]=X.A;Fb[iy,ix]=X.F;MU[iy,ix]=Mu;MV[iy,ix]=Mv;N1[iy,ix]=X.N1;ok[iy,ix]=True;info.append((key,pc,len(iy),round(Mu*1000,2),round(Mv*1000,2)))
    ii=nd.distance_transform_edt(~ok,return_distances=False,return_indices=True);H,T,A,Fb,MU,MV,N1=[a[ii[0],ii[1]] for a in(H,T,A,Fb,MU,MV,N1)]
    Hs=nd.gaussian_filter(H,.7);NG=1.5;nx=-(np.roll(Hs,-1,1)-np.roll(Hs,1,1))/2/MU*NG+N1[...,0];ny=(np.roll(Hs,-1,0)-np.roll(Hs,1,0))/2/MV*NG+N1[...,1];ln=np.sqrt(1+nx*nx+ny*ny);nx/=ln;ny/=ln
    AO=np.clip(1+(Hs-nd.gaussian_filter(Hs,5*n/2048))*260,.70,1.06);R=np.sqrt(np.clip(T*AO,0,2.5))/1.6
    c=np.dstack([R*255,(nx*.5+.5)*255,(ny*.5+.5)*255,A]).clip(0,255).astype(np.uint8);m=np.dstack([np.clip(AO,0,1.27)*200,Fb*25+12,np.clip(.5+H/.012,0,1)*255]).clip(0,255).astype(np.uint8);out={}
    for r in(n,n//2):
        if r<n:c,m=small(c,m,r)
        fc='tx2/c%s_%d.png'%(nm,r);fm='tx2/m%s_%d.png'%(nm,r);cv2.imwrite(OD+fc,c[...,[2,1,0,3]]);cv2.imwrite(OD+fm,m[...,::-1]);out[r]=dict(c=fc,m=fm)
    print(l,nm,'찬 넓이 %.0f%%'%(ok.mean()*100),info,flush=True);return out
def main(a):
    C=collect();names=[k for k in LAY if LAY[k] in C] if a[0]=='all' else a[0].split(',');n=int(a[1]) if len(a)>1 else 2048;f=OD+'tx2/maps.pkl';M=pickle.load(open(f,'rb')) if os.path.exists(f) else {}
    for nm in names:M[LAY[nm]]=bake(LAY[nm],C[LAY[nm]],n);pickle.dump(M,open(f,'wb'))
if __name__=='__main__':main(sys.argv[1:])
