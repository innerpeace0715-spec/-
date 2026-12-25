# 주인공·주요 인물 머리의 뼈대가 되는 형상: 세분화, 그림 자리(UV), 공간 휘기, 조각 붓, 눈·속눈썹·눈썹·이
# 쓰는 법과 인물 파일 형식은 hero.py 맨 위를 본다. 단위 m, y 위, z 앞, x+ 는 인물의 왼쪽
import os;os.chdir('/home/user/-/hum')
from hd import *
import scipy.sparse as sp
from scipy.spatial import cKDTree as KD
from scipy.optimize import minimize
HERE='/home/user/-/hum/';CACHE=HERE+'out/hero/';os.makedirs(CACHE,exist_ok=True)
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x)-a)/(b-a),0,1))
gs=lambda x,s:np.exp(-.5*(np.asarray(x)/s)**2)
nrm=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
# ----- 면 고르기: 얼굴 섬 3개 + 목 아랫단 + 눈구멍 안쪽 고리 -----
_r0=np.isin(RG[FV],[0,1]).all(1);_k2,_=nkisl('m');ISF=np.full(len(FV),-1)
for _i,(_b,_,_) in enumerate(ISL):ISF[((UV[FU]>=np.array(_b[:2])-1e-4)&(UV[FU]<=np.array(_b[2:])+1e-4)).all(-1).all(1)&_r0]=_i
SK=(ISF>=0)|_k2                      # 살갗 면
def bnd(F):
    """테두리 고리들 (꼭짓점 번호)"""
    e=np.concatenate([np.stack([F[:,i],F[:,(i+1)%4]],1) for i in range(4)]);k=np.sort(e,1);u,i,c=np.unique(k,axis=0,return_inverse=True,return_counts=True);e=e[c[i.ravel()]==1];nx={int(a):int(b) for a,b in e};R=[]
    while nx:
        a=next(iter(nx));L=[a];b=nx.pop(a)
        while b in nx:L.append(b);b=nx.pop(b)
        R.append(np.array(L))
    return R
_P=P_('m',BASE['m'])/10
_L=bnd(FV[SK]);EYL={}
for _l in _L:
    if len(_l)==28:EYL['L' if _P[_l][:,0].mean()>0 else 'R']=_l
NEKL=[l for l in _L if len(l)!=28]
# 눈 둘레 고리: RING[쪽][k] 28점. 0·1 눈알 뒤로 숨는 줄, 2 눈알에 닿는 안쪽 모서리, 3 속눈썹이 나는 바깥 모서리, 4~ 살갗
_ad={}
for _f in FV[SK]:
    for _a,_b in zip(_f,np.roll(_f,-1)):_ad.setdefault(int(_a),set()).add(int(_b));_ad.setdefault(int(_b),set()).add(int(_a))
RING={}
for _s,_l in EYL.items():
    _r=[[int(v) for v in _l]];_seen=set(_r[0])
    for _ in range(9):_n=[[u for u in _ad[v] if u not in _seen][0] for v in _r[-1]];_r.append(_n);_seen|=set(_n)
    RING[_s]=np.array(_r)
SEL=np.nonzero(SK)[0];CV,CF=np.unique(FV[SEL],return_inverse=True);CF=CF.reshape(-1,4);CI=np.full(len(P0),-1);CI[CV]=np.arange(len(CV))
KIND=np.where(_k2[SEL],4,ISF[SEL])   # 0 얼굴 1 목 2 입안 4 목 아랫단
# ----- 세분화 (캣멀 클락) 행렬 -----
def subd(F,n,fix=None,lin=False):
    """F 사각면 → (행렬 S, 새 면). 테두리는 직선으로 두어 몸과 맞는다"""
    e=np.sort(np.concatenate([np.stack([F[:,i],F[:,(i+1)%4]],1) for i in range(4)]),1);u,ei,c=np.unique(e,axis=0,return_inverse=True,return_counts=True);ei=ei.ravel();m,ne=len(F),len(u);Ff=sp.csr_matrix((np.full(m*4,.25),(np.repeat(np.arange(m),4),F.ravel())),(m,n));E=sp.csr_matrix((np.full(ne*2,.5),(np.repeat(np.arange(ne),2),u.ravel())),(ne,n));I=sp.identity(n,format='csr')
    fe=ei.reshape(4,m).T;b=c==1
    if not lin:
        EF=sp.csr_matrix((np.ones(m*4),(fe.ravel(),np.repeat(np.arange(m),4))),(ne,m));Es=sp.diags(np.where(b,1.,.5))@E+sp.diags(np.where(b,0,.25))@(EF@Ff)
        VF=sp.csr_matrix((np.ones(m*4),(F.ravel(),np.repeat(np.arange(m),4))),(n,m));VE=sp.csr_matrix((np.ones(ne*2),(u.ravel(),np.repeat(np.arange(ne),2))),(n,ne));k=np.asarray(VF.sum(1)).ravel();ke=np.asarray(VE.sum(1)).ravel();bv=np.zeros(n,bool);bv[u[b].ravel()]=1;w=np.where(bv|(k<1),0,1/np.maximum(k,1))
        Vs=sp.diags(w/np.maximum(k,1))@(VF@Ff)+sp.diags(2*w/np.maximum(ke,1))@(VE@E)+sp.diags(np.where(w>0,1-3*w,1))@I
    else:Es,Vs=E,I
    S=sp.vstack([Vs,Es,Ff]).tocsr();o=n+ne;fi=o+np.arange(m);NF=np.stack([np.stack([F[:,i],n+fe[:,i],fi,n+fe[:,(i+3)%4]],1) for i in range(4)],1).reshape(-1,4);return S,NF
# ----- 그림 자리: 눈·코·입에 넓은 자리를 준다. 모든 인물이 같은 자리를 쓴다 -----
def dens(C):
    """자리 밀도 (면 가운데 기준)"""
    x,y,z=np.abs(C[:,0]),C[:,1],C[:,2];ey=_P[EYL['L']].mean(0);d=1.+1.05*gs(np.hypot((x-ey[0])/1.5,(y-ey[1])/1.),.0095)+.75*gs(np.hypot(x/1.3,y-1.583),.013)*(z>.08)+.55*gs(np.hypot(x,y-1.612),.016)*(z>.08)
    bk=np.clip(sm(.062,-.02,z)+sm(1.700,1.745,y)*sm(.12,.05,z),0,1);ear=(gs(np.hypot(y-1.632,z-.035),.026)*(x>.066));d*=1-.70*bk*(1-ear);d*=1-.45*sm(1.545,1.515,y);return d
