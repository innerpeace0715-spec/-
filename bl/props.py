from car import *
import random
pi=math.pi
class B(Out):
    def box(s,c,sz,mat,r=.012,rot=None,k=2):s.rbox(c,(sz[0]/2,sz[1]/2,sz[2]/2),r,mat,rot,k)
    def lathe(s,P,mat,n=24,c=(0,0,0),ax='y'):
        """P: (반지름, 높이) 옆모습. 각진 곳은 점을 겹쳐 준다"""
        G=[]
        for a in np.linspace(0,2*pi,n,endpoint=False):
            co,si=math.cos(a),math.sin(a);G.append([(c[0]+r*co,c[1]+h,c[2]+r*si) if ax=='y' else (c[0]+h,c[1]+r*co,c[2]+r*si) if ax=='x' else (c[0]+r*co,c[1]+r*si,c[2]+h) for r,h in P])
        G=np.array(G,float);N=np.zeros_like(G)
        # 구간별로 나눠 모서리를 살린다
        seg=[];cur=[0]
        for j in range(1,len(P)):
            cur.append(j)
            if j<len(P)-1:
                d0=np.subtract(P[j],P[j-1]);d1=np.subtract(P[j+1],P[j]);l=np.linalg.norm(d0)*np.linalg.norm(d1)
                if l<1e-9 or np.dot(d0,d1)/l<.80:seg.append(cur);cur=[j]
        seg.append(cur)
        for q in seg:
            if len(q)<2 or np.allclose(P[q[0]],P[q[-1]]):continue
            H=G[:,q];b0=len(s.p);i0=len(s.i);s.grid(H,mat,close=True)
            jm=max(range(len(q)-1),key=lambda j:np.linalg.norm(np.subtract(P[q[j+1]],P[q[j]])));dr=P[q[jm+1]][0]-P[q[jm]][0];dh=P[q[jm+1]][1]-P[q[jm]][1];a_=np.array(s.n[b0+jm])+np.array(s.n[b0+jm+1]);ra=np.array([1,0,0] if ax=='y' else [0,1,0] if ax=='x' else [1,0,0]);up_=np.array([0,1,0] if ax=='y' else [1,0,0] if ax=='x' else [0,0,1])
            if a_@(ra*dh-up_*dr)<0:
                s.n[b0:]=[tuple(-np.array(v)) for v in s.n[b0:]]
                t=s.i[i0:];s.i[i0:]=[v for k in range(0,len(t),3) for v in (t[k],t[k+2],t[k+1])]
    def rot(s,a0,ang,ax='y',c=(0,0,0)):
        """a0번 점부터 돌린다"""
        co,si=math.cos(ang),math.sin(ang)
        for k in range(a0,len(s.p)):
            for L,o in((s.p,c),(s.n,(0,0,0))):
                x,y,z=[L[k][j]-o[j] for j in range(3)]
                if ax=='y':x,z=x*co+z*si,-x*si+z*co
                elif ax=='x':y,z=y*co-z*si,y*si+z*co
                else:x,y=x*co-y*si,x*si+y*co
                L[k]=(x+o[0],y+o[1],z+o[2])
    def move(s,a0,d,sc=1):
        for k in range(a0,len(s.p)):s.p[k]=tuple(s.p[k][j]*sc+d[j] for j in range(3))
def tyre(o,w=.5):
    R=1.0;P=[(.70,-.86),(.74,-.97),(.82,-1.0),(.90,-.985),(.955,-.93),(.985,-.80),(1.0,-.60)]
    pr=[(r,h*w) for r,h in P];
    # 홈
    t=[(1.0,-.60)]
    for a,b in((-.46,-.40),(-.06,.06),(.40,.46)):t+=[(1.0,a),(.978,a+.01),(.978,b-.01),(1.0,b)]
    t+=[(1.0,.60)];pr+=[(r,h*w) for r,h in t]+[(r,-h*w) for r,h in P[::-1]]
    o.lathe(pr,'rubber',48,ax='x')
    for s in(1,-1):o.lathe([(.86,s*w*1.0),(.868,s*w*1.012),(.876,s*w*.998)][::s],'rubber',48,ax='x')
def wheel(kind):
    o=B();w=.5;tyre(o,w)
    rim=[(.735,w*.90),(.715,w*.96),(.695,w*.93),(.675,w*.80),(.665,w*.60),(.655,-w*.6),(.70,-w*.85),(.735,-w*.90)];o.lathe(rim,'alloy',48,ax='x')
    o.lathe([(.60,.04),(.60,.07),(.20,.07)],'steel',40,ax='x');o.lathe([(.60,.04),(.20,.04)][::-1],'steel',40,ax='x')
    for k in range(20):# 디스크 구멍
        a=k/20*2*pi;r=.40+.1*(k%2);o.lathe([(.02,.0715),(.0,.0715)],'black',6,(0,r*math.cos(a),r*math.sin(a)),'x')
    def spoke(a,r0,r1,w0,w1,x0,x1,mat='alloy',t=.075,n=7):
        G=[]
        for u in np.linspace(0,1,n):
            r=r0+(r1-r0)*u;ww=w0+(w1-w0)*u;x=x0+(x1-x0)*u**1.6;L=[]
            for sx,st in((-t,-1),(-.012,-1.04),(.0,-.78),(.0,.78),(-.012,1.04),(-t,1)):
                th=st*ww;L.append((x+sx,r*math.cos(a)-th*math.sin(a),r*math.sin(a)+th*math.cos(a)))
            G.append(L)
        o.grid(G,mat);
    if kind==0:
        for k in range(5):
            for d in(-.13,.13):spoke(k/5*2*pi+d,.12,.69,.030,.036,w*.74,w*.86)
    elif kind==1:
        for k in range(10):
            a=k/10*2*pi;spoke(a,.12,.69,.040,.022,w*.72,w*.90,'gloss' if k%2 else 'alloy');
    else:
        for k in range(5):
            a=k/5*2*pi;spoke(a,.10,.50,.085,.055,w*.66,w*.82,'gloss');spoke(a-.10,.42,.69,.035,.028,w*.80,w*.90);spoke(a+.10,.42,.69,.035,.028,w*.80,w*.90)
    o.lathe([(.17,w*.60),(.165,w*.76),(.15,w*.80),(.09,w*.81),(.085,w*.79),(0,w*.79)],'alloy',28,ax='x')
    for k in range(5):
        a=(k+.5)/5*2*pi;o.lathe([(.022,w*.76),(.022,w*.835),(.012,w*.845),(0,w*.845)],'chrome',8,(0,.125*math.cos(a),.125*math.sin(a)),'x')
    a=.5;o.tube([(.33*w,.02*math.cos(t)*0+.695*math.cos(t),.695*math.sin(t)) for t in(.2,.22)],.012,'black',6)
    return o
