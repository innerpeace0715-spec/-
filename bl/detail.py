"""가까이서만 보이는 세부와, 차체 곡면에 맞춰 만든 전용 부품"""
import math,random,numpy as np
from mathutils import Vector
from car import Out
import wheels
NAME={'kgt':('KAZE','GT-4'),'ksx':('KAZE','SX-6'),'kr7':('KAZE','RE-7'),'nc4':('NORDT','C4'),'pik':('RANCH','R1500'),'gwg':('GROUT','G550'),'gwx':('GROUT','RS'),'opn':('GROUT','OPEN'),'cmp':('BELLE','BUS'),'cmr':('HANKYUL','CAMPER'),'ret':('BELLE','1300'),'rrl':('BELLE','MONTE'),'rcb':('BELLE','CABRIO'),'rds':('CARRERAS','R2'),'cab':('CARRERAS','C2'),'mcb':('BRONX','V8'),'lmr':('TORO','V10'),'hyr':('AETHER','R'),'drg':('BRONX','DRAG'),'gt3':('ROSSO','GT3'),'hyt':('AETHER','X'),'gtc':('ROSSO','GTC'),'rly':('HAEWON','RALLY A'),'sed':('HAEWON','GRANTIA'),'lux':('HAEWON','GRANTIA L'),'evs':('VOLTA','S'),'suv':('HAEWON','SORANG'),'evx':('VOLTA','X'),'rdx':('TORO','GRANDE'),'hat':('HAEWON','MORNING'),'evm':('VOLTA','mini'),'ral':('HAEWON','RALLY'),'ev':('VOLTA','E5'),'van':('HANKYUL','VAN'),'kei':('HAEWON','PIKO'),'mus':('BRONX','V8'),'drf':('KAZE','DR-1'),'por':('CARRERAS','C2'),'prs':('CARRERAS','RS'),'fer':('ROSSO','V8'),'fsp':('ROSSO','SPIDER'),'lam':('TORO','V10'),'hyp':('AETHER','R')}
def T(s,size=.07):return wheels.text(s,size)
def puttext(o,H,s,ax,cx,cy,sg,h,mat,surf,right=0):
    V,F,xm=T(s,.1);k=h/.07
    if xm*k>.62:k=.62/xm;
    x0=(-xm*k/2 if right==0 else 0 if right<0 else -xm*k);Q=[]
    for v in V:
        u=x0+v[0]*k;w=v[1]*k-h/2;a,b=((cx+u*sg,cy+w) if ax==2 else (cx-u*sg,cy+w));Q.append(tuple(surf(H,ax,a,b,sg,.006)[0]))
    d=(0,0,sg) if ax==2 else (sg,0,0)
    for f in F:
        P=[Q[i] for i in f];n=np.cross(np.subtract(P[1],P[0]),np.subtract(P[2],P[0]))
        if n@np.array(d)<0:P=P[::-1]
        o.tri(P,d,mat)
