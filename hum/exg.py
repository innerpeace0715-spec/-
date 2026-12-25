# 옷 2판 굽기: 몸에 붙은 껍데기를 실제 옷처럼 (여유, 늘어짐, 주름, 두께, 깃, 단추, 지퍼, 허리띠, 신발 밑창)
# 쓰기 (hum 폴더에서): python3 exg.py geo 이름,이름|all  →  python3 exg.py maps [층,층]  →  python3 exg.py lod  →  python3 exg.py join
#   그림 꾸미기는 exm.py, 겹침 검사는 exk.py 에 있다
# 자료 약속은 그대로다: 뼈·가중치·부위 번호·층 번호·옛 좌표 계산(pk.legacy)이 쓰는 값들. 더한 것은 dl(면마다 세밀 단계), F1·F2(줄인 면), 새 층 4장, 그림 두 벌
import sys,os,pickle
os.chdir(os.path.dirname(os.path.abspath(__file__)))
from bk import *
import cv2
from scipy import ndimage as nd, sparse as sps
from scipy.spatial import cKDTree
OD='out/ex/';os.makedirs(OD+'g2',exist_ok=True);os.makedirs(OD+'tx2',exist_ok=True)
LAY.update(jkt=13,hod=14,puf=15,cot2=16)   # 새 층: 11·12 는 살이라 건너뛴다
FAB=dict(cotton=0,denim=1,knit=2,rib=3,wool=4,leather=5,nylon=6,fleece=7,rubber=8,metal=9)
sst=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
AI=lambda s:[ID[a+s] for a in('arm','for','atw','ftw','han','ixa','ixb','fga','fgb','tha','thb')]
LI=lambda s:[ID[a+s] for a in('thi','shi','foo','toe')]
I=np.interp
# ---------- 그물 ----------
class G:
    """조각 하나. 꼭짓점: V 보통 몸, Vf 뚱뚱한 몸, W 가중치, V0 늘이기 전 자리. 면: F, U(uv 번호), p 부위, l 층, dl 세밀 단계(0 늘, 1 가까이·중간, 2 가까이만). key: 그림을 굽는 본 이름"""
    va=('V','Vf','W','V0');fa=('p','l','dl')
    def __init__(s,a=None,key=''):
        s.N=None;s.x={};s.key=key;s.dg={}
        if a is None:return
        V,F,U,uv,Wt,D,p,l=a[:8];u=np.unique(F);r=np.full(len(V),-1);r[u]=np.arange(len(u));uu=np.unique(U);ru=np.full(len(uv),-1);ru[uu]=np.arange(len(uu))
        s.V=V[u].copy();s.Vf=(V+D)[u];s.W=Wt[u].copy();s.F=r[F];s.U=ru[U];s.uv=uv[uu].astype(np.float64);m=len(F);s.V0=s.V.copy()
        s.p=np.full(m,p,np.uint8);s.l=np.full(m,l,np.uint8);s.dl=np.zeros(m,np.uint8)
    def copy(s):
        o=G();o.__dict__.update({k:(v.copy() if isinstance(v,np.ndarray) else v) for k,v in s.__dict__.items()});o.x={k:v.copy() for k,v in s.x.items()};return o
    @property
    def n(s):return len(s.V)
def mk(V,Vf,W,F,uv,U,p,l,dl=0,key='',q=None):
    o=G();o.V=np.asarray(V,float);o.Vf=np.asarray(Vf,float);o.W=np.asarray(W,float);o.F=np.asarray(F,int).reshape(-1,3);o.U=np.asarray(U,int).reshape(-1,3);o.uv=np.asarray(uv,float);m=len(o.F);o.V0=o.V.copy()
    o.p=np.full(m,p,np.uint8);o.l=np.full(m,l,np.uint8);o.dl=np.full(m,dl,np.uint8);o.key=key
    if q is not None:o.x['q']=np.asarray(q,float)
    return o
def subdiv(g):
    """삼각형 하나를 넷으로. 자리·가중치·uv 는 가운데 값"""
    def mids(T,n):
        e=np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1);k,inv=np.unique(e,axis=0,return_inverse=True);return k,inv.reshape(3,-1).T+n
    ke,me=mids(g.F,g.n);ku,mu=mids(g.U,len(g.uv));o=g.copy()
    for v in G.va:a=getattr(g,v);setattr(o,v,np.concatenate([a,(a[ke[:,0]]+a[ke[:,1]])/2]))
    for kx,a in g.x.items():o.x[kx]=np.concatenate([a,(a[ke[:,0]]+a[ke[:,1]])/2])
    o.uv=np.concatenate([g.uv,(g.uv[ku[:,0]]+g.uv[ku[:,1]])/2])
    def four(T,m):return np.concatenate([np.stack([T[:,0],m[:,0],m[:,2]],1),np.stack([T[:,1],m[:,1],m[:,0]],1),np.stack([T[:,2],m[:,2],m[:,1]],1),m])
    o.F=four(g.F,me);o.U=four(g.U,mu)
    for v in G.fa:setattr(o,v,np.tile(getattr(g,v),4))
    o.N=None;return o
def edges(F):
    e=np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1);k,c=np.unique(e,axis=0,return_counts=True);return k,c
def lap(k,n):
    A=sps.coo_matrix((np.ones(len(k)*2),(np.concatenate([k[:,0],k[:,1]]),np.concatenate([k[:,1],k[:,0]]))),(n,n)).tocsr();d=np.asarray(A.sum(1)).ravel();return sps.diags(1/np.maximum(d,1))@A
def smooth(g,it=2,lam=.5,mu=-.53,names=('V','Vf')):
    """부피를 지키며 각진 곳을 편다. 가장자리는 가장자리끼리만"""
    k,c=edges(g.F);L=lap(k,g.n);kb=k[c==1];b=np.zeros(g.n,bool);b[kb.ravel()]=1;Lb=lap(kb,g.n) if len(kb) else L
    for nm in names:
        X=getattr(g,nm).copy()
        for _ in range(it):
            for f in(lam,mu):d=L@X-X;d[b]=(Lb@X-X)[b];X=X+f*d
        setattr(g,nm,X)
    return g
def loops(F):
    """가장자리 고리들 (차례대로 이은 꼭짓점 번호). 면의 돌아가는 방향을 따른다. 한 점에서 가장자리가 두 번 만나는 그물도 따라간다"""
    e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]);s=set(map(tuple,e.tolist()));nx={};out=[]
    for a,b in e.tolist():
        if (b,a) not in s:nx.setdefault(a,[]).append(b)
    while nx:
        a=next(iter(nx));lp=[a];b=nx[a].pop()
        if not nx[a]:del nx[a]
        while b!=a and b in nx:
            lp.append(b);c=nx[b].pop()
            if not nx[b]:del nx[b]
            b=c
        if len(lp)>2 and b==a:out.append(np.array(lp))
    return out
# ---------- 몸의 통 다섯 개 ----------
def limb(P,A,B,C):
    """관절 셋(어깨·팔꿈치·손목)을 잇는 통의 좌표: s 축 따라 간 길이(m), th 둘레 각(0 앞, +90도 팔은 아래·다리는 안쪽), r 축에서 거리, 바깥 방향"""
    u1=B-A;L1=np.linalg.norm(u1);u1=u1/L1;u2=C-B;L2=np.linalg.norm(u2);u2=u2/L2;n=u1+u2;n/=np.linalg.norm(n)
    t1=(P-A)@u1;t2=(P-B)@u2;s=np.minimum(t1,L1)+np.maximum(t2,0);w=sst(-.04,.04,(P-B)@n)[:,None]
    c=(A+np.outer(np.minimum(t1,L1),u1))*(1-w)+(B+np.outer(np.maximum(t2,0),u2))*w;d=P-c;r=np.linalg.norm(d,axis=1);ax=u1*(1-w)+u2*w;ax/=np.linalg.norm(ax,axis=1,keepdims=True)
    f=np.array([0,0,1.])-ax*ax[:,2:3];f/=np.linalg.norm(f,axis=1,keepdims=True);q=np.cross(ax,f);th=np.arctan2((d*q).sum(1),(d*f).sum(1));return s,th,r,d/np.maximum(r,1e-6)[:,None]