# ---------------- 나무
UV={'b':(0,0),'g':(.25,0),'j':(.5,0),'p':(.75,0),'c':(0,.25),'bush':(.25,.25)}
def tree(seed,kind,H,tr,crown,ncard,cs,cbase=.33,shape=1.0,lean=.05,up=.35):
    rnd_=random.Random(seed);o=B();u0,v0=UV[kind];tips=[]
    def branch(p,d,L,r,lv):
        n=max(3,int(L/.45));P=[tuple(p)];R=[r];q=np.array(p,float);d=np.array(d,float)
        for k in range(n):
            d=d+np.array([rnd_.gauss(0,.10+.05*lv),rnd_.gauss(.045*up*3 if lv else .05,.06),rnd_.gauss(0,.10+.05*lv)]);d/=np.linalg.norm(d);q=q+d*L/n;P.append(tuple(q));R.append(r*(1-.72*(k+1)/n) if lv else r*(1-.55*(k+1)/n));
            if lv>=2 or lv==1 and k>n*.35:tips.append((tuple(q),tuple(d)))
        if lv==0:R[0]=r*1.55;R[1]=r*1.08
        o.tube(P,R,'bark',[10,7,5,4][min(lv,3)])
        return P,R
    P,R=branch((0,-.3,0),(rnd_.gauss(0,lean),1,rnd_.gauss(0,lean)),H*.80,tr,0);P=np.array(P)
    nb=13
    for k in range(nb):
        t=cbase+(1-cbase)*(k+.5)/nb;i=min(int(t*(len(P)-1)),len(P)-2);p=P[i]+(P[i+1]-P[i])*(t*(len(P)-1)-i);a=k*2.4+rnd_.uniform(-.4,.4);s=(t-cbase)/(1-cbase);L=crown*(math.sin(pi*min(1,.22+s*.80*shape))**.7)*rnd_.uniform(.8,1.12)
        d=(math.cos(a),up+s*.7,math.sin(a));Q,RR=branch(p,d,L*.92,tr*.42*(1-.45*s),1)
        for j in range(3+int(L>1.6)):
            m=int(len(Q)*(.35+.6*j/4));m=min(m,len(Q)-1);b=a+rnd_.choice((-1,1))*rnd_.uniform(.5,1.1);branch(Q[m],(math.cos(b),up+.15,math.sin(b)),L*.42*rnd_.uniform(.8,1.2),tr*.16,2)
    T=np.array([t[0] for t in tips]);cen=np.array([T[:,0].mean(),T[:,1].min()*.35+T[:,1].max()*.65-crown*.35,T[:,2].mean()])
    for k in range(ncard):
        p,d=tips[rnd_.randrange(len(tips))];p=np.array(p)+np.array([rnd_.gauss(0,.22) for _ in range(3)]);d=np.array(d)+np.array([rnd_.gauss(0,.5),rnd_.gauss(.10,.35),rnd_.gauss(0,.5)]);d/=np.linalg.norm(d);out=p-cen;out/=np.linalg.norm(out)+1e-6
        side=np.cross(d,out);l=np.linalg.norm(side)
        if l<.1:side=np.cross(d,[0,1,.3]);l=np.linalg.norm(side)
        side/=l;fold=np.cross(side,d);s=cs*rnd_.uniform(.75,1.25);bs=p-d*s*.25;e=.012
        def pt(a,b):# a 옆(-1..1), b 길이(0..1): 가운데가 솟고 끝이 처진다
            return bs+side*a*s*.5+d*b*s-fold*(abs(a)**1.5*.16*s)+np.array([0,-1,0])*(b*b*.10*s)
        fl=rnd_.random()<.5
        G=[[pt(a,b) for a in(-1,0,1)] for b in(0,1)]
        for i in range(1):
            for j in range(2):
                q=[(i,j),(i,j+1),(i+1,j+1),(i+1,j)];Pq=[tuple(G[a][b]) for a,b in q];U=[];Nn=[]
                for a,b in q:
                    uu=b/2;uu=1-uu if fl else uu;U.append((u0+e+(0.25-2*e)*uu,v0+.25-e-(.25-2*e)*a));v=np.array(G[a][b])-cen;v/=np.linalg.norm(v)+1e-6;v=v*.8+fold*.25+np.array([0,.25,0]);v/=np.linalg.norm(v);Nn.append(tuple(v))
                o.tri(Pq,Nn,'leaf',U)
    return o
