# 동작 싸기: out/anim.pkl → f/site/assets/hum/anim.json (gzip+base64, 회전은 int16). 발 미끄러짐과 뜬 발을 여기서 먼저 바로잡는다
import os,sys,json,gzip,base64
os.chdir(os.path.dirname(os.path.abspath(__file__)))
if not os.path.exists('out/anim.pkl'):os.system(sys.executable+' an.py')
from mo import *
A=pickle.load(open('out/anim.pkl','rb'));OUT='/home/user/-/f/site/assets/hum/anim.json'
I=[MB.index(sk.B[PAR[ID[b]]][0]) if PAR[ID[b]]>=0 else -1 for b in MB];X=lambda n:MB.index(n)
WALK=['wm','wm2','wf','wf2','wq','wb','wo','ws','wn','wc'];RUN=['jg','rn','sp']
def handfix():
    """mo.align 은 손바닥 쪽을 손등으로 보고 맞췄다. 손을 결 방향으로 반 바퀴 돌려 바로잡는 회전"""
    C={}
    for g in 'mf':
        A_,q=AL[g];C[g]=[]
        for s,k in(('L',1),('R',-1)):
            h=q[ID['han'+s]];fi=q[ID['fga'+s]]-h;ix=q[ID['ixa'+s]]-q[ID['fga'+s]];pn=-np.cross(fi,ix)*k;N=Ro.from_matrix(frame(np.array([k,0,0.]),np.array([0,1.,0]))@frame(fi,pn).T);C[g].append(A_['han'+s].inv()*N)
    return C
def wr(q):
    R=[]
    for i in range(22):r=Ro.from_quat(q[:,i]);R.append(R[I[i]]*r if i else r)
    return R
def lq(R):return np.stack([(R[I[i]].inv()*R[i] if i else R[i]).as_quat() for i in range(22)],1)
def rows(v):return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def fr(d,a):d=rows(d);a=rows(a-d*(a*d).sum(-1,keepdims=True));return np.stack([d,a,np.cross(d,a)],-1)
def legik(R,h,s,ank,Rf,g):
    """골반과 발목 자리가 정해졌을 때 허벅지·정강이 회전을 다시 푼다"""
    q=AL[g][1]/10;t,k,f,o=(ID[n+s] for n in('thi','shi','foo','toe'));it=X('thi'+s);u=q[k]-q[t];v=q[f]-q[k];a,b=np.linalg.norm(u),np.linalg.norm(v)
    H=h+R[0].apply(q[t]-q[0]);D=ank-H;L=np.linalg.norm(D,axis=1);Lc=np.clip(L,.25,(a+b)*.9985);D=D/L[:,None]
    kn=H+R[it].apply(u);p=kn-H;p=p-D*(p*D).sum(1,keepdims=True)+R[0].apply([0,0,.012]);p=rows(p-D*(p*D).sum(1,keepdims=True));ca=(a*a+Lc**2-b*b)/(2*a*Lc);sa=np.sqrt(np.maximum(0,1-ca**2));K=H+D*(a*ca)[:,None]+p*(a*sa)[:,None];F=H+D*Lc[:,None]
    ax=np.cross(p,D)*-1.;ax=np.cross(rows(K-H),rows(F-K));bad=np.linalg.norm(ax,axis=1)<.02;ax=np.where(bad[:,None],np.cross(D,-p),ax);ax=rows(ax)
    e=np.array([1.,0,0]);R[it]=Ro.from_matrix(fr(K-H,ax)@fr(u,e).T);R[it+1]=Ro.from_matrix(fr(F-K,ax)@fr(v,e).T);tl=R[it+2].inv()*R[it+3];R[it+2]=Rf;R[it+3]=Rf*tl
    return float((L-Lc).max())
def foot(R,h,s,g):
    q=AL[g][1]/10;J=FK(R,h,g);return J[ID['foo'+s]],J[ID['toe'+s]],R[X('foo'+s)]
HEEL=np.array([0,-.045,-.045]);
def low(ank,Rf,s,g):
    q=AL[g][1]/10;f,t=q[ID['foo'+s]],q[ID['toe'+s]];b=ank+Rf.apply(t-f);hl=ank+Rf.apply(HEEL);return b,np.minimum(b[:,1]-t[1],hl[:,1]-(f[1]+HEEL[1]))