NS,NT=150,72
TH=(np.arange(NT)/NT*2*np.pi-np.pi)
class Body:
    """한 체형. 몸 겉면을 통마다 (길이, 각) 격자로 재 둔다. 신발도 다리 통에 넣어 바짓단이 신발을 비켜 가게 한다"""
    RNG=dict(t=(0.,1.7),a=(-.16,.66),l=(-.20,1.0))
    def __init__(s,g,fat=0,shoe=None):
        P=(BF if fat else BP)[g]/10;s.g=g;s.q=joints(P*10)/10;b=RG!=255;aw=W[:,AI('L')+AI('R')].sum(1);s.P=P;s.b=b;q=s.q
        s.La1=np.linalg.norm(q[ID['forL']]-q[ID['armL']]);s.La=s.La1+np.linalg.norm(q[ID['hanL']]-q[ID['forL']]);s.Ll1=np.linalg.norm(q[ID['shiL']]-q[ID['thiL']]);s.Ll=s.Ll1+np.linalg.norm(q[ID['fooL']]-q[ID['shiL']])
        t=b&(aw<.5)&(W[:,ID['head']]<.6);yy=np.linspace(0,1.7,86);zc=np.array([(lambda z:(z.min()+z.max())/2 if len(z) else np.nan)(P[t&(np.abs(P[:,1]-y)<.02),2]) for y in yy]);k=~np.isnan(zc);zc=np.interp(yy,yy[k],zc[k]);zc=nd.gaussian_filter1d(zc,2.5,mode='nearest');s.zc=lambda y:np.interp(y,yy,zc)
        s.G={};S,th,r,_=s.co('t',P[t]);s.G['t']=s.grid(S,th,r,'t')
        for sd in 'LR':
            m=b&(W[:,AI(sd)].sum(1)>.5)&(W[:,[ID[a+sd] for a in('ixa','ixb','fga','fgb','tha','thb')]].sum(1)<.3);S,th,r,_=s.co('a'+sd,P[m]);s.G['a'+sd]=s.grid(S,th,r,'a')
            m=b&(W[:,LI(sd)].sum(1)>.5)&(P[:,1]>.10);X=P[m]
            if shoe is not None:X=np.concatenate([X,shoe[fat][(shoe[fat][:,0]>0)==(sd=='L')]])
            S,th,r,_=s.co('l'+sd,X);s.G['l'+sd]=s.grid(S,th,r,'l')
    def L(s,kind):return dict(t=1.,a=s.La,l=s.Ll)[kind]
    def co(s,t,P):
        """통 t 에서의 좌표. 몸통은 s=높이 y"""
        if t=='t':dz=P[:,2]-s.zc(P[:,1]);r=np.hypot(P[:,0],dz);return P[:,1],np.arctan2(P[:,0],dz),r,np.stack([P[:,0],0*r,dz],1)/np.maximum(r,1e-6)[:,None]
        sd=t[1];k=1 if sd=='L' else -1;J=[s.q[ID[n+'L']] for n in(('arm','for','han') if t[0]=='a' else ('thi','shi','foo'))];S,th,r,d=limb(P*[k,1,1],*J);return S,th,r,d*[k,1,1]
    def pt(s,y,th,r):
        """몸통 좌표 → 자리"""
        y,th,r=np.broadcast_arrays(np.asarray(y,float),th,r);return np.stack([r*np.sin(th),y,s.zc(y)+r*np.cos(th)],-1)
    def grid(s,S,th,r,kind):
        a,b=s.RNG[kind];R=np.zeros((NS,NT));i=np.clip(np.round((S-a)/(b-a)*(NS-1)).astype(int),0,NS-1);j=np.round((th+np.pi)/(2*np.pi)*NT).astype(int)%NT;np.maximum.at(R,(i,j),r)
        m=R>0;ix=nd.distance_transform_edt(~m,return_distances=False,return_indices=True);R=R[ix[0],ix[1]];R=nd.maximum_filter(R,(3,3),mode=('nearest','wrap'));return nd.gaussian_filter(R,(1.2,1.2),mode=('nearest','wrap'))
def hullr(R,c=1.):
    """고리마다 볼록하게 감싼 반지름 (천은 몸의 오목한 곳을 건너뛴다)"""
    C=np.cos(TH[:,None]-TH[None]);h=(R[:,:,None]*C[None]).max(1);Ci=np.where(C>.15,C,np.nan);H=np.nanmin(h[:,None,:]/Ci[None],axis=2);return R+(np.maximum(H,R)-R)*c
def hang(R,k,ds,rev=False):
    """몸에서 튀어나온 곳 아래로는 천이 곧게 떨어진다. k: 1 m 내려갈 때 줄어들 수 있는 반지름"""
    R=R.copy();k=np.broadcast_to(np.asarray(k,float),(NS,));rg=range(NS-2,-1,-1) if not rev else range(1,NS)
    for i in rg:j=i+1 if not rev else i-1;R[i]=np.maximum(R[i],R[j]-k[i]*ds)
    return R
def samp(R,S,th,kind):
    a,b=Body.RNG[kind];S,th=np.broadcast_arrays(np.atleast_1d(np.asarray(S,float)),np.atleast_1d(np.asarray(th,float)));i=np.clip((S-a)/(b-a)*(NS-1),0,NS-1);j=(th+np.pi)/(2*np.pi)*NT;Rp=np.concatenate([R,R[:,:2]],1);return nd.map_coordinates(Rp,[i,j%NT],order=1,mode='nearest')
samp1=lambda R,y,t:float(samp(R,y,t,'t')[0])
def talpha(Wt):
    """꼭짓점이 어느 통에 얼마나 딸렸나"""
    a={'aL':sst(.12,.62,Wt[:,AI('L')].sum(1)),'aR':sst(.12,.62,Wt[:,AI('R')].sum(1)),'lL':sst(.2,.8,Wt[:,LI('L')].sum(1)),'lR':sst(.2,.8,Wt[:,LI('R')].sum(1))};a['t']=np.clip(1-sum(a.values()),0,1);return a
def svals(kind):a,b=Body.RNG[kind];return np.linspace(a,b,NS)
def galpha(g,rec,skirt=False):
    al=talpha(g.W);g.x['al']=np.stack([al[k] for k in('t','aL','aR','lL','lR')],1)
    if skirt:al={'t':np.ones(g.n)}
    for k in list(al):
        if k!='t' and k[0] not in rec:al['t']=np.clip(al['t']+al.pop(k),0,1)
    return al
def drape(g,B,Bf,rec,skirt=False,like=None,off=0.):
    """통마다 '몸을 감싼 반지름 + 여유'를 구해 그만큼 바깥으로 옮긴다.
    rec[통 종류]=dict(ease=f(s,th) 여유(팔다리는 s 가 0 뿌리~1 끝), k=f(s) 늘어질 때 줄어드는 정도, c 오목한 곳을 건너뛰는 정도, cap=f 조임, fold=f(S,th,통,몸) 큰 주름)
    like: 다른 조각이 쓴 이동량을 그대로 쓴다 (속옷, 단추처럼 겉감에 붙어 가는 것)"""
    al=galpha(g,rec,skirt)
    for nm,BB in(('V',B),('Vf',Bf)):
        X=getattr(g,nm);D=np.zeros_like(X)
        for t,a in al.items():
            kind=t[0]
            if kind not in rec or a.max()<=0:continue
            rc=rec[kind];S,th,r,dr=BB.co(t,X);sv=svals(kind);ds=sv[1]-sv[0];Ln=BB.L(kind)
            if like is not None:dgr=like.dg[(nm,t)]
            else:
                Rb=hullr(BB.G[t],rc.get('c',1.));Rg=Rb+rc['ease'](sv[:,None]/Ln,TH[None])
                it=int(np.searchsorted(sv,S[a>.5].max()+.012)) if kind=='t' and g.p[0]==2 and (a>.5).any() else NS   # 아래옷은 허리에서부터 늘어진다 (가슴에서부터가 아니다)
                Rg[it:]=0
                if 'k' in rc:Rg=hang(Rg,rc['k'](sv/Ln),ds,rev=kind!='t')
                if 0<it<NS:Rg[it:]=Rg[it-1]
                if 'cap' in rc:Rg=np.minimum(Rg,Rb+rc['cap'](sv[:,None]/Ln,TH[None]))
                Rg=nd.gaussian_filter(Rg,(rc.get('sm',1.5),1.5),mode=('nearest','wrap'))
                # 옷 자체의 반지름을 펴서 바탕으로 삼는다. 깃처럼 겹친 부분은 바탕과의 차이를 그대로 지닌다
                m=a>.5;Rs=np.zeros((NS,NT));Cn=np.zeros((NS,NT));ra,rb=Body.RNG[kind];i=np.clip(np.round((S[m]-ra)/(rb-ra)*(NS-1)).astype(int),0,NS-1);j=np.round((th[m]+np.pi)/(2*np.pi)*NT).astype(int)%NT;np.add.at(Rs,(i,j),r[m]);np.add.at(Cn,(i,j),1)
                w=nd.gaussian_filter(Cn,(2.5,2.5),mode=('nearest','wrap'));Rs=nd.gaussian_filter(Rs,(2.5,2.5),mode=('nearest','wrap'))/np.maximum(w,1e-6);ok=w>.02;ix=nd.distance_transform_edt(~ok,return_distances=False,return_indices=True);Rs=Rs[ix[0],ix[1]]
                dgr=Rg-Rs;g.dg[(nm,t)]=dgr;g.dg[(nm,t,'Rg')]=Rg
            d=samp(dgr,S,th,kind)+off
            if 'fold' in rc:d=d+rc['fold'](S,th,t,BB)
            D+=dr*(d*a)[:,None]
        if 'a' in rec and not skirt:
            for k_ in(1,-1):ap=BB.q[ID['armL']]*[k_,1,1]+[-.015*k_,-.065,0];D*=(1-.72*np.exp(-(np.linalg.norm(X-ap,axis=1)/.07)**2))[:,None]
        if len(al)>1:
            mx=np.max(np.stack(list(al.values())),0)<.97;ke,_=edges(g.F);Lm=lap(ke,g.n)
            for _ in range(3):D[mx]=(D+.6*(Lm@D-D))[mx]
        setattr(g,nm,X+D)
    return g
