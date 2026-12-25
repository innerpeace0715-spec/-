import bpy
import sys,json,math,numpy as np
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
# 총기 모형: 옆모습 다각형을 두께로 뽑고(모서리 깎기 포함) 총열은 선반 가공처럼 돌려 깎는다. 단위 mm, z 앞, y 위, 오른쪽 -x
S=.001;pi=math.pi;sin,cos=math.sin,math.cos
def arc(cz,cy,r,a0,a1,n=8):return [(cz+r*cos(math.radians(a)),cy+r*sin(math.radians(a))) for a in np.linspace(a0,a1,n)]
def bez(a,b,c,d,n=8):
    a,b,c,d=[np.array(v,float) for v in(a,b,c,d)];return [tuple((1-t)**3*a+3*t*(1-t)**2*b+3*t*t*(1-t)*c+t**3*d) for t in np.linspace(0,1,n)]
def off(P,d):
    n=len(P);o=[]
    for i in range(n):
        a,b,c=P[i-1],P[i],P[(i+1)%n];u=b-a;v=c-b;u=u/(np.linalg.norm(u)+1e-9);v=v/(np.linalg.norm(v)+1e-9);n1=np.array([-u[1],u[0]]);n2=np.array([-v[1],v[0]]);k=1+n1@n2;m=(n1+n2)/max(k,.35);o.append(b+m*d)
    return np.array(o)
def clean(P):
    o=[]
    for p in P:
        p=np.array(p,float)
        if not o or np.linalg.norm(p-o[-1])>.05:o.append(p)
    if np.linalg.norm(o[0]-o[-1])<.05:o.pop()
    return np.array(o)
class G:
    def __init__(s):s.p=[];s.n=[];s.m=[];s.i=[]
    def f(s,P,N,mat):
        b=len(s.p)
        for k,p in enumerate(P):s.p.append((p[0]*S,p[1]*S,p[2]*S));s.n.append(tuple(N[k]) if hasattr(N[0],'__len__') else tuple(N));s.m.append(mat)
        for k in range(1,len(P)-1):s.i+=[b,b+k,b+k+1]
    def ex(s,P,w,mat,b=1.,x=0,k=1,cap=None,sm=32):
        """P: (z,y) 다각형"""
        P=clean(P);A=sum(P[i-1][0]*P[i][1]-P[i][0]*P[i-1][1] for i in range(len(P)));P=P if A>0 else P[::-1];n=len(P);h=w/2;b=min(b,h*.96)
        R=[(b*(1-sin(t)),h-b*(1-cos(t))) for t in np.linspace(pi/2,0,k+1)][::-1] if b>0 else [(0,h)] # (들임, x)
        R=[(b*(1-cos(t)),h-b*(1-sin(t))) for t in np.linspace(0,pi/2,k+1)] if b>0 else [(0,h)]
        L=[(d,-xx) for d,xx in R[::-1]]+[(d,xx) for d,xx in R]
        rings=[(off(P,d) if d else P,xx) for d,xx in L]
        E=np.roll(P,-1,0)-P;E/=np.linalg.norm(E,axis=1,keepdims=True)+1e-9;Ne=np.stack([E[:,1],-E[:,0]],1) # 바깥
        def vn(i,e):# 꼭짓점 i의 변 e 쪽 법선
            o=(e-1)%n if i==e else (e+1)%n
            if Ne[e]@Ne[o]>cos(math.radians(sm)):v=Ne[e]+Ne[o];return v/np.linalg.norm(v)
            return Ne[e]
        for r in range(len(rings)-1):
            (Q0,x0),(Q1,x1)=rings[r],rings[r+1];d0,d1=L[r][0],L[r+1][0];dx=x1-x0;sl=(d1-d0)
            def nx(j):# 고리 j의 x 기울기
                d,xx=L[j]
                if b<=0:return 0
                t=min(1,max(0,1-(d/b)))if b else 1;q=math.acos(max(-1,min(1,1-d/b)));return sin(q)*(1 if xx>0 else -1)
            for e in range(n):
                i,j=e,(e+1)%n;q=[]
                for (Q,xx,rr) in((Q0,x0,r),(Q1,x1,r+1)):
                    a=nx(rr) if k>1 else (0 if L[r][0]==L[r+1][0]==0 else .7071*(1 if x0+x1>0 else -1))
                    c=math.sqrt(max(0,1-a*a))
                    for vi in(i,j):v=vn(vi,e);q.append(((x+xx,Q[vi][1],Q[vi][0]),(a,v[1]*c,v[0]*c)))
                a0,a1,b0,b1=q;s.f([a0[0],b0[0],b1[0],a1[0]],[a0[1],b0[1],b1[1],a1[1]],mat)
        for sg in(1,-1):
            Q,xx=rings[-1 if sg>0 else 0]
            for t in tessellate_polygon([[Vector((q[0],q[1],0)) for q in Q]]):
                T=[Q[a] for a in t];ar=(T[1][0]-T[0][0])*(T[2][1]-T[0][1])-(T[2][0]-T[0][0])*(T[1][1]-T[0][1]);T=T if (ar>0)==(sg<0) else T[::-1]
                s.f([(x+xx,q[1],q[0]) for q in T],(sg,0,0),cap or mat)
    def bx(s,x,y,z,sx,sy,sz,mat,b=.5,rot=0):
        P=[(-sz/2,-sy/2),(sz/2,-sy/2),(sz/2,sy/2),(-sz/2,sy/2)];c,q=cos(math.radians(rot)),sin(math.radians(rot));s.ex([(z+a*c-d*q,y+a*q+d*c) for a,d in P],sx,mat,min(b,sy*.4,sz*.4),x)
    def lat(s,P,mat,y=0,x=0,n=18,sm=30,sy=1,z0=0):
        """z축으로 도는 선반. P: (z,r)"""
        for a in range(len(P)-1):
            (z,r),(z1,r1)=P[a],P[a+1]
            if abs(z-z1)<1e-6 and abs(r-r1)<1e-6:continue
            d=np.array([z1-z,r1-r],float);d/=np.linalg.norm(d);nz,nr=-d[1],d[0]
            def jn(o):
                if o<0 or o>len(P)-2:return(nz,nr)
                e=np.array([P[o+1][0]-P[o][0],P[o+1][1]-P[o][1]],float);l=np.linalg.norm(e)
                if l<1e-6:return(nz,nr)
                e/=l;m=(-e[1],e[0])
                if m[0]*nz+m[1]*nr>cos(math.radians(sm)):v=np.array([m[0]+nz,m[1]+nr]);v/=np.linalg.norm(v);return tuple(v)
                return(nz,nr)
            A,B=jn(a-1),jn(a+1)
            for k in range(n):
                t0,t1=2*pi*k/n,2*pi*(k+1)/n;q=lambda t,zz,rr:(x+rr*cos(t),y+rr*sin(t)*sy,z0+zz);w=lambda t,m:(m[1]*cos(t),m[1]*sin(t),m[0]);s.f([q(t0,z,r),q(t1,z,r),q(t1,z1,r1),q(t0,z1,r1)][::1],[w(t0,A),w(t1,A),w(t1,B),w(t0,B)],mat)
    def cx(s,z,y,r,w,mat,x=0,n=14,b=.4):s.ex([(z+r*cos(2*pi*k/n),y+r*sin(2*pi*k/n)) for k in range(n)],w,mat,b,x,sm=40)
    def scr(s,z,y,x,r=2.6,mat='steel'):s.cx(z,y,r,1.2,mat,x,10,.3);s.bx(x*1.004+math.copysign(.35,x),y,z,.8,r*.28,r*1.5,'black',0,35)
    def strap(s,P,w,t,mat,b=.6,x=0):
        P=np.array(P,float);T=np.gradient(P,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True)+1e-9;N=np.stack([-T[:,1],T[:,0]],1)*t/2;s.ex(list(map(tuple,P+N))+list(map(tuple,(P-N)[::-1])),w,mat,b,x,sm=40)
    def rail(s,z0,z1,y,mat='metal_k',w=21):
        s.bx(0,y+1.2,(z0+z1)/2,w*.72,2.6,z1-z0,mat,.3);n=max(1,int((z1-z0)/10));q=(z1-z0)/n
        for i in range(n):s.bx(0,y+3.9,z0+(i+.5)*q,w,2.9,q*.52,mat,.5)
    def srail(s,z0,z1,y,x,mat='metal_k'):
        n=max(1,int((z1-z0)/10));q=(z1-z0)/n;sg=1 if x>0 else -1;s.bx(x,y,(z0+z1)/2,2.6,14,z1-z0,mat,.3)
        for i in range(n):s.bx(x+sg*2.4,y,z0+(i+.5)*q,2.6,20,q*.52,mat,.5)
    def slots(s,z0,z1,n,y,x,h=5,l=.62,mat='black',rot=0):
        q=(z1-z0)/n
        for i in range(n):
            for sg in(1,-1):s.bx(sg*x,y,z0+(i+.5)*q,.6,h,q*l,mat,.2,rot)
    def bore(s,z,y,r,x=0):s.lat([(z+.05,r),(z-14,r*.96)],'black',y,x,14);s.lat([(z-14,r*.96),(z-14,.01)],'black',y,x,14)
    def mag(s,z,y,d,w,L,a0,cv,mat='metal_k',ribs=3,base=1,taper=1,n=9,bm=None):
        """탄창: 위 가운데 (z,y), 앞뒤 d, 두께 w, 길이 L, 기울기 a0(앞으로 +), 휨 cv(도)"""
        P=[(z,y)];A=[]
        for i in range(n):
            a=math.radians(-90+a0+cv*(i+.5)/n);A.append(a);P.append((P[-1][0]+cos(a)*L/n,P[-1][1]+sin(a)*L/n))
        P=np.array(P);T=np.gradient(P,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);N=np.stack([-T[:,1],T[:,0]],1);h=np.linspace(d/2,d/2*taper,n+1)[:,None];F,B=P+N*h,P-N*h
        s.ex([tuple(v) for v in F]+[tuple(v) for v in B[::-1]],w,mat,1.6,k=2)
        for r in range(ribs):
            t=(r+1)/(ribs+1)*2-1
            for sg in(1,-1):s.strap([tuple(v) for v in (P+N*h*t)[1:-1]],1.4,2.6,mat,.5,sg*(w/2+.2))
        if base:e=P[-1];q=math.degrees(math.atan2(T[-1][1],T[-1][0]))+90;s.bx(0,e[1],e[0],w+4,7,d*taper+7,bm or mat,1.4,q)
        return P[-1]
    def trig(s,z,y,mat='steel',L=22,guard=None,gm='metal_k',gw=9):
        s.ex([(z-3,y),(z+4,y)]+bez((z+4,y),(z+1.5,y-9),(z+2,y-15),(z+7,y-L),6)[1:]+[(z+4,y-L-1)]+bez((z+4,y-L-1),(z-2,y-15),(z-3.5,y-8),(z-3,y),6)[1:-1],5.5,mat,1.2,k=2)
        if guard:s.strap(guard,gw,2.6,gm,.8)
    def grip(s,z,y,L,a,mat='rubber',w=27,d0=44,d1=40,fl=0,tex=1):
        """권총 손잡이: 뒤로 a도 기울어짐"""
        c,q=cos(math.radians(a)),sin(math.radians(a));T=lambda u,v:(z+u*c-v*q*1.0,y-(u*0+v*c)-0) if 0 else (z+u-v*math.tan(math.radians(a)),y-v)
        fr=[T(d0/2,0),T(d0/2-3+fl,L*.12),T(d0/2-1.5,L*.26),T(d0/2-5+fl,L*.40),T(d0/2-2.5,L*.55),T(d0/2-5+fl,L*.70),T(d1/2,L*.86),T(d1/2+2,L)];bk=[T(-d1/2-3,L*1.03),T(-d1/2-2,L*.85),T(-d0/2-1,L*.55),T(-d0/2+3.5,L*.22),T(-d0/2-3,L*.05),T(-d0/2-5,0)]
        s.ex(fr+bk,w,mat,8.5,k=4,sm=60)
        if tex:
            for i in range(9):
                v=L*(.24+i*.065);b=T(-1.5,v)
                for sg in(1,-1):s.bx(sg*(w/2+.05),b[1],b[0],.7,1.7,d1*.56,'black' if mat!='black' else 'rubber',.2,-4)
    def pack(s,MN):
        K={};mp=[];p=[];n=[];m=[];I=[]
        for a in range(len(s.p)):
            k=(tuple(int(round(v*30000)) for v in s.p[a]),tuple(int(round(v*12)) for v in s.n[a]),s.m[a])
            if k not in K:K[k]=len(p);p.append(s.p[a]);n.append(s.n[a]);m.append(s.m[a])
            mp.append(K[k])
        for t in range(0,len(s.i),3):
            q=[mp[v] for v in s.i[t:t+3]]
            if len(set(q))==3:I+=q
        N=np.array(n,float);N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
        return {'p':[round(float(v),5) for q in p for v in q],'n':[int(round(float(v)*127)) for q in N for v in q],'m':[MN[x] for x in m],'u':[0.]*(2*len(p)),'i':I}
def brl(o,z0,z1,r,y,mat='metal_k',r1=None,bore=None,n=18):o.lat([(z0,0.01),(z0,r),(z1,r1 or r),(z1,(bore or 4))],mat,y,n=n);o.bore(z1,y,bore or 4)
def cage(o,z,y,r=11,L=42,mat='metal_k',b=4):
    o.lat([(z-L,r*.8),(z-L+3,r),(z-4,r),(z-1,r*.88),(z,r*.8),(z,b)],mat,y);o.bore(z,y,b)
    for i in range(5):
        t=pi*(.02+i*.24);o.ex([(z-L*.62,y+sin(t)*r-1.6),(z-9,y+sin(t)*r-1.6),(z-9,y+sin(t)*r+1.6),(z-L*.62,y+sin(t)*r+1.6)],1.6,'black',.2,cos(t)*r)
