# 엑스트라 소품·체형 공통 도구: 자세, 살갗 입히기, 조각 만들기, 겉면 재기, 미리 보기
import os,sys,pickle,numpy as np
HERE=os.path.dirname(os.path.abspath(__file__));os.chdir(HERE);sys.path.insert(0,HERE)
import sk
from sk import ID,PAR,NB,B
from scipy.spatial.transform import Rotation as Ro
from scipy.spatial import cKDTree
EX=HERE+'/out/ex/';os.makedirs(EX,exist_ok=True)
JX={'m':sk.joints(sk.PM)/10,'f':sk.joints(sk.PF)/10}
BP={'m':sk.PM/10,'f':sk.PF/10}
_c={}
def body():
    """옷 묶음 (out/body.pkl)"""
    if 'b' not in _c:_c['b']=pickle.load(open('out/body.pkl','rb'))
    return _c['b'][0]
def heads():
    """머리·머리카락 묶음 (out/items.pkl): items, 머리카락 그림 이름"""
    if 'h' not in _c:
        it,tex,_=pickle.load(open('out/items.pkl','rb'));_c['h']=({k:v for k,v in it.items() if k[0]=='h' and k[:3]!='hod'},tex)
    return _c['h']
nrm=lambda v:v/max(np.linalg.norm(v),1e-12)
rows=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
def frame(d,a):d=nrm(d);a=nrm(a-d*np.dot(a,d));return np.stack([d,a,np.cross(d,a)],1)
def vn(V,F):
    n=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]);N=np.zeros_like(V)
    for i in range(3):np.add.at(N,F[:,i],n)
    return rows(N)
E=lambda a,d:Ro.from_euler(a,d,degrees=True)
# ---------- 손 ----------
def hframe(q,s):
    """손가락 방향, 손등 방향 (게임의 손 기준틀과 같다)"""
    k=1 if s=='L' else -1;h=q[ID['han'+s]];fi=q[ID['fga'+s]]-h;ix=q[ID['ixa'+s]]-q[ID['fga'+s]];return nrm(fi),nrm(-np.cross(fi,ix)*k)
def palm(q,s):
    """손바닥 가운데 (게임의 pc 와 같은 식)"""
    h=q[ID['han'+s]];fi,n=hframe(q,s);return h+((q[ID['fga'+s]]-h)+(q[ID['ixa'+s]]-h))*.5*.8-n*.022
def curl(q,s,ix=(0,0),fg=(0,0),th=(0,0)):
    """손가락 굽힘(도): 검지, 나머지, 엄지 각 두 마디"""
    fi,n=hframe(q,s);L={}
    for nm,a in(('ix',ix),('fg',fg)):
        d=nrm(q[ID[nm+'b'+s]]-q[ID[nm+'a'+s]]);ax=nrm(np.cross(d,-n))
        for j,c in zip('ab',a):L[nm+j+s]=Ro.from_rotvec(ax*np.radians(c))
    d=nrm(q[ID['thb'+s]]-q[ID['tha'+s]]);to=nrm(q[ID['fga'+s]]-q[ID['tha'+s]]-n*.03);ax=nrm(np.cross(d,to))
    for j,c in zip('ab',th):L['th'+j+s]=Ro.from_rotvec(ax*np.radians(c))
    return L
# ---------- 자세 ----------
def fk(g,L=None,Wd=None,root=None,yaw=0.,J=None):
    """L: 뼈→지역 회전, Wd: 뼈→세계 회전. 돌려줌: 세계 회전 목록, 관절 자리"""
    q=JX[g] if J is None else J;L=L or {};Wd=Wd or {};Wr=[None]*NB;T=np.zeros((NB,3))
    for i in range(NB):
        n=B[i][0];p=PAR[i];r=L.get(n,Ro.identity())
        if p<0:Wr[i]=Ro.from_euler('y',yaw)*r;T[i]=q[i] if root is None else np.asarray(root,float)
        else:Wr[i]=Wd[n] if n in Wd else Wr[p]*r;T[i]=T[p]+Wr[p].apply(q[i]-q[p])
    return Wr,T