# ---------- 두께: 가장자리를 안으로 접어 넣는다 ----------
def lframe(g,lp,nm='V'):
    """고리 꼭짓점마다 (자리, 겉 방향, 옷 안쪽으로 가는 방향)"""
    X=getattr(g,nm);N=vn(X,g.F);P=X[lp];tg=np.roll(P,-1,0)-np.roll(P,1,0);tg/=np.maximum(np.linalg.norm(tg,axis=1,keepdims=True),1e-9);opp=np.zeros((g.n,3));cnt=np.zeros(g.n);cen=X[g.F].mean(1)
    for c in range(3):np.add.at(opp,g.F[:,c],cen);np.add.at(cnt,g.F[:,c],1)
    inn=opp[lp]/np.maximum(cnt[lp],1)[:,None]-P;inn-=tg*(inn*tg).sum(1,keepdims=True);inn-=N[lp]*(inn*N[lp]).sum(1,keepdims=True);inn/=np.maximum(np.linalg.norm(inn,axis=1,keepdims=True),1e-9)
    Nl=N[lp]
    for _ in range(2):
        inn=(np.roll(inn,1,0)+2*inn+np.roll(inn,-1,0));inn/=np.maximum(np.linalg.norm(inn,axis=1,keepdims=True),1e-9);Nl=(np.roll(Nl,1,0)+2*Nl+np.roll(Nl,-1,0));Nl/=np.maximum(np.linalg.norm(Nl,axis=1,keepdims=True),1e-9)
    return P,Nl,inn
def rim(g,lp,th=.003,depth=.018,dl=1):
    """고리 lp 를 따라 두께 면과 안쪽으로 접힌 면을 붙인다"""
    n=g.n;k=len(lp);P,N,inn=lframe(g,lp,'V');Pf,Nf,innf=lframe(g,lp,'Vf')
    A=P-N*th;Bq=A+inn*depth-N*.0015;Af=Pf-Nf*th;Bf=Af+innf*depth-Nf*.0015;de={}
    for fi,f in enumerate(g.F):
        for c in range(3):de[(f[c],f[(c+1)%3])]=(fi,c)
    uv=[];F=[];U=[];nu=len(g.uv);f0=de[(lp[0],lp[1])][0];pp,ll=g.p[f0],g.l[f0]
    for i in range(k):
        j=(i+1)%k;a0,a1=lp[i],lp[j];fi,c=de[(a0,a1)];ua0,ua1=g.U[fi][c],g.U[fi][(c+1)%3];uc=g.uv[g.U[fi]].mean(0);q=nu+len(uv)
        uv+=[g.uv[ua0]+(uc-g.uv[ua0])*.12,g.uv[ua1]+(uc-g.uv[ua1])*.12,g.uv[ua0]+(uc-g.uv[ua0])*.6,g.uv[ua1]+(uc-g.uv[ua1])*.6]
        b0,b1=n+i,n+j;c0,c1=n+k+i,n+k+j;F+=[(a1,a0,b0),(a1,b0,b1),(b1,b0,c0),(b1,c0,c1)];U+=[(ua1,ua0,q),(ua1,q,q+1),(q+1,q,q+2),(q+1,q+2,q+3)]
    for v,a in(('V',np.concatenate([A,Bq])),('Vf',np.concatenate([Af,Bf])),('W',np.concatenate([g.W[lp]]*2)),('V0',np.concatenate([g.V0[lp]]*2))):setattr(g,v,np.concatenate([getattr(g,v),a]))
    for kx in list(g.x):g.x[kx]=np.concatenate([g.x[kx],g.x[kx][lp],g.x[kx][lp]])
    m=len(F);g.F=np.concatenate([g.F,np.array(F)]);g.U=np.concatenate([g.U,np.array(U)]);g.uv=np.concatenate([g.uv,np.array(uv)]);g.p=np.concatenate([g.p,np.full(m,pp,np.uint8)]);g.l=np.concatenate([g.l,np.full(m,ll,np.uint8)]);g.dl=np.concatenate([g.dl,np.full(m,dl,np.uint8)]);g.N=None;return g
def lclass(g,lp):
    """고리가 어디 것인지: neck 목, cufL/cufR 소매 끝, hem 밑단, legL/legR 바짓단, waist 허리, open 앞섶까지 이어진 긴 고리"""
    P=g.V[lp];c=P.mean(0);al=g.x['al'][lp].mean(0);L=np.linalg.norm(np.roll(P,-1,0)-P,axis=1).sum()
    if al[1]>.6:return 'cufL'
    if al[2]>.6:return 'cufR'
    if g.p[0]==2:
        if c[1]>.9 and P[:,1].min()>.85:return 'waist'
        if np.abs(P[:,0]).min()>.01 and L<.9:return 'legL' if c[0]>0 else 'legR'
        return 'hem'
    if P[:,1].max()-P[:,1].min()>.35:return 'open'
    if c[1]>1.38 and np.abs(P[:,0]).max()<.16:return 'neck'
    return 'hem'
def dist_loop(g,lp):
    """꼭짓점마다 고리까지의 거리 (박음질 자리를 잡을 때 쓴다)"""
    P=g.V0[lp];Q=np.concatenate([P*(1-t)+np.roll(P,-1,0)*t for t in(0,.25,.5,.75)]);return cKDTree(Q).query(g.V0)[0]
def finish(o,rims=None,th=.003,depth=.02):
    """가장자리를 찾아 이름 붙이고 두께를 준다. 돌려주는 것: {이름: 고리}"""
    ls=loops(o.F);R={}
    for lp in ls:
        c=lclass(o,lp);k=c
        while k in R:k+='_'
        R[k]=lp;d=dist_loop(o,lp);o.x['d_'+c]=np.minimum(o.x.get('d_'+c,9.),d)
    for k,lp in R.items():
        c=k.rstrip('_')
        if rims is None or c in rims or c[:3] in rims:
            if c[:3]=='leg':
                for nm in('V','Vf'):   # 바짓단 고리를 고르게 편다 (접어 넣은 면이 삐져나오지 않게)
                    X=getattr(o,nm);P=X[lp].copy()
                    for _ in range(3):P=.5*P+.25*(np.roll(P,1,0)+np.roll(P,-1,0))
                    X[lp]=P
            a=(rims or {}).get(c,(rims or {}).get(c[:3],(th,depth)));rim(o,lp,a[0],a[1])
    return R
# ---------- 살 ----------
def skinG(g,regs,hide,keepnear=None,d=.05,extra=None,bare=0):
    """드러나는 살. keepnear: 소매·목 구멍 자리. 그 둘레의 살은 옷 속으로 조금 더 이어 둔다 (헐거워진 소매 속이 비지 않게)"""
    hide=set(hide);P=BP[g]/10
    if bare:q_=JX[g]/10;hide={i for i in hide if not (W[i][[ID[x+s] for x in('for','ftw','han') for s in 'LR']].sum()>.02 or W[i][[ID[x+s] for x in('arm','atw') for s in 'LR']].sum()>.5 and min(np.linalg.norm(P[i]-q_[ID['for'+s]]) for s in 'LR')<.11)}
    if keepnear is not None and len(keepnear):
        dd,_=cKDTree(keepnear).query(P);hide-=set(np.nonzero(dd<d)[0].tolist())
    s=skin(g,list(regs),hide,extra=extra);o=G(s[:8],'skin');u=np.unique(s[1]);o.N=s[8][u];return o
# ---------- 마무리 ----------
def done(parts):
    """조각들을 body.pkl 과 같은 꼴로 모은다"""
    L=[]
    for g in parts:
        N=g.N if g.N is not None else vn(g.V,g.F);k=np.stack([g.F.ravel(),g.U.ravel()],1);u,first,i=np.unique(k,axis=0,return_index=True,return_inverse=True);i=i.ravel()
        L.append(dict(V=g.V[u[:,0]],N=N[u[:,0]],uv=g.uv[u[:,1]].astype(np.float32),W=g.W[u[:,0]],D=(g.Vf-g.V)[u[:,0]],p=np.repeat(g.p,3)[first],l=np.repeat(g.l,3)[first],F=i.reshape(-1,3),dl=g.dl))
    o=0;R={k:np.concatenate([x[k] for x in L]) for k in('V','N','uv','W','D','p','l','dl')};F=[]
    for x in L:F.append(x['F']+o);o+=len(x['V'])
    R['F']=np.concatenate(F);return R
_BC={}
def bodies(g,shoe=None,key=None):
    k=(g,key)
    if k not in _BC:_BC[k]=(Body(g,0,shoe),Body(g,1,shoe))
    return _BC[k]
# ---------- 큰 주름 ----------
def wob(th,seed,n=(2,3,5)):
    """둘레를 따라 고르지 않게 흔들리는 값 (-1~1)"""
    r=np.random.RandomState(seed);return sum(np.sin(th*k+r.uniform(0,6.28))*a for k,a in zip(n,(.5,.3,.2)))
def wrap(a):return (a+np.pi)%(2*np.pi)-np.pi
def rings(s,th,s0,w,lam,amp,seed,side=0.,sidew=9.):
    """s0 둘레에 눌려 접힌 주름 고리. side: 주름이 깊은 쪽의 각"""
    e=np.exp(-((s-s0)/w)**2);a=1. if sidew>6 else .3+.7*np.exp(-(wrap(th-side)/sidew)**2);ph=(s-s0)/lam*2*np.pi+1.4*wob(th,seed);return amp*e*a*(np.cos(ph)*.8+.2*np.cos(ph*2.1+1))*(.75+.25*wob(th,seed+7))
asy=lambda th,lo=.4:1-.28*np.sin(th)   # 소매는 위쪽이 팔에 얹히고 아래로 처진다
def Tb(*kv):
    ys,vs=kv[0::2],kv[1::2];return lambda y,th=0.:I(y,ys,vs)+0*th