def brake(o,z,y,L=60,r=14,mat='metal_k',b=6,n=3):
    o.lat([(z-L,r*.7),(z-L+5,r),(z-L+12,r)],mat,y);o.bx(0,y,z-L/2+5,r*2.5,r*1.7,L-14,mat,2.5);o.bore(z-1.5,y,b)
    for i in range(n):
        for sg in(1,-1):o.bx(sg*r*1.26,y,z-L+22+i*(L-22)/n,1,r*1.1,(L-22)/n*.55,'black',.3)
    o.lat([(z-3,b+4),(z-1,b+4),(z-1,b)],mat,y)
def scope(o,z0,z1,y,r=13,ro=20,re=18,mat='black',mt=((.32,.66)),top=None):
    L=z1-z0;o.lat([(z0,re*.82),(z0,re),(z0+L*.16,re),(z0+L*.24,r),(z1-L*.34,r),(z1-L*.20,ro),(z1,ro),(z1,ro*.86)],mat,y,n=26);o.lat([(z1-3,ro*.86),(z1-3,.01)],'lens',y,n=26);o.lat([(z0+3,.01),(z0+3,re*.82)][::1],'lens',y,n=22);o.lat([(z1,ro*.86),(z1-3,ro*.86)],'black',y,n=26);o.lat([(z0+3,re*.82),(z0,re*.82)],'black',y,n=22)
    zc=z0+L*.46;o.bx(0,y,zc,r*2.25,r*2.25,24,mat,4)
    for ang in(0,1,2):
        if ang==0:
            for k in range(3):o.ex([(zc-9+k,y+r+k*4.5),(zc+9-k,y+r+k*4.5),(zc+9-k,y+r+4.5+k*4.5),(zc-9+k,y+r+4.5+k*4.5)],18-2*k,mat,3,k=2)
        else:o.cx(zc,y,8.5,13,mat,(r+6)*(1 if ang==1 else -1),16,1.4)
    for i in range(12):
        t=2*pi*i/12;o.bx(cos(t)*re,y+sin(t)*re,z0+L*.09,1.6,1.6,L*.09,'metal_k',.2)
    for m in mt:
        z=z0+L*m;o.lat([(z-9,r+.1),(z-9,r+3.4),(z+9,r+3.4),(z+9,r+.1)],'metal_k',y,n=22)
        if top is not None:o.bx(0,(y-r+top)/2,z,20,max(2,y-r-top+4),17,'metal_k',1.2)
        for sg in(1,-1):o.cx(z,y-1,3.2,3,'steel',sg*(r+4),8,.4)
def rear_ap(o,z,y,h=16,mat='metal_k'):
    o.bx(0,y+4,z,17,8,14,mat,1);o.lat([(z-2.5,3.0),(z-2.5,8),(z+2.5,8),(z+2.5,3.0),(z-2.5,3.0)],mat,y+h-1,n=16);o.cx(z,y+7,4,24,mat,0,12)
def post(o,z,y0,y1,mat='metal_k',ears=1,w=15,ring=0):
    o.ex([(z-9,y0),(z+9,y0),(z+5,y1-9),(z-5,y1-9)],w*.8,mat,1.4);o.lat([(-1,0)],mat);o.bx(0,y1-4,z,2.2,10,2.2,mat,.3)
    if ears:
        for sg in(1,-1):o.ex([(z-6,y1-11),(z+6,y1-11),(z+5,y1+2),(z-4,y1+2)],2,mat,.5,sg*w*.42)
    if ring:o.lat([(z-5,8.4),(z-5,10.2),(z+5,10.2),(z+5,8.4),(z-5,8.4)],mat,y1-2,n=20)
def port(o,z0,z1,y0,y1,x,mat='steel'):o.bx(-x,(y0+y1)/2,(z0+z1)/2,1.2,y1-y0,z1-z0,'black',.3);o.bx(-x-.3,(y0+y1)/2+1,(z0+z1)/2-(z1-z0)*.06,1.2,(y1-y0)*.62,(z1-z0)*.78,mat,.3)
# ───────── 권총
def pistol(L=155,h=26,fr='black',sl='metal_k',gp='black',rail=1,ham=1,open_=0,ang=17,gl=96,gw=30,saf=1,y=28,comp=0,beav=8,bar=6.6,gpm=None,rd=1,front=1,trg='steel',sqg=1):
    o=G();yb,yt=y-13,y-13+h;b=-44
    if open_:
        o.ex([(b,yb),(28,yb),(28,yt),(b+3,yt),(b,yt-6)],26,sl,2.2,k=2);o.ex([(28,yb),(L-24,yb),(L-24,y+1),(28,y+1)],25,sl,1.6);o.ex([(L-26,yb),(L-1,yb),(L,yb+3),(L,yt-3),(L-3,yt),(L-26,yt)],25,sl,2,k=2);o.lat([(26,bar+1.8),(L-20,bar+1.8)],'metal_k',y+2,n=20)
    else:o.ex([(b,yb),(L-1,yb),(L,yb+2),(L,yt-3),(L-3,yt),(b+3,yt),(b,yt-5)],25.5,sl,2.6,k=2);o.bx(0,yt-5,41,18,11.6,32,'steel',1);o.bx(-12.4,yt-8,41,1.4,11,32,'steel',.5)
    for sg in(1,-1):
        for i in range(8):o.bx(sg*12.85,(yb+yt)/2,b+8+i*4.1,.8,h*.74,1.7,'black',.2,0 if sqg else -14)
        if front:
            for i in range(5):o.bx(sg*12.85,(yb+yt)/2,L-34+i*4.1,.8,h*.6,1.6,'black',.2)
        o.bx(sg*12.8,yb+4,66,.5,1.2,L-90,'black',.1)
    o.lat([(L-6,bar+1.5),(L+(26 if comp else 1.6),bar+1.5),(L+(26 if comp else 1.6),bar-1.8)],'steel',y,n=20);o.bore(L+(26 if comp else 1.4),y,bar-1.8)
    if rd:o.lat([(L-4,4.6),(L+.8,4.6),(L+.8,1.6),(L-3,1.6)],'metal_k',y-10.5,n=14)
    # 틀
    o.ex([(b-beav-4,yb+1),(L-16,yb+1),(L-16,yb-9),(70,yb-11),(66,yb-13),(22,yb-13),(14,yb-20),(-34,yb-20),(-44,yb-8),(b-beav-8,yb-5)],24.5,fr,2.2,k=2)
    if rail:
        for i in range(3):o.bx(0,yb-10,82+i*10,22,2.4,5,fr,.5)
        o.bx(0,yb-8,(80+L-20)/2,20,4,L-100,fr,.8)
    t=math.tan(math.radians(ang*.66));Y=yb-16;F=lambda z,v:(z-v*t,Y-v)
    o.ex([F(17,0),F(15,14),F(15.5,30),F(14,46),F(14.5,64),F(14,gl-12),F(17,gl-4),F(16,gl),F(-37,gl+3),F(-38,gl-8),F(-36,gl*.55),F(-31,gl*.26),F(-36,2),F(-40,-8),F(-20,-8)],gw-3,fr,7,k=4,sm=60)
    pm=gpm or gp;P=[F(9,12),F(9.5,gl*.5),F(9,gl-10),F(-30,gl-7),F(-30,gl*.55),F(-26,gl*.27),F(-28,10)];o.ex(P,gw,pm,2.4,k=2,sm=50)
    for i in range(8):
        v=20+i*(gl-38)/8;c=F(-10,v)
        for sg in(1,-1):o.bx(sg*(gw/2+.05),c[1],c[0],.6,1.6,29,'black' if pm!='black' else 'rubber',.15,-ang*.25)
    for sg in(1,-1):c=F(-9,gl*.5);o.scr(c[0],c[1],sg*(gw/2+.5),3.2)
    c=F(-11,gl+3);o.bx(0,c[1],c[0],gw-4,7,52,'black',2,3)
    G_=[F(15,3),F(14,8)];o.trig(34,yb-11,trg,21,[(66,yb-10)]+bez((67,yb-14),(68,yb-36),(62,yb-40),(48,yb-40),7)+bez((46,yb-40),(30,yb-40),(24,yb-36),(17-10*t,yb-30),6),fr,10)
    o.ex([(12,yb-4),(38,yb-4),(38,yb-8),(20,yb-10),(12,yb-10)],27.5,'metal_k',1);o.cx(56,yb-6,3,26.5,'metal_k',0,12)
    if saf:
        for sg in(1,-1):o.ex([(-40,yb+2),(-22,yb+1),(-20,yb-3),(-30,yb-4),(-41,yb-2)],2.6,'metal_k',.6,sg*13.4)
    if ham:o.ex([(b+2,yt-12),(b+2,yb+4),(b-6,yb+3),(b-8,yt-10),(b-17,yt-3),(b-15,yt+1),(b-6,yt-2)],7,'metal_k',1.6,k=2)
    o.ex([(L-20,yt),(L-9,yt),(L-10,yt+5.5),(L-15,yt+5.5)],3.6,'black',.5);o.bx(0,yt+3.4,L-20.6,2,2,.6,'white',0)
    for sg in(1,-1):o.ex([(b+6,yt),(b+20,yt),(b+17,yt+6),(b+8,yt+6)],6.2,'black',.6,sg*5.4);o.bx(sg*5.4,yt+3.6,b+7,2,2,.8,'white',0)
    o.ex([(b+6,yt),(b+20,yt),(b+18,yt+2),(b+8,yt+2)],16,'black',.4);return o
def deagle():
    o=G();y=30;L=200
    o.ex([(-46,14),(108,14),(108,42),(-40,46),(-46,40)],31,'metal_k',3,k=2);o.ex([(106,10),(L,10),(L,40),(L-4,44),(106,44)],24,'metal_k',6,k=3);o.ex([(40,44),(L-3,44),(L-6,51),(44,51)],13,'metal_k',1.2);
    for i in range(12):o.bx(0,51.5,52+i*11,13.6,1.8,5,'black',.3)
    for sg in(1,-1):
        for i in range(9):o.bx(sg*15.7,30,-38+i*4.4,.8,22,1.8,'black',.2)
        o.bx(sg*12.1,16,152,.8,2,80,'black',.2)
    o.bore(L+.2,y,7.2);o.lat([(L-1,8.6),(L+.3,8.6),(L+.3,7.2)],'steel',y,n=20);port(o,20,62,30,45,15.6)
    o.ex([(-60,12),(L-52,13),(L-52,4),(84,1),(20,1),(12,-6),(-36,-6),(-46,4),(-62,6)],27,'metal_k',2.4,k=2);t=.24;F=lambda z,v:(z-v*t,-3-v)
    o.ex([F(19,0),F(16,16),F(18,40),F(16,70),F(18,100),F(-40,104),F(-40,70),F(-34,24),F(-42,0),F(-30,-9)],33,'black',8,k=4,sm=60);o.bx(0,-109,-33,28,8,56,'metal_k',2,3)
    for i in range(9):
        c=F(-11,18+i*8.4)
        for sg in(1,-1):o.bx(sg*16.6,c[1],c[0],.7,1.8,34,'rubber',.2,-4)
    o.trig(38,2,'steel',22,bez((74,3),(78,-22),(70,-27),(52,-27),7)+bez((50,-27),(30,-27),(22,-22),(14,-16),6),'metal_k',11);o.ex([(-44,34),(-44,18),(-52,18),(-56,32),(-66,40),(-62,45),(-52,41)],8,'metal_k',1.6,k=2)
    for sg in(1,-1):o.ex([(-40,38),(-18,38),(-16,32),(-38,31)],3,'metal_k',.8,sg*16.5);o.ex([(-40,46),(-26,46),(-28,53),(-38,53)],6,'black',.6,sg*6)
    o.ex([(L-16,51),(L-4,51),(L-8,58),(L-13,58)],4,'black',.6);return o