def mkuv():
    q=FV[SEL];fu=FU[SEL];new=np.zeros((len(UV),2))
    def relax(fs,w0,hole=0,nit=80):
        vi,F=np.unique(fu[fs],return_inverse=True);F=F.reshape(-1,4);T=np.concatenate([F[:,[0,1,2]],F[:,[0,2,3]]]);Tv=np.concatenate([q[fs][:,[0,1,2]],q[fs][:,[0,2,3]]]);p=_P[Tv];d=w0(p.mean(1));a,b=p[:,1]-p[:,0],p[:,2]-p[:,0];l=np.linalg.norm(a,axis=1);ex=a/l[:,None];bx=(b*ex).sum(1);by=np.sqrt(np.maximum((b*b).sum(1)-bx**2,1e-14));Ar=l*by/2
        ok=Ar>1e-10;T,l,bx,by,Ar,d=T[ok],l[ok],bx[ok],by[ok],Ar[ok],d[ok];D=np.zeros((len(T),2,2));D[:,0,0]=l;D[:,0,1]=bx;D[:,1,1]=by;D*=d[:,None,None];u0=UV[vi].copy();hW=[]
        if hole:   # 눈·입 구멍은 가운데 점으로 메워서 테두리가 서로 넘어가지 않게 한다
            for L in bnd(F):
                if len(L)>60:continue
                import bpy;from mathutils.geometry import tessellate_polygon as tp;from mathutils import Vector as Ve
                t=L[np.array(tp([[Ve((*p,0)) for p in u0[L]]]))];t=t[np.abs(np.linalg.det(np.stack([u0[t][:,1]-u0[t][:,0],u0[t][:,2]-u0[t][:,0]],2)))>1e-12]
                dt=lambda t:np.linalg.det(np.stack([u0[t][:,1]-u0[t][:,0],u0[t][:,2]-u0[t][:,0]],2));k=np.sqrt(np.abs(np.linalg.det(D)).sum()/np.abs(dt(T)).sum());f=np.sign(dt(t))!=np.sign(np.median(dt(T)));t[f]=t[f][:,[1,0,2]];e=u0[t]*k;hW.append(len(t));T=np.concatenate([T,t]);D=np.concatenate([D,np.stack([e[:,1]-e[:,0],e[:,2]-e[:,0]],2)*np.array([np.sign(np.median(dt(T))),1])[None,:,None]])
        Di=np.linalg.inv(D);Ar=np.abs(np.linalg.det(D))/2;W=Ar/Ar.sum();W[len(W)-sum(hW):]*=.25;s=u0[T];e=np.stack([s[:,1]-s[:,0],s[:,2]-s[:,0]],2)
        A0=np.linalg.det(e);sg=np.sign(np.median(A0));u0[:,0]*=sg;e[:,0]*=sg;u0*=np.sqrt((np.abs(np.linalg.det(D))).sum()/np.abs(A0).sum());
        def fun(x):
            u=x.reshape(-1,2);s=u[T];e=np.stack([s[:,1]-s[:,0],s[:,2]-s[:,0]],2);J=e@Di;dt=np.linalg.det(J)
            if dt.min()<=1e-6:return 1e9,np.zeros_like(x)
            n2=(J*J).sum((1,2));E=n2*(1+1/dt**2);cof=np.stack([np.stack([J[:,1,1],-J[:,1,0]],1),np.stack([-J[:,0,1],J[:,0,0]],1)],1);G=2*J*(1+1/dt**2)[:,None,None]-2*(n2/dt**3)[:,None,None]*cof;ge=(G*W[:,None,None])@Di.transpose(0,2,1);g=np.zeros_like(u);np.add.at(g,T[:,1],ge[:,:,0]);np.add.at(g,T[:,2],ge[:,:,1]);np.add.at(g,T[:,0],-ge[:,:,0]-ge[:,:,1]);return (E*W).sum(),g.ravel()
        e=np.linalg.det(np.stack([u0[T][:,1]-u0[T][:,0],u0[T][:,2]-u0[T][:,0]],2));print('뒤집힌 삼각형',(e<=0).sum(),'/',len(T))
        # 점점 가까운 이차식으로 바꿔 풀기 (뒤집힘 없는 줄 찾기)
        import scipy.sparse.linalg as sl;m,n=len(T),len(u0);G=np.stack([-Di.sum(1),Di[:,0],Di[:,1]],1);x=u0.copy();E=fun(x.ravel())[0];print('uv',E,end=' → ');sq=np.sqrt(W)
        for it in range(nit):
            s_=x[T];J=np.stack([s_[:,1]-s_[:,0],s_[:,2]-s_[:,0]],2)@Di;U_,S_,Vt=np.linalg.svd(J);R_=U_@Vt;k=np.sqrt(np.where(np.abs(S_-1)<1e-5,4,(S_-S_**-3)/np.where(np.abs(S_-1)<1e-5,1,S_-1)));Wm=(U_*k[:,None,:])@U_.transpose(0,2,1);r,c,v,rh=[],[],[],np.zeros(m*4)
            for i in range(2):
                for j in range(2):
                    ro=np.arange(m)*4+i*2+j;rh[ro]=(Wm@R_)[:,i,j]*sq
                    for t in range(3):
                        for q_ in range(2):r.append(ro);c.append(T[:,t]*2+q_);v.append(Wm[:,i,q_]*G[:,t,j]*sq)
            A=sp.csr_matrix((np.concatenate(v),(np.concatenate(r),np.concatenate(c))),(m*4,n*2));H=(A.T@A+1e-9*sp.identity(n*2)).tocsc();d_=sl.spsolve(H,A.T@rh+1e-9*x.ravel()).reshape(-1,2)-x
            # 뒤집히기 직전까지의 걸음
            e0=np.stack([s_[:,1]-s_[:,0],s_[:,2]-s_[:,0]],2);sd=d_[T];e1=np.stack([sd[:,1]-sd[:,0],sd[:,2]-sd[:,0]],2);a_=np.linalg.det(e1);c_=np.linalg.det(e0);b_=np.linalg.det(e0+e1)-a_-c_;q2=b_*b_-4*a_*c_;rt=np.full(m,1e9)
            with np.errstate(all='ignore'):
                for g_ in(1,-1):z_=(-b_+g_*np.sqrt(np.maximum(q2,0)))/(2*a_);z_=np.where(np.abs(a_)<1e-18,-c_/b_,z_);rt=np.where((q2>=0)&(z_>0)&(z_<rt),z_,rt)
            t_=min(1.,.9*rt.min());ok_=0
            for _ in range(20):
                En=fun((x+t_*d_).ravel())[0]
                if En<E:ok_=1;break
                t_*=.6
            if not ok_:break
            x=x+t_*d_;done=E-En<E*1e-5;E=En
            if done:break
        print(E,it);return vi,x[:len(vi)]
    R=[relax(np.nonzero(KIND==0)[0],dens,1),relax(np.nonzero(KIND==1)[0],lambda C:np.full(len(C),.5)),relax(np.nonzero(KIND==2)[0],lambda C:np.full(len(C),.42))]
    return R