def afold(elb=.005,cuf=.005,seed=3):
    """긴소매: 팔꿈치 안쪽과 소매 끝 위에 접힌 주름"""
    return lambda S,th,t,B:rings(S,th,B.La1,.055,.036,elb,seed+ord(t[1]),side=.2,sidew=1.3)+rings(S,th,B.La-.075,.045,.027,cuf,seed+5+ord(t[1]))+rings(S,th,B.La1*.45,.06,.05,elb*.5,seed+9,side=1.6,sidew=1.2)
def tfold(blouse=.0,y0=.99,drag=.004,waves=.0,seed=1,yh=.92):
    """몸통: 밑단 위에 부푼 주름, 겨드랑이에서 내려오는 주름, 밑단의 세로 물결"""
    def f(y,th,t,B):
        d=0*y
        if blouse:d=d+blouse*np.exp(-((y-y0)/.035)**2)*(.6+.5*wob(th,seed,(3,5,8)))+rings(y,th,y0+.03,.04,.033,blouse*.55,seed+2)
        if drag:d=d+drag*np.exp(-((np.abs(th)-1.75)/.55)**2)*sst(1.02,1.12,y)*sst(1.34,1.22,y)*np.cos((y+.05*np.sign(th)*th)/.043*2*np.pi+np.sign(th))
        if waves:d=d+waves*sst(yh+.22,yh,y)*wob(th,seed+4,(5,8,11))
        return d
    return f
def lfold(knee=.004,stack=.007,seed=5,crease=0.,hem=.0,brk=0.):
    """바지: 무릎 뒤, 발목 위에 쌓인 주름, 앞뒤 줄, 구두 위에서 한 번 꺾임"""
    def f(S,th,t,B):
        k=seed+ord(t[1]);d=rings(S,th,B.Ll1+.01,.07,.042,knee,k,side=np.pi,sidew=1.4)+rings(S,th,B.Ll1-.03,.05,.06,knee*.6,k+3,side=0,sidew=1.2)
        if stack:d=d+rings(S,th,B.Ll-.085-hem,.06,.031,stack,k+1)*sst(B.Ll-hem+.0,B.Ll-hem-.03,S)
        if brk:d=d-brk*np.exp(-((S-(B.Ll-.10))/.022)**2)*np.exp(-(wrap(th)/1.0)**2)+brk*.6*np.exp(-((S-(B.Ll-.055))/.02)**2)*np.exp(-(wrap(th)/1.0)**2)
        if crease:d=d+crease*(np.exp(-(wrap(th)/.13)**2)+np.exp(-(wrap(th-np.pi)/.13)**2))*sst(.10,.2,S)
        d=d+.0035*np.exp(-(S/.09)**2)*np.exp(-(wrap(th-.6)/.8)**2)*np.cos(th*9+S*30)
        return d
    return f
# ---------- 옷 본 ----------
def base(outf,g,cs,part,layer,key,sub=1,edit=None,keep=None,sm=2):
    a=garm(outf,g,cs,part,layer,keep=keep);dele=a[8];a=list(a[:8])
    if edit:a=edit(a,g)
    o=G(a,key)
    for _ in range(sub):o=subdiv(o)
    if sm:smooth(o,sm)
    o.V0=o.V.copy();return o,dele
def gsurf(g,BB,nm='V'):
    """옷 몸통 겉면의 반지름 격자 (단추·허리띠·모자를 얹을 자리를 잰다)"""
    X=getattr(g,nm);m=g.x['al'][:,0]>.5;S,th,r,_=BB.co('t',X[m]);R=np.zeros((NS,NT));ra,rb=Body.RNG['t'];i=np.clip(np.round((S-ra)/(rb-ra)*(NS-1)).astype(int),0,NS-1);j=np.round((th+np.pi)/(2*np.pi)*NT).astype(int)%NT;np.maximum.at(R,(i,j),r)
    ok=R>0;ix=nd.distance_transform_edt(~ok,return_distances=False,return_indices=True);R=R[ix[0],ix[1]];return nd.gaussian_filter(nd.maximum_filter(R,(3,3),mode=('nearest','wrap')),(1.,1.),mode=('nearest','wrap'))
def npath(g,lp,BB,nm,n):
    X=getattr(g,nm)[lp];y,th,r,_=BB.co('t',X);o=np.argsort(th);t=np.arange(n)/n*2*np.pi-np.pi;f=lambda a:nd.gaussian_filter1d(np.interp(t,th[o],a[o],period=2*np.pi),1.2,mode='wrap');return t,f(y),f(r)