def mats(g,Wr,T,J=None):
    q=JX[g] if J is None else J;M=np.zeros((NB,4,4));M[:,3,3]=1
    for i in range(NB):M[i,:3,:3]=Wr[i].as_matrix();M[i,:3,3]=T[i]-Wr[i].apply(q[i])
    return M
def armik(g,s,T,wrist,pole,fd=None,nb=None,J=None):
    """어깨에서 손목 목표까지 두 뼈 풀기. fd·nb: 손가락 방향과 손등 방향(없으면 아래팔을 따른다)"""
    q=JX[g] if J is None else J;a,f,h=(ID[k+s] for k in('arm','for','han'));S=T[a];u0=q[f]-q[a];v0=q[h]-q[f];l1,l2=np.linalg.norm(u0),np.linalg.norm(v0)
    d=np.asarray(wrist,float)-S;Ld=np.linalg.norm(d);Lc=min(Ld,(l1+l2)*.998);dn=d/Ld;ca=np.clip((l1*l1+Lc*Lc-l2*l2)/(2*l1*Lc),-1,1);sa=np.sqrt(1-ca*ca)
    pp=np.asarray(pole,float);pp=nrm(pp-dn*np.dot(pp,dn));El=S+dn*l1*ca+pp*l1*sa;Wn=S+dn*Lc
    # 기준 자세의 팔꿈치 축
    e0=u0-(u0+v0)*np.dot(u0,u0+v0)/np.dot(u0+v0,u0+v0);ax0=np.cross(u0+v0,e0);ax=np.cross(dn,pp)
    Ra=Ro.from_matrix(frame(El-S,ax)@frame(u0,ax0).T);Rf=Ro.from_matrix(frame(Wn-El,ax)@frame(v0,ax0).T);Rh=Rf
    if fd is not None:f0,n0=hframe(q,s);Rh=Ro.from_matrix(frame(np.asarray(fd,float),np.asarray(nb,float))@frame(f0,n0).T)
    return {'arm'+s:Ra,'atw'+s:Ra,'for'+s:Rf,'ftw'+s:Rf,'han'+s:Rh}
REST=dict(ix=(18,22),fg=(22,26),th=(8,10))
def pose(g,kind='a',ph=0.,hands=None,grip=None,root=None,yaw=0.,J=None,lean=0.,head=None,extra=None):
    """kind: a 서기, w 걷기(ph 0~1), s 앉기. hands: {'L'|'R':(손목, 팔꿈치 쪽[, 손가락 방향, 손등 방향])}. grip: {'L'|'R':손가락 굽힘}
    돌려줌: M[NB,4,4], 관절 자리, 세계 회전"""
    q=JX[g] if J is None else J;L={};sw=np.sin(ph*2*np.pi);cw=np.cos(ph*2*np.pi);hip=q[0].copy() if root is None else np.asarray(root,float)
    if kind=='w':
        for s,k in(('L',1),('R',-1)):
            a=k*sw;L['thi'+s]=E('x',-21*a-3-10*max(0,k*cw));L['shi'+s]=E('x',6+34*max(0,k*cw)+9*max(0,-a));L['foo'+s]=E('x',-5*a)
        L['hips']=E('y',5*sw);L['sp2']=E('y',-4*sw);L['chest']=E('y',-5*sw);hip=hip-[0,.018+.012*abs(sw),0]
    if kind=='s':
        for s in 'LR':L['thi'+s]=E('x',-84);L['shi'+s]=E('x',86)
        hip=hip-[0,q[ID['thiL'],1]-q[ID['shiL'],1]-.03,0]
    if lean:L['sp1']=E('x',lean*.4)*L.get('sp1',Ro.identity());L['sp2']=E('x',lean*.6)*L.get('sp2',Ro.identity())
    if head is not None:L['neck']=E('yx',[head[0]*.4,head[1]*.4]);L['head']=E('yx',[head[0]*.6,head[1]*.6])
    L|=extra or {}
    for s in 'LR':L|=curl(q,s,**((grip or {}).get(s) or REST))
    Wr,T=fk(g,L,None,hip,yaw,J);Wd={};Y=Ro.from_euler('y',yaw);hands=hands or {};loc=lambda t:hip+Y.apply(np.asarray(t,float)-q[0])
    for s,k in(('L',1),('R',-1)):
        if s in hands:
            h=hands[s];Wd|=armik(g,s,T,loc(h[0]),Y.apply(h[1]),Y.apply(h[2]) if len(h)>2 else None,Y.apply(h[3]) if len(h)>2 else None,J)
        else:
            dy=q[ID['armL'],1]-1.405
            if kind=='w':t=np.array([k*.235,.865+.03*abs(sw)+dy,.02+.20*(-k*sw)])
            elif kind=='s':t=np.array([k*.19,q[0,1]+.115,.30])
            else:t=np.array([k*.238,.845+dy,.035])
            Wd|=armik(g,s,T,loc(t),Y.apply([k*.25,.1,-1.]),None,None,J)
    Wr,T=fk(g,L,Wd,hip,yaw,J);return mats(g,Wr,T,J),T,Wr