TXN=2048
CELL=dict(face=(4,4,2044,1434),neck=(4,1444,750,1737),mouth=(4,1742,464,2044),teeth=(470,1742,750,2044),eye=(756,1444,1356,2044),card=(1362,1444,2044,1996),wet=(1362,2002,2044,2044))
def uvtopo():
    """새 자리: (면 모서리별 번호 [nq,4], 자리 [n,2] 0..1, 아래로)"""
    fn=CACHE+'uv.npz'
    if os.path.exists(fn):z=np.load(fn);return z['F'],z['uv']
    R=mkuv();new=np.full((len(UV),2),np.nan);fu=FU[SEL];q=FV[SEL];x3=np.zeros(len(UV));y3=np.zeros(len(UV));x3[fu.ravel()]=_P[q.ravel(),0];y3[fu.ravel()]=_P[q.ravel(),1]
    for (vi,u),c in zip(R,('face','neck','mouth')):
        x0,y0,x1,y1=CELL[c];u=u-(u.min(0)+u.max(0))/2
        a=u[:,1] if c=='face' else u[:,0];b=u[:,0] if c=='face' else u[:,1]
        if np.corrcoef(a,x3[vi])[0,1]<0:a=-a
        if np.corrcoef(b,y3[vi])[0,1]>0:b=-b
        k=min((x1-x0-8)/np.ptp(a),(y1-y0-8)/np.ptp(b));print(c,'픽셀/mm·밀도',k/1000);new[vi]=np.stack([(x0+x1)/2+(a-(a.min()+a.max())/2)*k,(y0+y1)/2+(b-(b.min()+b.max())/2)*k],1)/TXN
    # 목 아랫단은 몸 살 그림 자리를 그대로
    k=np.unique(fu[KIND==4]);lowr=np.stack([UV[:,0],1-UV[:,1]],1)
    F=fu.copy();U=[new];o=len(new);U.append(lowr);F[KIND==4]+=o;
    U=np.concatenate(U);u,i=np.unique(F,return_inverse=True);F=i.reshape(-1,4);U=U[u];np.savez(fn,F=F,uv=U);return F,U
def topo(n):
    """n번 나눈 살갗: S (굵은 자리 → 촘촘한 자리), F, UF, uv, kind"""
    F=CF;U,uv=uvtopo();S=sp.identity(len(CV),format='csr');k=KIND
    for _ in range(n):
        s,F2=subd(F,S.shape[0]);S=s@S;su,U2=subd(U,len(uv),lin=True);uv=su@uv;F,U=F2,U2;k=np.repeat(k,4)
    return S.tocsr(),F,U,uv,k
# ----- 공간 휘기: 기준 얼굴에서 무게를 한 번 정해 두고 표정마다 똑같이 적용한다 -----
SX=lambda v,s:np.asarray(v)*[s,1,1]
def warpw(V,w):
    """w: dict(c 가운데, r 반지름(3), k 안쪽 비율, s 배율(3), t 옮김(3), m 좌우 같이). 좌우 다르게 하려면 m=0 으로 두 번 쓴다"""
    R=[]
    for sg in((1,-1) if w.get('m',1) and abs(w['c'][0])>1e-6 else (1,)):
        c=SX(w['c'],sg);d=np.linalg.norm((V-c)/np.asarray(w['r']),axis=1);a=1-sm(w.get('k',.3),1,d)
        if w.get('m',1) and abs(w['c'][0])>1e-6 and w.get('half',1):a=a*sm(-.004,.004,V[:,0]*sg)
        R.append((a[:,None],c,np.asarray(w.get('s',(1,1,1)),float)-1,SX(w.get('t',(0,0,0)),sg)))
    return R
def warpa(P,R):
    for a,c,s,t in R:P=P+a*((P-c)*s+t)
    return P
# ----- 기준 모양: 목표값 + 좌우 다름 + 공간 휘기 → 표정별 굵은 자리 -----
EYR=.0123                                # 눈알 반지름
EDG={}                                   # 쪽 → (윗줄 칸 번호, 아랫줄 칸 번호): 안쪽 구석 → 바깥 구석. RING[쪽][k][칸]
for _s in 'LR':
    _q=_P[RING[_s][2]];_i=int(np.argmin(np.abs(_q[:,0])));_o=int(np.argmax(np.abs(_q[:,0])));_a=(np.arange(28)+_i)%28;_k=(_o-_i)%28;_p1,_p2=_a[:_k+1],np.concatenate([_a[_k:],_a[:1]])[::-1]
    if _q[_p1][:,1].mean()<_q[_p2][:,1].mean():_p1,_p2=_p2,_p1
    EDG[_s]=(_p1,_p2)