def strip(P,Pf,Wn,rect,p,l,key,dl=0,closed=True,flip=False):
    """자리 [고리 n, 단면 k, 3] 를 띠로 잇는다. uv 는 rect=(u0,v0,u1,v1) 안에 고리 방향 u, 단면 방향 v"""
    n,k=P.shape[:2];V=P.reshape(-1,3);Vf=Pf.reshape(-1,3);nn=n+1 if closed else n;al=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(np.concatenate([P[:,k//2],P[:1,k//2]]) if closed else P[:,k//2],axis=0),axis=1))]);ac=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(P,axis=1),axis=2).mean(0))])
    u0,v0,u1,v1=rect;uv=np.array([[u0+(u1-u0)*al[i]/max(al[-1],1e-9),v0+(v1-v0)*ac[j]/max(ac[-1],1e-9)] for i in range(nn) for j in range(k)]);F=[];U=[]
    for i in range(n if closed else n-1):
        for j in range(k-1):
            a=i*k+j;b=((i+1)%n)*k+j;ua=i*k+j;ub=(i+1)*k+j;F+=[(a,b,a+1),(b,b+1,a+1)];U+=[(ua,ub,ua+1),(ub,ub+1,ua+1)]
    F=np.array(F);U=np.array(U)
    if flip:F=F[:,::-1];U=U[:,::-1]
    q=np.array([[al[i],ac[j],al[-1],ac[-1]] for i in range(n) for j in range(k)]);return mk(V,Vf,Wn.reshape(n*k,-1),F,uv,U,p,l,dl,key,q)
def collar(o,lp,B,Bf,prof,rect,p,l,key,n=44,dl=0,wneck=.5):
    """목선에서 올라가는 깃. prof(t,y0,r0,rn)->[(높이, 반지름),...] : rn(y)=그 높이의 목 반지름"""
    Ps=[]
    for nm,BB in(('V',B),('Vf',Bf)):
        t,y0,r0=npath(o,lp,BB,nm,n);Ps.append(np.array([BB.pt(*np.array([(y,t[i],r) for y,r in prof(t[i],y0[i],r0[i],lambda y,i=i:samp1(BB.G['t'],y,t[i]))]).T) for i in range(n)]))
    P,Pf=Ps;tr=cKDTree(o.V[lp]);_,ix=tr.query(P.reshape(-1,3));Wl=o.W[lp][ix];h=np.clip((P.reshape(-1,3)[:,1]-o.V[lp][ix][:,1])/.05,0,1)[:,None]*wneck;Wn=np.zeros((1,NB));Wn[0,ID['neck']]=.6;Wn[0,ID['chest']]=.4;return strip(P,Pf,Wl*(1-h)+Wn*h,rect,p,l,key,dl)
def cr(pts,m=3):
    """꺾은선을 부드러운 곡선으로 (점 사이를 m 등분)"""
    p=np.array(pts,float);q=np.concatenate([p[:1],p,p[-1:]]);o=[]
    for i in range(len(p)-1):
        for t in np.arange(m)/m:a,b,c,d=q[i],q[i+1],q[i+2],q[i+3];o.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
    o.append(p[-1]);return np.array(o)
def onsurf(o,x,y,front=True):
    """옷 앞(또는 뒤) 겉면에서 (x,y) 에 가장 가까운 꼭짓점 번호"""
    m=(o.x['al'][:,0]>.6)&((o.V[:,2]>.0)==front) if front is not None else np.ones(o.n,bool);ix=np.nonzero(m)[0];d=np.hypot(o.V[ix,0]-x,o.V[ix,1]-y);c=ix[d<d.min()+.012];return c[np.argmax(o.V[c,2]*(1 if front else -1))]
def disc(o,vi,r,h,rect,p,l,key,dl=2,seg=8,up=.0008,off=(0,0)):
    """단추: 겉면 꼭짓점 vi 자리에 얹는 납작한 원판"""
    Vs=[]
    for nm in('V','Vf'):
        X=getattr(o,nm);N=vn(X,o.F)[vi];c=X[vi]+N*up;a=np.cross(N,[0,1,0]);a/=np.linalg.norm(a);b=np.cross(N,a);c=c+a*off[0]+b*off[1];an=np.arange(seg)/seg*2*np.pi
        Vs.append(np.concatenate([[c+(a*np.cos(t)+b*np.sin(t))*r for t in an],[c+(a*np.cos(t)+b*np.sin(t))*r*.86+N*h for t in an],[c+N*h*.8]]))
    u0,v0,u1,v1=rect;cu=np.array([(u0+u1)/2,(v0+v1)/2]);ru=(u1-u0)/2;an=np.arange(seg)/seg*2*np.pi;uv=np.concatenate([cu+np.stack([np.cos(an),np.sin(an)],1)*ru*.98,cu+np.stack([np.cos(an),np.sin(an)],1)*ru*.84,[cu]]);F=[]
    for i in range(seg):j=(i+1)%seg;F+=[(i,j,seg+i),(j,seg+j,seg+i),(seg+i,seg+j,2*seg)]
    F=np.array(F);V,Vf=Vs
    if (vn(V,F)[2*seg]*vn(o.V,o.F)[vi]).sum()<0:F=F[:,::-1]
    return mk(V,Vf,np.repeat(o.W[vi][None],len(V),0),F,uv,F,p,l,dl,key)
def box(c,cf,ax,sz,Wv,rect,p,l,key,dl=2):
    """작은 상자 (지퍼 손잡이, 버클 살). ax: 세 축 [3,3], sz: 반 길이 셋"""
    S=np.array([[i,j,k] for i in(-1,1) for j in(-1,1) for k in(-1,1)],float)*sz;V=c+S@ax;Vf=cf+S@ax;F=np.array([(0,1,3),(0,3,2),(4,6,7),(4,7,5),(0,4,5),(0,5,1),(2,3,7),(2,7,6),(0,2,6),(0,6,4),(1,5,7),(1,7,3)])
    u0,v0,u1,v1=rect;uv=np.array([[u0+(u1-u0)*(.5+.45*s[0]/1),v0+(v1-v0)*(.5+.45*s[1])] for s in np.sign(S)]);return mk(V,Vf,np.repeat(Wv[None],8,0),F,uv,F,p,l,dl,key)
def sweep(o,lp,prof,rect,p,l,key,dl=1,sel=None):
    """허리 고리를 따라 가는 띠 (허리띠). prof: [(안쪽으로 간 거리, 겉으로 뜬 높이)]"""
    P,N,inn=lframe(o,lp,'V');Pf,Nf,innf=lframe(o,lp,'Vf');A=np.array([[P[i]+inn[i]*a+N[i]*b for a,b in prof] for i in range(len(lp))]);Af=np.array([[Pf[i]+innf[i]*a+Nf[i]*b for a,b in prof] for i in range(len(lp))]);Wn=np.repeat(o.W[lp][:,None],len(prof),1)
    return strip(A,Af,Wn,rect,p,l,key,dl,flip=True)
def orient(pt,ref):
    """면이 ref 쪽을 보게 뒤집는다"""
    if (vn(pt.V,pt.F)*ref).sum()<0:pt.F=pt.F[:,::-1].copy();pt.U=pt.U[:,::-1].copy()
    return pt
# 새로 만든 부품이 그림에서 차지하는 칸 (u0,v0,u1,v1). exg.py occ 로 겹치지 않는지 본다
RECT=dict(c04=dict(belt=(.02,.586,.80,.614),metal=(.89,.03,.95,.09),loop=(.89,.11,.95,.20)),
 eleg=dict(belt=(.755,.47,.99,.50),metal=(.76,.40,.82,.46),loop=(.84,.37,.90,.46),btn=(.92,.40,.97,.45)),
 c02=dict(col=(.02,.40,.78,.56)),jkt=dict(col=(.02,.44,.78,.56),inner=(.02,.30,.50,.42),metal=(.60,.30,.68,.38)),
 hod=dict(hood=(.02,.20,.74,.56),inner=(.02,.06,.50,.18),cord=(.55,.06,.61,.18)),puf=dict(col=(.02,.38,.78,.56),inner=(.02,.24,.50,.36),metal=(.60,.24,.68,.32)),
 cot2=dict(m=(.02,.54,.98,.98),f=(.02,.08,.98,.52),btn=(.02,.01,.08,.07)),c03=dict(btn=(.30,.90,.35,.95)),fel=dict(btn=(.02,.90,.07,.95)),fsuit=dict(btn=(.70,.72,.75,.77)),c05=dict(btn=(.05,.05,.10,.10)))
def arec(tab,cuf=0.,k=.10,fold=None,lo=.4,c0=.86):
    d=dict(ease=lambda s,th:tab(s)*asy(th,lo),k=lambda s:0*s+k,c=1.)
    if cuf:d['cap']=lambda s,th:I(s,[c0,c0+.035],[9.,cuf])+0*th
    if fold:d['fold']=fold
    return d
def trec(tab,k=.06,cap=None,fold=None,c=1.):
    d=dict(ease=lambda y,th=0.:tab(y)*(1-.42*np.exp(-((np.abs(th)-np.pi/2)/.55)**2)*sst(1.0,1.1,y)*sst(1.42,1.32,y)),k=(k if callable(k) else (lambda y:0*y+k)),c=c)
    if cap:d['cap']=lambda y,th:I(y,[cap[0],cap[0]+.025],[cap[1],9.])+0*th
    if fold:d['fold']=fold
    return d
def top2(g,src,layer,key,rec,sub=1,edit=None,rims=None,regs=(2,4,5,6),bare=0,mid=None,post=None,sm=2,wfix=None):
    B,Bf=bodies(g);o,dele=base(src[0],g,src[1],1,LAY[layer],key,sub=sub,edit=edit,sm=sm)
    if wfix:wfix(o)
    rec=rec(o) if callable(rec) else rec;drape(o,B,Bf,rec)
    if mid:mid(o,B,Bf)
    R=finish(o,rims);parts=[o]
    if post:parts+=post(o,R,B,Bf)
    kp=[o.V0[lp][o.V0[lp][:,1]>(1.36 if k[:4]=='open' else 0)] for k,lp in R.items() if k[:3] in('cuf','nec','ope')];parts.append(skinG(g,regs,dele,np.concatenate(kp) if kp else None,bare=bare));return parts
def yhem(o):return o.V[o.x['al'][:,0]>.5 if 'al' in o.x else slice(None)][:,1].min() if 'al' in o.x else o.V[np.abs(o.V[:,0])<.2][:,1].min()
TEE_A=lambda:arec(Tb(-.3,.008,.15,.016,.75,.030),lo=.35,k=.02)
def tee(g):
    src=('male_casualsuit04',[0],'c04') if g=='m' else ('female_casualsuit02',[2],'fc02')
    rec=dict(t=trec(Tb(.90,.034,1.0,.032,1.15,.026,1.30,.016,1.42,.010,1.50,.006),k=lambda y:I(y,[.9,1.2,1.4],[.06,.08,.5]),fold=tfold(drag=.003,waves=.004,yh=.95)),a=TEE_A())
    return top2(g,src,src[2],src[2]+':tee',rec,rims=dict(neck=(.0045,.012),cuf=(.0028,.02),hem=(.0028,.02)))
SW=('male_casualsuit02',[1])
LNG_A=lambda e=1.,cuf=.008,f=(.005,.006),lo=.4:arec(lambda s:Tb(-.3,.010,.2,.020,.5,.024,.8,.022,1.,.020)(s)*e,cuf=cuf,fold=afold(*f),lo=lo)
def ringcol(o,R,B,Bf,prof,layer,p=1,slot='col',key=None,dl=0):
    c=collar(o,R['neck'],B,Bf,prof,RECT[layer][slot],p,LAY[layer],key or layer+':'+slot,dl=dl);return c
def innertee(o,R,B,Bf,layer):
    """겉옷 목 안에 보이는 속 티셔츠의 목둘레. 깃 뒤가 뚫려 보이지 않게 막는다"""
    return ringcol(o,R,B,Bf,lambda t,y0,r0,rn:[(y0-.035,r0-.006),(y0-.012,(r0+rn(y0))/2-.003),(y0+.010,rn(y0+.010)+.0045),(y0+.017,rn(y0+.017)+.0065),(y0+.020,rn(y0+.02)+.003)],layer,p=4,slot='inner',dl=1)
def lng(g,ttl=False):
    def rec(o):yh=yhem(o);return dict(t=trec(lambda y,th=0.:I(y-yh,[-.05,.01,.05,.2,.4,.52,.60],[.012,.014,.040 if not ttl else .030,.036 if not ttl else .028,.022,.012,.007])+0*th,k=.05,cap=(yh+.045,.024),fold=tfold(blouse=.007 if not ttl else .005,y0=yh+.075,drag=.004)),a=LNG_A(1. if not ttl else .85))
    def post(o,R,B,Bf):
        if not ttl:return []
        return [ringcol(o,R,B,Bf,lambda t,y0,r0,rn:[(y0-.012,r0+.001),(y0+.006,rn(y0+.006)+.014),(y0+.048,rn(y0+.048)+.0125),(y0+.056,rn(y0+.054)+.009),(y0+.052,rn(y0+.052)+.004),(y0+.015,rn(y0+.015)+.004)],'c02')]
    return top2(g,SW,'c02','c02:lng',rec,rims=dict(neck=(.0045,.012),cuf=(.004,.015),hem=(.004,.02)),post=post)
def zipper(o,B,Bf,layer,y):
    """지퍼 손잡이: 앞 가운데 y 높이에 작은 고리와 손잡이"""
    vi=onsurf(o,0.,y);N=vn(o.V,o.F)[vi];ax=np.array([np.cross([0,1,0],N),[0,1,0],N]);ax[0]/=np.linalg.norm(ax[0]);c=o.V[vi]+N*.004;cf=o.Vf[vi]+N*.004;r=RECT[layer]['metal']
    return [box(c,cf,ax,np.array([.0045,.006,.0022]),o.W[vi],r,1,LAY[layer],layer+':metal'),box(c-ax[1]*.019+N*.001,cf-ax[1]*.019+N*.001,ax,np.array([.003,.013,.0012]),o.W[vi],r,1,LAY[layer],layer+':metal')]
def jkt(g):
    def rec(o):yh=yhem(o);return dict(t=trec(lambda y,th=0.:I(y-yh,[-.05,.01,.055,.2,.4,.52,.60],[.014,.016,.052,.048,.034,.020,.014])+0*th,k=.05,cap=(yh+.05,.026),fold=tfold(blouse=.009,y0=yh+.085,drag=.005)),a=LNG_A(1.3,cuf=.010,f=(.006,.007),lo=.5))
    def post(o,R,B,Bf):
        def prof(t,y0,r0,rn):
            hf=sst(.10,.8,abs(t));H=.048*(.30+.70*hf);R1=rn(y0+.02)+.021;return [(y0-.012,r0+.002),(y0+.004,r0+.004),(y0+H*.55,R1+.004),(y0+H,R1+.002),(y0+H+.004,R1-.003),(y0+H-.002,R1-.007),(y0+.004,max(R1-.010,rn(y0)+.006)),(y0-.014,r0-.007)]
        y0=o.V[R['neck']][o.V[R['neck']][:,2]>0][:,1].min();return [ringcol(o,R,B,Bf,prof,'jkt'),innertee(o,R,B,Bf,'jkt')]+zipper(o,B,Bf,'jkt',y0-.035)
    return top2(g,SW,'jkt','jkt:body',rec,rims=dict(cuf=(.004,.015),hem=(.004,.02)),post=post)
def hoodpart(o,R,B,Bf):
    """목 뒤로 넘겨 쓴 모자: 목 옆으로 올라와 뒤에서 주머니처럼 늘어진다"""
    n=48;Ps=[]
    for nm,BB in(('V',B),('Vf',Bf)):
        t,y0,r0=npath(o,R['neck'],BB,nm,n);Rs=gsurf(o,BB,nm);rows=[]
        for i in range(n):
            bk=(1-np.cos(t[i]))/2;f=.30+.70*bk**.8;rn=lambda y:samp1(BB.G['t'],y,t[i]);rs=lambda y:samp1(Rs,y,t[i]);y=y0[i];r=r0[i]
            c=[(y-.014,r+.001),(y+.010*f,max(rn(y+.01)+.016,r-.004)),(y+(.030+.030*bk)*f,rn(y+.03)+.018+.030*bk),(y+(.034+.026*bk)*f,rn(y+.03)+.030+.062*bk),(y+.010-.050*bk,max(rs(y+.01-.05*bk)+.012+.044*bk,r+.012)),(y-.016-.115*bk,rs(y-.016-.115*bk)+.016+.040*bk),(y-.030-.150*bk,rs(y-.03-.15*bk)+.010+.012*bk),(y-.034-.158*bk,rs(y-.034-.158*bk)+.001)]
            rows.append(BB.pt(*np.concatenate([cr(c,2).T[:1],np.full((1,15),t[i]),cr(c,2).T[1:]])))
        Ps.append(np.array(rows))
    P,Pf=Ps;_,ix=cKDTree(o.V).query(P.reshape(-1,3));return strip(P,Pf,o.W[ix].reshape(n,P.shape[1],-1),RECT['hod']['hood'],1,LAY['hod'],'hod:hood')
def cords(o,B,Bf):
    """모자 끈 두 가닥: 가슴 위로 늘어진 납작한 띠와 끝 마개"""
    out=[]
    for sx in(-1,1):
        ys=[1.405,1.385,1.36,1.335,1.31,1.29+.012*sx,1.275+.012*sx];vi=[onsurf(o,sx*(.026+.006*k/6),y) for k,y in enumerate(ys)];P=[];Pf=[]
        for k,v in enumerate(vi):
            N=vn(o.V,o.F)[v];a=np.cross([0,1,0],N);a/=np.linalg.norm(a);h=.004+.003*np.sin(k/6*np.pi)
            for X,L in((o.V,P),(o.Vf,Pf)):L.append([X[v]+N*h-a*.0035,X[v]+N*(h+.0025),X[v]+N*h+a*.0035])
        s=strip(np.array(P),np.array(Pf),np.repeat(o.W[vi][:,None],3,1),RECT['hod']['cord'],1,LAY['hod'],'hod:cord',dl=1,closed=False);out.append(orient(s,np.array([0,0,1.])))
    return out
def hod(g):
    def rec(o):yh=yhem(o);return dict(t=trec(lambda y,th=0.:I(y-yh,[-.05,.01,.06,.2,.4,.52,.60],[.016,.018,.058,.054,.038,.022,.016])+0*th,k=.05,cap=(yh+.05,.028),fold=tfold(blouse=.010,y0=yh+.09,drag=.005)),a=LNG_A(1.4,cuf=.010,f=(.006,.008),lo=.5))
    return top2(g,SW,'hod','hod:body',rec,rims=dict(cuf=(.004,.015),hem=(.004,.02)),post=lambda o,R,B,Bf:[hoodpart(o,R,B,Bf),innertee(o,R,B,Bf,'hod')]+cords(o,B,Bf))
def puf(g):
    def rec(o):
        yh=yhem(o);q=lambda u,p:np.abs(np.sin(u*np.pi))**.55
        return dict(t=trec(lambda y,th=0.:I(y-yh,[-.05,.0,.12,.42,.56,.62],[.030,.034,.046,.042,.030,.022])+0*th,k=.03,cap=(yh+.02,.030),fold=lambda y,th,t,B:(.015*q((y-yh-.012)/.086,0)-.004)*sst(yh+.004,yh+.02,y)*sst(1.50,1.45,y)),
                    a=arec(Tb(-.3,.022,.2,.034,.5,.036,.8,.034,1.,.030),cuf=.014,lo=.6,k=.06,fold=lambda S,th,t,B:(.011*q((S-.03)/.078,0)-.003)*sst(B.La-.02,B.La-.05,S)*sst(-.02,.03,S)))
    def post(o,R,B,Bf):
        def prof(t,y0,r0,rn):
            hf=sst(.10,.8,abs(t));H=.062*(.72+.28*hf);R1=rn(y0+.03)+.022;return [(y0-.014,r0+.002),(y0+.006,r0+.008),(y0+H*.5,R1+.013),(y0+H,R1+.011),(y0+H+.009,R1+.002),(y0+H,R1-.006),(y0+.012,max(R1-.008,rn(y0+.012)+.006)),(y0-.014,r0-.008)]
        y0=o.V[R['neck']][o.V[R['neck']][:,2]>0][:,1].min();return [ringcol(o,R,B,Bf,prof,'puf'),innertee(o,R,B,Bf,'puf')]+zipper(o,B,Bf,'puf',y0-.02)
    return top2(g,SW,'puf','puf:body',rec,rims=dict(cuf=(.006,.015),hem=(.006,.02)),post=post)
def buttons(o,ys,layer,r=.0055,h=.0022,x=0.,front=True,dl=2,p=1):
    return [disc(o,onsurf(o,x,y,front),r,h,RECT[layer]['btn'],p,LAY[layer],layer+':btn',dl=dl) for y in ys]
SHT_T=lambda:trec(Tb(.90,.030,1.0,.030,1.15,.028,1.30,.020,1.42,.012,1.50,.006),k=.07,fold=tfold(drag=.004,waves=.003,yh=.94))
def sht(g,short=False):
    src=('male_casualsuit03',[0],'c03') if g=='m' else ('female_elegantsuit01',[1],'fel');q_=JX[g]/10;hf={s:(q_[ID['arm'+s]],q_[ID['for'+s]]) for s in 'LR'}
    def slv(V,Wt):
        d=np.ones(len(V));a_=arm(Wt)>.45
        for s,k in(('L',1),('R',-1)):
            p0,p1=hf[s];u=p1-p0;t=((V-p0)@u)/(u@u);m=a_&(V[:,0]*k>0);d[m]=.80-t[m]
        return d
    rec=dict(t=SHT_T(),a=TEE_A() if short else arec(Tb(-.3,.009,.2,.018,.5,.022,.8,.026,1.,.024),cuf=.009,c0=.88,fold=afold(.004,.006)))
    def post(o,R,B,Bf):
        yh=o.V[(np.abs(o.V[:,0])<.03)&(o.V[:,2]>0)][:,1].min();return buttons(o,np.arange(yh+.07,1.40,.088),src[2])
    return top2(g,src,src[2],src[2]+':sht',rec,edit=cut(slv) if short else None,bare=short,rims=dict(open=(.0022,.012),cuf=(.0025,.015),hem=(.0022,.012),neck=(.0022,.012)),post=post)
def fld(g):
    rec=dict(t=trec(Tb(.86,.040,1.0,.042,1.15,.040,1.30,.030,1.42,.020,1.50,.012),k=.04,fold=tfold(drag=.005,waves=.004,yh=.89)),a=arec(Tb(-.3,.014,.2,.026,.5,.032,.8,.034,1.,.030),cuf=.016,lo=.5,fold=afold(.006,.006)))
    def post(o,R,B,Bf):
        i,_=base('male_casualsuit05',g,[0,2],4,LAY['c05'],'c05:in',sub=0,sm=0);galpha(i,rec);drape(i,B,Bf,dict(t=rec['t']),like=o,off=-.013);finish(i,dict(open=(.002,.01),neck=(.002,.01),hem=(.002,.01)))
        return [i]+buttons(o,[1.02,1.12,1.22,1.32],'c05',r=.0075,h=.003,x=.012)
    return top2(g,('male_casualsuit05',[1]),'c05','c05:fld',rec,rims=dict(open=(.0035,.016),cuf=(.0035,.016),hem=(.0035,.016),neck=(.0035,.016)),post=post)
def coatx(o,B,Bf,g,yb=.47,rows=13):
    """밑단에서 무릎 아래까지 한 장으로 이어 내린다 (허리에 이음매가 없다). 앞이 트인 윗옷은 밑단 구간마다 따로 내려 앞섶과 뒤트임이 그대로 이어진다"""
    lp=min(loops(o.F),key=lambda l:o.V[l][:,1].mean()+9*(o.x['al'][l][:,1:3].sum(1).mean()>.3)+9*(o.V[l][:,1].mean()>1.3)-.01*len(l));yl=o.V[lp][:,1]
    if yl.max()-yl.min()>.35:
        mk_=yl<yl.min()+.065;r0=int(np.argmin(mk_));lp=np.roll(lp,-r0);mk_=np.roll(mk_,-r0);runs=[];c=[]
        for a,b in zip(lp.tolist()+[-1],mk_.tolist()+[False]):
            if b:c.append(a)
            else:
                if len(c)>=6:runs.append((np.array(c),False))
                c=[]
    else:runs=[(lp,True)]
    tau=np.linspace(0,1,rows+1)[1:]**.9;tot=sum(np.linalg.norm(np.diff(o.V[r],axis=0),axis=1).sum() for r,_ in runs)+.02*len(runs);u0,v0,u1,v1=RECT['cot2'][g];ua=0.;nf=0;xk=list(o.x)
    for lp,cl in runs:
        n=len(lp);k=o.n;New=[]
        for nm,BB in(('V',B),('Vf',Bf)):
            X=getattr(o,nm)[lp];y,th,r,_=BB.co('t',X);Rg=o.dg[(nm,'t','Rg')];off=nd.gaussian_filter1d(r-samp(Rg,y,th,'t'),2,mode='wrap' if cl else 'nearest');P=[]
            for tq in tau:yy=y+(yb-y)*tq;P.append(BB.pt(yy,th,samp(Rg,yy,th,'t')+off*(1-tq)**2+.004*tq*wob(th,11,(5,7,9))))
            New.append(np.concatenate(P))
        V,Vf=New;Wn=skw(V,np.tile(o.W[lp],(rows,1)),g,.94,.60);X=o.V[np.concatenate([lp,lp[:1]])] if cl else o.V[lp];al=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(X,axis=0),axis=1))]);m=len(al);nu=len(o.uv)
        uv=np.array([[u0+(u1-u0)*(ua+al[i])/tot,v1-(v1-v0)*(0 if j==0 else tau[j-1])] for j in range(rows+1) for i in range(m)]);ua+=al[-1]+.02;F=[];U=[];vid=lambda j,i:lp[i%n] if j==0 else k+(j-1)*n+i%n
        for j in range(rows):
            for i in range(n if cl else n-1):F+=[(vid(j,i+1),vid(j,i),vid(j+1,i)),(vid(j,i+1),vid(j+1,i),vid(j+1,i+1))];a=nu+j*m+i;b=a+m;U+=[(a+1,a,b),(a+1,b,b+1)]
        for v,a in(('V',V),('Vf',Vf),('W',Wn),('V0',V)):setattr(o,v,np.concatenate([getattr(o,v),a]))
        for kx in xk:o.x[kx]=np.concatenate([o.x[kx],np.tile(o.x[kx][lp],(rows,)+(1,)*(o.x[kx].ndim-1))])
        o.x['cx']=np.concatenate([o.x.get('cx',np.zeros(k)),np.repeat(tau,n)]);q=len(F);nf+=q;o.F=np.concatenate([o.F,np.array(F)]);o.U=np.concatenate([o.U,np.array(U)]);o.uv=np.concatenate([o.uv,uv]);o.p=np.concatenate([o.p,np.full(q,1,np.uint8)]);o.l=np.concatenate([o.l,np.full(q,LAY['cot2'],np.uint8)]);o.dl=np.concatenate([o.dl,np.zeros(q,np.uint8)])
    o.nx=nf;return o
