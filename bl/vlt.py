"""볼타 T: 면으로 깎은 전기 픽업 (자체 디자인)"""
import math,numpy as np
from shapely.geometry import Polygon,LineString,box as Bx
from shapely.ops import unary_union
from mathutils.geometry import delaunay_2d_cdt
from mathutils import Vector
from car import Out
F,B=2.70,-2.72;GC=.36;CR=.98;WB=.965
WH=[(.88,.43,1.76,.30),(.88,.43,-1.80,.30)]
bel=lambda z:float(np.interp(z,[B,-1.05,1.36,F],[1.20,1.24,1.22,1.02]))
crs=lambda z:float(np.interp(z,[B,-1.8,1.8,F],[.93,.90,.86,.80]))
wid=lambda z:float(np.interp(z,[B,B+.35,1.75,F],[.965,1.0,1.0,.84]))
def sx(z,y):# 옆면의 x (모서리 지는 세 면)
    w=wid(z)*1.012;b,c=bel(z),crs(z)
    if y>b:return w*.90-(y-b)*.52
    if y>c:return w-(y-c)/(b-c)*w*.10
    return w-(c-y)/(c-GC)*w*.085
RF=[(1.36,1.22),(.42,1.80),(-.92,1.80),(-1.10,1.70),(-1.22,1.24)]
def norm(P,want):
    a=np.array(P[0]);n=np.zeros(3)
    for i in range(1,len(P)-1):n+=np.cross(np.array(P[i])-a,np.array(P[i+1])-a)
    n/=np.linalg.norm(n)+1e-12;return n if n@np.array(want)>0 else -n
def emit(o,poly,f,want,mat,skirt=.0,bev=0):
    """2D 도형을 f(u,v)->3D 로 올려 평평한 면으로"""
    if poly.is_empty:return
    for g in (poly.geoms if hasattr(poly,'geoms') else [poly]):
        if g.area<2e-5 or g.geom_type!='Polygon':continue
        g=g.simplify(.0005);rs=[list(g.exterior.coords)[:-1]]+[list(r.coords)[:-1] for r in g.interiors];V=[];E=[]
        for r in rs:
            b=len(V);V+=[Vector(p) for p in r];E+=[(b+i,b+(i+1)%len(r)) for i in range(len(r))]
        v,_,fc,_,_,_=delaunay_2d_cdt(V,E,[],2,1e-6)
        P=[f(a.x,a.y) for a in v]
        for t in fc:
            T=[P[i] for i in t]
            c=sum((v[i] for i in t),Vector((0,0)))/len(t)
            from shapely.geometry import Point
            if not g.buffer(1e-6).contains(Point(c.x,c.y)):continue
            n=norm(T,want);a=np.cross(np.array(T[1])-T[0],np.array(T[2])-T[0])
            if a@n<0:T=T[::-1]
            o.tri(T,tuple(n),mat)
        if skirt:
            w=np.array(want,float);w/=np.linalg.norm(w)
            for k,r in enumerate(rs):
                q=[np.array(f(*p)) for p in r];c=np.mean(q,0)
                for i in range(len(q)):
                    a,b=q[i],q[(i+1)%len(q)];T=[a,b,b-w*skirt,a-w*skirt];n=np.cross(b-a,w);l=np.linalg.norm(n)
                    if l<1e-9:continue
                    n/=l
                    if (n@((a+b)/2-c)>0)==(k>0):n=-n;
                    if np.cross(T[1]-T[0],T[2]-T[0])@n<0:T=T[::-1]
                    o.tri(T,tuple(n),mat)
def hexa(z,y,r):return Polygon([(z+r*1.12*math.cos(a)*(1 if abs(math.cos(a))>.9 else .98),y+r*1.10*math.sin(a)) for a in np.radians([-20,20,58,122,160,200])])
def D():
    d={'c':None,'wh':[list(w) for w in WH],'meta':dict(door=[.95,1.10],hoodh=[1.26,1.42,1])};d['fn']=body;return d
