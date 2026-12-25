# 머리카락 심기: 두피에서 층층이 띠를 길러 낸다. 스타일은 인물 파일의 hair 로 정한다 (설명은 hero.py 맨 위)
from herot import *
ATL=2048
# 가닥 그림 칸: (u0,v0,u1,v1) v 0 = 끝, 1 = 뿌리
DEN=[(i/8+.004,.002,(i+1)/8-.004,.498) for i in range(8)]      # 촘촘한 묶음 8
MED=[(i/16+.004,.502,(i+1)/16-.004,.998) for i in range(8)]     # 끝이 갈라진 가는 묶음 8
THN=[(.5+i/32+.003,.502,.5+(i+1)/32-.003,.998) for i in range(8)]  # 몇 올만 있는 잔머리 8
BAB=[(.75+i/32+.003,.502,.75+(i+1)/32-.003,.748) for i in range(8)]  # 이마 선 솜털 8
SHT=[(.75+i/16+.003,.752,.75+(i+1)/16-.003,.998) for i in range(4)]  # 짧게 깎은 머리 4: 뿌리 쪽도 들쭉날쭉해 이음매가 없다
def atlas():
    """가닥 그림. RGB: R 명암(제곱근/1.6), G·B 결 방향, A 투명도 (h*.webp 와 같은 약속)"""
    rng=np.random.default_rng(21);S=2;R=np.full((ATL*S,ATL*S),.625,np.float32);Gx=np.full((ATL*S,ATL*S),.5,np.float32);A=np.zeros((ATL*S,ATL*S),np.float32)
    def tile_(t,n,w0,spread,wave,tip,fill,rt=.05):
        x0,y0,x1,y1=[int(v*ATL*S) for v in t];W,H=x1-x0,y1-y0;r=np.full((H,W),.60,np.float32);g=np.full((H,W),.5,np.float32);a=np.zeros((H,W),np.float32);o=np.argsort(rng.random(n));tt=np.linspace(0,1,34);gw=rng.normal(0,wave,3)
        for j in o:
            u=(j+.5)/n;c=.5+(u-.5)*(.90 if n>8 else .72)+rng.normal(0,.012);e=c+(.5-c)*spread+rng.normal(0,.05);l=1-abs(rng.normal(0,tip))-tip*.35*abs(u-.5)*2;l=np.clip(l,.35,.99);px=c+(e-c)*tt**1.6+gw[0]*np.sin(tt*2.6+gw[1]*9)*tt+rng.normal(0,wave*.8)*np.sin(tt*np.pi*rng.uniform(.8,2.2))*tt;b0=abs(rng.normal(0,rt));py=1-b0-tt*np.maximum(l-b0,.15);wd=w0*S*rng.uniform(.7,1.3)*np.clip((1-tt)**.55*1.2,0,1)*np.clip(.75+tt*3,0,1);sh=np.sqrt(np.clip(rng.normal(1.,.34),.3,1.9))/1.6
            for off,nx in((0,0),(-.33,-.55),(.33,.55)):
                m=np.zeros((H,W),np.uint8)
                for q in range(33):
                    w_=wd[q]*(1 if off==0 else .42)
                    if w_<.35:continue
                    d=off*wd[q]/W;cv2.line(m,(int(np.clip(px[q]+d,.01,.99)*W*16),int(py[q]*(H-1)*16)),(int(np.clip(px[q+1]+d,.01,.99)*W*16),int(py[q+1]*(H-1)*16)),255,max(1,int(round(w_))),cv2.LINE_AA,4)
                m=m/255.
                if off==0:r=r*(1-m)+sh*m;a=np.maximum(a,m)
                g=g*(1-m)+(nx*.5+.5)*m
        if fill:a=np.maximum(a,fill*(np.linspace(0,1,H)[:,None]>.45)*sm(0,.06,np.linspace(0,1,W))*sm(1,.94,np.linspace(0,1,W)))
        R[y0:y1,x0:x1]=r;Gx[y0:y1,x0:x1]=g;A[y0:y1,x0:x1]=a
    for t in DEN:tile_(t,56,6.2,.12,.035,.20,0,.10)
    for t in MED:tile_(t,24,4.8,.42,.06,.24,0,.16)
    for t in THN:tile_(t,4,4.2,.3,.10,.2,0)
    for t in BAB:tile_(t,6,3.2,.2,.12,.3,0)
    for t in SHT:tile_(t,26,4.6,.05,.05,.32,0,.30)
    f=lambda x:cv2.resize(x,(ATL,ATL),interpolation=cv2.INTER_AREA);R,Gx,A=f(R),f(Gx),f(A);w=cv2.GaussianBlur(A,(0,0),5)+1e-3;R=np.where(A>.35,R,cv2.GaussianBlur(R*A,(0,0),5)/w)
    return np.stack([R,Gx,np.full_like(R,.5)],-1),np.clip(A*1.1,0,1)