def bush():
    r=random.Random(4);o=B();u0,v0=UV['bush'];e=.012
    for k in range(64):
        a=r.uniform(0,2*pi);d=np.array([math.cos(a)*r.uniform(.2,1),r.uniform(.35,1.1),math.sin(a)*r.uniform(.2,1)]);d/=np.linalg.norm(d);p=d*r.uniform(.15,.55);p[1]*=.7;side=np.cross(d,[0,1,0]);side/=np.linalg.norm(side);s=r.uniform(.6,.9);f=np.cross(side,d);G=[[p+side*x*s*.5+d*b*s-f*abs(x)*.12*s for x in(-1,0,1)] for b in(0,1)]
        for j in range(2):
            Pq=[tuple(G[0][j]),tuple(G[0][j+1]),tuple(G[1][j+1]),tuple(G[1][j])];U=[(u0+e+(.25-2*e)*q/2,v0+.25-e-(.25-2*e)*b) for q,b in((j,0),(j+1,0),(j+1,1),(j,1))];N=[]
            for q in Pq:v=np.array(q)+[0,.25,0];v/=np.linalg.norm(v);N.append(tuple(v))
            o.tri(Pq,N,'leaf',U)
    return o
# ---------------- 거리 시설물
def lamp():
    o=B();o.lathe([(.23,0),(.23,.03),(.19,.05),(.15,.10),(.13,.75),(.105,.80),(.095,.82),(.078,4),(.060,8.05),(.0,8.08)],'metal_k',20)
    for k in range(4):
        a=k/4*2*pi+.785;o.lathe([(.022,.03),(.022,.055),(.012,.065),(0,.065)],'steel',8,(.185*math.cos(a),0,.185*math.sin(a)))
    o.box((.0,.45,.128),(.12,.34,.02),'metal_k',.008);o.tube([(0,.55,.142),(0,.35,.142)],.006,'steel',6)
    P=[(0,7.70,0)]+[(0,7.70+.80*math.sin(t),1.25*(1-math.cos(t))*1.0) for t in np.linspace(.1,1.35,9)]+[(0,8.52,1.45),(0,8.56,1.95)];o.tube(P,np.linspace(.056,.036,len(P)),'metal_k',12)
    o.tube([(0,7.2,.05),(0,7.62,.32),(0,7.98,.62)],.014,'metal_k',8)
    G=[]
    for z,wd,h in((1.85,.05,.035),(1.95,.10,.05),(2.15,.15,.055),(2.55,.155,.045),(2.78,.10,.025),(2.84,.03,.012)):G.append([(wd*math.cos(a),8.56+h*math.sin(a)*(1 if math.sin(a)>0 else .5),z) for a in np.linspace(0,2*pi,17)])
    o.grid(G,'metal_k',flip=True);o.box((0,8.527,2.34),(.22,.014,.56),'lamp',.004,k=1)
    for k in range(9):o.box((0,8.612,2.06+k*.06),(.18,.03,.008),'metal_k',.002,k=1)
    return o
def signal():
    o=B();o.lathe([(.26,0),(.26,.035),(.20,.06),(.155,.12),(.14,.9),(.115,.95),(.095,6.35),(.10,6.40),(0,6.42)],'metal_k',20);o.box((.0,1.15,.13),(.30,.50,.16),'metal_k',.02);o.box((.0,1.15,.213),(.24,.42,.008),'metal_k',.004)
    P=[(0,5.85,0),(0,5.95,.6),(0,6.0,2),(0,6.02,6.05)];o.tube(P,[.075,.07,.062,.045],'metal_k',14);o.tube([(0,5.1,0),(0,5.92,1.3)],.022,'metal_k',8)
    return o
def bench():
    o=B()
    for x in(-.68,.68):
        P=[(x,.0,.20),(x,.22,.17),(x,.40,.21),(x,.425,.12),(x,.41,-.12),(x,.47,-.19),(x,.70,-.235),(x,.90,-.26)];o.tube(P,.022,'metal_k',8,.7);o.tube([(x,.0,-.24),(x,.2,-.16),(x,.41,-.12)],.022,'metal_k',8,.7);o.tube([(x,.42,.12),(x,.60,.20),(x,.64,.12),(x,.63,-.10),(x,.60,-.21)],.017,'metal_k',8)
        for z in(.20,-.24):o.box((x,.008,z),(.09,.016,.09),'metal_k',.005,k=1)
    for k in range(6):o.box((0,.445-.006*abs(k-3),.165-k*.066),(1.70,.028,.054),'wood',.008)
    for k in range(4):o.box((0,.56+k*.095,-.205-k*.013),(1.70,.072,.026),'wood',.008,Quat(-.13))
    return o