BASEW=[dict(c=[.0295,1.6475,.128],r=[.034,.022,.05],k=.42,s=[1.28,1.10,1.],t=[.0018,.0005,-.001])]   # 바탕 눈이 실제보다 작아 넓힌다
KDq=lambda V,r:KD(V[r]).query(V)
class Geo:
    """C(인물 설정)로 만든 얼굴. ex(d) 가 표정 d 의 전체 꼭짓점(19158, m)을 준다"""
    def __init__(s,C):
        s.C=C;s.g=g=C['sex'];s.b=P_(g,BASE[g])/10;s.id=dict(C.get('shape',{}))
        n=P_(g,BASE[g],s.id)/10;y,z=s.b[:,1],s.b[:,2];fw=sm(-.015,.045,z)*(1-sm(1.690,1.735,y));fw=np.maximum(fw,1-sm(1.55,1.60,y));s.fw=(fw+(1-fw)*C.get('skull',0.))[:,None]
        s.W=[];Q=s.b+(n-s.b)*s.fw
        for w in BASEW+list(C.get('warps',[])):r=warpw(Q,w);s.W+=r;Q=warpa(Q,r)
        s.n0=n;s.Q0=Q;s.eye={k:eyefit(Q,k) for k in 'LR'};s.lw={}
        for k in 'LR':
            q=Q[RING[k][2]];d,i=KD(q).query(Q,k=6);w=np.exp(-(d/np.maximum(d[:,:1],.0012))**2*1.5);w/=w.sum(1,keepdims=True);f=gs(d[:,0],.0075)*(1-sm(.018,.028,d[:,0]));f[np.sign(Q[:,0])!=(1 if k=='L' else -1)]=0;f[RG==255]*=1;s.lw[k]=(i,w,f)
        s.P=s.lids(Q)
    def lids(s,Q,shut=0):
        """눈꺼풀 모서리를 눈알에 붙인다. shut=1 이면 윗눈꺼풀을 아랫줄까지 정확히 내린다"""
        Q=Q.copy()
        for k in 'LR':
            e=s.eye[k];u,l=EDG[k];i,w,f=s.lw[k];r2,r3=RING[k][2],RING[k][3];sg=1 if k=='L' else -1
            if shut:
                x=lambda r,c:Q[r[c]][:,0]*sg;D=np.zeros(28)
                for r,g_,m in((r2,-.0007,.5),(r3,-.0003,.5)):D[u]+=m*(np.interp(x(r,u),x(r,l),Q[r[l]][:,1])+g_-Q[r[u]][:,1])
                D[l]=0;up=sm(-.0004,.0012,s.Q0[:,1]-np.interp(s.Q0[:,0]*sg,s.Q0[r2[l]][:,0]*sg,s.Q0[r2[l]][:,1]));f2=gs(KDq(s.Q0,r2)[0],.0055)*(f>0);Q[:,1]+=(w*D[i]).sum(1)*f2*up
            q=Q[r2]-e;d=np.linalg.norm(q,axis=1);t=np.zeros(28)
            for c in(u,l):n=len(c)-1;a=np.arange(n+1)/n;t[c]=.0002+.0012*(1-sm(0,.24,a))+.0003*sm(.8,1,a)
            th=np.arccos(np.clip(q[:,2]/d,-1,1));dl=(np.maximum(cornea(th),EYR)+t)/d-1;D=q*dl[:,None];Q+=(w[...,None]*D[i]).sum(1)*f[:,None]
            # 눈알을 뚫지 않게 밀어낸다
            q=Q-e;d=np.linalg.norm(q,axis=1);m=(f>.02)&(d<.02)&(q[:,2]>0)&(RG!=255)&~np.isin(np.arange(len(Q)),RING[k][:3]);th=np.arccos(np.clip(q[m,2]/d[m],-1,1));need=cornea(th)+.0009;Q[m]=e+q[m]*np.maximum(1,need/d[m])[:,None]
            if shut:   # 감은 눈꺼풀이 부풀지 않게 눈알 가까이로 눌러 둔다
                q=Q-e;d=np.linalg.norm(q,axis=1);hy=(s.Q0-s.Q0[r2[u]].mean(0))[:,1];m=(f>.02)&(RG!=255)&(q[:,2]>0)&~np.isin(np.arange(len(Q)),RING[k][:4]);th=np.arccos(np.clip(q[:,2]/np.maximum(d,1e-6),-1,1));mg=Q[r2[u]];hm=Q[:,1]-np.interp(Q[:,0]*sg,mg[:,0]*sg,mg[:,1]);cap=cornea(th)+.0008+.0009*sm(.0005,.0045,hm)+np.maximum(q[:,1]-.004,0)*.42;up=sm(-.0012,.0002,hm)*np.minimum(1,f*2.5);k2=np.where(m&(d>cap),up*.85,0);Q=e+q*(1+k2*(cap/np.maximum(d,1e-6)-1))[:,None]
        return Q
    def ex(s,d):
        if not d:return s.P
        shut=max(d.get(u+'eye-left-closure',0),0)
        e=P_(s.g,BASE[s.g],s.id,d)/10;Q=s.b+(s.n0-s.b)*s.fw+(e-s.n0);return s.lids(warpa(Q,s.W),shut>=.99)
def eyefit(P,s):
    """눈꺼풀 고리에 맞는 눈알 가운데"""
    q=P[RING[s][2]];c=(q.min(0)+q.max(0))/2;m=np.abs(q[:,0]-c[0])<.008;f=lambda z:np.linalg.norm(q[m]-[c[0],c[1],z],axis=1).mean()-(EYR+.0004);a,b=c[2]-.03,c[2]
    for _ in range(40):
        z=(a+b)/2
        if f(z)>0:a=z
        else:b=z
    return np.array([c[0],c[1],z])
def cornea(th):
    """축에서 잰 각도 → 눈알 겉 반지름 (각막 볼록 포함)"""
    l=np.arcsin(.0060/EYR);return EYR+.00095*np.clip(1-(th/l)**2,0,1)
def eyes(e,g=(0,0)):
    """눈알 하나: 흰자·홍채(12), 각막(15). 꼭짓점, 면, uv(눈 칸 안 0..1, 가운데 .5), 부위"""
    n=32;l=np.arcsin(.0060/EYR);V=[];T=[];Uv=[];pt=[]
    def ring(prof,part,uvr):
        o=sum(map(len,V));P=[];q=[]
        for (r,z),ur in zip(prof,uvr):
            for j in range(n):a=j/n*2*np.pi;P.append([r*np.cos(a),r*np.sin(a),z]);q.append([.5+ur*np.cos(a),.5-ur*np.sin(a)])
        V.append(np.array(P));Uv.append(np.array(q));pt.append(np.full(len(P),part))
        for i in range(len(prof)-1):
            for j in range(n):
                a,b,c,d=i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j;T.append([o+a,o+b,o+c]);T.append([o+a,o+c,o+d])
    th=np.array([1.32,1.05,.86,.70,.59,l+.012,l-.012]);ur=.262*th/l;ur=np.where(ur>.40,.40+.095*np.tanh((ur-.40)/.14),ur);ring([(EYR*np.sin(t),EYR*np.cos(t)) for t in th],12,ur)      # 흰자. 홍채 가장자리 = .262
    zl=EYR*np.cos(l);ring([(.0060,zl-.0001),(.0058,zl-.0005),(.0040,zl-.0009),(.0021,zl-.0011),(.00001,zl-.0011)],12,[.262,.253,.175,.0917,0])  # 홍채는 안쪽으로 오목
    tc=np.linspace(l*1.10,0,6);ring([((cornea(t)+.00004)*np.sin(t),(cornea(t)+.00004)*np.cos(t)) for t in tc],15,.262*tc/l)
    V=np.concatenate(V)+e;return V,np.array(T),np.concatenate(Uv),np.concatenate(pt)