def save_atlas(force=0):
    """모든 주인공이 함께 쓰는 가닥 그림 hero_hair.webp: 회색 세 칸을 세로로 쌓았다 (명암, 결 방향, 투명도)"""
    from PIL import Image;f='/home/user/-/f/site/assets/hum/hero_hair.webp'
    if force or not os.path.exists(f):A,B=atlas();b=lambda a:(np.clip(a,0,1)*255+.5).astype(np.uint8);A[...,2]=A[...,0] if 0 else .5;Image.fromarray(np.concatenate([b(A[...,0]),b(A[...,1]),b(B)])).save(f,quality=84,method=6)
def load_atlas():
    from PIL import Image;a=np.asarray(Image.open('/home/user/-/f/site/assets/hum/hero_hair.webp').convert('L')).astype(np.float32)/255;r,g,b=np.split(a,3,0);return np.stack([r,g,np.full_like(r,.5)],2),b
class Scalp:
    def __init__(s,H,C):
        n2=len(H.S2);s.H=H;s.V=H.V[:n2];s.N=H.Ns[:n2];k=np.ones(n2,bool);k&=~((np.abs(s.V[:,0])>.074)&(np.hypot(s.V[:,1]-1.632,s.V[:,2]-.036)<.034));k&=~np.isin(np.arange(n2),np.unique(H.F2[H.kind2==2]))
        P=[s.V[k]];N=[s.N[k]];b=BP[C['sex']]/10;bn=vnq(b,FV);m=np.isin(np.arange(len(b)),np.unique(FV[np.isin(RG[FV],[2]).all(1)]))&(b[:,1]>1.15)&(b[:,1]<1.47)&(np.abs(b[:,0])<.24);P.append(b[m]+bn[m]*.012);N.append(bn[m]);s.P=np.concatenate(P);s.n=np.concatenate(N);s.kd=KD(s.P);T=np.concatenate([H.F2[:,[0,1,2]],H.F2[:,[0,2,3]]]);s.T=T[(np.tile(H.kind2,2)<2)];s.d=hairline(H,s.V,C,0)[1]
    def sdf(s,p):
        d,i=s.kd.query(p,k=5,workers=2);w=1/(d+.0008)**2;w/=w.sum(1,keepdims=True);q=(s.P[i]*w[...,None]).sum(1);n=nrm((s.n[i]*w[...,None]).sum(1));return ((p-q)*n).sum(1),n
    def roots(s,space,rng,dmin=0.):
        """space(P) mm 간격으로 머리 나는 곳에 뿌리를 고른다"""
        f=lambda C_:np.asarray(space(C_),float)*np.ones(len(C_));P,t=scatter(s.V,s.T,f,rng,lambda C_:(np.interp(hairline(s.H,C_,s.C_,0)[1],[dmin,dmin+.01],[0,1])));return P,nrm(s.N[s.T[t]].mean(1))
def polar(P):
    """자리 재는 자: ph 앞 0°→옆 90°→뒤 180° (왼쪽 +), up 정수리 1 → 귀 위 0"""
    ph=np.degrees(np.arctan2(P[:,0],P[:,2]-.03));return ph,np.clip((P[:,1]-1.655)/.11,-1.2,1)
