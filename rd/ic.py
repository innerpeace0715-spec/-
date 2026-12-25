from lay import *
import copy,sys
E=L['edges'];N=L['nodes'];OW=L['ow'];HWE=L['hwe'];V=L['bt'].index('void')
HWS=[c[0] for c in L['cls']];SW=[c[1] for c in L['cls']]
def P(i):return np.array(E[i][5],float).reshape(-1,3)
def arc(p):return np.concatenate([[0],np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))])
def res(p,st=16):
    s=arc(p);n_=max(2,int(round(s[-1]/st))+1);t=np.linspace(0,s[-1],n_);return np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1)
def at(p,s,u):
    x,y,z=[np.interp(u,s,p[:,k]) for k in range(3)];a=[np.interp(min(u+4,s[-1]),s,p[:,k]) for k in(0,2)];b=[np.interp(max(u-4,0),s,p[:,k]) for k in(0,2)]
    d=np.array(a)-np.array(b);d/=np.hypot(*d);return np.array([x,y,z]),d
def herm(p0,d0,p1,d1,k0,k1,n_=60):
    t=np.linspace(0,1,n_)[:,None];b0,b1=p0+d0*k0,p1-d1*k1
    return (1-t)**3*p0+3*(1-t)**2*t*b0+3*(1-t)*t*t*b1+t**3*p1
def rmin(q):
    a,b,c=q[:-2],q[1:-1],q[2:];A=np.hypot(*(b-a).T);B=np.hypot(*(c-b).T);C=np.hypot(*(c-a).T);ar=abs((b-a)[:,0]*(c-a)[:,1]-(b-a)[:,1]*(c-a)[:,0])/2;return (A*B*C/(4*np.maximum(ar,1e-9))).min()
def gnd(x,z):return H(x,z)+.4
DIM=json.loads(open('/home/user/-/rd/dim.txt').read());TOWN={};TDIR={};log=[];newE=[];em=[];nt=[];grp={};jc={};icn=[];void=set();lines=[]
def node(x,y,z):N.append([round(x,2),round(y,2),round(z,2),0]);return len(N)-1
def edge(a,b,c,p,br=None,ow=0,i=None,hi=None):
    e=[a,b,c,4.5,4.5,[round(float(v),2) for v in p.reshape(-1)],br or '0'*len(p)]
    if i is None:E.append(e);i=len(E)-1
    else:E[i]=e
    if ow:OW[str(i)]=ow
    if hi is not None:HWE[str(i)]=hi
    return i