def revolver(L=185,by=41,m='steel',gm='wood_d',six=1,rib=1,lug=1,R=21,vent=1):
    o=G();cz=14;cl=42;cy=by-15
    o.ex([(-12,by+4),(40,by+4),(64,by+5),(64,by+13),(-8,by+13),(-22,by+6),(-24,by-2),(-12,by-2)],15,m,2,k=2);o.ex([(38,by+6),(62,by+6),(62,by-32),(52,by-36),(38,by-34)],17,m,2,k=2);o.ex([(-14,by+6),(-9,by+6),(-9,by-34),(-34,by-40),(-40,by-24),(-28,by-6)],17,m,2,k=2);o.ex([(-24,by-34),(58,by-31),(54,by-41),(20,by-43),(-20,by-48),(-38,by-52),(-42,by-32)],16,m,2,k=2)
    n=48;Z=[(-8.5,0,0),(-8.5,1,0),(-6,1,0),(6,1,0),(14,1,1),(31,1,1),(34,.95,1),(34,0,0)];Gz=[]
    for k in range(n):
        t=2*pi*k/n;a=(k*(6 if six else 7)/n)%1;fl=max(0,cos((a-.5)*2*pi))**1.2*4.6;Gz.append([((R*q-(fl if e else 0))*cos(t) if q else 0,cy+((R*q-(fl if e else 0))*sin(t) if q else 0),cz+z) for z,q,e in Z])
    P=np.array(Gz)
    for k in range(n):
        A,B=P[k],P[(k+1)%n]
        for j in range(len(Z)-1):
            q=[A[j],B[j],B[j+1],A[j+1]];N=np.cross(q[2]-q[0],q[3]-q[1])
            l=np.linalg.norm(N)
            if l>1e-6:o.f(q,tuple(N/l),m)
    for i in range(6):t=2*pi*(i+.0)/6;o.lat([(cz+34.2,5.6),(cz+34.2,.01)][::-1],'black',cy+13*sin(t),13*cos(t),10)
    o.lat([(60,11),(L-3,9.4),(L,8.6),(L,5)],m,by,n=20);o.bore(L,by,5)
    if lug:o.ex([(60,by-5),(L-(0 if lug>1 else 60),by-5),(L-(3 if lug>1 else 66),by-17),(64,by-17)],12,m,4,k=3)
    o.lat([(60,3.2),(L-70,3.2),(L-68,4),(L-60,4),(L-59,.01)],'steel',by-13,n=10)
    if rib:
        o.ex([(60,by+8),(L-2,by+8),(L-2,by+15),(60,by+15)],7,m,.8)
        if vent:
            for i in range(4):o.bx(0,by+10.2,78+i*(L-90)/4,7.6,3.4,(L-90)/4*.6,'black',.6)
    o.ex([(L-22,by+15),(L-5,by+15),(L-8,by+23),(L-12,by+23)],3.4,'black',.5);o.bx(0,by+20,L-12.6,3.6,5,1.2,'orange',.2)
    for sg in(1,-1):o.ex([(-18,by+13),(-4,by+13),(-6,by+18),(-16,by+18)],5,'black',.5,sg*4.6)
    o.ex([(-14,by+3),(-14,by-12),(-24,by-12),(-27,by+2),(-40,by+9),(-38,by+14),(-24,by+9)],7.5,m,1.6,k=2)
    Y=by-38;fr=bez((-14,Y-6),(-4,Y-16),(-18,Y-24),(-18,Y-38),6)+bez((-18,Y-40),(-18,Y-60),(-24,Y-74),(-22,Y-90),6);bk=bez((-64,Y-92),(-66,Y-70),(-46,Y-50),(-42,Y-34),7)+bez((-42,Y-30),(-38,Y-18),(-46,Y-4),(-38,Y+12),5)
    o.ex(fr+bk,30,gm,8,k=4,sm=60);o.cx(-33,Y-44,4,31.4,'steel',0,12);o.trig(12,by-41,'steel',20,bez((50,by-38),(54,by-64),(42,by-70),(24,by-68),7)+bez((22,by-68),(4,by-68),(-6,by-62),(-12,by-52),6),m,9);o.cx(-22,by-14,5,20,m,3,12);return o
# ───────── AR 계열
def ar(L=600,by=50,hg='quad',hz=(120,300),col='metal_k',stk='m4',mz='cage',mag=('st',30),fs=1,top='rail',cy=1,gr='black',upper=None,rd=0,r=8.5,sup=0,magm='metal_k'):
    o=G();u=upper or col;T=by+32
    o.ex([(-88,by-6),(100,by-6),(112,by-2),(118,by+8),(118,by+17),(108,by+26),(-84,by+26),(-96,by+20),(-98,by+4)],33,u,4,k=3);o.ex([(-70,by+22),(116,by+22),(112,by+T-by-2),(-74,by+T-by-2)],20,u,2)
    # 아랫몸
    o.ex([(-96,by-4),(100,by-4),(104,by-12),(104,by-58),(100,by-62),(44,by-62),(36,by-52),(24,by-36),(-22,by-36),(-34,by-40),(-60,by-30),(-84,by-24),(-98,by-18)],27,col,2.6,k=2);o.ex([(48,by-14),(101,by-14),(101,by-60),(48,by-60)],30.5,col,2,k=2)
    port(o,12,72,by+2,by+18,16.6);o.ex([(10,by+1),(74,by+1),(74,by-7),(10,by-7)],2.2,u,.6,-17.2);o.ex([(-6,by+18),(4,by+14),(8,by+4),(-8,by+4)],8,u,2,-19);o.lat([(-36,5.2),(-30,6.6),(-14,6.6),(-10,4)],u,by+8,-19,12)
    o.cx(58,by-24,4,34,'steel',0,12);o.cx(58,by-24,6.4,2,col,-15.6,14)
    for z in(96,-62):o.cx(z,by-10,3.8,31,'steel',0,12)
    o.cx(-34,by-20,5,30,'metal_k',0,12);o.ex([(-40,by-18),(-16,by-15),(-15,by-19),(-34,by-25)],2.6,'metal_k',.6,15.4);o.ex([(34,by-10),(42,by-10),(40,by-34),(32,by-34)],3,'metal_k',.8,15)
    o.ex([(-104,by+20),(-84,by+20),(-84,by+27),(-104,by+27)],30,'metal_k',1.6);o.grip(-26,by-38,98,24,gr,28,42,42)
    o.trig(10,by-36,'steel',21,[(46,by-60),(30,by-66),(-6,by-64),(-16,by-56),(-18,by-44)],col,10)
    if mag[0]=='st':o.mag(74,by-52,58,22.5,150 if mag[1]>=30 else 96,3,17,magm,3)
    elif mag[0]=='pm':o.mag(74,by-52,58,25,145,3,16,'black',4)
    elif mag[0]=='box':o.mag(74,by-54,74,26,118,2,6,'metal_k',3)
    if top=='rail':o.rail(-74,116,T-2,'metal_k')
    if top=='carry':
        o.ex([(-86,T-2),(60,T-2),(60,T+4),(40,T+10),(22,T+26),(-60,T+30),(-86,T+22)],11,u,2,k=2);o.ex([(-52,T+4),(28,T+4),(16,T+18),(-50,T+20)],11.6,'black',1);o.ex([(-86,T+20),(-58,T+20),(-58,T+38),(-82,T+38)],16,u,2);o.cx(-74,T+28,8,26,u,0,16)
        for sg in(1,-1):o.ex([(-84,T+36),(-62,T+36),(-66,T+44),(-82,T+44)],3,u,.6,sg*7)
    hz0,hz1=hz
    if hg=='quad':
        o.ex([(118,by-20),(hz1,by-20),(hz1,by+22),(118,by+22)],38,'metal_k',5,k=2);o.rail(118,hz1,by+T-by-4 if 0 else by+21,'metal_k')
        for sg in(1,-1):o.srail(122,hz1-2,by,sg*20)
        n=int((hz1-120)/10)
        for i in range(n):o.bx(0,by-24,125+i*10,21,4,5.2,'metal_k',.5)
        for sg in(1,-1):o.slots(124,hz1-6,6,by+15,18.4 if 0 else 19.2,4,.6)
    elif hg=='m4':
        P=[(118,14)];n=9
        for i in range(n):z=122+i*(hz1-130)/n;P+=[(z,24),(z+(hz1-130)/n*.62,24),(z+(hz1-130)/n*.66,22),(z+(hz1-130)/n*.98,22)]
        P+=[(hz1-6,24),(hz1,22),(hz1,8)];o.lat(P,'black',by,n=22,sy=1.12);o.lat([(112,21),(120,29),(122,29),(122,20)],'metal_k',by,n=22)
        for sg in(1,-1):o.slots(130,hz1-14,6,by+20,13,4,.4)
    elif hg=='m16':
        P=[(118,14)];n=14
        for i in range(n):z=122+i*(hz1-130)/n;P+=[(z,25-i*.25),(z+(hz1-130)/n*.62,25-i*.25),(z+(hz1-130)/n*.66,23-i*.25),(z+(hz1-130)/n*.98,23-i*.25)]
        P+=[(hz1-6,21),(hz1,20),(hz1,8)];o.lat(P,'black',by,n=22,sy=1.08);o.lat([(112,21),(120,29),(122,29),(122,20)],'metal_k',by,n=22)
    elif hg=='slim':
        o.ex([(118,by-18),(hz1,by-18),(hz1,by+22),(118,by+22)],33,col,9,k=4);o.rail(118,hz1,by+20,'metal_k')
        for sg in(1,-1):o.slots(126,hz1-6,max(3,int((hz1-126)/46)),by+1,16.6,6.5,.78);o.slots(126,hz1-6,max(3,int((hz1-126)/46)),by-10,14.6,4,.7)
    ze=L-(40 if mz=='cage' else 58 if mz=='brk' else 0)
    if sup:o.lat([(hz1-90,8),(L-6,8)],'metal_k',by);o.lat([(hz1-4,14),(hz1,19),(L-3,19),(L,16.5),(L,5)],'metal_k',by,n=26);o.bore(L,by,5);[o.lat([(z,19.1),(z+.1,20),(z+2,20),(z+2.1,19.1)],'black',by,n=26) for z in np.linspace(hz1+20,L-20,5)]
    else:o.lat([(hz1-20,9.6),(hz1+44,9.6),(hz1+46,r),(ze,r-.6)],'metal_k',by,n=20)
    if mz=='cage':cage(o,L,by,10.8)
    if mz=='brk':brake(o,L,by,58,11,b=5)
    if fs==1:
        z=hz1+18;o.ex([(z-16,by-10),(z+16,by-10),(z+16,by+9),(z+5,by+44),(z-4,by+44),(z-16,by+9)],11,'metal_k',1.4);o.ex([(z-7,by+13),(z+7,by+13),(z+1,by+36),(z-1,by+36)],11.6,'black',.6);post(o,z+1,by+38,by+56,ears=1,w=13);o.cx(z-8,by-10,5,8,'metal_k',0,12);o.strap([(z-6,by-14),(z+6,by-16),(z+14,by-20)],3,2,'steel')
    if fs==2:o.bx(0,by+30,hz1-14,14,12,12,'metal_k',1);o.ex([(hz1-18,by+34),(hz1-10,by+34),(hz1-12,by+52),(hz1-16,by+52)],3,'metal_k',.6);[o.ex([(hz1-20,by+34),(hz1-8,by+34),(hz1-10,by+50),(hz1-18,by+50)],2,'metal_k',.5,sg*6) for sg in(1,-1)]
    if top=='rail' and fs:rear_ap(o,-58,T+3,22)
    # 개머리
    if stk=='m4':
        o.lat([(-98,14.4),(-104,17),(-112,17),(-114,14.6),(-250,14.6),(-252,12)],'metal_k',by+4,n=22);z=-334
        o.ex([(z+148,by+23),(z+18,by+24),(z+4,by+20),(z,by+10),(z,by-70),(z+8,by-76),(z+22,by-70),(z+60,by-30),(z+92,by-14),(z+150,by-16)],36,'black',6,k=3)
        for sg in(1,-1):o.ex([(z+34,by+2),(z+96,by+2),(z+70,by-12),(z+30,by-44)],1,'metal_k',.3,sg*18.2);o.bx(sg*18,by+14,z+80,1,3,110,'metal_k',.3)
        o.bx(0,by-26,z-1,30,86,8,'rubber',3);o.ex([(z+96,by-16),(z+140,by-18),(z+132,by-26),(z+100,by-26)],14,'metal_k',2)
    if stk=='m16':
        z=-392;o.ex([(-98,by+22),(z+10,by+24),(z,by+18),(z,by-88),(z+6,by-94),(z+18,by-92),(-190,by-34),(-104,by-20)],38,'black',9,k=4);o.bx(0,by-34,z-2,32,112,7,'metal_k',2.5)
        for i in range(10):o.bx(0,by-34+(i-4.5)*10,z-5.8,28,2,1,'black',.2)
        o.cx(z+70,by-66,4,10,'steel',0,10)
    if stk=='hb':
        o.lat([(-98,14.4),(-104,16),(-112,16),(-114,13),(-180,13)],'metal_k',by+4,n=20)
        for sg in(1,-1):o.strap([(-110,by+4),(-364,by+4)],5,8,'metal_k',1,sg*17)
        o.ex([(-352,by+16),(-368,by+14),(-372,by-66),(-360,by-70),(-352,by-20)],34,'black',4,k=2)
    if stk=='scar':
        z=-372;o.ex([(-98,by+26),(z+60,by+30),(z+20,by+26),(z+4,by+20),(z,by-68),(z+16,by-74),(z+34,by-60),(z+80,by-34),(-150,by-22),(-98,by-14)],37,col,6,k=3);o.ex([(z+40,by+34),(-140,by+34),(-130,by+22),(z+46,by+22)],30,col,5,k=3);o.bx(0,by-24,z-3,31,92,9,'rubber',3);[o.ex([(z+60,by+8),(-160,by+8),(-160,by-8),(z+70,by-18)],1,'black',.3,sg*18.7) for sg in(1,-1)]
    if stk=='fold':
        for sg in(1,-1):o.strap([(-96,by+6),(-150,by+4),(-352,by-2)],6,9,'metal_k',1.4,sg*11)
        o.ex([(-346,by+14),(-366,by+12),(-368,by-78),(-354,by-80),(-342,by-30)],33,'black',4,k=2)
    if stk=='wire':
        for sg in(1,-1):o.strap([(-90,by+8),(-372,by+4)],6,6,'metal_k',2.4,sg*16)
        o.strap([(-372,by+8),(-376,by-20),(-368,by-74)],36,7,'metal_k',2.4)
    return o