from mathutils import Quaternion,Euler
def Quat(a,ax=(1,0,0)):return Quaternion(ax,a)
def busstop():
    o=B();
    for x in(-2.05,-.68,.68,2.05):o.box((x,1.30,-.72),(.08,2.6,.08),'metal_k',.012);o.box((x,.012,-.72),(.2,.024,.2),'metal_k',.006,k=1)
    for x in(-2.05,2.05):o.tube([(x,2.55,-.72),(x,2.68,-.3),(x,2.72,.5),(x,2.70,.88)],.035,'metal_k',8,1.4)
    G=[[(x,2.735+.05*math.sin((z+.95)/1.87*pi)*.8,z) for z in np.linspace(-.95,.92,9)] for x in(-2.3,-1,0,1,2.3)];o.grid(G,'metal_k',flip=True);G=[[(a,b-.035,c) for a,b,c in r] for r in G];o.grid(G,'metal_w')
    for z in(.92,-.95):o.box((0,2.715,z),(4.62,.07,.04),'alu',.01)
    for x in(-2.3,2.3):o.box((x,2.735,0),(.04,.08,1.86),'metal_k',.01)
    o.box((0,2.70,.10),(3.6,.02,.08),'light',.004,k=1)
    for a,b in((-2.0,-.73),(-.63,.63),(.73,2.0)):
        c=(a+b)/2;o.box((c,1.32,-.72),(b-a,2.05,.012),'glass',.002,k=1)
        for y in(.30,2.35):o.box((c,y,-.72),(b-a,.035,.035),'metal_k',.006,k=1)
        for y in(1.25,1.33):o.box((c,y,-.712),(b-a-.02,.03,.004),'white',.001,k=1)
    o.box((1.98,1.30,-.15),(.13,2.0,1.1),'metal_k',.025);o.tri([(1.912,.42,.33),(1.912,.42,-.63),(1.912,2.18,-.63),(1.912,2.18,.33)],(-1,0,0),'sign',[(0,1),(1,1),(1,0),(0,0)]);o.tri([(2.048,.42,-.63),(2.048,.42,.33),(2.048,2.18,.33),(2.048,2.18,-.63)],(1,0,0),'sign',[(0,1),(1,1),(1,0),(0,0)])
    for k in range(5):o.box((-.55,.455,-.30-k*.075),(2.5,.03,.062),'wood',.008)
    for x in(-1.6,.5):
        o.box((x,.22,-.45),(.05,.44,.30),'metal_k',.01);o.box((x,.62,-.63),(.04,.35,.04),'metal_k',.008)
    o.box((-.55,.76,-.63),(2.5,.10,.024),'wood',.008);o.box((-1.15,2.42,-.60),(.90,.26,.09),'black',.015);o.box((-1.15,2.42,-.552),(.84,.20,.004),'screen',.001,k=1)
    o.lathe([(.055,0),(.05,2.9),(.05,3.0),(0,3.02)],'metal_k',14,(-2.18,0,.72));o.lathe([(.26,-.018),(.27,-.012),(.27,.012),(.26,.018),(0,.018)],'blue',28,(-2.18,3.05,.72),'z');o.lathe([(0,-.018),(.26,-.018)],'blue',28,(-2.18,3.05,.72),'z')
    return o
def bin_():
    o=B();o.lathe([(.27,0),(.29,.03),(.30,.06),(.31,.72),(.325,.73),(.325,.78),(.31,.79)],'metal_g',28)
    for k in range(24):a=k/24*2*pi;o.box((.312*math.cos(a),.39,.312*math.sin(a)),(.016,.62,.026),'metal_g',.004,Quat(-a,(0,1,0)),k=1)
    for k in range(4):a=k/4*2*pi+.4;o.tube([(.28*math.cos(a),.77,.28*math.sin(a)),(.28*math.cos(a),.90,.28*math.sin(a))],.012,'metal_k',6)
    o.lathe([(.33,.88),(.335,.90),(.30,.935),(.18,.965),(0,.975)],'metal_g',28);o.lathe([(0,.88),(.33,.88)],'metal_g',28);o.lathe([(.27,.77),(0,.70)],'black',20);return o
def vend():
    o=B();o.box((0,.95,-.02),(1.0,1.80,.70),'metal_r',.03);o.box((-.10,1.22,.335),(.74,1.12,.03),'black',.015);o.box((-.10,1.22,.352),(.68,1.06,.004),'fridge',.001,k=1)
    for i in range(3):
        o.box((-.10,.78+i*.34,.352),(.68,.018,.02),'alu',.004,k=1)
        for j in range(7):x=-.38+j*.093;c=['red','blue','green','yellow','orange','white','metal_r'][(i*3+j)%7];o.lathe([(.026,0),(.030,.012),(.030,.13),(.022,.145),(0,.145)],c,10,(x,.80+i*.34,.352));o.box((x,.768+i*.34,.366),(.03,.014,.008),'light' if (i+j)%3 else 'red',.003,k=1)
    o.box((.385,1.30,.338),(.17,.62,.02),'metal_k',.01);o.box((.385,1.50,.35),(.10,.07,.006),'screen',.002,k=1);o.box((.385,1.34,.352),(.012,.08,.006),'chrome',.002,k=1);o.box((.385,1.16,.352),(.11,.10,.01),'black',.01);o.box((-.10,.40,.335),(.62,.20,.02),'black',.015);o.box((-.10,.48,.352),(.60,.045,.01),'metal_k',.006)
    for x in(-.42,.42):
        for z in(-.28,.24):o.lathe([(.03,0),(.03,.06)],'black',10,(x,0,z))
    return o
def pole():
    o=B();o.lathe([(.20,0),(.20,.02),(.19,.05),(.12,9.5),(0,9.52)],'conc',20)
    for y in(8.9,8.1):o.box((0,y,0),(2.0,.09,.09),'steel',.01);o.tube([(-.55,y-.02,.05),(0,y-.42,.10)],.014,'steel',6);o.tube([(.55,y-.02,.05),(0,y-.42,.10)],.014,'steel',6)
    for y in(8.945,8.145):
        for x in(-.9,-.45,.45,.9):o.lathe([(.018,0),(.045,.02),(.055,.05),(.035,.065),(.05,.085),(.045,.11),(.028,.125),(.036,.15),(.02,.17),(0,.172)],'cream',12,(x,y,0))
    for z in(.0,):
        o.lathe([(.24,0),(.27,.03),(.27,.72),(.25,.76),(.10,.79),(0,.80)],'metal_w',20,(.42,6.5,0))
        for k in range(10):a=k/10*2*pi;o.box((.42+.285*math.cos(a),6.87,.285*math.sin(a)),(.04,.55,.012),'metal_w',.003,Quat(-a,(0,1,0)),k=1)
        o.box((.2,6.62,0),(.36,.06,.08),'steel',.008);o.box((.2,7.05,0),(.36,.06,.08),'steel',.008)
    for k in range(7):o.tube([(-.16 if k%2 else .16,2.2+k*.45,0),(-.30 if k%2 else .30,2.2+k*.45,0)],.011,'steel',6)
    o.box((0,1.75,.175),(.34,.46,.05),'metal_w',.01);return o