def build(r,jcn=False,shift=0,W=150,S=290):
    global N
    e=E[r];hn=e[0];assert True
    town=e[1];rp=P(r);c0=e[2]
    inc=[i for i,q in enumerate(E) if q[2]==3 and hn in q[:2] and i!=r]
    if jcn:# 가지 고속도로: 본선 두 간선은 가장 곧게 이어지는 짝
        inc=[i for i in inc if HWE[str(i)]==0]
    assert len(inc)==2,(r,inc)
    i1=next(i for i in inc if E[i][1]==hn);i2=next(i for i in inc if E[i][0]==hn)
    p1,p2=P(i1),P(i2);G=np.concatenate([p1,p2[1:]]);Gb=E[i1][6]+E[i2][6][1:] ;s=arc(G);s0=arc(p1)[-1]+shift
    if shift and not 0<s0<s[-1]:raise SystemExit('shift')
    C,d=at(G,s,s0);rgt=np.array([-d[1],d[0]]);tv=rp[-1,[0,2]]-C[[0,2]] if not jcn else rp[min(4,len(rp)-1),[0,2]]-C[[0,2]]
    sd=1 if rgt@tv>0 else -1
    if sd<0:# 가까운 쪽이 늘 진행 방향의 오른쪽이 되게 방향을 뒤집는다
        G=G[::-1];Gb=Gb[::-1];s0=s[-1]-s0;s=arc(G);C,d=at(G,s,s0);rgt=np.array([-d[1],d[0]])
    def Q(u,w):
        c,dd=at(G,s,s0+u);n_=np.array([-dd[1],dd[0]]);return np.array([c[0]+n_[0]*w,c[2]+n_[1]*w]),dd,c[1]
    A,B=[at(G,s,s0+u)[0] for u in(-S,S)]
    J2,dj,_=Q(0,W);K2,dk,_=Q(0,-W);nJ=np.array([-dj[1],dj[0]])
    yJ,yK=gnd(*J2),gnd(*K2);yh=C[1]
    if jcn:yJ=proj(rp,J2)[0]
    Na=node(*A);Nb=node(*B);K=node(K2[0],yK,K2[1]);J=hn;N[hn]=[round(J2[0],2),round(yJ,2),round(J2[1],2),0]
    # 본선 자르기
    sg=arc(p1)[-1]+shift;fa,fb=(Na,Nb) if sd>0 else (Nb,Na)  # 원래 방향으로 앞·뒤 마디
    G0=np.concatenate([p1,p2[1:]]);b0=(E[i1][6]+E[i2][6][1:]);t0=arc(G0)
    def cut(a,b):
        m=(t0>a+1)&(t0<b-1);q=[at(G0,t0,a)[0]]+list(G0[m])+[at(G0,t0,b)[0]];return np.array(q),'0'+''.join(np.array(list(b0))[m])+'0'
    qa=cut(0,sg-S);qm=cut(sg-S,sg+S);qb=cut(sg+S,t0[-1]);hi=HWE[str(i1)];a1,b2=E[i1][0],E[i2][1];br1,br2=E[i1][6],E[i2][6]
    ta,tb=E[i1][3],E[i2][4]
    edge(a1,fa,3,qa[0],qa[1],i=i1);E[i1][3]=ta;edge(fb,b2,3,qb[0],qb[1],i=i2);E[i2][4]=tb
    m_=edge(fa,fb,3,qm[0],qm[1],hi=hi);em.append(m_)
    # 연결 도로: J → 다리 → K
    w=np.linspace(W,-W,61);pts=[Q(0,v)[0] for v in w];top=yh+7.9;ys=[]
    for k,v in enumerate(w):
        a=abs(v);g=yJ if v>0 else yK;t=np.clip((W-14-a)/(W-14-26),0,1);h=t*t*(3-2*t)*.35+t*.65;h=h if t<1 else 1;ys.append(g+(top-g)*h)
    ys=np.convolve(np.pad(ys,3,mode='edge'),np.ones(7)/7,'valid');bp=np.array([[a[0],y,a[1]] for a,y in zip(pts,ys)])
    br=''.join('1' if y-H(a[0],a[1])>3.2 else '0' for a,y in zip(pts,ys))
    kb=edge(J,K,4,bp,br);nt.append(kb)
    # 램프 네 개
    def ramp(u0,sgn,wT,node0,nodeT,inbound):
        # 본선(u0, 0)에서 진행 sgn 쪽으로 나가 (0,wT)로. inbound: 본선으로 들어오는 차로면 방향만 반대
        p0,d0,y0=Q(u0,0);pT=(J2 if wT>0 else K2);yT=yJ if wT>0 else yK;d0=d0*sgn;nT=np.array([-dj[1],dj[0]])*np.sign(wT)
        an=math.radians(38);dT=dj*sgn*math.cos(an)+nT*math.sin(an)
        q=herm(p0,d0,pT,dT,150,80);S_=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(q,axis=0).T))]);n_=int(S_[-1]//14)+1;t=np.linspace(0,S_[-1],n_+1);q=np.stack([np.interp(t,S_,q[:,k]) for k in(0,1)],1)
        g=np.array([gnd(*v) for v in q]);k=np.clip(t/S_[-1],0,1);y=y0+(yT-y0)*(k*k*(3-2*k));y=np.maximum(y,g-.6);y[0]=y0;y[-1]=yT;y[1:-1]=np.convolve(y,[.25,.5,.25],'same')[1:-1]
        lines.append((round(rmin(q)),round(S_[-1])));p=np.stack([q[:,0],y,q[:,1]],1);return edge(node0,nodeT,4,p,ow=-1 if inbound else 1)
    rs=[ramp(-S,1,W,Na,J,0),ramp(S,-1,W,Nb,J,1),ramp(S,-1,-W,Nb,K,0),ramp(-S,1,-W,Na,K,1)]
    # 시내 쪽 연결로
    if TOWN.get(r):town=TOWN[r];x_,y_,z_,_=N[town];v=np.array([x_,z_])-J2;D=np.hypot(*v);q=herm(J2,nJ,np.array([x_,z_]),TDIR[r],D*.4,D*.4);rp=np.stack([q[:,0],np.linspace(yJ,y_,60),q[:,1]],1)
    if not jcn:
        t_=rp[-1,[0,2]]-rp[-3,[0,2]];t_/=np.hypot(*t_);D=np.hypot(*(rp[-1,[0,2]]-J2));rest=rp
        if D>420:# 긴 연결로: 원래 길에 합류
            q0=rp[:,[0,2]];dd=np.hypot(*(q0-J2).T);k=int(np.argmax((dd>330)&(np.arange(len(q0))>np.argmin(dd))));t2=q0[k+1]-q0[k-1];t2/=np.hypot(*t2);q=herm(J2,nJ,q0[k],t2,140,140);q=np.concatenate([q,q0[k+1:]]);oy=np.concatenate([np.linspace(yJ,rp[k,1],60),rp[k+1:,1]])
        else:q=herm(J2,nJ,rp[-1,[0,2]],t_,D*.38,D*.38);oy=np.linspace(yJ,rp[-1,1],60)
        p=res(np.stack([q[:,0],oy,q[:,1]],1));
        for k in range(1,len(p)-1):p[k,1]=max(p[k,1],gnd(p[k,0],p[k,2])-.6)
        ot=E[r][4];edge(J,town,4,p,i=r);E[r][4]=ot;lines.append(('연결',round(rmin(p[:,[0,2]])),round(arc(p)[-1])))
    else:
        ex=E[r][3:5];q0=rp[:,[0,2]];dd=np.hypot(*(q0-J2).T);k=int(np.argmax((dd>520)&(np.arange(len(q0))>np.argmin(dd))));t2=q0[k+1]-q0[k-1];t2/=np.hypot(*t2);q=herm(J2,nJ,q0[k],t2,230,230);b=E[r][6];q=np.concatenate([q[:-1],q0[k:]]);p=res(np.stack([q[:,0],q[:,0]*0,q[:,1]],1),18);pj=[proj(rp,v[[0,2]]) for v in p];p[:,1]=[v[0] for v in pj];p[0,1]=yJ;p[-1]=rp[-1];bs=''.join(b[min(len(b)-1,v[1])] for v in pj);hi_=HWE[str(r)];edge(J,town,3,p,bs,i=r,hi=hi_);E[r][4]=ex[1];lines.append(('가지',round(rmin(p[:,[0,2]])),round(arc(p)[-1])))
    for q in(Na,Nb,K,J):grp[str(q)]=J
    icn.extend([Na,Nb])
    if jcn:jc.update({str(Na):J,str(Nb):J})
    return dict(r=r,J=J,K=K,Na=Na,Nb=Nb,em=m_,kb=kb,rs=rs)
# 마디마다 도로 폭이 갈라지는 거리
def proj(p,q):
    a=p[:-1][:,[0,2]];d=p[1:][:,[0,2]]-a;t=np.clip(((q-a)*d).sum(1)/np.maximum((d*d).sum(1),1e-9),0,1);D=np.hypot(*(a+d*t[:,None]-q).T);k=int(D.argmin());return p[k,1]+(p[k+1,1]-p[k,1])*t[k],k
def trims(n_,cap=134):
    I=[(i,1) for i,e in enumerate(E) if e[0]==n_]+[(i,-1) for i,e in enumerate(E) if e[1]==n_];leg=[]
    for i,d in I:
        p=P(i)[:,[0,2]];p=p if d>0 else p[::-1];s=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(p,axis=0).T))]);leg.append((i,d,p,s,HWS[E[i][2]]+SW[E[i][2]]))
    f=lambda l,t:np.array([np.interp(t,l[3],l[2][:,k]) for k in(0,1)])
    out=[]
    for a in leg:
        need=4.5
        for b in leg:
            if a is b:continue
            da=f(a,30)-f(a,0);db=f(b,30)-f(b,0);cs=da@db/(np.hypot(*da)*np.hypot(*db))
            if cs<-.9:continue
            t=4.5
            while t<cap:
                q=f(a,t);ss=np.linspace(0,min(b[3][-1],t*1.6+30),80);m=min(np.hypot(*(q-f(b,v))) for v in ss)
                if m>=a[4]+b[4]+1.2:break
                t+=1.5
            need=max(need,t)
        out.append((a,need))
    for a,t in out:E[a[0]][3 if a[1]>0 else 4]=round(min(t,a[3][-1]*.46),2)
    return [(a[0],E[a[0]][2],round(t,1)) for a,t in out]

