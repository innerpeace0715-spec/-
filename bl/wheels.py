"""바퀴 11종: 무늬가 파인 타이어, 옆면 글자, 구멍 뚫린 디스크, 캘리퍼, 저마다 다른 휠"""
import bpy
from props import *
W=.5
TXT={}
def text(s,size):
    if s in TXT:return TXT[s]
    cu=bpy.data.curves.new('t','FONT');cu.body=s;cu.size=size;cu.extrude=.0;cu.resolution_u=2;ob=bpy.data.objects.new('t',cu);bpy.context.scene.collection.objects.link(ob);me=bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    me.calc_loop_triangles();V=[tuple(v.co) for v in me.vertices];T=[tuple(t.vertices) for t in me.loop_triangles];x=[v[0] for v in V];TXT[s]=(V,T,max(x));return TXT[s]
def depth(kind,a,h):
    """a: 둘레 0..1, h: -1..1 폭. 홈이면 1"""
    fr=lambda v:v-math.floor(v)
    if kind=='road':
        if min(abs(h),abs(abs(h)-.52))<.055:return 1
        n=36
        if abs(h)>.58:return 1 if fr(a*n+.25*abs(h))<.16 else 0
        return .75 if fr(a*n*1.0+h*1.6)<.13 else 0
    if kind=='sport':
        if abs(abs(h)-.22)<.05:return 1
        return 1 if fr(a*24-abs(h)*2.1)<.15 and abs(h)>.10 and abs(h)<.93 else 0
    if kind=='semi':
        if abs(abs(h)-.30)<.045:return 1
        return .8 if fr(a*14-abs(h)*1.4)<.10 and abs(h)>.34 and abs(h)<.8 else 0
    if kind=='at':
        z=abs(h)
        if z<.40:return 1 if fr(a*22+(.5 if h>0 else 0)+h*.7)<.26 or abs(h)<.05 else 0
        if z<.50:return 1
        return 1 if fr(a*22+(.25 if h>0 else 0))<.34 else 0
    if kind=='old':return 1 if min(abs(h),abs(abs(h)-.35),abs(abs(h)-.7))<.045 else 0
def tyre(o,kind,label,dp=.026,sect=.735,far=0):
    w=W;nA=(144 if kind!='at' else 176) if not far else 28;hs=[-1.06,-1,-.93,-.80,-.70,-.60,-.57,-.47,-.42,-.35,-.27,-.17,-.06,.0,.06,.17,.27,.35,.42,.47,.57,.60,.70,.80,.93,1,1.06] if not far else [-1.05,-.6,0,.6,1.05]
    lug=.03 if kind=='at' else 0;G=[];RR=[]
    for i in range(nA):
        a=i/nA;L=[];RR.append([])
        for h in hs:
            cr=1-.016*abs(h)**3-(.045 if abs(h)>1.02 else 0);d=0 if far or abs(h)>1.02 else depth(kind,a,h)
            r=cr-d*(dp if kind!='at' else .05);t=a*2*pi;L.append((h*w*.86,r*math.cos(t),r*math.sin(t)));RR[-1].append(d)
        G.append(L)
    if far:o.grid(G,'rubber',close=True,flip=False)
    else:
        sm=lambda i,j:(lambda t,h:(.18*h**3,math.cos(t),math.sin(t)))(i/nA*2*pi,hs[j])
        for i in range(nA):
            k=(i+1)%nA
            for j in range(len(hs)-1):
                q=[(i,j),(k,j),(k,j+1),(i,j+1)];P=[G[e][b] for e,b in q];D=[RR[e][b] for e,b in q]
                n=np.cross(np.subtract(P[1],P[0]),np.subtract(P[3],P[0]))+np.cross(np.subtract(P[3],P[2]),np.subtract(P[1],P[2]));n/=np.linalg.norm(n)+1e-9;u=sm(i,j)
                if n@np.array(u)<0:q=q[::-1];P=P[::-1];n=-n
                o.tri(P,[sm(a,b) for a,b in q] if max(D)-min(D)<.1 else tuple(n),'rubber' if min(D)<.5 else 'black')
    # 옆면
    for s in(1,-1):
        P=[(1-.061,.91),(.93,.955),(.90,.985),(.86,1.0),(.82,.995),(.77,.965),(sect+.012,.90),(sect-.03,.84)]
        n=72 if not far else 24;Q=[]
        for i in range(n):
            t=i/n*2*pi;Q.append([(s*h*w*(1+(.012 if lug and r>.88 and i%4<2 else 0)),r*math.cos(t),r*math.sin(t)) for r,h in P])
        o.grid(Q,'rubber',close=True,flip=s<0)
        if far:continue
        for r0,x in((.905,.988),(.79,.985)):o.tube([(s*x*w,r0*math.cos(t),r0*math.sin(t)) for t in np.linspace(0,2*pi,49)],.0045,'rubber',5)
        if s>0:
            for k,(tx,sz) in enumerate(label):
                V,T,xm=text(tx,.075*sz);c=[1.57,-1.57,.1,3.2][k];R=.822
                def pt(v):th=c+(v[0]-xm/2)/R;r=R+v[1]-.026*sz;return(w*1.004,r*math.sin(th),-r*math.cos(th)) if False else (w*1.004,r*math.sin(th),r*math.cos(th)*1)
                for t in T:
                    q=[pt(V[i]) for i in t];nn=np.cross(np.subtract(q[1],q[0]),np.subtract(q[2],q[0]))
                    if nn[0]<0:q=q[::-1]
                    o.tri(q,(1,0,0),'white' if sz>1.2 else 'steel')