def hydrant():
    o=B();o.lathe([(.17,0),(.17,.03),(.12,.05),(.115,.42),(.14,.44),(.14,.50),(.115,.52),(.12,.60),(.10,.68),(.05,.72),(.03,.73),(.03,.78),(0,.785)],'red',22)
    for a in(0,pi):o.lathe([(.055,.08),(.055,.17),(.068,.175),(.068,.215),(.03,.23),(.03,.25),(0,.25)] if a==0 else [(0,-.25),(.03,-.25),(.03,-.23),(.068,-.215),(.068,-.175),(.055,-.17),(.055,-.08)],'red',14,(0,.47,0),'x')
    o.lathe([(.07,.08),(.07,.17),(.085,.175),(.085,.22),(.035,.235),(.035,.26),(0,.26)],'metal_y',16,(0,.34,0),'z');return o
def bollard():
    o=B();o.lathe([(.085,0),(.085,.015),(.06,.02),(.057,.78),(.062,.80),(.055,.85),(.03,.88),(0,.885)],'metal_k',18);o.lathe([(.0585,.60),(.0585,.68)],'metal_y',18);return o
def planter():
    o=B();n=4;o.box((0,.22,0),(1.5,.44,.62),'conc',.035);o.box((0,.435,0),(1.38,.03,.50),'soil',.01);r=random.Random(2);e=.012
    for k in range(46):
        x=r.uniform(-.62,.62);z=r.uniform(-.2,.2);a=r.uniform(0,pi);s=r.uniform(.34,.52);u0=[0,.25,.5][k%3] if k%3 else .5;v0=.75;c=np.array([x,.42,z]);t=np.array([math.cos(a),0,math.sin(a)]);P=[c-t*s/2,c+t*s/2,c+t*s/2+[0,s,0],c-t*s/2+[0,s,0]];o.tri([tuple(p) for p in P],(0,.95,.3),'leaf',[(u0+e,1-e),(u0+.25-e,1-e),(u0+.25-e,v0+e),(u0+e,v0+e)])
    return o
def pbox():# 전력함
    o=B();o.box((0,.06,0),(1.15,.12,.50),'conc',.012);o.box((0,.72,0),(1.05,1.20,.42),'metal_g',.025);o.box((0,1.345,0),(1.12,.06,.50),'metal_g',.02)
    for x in(-.262,.262):
        o.box((x,.72,.212),(.505,1.12,.012),'metal_g',.006)
        for k in range(6):o.box((x,1.05+k*.028,.221),(.32,.012,.01),'metal_k',.003,k=1)
    o.box((.06,.72,.226),(.03,.14,.02),'steel',.006);o.box((-.26,.72,.2195),(.17,.15,.003),'metal_y',.001,k=1);return o
def aboard():
    o=B()
    for s in(1,-1):
        a=len(o.p);o.box((0,.50,0),(.58,1.0,.03),'metal_k',.008);o.box((0,.54,.017),(.50,.82,.004),'goods' if 0 else 'white',.001,k=1);o.box((0,.86,.0205),(.40,.08,.002),'metal_r',.0005,k=1)
        for k in range(5):o.box((-.04*(k%2),.70-k*.085,.0205),(.36-.06*(k%3),.022,.002),'black',.0005,k=1)
        o.rot(a,-.20,'x',(0,1.0,0));
        if s<0:o.rot(a,pi,'y')
    return o
def rack():# 자전거 거치대와 자전거
    o=B()
    for k in range(4):
        x=-1.05+k*.7;o.tube([(x,0,-.35),(x,.62,-.35)]+[(x,.62+.16*math.sin(t),-.19-.16*math.cos(t)) for t in np.linspace(.2,1.5,6)]+[(x,.78,.19)]+[(x,.62+.16*math.sin(t),.19+.16*math.cos(t)) for t in np.linspace(1.4,.1,6)]+[(x,0,.35)],.024,'chrome',10)
    for i,(x,c) in enumerate(((-.88,'metal_r'),(.52,'metal_b'))):
        a=len(o.p)
        for z in(-.52,.52):
            o.lathe([(.315,-.016),(.335,-.012),(.342,0),(.335,.012),(.315,.016)],'rubber',30,(0,.34,z),'x');o.lathe([(.313,-.010),(.300,0),(.313,.010)],'alloy',30,(0,.34,z),'x');o.lathe([(.022,-.045),(.022,.045)],'chrome',10,(0,.34,z),'x')
            for k in range(14):t=k/14*2*pi;o.tube([(.016 if k%2 else -.016,.34,z),(0,.34+.305*math.cos(t),z+.305*math.sin(t))],.0022,'chrome',3)
        h=(0,.80,.36);bb=(0,.30,-.06);st=(0,.78,-.22);rr=(0,.34,-.52);fw=(0,.34,.52)
        for p,q,r in((h,bb,.020),(h,st,.018),(bb,st,.018)):o.tube([p,q],r,c,10)
        for s in(1,-1):o.tube([(s*.02,.30,-.08),(s*.055,.34,-.52)],.011,c,6);o.tube([(s*.015,.76,-.23),(s*.055,.34,-.52)],.010,c,6);o.tube([(s*.045,.72,.385),(s*.05,.34,.52)],.013,c,6)
        o.tube([(0,.70,.385),(0,.92,.335)],.018,c,8);o.tube([(-.28,.99,.22),(-.27,.99,.30),(-.12,.96,.34),(0,.955,.345),(.12,.96,.34),(.27,.99,.30),(.28,.99,.22)],.012,'black',8);o.tube([(0,.78,-.22),(0,.90,-.26)],.013,'chrome',8)
        o.tube([(0,.915,-.12),(0,.92,-.20),(0,.925,-.30),(0,.93,-.38)],[.018,.04,.075,.06],'leather',10,1.0);o.lathe([(.09,-.004),(.095,0),(.09,.004)],'steel',22,(.04,.30,-.06),'x')
        for s in(1,-1):o.tube([(s*.05,.30,-.06),(s*.06,.30-s*.15,-.06+s*.06)],.010,'steel',6);o.box((s*.10,.30-s*.15,-.06+s*.06),(.09,.02,.06),'black',.006,k=1)
        o.rot(a,.12*(1-2*i),'z');o.move(a,(x,0,.06))
    return o