def details(O,H,D,q,surf,line,key):
    I=D['inf'];o=O[''];Wm,gc,F,B=I['Wm'],I['gc'],I['F'],I['B'];zf,rf,zr,rr=I['zf'],I['rf'],I['zr'],I['rr'];bl=D['c']['belt']
    if q>1:return
    n=[1,0][q]
    ln=lambda t,ax,P,sg,r,m,k=8,off=.0008:t.tube(line(H,ax,P,sg,off,k),r,m,4)
    if I['cab']:return
    # 디퓨저와 핀
    if not I['clad'] and I['exh']:
        for x in(-.36,-.18,0,.18,.36):o.rbox((x,gc+.088,B+.17),(.008,.036,.12),.004,'black',k=1)
        o.rbox((0,gc+.052,B+.25),(.46,.008,.16),.004,'gloss',k=1)
    if q:return
    # 라디에이터
    o.rbox((0,gc+.30,F-.20),(Wm*.50,.15,.012),.004,'metal_k',k=1)
    # 주유구 (전기차는 앞 펜더 충전구)
    zz,sg=(zr-.02,1) if I['exh'] else (zf-rf-.10,-1);yy=min(I['wy']+rr+.17,bl(zr)-.085) if I['exh'] else bl(zf)-.10
    if I['doors']==4 or I['exh']:ln(o,0,[(zz+.078*math.cos(a),yy+.066*math.copysign(abs(math.sin(a))**.7,math.sin(a))) for a in np.linspace(0,6.2832,15)],sg,.0022,'black',22)
    # 옆 표시등·반사판
    for s in(1,-1):
        z=zf+rf+.115
        if z<F-.16:ln(o,0,[(z-.045,gc+.33),(z+.045,gc+.335)],s,.010,'amber',4,.001)
        ln(o,2,[(s*Wm*.62,gc+.205),(s*Wm*.84,gc+.215)],-1,.010,'tail',6,.001)
        for x in(.24,.62):
            for g,y in((1,gc+.255),(-1,gc+.285)):
                p,nn=surf(H,2,s*Wm*x,y,g,.0005);o.sph(tuple(p),.011,'black',8,(1,1,.35))
        # 지붕 물받이 선
        if not I['open'] and not I['box']:ln(o,1,[(s*(I['Wt']-.050),I['wtop']-.04),(s*(I['Wt']-.050),I['rtop']+.02)],1,.0026,'black',9)
        # 문 아래 턱 장식
        ln(o,0,[(zf-rf-.13,gc+.115),(zr+rr+.13,gc+.115)],s,.0055,'gloss' if not D.get('chr') else 'chrome',14,.002)
    # 열쇠 구멍, 견인고리 덮개
    z,y=D['hdl'][0];p,_=surf(H,0,z-.125,y,-1,.001);O['_dl'].sph(tuple(p),.010,'chrome',8,(.4,1,1))
    ln(o,2,[(Wm*.40,gc+.16),(Wm*.40,gc+.215),(Wm*.48,gc+.215),(Wm*.48,gc+.16),(Wm*.40,gc+.16)],1,.0016,'black',9)
    # 높은 제동등·열선·뒤 와이퍼
    if not I['open']:
        if I['box']:
            yt,yb=I['H']-.19-I['slope'],bl(B)+.10
            for y in np.linspace(yb,yt,8):ln(o,2,[(-I['Wt']*.70,y),(I['Wt']*.70,y)],-1,.0013,'metal_k',6,-.010)
            P=line(H,2,[(.02,yb-.03),(-.30,yb+.02),(-.44,yb+.05)],-1,.014,6);o.tube(P,.007,'black',5);p=surf(H,2,.02,yb-.03,-1,.004)[0];o.sph(tuple(p),.024,'black',10,(1,1,.7))
            ln(o,2,[(-.16,I['H']-.105-I['slope']),(.16,I['H']-.105-I['slope'])],-1,.010,'tail',6,.012)
        elif not I['bed']:
            for z in np.linspace(I['rglass']+.10,I['rtop']-.10,8):ln(o,1,[(-I['Wt']*.80,z),(I['Wt']*.80,z)],1,.0013,'metal_k',7,-.010)
            ln(o,1,[(-.15,I['rtop']-.05),(.15,I['rtop']-.05)],1,.010,'tail',6,.001)
    # 이름표
    nm=NAME.get(key[4:])
    if nm:
        t=I['rt'];y=t-.105 if not I['box'] else I['ky']+.0
        yy=gc+.09+.50*(t-gc-.09)+.115 if I['bar'] else t-.15
        puttext(o,H,nm[0],2,Wm*.60,yy,-1,.034,'chrome',surf,-1);puttext(o,H,nm[1],2,-Wm*.60,yy,-1,.034,'chrome',surf,1)