# 표정은 일반 얼굴과 같은 순서. 웃음과 찡그림만 가까이서 자연스럽게 다듬었다
EX=[dict(e) for e in EX];EX[2]={u+'mouth-corner-puller':.42,u+'mouth-retraction':.40,u+'mouth-upward-retraction':.12,u+'eye-left-slit':.28,u+'eye-right-slit':.28};EX[3][u+'mouth-depression']=.62
# ----- 조각 붓: 촘촘한 꼭짓점을 법선 쪽으로 mm 단위로 올리고 내린다 -----
class Sculpt:
    """기준점(A)에서 mm 로 자리를 잡아 살을 붙이고 골을 판다. 왼쪽 오른쪽을 따로 셈하므로 좌우 다른 얼굴에도 맞는다"""
    def __init__(s,G,V,N):
        s.G,s.V,s.N=G,V,N;s.h=np.zeros(len(V));P=G.P;m=(N[:,2]>.05)&(V[:,2]>.0);s.fi=np.nonzero(m)[0];s.kd=KD(V[s.fi][:,:2]);s.A={};cen=np.abs(P[:,0])<.0008;sk=np.zeros(len(P),bool);sk[CV]=1
        for k in 'LR':
            sg=1 if k=='L' else -1;u,l=EDG[k];r=RING[k][3];s.A['eye'+k]=G.eye[k];s.A['in'+k]=P[r[u[0]]];s.A['out'+k]=P[r[u[-1]]]
        s.A|={n:P[i] for n,i in LM.items()}
        # 콧방울 골: 코끝 높이에서 옆으로 가며 가장 꺾이는 곳
        for k in 'LR':
            sg=1 if k=='L' else -1;y=P[LM['tip']][1]-.0015;g=np.arange(9,27,.5)/1000;zz=np.array([s.pt_xy(sg*x,y)[2] for x in g]);zz=np.convolve(np.pad(zz,2,'edge'),np.ones(5)/5,'valid');c=np.gradient(np.gradient(zz));c[:6]=0;c[-4:]=0;x=g[np.argmax(c)];s.A['ala'+k]=s.pt_xy(sg*x,y)
    def pt(s,a,dx=0,dy=0,k='L'):
        """기준점 이름 + 바깥쪽 dx, 위쪽 dy (mm) → 겉면 점"""
        sg=1 if k=='L' else -1;q=s.A[a+k] if a+k in s.A else s.A[a];x,y=q[0]+sg*dx/1000,q[1]+dy/1000;d,i=s.kd.query([x,y],k=14);i=s.fi[i];z=s.V[i][:,2];m=z>z.max()-.012;w=1/(d[m]**2+1e-9);return np.array([x,y,(w*z[m]).sum()/w.sum()]) if d.min()<.002 else s.V[i[m][np.argmin(d[m])]]
    def blob(s,p,r,a,k='LR',flat=0):
        """p=(기준점,dx,dy) 둘레를 r(mm, 가로 세로) 크기로 a mm 올린다"""
        r=np.broadcast_to(np.asarray(r,float),(2,))/1000
        for i,q in enumerate(k):
            c=s.pt(*p,k=q);d=s.V-c;e=np.sqrt((d[:,0]/r[0])**2+(d[:,1]/r[1])**2+(d[:,2]/max(r))**2);s.h+=(a if np.isscalar(a) else a[i])*np.exp(-e**2)
    def curve(s,ps,k='L',n=160):
        from scipy.interpolate import CubicSpline
        q=np.array([p if isinstance(p,np.ndarray) else s.pt(*p,k=k) for p in ps]);q=q[np.r_[True,np.linalg.norm(np.diff(q,axis=0),axis=1)>1e-4]];t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))];c=CubicSpline(t/t[-1],q)(np.linspace(0,1,n));return c
    def field(s,c,X=None,NX=None):
        """점들에서 곡선까지: 부호 있는 거리(진행 방향의 왼쪽이 +), 곡선 위 자리 0..1"""
        X=s.V if X is None else X;NX=s.N if NX is None else NX;d,i=KD(c).query(X,distance_upper_bound=.03);far=~np.isfinite(d);i[far]=0;T=nrm(np.gradient(c,axis=0))[i];sd=np.sign((np.cross(NX,T)*(X-c[i])).sum(1));d=np.where(far,1.,d);return d*np.where(sd==0,1,sd),i/(len(c)-1),d
    def groove(s,ps,w,a,k='LR',tap=(.25,.25),up=0,uw=2.2,lo=0,lw=2.2,sharp=1.):
        """골: 폭 w, 깊이 a (mm). up/lo 는 골 왼쪽/오른쪽 살이 부풀어 접히는 정도와 폭"""
        for i,q in enumerate(k):
            c=s.curve(ps,q) if isinstance(ps,(list,tuple)) else ps[q];d,t,ad=s.field(c);d=d*(1 if q=='L' else -1)*1000;ad=ad*1000;e=sm(0,max(tap[0],1e-3),t)*sm(0,max(tap[1],1e-3),1-t);en=np.exp(-(np.maximum(ad-np.abs(d),0)/w)**2);aa=a if np.isscalar(a) else a[i]
            s.h+=en*e*aa*(-np.exp(-(np.abs(d)/w)**(2*sharp)))+en*e*(up*np.exp(-((d-uw)/uw)**2)*sm(0,uw,d)+lo*np.exp(-((d+lw)/lw)**2)*sm(0,lw,-d))*(1 if np.isscalar(a) else a[i]/max(a))
def _mir(i):
    p=_P[i]*[-1,1,1];return int(np.argmin(np.linalg.norm(_P[:13380]-p,axis=1)))