def kick():# 공유 킥보드
    o=B()
    for z in(-.42,.46):o.lathe([(.07,-.025),(.098,-.022),(.105,0),(.098,.022),(.07,.025)],'rubber',20,(0,.105,z),'x');o.lathe([(.07,-.024),(0,-.028)][::-1],'metal_k',16,(0,.105,z),'x');o.lathe([(.07,.024),(0,.028)],'metal_k',16,(0,.105,z),'x')
    o.box((0,.125,-.04),(.15,.05,.72),'metal_k',.015);o.box((0,.153,-.05),(.13,.006,.60),'rubber',.002,k=1);o.tube([(0,.12,.30),(0,.22,.42),(0,.40,.42),(0,1.10,.30)],[.03,.032,.026,.022],'metal_g',12);o.tube([(-.24,1.13,.26),(-.10,1.12,.30),(.10,1.12,.30),(.24,1.13,.26)],.013,'black',8);o.box((0,1.14,.29),(.08,.03,.06),'screen',.008);o.sph((0,.95,.345),.022,'lens',10);o.tube([(.02,.11,-.10),(.16,.012,-.14)],.007,'steel',6);o.tube([(0,.22,-.50),(0,.20,-.36)],.02,'metal_g',8,2.4);a=0;o.rot(a,-.12,'z');return o
def postbox():
    o=B();o.box((0,.06,0),(.40,.12,.36),'metal_k',.01);o.box((0,.70,0),(.50,1.16,.42),'metal_r',.05);o.box((0,1.30,.0),(.52,.08,.44),'metal_r',.04);o.box((0,1.05,.212),(.32,.035,.02),'black',.006);o.box((0,1.10,.225),(.36,.02,.05),'metal_r',.006);o.box((0,.55,.213),(.38,.52,.006),'metal_r',.004);o.box((0,.88,.2145),(.26,.10,.003),'white',.001,k=1);return o
def acu():# 실외기
    o=B();o.box((0,.36,0),(.86,.62,.32),'cream',.02);o.box((-.13,.36,.162),(.52,.52,.01),'metal_k',.01)
    for r in(.06,.11,.16,.21):o.lathe([(r-.004,.168),(r,.176),(r+.004,.168)],'metal_w',22,(-.13,.36,0),'z')
    for k in range(6):a=k/6*pi;o.tube([(-.13-.24*math.cos(a),.36-.24*math.sin(a),.172),(-.13+.24*math.cos(a),.36+.24*math.sin(a),.172)],.003,'metal_w',4)
    for k in range(9):o.box((.29,.16+k*.05,.163),(.20,.012,.008),'metal_k',.002,k=1)
    for x in(-.33,.33):o.box((x,.03,0),(.06,.06,.38),'metal_k',.008,k=1)
    o.tube([(.40,.30,-.10),(.52,.30,-.12),(.54,.10,-.18)],.018,'white',8);return o
def cafe():# 파라솔 탁자
    o=B();o.lathe([(.26,0),(.26,.02),(.05,.04),(.03,.06),(.03,.70),(.10,.72),(0,.72)],'metal_k',22);o.lathe([(0,.715),(.38,.715),(.39,.725),(.39,.742),(.38,.75),(0,.75)],'wood',28)
    for k in range(3):
        a=len(o.p);
        for x in(-.18,.18):o.tube([(x,0,.20),(x,.44,.17),(x,.45,-.14),(x*.95,.84,-.22)],.012,'metal_k',6);o.tube([(x,0,-.22),(x,.44,-.14)],.012,'metal_k',6)
        o.box((0,.455,.02),(.40,.025,.38),'wood',.012)
        for j in range(3):o.box((0,.60+j*.09,-.185-j*.018),(.37,.055,.014),'wood',.005,k=1)
        o.rot(a,pi,'y');o.move(a,(0,0,.72));o.rot(a,k/3*2*pi+.3,'y')
    o.lathe([(.02,.75),(.02,2.45)],'alu',12);n=8;G=[[( (r*math.cos(a),h-(.035*r if k%2 else 0),r*math.sin(a))) for r,h in((.03,2.50),(.5,2.38),(1.0,2.20),(1.35,2.04))] for k,a in enumerate(np.linspace(0,2*pi,16,endpoint=False))]
    for k in range(8):
        mt='cream' if k%2 else 'metal_g';H=[G[(2*k+j)%16] for j in range(3)];o.grid(H,mt,flip=True);o.grid([[(x,y-.006,z) for x,y,z in r] for r in H],mt);E=[r[-1] for r in H];o.grid([[(x,y,z),(x*1.005,y-.13,z*1.005)] for x,y,z in E],mt);o.grid([[(x,y,z),(x*1.005,y-.13,z*1.005)] for x,y,z in E],mt,flip=True)
    return o