# ---------------- 전용 부품
def G2(o,G,m,up=0):
    """한 겹만, 바깥을 보게"""
    P=np.array(G,float);a=len(o.p);b=len(o.i);o.grid(G,m);N=np.array(o.n[a:]).reshape(P.shape);c=P.mean(1,keepdims=True);d=P-c;s=(N*d).sum()
    if up or abs(s)<.02*np.abs(d).sum():s=(N*(P-np.stack([P[...,0]*0,P[...,1]*0+.35,P[...,2]*.75],-1))).sum()
    if s<0:
        o.n[a:]=[tuple(-np.array(v)) for v in o.n[a:]];t=o.i[b:]
        for k in range(0,len(t),3):t[k+1],t[k+2]=t[k+2],t[k+1]
        o.i[b:]=t
def kits(D,H,surf,line,key):
    I=D['inf'];R={};rnd=random.Random(key);Wm,gc,F,B=I['Wm'],I['gc'],I['F'],I['B'];zf,rf,zr,rr=I['zf'],I['rf'],I['zr'],I['rr'];bl=D['c']['belt'];wd=I['clad'] or I['bed'];wy=I['wy']
    def path(sg,y,k=0.93,n=11):
        ze=(zf+rf+.13) if sg>0 else (zr-rr-.13);zc=(F-.34) if sg>0 else (B+.34);S=[]
        for z in np.linspace(ze,zc,3):p,nn=surf(H,0,z,y,1);S.append((p,Vector((nn.x,0,nn.z)).normalized()))
        M=[]
        for x in np.linspace(Wm*k,-Wm*k,n):p,nn=surf(H,2,x,y,sg);M.append((p,Vector((nn.x,0,nn.z)).normalized()))
        fl=lambda a:[(Vector((-p.x,p.y,p.z)),Vector((-m.x,0,m.z))) for p,m in a[::-1]];return S+M+fl(S)
    def sweep(o,PT,sec,mat,flip=False):
        G=[[tuple(p+m*a+Vector((0,b,0))) for a,b in (sec(i/(len(PT)-1)) if callable(sec) else sec)] for i,(p,m) in enumerate(PT)];G2(o,G,mat)
    mt=lambda a:rnd.choice(a)
    def add(k,o):
        if o.i:R[k]=o
    # 앞
    for st in(1,2):
        o=Out();y=gc+.080
        if wd and st==2 or wd and I['bed']:
            z=F+.10;y0=gc+.10;h=I['nose']-gc
            o.tube([(-.62,y0+.02,F-.05),(-.62,y0+.06,z),(-.60,y0+h*.86,z-.02),(-.52,y0+h*1.0,z-.03),(.52,y0+h*1.0,z-.03),(.60,y0+h*.86,z-.02),(.62,y0+.06,z),(.62,y0+.02,F-.05)],.034,'chrome' if st==1 else 'black',10)
            o.tube([(-.62,y0+h*.42,z),(.62,y0+h*.42,z)],.028,'chrome' if st==1 else 'black',10);o.rbox((0,y0+.06,z-.03),(Wm*.80,.085,.05),.03,'black')
            for x in(-.30,.30):o.lathe if 0 else o.cyl((x,y0+h*.70,z+.05),.085,.07,'black',2,18);o.cyl((x,y0+h*.70,z+.088),.074,.01,'drl',2,18)
            for x in(-.34,.34):o.rbox((x,y0+.0,z+.02),(.022,.05,.05),.012,'red')
        else:
            e=rnd.uniform(.055,.075) if st==1 else rnd.uniform(.105,.14);m=mt(['gloss','carbon','paint']) if st==1 else 'carbon';PT=path(1,y)
            sweep(o,PT,lambda u,e=e:[(-.01,.030),(e*.8*(.55+.45*math.sin(math.pi*u)**.5),.012),(e*(.55+.45*math.sin(math.pi*u)**.5),.002),(e*.9*(.55+.45*math.sin(math.pi*u)**.5),-.012),(-.02,-.016)],m)
            if st==2:
                for s in(1,-1):
                    p,n=PT[3 if s>0 else -4];o.rbox((p.x+s*.02,y+.045,p.z+.03),(.006,.050,.09),.004,'carbon',k=1)
                    o.tube([(s*.34,y+.01,F+.05),(s*.34,y+.17,F-.02)],.006,'steel',5)
        add('lip%d'%st,o)
    # 옆 치마·발판
    for st in(1,2):
        o=Out();y=gc+.05
        for s in(1,-1):
            PT=[]
            for z in np.linspace(zf-rf-.10,zr+rr+.10,9):p,n=surf(H,0,z,y,s);PT.append((p,Vector((s,0,0))))
            if wd:
                e=.13
                for z0 in[(zf-rf-.16),(zr+rr+.16)]:pass
                o.tube([(p.x+s*(.03 if i in(0,8) else e),y-.035,p.z) for i,(p,n) in enumerate(PT)],.036,'chrome' if st==1 else 'black',10)
                if st==2:
                    for i in(2,3,5,6):o.rbox((PT[i][0].x+s*e,y-.0,PT[i][0].z),(.05,.008,.12),.006,'alu')
            else:
                e=rnd.uniform(.03,.045) if st==1 else rnd.uniform(.07,.095);m='paint' if st==1 and rnd.random()<.5 else 'gloss' if st==1 else 'carbon'
                sweep(o,PT,[(-.012,.075),(e*.35,.050),(e,.004),(e*.95,-.012),(-.03,-.020)],m)
                if st==2:p=PT[-1][0];o.rbox((p.x+s*.045,y+.055,p.z+.05),(.006,.065,.085),.004,'carbon',k=1)
        add('skr%d'%st,o)
    # 펜더
    for st in(1,2):
        o=Out();ext=(.035 if st==1 else .075)*(1.15 if wd else 1);bw=.075 if st==1 else .125
        for z0,y0,r,lab in((zf,wy,rf,'f'),(zr,I['wy2'],rr,'r')):
            r=r+.060
            for s in(1,-1):
                G=[];BT=[];a0=math.asin(max(-.9,min(.5,(gc+.075-y0)/r)))
                for a in np.linspace(a0,math.pi-a0,19):
                    ca,sa=math.cos(a),math.sin(a);out,no=surf(H,0,z0+ca*(r+bw),y0+sa*(r+bw),s,.003);mid,_=surf(H,0,z0+ca*(r+bw*.45),y0+sa*(r+bw*.45),s);inn,_=surf(H,0,z0+ca*(r+.012),y0+sa*(r+.012),s)
                    if abs(out.x)<Wm*.62:out=Vector((s*Wm*.62,out.y,out.z))
                    xo=max(abs(inn.x),abs(mid.x))+ext;G.append([(out.x,out.y,out.z),(s*(abs(mid.x)+ext*.80),mid.y,mid.z),(s*xo,y0+sa*(r+.006),z0+ca*(r+.006)),(s*(xo-.004),y0+sa*(r-.012),z0+ca*(r-.012)),(s*(xo-ext-.05),y0+sa*(r-.012),z0+ca*(r-.012))]);BT.append((s*(abs(mid.x)+ext*.80+.001),mid.y,mid.z))
                m='black' if wd else 'paint';G2(o,G,m)
                if st==2:
                    for b in BT[2:-2:2]:o.sph(b,.011,'steel',6,(.6,1,1))
        add('fen%d'%st,o)
    # 뒤
    for st in(1,2):
        o=Out();y=gc+.150
        if wd:
            o.rbox((0,y+.10,B-.05),(Wm*.86,.075,.06),.03,'chrome' if st==1 else 'black');
            for s in(1,-1):o.rbox((s*.40,y+.08,B-.13),(.022,.05,.05),.012,'red');o.cyl((s*.62,y+.10,B-.115),.05,.02,'drl' if st==2 else 'tail',2,14)
            if st==2:o.rbox((0,y-.03,B-.12),(.05,.04,.09),.012,'black');o.sph((0,y+.03,B-.19),.034,'chrome',10)
        else:
            e=.05 if st==1 else .11;m=mt(['gloss','carbon']) if st==1 else 'carbon';PT=path(-1,y,.86);sweep(o,PT,lambda u,e=e:[(-.01,.02),(e*.7*math.sin(math.pi*u)**.4,-.02),(e*math.sin(math.pi*u)**.4,-.055),(-.12,-.075)],m)
            nf=rnd.choice([4,5,6] if st==1 else [6,7,8]);wf=Wm*(.42 if st==1 else .56)
            for k in range(nf):x=-wf+2*wf*k/(nf-1);o.rbox((x,y-.060,B+.105),(.006,.036 if st==1 else .055,.13 if st==1 else .155),.004,m,k=1)
            if st==2:o.rbox((0,y+.02,B-.045),(.05,.022,.012),.006,'tail')
        add('dif%d'%st,o)
    # 뒷날개
    for st in(1,2,3):
        o=Out()
        if I['open'] and I['bed']:pass
        if I['bed']:
            if st==1:
                h=I['H']-.02
                for z in(I['rglass']-.20,):o.tube([(-Wm*.70,I['tail']-.05,z),(-Wm*.62,h-.10,z+.02),(-Wm*.50,h,z+.03),(Wm*.50,h,z+.03),(Wm*.62,h-.10,z+.02),(Wm*.70,I['tail']-.05,z)],.036,'chrome',10)
                for s in(1,-1):o.tube([(s*Wm*.60,h-.12,I['rglass']-.18),(s*Wm*.68,I['tail'],I['rglass']-.95)],.030,'chrome',8)
            elif st==2:o.rbox((0,I['tail']+.015,(I['rglass']+B)/2-.02),(Wm*.80,.022,(I['rglass']-B)/2-.10),.016,'black');[o.rbox((0,I['tail']+.04,B+.25+k*.26),(Wm*.78,.006,.006),.003,'gloss',k=1) for k in range(4)]
            else:
                for s in(1,-1):
                    for z in(I['rglass']-.25,B+.35):o.tube([(s*Wm*.78,I['tail'],z),(s*Wm*.74,I['tail']+.42,z)],.02,'black',6)
                    o.tube([(s*Wm*.74,I['tail']+.42,I['rglass']-.20),(s*Wm*.74,I['tail']+.42,B+.30)],.024,'black',8)
                for k in range(5):z=I['rglass']-.25+(B+.35-I['rglass']+.25)*k/4;o.tube([(-Wm*.74,I['tail']+.42,z),(Wm*.74,I['tail']+.42,z)],.018,'black',6)
        else:
            box=I['box'];zw=B+(.16 if not box else .12);w=(Wm*.78 if not box else I['Wt']*.92)
            if st==1:# 덕테일·지붕 날개
                h=rnd.uniform(.055,.10);G=[]
                for x in np.linspace(-w,w,15):
                    p,_=surf(H,1,x,zw+.05,1);e=1-(abs(x)/w)**4*.55
                    if box:G.append([(x,p.y+.004,p.z+.14),(x,p.y+.022*e,p.z+.02),(x,p.y+.030*e,p.z-.18-h),(x,p.y+.018*e,p.z-.185-h),(x,p.y-.010,p.z-.06),(x,p.y-.03,p.z-.02)])
                    else:G.append([(x,p.y+.002,p.z+.13),(x,p.y+h*.45*e,p.z+.03),(x,p.y+h*1.1*e,p.z-.09),(x,p.y+h*1.0*e,p.z-.10),(x,p.y-.02,p.z-.07)])
                m=mt(['paint','carbon']);G2(o,G,m)
            else:
                yb_=surf(H,1,0,zw+.10,1)[0].y;hh=(.17 if st==2 else .33)*(1 if not box else .6);yw=yb_+hh;zc=zw-(.02 if st==2 else .10);W=(Wm*.80 if st==2 else Wm*.95);c=.13 if st==2 else .19;m='paint' if st==2 and rnd.random()<.5 else 'carbon'
                G=[[(x,yw+a+(.0 if st==2 else .03*math.cos(x/W*1.57)),zc+b*c) for a,b in((-.006,1.0),(.014,.72),(.020,.1),(.034,-.85),(.044,-1.0),(.034,-.98),(.008,-.6),(-.010,.2))] for x in np.linspace(-W,W,15)];G2(o,G,m)
                if st==3:G=[[(x,yw+.07+a,zc-c*.78+b*.06) for a,b in((-.004,1),(.012,.3),(.040,-1),(.030,-.95),(.0,.0))] for x in np.linspace(-W,W,9)];G2(o,G,m)
                for s in(1,-1):
                    o.rbox((s*W,yw+.012,zc-.02),(.005,.05 if st==2 else .105,c*1.05),.004,'carbon',k=1);p=surf(H,1,s*W*.55,zw+.12,1)[0]
                    if st==2:o.tube([tuple(p),(p.x,(p.y+yw)/2,zc+.05),(p.x,yw-.004,zc+.0)],[.05,.035,.04],m,8,.22)
                    else:o.tube([(p.x,p.y-.01,zw+.22),(p.x,p.y+.18,zw+.20),(p.x,yw+.09,zc+.14),(p.x,yw+.075,zc+.03),(p.x,yw+.01,zc)],[.045,.038,.03,.025,.02],'gloss',8,.20)
        add('wng%d'%st,o)
    # 보닛 (보닛과 함께 열린다)
    if D.get('hood') and not I['cab']:
        za,zb=I['h0'],I['h1'];zm=(za+zb)/2
        for st in(1,2):
            o=Out()
            sf=lambda x,z,h=0:tuple(surf(H,1,x,z,1,h)[0])
            if st==1:
                x0=Wm*rnd.uniform(.26,.36);L=(zb-za)*rnd.uniform(.20,.28);n=rnd.choice([4,5,6]);wv=Wm*rnd.uniform(.13,.18)
                for s in(1,-1):
                    G=[[sf(s*x0+u*wv,zm+v*L*.55,.003) for u in(-1,0,1)] for v in np.linspace(-1,1,5)];G2(o,G,'black')
                    for k in range(n):
                        z=zm+L*.5*(1-2*k/(n-1));G=[[sf(s*x0+u*wv*1.02,z+d,h) for u in np.linspace(-1,1,4)] for d,h in((.035,.004),(.0,.024),(-.018,.028),(-.022,.020))];G2(o,G,'gloss')
            else:
                w0=Wm*rnd.uniform(.24,.34);hh=rnd.uniform(.055,.085);L=(zb-za)*.42;zq=zm+(zb-za)*rnd.uniform(-.12,.02);G=[]
                for u in np.linspace(-1,1,13):
                    L_=[]
                    for v in np.linspace(0,1,9):
                        e=(1-abs(u)**5)*(math.sin(min(1,v*1.0)*math.pi/2) if 1 else 1);L_.append(sf(u*w0*(1-.16*(1-v)),zq-L*.5+v*L*1.0,hh*e+.002))
                    G.append(L_)
                m=mt(['paint','carbon']);G2(o,G,m,1)
                fr=[g[-1] for g in G];lo=[sf(u*w0,zq+L*.5,.003) for u in np.linspace(-1,1,13)]
                for a in range(12):o.tri([(fr[a][0],fr[a][1]-.012,fr[a][2]-.012),(fr[a+1][0],fr[a+1][1]-.012,fr[a+1][2]-.012),lo[a+1],lo[a]],(0,.2,1),'black')
                o.tube(fr,.007,'gloss',6)
            add('hod%d'%st,o)
    # 지붕
    if not I['open']:
        zt=I['wtop'];ze=I['rtop'] if not I['box'] else B+.45;yr=lambda x,z:surf(H,1,x,z,1)[0].y
        for st in(1,2):
            o=Out()
            if wd or key[4:] in('van','cmp','ral','rrl','kei'):
                x=I['Wt']*.82;z0,z1=zt-.22,max(ze+.05,zt-2.1);h=max(yr(0,z0-.2),yr(0,(z0+z1)/2))+.075
                if st==1:
                    for s in(1,-1):o.tube([(s*x,h,z0),(s*x,h,z1)],.020,'black',8);[o.tube([(s*x,yr(s*x*.95,z)-.01,z),(s*x,h,z)],.016,'black',6) for z in(z0-.1,z1+.1)]
                    for k in range(9):z=z0+(z1-z0)*k/8;o.tube([(-x,h,z),(x,h,z)],.012,'alu',6)
                    for s in(1,-1):o.tube([(s*x,h+.11,z0),(s*x,h+.11,z1)],.012,'black',6)
                    for z in(z0,z1):o.tube([(-x,h+.11,z),(x,h+.11,z)],.012,'black',6);[o.tube([(s*x,h,z),(s*x,h+.11,z)],.012,'black',5) for s in(1,-1)]
                    o.rbox((-.16,h+.13,(z0+z1)/2+.2),(.30,.11,.36),.04,'black');o.rbox((.34,h+.10,(z0+z1)/2-.1),(.13,.085,.28),.03,'metal_r')
                else:
                    o.rbox((0,yr(0,zt-.12)+.055,zt-.05),(I['Wt']*.80,.040,.035),.014,'gloss')
                    for k in range(10):o.rbox((-I['Wt']*.70+k*I['Wt']*1.4/9,yr(0,zt-.12)+.055,zt-.012),(I['Wt']*.058,.026,.006),.004,'drl',k=1)
            elif st==1:
                for k in range(8):
                    x=(k-3.5)/3.5*I['Wt']*.70;y=yr(x,ze+.02);o.tri([(x,y+.075,ze-.05),(x+.004,y-.002,ze-.07),(x+.004,y-.002,ze+.07)],(1,.2,0),'carbon');o.tri([(x,y+.075,ze-.05),(x-.004,y-.002,ze+.07),(x-.004,y-.002,ze-.07)],(-1,.2,0),'carbon')
            else:
                zc=zt-.30;G=[]
                for u in np.linspace(-1,1,11):G.append([(u*.17*(1-.25*(1-v)),yr(0,zc-.25+v*.42)+.002+(1-abs(u)**4)*.095*math.sin(v*1.57),zc-.25+v*.42) for v in np.linspace(0,1,7)])
                G2(o,G,'carbon');o.rbox((0,yr(0,zc+.1)+.036,zc+.135),(.135,.030,.006),.004,'black',k=1);o.tube([g[-1] for g in G],.008,'gloss',6)
            add('rof%d'%st,o)
    # 옆 흡입구·카나드·루버
    for st in(1,2):
        o=Out()
        if wd:# 스노클·흙받이
            if st==1:
                x=surf(H,1,Wm*.72,I['cowl']+.35,1)[0];o.tube([(Wm*.80,x.y-.03,I['cowl']+.42),(Wm*.86,x.y+.05,I['cowl']+.30),(Wm*.80,x.y+.12,I['cowl']+.10),(I['Wt']+.02,I['H']-.12,I['wtop']+.10),(I['Wt'],I['H']+.02,I['wtop']+.0)],.042,'black',10);o.cyl((I['Wt'],I['H']+.08,I['wtop']-.01),.062,.13,'black',2,14)
            else:
                for s in(1,-1):
                    for z in(zf-rf-.10,zr-rr-.10):o.rbox((s*Wm*.86,gc-.04,z),(.15,.17,.006),.004,'black')
        elif st==1:# 카나드
            for s in(1,-1):
                for k,(y,l) in enumerate(((gc+.20,.20),(gc+.32,.16))):
                    p,n=surf(H,2,s*Wm*.84,y,1);p2,_=surf(H,0,p.z-l,y+.035,s);a,b=Vector(p),Vector(p2);out=Vector((s*.065,.0,.02));P=[a-n*.01,a+out*.6,b+Vector((s*.05,.03,0)),b-Vector((s*.01,0,0))]
                    nn=(P[1]-P[0]).cross(P[2]-P[0]).normalized();nn=nn if nn.y>0 else -nn;t=nn*.006
                    for q_ in([v+t for v in P],[v-t for v in P]):o.tri(q_,tuple(nn),'carbon');o.tri(q_[::-1],tuple(-nn),'carbon')
        else:# 뒤 펜더 흡입구 + 뒷유리 살
            z1=zr+rr+.17;y1=min(bl(zr)-.22,wy+rr*.9);L=.34
            for s in(1,-1):
                G=[]
                for v in np.linspace(-1,1,9):G.append([tuple(surf(H,0,z1-L*.35+u*L,y1+v*.085*(.55+.45*u),s,.002+(1-abs(v)**4)*.045*math.sin(u*1.57))[0]) for u in np.linspace(0,1,7)])
                G2(o,G,'paint');fr=[g[-1] for g in G];o.tube(fr,.006,'gloss',6);p=[tuple(surf(H,0,z1-L*.35+L,y1+v*.085,s,.004)[0]) for v in np.linspace(-1,1,9)]
                for a in range(8):o.tri([fr[a],fr[a+1],p[a+1],p[a]][::s],(s*.3,0,1),'black')
            if not I['box'] and not I['open']:
                for z in np.linspace(I['rglass']+.12,I['rtop']-.05,6):
                    w=I['Wt']*.86;G=[[tuple(surf(H,1,x,z+d,1,h)[0]) for x in np.linspace(-w,w,7)] for d,h in((.045,.012),(-.03,.040),(-.04,.034))];G2(o,G,'gloss')
        add('sid%d'%st,o)
    return R