def flow_whorl(P,W=(.006,1.76,-.012),spin=18.):
    """가마에서 사방으로 흐르는 방향"""
    d=P-np.asarray(W);d=d+np.array([0,0,1e-4]);a=np.radians(spin)*np.exp(-np.linalg.norm(d,axis=1)/.03);c,s=np.cos(a),np.sin(a);return nrm(np.stack([d[:,0]*c+d[:,2]*s,d[:,1],-d[:,0]*s+d[:,2]*c],1))
HRD=dict(style='crop',n=1060,fly=140,baby=90,width=6.3,seg=7,vol=15.,clump=.32,csize=17.,wave=.0,wavel=30.,grav=.10,len={},part=0.,sweep=0.,lift=.28,card=.34,prof=(.75,1.,.88,.45),spread=.10,short=700,lenv=.22,under=.34,seed=4,edge=1.,smooth=14)
def grow(H,C,log=print):
    K=HRD|C.get('hair',{});st=STY[K['style']] if isinstance(K['style'],str) else K['style'];rng=np.random.default_rng(K['seed']);S=Scalp(H,C);S.C_=C;K=st(K,H,C) if callable(st) else st;LEN,DIR=K['LEN'],K['DIR'];STEP=K.get('STEP');out=[]
    ar_=np.linalg.norm(np.cross(S.V[S.T[:,1]]-S.V[S.T[:,0]],S.V[S.T[:,2]]-S.V[S.T[:,0]]),axis=1)/2
    A_=float(np.sum(np.linalg.norm(np.cross(S.V[S.T[:,1]]-S.V[S.T[:,0]],S.V[S.T[:,2]]-S.V[S.T[:,0]]),axis=1)/2*(S.d[S.T].min(1)>0)))*1e6;dens=K.get('DEN',lambda P:np.ones(len(P)))
    def sim(R,N,L,layer,m,vol,jit):
        """네 배로 잘게 기른 뒤 매끈하게 다듬고, 많이 굽은 곳에 마디를 몰아 m 마디로 줄인다"""
        M=4*(m-1)+1;P,D=sim_(R,N,L,layer,M,vol,jit)
        for _ in range(K['smooth']):P[:,1:-1]=P[:,1:-1]*.5+(P[:,:-2]+P[:,2:])*.25
        c=np.zeros(P.shape[:2]);c[:,1:-1]=np.linalg.norm(P[:,2:]-2*P[:,1:-1]+P[:,:-2],axis=2)/np.maximum(np.linalg.norm(P[:,2:]-P[:,:-2],axis=2)/2,1e-6);c[:,0]=c[:,1];c[:,-1]=c[:,-2]
        for _ in range(3):c[:,1:-1]=c[:,1:-1]*.5+(c[:,:-2]+c[:,2:])*.25
        q=np.sqrt(c)+.55*np.sqrt(c).mean(1,keepdims=True)+1e-4;q=np.concatenate([np.zeros((len(P),1)),np.cumsum((q[:,1:]+q[:,:-1])/2,1)],1);q/=q[:,-1:];w=np.linspace(0,1,m)
        x=np.stack([np.interp(w,r,np.arange(M)) for r in q]);i=np.minimum(x.astype(int),M-2);f=(x-i)[...,None];j=np.arange(len(P))[:,None];return P[j,i]*(1-f)+P[j,i+1]*f,nrm(D[j,i]*(1-f)+D[j,i+1]*f)
    def sim_(R,N,L,layer,m,vol,jit):
        """뿌리에서 m 마디 기르기. layer 0 두피 쪽 ~ 1 겉"""
        n=len(R);KS=6./(m-1)*np.clip(L/.066,1,3.2);p=R-N*.0008;d0=DIR(R,N);d0=nrm(d0-N*(d0*N).sum(1,keepdims=True));d0=nrm(d0+rng.normal(0,jit,(n,3)));lift=K['lift']*(.35+.65*layer);t=nrm(d0+N*lift[:,None]);P=[p];D=[N];ds=(L/(m-1))[:,None];top=vol*(.12+.88*layer)
        for q in range(1,m):
            s_=q/(m-1);sd,nn=S.sdf(p);prof=np.interp(s_,[0,.25,.6,1],K['prof']);w=top*prof;er=np.clip((w-sd)/.010,-1.2,1.2);fr=sd>.045;t=t+nn*(er*np.where(fr&(er<0),.05,np.minimum(.42*KS,.62)/np.maximum(KS,1e-9))*KS)[:,None]+np.array([0,-1,0])*(K['grav']*KS*(1+1.2*s_)*np.where(fr,2.2,1.))[:,None]
            if STEP is not None:t=t+STEP(p,t,R,s_,nn)*np.minimum(KS,1.4)[:,None]
            t=nrm(t);p=p+t*ds;sd,nn=S.sdf(p);mn=.0010+top*.22;f=np.maximum(0,mn-sd);p=p+nn*f[:,None];P.append(p);D.append(nn)
        return np.stack(P,1),np.stack(D,1)
    def cards(n,layf,wf,tiles,m,kind,lenk=1.,dmin=.5,jit=.05,space=None):
        q=dens(S.V[S.T].mean(1));q=np.clip(q,1e-4,4)*(S.d[S.T].min(1)>0);At=float((q*ar_).sum())*1e6;sp_=np.sqrt(At/max(n,1))*.90;R,N=S.roots(lambda P:sp_/np.sqrt(np.clip(dens(P),1e-4,4)),rng,dmin)
        if kind=='짧은':   # 외따로 떨어진 뭉치는 뺀다
            from scipy.sparse.csgraph import connected_components as CC
            g_=KD(R);r_=np.median(g_.query(R,2)[0][:,1])*1.75;_,l_=CC(g_.sparse_distance_matrix(g_,r_).tocsr(),directed=False);ok=np.bincount(l_)[l_]>=25;R,N=R[ok],N[ok]
        k=len(R);lay=layf(R,k);L=LEN(R)/1000*lenk*rng.uniform(1-K['lenv'],1+K['lenv']*.6,k);vol=K['vol']/1000*K.get('VOL',lambda P:np.ones(len(P)))(R);P,D=sim(R,N,L,lay,m,vol,jit)
        # 뭉치: 가까운 뿌리끼리 끝이 모인다
        if K['clump']>0 and kind!='baby':
            cR,cN=S.roots(lambda P_:K['csize'],rng,.5);cL=LEN(cR)/1000;cP,_=sim(cR,cN,cL,np.full(len(cR),.6),m,K['vol']/1000*K.get('VOL',lambda P_:np.ones(len(P_)))(cR),jit*.6);d,i=KD(cR).query(R);s_=np.linspace(0,1,m);w=(K['clump']*s_**1.4)[None,:,None]*np.exp(-(d*1000/(K['csize']*.9))**2)[:,None,None]
            off=(R-cR[i])[:,None]*np.array([1,1,1]);tgt=cP[i]+off*.45;hh=((P-tgt)*D).sum(2,keepdims=True)*D;P=P+(tgt-P+hh*.7)*w
        if K['wave'] and kind not in('baby','짧은'):
            s_=np.linspace(0,1,m);cl=rng.uniform(0,6.28,k) if K['clump']<=0 else (KD(cR).query(R)[1]*2.4)%6.28+rng.normal(0,.5,k);T=np.gradient(P,axis=1);B=nrm(np.cross(T,D));ph=(s_[None]*(L[:,None]*1000)/K['wavel']*2*np.pi+cl[:,None]);a=(K['wave']/1000*sm(0,.35,s_))[None]*rng.uniform(.7,1.2,k)[:,None];P=P+B*(np.sin(ph)*a)[...,None]+D*(np.cos(ph)*a*.8)[...,None]
        sd,nn=S.sdf(P.reshape(-1,3));fx=np.maximum(0,.0009-sd);P=(P.reshape(-1,3)+nn*fx[:,None]).reshape(P.shape);sd=np.maximum(sd,.0009).reshape(P.shape[:2])
        T=nrm(np.gradient(P,axis=1));B=nrm(np.cross(T,D));ro=rng.normal(0,K['spread'] if kind!='fly' else .5,k)[:,None,None]+rng.normal(0,.10,k)[:,None,None]*np.linspace(0,1,m)[None,:,None];Bn=nrm(B*np.cos(ro)+D*np.sin(ro));w=(wf(R,k)/1000)[:,None]*np.interp(np.linspace(0,1,m),[0,.2,.7,1],[.80,1.,1.,.82])[None];Nc=nrm(np.cross(Bn,T));Nc*=np.sign((Nc*D).sum(2,keepdims=True)+1e-9);v,f,u=strips(P,Bn*w[...,None],m,[tiles[a] for a in rng.integers(0,len(tiles),k)]);cen=np.array([0,1.665,.03]);r=nrm(nrm(v-cen)+np.repeat(D,2,axis=1).reshape(-1,3));nv=np.repeat(Nc,2,axis=1).reshape(-1,3);side=np.tile([-1.,1.],k*m)[:,None]*np.repeat(Bn,2,axis=1).reshape(-1,3);nv=nrm(nv*K['card']+r*(1-K['card'])+side*.24)
        dep=np.clip(sd/(K['vol']/1000*.9),0,1);s_=np.linspace(0,1,m)[None];ao=np.clip(.30+.70*dep**.7*(.55+.45*lay[:,None]),0,1)*(.62+.38*sm(0,.22,s_));ao=np.maximum(ao,.95*sm(.030,.055,sd))
        out.append(dict(V=v,N=nv,uv=u,F=f,s=np.repeat(np.broadcast_to(s_,(k,m)),2,axis=1).ravel(),ao=np.repeat(ao,2,axis=1).ravel(),lay=lay,k=k,m=m,rnd=np.repeat(rng.random(k),m*2)));log(kind,k,'장',len(f))
    lf0=K['lift'];W=K['width'];m=K['seg'];nu=int(K['n']*K['under'])
    cards(nu,lambda R,k:rng.uniform(.02,.35,k),lambda R,k:W*1.25*rng.uniform(.8,1.2,k)*K.get('WID',lambda P:np.ones(len(P)))(R),DEN,max(5,m-2),'속층',.92,1.5*K['edge'])
    cards(K['n']-nu,lambda R,k:rng.uniform(.35,1.,k),lambda R,k:W*.8*rng.uniform(.6,1.25,k)*K.get('WID',lambda P:np.ones(len(P)))(R),MED+DEN[:3],m,'겉층',1.,.8*K['edge'],.07)
    if K['short'] and 'SHORT' in K:
        old=dens;dens=lambda P:np.where(K['SHORT'](P)>.35,3.,1e-4)*1.;oc=K['clump'];K=dict(K,clump=0,lift=.12);cards(int(K['short']*1.0),lambda R,k:rng.uniform(.1,1.,k),lambda R,k:rng.uniform(5.5,8.5,k),SHT,3,'짧은',1.,3.4,.14);K=dict(K,clump=oc,lift=lf0);dens=old
    if K['fly']:cards(K['fly'],lambda R,k:rng.uniform(.55,1.12,k),lambda R,k:W*.45*rng.uniform(.6,1.2,k),THN,max(5,m-2),'fly',.95,1.,.16)
    if K['baby']:
        old=LEN,K['lift'],dens;LEN=lambda P:np.clip(old[0](P)*.35,7.,13.);K=dict(K,lift=.22);dens=lambda P:np.exp(-np.clip(hairline(H,P,C,0)[1],0,40)/4.)*6*(1-K['SHORT'](P) if 'SHORT' in K else 1)+.001;ed=float(K['baby']);A0=A_;sp2=1.;cards(int(ed*2.2),lambda R,k:np.full(k,.10),lambda R,k:rng.uniform(2.6,4.4,k),BAB,3,'baby',1.,-1.2,.12);LEN,_,dens=old
    # 합치기: 안쪽 층부터 그린다. 가벼운 단계는 마디를 건너뛰고 장수를 줄인다
    o=dict(V=[],N=[],uv=[],s=[],ao=[],rnd=[]);L0,L1,L2=[],[],[];b=0
    for x in out:
        for k_ in o:o[k_].append(x[k_])
        k,m=x['k'],x['m'];base=b+np.arange(k)*m*2
        def ring(st_,sel):
            i=np.r_[np.arange(0,m-1,st_),m-1];q=[]
            for a,c in zip(i[:-1],i[1:]):e=base[sel];q.append(np.stack([e+a*2,e+a*2+1,e+c*2+1,e+a*2,e+c*2+1,e+c*2],1).reshape(-1,3))
            return np.stack([v.reshape(-1,2,3) for v in q],1).reshape(-1,3) if q else np.zeros((0,3),int)
        od=np.argsort(x['lay']);sel=np.isin(np.arange(k),od);r=np.random.default_rng(1).random(k);big=not(x is out[-1] and K['baby'])and not(K['fly'] and x is (out[-2] if K['baby'] else out[-1]));L0.append(ring(1,od));
        if big:L1.append(ring(2,od[r[od]<.72]));L2.append(ring(4,od[r[od]<.55]))
        b+=len(x['V'])
    for k_ in o:o[k_]=np.concatenate(o[k_])
    V=o['V'];lo=np.clip((1.585-V[:,1])/.14,0,1)*np.clip((.10-V[:,2])/.05,0,1);o['sway']=np.maximum(lo,K['SWAY'](V) if 'SWAY' in K else 0)*.9
    o['lod']=[np.concatenate(v) for v in(L0,L1,L2)];log('머리카락 삼각형',[len(v) for v in o['lod']],'꼭짓점',len(o['V']));return o