def hub(o,cal='red',r=.60,far=0):
    w=W;o.lathe([(r,.03),(r,.085),(.22,.085)],'steel',48 if not far else 16,ax='x');o.lathe([(r,.03),(.22,.03)][::-1],'steel',32 if not far else 12,ax='x')
    if far:return
    for k in range(30):
        a=k/30*2*pi;q=r-.10-.10*(k%3)/1.0*.9;o.lathe([(.016,.0865),(.0,.0865)],'black',6,(0,q*math.cos(a),q*math.sin(a)),'x')
    o.lathe([(.24,.085),(.24,.17),(.0,.17)],'gloss',28,ax='x')
def rimb(o,mat='alloy',deep=.70,lip=.735,far=0):
    w=W;n=56 if not far else 22;o.lathe([(lip,w*.90),(lip-.004,w*.955),(lip-.022,w*.975),(lip-.040,w*.955),(lip-.048,w*.88),(lip-.068,w*deep),(lip-.085,w*.3),(lip-.085,-w*.6),(lip-.03,-w*.85),(lip,-w*.90)],mat,n,ax='x')
def spoke(o,a,r0,r1,w0,w1,x0,x1,mat='alloy',t=.075,n=8,tw=0,pw=1.6,mid=None):
    G=[]
    for u in np.linspace(0,1,n):
        r=r0+(r1-r0)*u;ww=w0+(w1-w0)*u if mid is None else (w0*(1-u)**2+2*mid*u*(1-u)+w1*u*u);x=x0+(x1-x0)*u**pw;L=[];b=a+tw*u
        for sx,st in((-t,-.92),(-.016,-1.04),(-.003,-.90),(.003,-.62),(-.010,-.2),(-.010,.2),(.003,.62),(-.003,.90),(-.016,1.04),(-t,.92)):
            th=st*ww;L.append((x+sx,r*math.cos(b)-th*math.sin(b),r*math.sin(b)+th*math.cos(b)))
        G.append(L)
    o.grid(G,mat);G=np.array(G);o.grid([[tuple(g[-1]),tuple(g[0])] for g in G],mat)
def cap(o,mat='alloy',nut=5,r=.17,x=.80,cm='chrome'):
    w=W;o.lathe([(r,w*(x-.22)),(r-.004,w*(x-.03)),(r-.02,w*x),(.088,w*(x+.01)),(.084,w*(x-.015)),(.078,w*(x-.015)),(.074,w*(x+.012)),(0,w*(x+.02))],mat,28,ax='x')
    for k in range(nut):
        a=(k+.5)/nut*2*pi;q=r*.76;o.lathe([(.024,w*(x-.06)),(.024,w*(x+.045)),(.014,w*(x+.06)),(0,w*(x+.06))],cm,6,(0,q*math.cos(a),q*math.sin(a)),'x')