def skin(V,W,M,N=None):
    """선형 섞기. W 는 38칸 또는 39칸(마지막은 늘어진 머리카락 = 머리뼈를 따른다)"""
    if W.shape[1]>NB:W=np.concatenate([W[:,:5],W[:,5:6]+W[:,NB:NB+1],W[:,6:NB]],1)
    A=np.einsum('vb,bij->vij',W,M[:,:3,:]);P=np.einsum('vij,vj->vi',A[:,:,:3],V)+A[:,:,3]
    if N is None:return P
    return P,rows(np.einsum('vij,vj->vi',A[:,:,:3],N))
# ---------- 조각 만들기 ----------
def grid(fn,nu,nv,cu=False,flip=False):
    """매개 곡면: fn(u,v)→자리. cu: u 방향으로 닫힘(이음매는 꼭짓점을 겹쳐 둔다)"""
    u=np.linspace(0,1,nu+1);v=np.linspace(0,1,nv+1);U,Vv=np.meshgrid(u,v,indexing='ij');P=fn(U.ravel(),Vv.ravel());uv=np.stack([U.ravel(),Vv.ravel()],1)
    i,j=np.meshgrid(np.arange(nu),np.arange(nv),indexing='ij');a=(i*(nv+1)+j).ravel();b=a+nv+1;F=np.concatenate([np.stack([a,b,a+1],1),np.stack([b,b+1,a+1],1)])
    if flip:F=F[:,::-1]
    if cu:P=P.copy();P[nu*(nv+1):]=P[:nv+1]
    return P,F,uv
def weld(P,F,uv=None,eps=1e-6):
    """같은 자리(와 같은 uv)의 꼭짓점을 하나로"""
    k=np.round(P/eps).astype(np.int64) if uv is None else np.concatenate([np.round(P/eps),np.round(uv*4096)],1).astype(np.int64);_,i,inv=np.unique(k,axis=0,return_index=True,return_inverse=True);inv=inv.ravel();F=inv[F];F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]
    return (P[i],F) if uv is None else (P[i],F,uv[i])
def pframes(C,up=None,closed=False):
    """길을 따라가는 틀: 접선 T, 옆 N, 위 Bn. up 을 주면 그쪽에 맞추고, 없으면 비틀림이 가장 적게 옮긴다"""
    C=np.asarray(C,float);n=len(C)
    if closed:T=rows(np.roll(C,-1,0)-np.roll(C,1,0))
    else:T=np.gradient(C,axis=0);T=rows(T)
    if up is not None:
        up=np.broadcast_to(np.asarray(up,float),C.shape);Nn=rows(np.cross(up,T));Bn=np.cross(T,Nn);return T,Nn,Bn
    a=np.array([0,1.,0]) if abs(T[0,1])<.9 else np.array([1.,0,0]);Nn=[nrm(np.cross(a,T[0]))]
    for i in range(1,n):
        v=Nn[-1]-T[i]*np.dot(Nn[-1],T[i]);Nn.append(nrm(v))
    Nn=np.array(Nn);return T,Nn,np.cross(T,Nn)