def seat(o,x,y,z,m='leather',w=.25):
    o.rbox((x,y,z),(w,.075,.26),.055,m);o.rbox((x,y+.36,z-.27),(w*.96,.33,.075),.06,m,None);o.rbox((x,y+.76,z-.30),(w*.48,.085,.05),.04,m)
    for s in(1,-1):o.rbox((x+s*w*.92,y+.05,z),(.035,.075,.24),.03,m);o.rbox((x+s*w*.92,y+.34,z-.24),(.035,.26,.085),.03,m)
    o.rbox((x,y-.13,z),(w*.8,.06,.22),.02,'black')
def dash(o,y,z,w,scr=1):
    o.rbox((0,y,z),(w,.10,.17),.06,'black');o.rbox((0,y-.16,z+.05),(w*.96,.12,.12),.04,'black');o.rbox((w*.42,y+.09,z-.05),(.17,.035,.09),.03,'black');o.rbox((0,y+.03,z-.175),(.16,.075,.012),.01,'screen' if scr else 'gloss')
    for x in(-w*.86,-w*.24,w*.24,w*.86):o.rbox((x,y+.01,z-.172),(.055,.030,.010),.008,'chrome');o.rbox((x,y+.01,z-.180),(.045,.020,.008),.006,'black')
def cabin(k):
    """실내가 없던 차의 실내"""
    o=Out()
    if k in('car_trk','car_box'):
        o.rbox((0,.80,1.75),(.72,.03,.62),.01,'black');seat(o,.38,1.0,1.62,'cloth');seat(o,-.40,1.0,1.62,'cloth',.22);o.rbox((-.02,1.02,1.60),(.13,.08,.24),.03,'cloth');dash(o,1.18,2.20,.66,0);o.tube([(.08,.82,1.98),(.08,1.10,1.94)],.012,'chrome',6);o.sph((.08,1.12,1.94),.03,'black',10)
    elif k=='car_bug':
        o.rbox((0,.36,-.1),(.56,.03,.75),.01,'black');seat(o,.29,.50,-.18,'black',.21);seat(o,-.29,.50,-.18,'black',.21);dash(o,.80,.48,.52,0)
    return o