# ───────── AK 계열
def ak(L=655,by=50,wood='wood',stk='wood',mg='ak',mat='metal_k',cover='metal_k',hg=1,mzl='slant',mm='metal_k',rl=0,gas=1,svd=0,brk74=0,gl=0,drum=0,r=8.2,sup=0):
    o=G();T=by+31;z1=150
    o.ex([(-118,by-4),(-118,by-30),(-100,by-36),(30,by-36),(36,by-40),(92,by-40),(z1,by-26),(z1,by+4),(-104,by+4)],31,mat,1.8,k=2);o.ex([(-112,by+3),(118,by+3),(118,T-8),(112,T),(-92,T),(-108,by+22)],30,cover,8,k=4)
    for i in range(6):o.bx(0,T-1.6,-70+i*30,22,3.4,5,cover,1)
    for sg in(1,-1):
        for z,y in((-104,-12),(-88,-28),(26,-30),(100,-30),(118,-20),(138,-14),(138,-1)):o.cx(z,by+y,3.1,1.6,'steel',sg*15.8,10,.5)
        o.bx(sg*15.7,by-12,62,.8,14,40,'black',1)
    o.ex([(-52,by+1),(36,by+4),(44,by-1),(40,by-8),(-30,by-12),(-46,by-10)],2.8,'metal_k',.7,-17.2);o.cx(-40,by-5,6,4,'metal_k',-17.5,14)
    port(o,38,112,by+6,by+20,15.2,'steel');o.lat([(0,5.4),(24,5.4),(28,4)],'steel',0,0,12,z0=0) if 0 else o.cx(98,by+13,5.2,28,'metal_k',-28,14,1.4)
    # 가늠자 틀, 가스관
    o.ex([(116,by-8),(178,by-8),(178,by+22),(160,by+34),(140,by+40),(116,by+38)],26,mat,2.4,k=2);o.ex([(120,by+38),(176,by+34),(176,by+38),(122,by+44)],9,'metal_k',.8);[o.bx(sg*4.2,by+50,124,4,12,4,'metal_k',.4) for sg in(1,-1)]
    hz=330 if not svd else 410
    if gas:o.lat([(174,8),(hz+40,8),(hz+42,11),(hz+78,11),(hz+80,6)],'metal_k',by+24,n=16)
    if hg==1:
        o.ex([(176,by-22),(200,by-26),(hz-30,by-24),(hz,by-18),(hz,by+6),(176,by+6)],39,wood,9,k=4);o.ex([(180,by+13),(hz-4,by+13),(hz-4,by+32),(hz-20,by+36),(196,by+36),(180,by+32)],30,wood,8,k=4)
        for sg in(1,-1):o.slots(206,hz-40,3 if not svd else 5,by+10,15.8,5,.6);o.bx(sg*19.6,by-6,(200+hz)/2,.7,2.4,hz-230,'black',.4)
        for z in(178,hz+3):o.ex([(z-4,by-23),(z+5,by-23),(z+5,by+10),(z-4,by+10)],33,'metal_k',3,k=2)
    if hg==2:
        o.ex([(176,by-26),(hz,by-24),(hz,by+34),(176,by+36)],38,'metal_k',6,k=2);o.rail(182,hz-2,by+35);[o.srail(182,hz-2,by+2,sg*19.5) for sg in(1,-1)];[o.bx(0,by-28,186+i*10,21,4,5.2,'metal_k',.5) for i in range(int((hz-186)/10))]
    # 총열
    z=hz+60;o.ex([(z-16,by-10),(z+14,by-10),(z+18,by+10),(z+4,by+34),(z-14,by+34)],19,'metal_k',2.4,k=2)
    ze=L-(24 if mzl=='slant' else 78 if mzl=='74' else 40)
    if sup:o.ex([(150,by-24),(300,by-22),(306,by-10),(306,by+26),(296,by+32),(150,by+32)],38,'black',9,k=4);[o.bx(sg*19.2,by-2,176+i*22,.8,16,10,'metal_k',.5) for i in range(6) for sg in(1,-1)];o.lat([(300,14),(304,20),(L-4,20),(L,17),(L,6)],'metal_k',by,n=26);o.bore(L,by,6);[o.lat([(zz,20),(zz+.1,20.9),(zz+2.5,20.9),(zz+2.6,20)],'black',by,n=26) for zz in np.linspace(330,L-24,7)]
    else:
        o.lat([(hz if hg else 150,10),(hz+4,r),(ze,r-.5)],'metal_k',by,n=18)
        fz=ze-26 if not svd else ze-60;o.ex([(fz-14,by-9),(fz+14,by-9),(fz+12,by+10),(fz+7,by+36),(fz-7,by+36),(fz-12,by+10)],14,'metal_k',2);o.ex([(fz-5,by+13),(fz+5,by+13),(fz+3,by+30),(fz-3,by+30)],14.6,'black',.5);post(o,fz,by+32,by+56,ears=1,w=17)
        o.lat([(hz,2.8),(ze-6,2.8),(ze-4,4),(ze,4),(ze+1,.01)],'steel',by-13,n=8)
        if mzl=='slant':o.lat([(ze-2,11),(L-10,11),(L,8.5),(L,5)],'metal_k',by,n=16);o.bore(L,by,5)
        if mzl=='74':
            o.lat([(ze,10.5),(ze+8,12.5),(ze+52,12.5),(ze+54,14.5),(L-2,14.5),(L,13),(L,5)],'metal_k',by,n=22);o.bore(L,by,5)
            for sg in(1,-1):o.bx(sg*13.6,by,ze+66,3,15,11,'black',.6);o.bx(sg*9,by+8,ze+34,2,4,5,'black',.4)
        if mzl=='svd':cage(o,L,by,11,66)
        if mzl=='cage':cage(o,L,by,11,40)
    # 탄창
    if mg=='ak':o.mag(70,by-30,64,26,168,10,46,mm,2,bm=mm);[o.strap([(48,by-60),(60,by-110),(92,by-160)],1.6,3,mm,.4,sg*13.6) for sg in(1,-1)]
    if mg=='74':o.mag(72,by-30,60,25,172,8,34,mm,3)
    if mg=='val':o.mag(72,by-30,62,25,104,6,20,mm,2)
    if mg=='svd':o.mag(72,by-30,76,27,86,6,10,mm,3)
    if drum:o.mag(70,by-30,60,27,40,4,2,mm,0,0);o.lat([(-26,30),(-26,57),(-22,60),(22,60),(26,57),(26,30),(26,.01)],mm,0) if 0 else None;o.cx(80,by-100,60,52,'metal_k',0,34,5);o.cx(80,by-100,40,56,'black',0,26,3);o.cx(80,by-100,10,60,'steel',0,16,2);[o.bx(0,by-100+sin(a)*60,80+cos(a)*60,54,4,4,'metal_k',.8,math.degrees(a)) for a in np.linspace(0,2*pi,18,endpoint=False)]
    gm='black' if wood=='black' else ('wood_d' if wood=='wood' else wood)
    if not svd:o.grip(-24,by-36,92,21,gm,27,38,36)
    o.trig(16,by-37,'steel',20,[(48,by-42),(47,by-66),(36,by-71),(-2,by-70),(-10,by-56),(-10,by-42)],'metal_k',11)
    # 개머리
    if stk in('wood','poly'):
        q=wood if stk=='wood' else 'black';o.ex([(-112,by-2),(-140,by-4),(-250,by-14),(-376,by-20),(-388,by-28),(-392,by-104),(-384,by-110),(-370,by-108),(-250,by-62),(-150,by-38),(-112,by-34)],36,q,10,k=5,sm=50);o.ex([(-386,by-20),(-393,by-24),(-396,by-106),(-388,by-111)],34,'metal_k',2)
        for sg in(1,-1):o.bx(sg*18,by-52,-270,.8,3,120,'black',.4,14) if stk=='poly' else o.cx(-330,by-66,5,1.4,'steel',sg*18,12)
    if stk=='thumb':
        o.ex([(-112,by),(-150,by-4),(-260,by-6),(-372,by-10),(-384,by-20),(-388,by-98),(-378,by-104),(-330,by-100),(-322,by-40),(-160,by-34),(-150,by-40),(-150,by-66),(-112,by-34)],34,wood,9,k=4);o.ex([(-112,by-32),(-84,by-34),(-62,by-34),(-64,by-60),(-84,by-128),(-104,by-136),(-126,by-132),(-134,by-122),(-120,by-80)],30,wood,9,k=4);o.ex([(-128,by-120),(-126,by-104),(-250,by-76),(-332,by-84),(-332,by-102),(-250,by-94)],28,wood,7,k=3);o.ex([(-230,by-6),(-330,by-10),(-326,by+10),(-240,by+12)],26,'black',6,k=3)
    if stk=='skel':
        o.strap([(-112,by-6),(-376,by-12)],18,12,'metal_k',3);o.strap([(-118,by-28),(-240,by-44),(-376,by-94)],14,9,'metal_k',3);o.ex([(-370,by-2),(-386,by-4),(-389,by-104),(-374,by-106)],30,'rubber',4,k=2);o.strap([(-250,by-14),(-262,by-46)],12,8,'metal_k',2)
    if stk=='pkm':
        o.ex([(-112,by+6),(-230,by-2),(-376,by-4),(-392,by-14),(-392,by-106),(-376,by-108),(-250,by-70),(-160,by-40),(-112,by-36)],34,wood,9,k=4);o.ex([(-190,by-20),(-330,by-22),(-340,by-74),(-250,by-52)],35,'black',3)
    if rl:o.rail(-90,104,T-1)
    return o
# ───────── 롤러 잠금(H&K) 계열
def hk(L=320,by=50,kind='mp5',stk='ret'):
    o=G();big=kind=='g3';T=by+36;f=130 if not big else 168
    o.ex([(-104,by-10),(f,by-10),(f,by+22),(f-10,by+30),(-94,by+30),(-104,by+20)],34,'metal_k',9,k=4);o.ex([(-96,by+20),(f+10,by+20),(f+6,T-2),(-90,T-2)],16,'metal_k',5,k=3)
    for sg in(1,-1):o.bx(sg*17,by+4,20,1.2,5,190 if not big else 230,'metal_k',.5);[o.bx(sg*17.1,by-4,z,1.2,9,3,'metal_k',.4) for z in(-70,-60,96,106)]
    port(o,24,78 if not big else 96,by+6,by+22,17)
    # 노리쇠관과 손잡이
    c1=L-62 if kind!='mp5k' else f+70;c1=min(c1,f+190) if not big else f+280
    o.lat([(f-6,12.5),(c1,12.5),(c1+3,9),(c1+3,.01)],'metal_k',by+26,n=18);o.cx(c1-26,by+30,5,30,'metal_k',19,14,1.6);o.bx(0,by+36,(f+c1)/2,3,8,c1-f-30,'black',.6)
    h1=c1-14 if not big else c1-16
    if kind=='mp5k':o.ex([(f,by-18),(h1+4,by-16),(h1+4,by+12),(f,by+14)],40,'black',7,k=3);o.ex([(h1-34,by-14),(h1-4,by-12),(h1-2,by-86),(h1-12,by-96),(h1-28,by-94),(h1-32,by-60)],30,'black',9,k=4)
    else:
        o.ex([(f,by-22),(h1-20,by-22),(h1,by-14),(h1,by+12),(f,by+16)],50 if not big else 44,'black' if not big else 'metal_g' if 0 else 'black',12,k=5)
        for sg in(1,-1):
            for i in range(7 if not big else 11):o.bx(sg*(24.8 if not big else 21.8),by-5,f+16+i*(h1-f-30)/(7 if not big else 11),1,20,4,'rubber' if 0 else 'metal_k',.4)
    o.lat([(f,9),(L-32,8.4)],'metal_k',by,n=18)
    if big:cage(o,L,by,10.8,46)
    else:
        o.lat([(L-34,10.4),(L-2,10.4),(L,9),(L,4.7)],'metal_k',by,n=18);o.bore(L,by,4.7)
        for i in range(3):t=2*pi*i/3+.5;o.bx(cos(t)*10.6,by+sin(t)*10.6,L-22,3,3,6,'metal_k',.6)
    fz=c1-2 if kind!='mp5k' else c1-8;o.ex([(fz-9,by+10),(fz+8,by+10),(fz+6,by+44),(fz-7,by+44)],13,'metal_k',2);o.lat([(fz-6,11),(fz-6,13.4),(fz+6,13.4),(fz+6,11),(fz-6,11)],'metal_k',by+53,n=24);o.bx(0,by+48,fz,2.4,13,2.4,'metal_k',.3)
    o.bx(0,T+1,-68,20,7,26,'metal_k',1.4);[o.lat([(z,4),(z,9.5),(z+7,9.5),(z+7,4),(z,4)],'metal_k',T+17,n=18) for z in(-76,-67)];o.bx(0,T+6,-68,17,10,16,'metal_k',2)
    # 방아쇠 뭉치
    o.ex([(-100,by-8),(34,by-8),(34,by-28),(8,by-34),(-22,by-36),(-60,by-30),(-100,by-30)],32,'black',3,k=2);o.grip(-24,by-32,94,20,'black',30,42,40);o.trig(12,by-30,'steel',21,[(36,by-28),(38,by-52),(30,by-61),(-2,by-62),(-12,by-50),(-12,by-40)],'black',13)
    for sg in(1,-1):o.cx(-28,by-18,8,2.4,'metal_k',sg*16.6,16);o.ex([(-32,by-16),(-8,by-13),(-7,by-18),(-26,by-23)],2,'metal_k',.5,sg*18);[o.bx(sg*16.2,by-14+k*5,-48,.6,2.4,6,('white','red','metal_g')[k%3] if 0 else ('white','red','red')[k],0) for k in range(2)]
    mz=60 if not big else 74;o.ex([(mz-24-(6 if big else 0),by-8),(mz+24,by-8),(mz+22,by-34),(mz-22-(6 if big else 0),by-34)],29,'metal_k',2,k=2);o.ex([(mz-28,by-30),(mz-36,by-32),(mz-34,by-54),(mz-28,by-52)],12,'metal_k',1.4)
    if big:o.mag(mz-2,by-28,82,27,118,2,8,'metal_k',3)
    else:o.mag(mz,by-28,36,22,168 if kind=='mp5' else 118,4,24,'metal_k',2)
    if stk=='ret':
        for sg in(1,-1):o.strap([(20,by+4),(-300,by+4)],6,8,'metal_k',1.6,sg*19.4)
        o.ex([(-100,by+30),(-110,by+28),(-112,by-28),(-100,by-30)],44,'metal_k',5,k=2);o.ex([(-288,by+18),(-300,by+18),(-304,by-30),(-300,by-88),(-288,by-90),(-290,by-28)],40,'black',5,k=3)
    if stk=='cap':o.ex([(-100,by+30),(-112,by+28),(-114,by-28),(-100,by-30)],36,'black',5,k=2);o.cx(-116,by-6,8,4,'steel',0,12);o.strap(arc(-118,by-8,10,90,270,8),4,3,'steel')
    if stk=='fix':z=-392;o.ex([(-100,by+30),(-130,by+24),(-240,by+14),(z+8,by+10),(z,by),(z,by-94),(z+8,by-100),(z+22,by-98),(-210,by-44),(-130,by-28),(-100,by-30)],40,'black',10,k=5);o.bx(0,by-45,z-2,32,100,8,'rubber',3)
    return o