def sweep(C,prof,up=None,closed=False,caps=True,scale=None,vr=(0,1),twist=None):
    """길 C 를 따라 단면 prof[(x,y)](닫힌 꼴, 옆·위 좌표)를 민다. uv: u 길이 방향, v 단면 둘레"""
    C=np.asarray(C,float);prof=np.asarray(prof,float);T,Nn,Bn=pframes(C,up,closed);n=len(C);k=len(prof);sc=np.ones(n) if scale is None else np.broadcast_to(np.asarray(scale,float),(n,))
    if twist is not None:
        c,s=np.cos(twist)[:,None],np.sin(twist)[:,None];Nn,Bn=Nn*c+Bn*s,Bn*c-Nn*s
    d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))];d=d/max(d[-1],1e-9);P=[];uv=[]
    pk=np.r_[np.arange(k),0]
    for i in range(n):
        for jj,j in enumerate(pk):P.append(C[i]+(Nn[i]*prof[j,0]+Bn[i]*prof[j,1])*sc[i]);uv.append((d[i],vr[0]+(vr[1]-vr[0])*jj/k))
    P=np.array(P);uv=np.array(uv);F=[];m=k+1;nn=n if closed else n-1
    for i in range(nn):
        i2=(i+1)%n
        for j in range(k):a=i*m+j;b=i2*m+j;F+=[(a,a+1,b),(b,a+1,b+1)]
    if caps and not closed:
        for i,rev in((0,1),(n-1,0)):
            c=len(P);P=np.concatenate([P,P[i*m:i*m+k]]);uv=np.concatenate([uv,np.full((k,2),uv[i*m])])
            for j in range(1,k-1):F.append((c,c+j+1,c+j) if rev else (c,c+j,c+j+1))
    return P,np.array(F),uv
circ=lambda r,n,ry=None:np.stack([np.cos(np.arange(n)/n*2*np.pi)*r,np.sin(np.arange(n)/n*2*np.pi)*(r if ry is None else ry)],1)
rect=lambda w,t:np.array([(-w/2,-t/2),(w/2,-t/2),(w/2,t/2),(-w/2,t/2)])
def lathe(prof,n,ax=1,cap=(False,False),arc=1.):
    """(반지름, 높이) 꼴을 돌린다. u 둘레, v 꼴 길이"""
    prof=np.asarray(prof,float);k=len(prof);d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(prof,axis=0),axis=1))];d/=max(d[-1],1e-9)
    def fn(u,v):
        i=np.clip((v*(k-1)).round().astype(int),0,k-1);a=u*2*np.pi*arc;r=prof[i,0];return np.stack([np.sin(a)*r,prof[i,1],np.cos(a)*r],1)
    P,F,uv=grid(fn,n,k-1,cu=arc==1.);uv[:,1]=d[np.clip((uv[:,1]*(k-1)).round().astype(int),0,k-1)]
    for e,rev in((0,1),(k-1,0)):
        if cap[0 if e==0 else 1]:
            c=len(P);P=np.concatenate([P,[[0,prof[e,1],0]]]);uv=np.concatenate([uv,[[.5,d[e]]]])
            F=np.concatenate([F,[((i*k+e),((i+1)*k+e),c)[::(-1 if rev else 1)] for i in range(n)]])
    return P,F,uv
