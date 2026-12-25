# 주인공 머리 그림 굽기: 색·결(법선)·거칠기·얇기·가려짐·표정 주름. 얼굴 좌표에서 셈하므로 이음매가 없고 빛이 구워지지 않는다
from herog import *
from scipy.ndimage import distance_transform_edt as edt
def raster(T,uv,A,sz=TXN,eps=.02,out=None):
    """삼각형 T, 자리 uv(0..1), 꼭짓점 값 A[n,k] → 그림 [sz,sz,k], 삼각형 번호(-1 빈 곳)"""
    p=uv[T]*sz-.5;lo=np.floor(p.min(1)-.02).astype(int);hi=np.ceil(p.max(1)+.02).astype(int);w=(hi-lo+1).max(1);id=np.full(sz*sz,-1,np.int32);bc=np.zeros((sz*sz,3),np.float32)
    a,b,c=p[:,0],p[:,1],p[:,2];D=(b[:,1]-c[:,1])*(a[:,0]-c[:,0])+(c[:,0]-b[:,0])*(a[:,1]-c[:,1]);ok=np.abs(D)>1e-12
    for s in(2,3,4,6,8,12,16,24,32,48,64,96,128,256,512):
        k=np.nonzero(ok&(w<=s)&(w>(0 if s==2 else pv)))[0];pv=s
        if not len(k):continue
        gx,gy=np.meshgrid(np.arange(s),np.arange(s));gx,gy=gx.ravel(),gy.ravel();ch=max(1,int(4e6/(s*s)))
        for j in range(0,len(k),ch):
            q=k[j:j+ch];X=lo[q,0][:,None]+gx;Y=lo[q,1][:,None]+gy;l0=((b[q,1]-c[q,1])[:,None]*(X-c[q,0][:,None])+(c[q,0]-b[q,0])[:,None]*(Y-c[q,1][:,None]))/D[q][:,None];l1=((c[q,1]-a[q,1])[:,None]*(X-c[q,0][:,None])+(a[q,0]-c[q,0])[:,None]*(Y-c[q,1][:,None]))/D[q][:,None];l2=1-l0-l1;m=(l0>=-eps)&(l1>=-eps)&(l2>=-eps)&(X>=0)&(Y>=0)&(X<sz)&(Y<sz);r,cc=np.nonzero(m);px=Y[r,cc]*sz+X[r,cc];id[px]=q[r];bc[px]=np.stack([l0[r,cc],l1[r,cc],l2[r,cc]],1)
    m=id>=0;o=np.zeros((sz*sz,A.shape[1]),np.float32);t=T[id[m]];b_=bc[m];o[m]=(A[t]*b_[:,:,None]).sum(1);return o.reshape(sz,sz,-1),id.reshape(sz,sz)
def pad(a,m):
    i=edt(~m,return_distances=False,return_indices=True);return a[i[0],i[1]]
# ----- 잡음 -----
_SRC="""
#include <math.h>
#include <stdint.h>
static inline float h(int x,int y,int z,uint32_t s){uint32_t a=x*374761393u+y*668265263u+z*2147483647u+s*1274126177u;a=(a^(a>>13))*1274126177u;a^=a>>16;return (a&0xffffffu)/8388607.5f-1.f;}
void nz(const float*p,long n,float*o,uint32_t s){for(long i=0;i<n;i++,p+=3){int X=floorf(p[0]),Y=floorf(p[1]),Z=floorf(p[2]);float x=p[0]-X,y=p[1]-Y,z=p[2]-Z;x=x*x*x*(x*(x*6-15)+10);y=y*y*y*(y*(y*6-15)+10);z=z*z*z*(z*(z*6-15)+10);float r=0;for(int a=0;a<2;a++)for(int b=0;b<2;b++)for(int c=0;c<2;c++)r+=h(X+a,Y+b,Z+c,s)*(a?x:1-x)*(b?y:1-y)*(c?z:1-z);o[i]=r;}}
"""
def _lib():
    import ctypes,subprocess;f=CACHE+'nz'+hashlib.md5(_SRC.encode()).hexdigest()[:8]+'.so'
    if not os.path.exists(f):open(f+'.c','w').write(_SRC);subprocess.check_call(['gcc','-O3','-ffast-math','-shared','-fPIC','-o',f,f+'.c','-lm'])
    return ctypes.CDLL(f)
import hashlib,ctypes as _ct;_NZ=_lib()
def noise(X,mm,s=0,oc=1,st=(1,1,1)):
    """3차원 값 잡음. X [n,3] m, mm 는 물결 길이"""
    o=0;a=1;t=0
    for k in range(oc):
        p=np.ascontiguousarray((X*1000/mm/np.asarray(st)+100)*(2**k),np.float32);r=np.empty(len(p),np.float32);_NZ.nz(p.ctypes.data_as(_ct.c_void_p),_ct.c_long(len(p)),r.ctypes.data_as(_ct.c_void_p),_ct.c_uint32(s+k*17+1));o=o+a*r;t+=a;a*=.5
    return o/t