def valve(o,r=.645):o.tube([(W*.72,r*math.cos(.31),r*math.sin(.31)),(W*.86,(r-.03)*math.cos(.31),(r-.03)*math.sin(.31))],.011,'black',6)
SP=[('HAEWON',1.3),('SPORT RS',1.3),('255/35ZR20 97Y',.75),('TUBELESS RADIAL',.75)];TR=[('HAEWON',1.1),('TOURING',1.1),('235/45R18 98W',.7),('TUBELESS',.7)];AT=[('TERRA A/T',1.5),('HAEWON',1.3),('LT275/70R17',.8),('M+S',1.0)];CL=[('CLASSIC',1.1),('HAEWON',1.1),('165SR14',.8),('RADIAL',.8)]
def make(k):
    o=B();w=W;t2=2*pi
    if k==0:# 순정 겹5스포크
        tyre(o,'road',TR);hub(o);rimb(o)
        for i in range(5):
            for d in(-.145,.145):spoke(o,i/5*t2+d,.12,.70,.034,.040,w*.72,w*.88,'alloy',tw=-d*.35)
            spoke(o,i/5*t2,.12,.42,.050,.012,w*.66,w*.74,'gloss',n=5)
        cap(o)
    elif k==1:# 매시
        tyre(o,'sport',SP);hub(o);rimb(o,'gloss')
        for i in range(10):
            for d in(-1,1):spoke(o,i/10*t2,.14,.70,.022,.020,w*.68,w*.90,'gloss',t=.05,tw=d*t2/20,n=8)
        cap(o,'gloss',cm='steel')
    elif k==2:# 딥 콘케이브
        tyre(o,'semi',SP);hub(o);rimb(o,'alloy',deep=.35)
        for i in range(5):spoke(o,i/5*t2,.10,.695,.095,.075,w*.30,w*.90,'gloss',pw=2.4,mid=.030,n=10,t=.09)
        for i in range(20):a=(i+.5)/20*t2;o.lathe([(.009,w*.92),(.009,w*.968),(0,w*.972)],'chrome',6,(0,.700*math.cos(a),.700*math.sin(a)),'x')
        cap(o,'gloss',x=.42)
    elif k==3:# 7스포크
        tyre(o,'sport',SP);hub(o);rimb(o)
        for i in range(7):spoke(o,i/7*t2,.12,.70,.060,.040,w*.70,w*.90,'alloy');
        cap(o)
    elif k==4:# 터빈
        tyre(o,'sport',SP);hub(o);rimb(o,'chrome')
        for i in range(16):spoke(o,i/16*t2,.16,.70,.030,.036,w*.66,w*.88,'alloy' if i%2 else 'gloss',tw=.42,t=.06,n=9)
        cap(o,'chrome')
    elif k==5:# 투톤 6
        tyre(o,'road',SP);hub(o);rimb(o,'gloss')
        for i in range(6):
            spoke(o,i/6*t2,.12,.70,.082,.090,w*.66,w*.86,'gloss');spoke(o,i/6*t2,.16,.695,.050,.066,w*.675,w*.875,'alu',t=.01)
        cap(o,'gloss')
    elif k==6:# 접시 강철
        tyre(o,'old',CL);hub(o);rimb(o,'chrome',deep=.55)
        o.lathe([(.66,w*.45),(.62,w*.62),(.50,w*.66),(.42,w*.60),(.36,w*.56),(.30,w*.70),(.18,w*.86),(.0,w*.92)],'chrome',56,ax='x')
        for i in range(16):a=i/16*t2;o.lathe([(.030,w*.665),(.026,w*.64),(0,w*.64)],'black',12,(0,.545*math.cos(a),.545*math.sin(a)),'x')
    elif k==7:# 단조 별
        tyre(o,'semi',SP);hub(o);rimb(o)
        for i in range(5):
            a=i/5*t2;spoke(o,a,.10,.52,.080,.050,w*.62,w*.82,'alloy')
            for d in(-1,1):spoke(o,a+d*.04,.44,.70,.030,.026,w*.77,w*.92,'alloy',tw=d*.20,n=6);
        cap(o)
    elif k==8:# 비드락 오프로드
        tyre(o,'at',AT,sect=.60);hub(o,r=.46);rimb(o,'black',lip=.60)
        o.lathe([(.615,w*.88),(.615,w*1.0),(.60,w*1.01),(.50,w*1.01),(.495,w*.92)],'alu',56,ax='x')
        for i in range(24):a=i/24*t2;o.lathe([(.013,w*1.0),(.013,w*1.045),(0,w*1.045)],'steel',6,(0,.555*math.cos(a),.555*math.sin(a)),'x')
        for i in range(8):spoke(o,i/8*t2,.12,.52,.052,.050,w*.62,w*.84,'black')
        cap(o,'black',6,.16,.74)
    elif k==9:# 에어로 (전기차)
        tyre(o,'road',[('E-QUIET',1.2),('HAEWON',1.1),('255/45R19 EV',.7),('LOW NOISE',.7)]);hub(o,r=.55);rimb(o)
        for i in range(5):
            a=i/5*t2;G=[]
            for u in np.linspace(-1,1,9):
                th=a+u*.50;G.append([(w*(.80+.07*(1-abs(u)**3)*(.6+.4*v)),(.13+(.57)*v)*math.cos(th*1.0+.0*v),(.13+.57*v)*math.sin(th)) for v in np.linspace(0,1,7)])
            o.grid(G,'gloss');o.grid(G,'gloss',flip=True);spoke(o,a+.628,.13,.70,.018,.050,w*.74,w*.88,'alu',n=6)
            spoke(o,a,.18,.68,.014,.030,w*.875,w*.89,'alu',t=.01,n=5)
        cap(o,'gloss',x=.86)
    elif k==10:# 와이어
        tyre(o,'old',CL,sect=.80);hub(o,r=.42);rimb(o,'chrome',lip=.80,deep=.80)
        for i in range(36):
            a=i/36*t2;d=(1 if i%2 else -1)*.30;x0=w*(.86 if i%4<2 else .25);o.tube([(x0,.095*math.cos(a+d),.095*math.sin(a+d)),(w*(.62 if i%3 else .35),.735*math.cos(a),.735*math.sin(a))],.0062,'chrome',5)
        o.lathe([(.10,w*.15),(.095,w*.90),(.075,w*.95),(.0,w*.98)],'chrome',24,ax='x')
        for i in range(3):spoke(o,i/3*t2+.3,.04,.17,.030,.022,w*.98,w*.95,'chrome',n=4,t=.03)
    if k not in(6,10):valve(o,.60 if k!=8 else .5)
    return o