def sut(g,coat=False):
    e=.008 if coat else 0.
    rec=dict(t=trec(Tb(.40,.085+e*3,.60,.066+e*2.4,.85,.036+e,1.0,.024+e*1.2,1.15,.018+e,1.30,.014+e,1.42,.010+e*.6,1.50,.006+e*.3),k=.02 if coat else .12),a=arec(lambda s:Tb(-.3,.008,.2,.014,.5,.016,.8,.018,1.,.018)(s)+e*.7,lo=.6,fold=afold(.003,.003)))
    rims=dict(open=(.004,.018),cuf=(.004,.018),hem=(.004,.02),neck=(.0025,.012));mid=(lambda o,B,Bf:coatx(o,B,Bf,g)) if coat else None
    if g=='m':
        def post(o,R,B,Bf):return buttons(o,[.80,.66],'cot2',r=.011,h=.004,x=-.012) if coat else []
        return top2(g,('male_elegantsuit01',[1]),'eleg','eleg:sut',rec,sub=0,sm=0,rims=rims,mid=mid,post=post)
    rims=dict(rims,open=(.0015,.004))
    def post(o,R,B,Bf):
        b,_=base('toigo_female_suit',g,[3,4],1,LAY['fsuit'],'fsuit:sut',sub=0,sm=0);galpha(b,rec);drape(b,B,Bf,dict(t=rec['t']),like=o);b.dl[:]=2
        i,_=base('toigo_female_suit',g,[2],4,LAY['fsuit'],'fsuit:in',sub=0,sm=0);galpha(i,rec);drape(i,B,Bf,dict(t=rec['t']),like=o,off=-.007);finish(i,dict(neck=(.002,.01),open=(.002,.01),hem=(.002,.01)))
        return [b,i]+(buttons(o,[.80,.66],'cot2',r=.011,h=.004,x=.012) if coat else [])
    return top2(g,('toigo_female_suit',[5]),'fsuit','fsuit:sut',rec,sub=0,sm=0,rims=rims,mid=mid,post=post)