def body(q):
    O={k:Out() for k in('','_dl','_dr','_hd')};o=O['']
    belts=[(z,bel(z)) for z in(B,-1.05,1.36,F)];cre=[(z,crs(z)) for z in(B,-1.8,1.8,F)]
    zz=[B,B+.35,-1.8,-1.05,1.36,1.75,1.8,F]
    low=Polygon([(B+.10,GC+.12),(-1.2,GC),(1.2,GC),(F-.12,GC+.10),(F,.62)]+cre[::-1]+[(B,.60)]);up=Polygon(cre+belts[::-1])
    arch=unary_union([hexa(w[2],w[1],w[1]*1.16) for w in WH]);cut=[LineString([(z,0),(z,3)]).buffer(1e-5,cap_style=2) for z in(B+.35,-1.8,1.75,1.8)]
    gh=Polygon([(1.36,bel(1.36))]+RF[1:4]+[(-1.22,bel(-1.22)),(-1.05,bel(-1.05))]);gap=.006
    dF=Polygon([(1.10,GC+.14),(1.10,bel(1.1)),(1.10,1.30),(.40,1.74),(.06,1.74),(.06,GC+.14)]);dR=Polygon([(.05,GC+.14),(.05,1.74),(-.86,1.74),(-1.02,1.66),(-1.10,bel(-1.1)),(-1.22,.92),(-1.12,GC+.14)]).difference(arch.buffer(.03))
    wF=Polygon([(1.10,1.265),(.36,1.735),(.10,1.735),(.10,1.265)]);wR=Polygon([(.02,1.265),(.02,1.735),(-.84,1.735),(-.98,1.66),(-1.07,1.265)]);wQ=Polygon([(1.27,1.262),(1.13,1.262),(1.13,1.345)])
    for sg,dn in((1,'_dr'),(-1,'_dl')):
        f=lambda z,y:(sg*sx(z,y),y,z);W=(sg,0,0)
        def zone(Z,mat,o,sk=0,dx=0):
            for fc in(low,up,gh):
                r=Z.intersection(fc)
                cc=[B-1,B+.35,-1.8,-1.05,1.36,1.75,1.8,F+1]
                for a,b in zip(cc,cc[1:]):emit(o,r.intersection(Bx(a,-1,b,3)),(lambda z,y:(sg*(sx(z,y)-dx),y,z)) if dx else f,W,mat)
        clad=unary_union([arch.buffer(.075,join_style=2),Bx(-1.6,0,1.5,GC+.12)]).difference(arch)
        full=unary_union([low,up,gh]).difference(arch);dg=dF.union(dR);skin=full.difference(dg.buffer(gap,join_style=2)).difference(clad);lamp=Polygon([(F+.1,.62),(F-.10,.62),(F-.13,1.0),(F+.1,1.0)])
        rear=Polygon([(B-.1,.70),(B+.07,.70),(B+.07,1.14),(B-.1,1.14)])
        zone(skin.difference(wQ).difference(lamp).difference(rear),'paint',o);zone(full.intersection(clad),'black',o,dx=-.012);zone(wQ,'glass',o);zone(full.intersection(lamp),'gloss',o);zone(full.intersection(rear),'tail',o)
        zone(full.intersection(dg.buffer(gap+.002,join_style=2)),'black',o,dx=.022) if q<2 else 0
        d=O[dn];zone(dF.difference(clad).difference(wF),'paint',d);zone(wF,'glass',d,dx=.006);zone(dF.intersection(clad),'black',d,dx=-.012)
        zone(dR.difference(clad).difference(wR),'paint',o);zone(wR,'glass',o,dx=.006);zone(dR.intersection(clad),'black',o,dx=-.012)
        # 문 두께
        def edge(T,P,dep=.05,m='black'):
            P=list(P.exterior.coords)
            for a,b in zip(P,P[1:]):
                p=[np.array(f(*a)),np.array(f(*b))];i=np.array([sg*dep,0,0]);n=np.cross(p[1]-p[0],i);l=np.linalg.norm(n)
                if l>1e-9:T.tri([p[0],p[1],p[1]-i,p[0]-i],tuple(n/l),m);T.tri([p[0]-i,p[1]-i,p[1],p[0]],tuple(-n/l),m)
        if q<2:edge(d,dF);edge(o,dR);edge(o,arch.geoms[0],.30);edge(o,arch.geoms[1],.30)
        else:edge(o,arch.geoms[0],.30);edge(o,arch.geoms[1],.30)
        if q==0:
            d.tri([(sg*(sx(z,y)-.05),y,z) for z,y in list(dF.difference(wF.buffer(.02)).exterior.coords)[:-1]][::1 if sg<0 else -1],(-sg,0,0),'black') if dF.difference(wF).geom_type=='Polygon' and False else 0
        # 손잡이: 면에 묻힌 발광 띠
        if q<2:
            for T,z in((d,.24),(o,-.78)):
                y=1.05;T.rbox((sg*(sx(z,y)+.004),y,z),(.008,.014,.10),.006,'gloss');
                if q==0:T.rbox((sg*(sx(z,y)+.010),y,z-.02),(.004,.003,.06),.002,'drl')
        # 거울: 각진 판
        x=sg*(sx(1.02,1.30)+.0);d.tube([(x,1.27,1.02),(x+sg*.10,1.30,.99)],.022,'black',6);d.rbox((x+sg*.19,1.35,.97),(.105,.070,.050),.022,'paint' if q<2 else 'black');d.tri([(x+sg*(.19-.09*sg),1.295,.918),(x+sg*(.19-.09*sg),1.405,.918),(x+sg*(.19+.09*sg),1.405,.918),(x+sg*(.19+.09*sg),1.295,.918)],(0,0,-1),'alloy')
        if q<2:# 옆 발판과 턱 선
            o.rbox((sg*.96,GC-.03,-.02),(.07,.028,1.16),.018,'black');o.rbox((sg*.985,GC+.002,-.02),(.03,.006,1.05),.004,'alu')
            L=[(sg*(sx(z,crs(z))+.001),crs(z),z) for z in(-1.24,-1.8,B+.02)]
    # 보닛·앞유리·지붕·뒷유리
    wx=lambda z,y:sx(z,y)
    def sheet(P,mat,T=o,want=(0,1,0)):
        n=norm(P,want);a=np.cross(np.array(P[1])-P[0],np.array(P[2])-P[0]);T.tri(P if a@n>0 else P[::-1],tuple(n),mat)
    X0,X1,XF=wx(1.36,bel(1.36)),wx(1.42,1.22),wx(F,bel(F));yb=bel(1.36)
    G=.008;hx=lambda z:wx(z,bel(z));yh=lambda z,k=0:bel(z)+(.055 if k else 0)
    # 보닛: 가운데가 솟은 접힌 판
    for T,(za,zb,ins) in((O['_hd'],(1.40,F-.10,.045)),):
        a=[(-hx(za)+ins,yh(za),za),(-hx(za)*.55,yh(za)+.045,za),(hx(za)*.55,yh(za)+.045,za),(hx(za)-ins,yh(za),za)];b=[(-hx(zb)+ins,yh(zb),zb),(-hx(zb)*.62,yh(zb)+.028,zb),(hx(zb)*.62,yh(zb)+.028,zb),(hx(zb)-ins,yh(zb),zb)]
        for i in range(3):sheet([a[i],a[i+1],b[i+1],b[i]],'paint',T);sheet([(p[0],p[1]-.03,p[2]) for p in(a[i],a[i+1],b[i+1],b[i])],'black',T,(0,-1,0)) if q<2 else 0
        for i in range(3):sheet([b[i],b[i+1],(b[i+1][0],b[i+1][1]-.03,zb),(b[i][0],b[i][1]-.03,zb)],'paint',T,(0,0,1))
        for i in(0,3):sheet([a[i],b[i],(b[i][0],b[i][1]-.03,zb),(a[i][0],a[i][1]-.03,za)],'paint',T,(1 if i else -1,0,0))
        nb=b
    for s in(1,-1):sheet([(s*hx(1.40),yh(1.40),1.40),(s*(hx(1.40)-.037),yh(1.40),1.40),(s*(hx(zb)-.037),yh(zb),zb),(s*hx(zb),yh(zb),zb)],'paint')
    # 보닛 밑 (열었을 때): 앞 짐칸
    sheet([(-.80,1.02,1.40),(.80,1.02,1.40),(.68,.90,F-.12),(-.68,.90,F-.12)],'black')
    if q==0:o.rbox((0,.99,2.0),(.58,.04,.36),.03,'cloth');o.rbox((0,1.03,2.0),(.10,.004,.004),.002,'drl')
    # 앞코
    zf=F;xf=hx(F);yt=yh(zf)
    sheet([(-hx(zb),yh(zb),zb),(hx(zb),yh(zb),zb),(xf,yt,zf),(-xf,yt,zf)],'paint');sheet([(nb[1]),(nb[2]),(xf*.62,yt+.004,zf-.005),(-xf*.62,yt+.004,zf-.005)],'paint')
    fz=lambda y:float(np.interp(y,[GC+.10,.62,yt],[F-.12,F,F]))+.0;fx=lambda y:wx(fz(y),y)
    def front(y0,y1,k0,k1,mat,dz=0,T=o):sheet([(k0*fx(y0),y0,fz(y0)+dz),(k1*fx(y0),y0,fz(y0)+dz),(k1*fx(y1),y1,fz(y1)+dz),(k0*fx(y1),y1,fz(y1)+dz)],mat,T,(0,0,1))
    front(.62,.70,-1,1,'paint');front(.94,yt,-1,1,'paint');front(.70,.94,-.74,.74,'paint');front(GC+.10,.62,-1,1,'black')
    for s in(1,-1):
        front(.70,.94,s*.74,s*1,'gloss',-.006)
        for k in range(4 if q<2 else 2):
            y=.735+k*(.056 if q<2 else .11);o.rbox((s*fx(y)*.87,y,F-.002),(.085,.011,.012),.004,'drl',k=1)
        if q<2:o.rbox((s*.58,.53,F-.01),(.10,.028,.03),.01,'drl');o.rbox((s*.44,.42,F-.03),(.035,.05,.07),.015,'red' if s>0 else 'red')
    if q<2:
        o.rbox((0,.90,F+.002),(.60,.006,.006),.003,'drl');o.rbox((0,.53,F-.012),(.36,.045,.012),.008,'gloss')
        for k in range(7):o.rbox((-.30+k*.10,.53,F+.002),(.030,.030,.006),.004,'black',k=1)
        o.tri([(-.10,.80,F+.003),(0,.86,F+.003),(.10,.80,F+.003),(.045,.80,F+.003),(0,.825,F+.003),(-.045,.80,F+.003)],(0,0,1),'alu')
        o.rbox((0,GC+.13,F-.10),(.62,.03,.03),.012,'alu')
    Q=[(-.255,.655-.055,F+.012),(.255,.655-.055,F+.012),(.255,.655+.055,F+.012),(-.255,.655+.055,F+.012)];o.rbox((0,.655,F+.002),(.27,.066,.008),.004,'black',k=1);o.tri(Q,(0,0,1),'plate',[(0,0),(1,0),(1,1),(0,1)])
    # 앞유리·지붕·뒷유리
    r1=(wx(.42,1.80),1.80,.42);r2=(wx(-.92,1.80),1.80,-.92);r3=(wx(-1.10,1.70),1.70,-1.10);r4=(wx(-1.22,bel(-1.22)),bel(-1.22),-1.22);c0=(X0,yb,1.36)
    L=lambda a,b,t:tuple(np.array(a)*(1-t)+np.array(b)*t);mir=lambda p:(-p[0],p[1],p[2])
    def band(a,b,mat,ta=0,tb=1,ins=0,bow=.0,want=(0,1,0),dz=0):
        p,r=L(a,b,ta),L(a,b,tb);p=(p[0]-ins,p[1]+dz,p[2]);r=(r[0]-ins,r[1]+dz,r[2]);m=lambda v:(0,v[1]+bow,v[2])
        sheet([mir(p),m(p),m(r),mir(r)],mat,o,want);sheet([m(p),p,r,m(r)],mat,o,want)
    band(c0,r1,'gloss',0,1,0,.018,(0,1,1));band(c0,r1,'glass',.05,.955,.055,.018,(0,1,1),.004)
    band(r1,r2,'paint',0,1,0,.012);band(r1,r2,'glass',.10,.90,.14,.012,(0,1,0),.004)
    if q<2:sheet([(-.02,1.8185,.28),(.02,1.8185,.28),(.02,1.8185,-.78),(-.02,1.8185,-.78)],'paint')
    band(r2,r3,'paint',0,1,0,.01,(0,1,-1));band(r3,r4,'paint',0,1,0,0,(0,.3,-1));band(r3,r4,'glass',.10,.80,.14,0,(0,.3,-1),0.0);band(r3,r4,'glass',.10,.80,.14,.003,(0,.3,-1),.006)
    if q==0:
        for a,b in((-.72,-.06),(.02,.68)):o.tube([(a,yb+.03,1.36),(b,yb+.045,1.33)],.007,'black',5)
    # 지붕 조명 막대
    o.rbox((0,1.835,.40),(.60,.022,.035),.010,'gloss')
    if q<2:
        for k in range(8):o.rbox((-.52+k*.1486,1.835,.436),(.060,.012,.004),.003,'drl',k=1)
    # 짐칸
    bx=.80;z0,z1=B+.09,-1.30;yf=.82
    for s in(1,-1):
        a,b=(s*wx(-1.22,bel(-1.22)),bel(-1.22),-1.22),(s*wx(B,bel(B)),bel(B),B);sheet([a,(s*bx,bel(-1.30),-1.22),(s*bx,bel(B),B),b],'black')
        P=[(s*bx,yf,z0),(s*bx,yf,z1),(s*bx,bel(z1),z1),(s*bx,bel(z0),z0)];sheet(P,'black',o,(-s,0,0))
        if q<2:o.rbox((s*(bx+.045),1.235,(z0+z1)/2),(.022,.014,.62),.008,'alu');o.tube([(s*.86,1.70,-1.00),(s*.875,1.50,-1.55),(s*.88,1.24,-2.25)],.035,'paint',4,.55)
    sheet([(-bx,yf,z0),(-bx,yf,z1),(bx,yf,z1),(bx,yf,z0)],'black');sheet([(-bx,yf,z1),(bx,yf,z1),(bx,bel(z1),z1),(-bx,bel(z1),z1)],'black',o,(0,0,-1));sheet([(-bx,yf,z0),(bx,yf,z0),(bx,bel(z0),z0),(-bx,bel(z0),z0)],'black',o,(0,0,1));sheet([(-bx,bel(z1),z1),(bx,bel(z1),z1),(bx,bel(-1.22),-1.22),(-bx,bel(-1.22),-1.22)],'black');sheet([(-bx,bel(z0),z0),(bx,bel(z0),z0),(bx,bel(B),B),(-bx,bel(B),B)],'paint')
    if q<2:
        for k in range(9):o.rbox((-bx+.12+k*(2*bx-.24)/8,yf+.008,(z0+z1)/2),(.022,.010,(z1-z0)/2-.02),.005,'black',k=1)
    # 뒷면
    bzf=lambda y:float(np.interp(y,[GC+.12,.60,bel(B)],[B+.10,B,B]));bw=lambda y:wx(bzf(y),y)
    def back(y0,y1,k0,k1,mat,dz=0):sheet([(k0*bw(y0),y0,bzf(y0)-dz),(k1*bw(y0),y0,bzf(y0)-dz),(k1*bw(y1),y1,bzf(y1)-dz),(k0*bw(y1),y1,bzf(y1)-dz)],mat,o,(0,0,-1))
    back(.60,crs(B),-1,1,'paint');back(crs(B),bel(B),-1,1,'paint');back(GC+.12,.60,-1,1,'black')
    for s in(1,-1):back(.70,1.14,s*.84,s*1,'tail',.004)
    if q<2:
        back(1.10,1.14,-.84,.84,'gloss',.004);o.rbox((0,1.12,B-.006),(.76,.008,.006),.003,'tail');o.rbox((0,.94,B-.004),(.16,.022,.008),.006,'black')
        for s in(1,-1):o.tube([(s*.80,.62,B-.001),(s*.80,1.19,B-.001)],.003,'black',4)
        o.rbox((0,.47,B+.0),(.70,.045,.05),.02,'alu')
    P=[(.25,.725,B-.013),(-.25,.725,B-.013),(-.25,.835,B-.013),(.25,.835,B-.013)];o.rbox((0,.78,B-.003),(.265,.066,.008),.004,'black',k=1);o.tri(P,(0,0,-1),'plate',[(0,0),(1,0),(1,1),(0,1)])
    # 바닥
    sheet([(-.86,GC+.04,B+.12),(.86,GC+.04,B+.12),(.86,GC+.04,F-.2),(-.86,GC+.04,F-.2)],'black',o,(0,-1,0))
    return O