# ───────── 상자형 기관단총
def smg(k):
    o=G();y=50
    if k=='uzi':
        L=257;o.ex([(-110,y-14),(150,y-14),(150,y+26),(144,y+32),(-104,y+32),(-110,y+26)],46,'metal_k',4,k=2);[o.bx(sg*23.2,y+8,20,1.4,7,220,'metal_k',.6) for sg in(1,-1)];o.ex([(-30,y-10),(26,y-10),(20,y-126),(-34,y-126)],33,'metal_k',4,k=2);[o.bx(sg*16.8,y-64,-7,1.4,92,38,'black',.6) for sg in(1,-1)];o.ex([(-48,y-26),(-30,y-22),(-32,y-120),(-46,y-104)],20,'black',5,k=3)
        o.mag(-7,y-112,30,21,86,0,0,'metal_k',1);o.trig(52,y-14,'steel',20,[(86,y-14),(86,y-40),(76,y-46),(36,y-46),(20,y-40)],'metal_k',14);o.lat([(148,17),(172,17),(174,9),(L-4,8.6),(L,7.6),(L,4.7)],'metal_k',y,n=20);o.bore(L,y,4.7);[o.lat([(152+i*5,17),(152.1+i*5,18),(154+i*5,18),(154.1+i*5,17)],'metal_k',y,n=20) for i in range(4)]
        port(o,14,62,y+4,y+24,23);o.cx(40,y+38,9,12,'metal_k',0,16,3);o.bx(0,y+33,30,8,2,170,'black',.3);o.ex([(96,y-16),(156,y-16),(150,y-42),(102,y-40)],38,'black',7,k=3);[o.slots(100,152,5,y-28,19,14,.4,'metal_k') for _ in(0,)]
        for z in(-92,136):[o.ex([(z-9,y+30),(z+9,y+30),(z+7,y+48),(z-7,y+48)],3,'metal_k',.6,sg*9) for sg in(1,-1)];o.bx(0,y+42,z,2.4,12,3,'metal_k',.4)
        o.ex([(-110,y+4),(-130,y+4),(-250,y-14),(-360,y-30),(-364,y-104),(-354,y-108),(-250,y-52),(-130,y-14),(-110,y-12)],20,'metal_k',4,k=2);o.ex([(-150,y-4),(-250,y-20),(-330,y-34),(-330,y-76),(-250,y-40),(-150,y-10)],21,'black',2);o.bx(0,y-66,-362,30,80,7,'metal_k',2)
    if k=='muzi':
        y=36;L=175;o.ex([(-66,y-14),(104,y-14),(104,y+26),(98,y+32),(-60,y+32),(-66,y+26)],42,'metal_k',4,k=2);[o.bx(sg*21.2,y+8,20,1.4,6,140,'metal_k',.6) for sg in(1,-1)];o.ex([(-28,y-10),(24,y-10),(18,y-112),(-32,y-112)],32,'metal_k',4,k=2);[o.bx(sg*16.3,y-58,-6,1.4,80,36,'black',.6) for sg in(1,-1)];o.mag(-6,y-100,30,21,110,0,0,'metal_k',1);o.trig(48,y-14,'steel',20,[(80,y-14),(80,y-38),(70,y-44),(34,y-44),(18,y-38)],'metal_k',14)
        o.lat([(102,15),(120,15),(122,9),(L-3,8.6),(L,7.6),(L,4.7)],'metal_k',y,n=20);o.bore(L,y,4.7);port(o,14,58,y+4,y+24,21);o.cx(34,y+38,8,12,'metal_k',0,16,3)
        for z in(-52,92):[o.ex([(z-7,y+30),(z+7,y+30),(z+5,y+44),(z-5,y+44)],3,'metal_k',.6,sg*8) for sg in(1,-1)];o.bx(0,y+40,z,2.4,10,3,'metal_k',.4)
        [o.strap([(-60,y+12),(-212,y+8)],5,7,'metal_k',1.4,sg*16) for sg in(1,-1)];o.strap([(-212,y+12),(-220,y-10),(-216,y-58)],34,7,'metal_k',2.2)
    if k=='mac10':
        L=167;o.ex([(-96,y-16),(98,y-16),(98,y+28),(-96,y+30)],50,'metal_k',2.4,k=2);o.bx(0,y+33,4,10,5,120,'black',.6);o.cx(20,y+42,9,18,'metal_k',0,18,4);o.ex([(-30,y-12),(20,y-12),(20,y-110),(-34,y-110)],34,'metal_k',4,k=2);[[o.bx(sg*17.2,y-34-i*9,-7,1,3,40,'black',.3) for i in range(8)] for sg in(1,-1)];o.mag(-7,y-98,36,23,92,0,0,'metal_k',2);o.trig(44,y-16,'steel',20,[(76,y-16),(76,y-40),(66,y-46),(32,y-46),(18,y-40)],'metal_k',12)
        o.lat([(96,12),(112,12),(113,14),(L-4,14),(L,12),(L,5.7)],'metal_k',y,n=20);[o.lat([(z,14),(z+.1,15),(z+2,15),(z+2.1,14)],'metal_k',y,n=20) for z in range(118,160,5)];o.bore(L,y,5.7);port(o,-6,44,y+2,y+22,25);[o.ex([(-90,y+28),(-82,y+28),(-82,y+42),(-90,y+42)],3,'metal_k',.5,sg*7) for sg in(1,-1)];o.ex([(84,y+28),(94,y+28),(92,y+42),(86,y+42)],3,'metal_k',.5)
        [o.strap([(-94,y+2),(-346,y-6)],4.6,4.6,'metal_k',2.2,sg*13) for sg in(1,-1)];o.strap([(-346,y+4),(-354,y-20),(-346,y-70)],32,6,'metal_k',2.4)
    if k=='tom':
        y=52;L=387;o.ex([(-110,y-12),(150,y-12),(150,y+20),(140,y+26),(-96,y+28),(-116,y+10)],38,'metal_k',4,k=2);o.ex([(-116,y-8),(56,y-8),(56,y-34),(20,y-36),(-60,y-36),(-116,y-30)],32,'metal_k',3,k=2);port(o,20,70,y+2,y+18,19.4)
        for i in range(12):o.lat([(152+i*7,9),(152.1+i*7,16),(155+i*7,16),(155.1+i*7,9)],'metal_k',y,n=22)
        o.lat([(150,9.6),(L-40,9)],'metal_k',y,n=20);o.lat([(L-46,12),(L-42,15),(L-4,14),(L,12),(L,6)],'metal_k',y,n=20);o.bore(L,y,6);[o.bx(0,y+13.4,L-36+i*8,16,3,3.4,'black',.3) for i in range(4)];o.ex([(150,y-14),(320,y-12),(326,y-18),(322,y-34),(160,y-36)],40,'wood_d',11,k=5);o.ex([(L-60,y+8),(L-50,y+8),(L-52,y+30),(L-57,y+30)],3,'metal_k',.6)
        o.grip(-22,y-34,92,18,'wood_d',29,42,38,tex=0);o.trig(14,y-34,'steel',20,[(46,y-34),(46,y-58),(36,y-64),(0,y-64),(-10,y-50),(-10,y-42)],'metal_k',12);o.mag(80,y-10,36,23,206,0,0,'metal_k',2);o.ex([(-114,y+8),(-150,y-6),(-250,y-14),(-364,y-20),(-376,y-30),(-378,y-112),(-364,y-116),(-240,y-66),(-150,y-36),(-114,y-32)],38,'wood_d',11,k=5);o.ex([(-370,y-22),(-379,y-28),(-382,y-114),(-372,y-118)],34,'metal_k',2)
        o.cx(56,y+30,6,14,'metal_k',0,14,2);o.ex([(-104,y+24),(-90,y+24),(-90,y+42),(-104,y+38)],14,'metal_k',2);[o.cx(z,y-20,4,33,'steel',0,12) for z in(-90,-50,40)]
    if k=='mp9':
        L=227;y=50;o.ex([(-104,y-14),(140,y-14),(150,y-4),(150,y+18),(142,y+28),(-96,y+30),(-106,y+18)],38,'black',6,k=3);o.rail(-90,140,y+30);o.ex([(-40,y-10),(30,y-10),(24,y-44),(14,y-108),(-34,y-108),(-40,y-60)],31,'black',5,k=3);o.mag(-10,y-98,34,22,98,2,0,'metal_k',2);o.trig(50,y-14,'steel',20,[(86,y-12),(88,y-36),(78,y-46),(40,y-46),(24,y-42)],'black',14);o.ex([(100,y-10),(140,y-12),(142,y-26),(132,y-86),(118,y-90),(108,y-70)],28,'black',8,k=4);o.lat([(148,12),(170,12),(172,9),(L-36,8.6)],'metal_k',y,n=18);cage(o,L,y,9.6,38,b=4.7);port(o,14,60,y+4,y+22,19)
        [o.srail(112,146,y+4,sg*19) for sg in(1,)];o.strap([(-100,y+12),(-286,y+8),(-292,y-60)],14,9,'black',3);o.ex([(-284,y+16),(-300,y+14),(-302,y-66),(-290,y-70)],26,'rubber',4,k=2);rear_ap(o,-76,y+34,12);o.bx(0,y+42,128,3,14,4,'metal_k',.5)
    if k=='mp7':
        L=237;y=50;o.ex([(-96,y-16),(146,y-16),(158,y-6),(158,y+20),(148,y+28),(-88,y+30),(-98,y+16)],40,'black',7,k=3);o.rail(-88,150,y+30);o.ex([(-38,y-12),(28,y-12),(22,y-48),(12,y-108),(-36,y-108),(-40,y-60)],31,'black',7,k=3);o.mag(-12,y-100,38,23,92,3,0,'black',2);o.trig(50,y-16,'steel',20,[(88,y-14),(88,y-40),(78,y-48),(40,y-48),(24,y-44)],'black',14);o.ex([(104,y-12),(138,y-14),(136,y-84),(124,y-92),(110,y-84)],28,'black',9,k=4);o.lat([(156,9),(L-34,8)],'metal_k',y,n=18);cage(o,L,y,9.4,36,b=3.4);port(o,14,58,y+4,y+22,20);[o.srail(100,150,y+4,sg*20) for sg in(1,-1)];[o.strap([(-96,y+10),(-290,y+10)],6,9,'metal_k',2,sg*13) for sg in(1,-1)];o.ex([(-284,y+20),(-300,y+18),(-303,y-52),(-288,y-54)],36,'rubber',5,k=2);rear_ap(o,-70,y+34,12);o.bx(0,y+42,136,3,14,4,'metal_k',.5)
    if k=='ump':
        L=337;y=50;o.ex([(-110,y-12),(190,y-12),(204,y-4),(204,y+20),(190,y+28),(-100,y+30),(-112,y+18)],40,'black',7,k=3);o.rail(-94,60,y+30);o.ex([(-108,y-8),(110,y-8),(110,y-30),(96,y-60),(50,y-60),(44,y-34),(-60,y-34),(-108,y-26)],32,'black',4,k=2);[[o.bx(sg*20.2,y+18,122+i*17,1,8,11,'metal_k',.5) for i in range(5)] for sg in(1,-1)];o.grip(-24,y-32,94,20,'black',30,42,40);o.trig(12,y-32,'steel',21,[(42,y-32),(40,y-56),(30,y-62),(-2,y-62),(-12,y-50),(-12,y-42)],'black',13);o.mag(74,y-50,42,27,172,3,0,'black',3)
        o.lat([(202,12),(230,12),(232,9.6),(L-3,9.4),(L,8),(L,6)],'metal_k',y,n=20);o.bore(L,y,6);port(o,24,80,y+4,y+22,20);o.ex([(-108,y+20),(-130,y+18),(-270,y+12),(-296,y+14),(-302,y+6),(-302,y-78),(-290,y-84),(-276,y-76),(-268,y-14),(-130,y-6),(-108,y-10)],22,'black',5,k=3);o.bx(0,y-34,-303,28,96,8,'rubber',3);o.cx(120,y+36,5,12,'metal_k',0,14,1.4);post(o,190,y+26,y+46);rear_ap(o,-76,y+34,13)
    if k=='p90':
        L=272;y=45;out=[(-300,y+62),(-120,y+64),(40,y+62),(120,y+50),(214,y+36),(232,y+18),(226,y-14)]+bez((214,y-22),(200,y-96),(164,y-104),(140,y-74),8)+bez((132,y-62),(124,y-28),(96,y-28),(92,y-60),7)+bez((90,y-74),(64,y-116),(20,y-112),(8,y-70),8)+bez((2,y-44),(-20,y-34),(-60,y-46),(-110,y-60),6)+[(-280,y-72),(-300,y-66)]
        o.ex(out,50,'black',12,k=5,sm=50);o.ex([(-296,y+58),(60,y+58),(64,y+84),(-296,y+82)],30,'clear' if 0 else 'metal_k',5,k=2);[o.bx(0,y+83,-270+i*17,26,2,11,'metal_y',.4) for i in range(19)];o.ex([(60,y+54),(150,y+50),(146,y+96),(130,y+106),(76,y+106),(64,y+90)],26,'black',4,k=2);o.lat([(72,6),(72,12),(140,12),(140,10)],'black',y+92,n=20);o.lat([(138,.01),(138,10)][::1],'lens',y+92,n=20);o.lat([(230,10),(L-32,9)],'metal_k',y,n=18);cage(o,L,y,9.6,34,b=3.2)
        o.trig(64,y-26,'steel',18);o.trig(150,y-30,'black',4);o.bx(0,y-2,-301,42,120,8,'rubber',4);[o.bx(sg*25.2,y+30,-90,1,5,250,'metal_k',.5) for sg in(1,-1)];[o.cx(-200+i*110,y-20,5,51,'metal_k',0,12) for i in range(3)];o.cx(66,y+28,7,60,'metal_k',0,14,2)
    return o
