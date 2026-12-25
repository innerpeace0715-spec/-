from run import *
from collections import defaultdict,Counter
adj=defaultdict(list)
for i,e in enumerate(E):adj[e[0]].append((i,1));adj[e[1]].append((i,-1))
def hd(i,d,k=14):
    p=P(i)[:,[0,2]];p=p if d>0 else p[::-1];s=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(p,axis=0).T))]);q=np.array([np.interp(min(k,s[-1]),s,p[:,j]) for j in(0,1)])-p[0];return q/np.hypot(*q)
K=[]
for n_,l in adj.items():
    if len(l)==2:
        a,b=[hd(*x) for x in l];an=180-math.degrees(math.acos(np.clip(a@b,-1,1)));K.append((round(an),n_,[E[i][2] for i,_ in l]))
K.sort(reverse=True);print('두 갈래 마디',len(K),'꺾임 분포',Counter(min(9,k[0]//10) for k in K),K[:12])
def curv(p):# 12m 간격으로 잰 반경
    q=res(p,12)[:,[0,2]]
    return rmin(q) if len(q)>2 else 1e9
R=[(curv(P(i)),i,e[2]) for i,e in enumerate(E) if e[2]!=4]
for c in(0,1,2,5):
    v=[r for r,i,k in R if k==c];print(c,len(v),{t:sum(x<t for x in v) for t in(8,12,18,25,35,50)})
near=defaultdict(list)
for k,b in enumerate(L['bld']):
    if b[0]!=V:near[(int(b[1]//120),int(b[3]//120))].append(k)
def bcl(p,w):
    s=arc(p);q=np.stack([np.interp(np.arange(0,s[-1]+4,4),s,p[:,k]) for k in(0,2)],1);ks=set()
    for v in q[::8]:
        a,b=int(v[0]//120),int(v[1]//120)
        for i in(-1,0,1):
            for j in(-1,0,1):ks.update(near[(a+i,b+j)])
    out=set()
    for k in ks:
        b=L['bld'][k];dx=q-np.array([b[1],b[3]]);wd,dp=DIM[L['bt'][b[0]]];c,sn=math.cos(b[4]),math.sin(b[4]);lx=dx[:,0]*c-dx[:,1]*sn;lz=dx[:,0]*sn+dx[:,1]*c
        if (np.hypot(np.maximum(abs(lx)-wd/2,0),np.maximum(abs(lz)-dp/2,0))<w).any():out.add(k)
    return out
def wid(i):return HWS[E[i][2]]+SW[E[i][2]]+.6
def yfit(q,old):
    pj=[proj(old,v) for v in q];return np.array([v[0] for v in pj]),pj
# 1) 직각으로 꺾인 두 갈래 마디를 둥글게
done=0;vd=set();skip=[]
for an,n_,cl in K:
    if an<22 or any(E[i][2] in(3,4) for i,_ in adj[n_]):continue
    legs=adj[n_];ok=False
    if legs[0][0]==legs[1][0]:continue
    for T in(70,55,42,32,24):
        q=[]
        for i,d in legs:
            p=P(i);p=p if d>0 else p[::-1];s=arc(p);t=min(T,s[-1]*.42);q.append((p,s,t))
        c=np.array([N[n_][0],N[n_][1],N[n_][2]]);A,B=[np.array([np.interp(t,s,p[:,k]) for k in range(3)]) for p,s,t in q]
        u=np.linspace(0,1,17)[:,None];cv=(1-u)**2*A+2*u*(1-u)*c+u*u*B
        if min(q[0][2],q[1][2])<14:continue
        mw=max(wid(i) for i,_ in legs);bad=bcl(cv,mw)-bcl(np.stack([A,c,B]),mw)
        hard=[k for k in bad if not L['bt'][L['bld'][k][0]] in('house','villa','row2','shop3')]
        if hard or len(bad)>3:continue
        vd|=bad;ok=True
        for (i,d),(p,s,t),half in zip(legs,q,(cv[:9][::-1],cv[8:])):
            m=s>t+1;br=E[i][6] if d>0 else E[i][6][::-1];np_=np.concatenate([half,p[m]]);nb='0'*len(half)+''.join(np.array(list(br))[m])
            if d<0:np_=np_[::-1];nb=nb[::-1]
            E[i][5]=[round(float(v),2) for v in np_.reshape(-1)];E[i][6]=nb;E[i][3 if d>0 else 4]=4.5
        N[n_][:3]=[round(float(v),2) for v in cv[8]];done+=1;break
    if not ok:skip.append((an,n_))
print('둥글린 마디',done,'남김',skip)
# 2) 간선 안쪽 급커브 펴기
tgt={0:70,1:50,2:36,5:42};better=[];left=[]
for i,e in enumerate(E):
    c=e[2]
    if c not in tgt:continue
    r0=curv(P(i))
    if r0>=tgt[c]:continue
    old=P(i);s=arc(old);n0=len(old)
    if s[-1]<45:continue
    p=res(old,6);q=p.copy();sb=bcl(old,wid(i));best=(r0,None);k0=max(1,int(e[3]*.6//6));k1=max(1,int(e[4]*.6//6))
    brs=e[6]
    for it in range(1,900):
        m=(q[:-2]+q[2:])/2;d=q.copy();d[1:-1]+=.5*(m-q[1:-1]);d[:k0+1]=p[:k0+1];d[len(p)-k1-1:]=p[len(p)-k1-1:]
        off=np.hypot(d[:,0]-p[:,0],d[:,2]-p[:,2]);cap=14 if c==5 else 10;f=np.minimum(1,cap/np.maximum(off,1e-6))[:,None];d=p+(d-p)*f;q=d
        if it%30==0:
            r=curv(q)
            if r>best[0]*1.05 and not(bcl(q,wid(i))-sb):best=(r,q.copy())
            if r>=tgt[c]:break
    if best[1] is None:left.append((round(r0),i,c));continue
    q=best[1];y,pj=yfit(q[:,[0,2]],old);q[:,1]=y;q[0]=old[0];q[-1]=old[-1]
    e[5]=[round(float(v),2) for v in q.reshape(-1)];e[6]=''.join(brs[min(n0-1,v[1])] for v in pj);better.append((r0,best[0],c))
print('편 간선',len(better),'못 편 간선',len(left),sorted(left)[:12])
R=[(curv(P(i)),i,e[2]) for i,e in enumerate(E) if e[2]!=4]
for c in(0,1,2,5):
    v=[r for r,i,k in R if k==c];print(c,len(v),{t:int(sum(x<t for x in v)) for t in(8,12,18,25,35,50)})