def drs(g):
    def wf(o):w=skw(o.V,o.W,g,.95,.55);o.W=np.where((o.V[:,1]<.95)[:,None],w,o.W)
    rec=dict(t=trec(Tb(.50,.070,.70,.050,.90,.026,1.0,.016,1.08,.012,1.30,.012,1.42,.008,1.50,.005),k=.02,fold=tfold(drag=.003,waves=.008,yh=.52)),a=TEE_A())
    return top2(g,('wdg_mycenaean_tunic',[0]),'tunic','tunic:drs',rec,wfix=wf,rims=dict(neck=(.003,.012),cuf=(.0028,.02),hem=(.0028,.02)))
# ---------- 신발 ----------
def shoes(kind,g):
    s1,s2=shoe(kind,g);a=G(s1[:8],'shoe:'+kind);P=[a]
    if kind!='hel':P.append(G(s2[:8],'shoe:sock'))
    return P
# ---------- 아래옷 ----------
def belt(o,R,B,Bf,layer,nl=5):
    """허리띠, 고리, 버클. 바지 겉면의 반지름을 재서 그 위에 얹는다"""
    lp=R['waist'];L=LAY[layer];rc=RECT[layer];n=len(lp);pr=[(.0050,.0006),(.0058,.0040),(.0372,.0040),(.0380,.0006)];pl=[(.0010,.0008),(.0035,.0064),(.0400,.0064),(.0425,.0008)]
    def ring(prof,nm,BB,ii=None):
        Rs=gsurf(o,BB,nm);y,th,r,_=BB.co('t',getattr(o,nm)[lp]);y=nd.gaussian_filter1d(y,1.5,mode='wrap');ii=range(n) if ii is None else ii
        return np.array([[BB.pt(y[i]-a,th[i],samp1(Rs,y[i]-a,th[i])+b) for a,b in prof] for i in ii]),y,th
    A,y,th=ring(pr,'V',B);Af,_,_=ring(pr,'Vf',Bf);b=strip(A,Af,np.repeat(o.W[lp][:,None],4,1),rc['belt'],2,L,layer+':belt',dl=1);rad=lambda P:P*[1,0,1]/np.maximum(np.linalg.norm(P*[1,0,1],axis=-1,keepdims=True),1e-9);orient(b,rad(b.V));out=[b]
    for a in([.62,-.62,1.9,-1.9,np.pi] if nl==5 else [.5,-.5,1.3,-1.3,2.3,-2.3,np.pi]):
        i=int(np.argmin(np.abs(wrap(th-a))));ii=[i,(i+1)%n];Aq,_,_=ring(pl,'V',B,ii);Aqf,_,_=ring(pl,'Vf',Bf,ii);s_=strip(Aq,Aqf,np.repeat(o.W[lp[ii]][:,None],4,1),rc['loop'],2,L,layer+':loop',dl=2,closed=False);out.append(orient(s_,rad(s_.V)))
    i=int(np.argmin(np.abs(wrap(th))));C,_,_=ring([(.0215,.0064)],'V',B,[i]);Cf,_,_=ring([(.0215,.0064)],'Vf',Bf,[i]);c=C[0,0];cf=Cf[0,0];N=rad(c[None])[0];tg=np.cross([0,1,0],N);ax=np.array([tg,[0,-1,0],N]);Wv=o.W[lp[i]];M=layer+':metal'
    for dx,dy,sx,sy in((-.019,0,.0024,.0205),(.019,0,.0024,.0205),(0,-.0185,.0214,.0022),(0,.0185,.0214,.0022),(.004,0,.0165,.0014)):out.append(box(c+tg*dx-np.array([0,dy,0]),cf+tg*dx-np.array([0,dy,0]),ax,np.array([sx,sy,.0016]),Wv,rc['metal'],2,L,M))
    return out