def strips(P,Wd,n,uvt):
    m=len(P);V=np.stack([P-Wd/2,P+Wd/2],2).reshape(-1,3);i=np.arange(m)[:,None]*n*2+np.arange(n-1)*2;F=np.stack([np.stack([i,i+1,i+3],-1),np.stack([i,i+3,i+2],-1)],2).reshape(-1,3)
    v=np.linspace(1,0,n);uv=np.stack([np.stack([np.zeros(n),v],1),np.stack([np.ones(n),v],1)],1).reshape(-1,2);return V,F,np.concatenate([np.stack([t[0]+uv[:,0]*(t[2]-t[0]),t[1]+uv[:,1]*(t[3]-t[1])],1) for t in uvt])
# ----- 스타일 -----
def crop(K,H,C_):
    """앞머리를 내린 짧은 머리. len: top 정수리, front 앞머리, side 옆, nape 뒷목 (mm). part/sweep: 앞머리가 쏠리는 쪽(-1 오른쪽 ~ 1 왼쪽)"""
    L=dict(top=68,front=60,side=24,nape=16)|K['len'];sw=K['sweep']
    def zones(P):ph,up=polar(P);a=np.abs(ph);side=sm(.66,.46,up)*sm(38,56,a);nape=sm(.10,-.45,up)*sm(105,130,a);fr=sm(46,18,a)*sm(.95,.62,up)*(P[:,2]>.06);return ph,up,side,nape,fr
    def LEN(P):ph,up,s,n,f=zones(P);cw=np.exp(-(np.linalg.norm(P-[.006,1.758,-.012],axis=1)/.025)**2);l=L['top']*(1-.35*cw)*(1-f)+L['front']*f;l=l*(1-s)+L['side']*(.8+.5*np.clip(up+.1,0,1))*s;l=l*(1-n)+L['nape']*n;e=np.clip(hairline(H,P,C_)[1],0,30);k=np.maximum(s,n);return l*(1-k)+np.minimum(l,4.5+e*1.1)*k
    def DIR(P,N):
        ph,up,s,n,f=zones(P);d=flow_whorl(P);d=d+np.array([0,0,1.])*(sm(.45,.9,up)*sm(-.03,.03,P[:,2])*.6)[:,None]+np.array([sw,0,0])*(f*.8+.35*sm(.6,1,up)*(P[:,2]>.0))[:,None];d=nrm(d)*(1-s*.8)[:,None]+np.stack([0*s,-1+0*s,np.where(np.abs(ph)<80,-.02,-.45)],1)*(s*.8)[:,None]+np.array([0,-1.,-.1])*n[:,None];return d
    def STEP(p,t,R,s_,nn):
        f=zones(R)[4];return np.array([1.,0,0])*(sw*.10*f)[:,None]+np.array([0,0,.05])*f[:,None]
    def VOL(P):ph,up,s,n,f=zones(P);return (1-.80*s-.80*n)*(1-.35*sm(.95,.6,up)*sm(40,70,np.abs(ph)))*(1-.25*f)*(1-.40*np.exp(-(np.linalg.norm(P-[.006,1.758,-.012],axis=1)/.030)**2))
    def WID(P):ph,up,s,n,f=zones(P);return 1-.30*s-.35*n-.15*f
    return dict(K,LEN=LEN,DIR=DIR,STEP=STEP,VOL=VOL,WID=WID,SHORT=lambda P:np.maximum(zones(P)[2],zones(P)[3]),DEN=lambda P:np.clip(1+.45*zones(P)[4]+1.6*np.exp(-(np.linalg.norm(P-[.006,1.758,-.012],axis=1)/.022)**2)-1.05*np.maximum(zones(P)[2],zones(P)[3]),.01,4))