LM=dict(tip=5054,sub=5072,cup=362,upl=466,sto=540,lol=495,lob=492,men=724,chin=5162,mnt=780,nas=132,gla=220,fore=234,alaL=11760,mcL=7191);LM['alaR']=_mir(LM['alaL']);LM['mcR']=_mir(LM['mcL'])
# 조각 기본값 (mm). 인물 파일의 sculpt 가 덮어쓴다. 두 값 [왼쪽,오른쪽] 을 주면 좌우가 달라진다
SCD=dict(fold='inner',fold_h=2.6,fold_d=.75,hood=.45,lidfat=.25,bag=.35,trough=.30,naso=.30,naso_w=2.1,naso_len=1.,mario=0.,philt=.35,verm=.30,liplo=.0,lipup=.0,menton=.5,cleft=0.,browbone=.9,glabella=.3,temple=-1.2,cheekbone=.8,cheek=-1.0,masseter=.6,jaw=.7,adam=1.6,scm=1.3,nosebr=.3,nosetip=.35,alar=.75,jowl=0.,neckline=.25,foreh=0.,crow=0.,frown=0.,lidline=0.,sag=0.,lidsm=.85,seal=1.)
def sculpt(G,V,N,extra=None):
    """기본 조각. 인물 파일은 K 값만 바꿔도 되고, extra(붓) 로 더 새길 수 있다"""
    K={k:np.array(v,float) if isinstance(v,(list,tuple)) else v for k,v in (SCD|G.C.get('sculpt',{})).items()};s=Sculpt(G,V,N);p2=lambda v:(v,v) if np.isscalar(v) else tuple(v);P=G.P
    # 이마·눈썹뼈·관자놀이
    s.blob(('eye',2,19),(17,7),K['browbone']);s.blob(('eye',-14,17),(9,8),K['browbone']*.5);s.blob(('gla',0,2),(8,8),-K['glabella']);s.blob(('eye',28,22),(12,17),K['temple'])
    # 광대·볼·턱
    s.blob(('eye',14,-24),(15,10),K['cheekbone']);s.blob(('eye',14,-50),(15,17),K['cheek']);s.blob(('mc',36,-2),(12,20),K['masseter']);s.blob(('mc',26,-27),(17,8),K['jaw']);s.blob(('chin',9,-3),(9,9),K['jaw']*.45)
    # 눈꺼풀 접힘: 속쌍꺼풀(inner), 쌍꺼풀(double), 홑꺼풀(mono)
    for i,k in enumerate('LR'):
        u,l=EDG[k];r=RING[k][3];q=P[r[u]];t=np.linspace(0,1,len(u));h=p2(K['fold_h'])[i];sg=1 if k=='L' else -1
        H=h*(.10+.90*sm(-.02,.50,t)) if K['fold']!='double' else h*(.55+.45*sm(0,.45,t))
        c=[s.pt_xy(q[j][0]+sg*(.0010*sm(.8,1,t[j])),q[j][1]+H[j]/1000) for j in range(1,len(u),2)];c.append(s.pt_xy(q[-1][0]+sg*.0045,q[-1][1]+h/1000*.35-.0002));cv=s.curve(c,k);dd=p2(K['fold_d'])[i]
        if K['fold']!='mono':s.groove({k:cv},.42,dd,k,(.12,.22),up=K['hood']*dd,uw=1.5,lo=K['lidfat']*dd,lw=1.0)
        else:s.groove({k:cv},1.0,dd*.25,k,(.2,.3),up=K['hood']*.8,uw=2.2,lo=.25,lw=1.4)
        # 아랫눈꺼풀: 애굣살과 그 밑 골, 눈물 골
        q=P[r[l]];n=len(l);c=[s.pt_xy(q[j][0],q[j][1]-.0036) for j in range(1,n-1,2)];cv=s.curve(c,k);d,tt,ad=s.field(cv);s.h+=p2(K['bag'])[i]*np.exp(-(ad*1000/1.9)**2)*sm(0,.25,tt)*sm(0,.25,1-tt)
        s.groove([('in',0,-7),('in',5,-11),('in',12,-14),('in',20,-15)],3.4,p2(K['trough'])[i],k,(.35,.5),lo=.2*K['trough'],lw=4.)
        if K['lidline']:s.groove([('in',3,-6.5),('in',10,-9.2),('in',18,-9.2),('in',25,-6.5)],.5,p2(K['lidline'])[i],k,(.25,.25),up=.15,lo=.3*K['lidline'])
        if K['crow']:
            for a,b,L_ in((3.5,3,11),(4.5,-.5,13),(3.5,-4,10)):s.groove([('out',a,b),('out',a+L_*.5,b*1.7),('out',a+L_,b*2.9)],.45,p2(K['crow'])[i],k,(.2,.6),up=.12,lo=.12)
        # 팔자 골
        s.groove([('ala',3.4,3.5),('ala',6.4,0.),('ala',10.8,-7.5),('mc',8.5,5.5),('mc',9.0,-1-6*(K['naso_len']-1))],K['naso_w'],p2(K['naso'])[i],k,(.35,.6),up=.6*p2(K['naso'])[i],uw=5.)
        s.groove([('ala',-1.2,-6.2),('ala',.6,-3.),('ala',.9,1.),('ala',-.4,4.8),('ala',-3.6,7.2)],1.25,p2(K['alar'])[i],k,(.35,.5));s.blob(('ala',-4.2,-1),(3.6,4.2),p2(K['alar'])[i]*.45,k)
        if K['mario']:s.groove([('mc',3.0,-1.5),('mc',5.5,-7),('mc',7.,-14),('mc',7.5,-20)],1.3,p2(K['mario'])[i],k,(.1,.5),up=.7*K['mario'],uw=4.)
        s.blob(('mc',14,-17),(9,7),K['jowl'],k)
        s.groove([('mc',-3.,.6),('mc',.6,.2),('mc',2.2,-.8)],.9,.45,k,(.3,.4),up=.12)      # 입꼬리
        # 인중 기둥과 입술 테두리
        s.groove([('sub',3.0,-1.5),('sub',3.6,-6),('cup',4.0,.8)],1.9,-K['philt'],k,(.35,.25))
        s.groove([('cup',.2,.0),('cup',3.6,.9),('cup',10,-1.6),('mc',-2,.8)],1.1,-K['verm'],k,(.25,.5));s.groove([('lob',.2,.0),('lob',8,1.2),('mc',-8,-5),('mc',-2,-.8)],1.3,-K['verm']*.6,k,(.25,.5))
        # 목: 목빗근, 목주름
        a,b=np.array([sg*.066,1.575,.030]),np.array([sg*.014,1.468,.062]);c=np.array([a+(b-a)*v+np.array([sg*.004,0,.006])*np.sin(v*np.pi) for v in np.linspace(0,1,60)]);d,i_=KD(c).query(s.V);s.h+=K['scm']*np.exp(-(d*1000/15)**2)*sm(1.462,1.485,s.V[:,1])*sm(1.60,1.57,s.V[:,1])*(i_>0)
    s.blob(('sub',0,-8),(2.2,6),-K['philt']*1.1,'L');s.blob(('cup',0,-3),(4,2.6),K['lipup'],'L');s.blob(('lol',0,0),(8,3.6),K['liplo'],'L')
    s.groove([('men',-15,-1.5),('men',-8,.4),('men',0,.9),('men',8,.4),('men',15,-1.5)],3.0,K['menton'],'L',(.35,.35),lo=.3*K['menton'],lw=5)
    if K['cleft']:s.groove([('chin',0,5),('chin',0,0),('chin',0,-7)],1.6,K['cleft'],'L',(.4,.4))
    # 코: 콧대, 코끝 양쪽 연골
    s.groove([('nas',0,-4),('nas',0,-15),('tip',0,9)],3.2,-K['nosebr'],'L',(.3,.35));s.blob(('tip',3.2,0),(3.2,3.6),K['nosetip']);s.blob(('tip',7,6),(4,4.5),-K['nosetip']*.6)
    # 울대뼈
    if K['adam']:d=s.V-s.pt_xy(0,1.512);s.h+=K['adam']*np.exp(-((d[:,0]/.0095)**2+(d[:,1]/.012)**2+(d[:,2]/.02)**2))
    if K['foreh']:
        for y,w,a in((14,34,.8),(23,38,1.),(32,36,.8)):s.groove([('fore',-w,y-5),('fore',-w*.5,y+1),('fore',0,y-1),('fore',w*.5,y+1),('fore',w,y-5)],.7,K['foreh']*a,'L',(.25,.25),up=.35*K['foreh'],uw=3,lo=.35*K['foreh'],lw=3)
    if K['frown']:
        for k in 'LR':s.groove([('gla',5,-3),('gla',5.5,4),('gla',7.5,12)],.7,K['frown'],k,(.3,.5),up=.3*K['frown'],lo=.3*K['frown'])
    if K['neckline']:
        for y in(1.514,1.494):
            c=np.array([[.062*np.sin(a),y-.010*np.cos(a)**2+.004*np.sin(a*2+y*90),0] for a in np.linspace(-1.35,1.35,24)]);q=[s.pt_xy(*p[:2]) for p in c if 1];s.groove({'L':s.curve(q,'L')},.8,K['neckline'],'L',(.35,.35),up=.25*K['neckline'],lo=.2*K['neckline'])
    if extra:extra(s,K)
    # 테두리(몸과 닿는 곳)와 정수리 뒤쪽은 그대로
    e=sm(1.472,1.495,V[:,1]);h=s.h*e/1000;return h