def box(sz,bev=0.,seg=1):
    """모서리를 깎은 상자(가운데 기준). 면마다 꼭짓점을 따로 두어 모서리가 선다. uv 는 면마다 0~1"""
    sx,sy,sz_=np.asarray(sz,float)/2;P=[];F=[];uv=[]
    A=np.eye(3)
    for ax in range(3):
        for sg in(1,-1):
            n=A[ax]*sg;u=A[(ax+1)%3];v=np.cross(n,u);h=np.array([sx,sy,sz_]);o=len(P)
            for (a,b) in((-1,-1),(1,-1),(1,1),(-1,1)):
                p=n*h[ax]+u*a*(h[(ax+1)%3]-bev)+v*b*(abs(v)@h-bev);P.append(p);uv.append(((a+1)/2,(b+1)/2))
            F+=[(o,o+1,o+2),(o,o+2,o+3)]
    P=np.array(P);F=np.array(F);uv=np.array(uv)
    if bev>0:
        # 깎은 모서리: 같은 귀퉁이의 꼭짓점을 잇는다
        Pw,Fw=hull(P);return Pw,Fw,np.zeros((len(Pw),2))+.5
    return P,F,uv
def hull(P):
    """볼록 껍질 (작은 딱딱한 부품용). 면마다 꼭짓점을 나눠 각이 선다"""
    from scipy.spatial import ConvexHull
    h=ConvexHull(P);c=P.mean(0);V=[];F=[]
    # 같은 평면의 삼각형은 법선을 공유
    for s,eq in zip(h.simplices,h.equations):
        t=P[s];n=np.cross(t[1]-t[0],t[2]-t[0])
        if np.dot(n,t[0]-c)<0:s=s[::-1]
        o=len(V);V+=list(P[s]);F.append((o,o+1,o+2))
    V=np.array(V);F=np.array(F);n=np.repeat(rows(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]])),3,0)
    k=np.concatenate([np.round(V*1e5),np.round(n*50)],1).astype(np.int64);_,i,inv=np.unique(k,axis=0,return_index=True,return_inverse=True);return V[i],inv.ravel()[F]
def xf(P,R=None,t=None,s=None):
    P=np.asarray(P,float)
    if s is not None:P=P*s
    if R is not None:P=(R.apply(P) if isinstance(R,Ro) else P@np.asarray(R).T)
    if t is not None:P=P+t
    return P
def wt(n,**kw):
    """뼈 이름=값 → 가중치 행"""
    w=np.zeros((n,NB))
    for k,v in kw.items():w[:,ID[k]]=v
    return w/w.sum(1,keepdims=True)
def orient(P,F,ref=None):
    """삼각형이 바깥(ref 반대쪽)을 보게 뒤집는다"""
    c=P.mean(0) if ref is None else np.asarray(ref,float);a=P[F[:,0]]-c;v=np.einsum('ij,ij->',a,np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]));return F if v>=0 else F[:,::-1]