def fall(K,H,C_):
    """가르마에서 갈라져 늘어지는 머리 (단발·긴 머리). len: hem 끝 높이(m), face 옆머리가 얼굴을 비켜 가는 폭(mm), layer 층 내기 0..1. part: 가르마 자리(mm, 왼쪽 +)"""
    L=dict(hem=1.52,face=62.,layer=.15)|K['len'];px=K['part']/1000
    def sd(P):return np.where(P[:,0]>=px+.004*np.sin(P[:,2]*160),1.,-1.)
    def LEN(P):l=(P[:,1]-L['hem'])+.75*np.maximum(0,.078-np.abs(P[:,0]))+.35*np.maximum(0,P[:,1]-1.70);return 1000*np.maximum(l,.02)*(1-L['layer']*sm(1.66,1.76,P[:,1]))
    def DIR(P,N):b=sm(-.01,-.06,P[:,2]);return np.stack([sd(P)*(1-b*.75),-.35-.9*sm(1.72,1.64,P[:,1]),-.30-.5*b+.15*sm(.06,.10,P[:,2])*0],1)
    def STEP(p,t,R,s_,nn):
        w=sm(.055,.085,p[:,2])*sm(1.755,1.725,p[:,1])*sm(L['face']/1000+.010,L['face']/1000-.004,np.abs(p[:,0]));return np.stack([np.where(R[:,0]>=px,1,-1)*w*.55,.25*w,-.45*w],1)
    return dict(dict(K,clump=K['clump'],LEN=LEN,DIR=DIR,STEP=STEP),VOL=lambda P:np.full(len(P),1.),DEN=lambda P:1+1.3*np.exp(-((P[:,0]-px)/.010)**2)*sm(1.70,1.72,P[:,1]))
def back(K,H,C_):
    """뒤로 넘긴 머리·묶은 머리의 바탕. len: top 앞·위, side 옆, nape 뒷목 (mm). lift 를 키우면 앞이 선다"""
    L=dict(top=110,side=80,nape=45)|K['len']
    def LEN(P):ph,up=polar(P);a=np.abs(ph);s=sm(.60,.40,up);n=sm(.10,-.45,up)*sm(105,130,a);l=L['top']*(1-s)+L['side']*s;return l*(1-n)+L['nape']*n
    def DIR(P,N):ph,up=polar(P);a=np.abs(ph);n=sm(.10,-.45,up)*sm(105,130,a);return np.stack([K['sweep']*.4*sm(.5,.9,up)-.15*np.sign(P[:,0])*sm(.6,.3,up),-.30*sm(.7,.2,up)-n,-np.ones(len(P))],1)
    return dict(K,LEN=LEN,DIR=DIR,VOL=lambda P:1-.45*sm(.60,.35,polar(P)[1]))
STY=dict(crop=crop,fall=fall,back=back)