def runs(m):
    """둥근 구간에서 가장 긴 참 구간 (시작, 길이)"""
    n=len(m);b=(0,0)
    if m.all():return 0,n
    for i in range(n):
        if m[i] and not m[i-1]:
            k=0
            while m[(i+k)%n]:k+=1
            if k>b[1]:b=(i,k)
    return b
def loop(nm,v):
    g=v['g'];q=v['q'];h=v['h'].copy();R=wr(q);n=len(q);sp=v['spd']*(-1 if nm=='wb' else 1);C=[];rep=[]
    # 좌우 흔들림은 한 번 도는 파도 하나만 남기고 줄인다
    t=np.arange(n)/n*2*np.pi;x=h[:,0]-np.linspace(0,1,n)*0;c=(x*np.cos(t)).mean()*2,(x*np.sin(t)).mean()*2;am=np.hypot(*c);k=min(1,.022/max(am,1e-6));hx=(c[0]*np.cos(t)+c[1]*np.sin(t))*k;h[:,0]=0
    # 몸통이 옆으로 기울거나 돌아간 평균값을 지운다
    mh=R[0].mean();e=mh.as_euler('yxz');fx=Ro.from_euler('yxz',[0,e[1]*.8,0])*mh.inv()
    for i in range(22):
        if i<14:R[i]=fx*R[i]
    FT={}
    for s,k_ in(('L',1),('R',-1)):
        ank,toe,Rf=foot(wr(q),h,s,g);b,lo=low(ank,Rf,s,g);vz=(np.roll(b[:,2],-1)-np.roll(b[:,2],1))*15
        m=(lo<lo.min()+(.035 if nm in RUN else .03))&(np.abs(vz+sp)<abs(sp)*.55+.25);i0,L=runs(m|(np.roll(m,1)&np.roll(m,-1)))
        ix=(i0+np.arange(L))%n;md=ix[L//3:max(L//3+1,2*L//3)]
        # 발바닥이 바닥과 나란해야 할 때의 기울기를 0으로, 발끝은 살짝 바깥으로
        Rm=Rf[md].mean();f=Rm.apply([0,0,1]);yw=np.arctan2(f[0],f[2]);want=np.clip(yw,*sorted((k_*.04,k_*.17)));Rf=Ro.from_euler('y',want)*Rm.inv()*Rf
        b,lo=low(ank,Rf,s,g);d0=lo[ix].copy();off=np.zeros((n,3));w=(.074 if g=='f' else .092)*(1 if nm not in RUN else .62)+(.05 if nm=='wo' else 0)
        tt=np.arange(L)-(L-1)/2;zl=b[ix,2];zc=zl.mean();off[ix,2]=zc-sp*tt/30-zl;off[ix,0]=k_*w-b[ix,0];off[ix,1]=-lo[ix]
        M=n-L;a0,a1=off[ix[-1]],off[ix[0]]
        for j in range(M):
            u=(j+1)/(M+1);u=u*u*(3-2*u);r=(i0+L+j)%n;off[r]=a0*(1-u)+a1*u
            off[r,0]-=(b[r,0]-(b[ix[-1],0]*(1-u)+b[ix[0],0]*u))*.5
        ank=ank+off;b,lo=low(ank,Rf,s,g);ank[:,1]+=np.maximum(0,.004-lo)*(~np.isin(np.arange(n),ix));cf=np.zeros(n,int);cf[ix]=1;C.append(cf);FT[s]=(ank,Rf);rep.append((L,round(float(np.abs(off[ix,2]).max()),3),round(float(-off[ix,1].mean()),3)))
        dy=off[ix,1].mean();h[:,1]+=dy/2
    h[:,0]=hx
    # 다리가 모자라면 골반을 낮춘다
    q_=AL[g][1]/10
    for _ in range(3):
        need=np.zeros(n)
        for s in 'LR':
            H=h+R[0].apply(q_[ID['thi'+s]]-q_[0]);a=np.linalg.norm(q_[ID['shi'+s]]-q_[ID['thi'+s]])+np.linalg.norm(q_[ID['foo'+s]]-q_[ID['shi'+s]]);d=FT[s][0]-H;hz=np.hypot(d[:,0],d[:,2]);need=np.maximum(need,-d[:,1]-np.sqrt(np.maximum((a*.997)**2-hz**2,.01)))
        need=np.maximum(need,0);w=np.exp(-.5*(np.arange(-n//2,n//2)/1.6)**2);f=np.fft.ifft(np.fft.fft(need)*np.fft.fft(np.fft.ifftshift(w/w.sum() if n%2==0 else w/w.sum()))).real;h[:,1]-=np.maximum(f,0)*(1.15 if _<2 else 1)
    R=level(R,{'wo':-.18,'ws':-.16,'wn':-.25,'sp':.06}.get(nm,.03),1.,.6)
    er=[legik(R,h,s,*FT[s],g) for s in 'LR'];print(nm,n,'디딤',rep,'다리 모자람',np.round(er,3),'골반',h[:,1].min().round(3),h[:,1].max().round(3))
    return lq(R),h,C
def level(R,pit,k=1.,cut=1.):
    """머리가 늘 숙이거나 돌아가 있는 평균값을 지우고, 흔들림은 cut 배로 줄인다. 목이 반을 나눠 진다"""
    e=R[5].mean().as_euler('yxz');C=Ro.from_euler('yxz',[0,L_(e[1],-pit,k),e[2]*(1-k)])*R[5].mean().inv();r=C.as_rotvec();R[4]=Ro.from_rotvec(r*.5)*R[4];R[5]=C*R[5]
    if cut<1:m=R[5].mean();R[5]=Ro.from_rotvec((R[5]*m.inv()).as_rotvec()*cut)*m
    return R
L_=lambda a,b,t:a+(b-a)*t
def fade(q,h,m):
    """끝과 처음을 겹쳐 이어지는 동작으로"""
    n=len(q)-m;w=np.linspace(0,1,m+2)[1:-1];w=w*w*(3-2*w);Q=q[:n].copy();H=h[:n].copy();a=q[n:];b=q[:m];a=a*np.where((a*b).sum(-1,keepdims=True)<0,-1,1);Q[:m]=b*w[:,None,None]+a*(1-w[:,None,None]);Q/=np.linalg.norm(Q,axis=-1,keepdims=True);H[:m]=h[:m]*w[:,None]+h[n:]*(1-w[:,None]);return Q,H
def stand(nm,q,h,g,sc=.6,wd=(.098,.12)):
    """서 있는 동작: 두 발을 바닥에 붙인다"""
    q,h=fade(q,h,30);R=wr(q);n=len(q);mh=R[0].mean();e=mh.as_euler('yxz');fx=Ro.from_euler('y',-e[0])
    c=h.mean(0)*[1,0,1];h=fx.apply(h-c);R=[fx*r for r in R];FT={};dy=0
    for s,k_ in(('L',1),('R',-1)):
        ank,toe,Rf=foot(R,h,s,g);Rm=Rf.mean();f=Rm.apply([0,0,1]);yw=np.clip(np.arctan2(f[0],f[2]),*sorted((k_*.08,k_*.32)));r=Ro.from_euler('y',yw);a=np.median(ank,0);dy+=(AL[g][1][ID['foo'+s]][1]/10-a[1])/2;a[1]=AL[g][1][ID['foo'+s]][1]/10;a[0]=k_*np.clip(abs(a[0]),*wd);FT[s]=(np.repeat(a[None],n,0),Ro.from_quat(np.repeat(r.as_quat()[None],n,0)))
    m=(FT['L'][0][0]+FT['R'][0][0])/2*[1,0,1]
    for s in 'LR':FT[s]=(FT[s][0]-m-[0,0,.035],FT[s][1])
    a=h.mean(0);h=(h-a)*[sc,1,sc]+[0,a[1]+dy,0];h[:,2]+=.0
    q_=AL[g][1]/10
    for s in 'LR':
        H=h+R[0].apply(q_[ID['thi'+s]]-q_[0]);L=np.linalg.norm(q_[ID['shi'+s]]-q_[ID['thi'+s]])+np.linalg.norm(q_[ID['foo'+s]]-q_[ID['shi'+s]]);d=FT[s][0]-H;h[:,1]-=max(0,(-d[:,1]-np.sqrt((L*.9975)**2-d[:,0]**2-d[:,2]**2)).max())
    # 무릎이 엉거주춤하지 않게 디딘 다리가 거의 펴질 때까지 골반을 올린다
    up=np.full(n,9.)
    for s in 'LR':
        H=h+R[0].apply(q_[ID['thi'+s]]-q_[0]);L=np.linalg.norm(q_[ID['shi'+s]]-q_[ID['thi'+s]])+np.linalg.norm(q_[ID['foo'+s]]-q_[ID['shi'+s]]);d=FT[s][0]-H;up=np.minimum(up,np.sqrt((L*.9965)**2-d[:,0]**2-d[:,2]**2)+d[:,1])
    w=np.ones(21)/21;h[:,1]+=np.convolve(np.r_[up[-10:],up,up[:10]],w,'valid')-.001
    R=level(R,-.02,1.,.55);er=[legik(R,h,s,*FT[s],g) for s in 'LR'];q=None;print(nm,n,'선 자세 발',FT['L'][0][0].round(3),FT['R'][0][0].round(3),'골반',h.min(0).round(3),h.max(0).round(3),np.round(er,3));return lq(R),h
def rise(nm,q,h,a,b):
    """일어나기: 끝에서 원점에 앞을 보고 서게 맞춘다"""
    q=q[a:b];h=h[a:b];R=wr(q);f=R[0][-6:].mean().apply([0,0,1]);fx=Ro.from_euler('y',-np.arctan2(f[0],f[2]));h=fx.apply(h);h=h-h[-1]*[1,0,1];R=[fx*r for r in R];q=lq(R);J=FK(R,h);lo=np.min([p[:,1] for p in J.values()],0);h[:,1]+=np.maximum(0,.045-lo);print(nm,len(q),'시작 골반',h[0].round(2),'머리',J[ID['head']][0].round(2),'끝',h[-1].round(2));return q,h
def main():
    C=handfix()
    for v in A.values():
        if v:
            for i,b in enumerate((X('hanL'),X('hanR'))):v['q'][:,b]=(Ro.from_quat(v['q'][:,b])*C[v['g']][i]).as_quat()
    M={};Q=[];H=[];o=0
    def put(n,q,h,g,cyc=0,spd=0,st=0,C=None):
        nonlocal o
        for j in range(1,len(q)):q[j]*=np.where((q[j]*q[j-1]).sum(-1,keepdims=True)<0,-1,1)
        M[n]=dict(o=o,n=len(q),g=g,y=cyc,v=round(float(spd),3),s=round(float(st),3));o+=len(q);Q.append(q);H.append(h)
        if C:M[n]['c']=[''.join(map(str,c)) for c in C]
    for n in WALK+RUN:
        if A.get(n) and n!='wc':q,h,C=loop(n,A[n]);put(n,q,h,A[n]['g'],1,A[n]['spd'],A[n]['str'],C)
    q,h=stand('id',A['id']['q'],A['id']['h'],'m');put('id',q,h,'m',1)
    q,h=stand('fi',A['id']['q'][::-1].copy(),A['id']['h'][::-1]*[1,.982,1],'f',.7,(.06,.082));put('fi',q,h,'f',1)
    for n,a,b in(('tk',0,300),('ph',0,217),('pu',0,150)):q,h=fade(A[n]['q'][a:b],A[n]['h'][a:b],24);q=lq(level(wr(q),0,1,.8)) if n=='tk' else q;put(n,q,h,'m',1)
    q=A['tk2']['q'].copy();put('tf',lq(level(wr(q),0,1,.8)),A['tk2']['h'],'f');put('wv',A['wv']['q'][8:66],A['wv']['h'][8:66],'m')
    for n,a,b in(('gu',60,200),('gf',70,200),('gs',90,225)):q,h=rise(n,A[n]['q'],A[n]['h'],a,b);put(n,q,h,'m')
    q=np.concatenate(Q);h=np.concatenate(H);qi=np.round(q*32767).astype(np.int64);hi=np.round(h*10000).astype(np.int64)
    def zz(a):d=np.diff(a,axis=0,prepend=0).T.ravel();z=np.where(d>=0,d*2,-d*2-1).astype(np.uint32).view(np.uint8).reshape(-1,4)[:,:3];return z.T.tobytes()   # 뼈·성분별로 앞 장과의 차이
    js=json.dumps(dict(fps=30,F=len(q),B=22,clips=M)).encode();b=len(js).to_bytes(4,'little')+js+zz(qi.reshape(len(q),-1))+zz(hi);z=gzip.compress(b,9);json.dump({'z':base64.b64encode(z).decode()},open(OUT,'w'));print(len(q),'장',len(b),'→',os.path.getsize(OUT))
if __name__=='__main__':main()