def bot2(g,src,layer,key,rec,sh,sub=1,edit=None,keep=None,legs=(7,8),hidey=None,skirt=False,wfix=None,rims=None,post=None,sm=2,grid=True):
    S=shoes(sh,g) if sh else [];shv=[np.concatenate([p.V[p.V[:,1]>.065] for p in S]),np.concatenate([p.Vf[p.Vf[:,1]>.065] for p in S])] if grid and S else None
    B,Bf=bodies(g,shv,sh if shv else None);o,dele=base(src[0],g,src[1],2,LAY[layer],key,sub=sub,edit=edit,keep=keep,sm=sm)
    if wfix:wfix(o)
    drape(o,B,Bf,rec,skirt=skirt);R=finish(o,rims);parts=[o]+(post(o,R,B,Bf) if post else [])+S
    if legs:
        s=skin(g,list(legs)+([9] if sh=='hel' else []),set() ,extra=(lambda V:(V[:,1]<(hidey or 9))&(V[:,1]>(.052 if sh=='hel' else -1))) if hidey or sh=='hel' else None)
        if sh!='hel':s=skin(g,list(legs),set(shoe(sh,g)[0][8]),extra=(lambda V:(V[:,1]<(hidey or 9))) if hidey else None)
        k=G(s[:8],'skin');k.N=s[8][np.unique(s[1])];parts.append(k)
    return parts
BT=lambda e=0.:trec(Tb(.78,.014+e,.90,.010+e,1.0,.005,1.06,.005),k=.6,c=.8)
def lrec(tab,k,fold=None,inner=.006):
    return dict(ease=lambda s,th:tab(s)-inner*sst(.5,1.,np.sin(th))*sst(.28,.0,s),k=k,c=1.,**({'fold':fold} if fold else {}))
def jen(g):
    rec=dict(t=BT(),l=lrec(Tb(-.2,.008,.05,.012,.22,.015,.47,.017,.65,.020,1.,.020),lambda s:I(s,[0,.40,.52,1.],[.4,.25,.03,.02]),lfold(knee=.004,stack=.007)))
    return bot2(g,('male_casualsuit04',[1]),'c04','c04:jen',rec,'snk',legs=None,rims=dict(waist=(.003,.02),leg=(.003,.016)),post=lambda o,R,B,Bf:belt(o,R,B,Bf,'c04',5))
def slk(g):
    rec=dict(t=BT(.002),l=lrec(Tb(-.2,.010,.05,.016,.25,.022,.5,.024,.7,.024,1.,.022),lambda s:I(s,[0,.40,.52,1.],[.4,.22,.02,.0]),lfold(knee=.003,stack=0,crease=.0035,brk=.006)))
    def up(a,g):V=a[0].copy();V[:,1]+=.026*sst(.36,.09,V[:,1]);a[0]=V;return a
    return bot2(g,('male_elegantsuit01',[0]),'eleg','eleg:slk',rec,'drs',legs=None,edit=up,rims=dict(waist=(.003,.02),leg=(.003,.014)),post=lambda o,R,B,Bf:belt(o,R,B,Bf,'eleg',7))
def sho(g):
    if g=='m':
        def wide(a,g):
            V=a[0].copy();t=np.clip((.86-V[:,1])/.3,0,1);s=np.sign(V[:,0]);cx=s*(.107+(.95-V[:,1])*.10);V[:,0]=cx+(V[:,0]-cx)*(1+.06*t);a[0]=V;return a
        rec=dict(t=BT(.002),l=lrec(Tb(-.2,.010,.05,.018,.3,.030,.6,.036),lambda s:I(s,[0,.3,1.],[.3,.0,.0]),lfold(knee=0,stack=0)))
        return bot2(g,('male_casualsuit04',[1]),'c04','c04:jen',rec,'snk',hidey=.60,edit=seq(wide,cut(lambda V,Wt:V[:,1]-.52)),grid=False,rims=dict(waist=(.003,.02),leg=(.004,.03)),post=lambda o,R,B,Bf:belt(o,R,B,Bf,'c04',5))
    rec=dict(t=BT(),l=lrec(Tb(-.2,.006,.05,.010,.3,.016),lambda s:0*s+.2,None,inner=.003))
    return bot2(g,('female_casualsuit02',[0]),'fc02','fc02:sho',rec,'snk',hidey=.86,grid=False,rims=dict(waist=(.003,.02),leg=(.004,.012)))
def ski(g):
    def wf(o):o.W=skw(o.V,o.W,g,.95,.60)
    def pl(y,th,t,B):s=(th*22/(2*np.pi))%1;return I(y,[.55,.88,.96],[.011,.004,0])*(np.where(s<.25,s/.25,(1-s)/.75)-.5)
    rec=dict(t=trec(Tb(.55,.030,.70,.022,.85,.014,.95,.010,1.02,.005,1.08,.004),k=.04,fold=pl))
    return bot2(g,('female_elegantsuit01',[0]),'fel','fel:ski',rec,'hel',sub=2,hidey=.63,skirt=True,wfix=wf,grid=False,rims=dict(waist=(.003,.02),hem=(.003,.025)))
def lsk(g):
    def wf(o):o.W=skw(o.V,o.W,g,.95,.36)
    def pl(y,th,t,B):s=(th*24/(2*np.pi))%1;return I(y,[.33,.9,1.0],[.014,.004,0])*(np.where(s<.22,s/.22,(1-s)/.78)-.5)
    rec=dict(t=trec(Tb(.30,.090,.55,.062,.80,.034,.95,.014,1.02,.005,1.06,.004),k=0.,fold=pl))
    return bot2(g,('toigo_halter_dress_midi',[0]),'halt','halt:lsk',rec,'hel',keep=lambda V:V[:,1]<1.04,hidey=.40,skirt=True,wfix=wf,grid=False,rims=dict(waist=(.003,.02),hem=(.003,.02)))
def leg(g):
    S=shoes('hel',g);s=skin(g,[7,8,9],set(),extra=lambda V:(V[:,1]<.56)&(V[:,1]>.052));k=G(s[:8],'skin');k.N=s[8][np.unique(s[1])];return S+[k]
REC=dict(tee=tee,lng=lng,ttl=lambda g:lng(g,True),jkt=jkt,hod=hod,puf=puf,sht=sht,ssh=lambda g:sht(g,True),fld=fld,sut=sut,cot=lambda g:sut(g,True),drs=drs,jen=jen,slk=slk,sho=sho,ski=ski,lsk=lsk,leg=leg)
ALL=[k+'_'+g for g in 'mf' for k in('tee','lng','ttl','jkt','hod','puf','sht','ssh','fld','sut','cot','jen','slk','sho')]+['ski_f','lsk_f','drs_f','leg_f']
def geo(names):
    for nm in names:
        k,g=nm.split('_');P=REC[k](g);o=done(P);pickle.dump(dict(parts=P,o=o),open(OD+'g2/'+nm+'.pkl','wb'));pf=o['p'][o['F'][:,0]];print(nm,len(o['V']),len(o['F']),{int(p):int((pf==p).sum()) for p in np.unique(pf)},'dl',np.bincount(o['dl'],minlength=3).tolist(),flush=True)
def joinall():
    import glob
    OUT={};EX=dict(maps={},fab=FAB)
    for f in sorted(glob.glob(OD+'g2/*.pkl')):OUT[os.path.basename(f)[:-4]]=pickle.load(open(f,'rb'))['o']
    if os.path.exists(OD+'tx2/maps.pkl'):EX['maps']=pickle.load(open(OD+'tx2/maps.pkl','rb'))
    pickle.dump((OUT,dict(LAY),EX),open(OD+'body2.pkl','wb'));print('body2',len(OUT),'조각')
def occ(out):
    """층마다 uv 가 차지한 자리를 그려 본다"""
    import glob
    n=512;IM={}
    for f in sorted(glob.glob(OD+'g2/*.pkl')):
        for pt in pickle.load(open(f,'rb'))['parts']:
            if pt.key=='skin':continue
            for l in np.unique(pt.l):
                im=IM.setdefault(int(l),np.zeros((n,n,3),np.uint8));uv=pt.uv*[n,-n]+[0,n];c=(abs(hash(pt.key))%200+55,abs(hash(pt.key+'a'))%200+55,abs(hash(pt.key+'b'))%200+55)
                for t in pt.U[pt.l==l]:cv2.fillConvexPoly(im,np.round(uv[t]).astype(np.int32),c)
    S=[]
    for l in sorted(IM):
        im=IM[l]
        for k in range(1,10):cv2.line(im,(k*n//10,0),(k*n//10,n),(90,90,90),1);cv2.line(im,(0,k*n//10),(n,k*n//10),(90,90,90),1)
        cv2.putText(im,'L%d %s'%(l,[k for k,v in LAY.items() if v==l][0]),(4,14),cv2.FONT_HERSHEY_SIMPLEX,.5,(255,255,255),1);S.append(im)
    while len(S)%5:S.append(np.zeros_like(S[0]))
    cv2.imwrite(out,np.concatenate([np.concatenate(S[i:i+5],1) for i in range(0,len(S),5)]))
def main(a):
    c=a[0]
    if c=='geo':geo(ALL if a[1]=='all' else a[1].split(','))
    if c=='join':joinall()
    if c=='occ':occ(a[1])
if __name__=='__main__':
    import exg;exg.main(sys.argv[1:])   # 조각을 exg.G 로 담아야 다른 파일에서 읽힌다