def clash(i,ign=()):
    a=P(i);s=arc(a);out={};A_=set(E[i][:2])
    for j,e in enumerate(E):
        if j==i or A_&set(e[:2]) or j in ign:continue
        b=P(j)
        if b[:,0].min()-60>a[:,0].max() or b[:,0].max()+60<a[:,0].min() or b[:,2].min()-60>a[:,2].max() or b[:,2].max()+60<a[:,2].min():continue
        sb=arc(b);nb=max(2,int(sb[-1]/6)+1);tb=np.linspace(0,sb[-1],nb);B_=np.stack([np.interp(tb,sb,b[:,k]) for k in range(3)],1)
        for u in np.arange(0,s[-1],8):
            q=np.array([np.interp(u,s,a[:,k]) for k in range(3)]);d=np.hypot(B_[:,0]-q[0],B_[:,2]-q[2]);k=d.argmin()
            if d[k]<HWS[E[i][2]]+SW[E[i][2]]+HWS[e[2]]+SW[e[2]]+1 and abs(B_[k,1]-q[1])<5.2:out.setdefault((j,e[2]),[]).append((round(u),round(d[k]),round(B_[k,1]-q[1],1)))
    return {k:(len(v),v[0]) for k,v in out.items()}
def bldclash(i,m=2.5):
    a=P(i);s=arc(a);w=HWS[E[i][2]]+SW[E[i][2]]+m;q=np.stack([np.interp(np.arange(0,s[-1]+4,4),s,a[:,k]) for k in(0,2)],1);out=[]
    for k,b in enumerate(L['bld']):
        if b[0]==V:continue
        dx=q-np.array([b[1],b[3]]);
        if (abs(dx).max(1)>110).all():continue
        wd,dp=DIM[L['bt'][b[0]]];c,sn=math.cos(b[4]),math.sin(b[4]);lx=dx[:,0]*c-dx[:,1]*sn;lz=dx[:,0]*sn+dx[:,1]*c
        if (np.hypot(np.maximum(abs(lx)-wd/2,0),np.maximum(abs(lz)-dp/2,0))<w).any():out.append(k)
    return out