# ───────── 불펍
def bull(k):
    o=G();y=50
    if k=='aug':
        L=540;g='metal_g' if 0 else 'succ';P=[(-362,y+22),(-340,y+34),(-150,y+36),(60,y+30),(96,y+14),(100,y-18)]+bez((96,y-24),(80,y-34),(66,y-86),(46,y-112),8)+[(8,y-108)]+bez((-8,y-96),(-18,y-56),(-34,y-34),(-66,y-34),8)+[(-150,y-40),(-160,y-58),(-228,y-58),(-240,y-46),(-330,y-62),(-360,y-74),(-366,y-60)]
        o.ex(P,44,g,10,k=5,sm=50);o.bx(0,y-20,-366,34,98,8,'rubber',4);o.ex([(-90,y+30),(130,y+30),(150,y+18),(150,y-8),(96,y-12),(60,y+20),(-90,y+24)],28,'metal_k',5,k=3);o.lat([(140,9.4),(L-52,8.4)],'metal_k',y,n=20);cage(o,L,y,11,54);o.lat([(130,7),(232,7),(234,.01)],'metal_k',y-20 if 0 else y+20,n=14)
        o.ex([(168,y-12),(196,y-12),(192,y-44),(184,y-110),(170,y-112),(166,y-60)],26,g,9,k=4);o.ex([(160,y-14),(204,y-14),(204,y+12),(160,y+12)],22,'metal_k',3);o.rail(-90,110,y+42);[o.lat([(-62,re_),(-62,ro_),(66,ro_),(66,re_),(-62,re_)],'black',y+62,n=22) for re_,ro_ in((10,13),)];o.bx(0,y+50,0,16,8,70,'metal_k',1.4);[o.ex([(z-8,y+28),(z+8,y+28),(z+7,y+45),(z-7,y+45)],12,'metal_k',2) for z in(-70,90)];o.mag(-194,y-50,62,24,140,2,18,'black',3);o.strap(bez((52,y-104),(110,y-118),(180,y-122),(176,y-104),10),20,7,g,3);o.trig(76,y-26,'black',24);port(o,-170,-118,y+4,y+24,22);o.cx(-20,y+8,6,50,'black',0,14,2);o.cx(20,y+40,5,40,'metal_k',14,12,1.4)
    if k=='famas':
        L=520;o.ex([(-362,y+20),(-350,y+30),(-120,y+34),(150,y+32),(200,y+18),(204,y-20),(120,y-24),(60,y-26),(-60,y-28),(-150,y-32),(-160,y-50),(-232,y-50),(-244,y-34),(-356,y-60),(-364,y-50)],46,'black',9,k=4);o.ex([(-140,y+30),(-110,y+76),(110,y+76),(140,y+30),(120,y+30),(98,y+66),(-98,y+66),(-120,y+30)],16,'black',4,k=3);o.grip(28,y-24,92,18,'black',30,42,40);o.trig(64,y-24,'steel',20,[(110,y-24),(112,y-50),(100,y-58),(66,y-58),(50,y-50)],'black',13)
        o.lat([(200,9.4),(L-52,8.4)],'metal_k',y,n=20);cage(o,L,y,11,54);o.mag(-196,y-44,60,24,128,0,0,'metal_k',3);[o.strap([(204,y+14),(60,y+18)],4,5,'metal_k',1,sg*25) for sg in(1,-1)];o.lat([(228,13),(234,13),(236,9)],'metal_k',y);post(o,96,y+60,y+74,ears=0);rear_ap(o,-92,y+56,14);port(o,-176,-124,y+4,y+22,23);o.bx(0,y-14,-368,34,82,9,'rubber',4);[[o.bx(sg*23.2,y+4,110+i*14,1,20,5,'metal_k',.5) for i in range(6)] for sg in(1,-1)]
    if k=='ksg':
        y=60;L=460;o.ex([(-352,y+18),(-330,y+32),(-100,y+34),(170,y+32),(176,y+18),(176,y-22),(90,y-26),(-80,y-28),(-150,y-32),(-340,y-52),(-358,y-46)],46,'black',6,k=3);o.rail(-120,170,y+33);[o.lat([(170,12),(L-(0 if dy else 12),12),(L-(0 if dy else 12),9)],'metal_k',y+dy,x,n=18) or (o.bore(L,y+dy,9) if dy else o.lat([(L-12,9),(L-12,.01)],'steel',y,x,14)) for dy,x in((12,0),(-13,12.4),(-13,-12.4))]
        o.ex([(186,y-28),(340,y-28),(340,y+2),(186,y+2)],50,'black',8,k=3);[[o.bx(sg*25,y-12,200+i*18,1,22,8,'metal_k',.5) for i in range(8)] for sg in(1,-1)];o.rail(196,330,y-38);o.grip(24,y-26,94,18,'black',31,42,40);o.trig(62,y-26,'steel',20,[(104,y-24),(106,y-50),(94,y-58),(62,y-58),(46,y-52)],'black',13);o.bx(0,y-10,-360,36,92,10,'rubber',4);[o.cx(z,y-8,4.4,47.4,'steel',0,12) for z in(-250,-130,0,120)];o.ex([(-90,y-30),(-170,y-32),(-170,y-40),(-90,y-38)],24,'metal_k',2);o.bx(0,y+46,150,4,18,5,'metal_k',.6);rear_ap(o,-90,y+36,14)
    return o
# ───────── 나무총·저격총
def rifle(k):
    o=G();y=50
    def wstock(m,z1,b=40,comb=0,fw=42,q=11,gz=0,h0=8,h1=-26,drop=22):
        o.ex([(z1,y-h0+6),(z1,y+h1+4),(z1-30,y+h1-4),(90,y+h1-8),(30,y+h1-10)]+bez((20,y+h1-12),(-20,y+h1-10),(-30,y-60),(-60,y-66),6)+[(-110,y-66),(-180,y-76),(-340,y-112),(-352,y-108),(-358,y-32),(-346,y-drop+comb),(-240,y-drop+comb+4),(-150,y-drop+4),(-118,y-22)]+bez((-100,y-14),(-90,y-4),(-80,y-h0+6),(-60,y-h0+6),4),fw,m,q,k=5,sm=55);o.ex([(-350,y-28),(-359,y-32),(-362,y-112),(-352,y-116)],fw-5,'metal_k',2)
    if k in('m14','garand'):
        L=835 if k=='m14' else 815;m='wood';hz=470;wstock(m,hz);o.ex([(-86,y-4),(110,y-4),(110,y+18),(40,y+20),(-60,y+18),(-88,y+8)],34,'metal_k',4,k=2);o.lat([(-40,9),(110,9)],'steel',y+10,n=16);o.cx(76,y+10,5,24,'metal_k',-22,12,1.4);o.ex([(112,y),(hz-30,y),(hz-30,y+20),(112,y+22)],33,m if k=='garand' else 'black',9,k=4);[o.bx(0,y+21,140+i*22,20,1.6,9,'black',.5) for i in range(11)] if k=='m14' else None
        o.lat([(hz-40,10),(L-50,8.6)],'metal_k',y,n=18);o.lat([(hz-20,7),(hz+150,7),(hz+152,9),(hz+166,9),(hz+168,.01)],'metal_k',y-19,n=14);o.ex([(hz-10,y-28),(hz+8,y-28),(hz+8,y+14),(hz-10,y+14)],38,'metal_k',6,k=3)
        if k=='m14':cage(o,L,y,11,62);o.mag(74,y-28,76,27,92,2,4,'metal_k',2)
        else:o.lat([(L-52,8.6),(L-1,8.4),(L,7),(L,4)],'metal_k',y);o.bore(L,y,4);o.ex([(hz+120,y-10),(hz+150,y-10),(hz+150,y-30),(hz+126,y-30)],12,'metal_k',2)
        post(o,L-90,y+6,y+34,ears=1,w=18);o.ex([(-84,y+16),(-52,y+16),(-54,y+30),(-80,y+28)],20,'metal_k',2);o.lat([(-72,3),(-72,9),(-67,9),(-67,3),(-72,3)],'metal_k',y+36,n=16);o.cx(-68,y+26,8,34,'metal_k',0,16,1);o.trig(6,y-40,'steel',20,[(44,y-38),(42,y-62),(30,y-68),(-6,y-68),(-18,y-60)],'metal_k',12)
    if k=='sks':
        L=775;hz=370;wstock('wood_d',hz);o.ex([(-90,y-4),(120,y-4),(120,y+20),(-70,y+24),(-92,y+10)],32,'metal_k',6,k=3);port(o,30,92,y+4,y+20,16);o.cx(86,y+10,5,22,'metal_k',-22,12,1.4);o.ex([(150,y+12),(hz-10,y+12),(hz-10,y+34),(160,y+36)],28,'wood_d',9,k=4);o.lat([(140,7.5),(hz+44,7.5)],'metal_k',y+24,n=14);o.lat([(hz,9.6),(L-4,8),(L,7),(L,4)],'metal_k',y,n=18);o.bore(L,y,4);o.ex([(hz+34,y-8),(hz+58,y-8),(hz+58,y+32),(hz+36,y+32)],18,'metal_k',2);o.ex([(34,y-34),(112,y-34),(108,y-52),(60,y-76),(38,y-70)],27,'metal_k',4,k=2);post(o,L-26,y+6,y+40,ears=0,ring=1);o.ex([(118,y+18),(176,y+18),(170,y+38),(120,y+42)],14,'metal_k',2)
        o.ex([(hz+6,y-14),(hz+240,y-13),(hz+252,y-15),(hz+240,y-20),(hz+6,y-22)],5,'steel',1.2);o.trig(6,y-40,'steel',20,[(36,y-38),(34,y-62),(24,y-68),(-6,y-68),(-18,y-60)],'metal_k',12)
    if k=='lever':
        L=620;y=62;o.ex([(-80,y-40),(-86,y-8),(-60,y+12),(90,y+14),(96,y+8),(96,y-40),(20,y-44)],33,'metal_k',5,k=3);port(o,14,66,y-4,y+10,16.4);o.lat([(94,12.4),(L-2,9.4),(L,8.4),(L,4.4)],'metal_k',y,n=20);o.bore(L,y,4.4);o.lat([(94,9),(L-46,9),(L-44,.01)],'metal_k',y-23,n=18);o.ex([(96,y-8),(320,y-6),(326,y-34),(100,y-42)],42,'wood',12,k=5);o.ex([(318,y-34),(332,y-34),(332,y-2),(318,y-2)],40,'metal_k',6,k=3);o.ex([(L-74,y-32),(L-62,y-32),(L-62,y+2),(L-74,y+2)],24,'metal_k',5,k=3)
        o.ex([(-78,y-36),(-84,y-6),(-130,y-20),(-220,y-30),(-332,y-34),(-344,y-118),(-332,y-122),(-220,y-92),(-150,y-78),(-110,y-84),(-96,y-70)],40,'wood',12,k=5);o.ex([(-330,y-32),(-342,y-34),(-352,y-120),(-338,y-124)],36,'black',3,k=2);o.strap([(44,y-44),(40,y-66),(18,y-72),(-14,y-70),(-24,y-62),(-40,y-68),(-60,y-92),(-92,y-104),(-112,y-94),(-104,y-78),(-60,y-52),(-30,y-46)],11,6,'metal_k',2);o.trig(8,y-42,'steel',18);o.ex([(-62,y+10),(-74,y+8),(-92,y+20),(-88,y+26),(-70,y+22)],8,'metal_k',2);o.ex([(L-32,y+8),(L-12,y+8),(L-16,y+24),(L-22,y+24)],4,'metal_k',.6);o.ex([(150,y+11),(172,y+10),(170,y+20),(152,y+20)],14,'metal_k',1.4);[o.bx(sg*21,y-24,210,.7,14,70,'wood_d',.3) for sg in(1,-1)]
    if k in('m24','k14','awm'):
        L={'m24':880,'k14':870,'awm':950}[k];y=56 if k=='m24' else 54;m={'m24':'succ','k14':'cream' if 0 else 'black','awm':'succ'}[k]
        o.lat([(-90,14),(-92,17),(130,17),(134,14)],'metal_k',y+6,n=22);port(o,20,80,y+4,y+20,16.6);o.lat([(-128,8),(-88,8)],'steel',y+6,n=14);o.strap([(-66,y+2),(-72,y-18),(-80,y-32)],8,7,'steel',3,-22);o.cx(-82,y-38,9,16,'metal_k',-24,16,5)
        if k=='m24':
            y_=y;o.ex([(392,y-6),(388,y-32),(300,y-42),(110,y-40),(40,y-42)]+bez((30,y-44),(-10,y-44),(-30,y-70),(-62,y-88),6)+[(-92,y-86)]+bez((-108,y-70),(-130,y-66),(-200,y-86),(-330,y-122),5)+[(-346,y-118),(-350,y-22),(-330,y-14),(-220,y-12),(-120,y-22),(-92,y-4)],46,m,12,k=5,sm=55);o.bx(0,y-68,-354,34,98,12,'rubber',4);o.ex([(40,y-40),(100,y-40),(100,y-50),(44,y-50)],24,'metal_k',2)
        else:
            f=430 if k=='awm' else 0
            if k=='awm':
                o.ex([(420,y-4),(420,y-34),(300,y-46),(120,y-48),(36,y-48)]+bez((24,y-50),(4,y-60),(-6,y-110),(-22,y-134),7)+[(-64,y-136)]+bez((-74,y-120),(-70,y-90),(-78,y-74),(-104,y-66),6)+[(-190,y-84),(-300,y-118),(-346,y-122),(-352,y-6),(-320,y+4),(-200,y+4),(-150,y-14),(-108,y-6)],50,m,12,k=5,sm=55);o.ex([(-210,y+2),(-320,y+4),(-316,y+16),(-216,y+16)],34,m,8,k=3);[o.ex([(-150,y-40),(-240,y-50),(-240,y-74),(-160,y-60)],1,'black',.4,sg*25.2) for sg in(1,-1)]
            else:
                o.ex([(130,y-10),(100,y-46),(20,y-46),(-20,y-40),(-110,y-34),(-110,y-4),(130,y-2)],38,'metal_k',4,k=2);o.ex([(128,y-24),(430,y-22),(430,y+28),(128,y+28)],42,'metal_k',9,k=4);[[o.slots(140,424,6,y+d,20.8,6,.74) for d in(8,-10)] for _ in(0,)];o.grip(-28,y-38,96,18,'black',31,42,40);o.ex([(-110,y+2),(-190,y+2),(-190,y-18),(-110,y-30)],26,'metal_k',4,k=2);o.ex([(-186,y+20),(-330,y+20),(-346,y+8),(-346,y-104),(-318,y-106),(-300,y-60),(-186,y-34)],36,'black',7,k=4)
            o.bx(0,y-52,-354,36,110,12,'rubber',4);o.mag(72,y-36,86,27,86 if k=='awm' else 80,2,0,'metal_k',2)
        o.trig(6,y-44,'steel',19,[(44,y-44),(42,y-66),(30,y-72),(-4,y-72),(-14,y-60)],'metal_k',12)
        r0=13 if k!='m24' else 12;o.lat([(130,r0+3),(170,r0+1),(L-(60 if k!='m24' else 2),r0-2)]+([] if k!='m24' else [(L,r0-4),(L,4.4)]),'metal_k' ,y+4,n=22);o.bore(L,y+4,4.4) if k=='m24' else brake(o,L,y+4,62,12,b=5)
        if k!='m24':[o.ex([(200 if k=='awm' else 440,y+4-1.6+sin(t)*12),(L-90,y+4-1.6+sin(t)*11),(L-90,y+4+1.6+sin(t)*11),(200 if k=='awm' else 440,y+4+1.6+sin(t)*12)],1.4,'black',.2,cos(t)*12) for t in np.linspace(0,2*pi,6,endpoint=False)]
        o.rail(-70,120,y+22);scope(o,-90,210,y+62,13,22,19,mt=(.30,.62),top=y+26)
        [o.strap([(392 if k!='k14' else 420,y-30),(330 if k!='k14' else 350,y-52),(236,y-56)],5,5,'metal_k',2,sg*13) for sg in(1,-1)]
    if k=='m82':
        L=1131;o.ex([(-300,y-20),(-300,y+34),(330,y+38),(330,y-20)],38,'metal_k',4,k=2);o.ex([(-300,y-16),(320,y-16),(320,y-40),(60,y-42),(20,y-44),(-60,y-44),(-300,y-34)],34,'metal_k',3,k=2);[[o.bx(sg*19.2,y+18,-240+i*52,1,10,30,'black',1) for i in range(5)] for sg in(1,-1)];port(o,40,140,y+4,y+30,19);o.cx(150,y+16,6,26,'metal_k',-26,14,2);o.rail(-90,250,y+38);scope(o,-60,240,y+88,14,24,20,mt=(.32,.62),top=y+43)
        o.lat([(326,17),(332,20),(420,20),(424,14.5),(L-100,12.5)],'metal_k',y+6,n=22);[o.ex([(440,y+4.4+sin(t)*14),(L-140,y+4.4+sin(t)*13),(L-140,y+7.6+sin(t)*13),(440,y+7.6+sin(t)*14)],1.6,'black',.2,cos(t)*13.8) for t in np.linspace(0,2*pi,8,endpoint=False)];z=L-104
        for a in(0,48):o.ex([(z+a,y+6-16),(z+a+38,y+6-30),(z+a+48,y+6-30),(z+a+48,y+6+30),(z+a+38,y+6+30),(z+a,y+6+16)],58 if a==0 else 54,'metal_k',4,k=2);[o.ex([(z+a+14,y-10),(z+a+34,y-18),(z+a+34,y+30),(z+a+14,y+22)],1.4,'black',.4,sg*(29 if a==0 else 27)) for sg in(1,-1)]
        o.bore(L+1,y+6,8);o.lat([(L-10,14),(L+1,14),(L+1,8)],'metal_k',y+6);o.grip(-26,y-42,94,20,'black',30,42,40);o.trig(12,y-42,'steel',20,[(44,y-42),(42,y-66),(32,y-72),(-2,y-72),(-12,y-58)],'metal_k',12);o.mag(96,y-36,120,32,96,0,0,'metal_k',3);o.bx(0,y-4,-312,40,124,20,'rubber',7);[o.strap([(330,y-24),(300,y-60),(190,y-64)],6,7,'metal_k',2,sg*16) for sg in(1,-1)];o.ex([(-296,y-34),(-250,y-36),(-256,y-84),(-280,y-90)],20,'metal_k',4,k=2)
    return o