def dump():# 쓰레기봉투와 상자
    o=B();r=random.Random(5)
    for k,(x,z,s) in enumerate(((-.35,.0,.30),(.18,.12,.27),(-.05,-.28,.25),(.42,-.22,.22))):
        G=[]
        for f in np.linspace(0,2*pi,18,endpoint=False):
            L=[]
            for t in np.linspace(0,1,9):
                rr=s*math.sin(pi*min(1,t*.93+.08))**.6*(1+.10*math.sin(f*5+k)+.06*math.sin(f*9+t*7+k));y=s*1.6*(1-math.cos(pi*t))/2
                if t>.92:rr*=.55
                L.append((x+rr*math.cos(f),y,z+rr*math.sin(f)))
            G.append(L)
        o.grid(G,'white' if k%2 else 'black' if k else 'white',close=True,flip=True);o.lathe([(.03,s*1.52),(.02,s*1.62),(.06,s*1.75),(0,s*1.72)],'white' if k!=2 else 'black',10,(x,0,z))
    for i,(x,y,z,a) in enumerate(((.85,.17,-.1,.2),(.88,.45,-.08,-.25))):
        b=len(o.p);o.box((0,0,0),(.46-.08*i,.32-.08*i,.34),'wood',.004,k=1);o.box((0,.161-.04*i,0),(.462-.08*i,.002,.05),'cream',.0005,k=1);o.rot(b,a);o.move(b,(x,y-.04*i,z))
    return o
def manhole():
    o=B();o.lathe([(.36,0),(.36,.012),(.33,.014),(.32,.010),(0,.010)],'metal_k',28)
    for i in range(-4,5):
        for j in range(-4,5):
            if (i*i+j*j)*.0049<.085:o.box((i*.07,.013,j*.07),(.045 if (i+j)%2 else .015,.008,.015 if (i+j)%2 else .045),'metal_k',.002,k=1)
    return o
def door():# 철문 (벽에서 +z로 붙는다)
    o=B()
    for x in(-.52,.52):o.box((x,1.10,.03),(.09,2.24,.12),'metal_k',.01)
    o.box((0,2.19,.03),(1.13,.09,.12),'metal_k',.01);o.box((0,1.08,.02),(.95,2.10,.05),'metal_g',.006);o.box((0,1.55,.048),(.72,.80,.012),'metal_g',.02);o.box((0,.55,.048),(.72,.75,.012),'metal_g',.02);o.box((.36,1.05,.06),(.05,.20,.02),'steel',.008);o.tube([(.36,1.07,.07),(.36,1.07,.11),(.25,1.07,.115)],.011,'steel',8)
    for y in(.35,1.1,1.85):o.lathe([(.013,0),(.013,.09)],'steel',8,(-.475,y,.065))
    o.box((0,.03,.12),(1.2,.06,.30),'conc',.01);o.box((0,2.42,.07),(.26,.10,.14),'metal_k',.02);o.box((0,2.375,.09),(.20,.02,.10),'lamp',.004,k=1);return o
def vent():
    o=B();o.box((0,0,.02),(1.10,.80,.06),'alu',.012);o.box((0,0,.052),(1.0,.70,.006),'black',.002,k=1)
    for k in range(9):o.box((0,-.31+k*.078,.065),(1.0,.012,.07),'alu',.004,Quat(.6),k=1)
    return o
def pipe():# 3.5m 홈통
    o=B();o.tube([(0,0,.09),(0,3.5,.09)],.052,'metal_w',12)
    for y in(.5,2.25):o.lathe([(.056,-.02),(.060,-.015),(.060,.015),(.056,.02)],'steel',12,(0,y,.09));o.box((0,y,.03),(.05,.035,.07),'steel',.006,k=1)
    o.lathe([(.053,-.05),(.062,-.045),(.062,.045),(.053,.05)],'metal_w',12,(0,3.45,.09));return o
def gas():# 가스 계량기와 노란 배관
    o=B()
    for k in range(4):
        x=-.6+k*.40;o.box((x,1.35,.13),(.26,.32,.18),'cream',.03);o.box((x,1.40,.223),(.16,.07,.006),'black',.003,k=1);o.lathe([(.05,.222),(.048,.232),(0,.232)],'white',14,(x,1.27,0),'z')
        for d in(-.07,.07):o.tube([(x+d,1.52,.13),(x+d,1.72 if d<0 else 1.62,.13)],.016,'yellow',8)
    o.tube([(-.95,1.72,.13),(.75,1.72,.13)],.020,'yellow',8);o.tube([(-.95,.0,.13),(-.95,1.72,.13)],.020,'yellow',8);o.tube([(-.6,1.62,.13),(.95,1.62,.13),(.95,3.4,.13)],.018,'yellow',8);o.box((-.95,.7,.05),(.05,.03,.12),'steel',.005,k=1);o.box((.95,2.6,.05),(.05,.03,.12),'steel',.005,k=1);return o
def wac():
    o=acu();o.box((0,-.02,-.02),(.80,.03,.04),'steel',.005,k=1)
    for x in(-.33,.33):o.tube([(x,0,.18),(x,0,-.24)],.016,'steel',6);o.tube([(x,0,.16),(x,-.34,-.24)],.013,'steel',6)
    o.move(0,(0,0,.27));return o
def wlamp():
    o=B();o.box((0,0,.02),(.14,.24,.04),'metal_k',.02);o.tube([(0,.04,.03),(0,.10,.14),(0,.08,.22)],.014,'metal_k',8);o.lathe([(.04,.10),(.12,.02),(.125,0),(.115,0),(0,.07)],'metal_k',18,(0,.0,.22));o.lathe([(0,0),(.05,0),(.05,-.05),(.03,-.07),(0,-.075)][::-1],'lamp',14,(0,.02,.22));return o
def shut():# 셔터
    o=B();o.box((0,2.62,.10),(2.9,.34,.24),'metal_w',.02)
    for x in(-1.40,1.40):o.box((x,1.23,.05),(.10,2.46,.12),'alu',.008)
    P=[]
    for k in range(29):y=.03+k*.085;P+=[(y,.030),(y+.030,.052),(y+.055,.052),(y+.080,.030)]
    o.grid([[(x,y,z) for y,z in P] for x in(-1.36,1.36)],'steel');o.box((0,.03,.045),(2.72,.06,.05),'alu',.006,k=1);return o