def scatter(V,T,space,rng,mask=None):
    """겉면에 고르게 뿌린 점. space(P)→ 점 사이 거리(mm)"""
    A=np.linalg.norm(np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]),axis=1)/2;C=V[T].mean(1);sp_=space(C)/1000;d=1.6*A/(sp_**2)
    if mask is not None:d=d*mask(C)
    n=rng.poisson(d);t=np.repeat(np.arange(len(T)),n);r=rng.random((len(t),2));f=r.sum(1)>1;r[f]=1-r[f];P=V[T[t,0]]*(1-r.sum(1))[:,None]+V[T[t,1]]*r[:,:1]+V[T[t,2]]*r[:,1:]
    # 너무 가까운 점은 뺀다
    o=rng.permutation(len(P));P=P[o];t=t[o];rad=space(P)/1000*.62;pr=KD(P).query_pairs(float(rad.max()),output_type='ndarray')
    if len(pr):
        dd=np.linalg.norm(P[pr[:,0]]-P[pr[:,1]],axis=1);pr=pr[dd<np.minimum(rad[pr[:,0]],rad[pr[:,1]])];pr=np.sort(pr,1);kill=np.zeros(len(P),bool);kill[pr[:,1]]=1;P,t=P[~kill],t[~kill]
    return P,t
def lipmask(H,X):
    """입술 붉은 살: 1 안쪽. s = 입술을 따라 잰 가로 자리(mm)"""
    P=H.G.P;s=H.sc;L=P[LM['mcL']];R=P[LM['mcR']]
    up=np.array([s.pt('mc',-1,.4,'R'),s.pt('cup',-10,-1.6,'L'),s.pt('cup',-3.6,.9,'L'),s.pt('cup',0,-.2,'L'),s.pt('cup',3.6,.9,'L'),s.pt('cup',10,-1.6,'L'),s.pt('mc',-1,.4,'L')]);lo=np.array([s.pt('mc',-1,-.4,'R'),s.pt('mc',-8,-5.2,'R'),s.pt('lob',-8,1.0,'L'),s.pt('lob',0,-.2,'L'),s.pt('lob',8,1.0,'L'),s.pt('mc',-8,-5.2,'L'),s.pt('mc',-1,-.4,'L')])
    from scipy.interpolate import PchipInterpolator as Pc
    f,g=Pc(up[:,0],up[:,1],extrapolate=True),Pc(lo[:,0],lo[:,1],extrapolate=True);x=np.clip(X[:,0],R[0]+.0005,L[0]-.0005);u,l=f(x),g(x);w=.0007
    m=sm(-w,w*.6,u-X[:,1])*sm(-w,w*.6,X[:,1]-l)*sm(L[0]+.0004,L[0]-.0012,np.abs(X[:,0]))*(X[:,2]>.115);return m,(X[:,1]-l)/np.maximum(u-l,1e-4)
def zone(H,X,p,r,k='LR'):
    o=0
    for q in k:c=H.sc.pt(*p,k=q);d=X-c;r_=np.broadcast_to(np.asarray(r,float),(2,))/1000;o=o+np.exp(-((d[:,0]/r_[0])**2+(d[:,1]/r_[1])**2+(d[:,2]/max(r_)/1.2)**2))
    return np.clip(o,0,1)