def far():
    o=B();tyre(o,'road',[],far=1);hub(o,far=1);rimb(o,far=1)
    for i in range(5):spoke(o,i/5*2*pi,.12,.70,.085,.075,W*.70,W*.88,'alloy',n=3)
    o.lathe([(.17,W*.6),(.15,W*.8),(0,W*.8)],'alloy',10,ax='x');o.cyl((-.26,0,0),.86,.03,'black',0,14);return o
def caliper(c):
    """브레이크 캘리퍼: 바퀴와 함께 돌지 않는다"""
    o=B();A=np.linspace(-.42,.42,9);G=[[(x,r*math.sin(a)*-1,r*math.cos(a)) for x,r in((-.05,.62),(.15,.64),(.17,.60),(.17,.40),(.15,.37),(-.05,.38))] for a in A];o.grid(G,c);o.grid(G,c,flip=True)
    for e in(0,-1):o.tri([tuple(p) for p in (G[e] if e else G[e][::-1])],(0,1 if e==0 else -1,0),c)
    for a in(-.22,0,.22):o.lathe([(.042,.17),(.040,.182),(0,.184)],c,14,(0,-.50*math.sin(a),.50*math.cos(a)),'x')
    return o
if __name__=='__main__':
    MN={m[0]:i for i,m in enumerate(json.load(open('/home/claude/f/site/assets/world.json'))['mats'])};R={}
    ks=[int(x) for x in sys.argv[2:]] or range(11)
    for k in ks:
        o=make(k);o.weld();R[f'wheel{k}']=o.pack(MN);print(k,len(o.p),len(o.i)//3,flush=True)
    o=far();o.weld();R['wheel_l']=o.pack(MN);print('far',len(o.p),len(o.i)//3)
    for c in('red','yellow','gloss','blue'):o=caliper(c);o.weld();R['cal_'+c]=o.pack(MN)
    json.dump({'g':R},open(sys.argv[1],'w'))