def poster():
    o=B();o.box((0,0,.015),(2.3,1.3,.03),'alu',.008)
    for i,(x,c) in enumerate(((-.72,'red'),(.0,'blue'),(.72,'green'))):
        o.box((x,.02,.033),(.62,1.10,.006),'white',.001,k=1);o.box((x,.30,.0375),(.54,.42,.002),c,.0005,k=1)
        for k in range(5):o.box((x-.04*(k%2),-.02-k*.09,.0375),(.48-.10*(k%3),.028,.002),'black',.0005,k=1)
    return o
def hvac():
    o=B();o.box((0,.10,0),(2.3,.10,1.5),'steel',.01);o.box((0,.85,0),(2.2,1.4,1.4),'metal_w',.03)
    for x in(-.55,.55):
        o.lathe([(.46,1.54),(.48,1.56),(.48,1.66),(.44,1.67),(.44,1.60)],'metal_k',28,(x,0,0));o.lathe([(.44,1.60),(0,1.60)],'black',28,(x,0,0));o.lathe([(.09,1.60),(.09,1.65),(0,1.66)],'steel',14,(x,0,0))
        for k in range(5):a=k/5*2*pi;o.box((x+.25*math.cos(a),1.63,.25*math.sin(a)),(.34,.012,.13),'steel',.004,Quat(-a,(0,1,0)),k=1)
        for r in(.15,.28,.40):o.lathe([(r-.006,1.68),(r,1.686),(r+.006,1.68)],'steel',24,(x,0,0))
    for s in(1,-1):
        for k in range(9):o.box((0,.35+k*.12,s*.705),(2.0,.05,.02),'metal_k',.004,k=1)
    o.tube([(1.1,.5,.3),(1.5,.5,.3),(1.6,.12,.3),(2.6,.12,.3)],.07,'white',10);o.tube([(1.1,.75,-.3),(1.55,.75,-.3),(1.7,.12,-.3),(2.6,.12,-.3)],.05,'white',10);return o
def tank():# 옥상 물탱크
    o=B()
    for x in(-.8,.8):
        for z in(-.8,.8):o.box((x,.55,z),(.09,1.1,.09),'steel',.01)
    for z in(-.8,.8):o.box((0,1.08,z),(1.8,.08,.09),'steel',.01);o.tube([(-.8,.05,z),(.8,1.02,z)],.022,'steel',6)
    P=[(1.02,1.12),(1.06,1.16)]
    for k in range(5):y=1.2+k*.34;P+=[(1.06,y),(1.09,y+.05),(1.09,y+.12),(1.06,y+.17)]
    P+=[(1.06,2.95),(.98,3.08),(.6,3.26),(.30,3.32)];o.lathe(P,'yellow',36);o.lathe([(.30,3.32),(.30,3.40),(.26,3.43),(0,3.44)],'yellow',24);o.lathe([(0,1.12),(1.02,1.12)],'yellow',30)
    for x in(-.17,.17):o.tube([(x,1.1,1.13),(x,3.1,1.13)],.014,'steel',6)
    for k in range(7):o.tube([(-.17,1.25+k*.28,1.13),(.17,1.25+k*.28,1.13)],.011,'steel',6)
    return o
def ant():
    o=B();o.tube([(0,0,0),(0,4.2,0)],[.035,.02],'steel',10)
    for a in(0,2.1,4.2):o.tube([(0,1.9,0),(1.1*math.cos(a),0,1.1*math.sin(a))],.008,'steel',5)
    for k in range(9):o.tube([(-.35+k*.02,3.9,-.6+k*.15),(.35-k*.02,3.9,-.6+k*.15)],.008,'alu',5)
    o.tube([(0,3.9,-.65),(0,3.9,.65)],.012,'alu',6);G=[[(.36*r*math.cos(a),2.8+.36*r*math.sin(a),.16+.10*r*r) for r in(.02,.35,.7,1)] for a in np.linspace(0,2*pi,24,endpoint=False)];o.grid(G,'white',close=True);o.grid(G,'white',close=True,flip=True);o.tube([(0,2.8,.02),(0,2.8,.45)],.012,'steel',6);return o
ALL={'n_dor':door,'n_vnt':vent,'n_pip':pipe,'n_gas':gas,'n_wac':wac,'n_wlp':wlamp,'n_sht':shut,'n_psr':poster,'n_hva':hvac,'n_tnk':tank,'n_ant':ant,'wheel0':lambda:wheel(0),'wheel1':lambda:wheel(1),'wheel2':lambda:wheel(2),
'tree_b':lambda:tree(11,'b',7.4,.17,3.5,760,.92,.34),'tree_b2':lambda:tree(29,'b',7.6,.16,3.3,740,.92,.36),'tree_g':lambda:tree(7,'g',10.4,.19,2.9,780,.95,.30,1.05,.03,.55),'tree_j':lambda:tree(5,'j',13.5,.42,7.6,1150,1.45,.28,.95,.05,.30),
'bush':bush,'lamp':lamp,'bench':bench,'busstop':busstop,'bin':bin_,'vend':vend,'pole':pole,
'n_hyd':hydrant,'n_bol':bollard,'n_pla':planter,'n_pbx':pbox,'n_abd':aboard,'n_rck':rack,'n_kck':kick,'n_pst':postbox,'n_acu':acu,'n_caf':cafe,'n_dmp':dump,'n_man':manhole}
if __name__=='__main__':
    MN={m[0]:i for i,m in enumerate(json.load(open('/home/claude/f/site/assets/world.json'))['mats'])};R={}
    for k in sys.argv[2:] or ALL:
        o=ALL[k]();o.weld();R[k]=o.pack(MN);P=np.array(o.p,float);print(k,len(o.p),len(o.i)//3,P.min(0).round(2),P.max(0).round(2),flush=True)
    json.dump({'g':R},open(sys.argv[1],'w'))