def _pxy(s,x,y):
    d,i=s.kd.query([x,y],k=14);i=s.fi[i];z=s.V[i][:,2];m=z>z.max()-.012;w=1/(d[m]**2+1e-9);return np.array([x,y,(w*z[m]).sum()/w.sum()]) if d.min()<.002 else s.V[i[m][np.argmin(d[m])]]
Sculpt.pt_xy=_pxy
def vnq(V,F):
    """사각면 매끈한 법선"""
    n=np.cross(V[F[:,2]]-V[F[:,0]],V[F[:,3]]-V[F[:,1]]);N=np.zeros_like(V)
    for i in range(4):
        for k in range(3):N[:,k]+=np.bincount(F[:,i],n[:,k],len(V))
    return nrm(N)
class Hi:
    """촘촘한 얼굴: 기준 자리 V, 표정별 자리 ev(d), 조각이 얹힌 뒤"""
    def __init__(s,C,n=3):
        s.C=C;s.G=Geo(C);s.S,s.F,s.UF,s.uv,s.kind=topo(n);a=topo(n-1);s.S2,s.F2,s.UF2,s.uv2,s.kind2=a[0].tocsr()@np.zeros(a[0].shape[1]),a[1],a[2],a[3],a[4];s.S3=subd(s.F2,len(s.S2),lin=True)[0];s.V0=s.S@s.G.P[CV];s.off=np.zeros_like(s.V0);s.off+=s.presm();s.V0=s.V0+s.off;s.N0=vnq(s.V0,s.F);Ns=s.N0
        for _ in range(3):Ns=nrm(s.sm(Ns))
        s.Ns=Ns;s.h=sculpt(s.G,s.V0,Ns,C.get('extra'));s.D=Ns*s.h[:,None];s.V=s.V0+s.D;s.sc=Sculpt(s.G,s.V,Ns)
    def presm(s):
        """조각 전 손질: 원본의 굵은 눈꺼풀 주름을 펴고, 벌어진 입술 틈을 다문다"""
        K=SCD|s.C.get('sculpt',{});V=s.V0;P=s.G.P;o=np.zeros_like(V)
        for k in 'LR':
            u,l=EDG[k];r=P[RING[k][3][u]];sg=1 if k=='L' else -1;x=V[:,0]*sg;xr=r[:,0]*sg;top=np.interp(x,xr,r[:,1]);dy=V[:,1]-top;w=sm(.0008,.0025,dy)*sm(.016,.010,dy)*sm(xr[0]-.004,xr[0]+.002,x)*sm(xr[-1]+.010,xr[-1]+.002,x)*(V[:,2]>.10)*K['lidsm'];Q=V.copy()
            for _ in range(60):Q=Q+(s.sm(Q)-Q)*w[:,None]
            o+=Q-V
        a,b,c=P[LM['mcL']],P[LM['mcR']],(P[LM['sto']]+P[523])/2;x=V[:,0];xs=np.array([b[0]-.004,b[0],b[0]*.5,0,a[0]*.5,a[0],a[0]+.004]);m=s.F[s.kind==2]
        # 다문 선: 안쪽 입술이 맞닿는 높이를 가로 칸마다 잰다
        z=(V[:,2]>.125)&(np.abs(V[:,1]-c[1])<.012)&(np.abs(x)<a[0]+.004);ym=np.full(41,np.nan);xb=np.linspace(-a[0],a[0],41)
        for i,t in enumerate(xb):
            q=z&(np.abs(x-t)<.0009);y=np.sort(V[q,1]);n=s.N0m[q] if hasattr(s,'N0m') else None
            up_=V[q][:,1][s.lipn[q]<-.55];dn=V[q][:,1][s.lipn[q]>.55]
            up_=up_[np.abs(up_-c[1])<.005];dn=dn[np.abs(dn-c[1])<.005]
            if len(up_) and len(dn):ym[i]=(np.median(up_)+np.median(dn))/2
        k=~np.isnan(ym);s.mline=(xb[k],np.convolve(np.pad(ym[k],2,'edge'),np.ones(5)/5,'valid'));y0=np.interp(x,*s.mline);d=V[:,1]-y0;f=z*sm(a[0]+.004,a[0]-.001,np.abs(x))*sm(.128,.136,V[:,2]);o[:,1]-=np.sign(d)*np.minimum(np.abs(d)*.85+.00022,.0012*np.exp(-(d/.0032)**2))*f*K['seal'];return o
    @property
    def lipn(s):
        if not hasattr(s,'_ln'):s._ln=vnq(s.V0,s.F)[:,1]
        return s._ln
    def sm(s,A,n=1):
        if not hasattr(s,'_L'):
            F=s.F;m=len(F);a=np.concatenate([F[:,i] for i in range(4)]);b=np.concatenate([F[:,(i+1)%4] for i in range(4)]);A_=sp.csr_matrix((np.ones(m*4),(a,b)),(len(s.V0),)*2);A_=A_+A_.T;s._L=sp.diags(1/np.maximum(np.asarray(A_.sum(1)).ravel(),1))@A_
        for _ in range(n):A=.5*A+.5*(s._L@A)
        return A
    def ev(s,d,soft=1.):
        return s.S@s.G.ex(d)[CV]+s.off+s.D*soft