class Mk:
    """소품 한 개: 조각을 모은다. 재질 p, 그림 칸, 가중치 W, fx 따라가는 정도(1=몸 겉을 따라 늘어남, 0=덩어리째), 덩어리 번호 gr, 닻 anc(덩어리가 몸을 따라갈 때 기준이 되는 점)"""
    def __init__(s):s.L=[];s.ng=0
    def add(s,P,F,uv,p,cell,W,fx=0.,gr=None,uvr=None,anc=None,ori=True,ref=None):
        P=np.asarray(P,float);F=np.asarray(F,int).reshape(-1,3);uv=np.clip(np.asarray(uv,float),0,1)
        if uvr is not None:uv=uv*[uvr[2]-uvr[0],uvr[3]-uvr[1]]+[uvr[0],uvr[1]]
        if ori:F=orient(P,F,ref)
        if isinstance(W,dict):W=wt(len(P),**W)
        if gr is None:gr=s.ng;s.ng+=1
        fx=np.broadcast_to(np.asarray(fx,float),(len(P),)).copy();ap=P.copy()
        if (fx==0).all():ap[:]=P.mean(0) if anc is None else np.asarray(anc,float)
        s.L.append(dict(V=P,F=F,uv=uv,p=np.full(len(P),p,np.uint8),c=[cell]*len(P),W=np.asarray(W,float),fx=fx,gr=np.full(len(P),gr,np.int16),ap=ap));return s
    def shell(s,P,F,uv,p,cell,W,th=.003,uvr=None,pp=None,inner=True,ref=None,**kw):
        """얇은 판: 바깥면 + 두께만큼 안으로 들인 안쪽면. ref 는 안쪽에 있는 점"""
        P=np.asarray(P,float);F=orient(P,np.asarray(F,int).reshape(-1,3),P.mean(0)-[0,.2,0] if ref is None else ref);g=s.ng;s.ng+=1;s.add(P,F,uv,p,cell,W,uvr=uvr,ori=False,gr=g,**kw)
        if inner:s.add(P-vn(P,F)*th,F[:,::-1],uv,p if pp is None else pp[0],cell,W,uvr=uvr,ori=False,gr=g,**kw)
        return s
    def done(s):
        if not s.L:return None
        o=0;R={k:np.concatenate([x[k] for x in s.L]) for k in('V','uv','p','W','fx','gr','ap')};R['c']=sum((x['c'] for x in s.L),[]);F=[];N=[]
        for x in s.L:F.append(x['F']+o);o+=len(x['V']);N.append(vn(x['V'],x['F']))
        R['F']=np.concatenate(F);R['N']=np.concatenate(N);return R
def join(lods):
    """세밀도 세 벌을 한 꼭짓점 묶음으로: lod=[(삼각형 시작, 개수)], vl=[(꼭짓점 시작, 개수)]"""
    o=0;fo=0;K=('V','N','uv','p','W','fx','gr','ap');R={k:[] for k in K+('F',)};c=[];lod=[];vl=[]
    for x in lods:
        if x is None:lod.append((fo,0));vl.append((o,0));continue
        for k in K:R[k].append(x[k])
        R['F'].append(x['F']+o);c+=x['c'];lod.append((fo,len(x['F'])));vl.append((o,len(x['V'])));o+=len(x['V']);fo+=len(x['F'])
    R={k:np.concatenate(v) for k,v in R.items()};R['c']=c;R['lod']=lod;R['vl']=vl
    for k in('V','N','uv','ap','fx'):R[k]=R[k].astype(np.float32)
    R['W']=R['W'].astype(np.float32);R['F']=R['F'].astype(np.int32);return R
# ---------- 겉면 재기 ----------
class Surf:
    """세모 그물의 겉면: 가장 가까운 점, 빛줄기, 평면으로 자른 꼴"""
    def __init__(s,V,F,W=None):
        import bpy
        from mathutils.bvhtree import BVHTree
        s.V=np.asarray(V,float);s.F=np.asarray(F,int);s.W=W;s.t=BVHTree.FromPolygons(s.V.tolist(),s.F.tolist());s.kd=cKDTree(s.V)
    def near(s,P):
        o=[];f=[]
        for p in np.atleast_2d(P):
            r=s.t.find_nearest(p.tolist());o.append(r[0]);f.append(r[2])
        return np.array(o),np.array(f)
    def ray(s,o,d,far=1.):
        """빛줄기가 닿는 거리 (없으면 nan)"""
        r=[]
        for a,b in zip(np.atleast_2d(o),np.atleast_2d(d)):
            h=s.t.ray_cast(a.tolist(),b.tolist(),far);r.append(h[3] if h[0] is not None else np.nan)
        return np.array(r)
    def wts(s,P,k=6):
        """가까운 꼭짓점들의 가중치를 거리로 섞는다"""
        d,i=s.kd.query(P,k=k);w=1/(d+.004)**2;w/=w.sum(1,keepdims=True);return np.einsum('vk,vkb->vb',w,s.W[i])
    def cutp(s,o,n):
        """평면(점 o, 법선 n)과 만나는 선분들의 점"""
        d=(s.V-o)@n;e=np.concatenate([s.F[:,[0,1]],s.F[:,[1,2]],s.F[:,[2,0]]]);a,b=d[e[:,0]],d[e[:,1]];k=(a*b<0);t=a[k]/(a[k]-b[k]);return s.V[e[k,0]]*(1-t)[:,None]+s.V[e[k,1]]*t[:,None]