# ───────── 기관총
def mg(k):
    o=G();y=50;L={'m249':710,'k3':690,'m60':750}[k];T=y+40;f=150
    o.ex([(-124,y-18),(f,y-18),(f,y+22),(f-8,y+28),(-116,y+28),(-124,y+20)],42,'metal_k',4,k=2);o.ex([(-110,y+26),(f-6,y+26),(f-10,T),(-20,T+4),(-96,T)],38,'metal_k',6,k=3);o.ex([(6,y+30),(104,y+30),(104,T+2),(6,T+6)],54,'metal_k',4,k=2);port(o,10,96,y-4,y+14,21.6)
    if k!='m60':
        o.ex([(-124,y-14),(-10,y-14),(-14,y-34),(-60,y-36),(-124,y-32)],32,'black',4,k=2);o.grip(-26,y-32,94,18,'black',30,42,40);o.trig(10,y-32,'steel',20,[(40,y-20),(42,y-50),(30,y-60),(-2,y-60),(-12,y-48)],'black',12)
        bz=70;o.ex([(bz-52,y-22),(bz+52,y-22),(bz+52,y-112),(bz+44,y-122),(bz-44,y-122),(bz-52,y-112)],92,'succ' if k=='m249' else 'metal_k',6,k=3);[o.bx(0,y-70,bz+d,93,70,3,'black',1) for d in(-26,0,26)];o.strap([(bz+10,y-24),(bz+6,y+6),(bz-2,y+30)],30,8,'metal_y',2,26)
        for i in range(6):o.lat([(-14,4.8),(26,4.8),(40,2.6),(44,.01)],'metal_y',y+30-i*7.4,34-i*.6 if 0 else 36,8,z0=56)
        o.ex([(f,y-22),(f+150,y-20),(f+158,y-10),(f+158,y+10),(f,y+14)],46,'black',11,k=5);[[o.bx(sg*23,y-4,f+20+i*22,1,14,10,'metal_k',.6) for i in range(6)] for sg in(1,-1)];o.lat([(f,7.6),(f+230,7.6),(f+232,11),(f+262,11),(f+264,.01)],'metal_k',y-18,n=16);o.lat([(f-6,13),(f+190,11),(L-50,9.4)],'metal_k',y,n=20);cage(o,L,y,12,52);o.ex([(f+30,y+12),(f+140,y+12),(f+134,y+42),(f+118,y+50),(f+52,y+50),(f+36,y+40)],16,'metal_k',4,k=2);o.ex([(f+50,y+16),(f+120,y+16),(f+114,y+38),(f+58,y+38)],17,'black',2)
        if k=='m249':o.ex([(-120,y+20),(-150,y+22),(-330,y+18),(-378,y+20),(-390,y+12),(-392,y-84),(-376,y-90),(-300,y-60),(-190,y-34),(-120,y-28)],38,'black',9,k=4);o.bx(0,y-32,-395,34,104,9,'rubber',3);[o.ex([(-190,y+4),(-320,y+2),(-330,y-44),(-250,y-30)],1,'metal_k',.3,sg*19.2) for sg in(1,-1)]
        else:[o.strap([(-120,y+10),(-372,y+2)],7,9,'metal_k',2.4,sg*12) for sg in(1,-1)];o.strap([(-120,y-22),(-250,y-36),(-372,y-80)],14,9,'metal_k',2.4);o.ex([(-366,y+14),(-386,y+12),(-392,y-90),(-374,y-94)],34,'black',5,k=3)
        o.rail(-90,0,T+1)
        gz=f+200
    else:
        o.ex([(-124,y-14),(10,y-14),(4,y-36),(-60,y-38),(-124,y-34)],34,'black',4,k=2);o.grip(-24,y-34,96,18,'black',31,42,42);o.trig(14,y-34,'steel',20,[(48,y-20),(50,y-52),(36,y-62),(0,y-62),(-10,y-50)],'metal_k',13);o.ex([(f,y-34),(f+190,y-32),(f+196,y-20),(f+196,y+14),(f+60,y+24),(f,y+24)],54,'black',13,k=5);[[o.bx(sg*26.9,y-6,f+26+i*26,1,18,13,'metal_k',.8) for i in range(6)] for sg in(1,-1)];o.lat([(f-6,14),(f+240,12.4),(L-50,10.4)],'metal_k',y+4,n=22);o.lat([(f+190,10.5),(f+330,10.5),(f+333,.01)],'metal_k',y-20,n=18);cage(o,L,y+4,12.4,56)
        o.ex([(-120,y+24),(-150,y+26),(-376,y+22),(-390,y+14),(-392,y-66),(-374,y-76),(-250,y-58),(-150,y-34),(-120,y-28)],46,'black',10,k=5);o.bx(0,y-22,-396,38,90,9,'rubber',3);o.strap(arc(20,y+34,34,20,160,12),12,8,'metal_k',3);bz=60
        for i in range(11):t=i/10;o.lat([(-20,5.8),(26,5.8),(42,3),(48,.01)],'metal_y',y+34-60*t*t*1.4,30+16*sin(t*2.4),8,z0=48);o.bx(30+16*sin(t*2.4),y+34-60*t*t*1.4,50,11,2.6,14,'metal_k',.6)
        gz=f+250
    post(o,gz+(60 if k=='m60' else 40),y+8,y+60,ears=1,w=20);o.ex([(-84,T-2),(-56,T-2),(-60,T+16),(-80,T+16)],20,'metal_k',2);o.lat([(-72,3),(-72,8),(-67,8),(-67,3),(-72,3)],'metal_k',T+20,n=14);o.cx(-10,y+12,6,28,'metal_k',-32,14,2)
    o.bx(0,y-10 if k!='m60' else y-26,gz+16,30,10,26,'metal_k',2)
    for sg in(1,-1):o.strap([(gz+20,y-14),(gz-60,y-24),(gz-180,y-30)],7,8,'metal_k',2.4,sg*14);o.bx(sg*14,y-31,gz-186,12,10,18,'rubber',2)
    return o
# ───────── 산탄총
def shot(k):
    o=G();y=61;L={'870':620,'m4s':640,'spas':620}[k]
    if k=='870':
        m='wood_d';o.ex([(-86,y-36),(-92,y-14),(-74,y+8),(88,y+12),(96,y+6),(96,y-36),(40,y-40)],34,'metal_k',5,k=3);port(o,16,84,y-8,y+8,17);o.lat([(94,13),(120,12.4),(L,11.4),(L,9.2)],'metal_k',y,n=22);o.bore(L,y,9.2);o.lat([(94,12.6),(470,12.6),(472,14),(486,14),(488,.01)],'metal_k',y-26,n=20);o.lat([(176,19)]+sum([[(180+i*13,21.6),(188+i*13,21.6),(189+i*13,19.4),(192+i*13,19.4)] for i in range(13)],[])+[(352,20),(354,13)],m,y-26,n=22);o.sph=0
        o.ex([(-84,y-34),(-90,y-12),(-128,y-20),(-230,y-26),(-368,y-32),(-378,y-116),(-364,y-120),(-230,y-86),(-170,y-74),(-130,y-84),(-104,y-74)],40,m,12,k=5);o.ex([(-366,y-30),(-380,y-34),(-388,y-118),(-374,y-122)],36,'rubber',4,k=2);[[o.bx(sg*20,y-50-i*5,-132,.7,1.4,46,'black',.2,12) for i in range(5)] for sg in(1,-1)];o.lat([(0,0)],'black');o.cx(L-10,y+13.4,2.6,5,'metal_y',0,10,1);o.trig(6,y-38,'steel',19,[(48,y-38),(46,y-62),(34,y-69),(-4,y-68),(-16,y-52)],'metal_k',11);o.cx(-14,y-42,4,18,'metal_k',0,12);o.bx(0,y-27,L-140 if 0 else 478,30,8,14,'metal_k',3);[o.cx(z,y-26,2.8,35,'steel',0,10) for z in(-40,60)]
    else:
        sp=k=='spas';o.ex([(-100,y-34),(-104,y+6),(-88,y+20),(110,y+20),(118,y+12),(118,y-36),(30,y-40)],38,'metal_k',5,k=3);port(o,20,90,y-10,y+8,19);o.cx(84,y-2,5,24,'steel',-26,12,1.6);o.lat([(116,14),(L-(0 if not sp else 0),12),(L,9.2)],'metal_k',y+6,n=22);o.bore(L,y+6,9.2);o.lat([(116,13),(L-110,13),(L-108,14.6),(L-92,14.6),(L-90,.01)],'metal_k',y-20,n=20)
        o.ex([(122,y-36),(344,y-36),(352,y-26),(352,y+4),(340,y+12),(122,y+14)],50 if sp else 46,'black',11,k=5);[[o.bx(sg*(25 if sp else 23),y-12,146+i*22,1.2,28 if sp else 20,8,'metal_k',.8) for i in range(9)] for sg in(1,-1)];o.grip(-26,y-38,96,20,'black',31,42,41);o.trig(12,y-38,'steel',20,[(48,y-38),(46,y-64),(34,y-70),(-2,y-70),(-12,y-54)],'metal_k',12);o.ex([(L-120,y-34),(L-106,y-34),(L-106,y+18),(L-120,y+18)],28,'metal_k',6,k=3)
        if sp:
            o.ex([(122,y+14),(344,y+12),(340,y+28),(130,y+30)],30,'metal_k',6,k=3);[o.bx(0,y+30,140+i*20,20,1.6,10,'black',.5) for i in range(10)];[o.strap([(-100,y+10),(-360,y+4)],6,9,'metal_k',2,sg*14) for sg in(1,-1)];o.strap([(-360,y+8),(-374,y-30),(-364,y-90)],34,8,'metal_k',2.4);o.strap(arc(-376,y-64,16,120,330,10),14,5,'metal_k',2)
        else:
            o.rail(-90,60,y+20);rear_ap(o,-70,y+24,13);o.lat([(-100,15),(-118,15),(-120,13),(-250,13)],'metal_k',y-6,n=20);z=-382;o.ex([(z+170,y+12),(z+20,y+14),(z,y+4),(z,y-84),(z+14,y-90),(z+70,y-46),(z+110,y-26),(z+170,y-26)],36,'black',7,k=4);o.bx(0,y-38,z-3,32,92,10,'rubber',3)
        post(o,L-16,y+14,y+36,ears=1,w=14)
    return o