# ----- 눈썹 자리와 이마 선 -----
BRD=dict(h=12.4,peak=.62,arch=1.6,tail=-2.6,w=6.4,x0=-15.0,x1=22.5,den=1.,len=7.2,col=None,dx=0.)
def browline(H,C,k):
    """눈썹 가운데 줄 (안→밖)과 반폭(mm)"""
    B=BRD|C.get('brow',{});s=H.sc;t=np.linspace(0,1,9);X=B['x0']+(B['x1']-B['x0'])*t;Y=B['h']+B['arch']*(np.where(t<B['peak'],sm(0,1,t/B['peak']),1-sm(0,1,(t-B['peak'])/(1-B['peak']))*(1-B['tail']/max(B['arch'],1e-3)*0)))+B['tail']*sm(B['peak'],1.05,t)
    if not np.isscalar(B['dx']):Y=Y+B['dx'][0 if k=='L' else 1]
    c=s.curve([s.pt('eye',a,b,k) for a,b in zip(X,Y)],k);tt=np.linspace(0,1,len(c));w=B['w']/2*(.70+.42*sm(0,.25,tt))*(1-.72*sm(.45,1.,tt));return c,w
def brow_density(H,X,C):
    o=np.zeros(len(X))
    for k in 'LR':c,w=browline(H,C,k);d,i=KD(c).query(X,distance_upper_bound=.008);m=np.isfinite(d);i[~m]=0;t=i/(len(c)-1);o=np.maximum(o,np.where(m,sm(1.15,.35,d*1000/w[i]),0)*sm(-.01,.10,t)*(1-.5*sm(.85,1,t)))
    return o*(BRD|C.get('brow',{}))['den']
HLD=dict(front=65.,peak=3.,recess=4.,temple=0.,burn=1.612,nape=1.549,ear=1.666,soft=5.,cap=1.)
def hairline(H,X,C,rag=1):
    """머리가 나는 정도 0..cap 과 경계까지의 거리(mm, 안쪽 +). front: 눈 가운데에서 이마 선까지 mm, temple: 관자놀이 선을 뒤로 미는 각도"""
    L=HLD|C.get('hairline',{});x,y,z=X.T;ye=H.G.eye['L'][1];F=ye+L['front']/1000;r=L['recess']/1000;t=L['temple'];B=L['burn'];E=L['ear'];K_=L['nape']
    ph=np.degrees(np.arctan2(np.abs(x),z-.03));q=np.array([[0,F-L['peak']/1000*.6],[7,F-L['peak']/1000*.2],[13,F],[25,F+r*.7],[34+t*.5,F+r*.5],[40+t,F-.004],[45+t,F-.012],[49+t,1.690],[53+t*.8,1.672],[57+t*.6,1.655],[60+t*.4,1.636],[62,B+.003],[64,B],[70,B],[73,B+.012],[76,1.650],[81,E-.002],[88,E],[97,E],[104,1.656],[110,1.630],[115,1.602],[122,1.578],[138,K_+.008],[160,K_+.001],[180,K_]])
    from scipy.interpolate import PchipInterpolator as Pc
    g=np.linspace(0,180,721);yb=Pc(q[:,0],q[:,1])(g);R=.0725;c=np.stack([np.radians(g)*R,yb],1);d=KD(np.concatenate([c[:-1]*(1-w)+c[1:]*w for w in(0,.25,.5,.75)])).query(np.stack([np.radians(ph)*R,y],1))[0]*1000;d=np.where(y>np.interp(ph,g,yb),d,-d)
    if rag:d=d+1.6*noise_(X,5.)+1.*noise_(X,2.)
    return sm(-L['soft']*.4,L['soft'],d)*L['cap'],d
noise_=lambda X,mm:np.sin(X[:,0]*2094/mm*1.1+np.sin(X[:,1]*2094/mm*.7)*1.3)*np.sin(X[:,1]*2094/mm*.9+X[:,2]*2094/mm*.8+1.)*.7
def aothick(H):
    """꼭짓점마다 가려짐과 얇기 (1 = 빛이 비치는 얇은 살)"""
    import bpy;from mathutils.bvhtree import BVHTree;n2=len(H.S2);V=H.V[:n2];F=H.F2;N=vnq(V,F);E=[eyes(H.G.eye[k]) for k in 'LR'];vv=np.concatenate([V]+[e[0] for e in E]);T=np.concatenate([F[:,[0,1,2]],F[:,[0,2,3]]]);o=[T];b=len(V)
    for e in E:o.append(e[1][e[3][e[1][:,0]]==12]+b);b+=len(e[0])
    bv=BVHTree.FromPolygons(vv.tolist(),np.concatenate(o).tolist());bs=BVHTree.FromPolygons(V.tolist(),T.tolist());rng=np.random.default_rng(1);m=40;u=(np.arange(m)+.5)/m;ph=np.arange(m)*2.39996;L=np.stack([np.sqrt(u)*np.cos(ph),np.sqrt(u)*np.sin(ph),np.sqrt(1-u)],1);a=np.ones(len(V));t=np.zeros(len(V));ns=np.zeros(len(V));tip=H.sc.pt('tip');t_=nrm(np.cross(N,np.where(np.abs(N[:,1:2])<.9,[[0,1,0]],[[1,0,0]])));b_=np.cross(N,t_);from mathutils import Vector as Ve
    for i in range(len(V)):
        D=L[:,:1]*t_[i]+L[:,1:2]*b_[i]+L[:,2:]*N[i];o=Ve(V[i]+N[i]*.0003);h=nh=0
        for d in D:
            r=bv.ray_cast(o,Ve(d),.09)
            if r[3] is not None:h+=1-(r[3]/.09)**.5*.6;nh+=r[3]<.013
        a[i]=1-h/m;q=V[i]-tip
        if abs(q[0])<.021 and -.016<q[1]<.006 and -.035<q[2]<.002:ns[i]=nh/m   # 콧구멍 안
        if V[i][1]>1.56 and V[i][1]<1.70:
            s=0
            for d in D[::5]:
                r=bs.ray_cast(Ve(V[i]-N[i]*.0004),Ve(-d*.6-N[i]*.4),.03);s+=np.exp(-(r[3] if r[3] is not None else .03)/.0042)
            t[i]=s/8
    # 굵은 꼭짓점 값 → 촘촘한 꼭짓점
    nk=sm(.42,.80,ns);a=a*(1-.90*nk);t=t*(1-nk);a,t=H.S3@a,H.S3@t;return np.clip(a,0,1),np.clip(t,0,1)