def hull2(P2):
    """평면 점들의 볼록 껍질을 차례대로"""
    from scipy.spatial import ConvexHull
    h=ConvexHull(P2);return P2[h.vertices]
def resamp(C,n,closed=False):
    """길을 같은 간격 n 점으로"""
    C=np.asarray(C,float)
    if closed:C=np.concatenate([C,C[:1]])
    d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))];t=np.linspace(0,d[-1],n+1)[:-1] if closed else np.linspace(0,d[-1],n);return np.stack([np.interp(t,d,C[:,i]) for i in range(C.shape[1])],1)
def smooth(C,it=2,closed=False):
    C=np.asarray(C,float).copy()
    for _ in range(it):
        if closed:C=(np.roll(C,1,0)+2*C+np.roll(C,-1,0))/4
        else:C[1:-1]=(C[:-2]+2*C[1:-1]+C[2:])/4
    return C
def dressed(g,top='tee',bot='jen',hd=True):
    """옷 입은 몸의 겉면 (기준 자세)"""
    O=body();V=[];F=[];Wl=[];o=0
    L=[O[top+'_'+g],O[bot+'_'+g]]
    if hd:
        h=heads()[0]['hd_'+g];k=np.isin(h['p'][h['F'][:,0]],[10,11]);L.append(dict(V=h['V'],F=h['F'][k],W=h['W']))
    for x in L:V.append(x['V']);F.append(x['F']+o);Wl.append(x['W'][:,:NB]);o+=len(x['V'])
    return Surf(np.concatenate(V),np.concatenate(F),np.concatenate(Wl))
def xfer(g,P,Wp,dB,k=8,lam=.25):
    """몸 꼭짓점 차이 dB[19158,3](m) 를 몸 가까이의 점 P 로 옮긴다. 뼈 가중치가 비슷한 몸 꼭짓점을 고른다"""
    key=('x',g)
    if key not in _c:
        m=sk.RG!=255;_c[key]=(np.nonzero(m)[0],cKDTree(BP[g][m]))
    ix,kd=_c[key];d,i=kd.query(P,k=24);Wb=sk.W[ix[i]];dw=np.abs(Wb-Wp[:,None,:NB]).sum(2);c=d+lam*dw*.1;o=np.argsort(c,1)[:,:k];c=np.take_along_axis(c,o,1);i=np.take_along_axis(i,o,1);w=1/(c+.003)**2;w/=w.sum(1,keepdims=True);return np.einsum('vk,vkj->vj',w,dB[ix[i]])
# ---------- 세밀도 줄이기 (meshoptimizer) ----------
def simp(V,N,uv,F,ratio,err=.05):
    import ctypes
    from meshoptimizer._loader import lib as _L
    f_=_L.meshopt_simplifyWithAttributes;z=ctypes.c_size_t;p=ctypes.c_void_p;f_.argtypes=[p,p,z,p,z,z,p,z,p,z,p,z,ctypes.c_float,ctypes.c_uint,p];f_.restype=z
    d=np.zeros(F.size,np.uint32);f=np.ascontiguousarray(F,np.uint32).ravel();v=np.ascontiguousarray(V,np.float32);at=np.ascontiguousarray(np.concatenate([N,uv],1),np.float32);w=np.array([.35,.35,.35,.6,.6],np.float32)
    n=f_(d.ctypes.data,f.ctypes.data,f.size,v.ctypes.data,len(v),12,at.ctypes.data,20,w.ctypes.data,5,None,int(F.size*ratio)//3*3,err,0,None);return d[:n].reshape(-1,3).astype(int)