def mgl():
    o=G();y=76;L=400
    o.lat([(196,26),(L-4,26),(L,24),(L,20.5)],'metal_k',y,n=28);o.lat([(L,20.5),(L-90,20.5),(L-90,.01)],'black',y,n=24);[o.lat([(z,26),(z+.1,28),(z+6,28),(z+6.1,26)],'metal_k',y,n=28) for z in(214,300,384)]
    cy=y-34;R=66;n=54;Z=[(-52,.9),(-48,1),(48,1),(52,.93)]
    for k in range(n):
        t0,t1=2*pi*k/n,2*pi*(k+1)/n
        def rr(t):return R-max(0,cos(6*t+pi))**1.5*9
        for j in range(3):
            q=[np.array((rr(t)*Z[jj][1]*cos(t),cy+rr(t)*Z[jj][1]*sin(t),124+Z[jj][0])) for t,jj in((t0,j),(t1,j),(t1,j+1),(t0,j+1))];N=np.cross(q[2]-q[0],q[3]-q[1]);o.f(q,tuple(N/np.linalg.norm(N)),'metal_k')
    for sg,z in((1,176),(-1,72)):o.lat([(z,.01),(z,R*.93)] if sg<0 else [(z,R*.93),(z,.01)],'metal_k',cy,n=36)
    for i in range(6):t=2*pi*(i+.25)/6;o.lat([(177,21),(176.6,.01)],'black',cy+40*sin(t),40*cos(t),18);o.lat([(158,20),(170,18),(174,.01)],'metal_y',cy+40*sin(t),40*cos(t),16) if 0 else None
    o.lat([(60,12),(196,12)],'steel',cy,n=16);o.ex([(180,y+30),(206,y+30),(206,y-100),(186,y-104),(180,y-80)],30,'metal_k',5,k=3);o.ex([(-70,y+20),(60,y+26),(68,y+10),(68,y-96),(48,y-104),(30,y-78),(-30,y-72),(-74,y-50)],34,'metal_k',5,k=3);o.ex([(40,y+24),(200,y+28),(200,y+38),(30,y+38),(30,y+24)],24,'metal_k',3,k=2);o.rail(36,196,y+38)
    o.grip(-24,y-72,96,18,'black',31,42,41);o.trig(12,y-76,'steel',20,[(44,y-84),(42,y-104),(32,y-110),(-2,y-110),(-12,y-94)],'metal_k',12);o.ex([(250,y-24),(284,y-24),(282,y-44),(276,y-116),(258,y-118),(252,y-60)],28,'black',9,k=4);[o.srail(220,300,y,sg*27) for sg in(1,-1)]
    o.lat([(-68,13),(-190,13)],'metal_k',y-10,n=18);z=-302;o.ex([(z+150,y+10),(z+16,y+12),(z,y+2),(z,y-86),(z+14,y-92),(z+60,y-46),(z+150,y-30)],36,'black',7,k=4);o.bx(0,y-40,z-3,32,94,10,'rubber',3);o.lat([(60,6),(60,12),(126,12),(126,10)],'black',y+58,n=20);o.lat([(124,.01),(124,10)],'lens',y+58,n=20);o.bx(0,y+46,92,18,8,40,'black',1.4);return o
def rpg():
    o=G();y=125;L=785
    o.lat([(-600,10),(-600,42),(-596,44),(-560,40),(-500,28),(-470,22),(-300,22),(-296,30),(-120,32),(-110,24),(-40,22),(320,22),(324,24),(340,24),(342,17)],'metal_k',y,n=26);o.lat([(-590,38),(-560,20),(-560,.01)],'black',y,n=22);o.lat([(-290,30.4),(-288,33),(-130,33),(-128,30.4)],'wood',y,n=24);[o.lat([(z,33),(z+.2,34.6),(z+5,34.6),(z+5.2,33)],'wood_d',y,n=24) for z in(-270,-230,-190,-150)]
    o.lat([(342,17),(430,17),(434,24),(470,38),(500,42),(560,42),(720,17),(724,13),(752,13),(756,8),(L,5),(L,.01)],'succ',y,n=26);o.lat([(496,42.3),(504,42.8),(512,42.3)],'metal_y',y,n=26);o.lat([(722,14),(728,14.6),(750,14),(756,9)],'metal_k',y,n=18)
    o.ex([(-46,y-18),(34,y-18),(30,y-44),(6,y-56),(-30,y-56),(-46,y-40)],26,'metal_k',4,k=2);o.grip(-24,y-54,92,16,'wood_d',28,38,36,tex=0);o.trig(12,y-54,'steel',18,[(40,y-44),(40,y-72),(30,y-80),(-2,y-80),(-12,y-66)],'metal_k',11);o.ex([(-190,y-26),(-160,y-26),(-158,y-50),(-166,y-116),(-188,y-116),(-194,y-60)],26,'wood_d',9,k=4)
    o.ex([(60,y+18),(96,y+18),(92,y+58),(66,y+58)],8,'metal_k',1.4);o.ex([(-70,y+18),(-44,y+18),(-48,y+52),(-66,y+52)],8,'metal_k',1.4);o.bx(26,y+30,10,14,26,46,'metal_k',3);o.lat([(-40,8),(-44,16),(-20,16),(-12,13),(52,13),(60,18),(76,18),(76,15)],'black',y+58,28,22);o.lat([(74,.01),(74,15)],'lens',y+58,28,20);o.bx(28,y+58,20,30,30,34,'black',5);return o
X={
'gun':lambda:pistol(155,25,open_=1,sl='metal_k',fr='metal_k',gp='black',rail=0,ang=16),
'hgun':deagle,'rev':lambda:revolver(185,41,'metal_k','wood_d',1,1,2,vent=1),
'pdw':lambda:smg('muzi'),'smg':lambda:hk(320,50,'mp5','ret'),'shot':lambda:shot('870'),
'ash':lambda:ak(535,52,'black','poly',None,hg=1,mzl='cage',drum=1,r=11),
'rifle':lambda:ar(600,50,'quad',(120,300),stk='m4',mag=('st',30),fs=1,top='rail'),
'lever':lambda:rifle('lever'),'snip':lambda:rifle('m24'),'lmg':lambda:mg('m249'),'gl':mgl,'rpg':rpg,
'g17':lambda:pistol(142,25,ham=0,saf=0,fr='black',ang=20,gl=88,beav=6,trg='black'),
'k5':lambda:pistol(145,25,fr='metal_k',rail=0,ang=15,gl=88),
'p226':lambda:pistol(150,27,fr='metal_k',saf=0,ang=14,gl=92),
'cz75':lambda:pistol(157,22,fr='metal_k',rail=0,front=0,ang=18,gl=90,beav=13),
'm1911':lambda:pistol(164,24,sl='metal_k',fr='metal_k',gp='wood_d',rail=0,front=0,ang=14,gl=92,beav=15,sqg=0),
'usp':lambda:pistol(152,28,fr='black',ang=15,gl=96,front=0),
'fn57':lambda:pistol(152,27,sl='black',fr='black',ham=0,ang=17,gl=100,bar=5.2,trg='black'),
'm586':lambda:revolver(170,57,'chrome' if 0 else 'steel','black',1,1,2,vent=0),'m29':lambda:revolver(240,57,'metal_k','wood',1,1,1,vent=0,R=22),
'mp9':lambda:smg('mp9'),'uzi':lambda:smg('uzi'),'k7':lambda:ar(540,50,'m4',(120,214),stk='wire',mz=0,sup=1,fs=0,mag=('st',30)),
'mp5k':lambda:hk(197,50,'mp5k','cap'),'mac10':lambda:smg('mac10'),'ump':lambda:smg('ump'),'tom':lambda:smg('tom'),'p90':lambda:smg('p90'),'mp7':lambda:smg('mp7'),
'k2':lambda:ar(655,50,'m16',(120,326),stk='fold',fs=1,top='rail'),'k1a':lambda:ar(475,50,'m4',(120,240),stk='wire',fs=1,top='rail'),
'm16':lambda:ar(755,50,'m16',(120,390),stk='m16',fs=1,top='carry'),
'hk416':lambda:ar(615,50,'quad',(120,330),stk='m4',fs=2,mag=('st',30)),
'aug':lambda:bull('aug'),'famas':lambda:bull('famas'),'k3':lambda:mg('k3'),
'ak74':lambda:ak(655,50,'black','poly','74',mzl='74',mm='black'),'ak47':lambda:ak(655,50,'wood','wood','ak'),
'sks':lambda:rifle('sks'),'hb':lambda:ar(630,50,'slim',(120,280),stk='hb',mz=0,sup=1,fs=0,mag=('pm',30)),
'val':lambda:ak(692,50,'black','skel','val',hg=0,gas=0,sup=1,mm='black'),
'scar':lambda:ar(655,50,'slim',(120,340),col='cream' if 0 else 'metal_k',upper='sand' if 0 else 'cloth',stk='scar',mz='brk',mag=('box',20),fs=2),
'g3':lambda:hk(755,50,'g3','fix'),'m14':lambda:rifle('m14'),'m60':lambda:mg('m60'),'k14':lambda:rifle('k14'),
'svd':lambda:_svd(),'pkm':lambda:_pkm(),'garand':lambda:rifle('garand'),'awm':lambda:rifle('awm'),'m82':lambda:rifle('m82'),
'm4s':lambda:shot('m4s'),'spas':lambda:shot('spas'),'ksg':lambda:bull('ksg')}
def _svd():
    o=ak(940,50,'wood','thumb','svd',mzl='svd',svd=1,cover='metal_k');scope(o,-70,160,118,13,19,17,mt=(.32,.62),top=84);o.bx(12,84,40,8,26,110,'metal_k',2);return o
def _pkm():
    o=ak(790,50,'wood','pkm',None,mzl='cage',hg=0,cover='metal_k',r=10);y=50;o.ex([(0,y+24),(104,y+24),(104,y+48),(0,y+50)],52,'metal_k',5,k=2);bz=66;o.ex([(bz-58,y-42),(bz+58,y-42),(bz+58,y-120),(bz+50,y-128),(bz-50,y-128),(bz-58,y-120)],78,'succ',6,k=3);[o.bx(0,y-84,bz+d,79,60,3,'black',1) for d in(-28,0,28)]
    for i in range(8):o.lat([(-20,5.6),(26,5.6),(42,3),(48,.01)],'metal_y',y+34-i*9,-34-3*sin(i*.6),8,z0=46)
    o.strap(arc(160,y+36,44,20,160,12),14,9,'wood',3);gz=470
    for sg in(1,-1):o.strap([(gz+20,y-14),(gz-60,y-24),(gz-190,y-30)],6,8,'metal_k',2.4,sg*13);o.bx(sg*13,y-31,gz-196,12,10,18,'metal_k',2)
    return o
if __name__=='__main__':
    MN={m[0]:i for i,m in enumerate(json.load(open('/home/user/-/f/site/assets/world.json'))['mats'])};R={};ks=sys.argv[2:] or list(X)
    for k in ks:
        o=X[k]()
        if o.p:R['w_'+k]=o.pack(MN);P=np.array(R['w_'+k]['p']).reshape(-1,3);print(k,len(P),len(R['w_'+k]['i'])//3,P.min(0).round(3),P.max(0).round(3),flush=True)
    SL={'gun':45,'hgun':57,'rev':63,'pdw':78,'smg':103,'shot':78,'ash':106,'rifle':105,'lever':84,'snip':118,'lmg':110,'gl':134,'rpg':183,'g17':45,'k5':45,'p226':47,'cz75':42,'m1911':44,'usp':48,'fn57':47,'m586':79,'m29':79,'mp9':95,'uzi':96,'k7':105,'mp5k':103,'mac10':90,'ump':96,'tom':83,'p90':137,'mp7':95,'k2':105,'k1a':105,'m16':106,'hk416':103,'aug':112,'famas':122,'k3':110,'ak74':105,'ak47':105,'sks':89,'hb':90,'val':105,'scar':103,'g3':103,'m14':85,'m60':110,'k14':116,'svd':118,'pkm':105,'garand':85,'awm':116,'m82':138,'m4s':97,'spas':97,'ksg':110}
    json.dump({'g':R,'sl':SL},open(sys.argv[1],'w'))