TXD=dict(pore=1.,line=1.,red=1.,under=1.,mottle=1.,beard=0.,beard_dots=0.,vein=.6,freck=0.,moles=[],spots=0.,lip=(.93,.60,.57),lip_line=1.,wr_f=1.,wr_g=1.,wr_e=1.,wr_n=1.,wr_c=1.,fine=.4,blush=None,shadow=None,liner=0.,lipcol=None,oil=1.,clip=.14,seed=3)
def bake(H,low,C,log=print):
    """H: Hi, low: 가벼운 모형(dict V,N,uv,F,p). 돌려주는 것: C[2048,2048,4], N[2048,2048,2], W[..,2], M[1024,1024,4]"""
    import time;t0=time.time();K=TXD|C.get('tex',{});rng=np.random.default_rng(K['seed']);age=C.get('age',28);G=H.G;P=G.P;sk=H.kind!=4;Q=H.F[sk];U=H.UF[sk]
    key=np.stack([Q.ravel(),U.ravel()],1);u,ix=np.unique(key,axis=0,return_inverse=True);ix=ix.reshape(-1,4);V=H.V[u[:,0]];uv=H.uv[u[:,1]];N=vnq(H.V,H.F)[u[:,0]];T=np.concatenate([ix[:,[0,1,2]],ix[:,[0,2,3]]]);kd=np.tile(H.kind[sk],2)
    Vn=V.astype(np.float64);A,id=raster(T,uv,np.concatenate([V,N,H.V0[u[:,0]]],1));M=id>=0;X=A[...,:3][M].astype(np.float64);NX=nrm(A[...,3:6][M]);tid=id[M];kt=kd[tid];log('그림 자리',M.sum(),round(time.time()-t0,1))
    # 삼각형마다 자리→공간 기울기
    e1,e2=V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]];f1,f2=uv[T[:,1]]-uv[T[:,0]],uv[T[:,2]]-uv[T[:,0]];dt=f1[:,0]*f2[:,1]-f1[:,1]*f2[:,0];dt=np.where(np.abs(dt)<1e-14,1e-14,dt);Xu=(e1*f2[:,1:]-e2*f1[:,1:])/dt[:,None];Xv=(-e1*f2[:,:1]+e2*f1[:,:1])/dt[:,None]
    x,y,z=X.T;ax=np.abs(x);face=(kt==0);lip,lv=lipmask(H,X);lip=lip*np.where(kt==2,1,1)*(kt!=1)
    Z=lambda p,r,k='LR':zone(H,X,p,r,k)
    ear=gs(np.hypot((y-1.632)/1.25,z-.035),.020)*sm(.066,.072,ax);nose=np.clip(Z(('tip',0,0),(13,12),'L')+Z(('ala',0,0),(8,8))+.7*Z(('nas',0,-16),(9,13),'L'),0,1);cheek=np.clip(Z(('eye',9,-27),(19,14))+.6*Z(('eye',2,-22),(14,9)),0,1);fore=Z(('fore',0,12),(48,24),'L');chin=Z(('chin',0,0),(18,13),'L');peri=np.zeros(len(X));lowlid=np.zeros(len(X));upl=np.zeros(len(X));marg=np.zeros(len(X))
    for k in 'LR':
        uu,l=EDG[k];sg=1 if k=='L' else -1;r3=H.S[:][:0] if 0 else P[RING[k][3]];r2=P[RING[k][2]];d3=KD(np.concatenate([a_+(b_-a_)*t for t in np.linspace(0,1,6)[:-1] for a_,b_ in [(r3,np.roll(r3,-1,0))]])).query(X)[0];mid=np.interp(x*sg,r3[l][:,0]*sg,r3[l][:,1]);ab=y>np.interp(x*sg,r3[uu][:,0]*sg,(r3[uu][:,1]+np.interp(r3[uu][:,0]*sg,r3[l][:,0]*sg,r3[l][:,1]))/2);sd=(x*sg>0);peri=np.maximum(peri,gs(d3,.0085)*sd);lowlid=np.maximum(lowlid,gs(d3-.004,.0042)*sd*~ab);upl=np.maximum(upl,gs(d3-.002,.0050)*sd*ab);rd=KD(np.concatenate([P[RING[k][q]]*(1-t)+P[RING[k][q+1]]*t for q in(0,1,2) for t in np.linspace(0,1,6)])).query(X)[0];marg=np.maximum(marg,sm(.0010,.0003,rd)*sd)
    front=sm(.02,.07,z);neck=sm(1.545,1.520,y)*(1-chin)
    # 수염 자리: 코밑, 턱, 턱선
    bz=np.clip(1.15*Z(('sub',6,-5),(12,5))+Z(('chin',0,0),(24,15),'L')+.9*Z(('mc',9,-14),(14,16))+.75*Z(('mc',30,-12),(17,15))+.55*Z(('mc',42,8),(9,22)),0,1)*(1-lip)*sm(1.500,1.522,y);bz=bz*(1-.55*Z(('mc',4,3),(5,6)))
    log('자리 나눔',round(time.time()-t0,1))
    # ----- 높이 (mm) -----
    tv=Vn;TT=T[(kd==0)|(kd==1)]
    def spc(C_):
        a=1.05-.42*np.clip(zone(H,C_,('tip',0,0),(14,14),'L')+.55*zone(H,C_,('eye',2,-24),(16,12)),0,1)+.10*sm(1.54,1.50,C_[:,1]);return a*(1+.5*sm(.04,.0,C_[:,2]))
    pp,_=scatter(tv,TT,spc,rng,lambda C_:(C_[:,2]>-.01)*1.);d,i=KD(pp).query(X,k=2,workers=2);log('모공',len(pp),round(time.time()-t0,1))
    pr=rng.uniform(.085,.17,len(pp))*(1+.5*zone(H,pp,('tip',0,0),(13,13),'L')+.35*zone(H,pp,('eye',4,-24),(15,12)));pdp=rng.uniform(.4,1.3,len(pp));dm=d*1000;pz=(.022+.055*nose+.050*cheek+.020*fore+.022*chin)*front*(1-lip)*(1-.85*upl)*(1-.75*lowlid)*(1-.6*neck)*K['pore']*1.3
    pit=np.zeros(len(X))
    for j in(0,1):pit+=pdp[i[:,j]]*np.exp(-(dm[:,j]/pr[i[:,j]])**2)
    h=-pz*pit*1.15
    # 모공 사이를 잇는 잔금: 첫째와 둘째 점의 거리 차이가 작은 곳
    edge=np.exp(-((dm[:,1]-dm[:,0])/.10)**2);h-=edge*(.010+.010*cheek+.012*neck+.010*fore)*front*(1-lip)*K['line']
    if 1:
        lid=np.clip(upl+lowlid,0,1);p2,_=scatter(tv,TT,lambda C_:np.full(len(C_),.62),rng,lambda C_:(np.abs(np.abs(C_[:,0])-.031)<.024)*(np.abs(C_[:,1]-1.648)<.019)*(C_[:,2]>.10)*1.);d2,_i=KD(p2*[.55,1.5,1]).query(X*[.55,1.5,1],k=2,workers=2);h-=np.exp(-((d2[:,1]-d2[:,0])*1000/.09)**2)*.020*lid*K['line']
    h+=.016*noise(X,.55,1,2)*front+.030*noise(X,2.4,2,2)+.050*noise(X,7,3,2)*(1-lip)
    # 나이 잔주름: 이마 가로, 눈 밑, 목
    wv=noise(X,16,5,2,(3,1,3));h-=K['fine']*.045*np.maximum(0,np.sin((y*1000+wv*3.)*2*np.pi/3.6))**6*fore*(.5+.5*noise(X,9,6));h-=K['fine']*.05*np.maximum(0,np.sin((y*1000+wv*4)*2*np.pi/4.8))**8*neck;h-=K['fine']*.03*np.maximum(0,np.sin((y*1000*1.0+ax*1000*.35+wv*1.4)*2*np.pi/1.7))**4*lowlid
    # 입술 세로 주름
    s_=x*1000;wl=noise(X,3.0,8,2)*1.1;ph=(s_*(1-.22*np.clip(np.abs(lv-.52)*2,0,1))+wl)/1.15;r1=np.abs((ph%1)-.5)*2;r2_=np.abs(((ph*2.1+.3+wl*.4)%1)-.5)*2;amp=.55+.45*noise(X,2.2,9);h-=lip*K['lip_line']*(.060*np.exp(-(r1/.30)**2)*amp+.026*np.exp(-(r2_/.35)**2));h+=lip*.02*noise(X,.7,10,2)
    # 수염 뿌리
    dots=np.zeros(len(X))
    if K['beard'] or K['beard_dots']:
        bp,_=scatter(tv,TT,lambda C_:np.full(len(C_),1.05),rng,lambda C_:(C_[:,1]<1.60)*(C_[:,1]>1.49)*(C_[:,2]>.03)*1.);d,i=KD(bp).query(X,k=1,workers=2);br=rng.uniform(.07,.115,len(bp));bw=rng.uniform(.3,1,len(bp));keep=rng.random(len(bp))<np.clip(np.interp(np.arange(len(bp)),np.arange(len(bp)),np.ones(len(bp))),0,1);dots=np.exp(-(d*1000/br[i])**2)*bw[i]*keep[i]*sm(.25,.65,bz+.15*noise(X,4,30));h+=.018*dots*sm(.2,.6,bz)
    h=h*np.where(kt==2,.25,1)*(1-marg*.9)
    # ----- 표정 주름 (따로) -----
    F_=H.sc;hw=np.zeros(len(X));wz=np.zeros((len(X),4))
    def wl_(ps,w,a,k,g,tap=(.3,.3),up=.35):
        nonlocal hw
        for q in k:
            c=F_.curve(ps,q);nb=np.nonzero(((X>c.min(0)-.009)&(X<c.max(0)+.009)).all(1))[0];d,t,ad=F_.field(c,X[nb],NX[nb]);d=d*1000;a_=np.abs(d)+noise(X[nb],5,40)*.15*w;e=sm(0,tap[0],t)*sm(0,tap[1],1-t)*np.exp(-(np.maximum(ad*1000-np.abs(d),0)/w)**2);v=e*(-a*np.exp(-(a_/w)**2)+up*a*(np.exp(-((np.abs(d)-2.1*w)/(1.2*w))**2)));hw[nb]+=v
    o_=age/60
    for yy,wd,a in((8,27,.8),(15,36,1.),(23,38,1.),(31,34,.75)):wl_([('fore',-wd,yy-3),('fore',-wd*.55,yy+1.6),('fore',-wd*.15,yy-.4),('fore',wd*.2,yy-.2),('fore',wd*.6,yy+1.5),('fore',wd,yy-3.4)],.75,.30*a*K['wr_f']*(.7+o_),'L',0)
    wl_([('gla',4.6,-6),('gla',4.4,0),('gla',5.6,7),('gla',8,12)],.8,.42*K['wr_g'],'LR',1);wl_([('gla',-6,-9.5),('gla',0,-8.2),('gla',6,-9.5)],.7,.25*K['wr_g'],'L',1);wl_([('nas',4,-3),('nas',7.5,-7),('nas',9,-13)],.6,.20*K['wr_g'],'LR',1)
    for a,b,L_,m in((3,4.5,13,.8),(4,1.5,16,1),(4,-2,16,1),(2,-5.5,14,.8)):wl_([('out',a,b),('out',a+L_*.5,b*1.5+.3),('out',a+L_,b*2.4)],.55,.24*K['wr_e']*m*(.7+o_),'LR',2,(.15,.6))
    wl_([('in',4,-5.8),('in',11,-8.4),('in',19,-8.6),('in',26,-5.4)],.55,.22*K['wr_e'],'LR',2);wl_([('ala',2.0,5.5),('ala',5.8,1.5),('ala',10.5,-7),('mc',8.5,5.5),('mc',9.5,-3)],1.1,.50*K['wr_n'],'LR',2,(.08,.5),.5)
    cp=chin*(1-lip)*sm(1.560,1.553,y);hw+=.16*K['wr_c']*cp*noise(X,2.6,50,2);log('높이',round(time.time()-t0,1))
    def grad(hh):
        B=np.zeros((TXN,TXN),np.float32);B[M]=hh;B=pad(B,M);return (B[:, np.r_[1:TXN,TXN-1]]-B[:,np.r_[0,0:TXN-1]])[M]*TXN/2/1000,(B[np.r_[1:TXN,TXN-1]]-B[np.r_[0,0:TXN-1]])[M]*TXN/2/1000
    a,b=Xu[tid],Xv[tid];gg=np.stack([(a*a).sum(1),(a*b).sum(1),(b*b).sum(1)],1);dd=gg[:,0]*gg[:,2]-gg[:,1]**2+1e-30
    def per(hh):hu,hv=grad(hh);c1=(gg[:,2]*hu-gg[:,1]*hv)/dd;c2=(gg[:,0]*hv-gg[:,1]*hu)/dd;return nrm(NX-c1[:,None]*a-c2[:,None]*b)
    n0=per(h);n1=per(h*.9+hw)
    # 가벼운 모형의 법선·접선 틀로 옮긴다 (three.js 가 화면 기울기로 만드는 틀과 같은 식)
    lf=low['F'][~np.isin(low['p'][low['F'][:,0]],[11,12,13,14,15,16])];LA,li=raster(lf,low['uv'],low['N'],eps=.05);Lm=li>=0;LA=pad(LA,Lm);li=pad(li,Lm);NL=nrm(LA[M].astype(np.float64));q=lf[li[M]];e1,e2=low['V'][q[:,1]]-low['V'][q[:,0]],low['V'][q[:,2]]-low['V'][q[:,0]];f1,f2=low['uv'][q[:,1]]-low['uv'][q[:,0]],low['uv'][q[:,2]]-low['uv'][q[:,0]]
    dt=f1[:,0]*f2[:,1]-f1[:,1]*f2[:,0];c1,c2=np.cross(e2,NL),np.cross(NL,e1);Tn=(c1*f1[:,:1]+c2*f2[:,:1]);Bn=(c1*f1[:,1:]+c2*f2[:,1:]);sg=np.sign((np.cross(e1,e2)*NL).sum(1))[:,None];Tn*=sg;Bn*=sg;sc=1/np.sqrt(np.maximum(np.maximum((Tn**2).sum(1),(Bn**2).sum(1)),1e-30));Tn*=sc[:,None];Bn*=sc[:,None]
    def tan(n):
        A3=np.stack([Tn,Bn,NL],2);dt_=np.abs(np.linalg.det(A3))<1e-3;A3[dt_]=np.eye(3);r=np.linalg.solve(A3,n[...,None])[...,0];r[dt_]=[0,0,1];r[:,2]=np.maximum(r[:,2],.05);r=nrm(r);return r[:,:2]
    n0,n1=tan(n0),tan(n1);log('법선',round(time.time()-t0,1))
    # ----- 색: 기준 살색에 대한 비율 -----
    R_=np.ones((len(X),3));mul=lambda m,c:R_.__imul__(1+np.clip(m,0,1)[:,None]*(np.asarray(c)-1))
    rk=K['red'];mul(fore*.6,(1.02,1.015,.985));mul(cheek*rk*(.75+.5*noise(X,6,60,2)),(1.03,.865,.835));mul(nose*rk*(.8+.3*noise(X,4,61,2)),(1.02,.84,.80));mul(ear*rk,(1.02,.74,.68));mul(chin*rk*.6,(1.01,.90,.87));mul(Z(('ala',1.5,-1),(4,6))*rk*.35,(.97,.78,.74))
    mul(upl*.8*K['under'],(.93,.84,.80));mul(lowlid*K['under'],(.90,.815,.80));mul(Z(('in',1,-3),(5,7))*.7*K['under'],(.86,.76,.76));mul(neck*.5,(.97,.96,.94));mul(Z(('mc',5,-3),(5,5))*.4,(.95,.88,.86))
    for k in 'LR':mul(marg*gs(np.linalg.norm(X-F_.A['in'+k],axis=1),.0042),(.97,.80,.77))   # 눈구석 살
    ml=noise(X,14,70,3)*.55+noise(X,3.2,71,2)*.35+noise(X,.9,72,2)*.25;hb=noise(X,9,73,3)*.5+noise(X,2.2,74,2)*.45+noise(X,.8,75)*.2;R_*=np.exp(-K['mottle']*.085*ml[:,None]*np.array([.75,1.15,1.6]));R_*=np.exp(-K['mottle']*.085*hb[:,None]*np.array([.15,1.1,1.0])*(1+cheek+nose)[:,None])
    mul(np.clip(pit*pz*9,0,.6)*(1-lip),(.80,.70,.66));mul(np.clip(edge*.12*front,0,1),(.92,.88,.86))
    if K['vein']:   # 실핏줄: 콧방울과 볼
        for _ in range(int(70*K['vein'])):
            k='LR'[rng.integers(2)];p=F_.pt(*([('ala',rng.normal(1,2),rng.normal(1,4)),('eye',rng.normal(8,8),rng.normal(-26,5))][rng.integers(2)]),k=k);a_=rng.uniform(0,6.28);q=[p]
            for _s in range(9):a_+=rng.normal(0,.7);q.append(q[-1]+np.array([np.cos(a_),np.sin(a_),0])*rng.uniform(.0003,.0007))
            q=np.array([F_.pt_xy(*v[:2]) for v in q]);nb=np.nonzero(((X>q.min(0)-.0006)&(X<q.max(0)+.0006)).all(1))[0];c=np.concatenate([q[j]+(q[j+1]-q[j])*t for j in range(9) for t in np.linspace(0,1,5)[:-1,None]]) if 0 else np.concatenate([q[j]+(q[j+1]-q[j])*np.linspace(0,1,5)[:-1,None] for j in range(9)]);d,_i=KD(c).query(X[nb]);R_[nb]*=1+(np.exp(-(d*1000/.11)**2)*rng.uniform(.15,.5))[:,None]*(np.array([.98,.62,.60])-1)
    if K['freck'] or K['spots']:
        for am,sp_,r0,r1,ms,cc in((K['freck'],3.2,.25,.75,lambda C_:np.clip(zone(H,C_,('eye',4,-24),(20,11))+.8*zone(H,C_,('nas',0,-14),(9,12),'L'),0,1),(.80,.66,.52)),(K['spots'],13,.8,2.6,lambda C_:sm(.03,.06,C_[:,2])*(C_[:,1]>1.55),(.74,.63,.52))):
            if not am:continue
            fp,_=scatter(tv,TT,lambda C_:np.full(len(C_),sp_),rng,ms);d,i=KD(fp).query(X,k=1,workers=2);r=rng.uniform(r0,r1,len(fp));al=rng.uniform(.2,1,len(fp));mul(sm(1.25,.55,(d*1000+.25*r[i]*noise(X,1.2,80,2))/r[i])*al[i]*am*(1-lip),cc)
    for mo in K['moles']:   # (기준점, dx, dy, 쪽, 반지름 mm, 진하기, 높이)
        a_,dx,dy,k,r,al=mo[:6];c=F_.pt(a_,dx,dy,k);d=np.linalg.norm(X-c,axis=1)*1000;mul(sm(1.15,.7,(d+.12*r*noise(X,.9,81))/r)*al,(.30,.20,.16))
    # 수염 자국
    if K['beard'] or K['beard_dots']:mul(sm(.05,1.,bz)*K['beard']*(1-.55*Z(('sub',0,-6),(16,8),'L')),(.72,.76,.79));mul(dots*K['beard_dots'],(.20,.20,.22))
    # 화장
    if K['blush']:mul(Z(('eye',14,-24),(17,12))*K['blush'][3],K['blush'][:3])
    if K['shadow']:mul(np.clip(upl*1.1,0,1)*K['shadow'][3],K['shadow'][:3])
    if K['liner']:
        for k in 'LR':
            r3=P[RING[k][3][EDG[k][0]]];r4=P[RING[k][4][EDG[k][0]]];c=np.concatenate([(r3*.8+r4*.2)*(1-t)+(np.roll(r3,-1,0)*.8+np.roll(r4,-1,0)*.2)*t for t in np.linspace(0,.99,8)][:]);c=c[np.r_[tuple(np.arange(len(r3)-1)+j*len(r3) for j in range(8))]];d,_i=KD(c).query(X);mul(np.exp(-(d*1000/.55)**2)*K['liner'],(.10,.08,.08))
    lc=np.array(K['lipcol'][:3] if K['lipcol'] else K['lip']);la=K['lipcol'][3] if K['lipcol'] else 1.;gr=.90+.18*np.exp(-((lv-.30)/.16)**2)-.10*np.exp(-((lv-.52)/.07)**2);lt=np.array(K['lip'])*(1-la)+lc*la;lt=lt*gr[:,None]*np.exp(-.10*hb[:,None]*np.array([.3,1.1,1.]))*(1-.10*np.exp(-(r1/.3)**2)*amp)[:,None];R_[:]=R_*(1-lip[:,None]*.94)+lt*lip[:,None]*.94
    mul(np.clip(marg,0,1)*.85,(1.02,.66,.62));inn=(kt==2);R_[inn]=R_[inn]*(1-sm(.0,.6,1-lip[inn]))[:,None]+np.array([.62,.26,.24])*sm(.0,.6,1-lip[inn])[:,None]
    for k in 'LR':c=(P[RING[k][2][EDG[k][0][0]]]*.6+P[RING[k][1][EDG[k][0][0]]]*.4);mul(np.exp(-(np.linalg.norm(X-c,axis=1)*1000/2.3)**2)*.8,(1.02,.62,.58))
    # 목 아래: 몸 살 그림과 이어지게 옅어진다
    fe=sm(1.500,1.520,y);R_[:]=1+(R_-1)*(.35+.65*fe)[:,None]
    # ----- 눈썹 밑 색과 두피 -----
    br=brow_density(H,X,C);cap,_=hairline(H,X,C);cap=1-(1-np.clip(cap*(1-K['clip']*(.5+.5*noise(X*[1,.35,1],.9,91,2))),0,1))**2;tint=np.clip(np.maximum(br*.62,cap),0,1)
    # ----- 거칠기·얇기·가려짐 -----
    rough=.555+.07*bz-.10*nose*K['oil']-.075*fore*K['oil']*gs(ax,.03)-.03*cheek-.04*chin*K['oil']+.05*neck+.04*ear+.05*noise(X,2.2,90,2)+.05*np.clip(pit*pz*14,0,1)+.035*noise(X,.7,91);rough=rough-.05*upl;rough=np.where(1,rough*(1-lip)+lip*(.34+.05*noise(X,1.,92)),0);rough=rough*(1-marg)+.16*marg;rough=np.where(inn,.25,rough)
    ao,th=aothick(H);vv=u[:,0];aT,_=raster(T,uv,np.stack([ao[vv],th[vv]],1),TXN);aoT=aT[...,0][M];thT=aT[...,1][M];pitao=np.clip(1-pit*pz*2.2-edge*pz*.6,.6,1)*(1-.25*lip*np.exp(-(r1/.3)**2)*amp);aoT=aoT*pitao
    # 콧구멍 속처럼 깊은 곳은 붉고 어둡게
    dk=sm(.34,.10,aT[...,0][M])*face;R_*=1-dk[:,None]*np.array([.45,.70,.72])
    ws=np.clip(np.abs(cv2.GaussianBlur(_put(np.abs(hw),M),(0,0),5)[M])*14,0,1);log('색',round(time.time()-t0,1))
    enc=lambda r:np.clip(np.sqrt(np.maximum(r,0))/1.6,0,1)
    def fill(a,bg):
        o=np.zeros((TXN,TXN,a.shape[1]),np.float32);o[M]=a;o=pad(o,M);d=edt(~M)>14;x0,y0,x1,y1=CELL['eye'];o[d]=bg;return o
    Cc=fill(np.concatenate([enc(R_),tint[:,None]],1),[.625,.625,.625,0]);Nn=fill(n0*.5+.5,[.5,.5]);Wn=fill(n1*.5+.5,[.5,.5]);Mm=fill(np.stack([rough,thT,aoT,ws],1),[.5,0,1,0]);Mm=cv2.resize(Mm,(TXN//2,TXN//2),interpolation=cv2.INTER_AREA);Wn=cv2.resize(Wn,(TXN//2,TXN//2),interpolation=cv2.INTER_AREA)
    dbg=dict(X=X,M=M,lip=lip,bz=bz);return Cc,Nn,Wn,Mm,dbg
def _put(a,M):o=np.zeros(M.shape,np.float32);o[M]=a;return o
# ----- 눈·속눈썹·눈썹·이 칸 -----
EYD_=dict(iris=(.036,.0155,.0075),iris2=(.098,.042,.017),ring=.85,vein=1.,white=(.63,.585,.555),age=0.)
def nrmmap(h,k):
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))/2*k;gy=(np.roll(h,-1,0)-np.roll(h,1,0))/2*k;n=1/np.sqrt(1+gx*gx+gy*gy);return np.stack([-gx*n,-gy*n],-1)*.5+.5
def cells(Cc,Nn,Mm,C,LT,BT,ST,lib):
    rng=np.random.default_rng(11);E=EYD_|C.get('eye',{});x0,y0,x1,y1=CELL['eye'];n=x1-x0;ss=2;g=(np.arange(n*ss)+.5)/(n*ss)-.5;Xx,Yy=np.meshgrid(g,g);r=np.hypot(Xx,Yy)/.94/.262;an=np.arctan2(Yy,Xx);P=np.stack([np.cos(an)*r,np.sin(an)*r,0*r],-1).reshape(-1,3)/1000
    pol=lambda fr,rr,s,oc=2:lib(np.stack([np.cos(an).ravel()*fr,np.sin(an).ravel()*fr,(r*rr).ravel()],1)/1000,1.,s,oc).reshape(r.shape)
    f1=pol(9,1.6,1,3);f2=pol(26,2.2,2,2);f3=pol(60,3.,5,1);fib=.55+.30*f1+.42*f2+.22*f3;ir=np.asarray(E['iris']);i2=np.asarray(E['iris2']);t=sm(.95,.36,r+.05*f1)[...,None];col=(ir*(1-t)+i2*t)*np.clip(fib,.15,2.2)[...,None];cr=np.exp(-((r-(.50+.03*f1))/.045)**2);col*=1+.5*cr[...,None]*np.clip(f2+.5,0,1)[...,None];cry=np.clip(pol(5,4.,9,2)-.28,0,1)*sm(.5,.62,r)*2.2;col*=(1-np.clip(cry,0,.6))[...,None];col*=(1-.80*E['ring']*sm(.80,1.0,r))[...,None];pu=sm(.375,.340,r+.006*f2);col=col*(1-pu[...,None])+.0012*pu[...,None]
    w=np.asarray(E['white'])*np.ones(r.shape+(3,));w*=1+.03*lib(P*8,1.,3,3).reshape(r.shape)[...,None];ed=sm(1.25,2.0,r)[...,None];w*=1-ed*np.array([.05,.20,.19]);w*=1-E['age']*np.array([.04,.09,.2]);vm=np.zeros(r.shape,np.uint8)
    for _ in range(int(46*E['vein'])):   # 실핏줄은 가장자리에서 홍채 쪽으로
        a=rng.uniform(-.75,.75)+(0 if rng.random()<.5 else np.pi);q=rng.uniform(1.65,2.02);pts=[];w_=rng.choice([1,1,2])
        for _s in range(rng.integers(14,42)):pts.append([(.5+q*np.cos(a)*.262*.94)*n*ss,(.5+q*np.sin(a)*.262*.94)*n*ss]);q-=rng.uniform(.006,.022);a+=rng.normal(0,.026)
        cv2.polylines(vm,[np.round(np.array(pts)*16).astype(np.int32)],False,int(rng.uniform(60,190)),int(w_),cv2.LINE_AA,4)
    vm=cv2.GaussianBlur(vm.astype(np.float32)/255,(0,0),1.3);w*=1-np.clip(vm*1.0,0,.6)[...,None]*np.array([.18,.72,.70]);m=sm(1.045,.965,r)[...,None];e=w*(1-m)+col*m;rs=lambda a:cv2.resize(a.astype(np.float32),(n,n),interpolation=cv2.INTER_AREA)
    Cc[y0:y1,x0:x1,:3]=np.sqrt(np.clip(rs(e),0,1));Cc[y0:y1,x0:x1,3]=rs(m[...,0]);hh=rs((fib*.5+cr*.5-cry)*m[...,0]*(1-pu));Nn[y0:y1,x0:x1]=nrmmap(hh,.9);S=lambda v:slice(v//2,None)
    Mm[y0//2:y1//2,x0//2:x1//2]=[.14,0,1,0]
    # 털 칸
    x0,y0,x1,y1=CELL['card'];Cc[y0:y1,x0:x1]=[.5,.5,0,0];Nn[y0:y1,x0:x1]=.5;Mm[y0//2:y1//2,x0//2:x1//2]=[.45,.3,1,0];cw,ch=x1-x0,y1-y0;s=6
    def draw(t,k,w0,fan,cu,brow):
        a,b,c,d=int(t[0]*cw),int(t[1]*ch),int(t[2]*cw),int(t[3]*ch);W_,H_=(c-a)*s,(d-b)*s;A=np.zeros((H_,W_),np.float32);G=np.full((H_,W_),.5,np.float32)
        for j in range(k):
            u0=.5+(j-(k-1)/2)/max(k,1)*(.62 if brow else .42)+rng.normal(0,.03);u1=u0+(j-(k-1)/2)*fan+rng.normal(0,.05);bend=rng.normal(0,cu);l0=rng.uniform(.0,.18) if brow else 0;l1=rng.uniform(.74,.985);tt=np.linspace(0,1,40);px=(u0+(u1-u0)*tt**1.4+bend*np.sin(tt*np.pi)*.5);py=1-(l0+(l1-l0)*tt);wd=w0*rng.uniform(.75,1.15)*np.clip(np.minimum((1-tt)**.75*1.25,.45+tt*4),0,1);T_=np.zeros((H_,W_),np.uint8);sh=rng.uniform(.38,.62)
            for q in range(39):cv2.line(T_,(int(np.clip(px[q],.03,.97)*W_*16),int(py[q]*H_*16)),(int(np.clip(px[q+1],.03,.97)*W_*16),int(py[q+1]*H_*16)),255,max(1,int(round(wd[q]*s))),cv2.LINE_AA,4)
            m=T_/255.;G=G*(1-m)+sh*m;A=np.maximum(A,m)
        r_=lambda z:cv2.resize(z,(c-a,d-b),interpolation=cv2.INTER_AREA);A,G=r_(A),r_(G);Cc[y0+b:y0+d,x0+a:x0+c,3]=np.clip(A*1.15,0,1);Cc[y0+b:y0+d,x0+a:x0+c,:3]=np.stack([G,G,np.full_like(G,1. if brow else 0.)],-1)
    for t in LT:draw(t,3,2.7,.12,.10,0)
    for t in BT:draw(t,6,1.9,.05,.12,1)
    a,b,c,d=int(ST[0]*cw),int(ST[1]*ch),int(ST[2]*cw),int(ST[3]*ch);u,v=np.meshgrid((np.arange(c-a)+.5)/(c-a),(np.arange(d-b)+.5)/(d-b));al=.86*np.exp(-(v/.20)**2)+.34*np.exp(-(v/.50)**2)+.30*np.exp(-((1-v)/.10)**2)+.38*np.exp(-(u/.10)**2)+.42*np.exp(-((1-u)/.10)**2);Cc[y0+b-4:y0+d+4,x0+a:x0+c+4,3]=0;Cc[y0+b:y0+d,x0+a:x0+c,:3]=[.22,.115,.10];Cc[y0+b:y0+d,x0+a:x0+c,3]=np.clip(al,0,.92)
    # 이와 혀
    from PIL import Image;x0,y0,x1,y1=CELL['teeth'];t=np.array(Image.open(TX+'teeth_teeth_base.png').convert('RGB')).astype(np.float32)/255;ym=y0+int((y1-y0)*.62);Cc[y0:ym,x0:x1,:3]=np.sqrt(np.clip(lin(cv2.resize(t,(x1-x0,ym-y0),interpolation=cv2.INTER_AREA))*np.array([.95,.87,.76]),0,1));t=im('tongue_tongue01.jpg');a=y0+int((y1-y0)*.64);b=y1;Cc[a:b,x0:x1,:3]=np.sqrt(np.clip(lin(cv2.resize(t,(x1-x0,b-a),interpolation=cv2.INTER_AREA))*.8,0,1));Cc[y0:y1,x0:x1,3]=0;Nn[y0:y1,x0:x1]=.5;Mm[y0//2:y1//2,x0//2:x1//2]=[.2,.3,1,0]
    x0,y0,x1,y1=CELL['wet'];Cc[y0-2:y1,x0:x1]=[.8,.5,.48,0];Mm[y0//2:y1//2,x0//2:x1//2]=[.08,.2,1,0]
    return Cc,Nn,Mm
