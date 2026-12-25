from car import *
import detail
KEY=['']
def surf(H,ax,a,b,sg=1,off=0):
    """투영 좌표에서 차 표면 점 찾기"""
    if ax==0:o,d=Vector((sg*2.5,b,a)),Vector((-sg,0,0))
    elif ax==1:o,d=Vector((a,3,b)),Vector((0,-1,0))
    else:o,d=Vector((a,b,sg*4)),Vector((0,0,-sg))
    h=H.bvh.ray_cast(o,d)
    if h[0] is None:h=H.bvh.find_nearest(o+d*1.6)
    n=H.nrm(h[0]);return h[0]+n*off,n
def line(H,ax,P,sg,off,k=14):
    P=np.array(P,float);s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))];return [tuple(surf(H,ax,float(np.interp(t,s,P[:,0])),float(np.interp(t,s,P[:,1])),sg,off)[0]) for t in np.linspace(0,s[-1],k)]
def common(O,H,D,q):
    o=O[''];c=D['c'];dz=D['door'][0][0]
    # 사이드미러
    mz,my=D['mir'];n=[14,10,6][q]
    for sg,k in((-1,'_dl'),(1,'_dr')):
        t=O[k] if q<2 else o;p,_=surf(H,0,mz,my,sg);X=sg
        t.tube([(p.x-X*.02,p.y+.0,p.z+.01),(p.x+X*.05,p.y+.03,p.z),(p.x+X*.075,p.y+.045,p.z-.005)],[.028,.02,.02],'gloss',8,1.0)
        cx,cy,cz=p.x+X*.128,p.y+.075,p.z-.005
        G=[]
        for f in np.linspace(0,2*math.pi,n*2,endpoint=False):
            L=[]
            for a in np.linspace(.02,math.pi*.62,7):
                r=math.sin(min(a,math.pi/2));co,si=math.cos(f),math.sin(f);e=.62;L.append((cx+X*.105*r*math.copysign(abs(co)**e,co),cy+.062*r*math.copysign(abs(si)**e,si),cz+.085*math.cos(a)))
            G.append(L)
        t.grid(G,'paint' if not D.get('mirb') else 'gloss',close=True,flip=X>0)
        # 거울면
        c_=[g[-1] for g in G];zz=c_[0][2]+.004;t.tri([(a*.94+cx*.06,b*.92+cy*.08,zz) for a,b,_ in (c_ if X>0 else c_[::-1])],(0,0,-1),'alloy')
        if q==0:t.tube([(cx+X*.02,cy-.012,cz+.083),(cx+X*.07,cy-.010,cz+.066),(cx+X*.103,cy-.004,cz+.02)],.0045,'amber',6)
    # 손잡이
    if q<2:
        for sg,k in((-1,'_dl'),(1,'_dr')):
            for i,(z,y) in enumerate(D['hdl']):
                p,nn=surf(H,0,z,y,sg);t=O[k] if i==0 else o;L=[surf(H,0,z+u*.095,y,sg,.004+.018*(1-(abs(u))**4))[0] for u in np.linspace(-1,1,9)];t.tube([tuple(v) for v in L],[.004,.009,.0105,.0105,.0105,.0105,.0105,.009,.004],'chrome' if D.get('chr') else 'paint',8,.8)
                L=[surf(H,0,z+u*.075,y-.002,sg,.0012)[0] for u in np.linspace(-1,1,5)];t.tube([tuple(v) for v in L],.013,'black',6,.1)
    # 앞유리 와이퍼
    if q==0:
        yb=D['ws'][0][1];wx=abs(D['ws'][0][0])*.93
        for a,b in((-.62,.02),(.05,.66)):
            L=[surf(H,1,u*wx,yb-.05-.05*abs(u-a),1,.012)[0] for u in np.linspace(a*.9,b*.9,8)];o.tube([tuple(v) for v in L],.006,'black',5);p=surf(H,1,(a+b)/2*wx,yb+.02,1,.004)[0];o.tube([tuple(p),tuple(L[4])],.007,'black',5)
    # 천장 안테나
    if q<2 and D.get('fin',1):
        z=D['finz'];p=surf(H,1,0,z,1)[0];o.tri([(0,p.y+.055,z-.075),(.012,p.y,z-.08),(.016,p.y,z),(0,p.y-.002,z+.08)],(.95,.3,0),'gloss');o.tri([(0,p.y+.055,z-.075),(0,p.y-.002,z+.08),(-.016,p.y,z),(-.012,p.y,z-.08)],(-.95,.3,0),'gloss')
    # 번호판
    for sg,(y,off,wd) in((1,D['pf']),(-1,D['pr'])):
        p=surf(H,2,0,y,sg)[0];z=p.z+sg*off
        if wd>0:
            o.rbox((0,y,z),(wd/2+.012,.066,.008),.004,'black',k=1);Q=[(-wd/2,y-.055,z+sg*.0095),(wd/2,y-.055,z+sg*.0095),(wd/2,y+.055,z+sg*.0095),(-wd/2,y+.055,z+sg*.0095)];U=[(1,0),(0,0),(0,1),(1,1)] if sg<0 else [(0,0),(1,0),(1,1),(0,1)]
            if sg<0:Q=Q[::-1];U=U[::-1]
            o.tri(Q,(0,0,sg),'plate',U)
    # 배기구
    for x,y in D.get('exh',[]):
        for s in(1,-1):
            p=surf(H,2,s*x,y+.05,-1)[0];G=[[(s*x+math.cos(a)*r*1.35,y+math.sin(a)*r*.8,p.z+z) for z,r in((.10,.040),(.006,.043),(.002,.040),(.006,.036),(.09,.034))] for a in np.linspace(0,2*math.pi,16,endpoint=False)];o.grid(G,'chrome',close=True);o.tri([(s*x+math.cos(a)*.052,y+math.sin(a)*.031,p.z+.07) for a in np.linspace(2*math.pi,0,12,endpoint=False)],(0,0,-1),'black')
def lamps(O,H,D,q):
    o=O['']
    for sg in(1,-1):
        for x,y in D['proj']:
            p,n=surf(H,2,sg*x,y,1);z=p.z-.03;R=.030
            G=[[(p.x+math.cos(a)*r,y+math.sin(a)*r,z+d) for d,r in((-.02,R*.55),(.006,R),(.012,R),(.012,R*.86))] for a in np.linspace(0,2*math.pi,[16,8,6][q],endpoint=False)]
            if q<2:o.grid(G,'chrome',close=True,flip=True);o.sph((p.x,y,z+.0),R*.84,'lens',[14,8,6][q],(1,1,.6))
        for P,r in D['drl']:
            L=line(H,2,[(sg*x,y) for x,y in P],1,-.006,[18,9,4][q]);o.tube(L,r,'drl',6 if q else 8,1)
        for P,r in D.get('tail',[]):
            L=line(H,2,[(sg*x,y) for x,y in P],-1,.002,[18,9,4][q]);o.tube(L,r,'tail',6 if q else 8,1)
def slats(O,H,P,n,mat,sg=1,vert=False,dep=.02,r=.006):
    """흡입구 살"""
    P=np.array(P);o=O[''];x0,y0=P.min(0);x1,y1=P.max(0)
    def span(v,ax):
        c=[]
        for a,b in zip(P,np.roll(P,-1,0)):
            if (a[ax]-v)*(b[ax]-v)<0:c.append(a[1-ax]+(b[1-ax]-a[1-ax])*(v-a[ax])/(b[ax]-a[ax]))
        return sorted(c)
    for k in range(1,n):
        if vert:
            v=x0+(x1-x0)*k/n;c=span(v,0)
            if len(c)>1:o.tube([tuple(surf(H,2,v,y,sg,-dep)[0]) for y in np.linspace(c[0]+.004,c[-1]-.004,4)],r,mat,5)
        else:
            v=y0+(y1-y0)*k/n;c=span(v,1)
            if len(c)>1:o.tube([tuple(surf(H,2,x,v,sg,-dep)[0]) for x in np.linspace(c[0]+.004,c[-1]-.004,10)],r,mat,5)

# ---------------- 차종 설계
FR={ # 앞모습: 폭(차 폭 대비)과 높이(범퍼 아래 0, 보닛 끝 1)
'hex':dict(gr=[(-.525,.76),(-.572,.63),(-.42,.42),(.42,.42),(.572,.63),(.525,.76)],hl=[(.525,.78),(.588,.645),(.84,.69),(.95,.81),(.95,.91),(.755,.865)],it=[(-.63,.06),(-.525,.26),(.525,.26),(.63,.06)],vt=[(.69,.09),(.755,.40),(.875,.47),(.885,.16)],pr=[(.69,.768),(.80,.795)],dr=[([(.562,.755),(.614,.688),(.83,.728),(.93,.822)],.006)],sl='chrome'),
'suv':dict(gr=[(-.50,.86),(-.56,.70),(-.47,.44),(.47,.44),(.56,.70),(.50,.86)],hl=[(.60,.50),(.62,.70),(.90,.74),(.93,.60),(.86,.48)],it=[(-.60,.08),(-.52,.28),(.52,.28),(.60,.08)],vt=[(.68,.10),(.72,.34),(.88,.36),(.88,.14)],pr=[(.72,.61),(.82,.62)],dr=[([(.58,.86),(.75,.89),(.95,.90)],.011),([(.63,.53),(.63,.69)],.006)],sl='gloss',vert=1,n=13),
'ev':dict(gr=None,hl=[(.52,.80),(.50,.73),(.86,.70),(.96,.76),(.96,.86),(.80,.85)],it=[(-.62,.07),(-.50,.36),(.50,.36),(.62,.07)],vt=[(.72,.10),(.74,.42),(.86,.46),(.88,.16)],pr=[(.68,.77),(.80,.775)],dr=[([(0,.845),(.45,.84),(.80,.835),(.94,.83)],.007)],sl='gloss'),
'cute':dict(gr=[(-.40,.66),(-.44,.56),(-.38,.50),(.38,.50),(.44,.56),(.40,.66)],hl=[(.56,.52),(.54,.72),(.66,.86),(.84,.86),(.94,.72),(.90,.54),(.72,.46)],it=[(-.62,.08),(-.52,.34),(.52,.34),(.62,.08)],vt=[(.74,.12),(.74,.30),(.86,.32),(.86,.14)],pr=[(.73,.67)],dr=[([(.60,.56),(.58,.70),(.67,.81),(.82,.81),(.90,.70),(.86,.57),(.72,.51),(.60,.56)],.007)],sl='gloss'),
'sport':dict(gr=[(-.44,.50),(-.55,.34),(-.40,.08),(.40,.08),(.55,.34),(.44,.50)],hl=[(.56,.84),(.60,.70),(.80,.66),(.95,.74),(.95,.92),(.80,.90)],it=None,vt=[(.62,.12),(.64,.46),(.80,.54),(.92,.46),(.90,.16)],pr=[(.70,.775),(.80,.79)],dr=[([(.60,.80),(.63,.725),(.80,.695),(.92,.77)],.006)],sl='gloss',n=7),
'por':dict(gr=None,hl=[(.55,.70),(.56,.88),(.66,1.0),(.80,1.0),(.89,.88),(.88,.70),(.78,.60),(.65,.60)],it=[(-.40,.10),(-.36,.34),(.36,.34),(.40,.10)],vt=[(.50,.12),(.52,.40),(.84,.46),(.88,.18)],pr=[(.72,.80)],dr=[([(.62,.72),(.62,.80)],.008),([(.82,.72),(.82,.80)],.008),([(.68,.90),(.76,.90)],.008),([(.68,.67),(.76,.67)],.008)],sl='gloss'),
'lam':dict(gr=[(-.34,.40),(-.46,.20),(-.40,.05),(.40,.05),(.46,.20),(.34,.40)],hl=[(.60,.86),(.68,.66),(.90,.62),(.95,.70),(.95,.88)],it=None,vt=[(.52,.06),(.60,.52),(.88,.52),(.93,.30),(.90,.08)],pr=[(.80,.72)],dr=[([(.655,.82),(.72,.71),(.90,.665)],.007),([(.72,.71),(.76,.80)],.006)],sl='gloss',n=5)}
FR['blade']=dict(gr=[(-.46,.56),(-.52,.40),(-.44,.12),(.44,.12),(.52,.40),(.46,.56)],hl=[(.58,.72),(.60,.62),(.82,.58),(.96,.66),(.96,.80),(.86,.76)],it=[(-.40,.66),(-.42,.72),(.42,.72),(.40,.66)],vt=[(.62,.12),(.60,.42),(.86,.44),(.92,.18)],pr=[(.70,.665),(.82,.665)],dr=[([(.60,.70),(.80,.655),(.94,.70)],.007),([(.66,.625),(.80,.60)],.005)],sl='gloss',n=6)
FR['oval']=dict(gr=[(-.36,.30),(-.42,.22),(-.36,.10),(.36,.10),(.42,.22),(.36,.30)],hl=[(.56,.66),(.58,.56),(.84,.52),(.95,.58),(.95,.70),(.80,.72)],it=None,vt=[(.54,.12),(.56,.30),(.78,.34),(.86,.16)],pr=[(.68,.62),(.80,.62)],dr=[([(.59,.585),(.84,.55),(.93,.60)],.007)],sl='gloss',n=4)
FR['long']=dict(gr=[(-.30,.48),(-.38,.34),(-.34,.10),(.34,.10),(.38,.34),(.30,.48)],hl=[(.54,.66),(.62,.54),(.90,.62),(.96,.78),(.96,.90),(.74,.76)],it=None,vt=[(.44,.12),(.50,.40),(.82,.48),(.90,.22)],pr=[(.70,.63),(.83,.69)],dr=[([(.57,.645),(.64,.575),(.88,.65),(.94,.80)],.007)],sl='gloss',n=5)
FR['nord']=dict(gr=[(-.62,.62),(-.66,.50),(-.60,.38),(.60,.38),(.66,.50),(.62,.62)],hl=[(.64,.76),(.66,.62),(.88,.62),(.96,.72),(.96,.84),(.84,.80)],it=[(-.50,.08),(-.44,.28),(.44,.28),(.50,.08)],vt=[(.62,.10),(.68,.46),(.80,.50),(.92,.20)],pr=[(.73,.70),(.85,.715)],dr=[([(.66,.65),(.68,.73),(.78,.74)],.007),([(.79,.65),(.80,.735),(.92,.76)],.007)],sl='gloss',n=11,vert=1)
FR['gcl']=dict(gr=[(-.50,.52),(-.50,.80),(.50,.80),(.50,.52)],hl=[(.60+.17+.17*math.cos(a),.67+.155*math.sin(a)) for a in np.linspace(0,6.283,17)[:-1]],it=[(-.55,.10),(-.52,.28),(.52,.28),(.55,.10)],vt=[(.68,.12),(.68,.30),(.88,.30),(.88,.12)],pr=[(.77,.67)],dr=[([(.77+.135*math.cos(a),.67+.125*math.sin(a)) for a in np.linspace(0,6.283,20)],.008)],sl='gloss',n=4)
FR['cls']=dict(gr=[(-.46,.46),(-.54,.56),(-.46,.70),(.46,.70),(.54,.56),(.46,.46)],hl=[(.78+.135*math.cos(a),.72+.185*math.sin(a)) for a in np.linspace(0,6.283,17)[:-1]],it=None,vt=[(.72,.38),(.72,.46),(.86,.46),(.86,.38)],pr=[(.78,.72)],dr=[([(.78+.125*math.cos(a),.72+.172*math.sin(a)) for a in np.linspace(0,6.283,20)],.009)],sl='chrome',n=6)
FR['rly']=dict(gr=[(-.86,.66),(-.88,.90),(.88,.90),(.86,.66)],hl=[(.38,.68),(.38,.88),(.86,.88),(.86,.68)],it=[(-.62,.10),(-.58,.46),(.58,.46),(.62,.10)],vt=[(.68,.14),(.68,.44),(.90,.44),(.90,.14)],pr=[(.50,.78),(.74,.78)],dr=[([(.50+.09*math.cos(a),.78+.075*math.sin(a)) for a in np.linspace(0,6.283,14)],.006),([(.74+.09*math.cos(a),.78+.075*math.sin(a)) for a in np.linspace(0,6.283,14)],.006)],sl='gloss',n=5)
FR['trk']=dict(gr=[(-.60,.50),(-.62,.62),(.62,.62),(.60,.50)],hl=[(.62,.34),(.60,.56),(.72,.66),(.95,.66),(.95,.40),(.86,.34)],it=[(-.60,.10),(-.56,.26),(.56,.26),(.60,.10)],vt=[(.70,.10),(.70,.24),(.90,.24),(.90,.10)],pr=[(.74,.48),(.86,.50)],dr=[([(.64,.58),(.74,.62),(.92,.62)],.008)],sl='gloss',n=4)
FR['pik']=dict(gr=[(-.60,.40),(-.62,.88),(.62,.88),(.60,.40)],hl=[(.66,.56),(.66,.88),(.95,.88),(.95,.60)],it=[(-.56,.10),(-.54,.24),(.54,.24),(.56,.10)],vt=[(.70,.12),(.70,.34),(.90,.34),(.90,.12)],pr=[(.74,.76),(.86,.76)],dr=[([(.68,.58),(.68,.86),(.93,.86)],.011)],sl='chrome',n=5)
FR['vlt']=dict(gr=None,hl=[(.60,.34),(.60,.90),(.80,.90),(.80,.34)],it=[(-.50,.12),(-.44,.34),(.44,.34),(.50,.12)],vt=[(.86,.14),(.86,.42),(.96,.42),(.96,.14)],pr=[(.70,.50),(.70,.62),(.70,.74)],dr=[([(.63,.86),(.77,.86)],.010),([(.63,.38),(.77,.38)],.010),([(-.52,.64),(-.40,.72),(-.28,.64)],.007)],sl='gloss')
RE_X=lambda:None
RE={'stack':dict(bar=None,tl=[(.52,.60),(.50,.84),(.96,.86),(.97,.60)],ln=[([(.56,.80),(.92,.81)],.008),([(.56,.72),(.92,.73)],.008),([(.56,.64),(.92,.65)],.008)]),
'arc':dict(bar=None,tl=[(.44,.66),(.46,.82),(.80,.88),(.97,.82),(.97,.66),(.80,.62)],ln=[([(.50,.72),(.60,.80),(.84,.82),(.93,.74),(.84,.67),(.60,.67),(.50,.72)],.009)]),
'hook':dict(bar=None,tl=[(.50,.72),(.50,.86),(.98,.90),(.98,.58),(.88,.58),(.84,.72)],ln=[([(.54,.80),(.88,.83),(.93,.78),(.93,.62)],.010)]),
 # 뒷모습 (높이: 범퍼 아래 0, 뒤 끝 높이 1)
'bar':dict(bar=[(-.84,.70),(-.84,.82),(.84,.82),(.84,.70)],tl=[(.47,.725),(.47,.80),(.735,.88),(.98,.89),(.98,.70),(.735,.685)],ln=[([(0,.76),(.47,.76),(.76,.825),(.95,.835)],.009)]),
'thin':dict(bar=[(-.86,.76),(-.86,.86),(.86,.86),(.86,.76)],tl=[(.60,.74),(.60,.88),(.98,.90),(.98,.72)],ln=[([(0,.81),(.6,.81),(.95,.815)],.010),([(.66,.765),(.94,.755)],.006)]),
'corner':dict(bar=None,tl=[(.62,.50),(.60,.80),(.70,.86),(.98,.88),(.98,.52)],ln=[([(.66,.56),(.65,.78),(.76,.82),(.94,.83)],.010),([(.72,.60),(.90,.62)],.008)]),
'pillar':dict(bar=None,tl=[(.80,.52),(.78,1.02),(.98,1.04),(.98,.52)],ln=[([(.85,.56),(.835,.98)],.012),([(.90,.60),(.89,.94)],.007)]),
'pik':dict(bar=None,tl=[(.80,.36),(.80,.84),(.985,.84),(.985,.36)],ln=[([(.86,.42),(.86,.78),(.95,.78)],.010)]),
'sq':dict(bar=None,tl=[(.80,.34),(.80,.62),(.985,.62),(.985,.34)],ln=[([(.85,.40),(.85,.56),(.95,.56),(.95,.40),(.85,.40)],.008)]),
'trk':dict(bar=None,tl=[(.80,.10),(.80,.34),(.97,.34),(.97,.10)],ln=[([(.84,.26),(.94,.26)],.008)]),
'vlt':dict(bar=[(-.90,.40),(-.90,.52),(.90,.52),(.90,.40)],tl=[(.70,.34),(.70,.92),(.82,.92),(.82,.34)],ln=[([(.76,.38),(.76,.88)],.012)]),
'cls':dict(bar=None,tl=[(.80+.10*math.cos(a),.60+.15*math.sin(a)) for a in np.linspace(0,6.283,15)[:-1]],ln=[([(.80+.05*math.cos(a),.60+.07*math.sin(a)) for a in np.linspace(0,6.283,11)],.008)]),
'ring':dict(bar=[(-.80,.60),(-.80,.86),(.80,.86),(.80,.60)],tl=[(.38,.64),(.36,.76),(.42,.84),(.84,.84),(.90,.76),(.88,.64),(.80,.60),(.44,.60)],ln=[([(.50+.09*math.cos(a),.72+.075*math.sin(a)) for a in np.linspace(0,6.283,13)],.008),([(.75+.09*math.cos(a),.72+.075*math.sin(a)) for a in np.linspace(0,6.283,13)],.008)])}
FR['eye']=dict(gr=[(-.30,.34),(-.36,.24),(-.30,.10),(.30,.10),(.36,.24),(.30,.34)],hl=[(.52,.60),(.58,.80),(.74,.92),(.92,.90),(.96,.74),(.88,.56),(.70,.48)],it=None,vt=[(.46,.10),(.50,.36),(.80,.42),(.92,.20),(.88,.10)],pr=[(.70,.70),(.82,.735)],dr=[([(.55,.61),(.61,.78),(.75,.88),(.91,.865)],.007),([(.60,.60),(.72,.545),(.86,.60)],.005)],sl='gloss',n=4)
FR['slot']=dict(gr=[(-.34,.62),(-.36,.52),(.36,.52),(.34,.62)],hl=[(.42,.94),(.42,.74),(.86,.74),(.92,.80),(.92,.94)],it=[(-.80,.12),(-.76,.34),(.76,.34),(.80,.12)],vt=[(.84,.40),(.84,.60),(.95,.62),(.95,.42)],pr=[(.55,.84),(.74,.84)],dr=[([(.45,.78),(.45,.90),(.88,.90)],.007),([(-.70,.42),(-.44,.42)],.006),([(.44,.42),(.70,.42)],.006)],sl='gloss',n=3)
FR['old']=dict(gr=[(-.30,.30),(-.30,.84),(.30,.84),(.30,.30)],hl=[(.56+.115*math.cos(a),.62+.13*math.sin(a)) for a in np.linspace(0,6.283,17)[:-1]],it=None,vt=[(.70,.10),(.70,.20),(.86,.20),(.86,.10)],pr=[(.56,.62)],dr=[([(.56+.105*math.cos(a),.62+.12*math.sin(a)) for a in np.linspace(0,6.283,20)],.010)],sl='paint',n=9,vert=1)
RE['old']=dict(bar=None,tl=[(.86+.055*math.cos(a),.42+.07*math.sin(a)) for a in np.linspace(0,6.283,13)[:-1]],ln=[([(.86+.03*math.cos(a),.42+.035*math.sin(a)) for a in np.linspace(0,6.283,10)],.007)])
RE['twin']=dict(bar=[(-.88,.62),(-.88,.74),(.88,.74),(.88,.62)],tl=[(.44,.60),(.44,.80),(.60,.86),(.94,.84),(.96,.62)],ln=[([(.50,.66),(.50,.78),(.62,.80),(.62,.68),(.50,.66)],.008),([(.72,.68),(.72,.80),(.88,.79),(.88,.67),(.72,.68)],.008)])
def make(L,W,H,wh,front,rear,cowl,wtop,rtop,rglass,deck,tail,hood,nose,belt,seat_b,fs,rs,doors=4,box=0,Wt=.60,gc=.165,chr=0,clad=0,roofb=0,tuck=.022,rake=.0,hinge=None,slope=.0,wing=None,exh=1,fin=1,mirb=0,rscoop=0,vent=0,hd=1,dbl=0,plate=1,qw=1,sc=1.0,scx={},open_=0,bed=0,cab=0,fac=0,bump=0,xt=None,pil=0):
    """cowl/wtop/rtop/rglass: 앞유리 아래·위, 지붕 뒤 끝, 뒷유리 아래의 z. belt=(앞,가운데,뒤) 높이"""
    F,B=front,rear;Wm=W/2;bf,bm_,br=belt;yb0=gc+.03
    if box:# 상자형: 지붕이 끝까지
        top=[(B,H-.09-slope),(B+.10,H-.05-slope),(B+.45,H-.022-slope*.6),((wtop+B)/2,H-.002),(wtop-.35,H),(wtop-.12,H-.018),(wtop+.06,H-.06)]
    else:top=[(B,tail-.045),(B+.2,tail),((B+rglass)/2-.02,(tail+deck)/2+.004),(rglass-.10,deck+.006),(rglass+.03,deck+.06),((rglass+rtop)/2,(deck+H)/2+.062),(rtop,H-.042),((rtop*.6+wtop*.4),H-.003),((rtop*.3+wtop*.7),H-.003),(wtop-.14,H-.026),(wtop+.04,H-.072)]
    cy=hood[0];m=(wtop+cowl)/2;top+=[(m,(H-.072+cy)/2+.028),(cowl-.10,cy+.052),(cowl+.03,cy)]+([(cowl+.4,cy-(cy-hood[1])*.42),(F-.36,hood[1])] if not cab else [])+[(F,nose)]
    top=sp(top);wg=lambda z:Wt
    dk=Wm*.72
    if box:WT=[(B,Wt*.97),(B+.5,Wt),(wtop-.1,Wt+.01)];RL=[(B,H-.16-slope),(B+.45,H-.085-slope*.6),((wtop+B)/2,H-.062),(wtop-.30,H-.062),(wtop+.06,H-.118)]
    else:WT=[(B,Wm*.66),(rglass-.15,Wm*.70),(rglass+.02,Wm*.68),((rglass+rtop)/2,(Wm*.68+Wt)/2-.02),(rtop,Wt-.008),(wtop-.35,Wt),(wtop-.05,Wt+.022)];RL=[(B,tail-.065),(B+.3,tail-.036),(rglass-.02,deck-.03),((rglass+rtop)/2,(deck+H)/2+.012),(rtop,H-.095),((rtop+wtop)/2,H-.062),(wtop-.14,H-.086),(wtop+.04,H-.126)]
    WT+=[(m,(Wt+Wm*.76)/2+.02),(cowl+.02,Wm*.76)]+([(cowl+.45,Wm*.735)] if not cab else [])+[(F,Wm*(.63 if not cab else .74))];RL+=[(m,(H-.126+cy)/2+.004),(cowl+.02,cy-.034)]+([(cowl+.4,cy-(cy-hood[1])*.42-.022),(F-.36,hood[1]-.02)] if not cab else [])+[(F,nose-.02)]
    zf,zr=wh[0][2],wh[1][2];we=[Wm*.94,Wm*.975]
    c=dict(front=F,rear=B,rf=.30 if not box else .28,rr=.30 if not box else .22,Wm=Wm,pf=.155*L/2.5,pr=(.10 if not box else .05)*L/2.5,
     ff=lambda y:.10*ss(yb0+(nose-yb0)*.65,nose+.08,y)+.05*ss(yb0+(nose-yb0)*.4,yb0,y)+rake*ss(yb0+.1,nose,y),
     fr=(lambda y:.03*ss(tail-.18,tail+.07,y)+.10*ss(tail-.36,.25,y)-.012*ss(tail-.12,tail-.04,y)) if not box else (lambda y:(.10+slope*1.6)*ss(br+.02,H,y)+.07*ss(.62,.25,y)-.012*ss(br-.16,br-.06,y)),
     W=sp([(B,we[0]*Wm/Wm),(B+.5,we[1]),(zr,Wm),((zr+zf)/2,Wm*.992),(zf-.5,Wm*.995),(zf,Wm),(F-.45,we[1]),(F,we[0]*.99)]) if not cab else sp([(B,Wm*.985),(B+.3,Wm),(F-.35,Wm),(F,Wm*.95)]),
     yb=sp([(B,gc+.105),(B+.45,gc+.035),(zr+.6,gc),(zf-.6,gc),(F-.4,gc+.005),(F,gc+.035)]) if not cab else sp([(B,gc+.02),(F-.3,gc),(F,gc+.03)]),ym=sp([(B,bm_*.67),((B+F)/2,bm_*.65),(F,nose*.70)]),
     belt=sp([(B,min(br-.01,(tail if not box else 9)-.04)),((B+rglass)/2-.05,br+.008),(rglass+.15,br),(min(0,cowl-.6) if not cab else (B+cowl)/2,bm_),(cowl-.1,bf)]+([(cowl+.4,bf-.028),(F-.36,min(bf-.09,hood[1]-.075))] if not cab else [])+[(F,nose-.065)]),
     Wb=sp([(B,Wm*.872),(rglass,Wm*.918),(0,Wm*.936),(cowl,Wm*.912),(F-.6,Wm*.873),(F,Wm*.81)]) if not cab else sp([(B,Wm*.955),(cowl,Wm*.95),(F,Wm*.88)]),top=top,Wt=sp(WT),rail=sp(RL),
     cr=sp([(B,.09 if box else .16),(rglass,.10 if box else .14),(rtop,.09),(wtop,.09),(cowl,.12),(cowl+.3,.20),(F,.18)]) if not cab else (lambda z:.10),tuck=lambda z:tuck*(1-ss(F-.7,F-.2,z))*(1-ss(B+.55,B+.15,z)))
    k=sc;c['sc']=dict(w=[(zf,wh[0][1],wh[0][1],.034*k),(zr,wh[1][1],wh[1][1],.052*k)],ar=.016*(1.6 if clad else 1),y0=gc+.20+(.05 if box else 0),rk=.10 if not box else .05,h=.27 if not box else .34,C=.046*k,nar=.018*k,ln=.105,L=.016*min(1.3,k),sl=.034*k,cowl=cowl,hr=.022*k,hd=.012*k,fb=min(1.25,.75+.35*k),rb=min(1.25,.75+.35*k),tl=(tail if not box else br-.02));c['sc'].update(scx);c['nosc']=0
    bl=lambda z:c['belt'](z)+.036;tp=lambda z:c['rail'](z)-.034
    # 옆유리 윤곽
    zs=np.linspace(cowl-.02,B+.04 if box else rglass+.02,120);A=[z for z in zs if tp(z)-bl(z)>.045];zA=max(A)-.02;zC=min(A)+(.03 if not box else .20)
    hz=min(hinge if hinge is not None else zA-.16,zf-wh[0][1]-.135) if not cab else hinge
    zB=hz-(1.14 if doors==4 else 1.30)+dbl;zB=max(zB,B+.10);arc=wh[1][1]+.062+.045
    def dlo(a,b,e=0,n=9):return [(z,bl(z)-e) for z in np.linspace(b,a,n)]+[(z,tp(z)+e) for z in np.linspace(a,b,n)]
    trimf=lambda P:rnd(P,.02,3)
    d1=[(hz+.01,gc+.12),(hz+.04,gc+.34),(hz+.015,bm_-.09),(hz,c['belt'](hz)-.005)]
    fz=[z for z in np.linspace(hz,zB,14) if z<zA+.03]
    d1+=[(z,tp(z)+.030) for z in fz]+[(zB,c['belt'](zB)),(zB-.002,gc+.12)]
    win=[('wf',trimf(dlo(zA-.10,zB+.040)))];gl=[trimf(dlo(zA-.005,zC-(.06 if not box else .05),.016))]
    if pil:gl=[]
    d2=None
    if doors==4:
        zE=max(zC-.02,zr-.06);d2=[(zB-.008,gc+.12),(zB-.008,c['belt'](zB))]+[(z,tp(z)+.030) for z in np.linspace(zB-.008,zE+.03,9)]+[(zE,c['belt'](zE))]
        for a in np.linspace(1.35,.05,8):
            d2.append((zr+math.cos(a)*arc,wh[1][1]+.01+math.sin(a)*arc))
        d2=[p for p in d2 if p[0]>=zE-.001];d2+=[(zr+arc+.005,gc+.12)];win.append(('wq',trimf(dlo(zB-.045,max(zE+.07,zC+.04)))))
        if box and qw and zE-.12-(zC+.02)>.22:win.append(('wz',trimf(dlo(zE-.02,zC+.02))))
    elif qw and zB-.1-zC>.18:win.append(('wq',trimf(dlo(zB-.045,zC+.04))))
    Wc=lambda z:c['Wt'](z)
    ws=[(-Wc(cowl)*.985,cowl+.02),(0,cowl+.075),(Wc(cowl)*.985,cowl+.02),(Wc(m)*.965,m),(Wc(wtop)*.955,wtop-.01),(-Wc(wtop)*.955,wtop-.01),(-Wc(m)*.965,m)]
    ws2=[(-Wc(cowl)*.93,cowl-.03),(0,cowl+.03),(Wc(cowl)*.93,cowl-.03),(Wc(m)*.915,m),(Wc(wtop)*.90,wtop+.05),(-Wc(wtop)*.90,wtop+.05),(-Wc(m)*.915,m)]
    if box:
        a,b=br+.045,H-.135-slope;w0,w1=c['Wb'](B+.1)*.80,Wt*.80;rw=rnd([(-w0,a),(-w1,b),(w1,b),(w0,a)],.05);rw2=rnd([(-w0+.05,a+.03),(-w1+.045,b-.03),(w1-.045,b-.03),(w0-.05,a+.03)],.04);rax=2
    else:
        m2=(rglass+rtop)/2;rw=[(-Wc(rglass)*.90,rglass+.015),(Wc(rglass)*.90,rglass+.015),(Wc(m2)*.94,m2),(Wc(rtop)*.93,rtop-.02),(-Wc(rtop)*.93,rtop-.02),(-Wc(m2)*.94,m2)][::-1];rw2=[(-Wc(rglass)*.84,rglass+.06),(Wc(rglass)*.84,rglass+.06),(Wc(m2)*.87,m2),(Wc(rtop)*.86,rtop-.07),(-Wc(rtop)*.86,rtop-.07),(-Wc(m2)*.87,m2)][::-1];rax=1
    fY=lambda P,h=nose,b=yb0:[(x*Wm,b+y*(h+.02-b)) for x,y in P];rt=tail if not box else br-.02;rY=lambda P:fY(P,rt,gc+.09)
    S,T=FR[fs],RE[rs];g=S['gr'] and rnd(fY(S['gr']),.03);it=S['it'] and rnd(fY(S['it']),.03);fr=[]
    if g:fr.append(('grille',g))
    if it:fr.append(('intake',it))
    fr+=[('hl',rnd(fY(S['hl']),.022)),('vent',rnd(fY(S['vt']),.03)),('lowb',[(-Wm,.0),(-Wm,yb0+.03),(Wm,yb0+.03),(Wm,.0)])]
    bk=[]
    if T['bar']:bk.append(('tlb',rnd(rY(T['bar']),.02)))
    ky=gc+.24 if not clad else gc+.34;bk+=[('tl',rnd(rY(T['tl']),.02)),('lowb',[(-Wm,.0),(-Wm,ky-.05),(-Wm*.66,ky),(Wm*.66,ky),(Wm,ky-.05),(Wm,.0)])]
    if cab:bk=[]
    py=(gc+.09)+.50*(rt-gc-.09);h0,h1=cowl+.10,(F-.42 if not cab else F+.3);bw=Wm*.735
    hh=rnd([(-bw,h0),(-bw*1.02,(h0+h1)/2),(-bw*.93,h1-.05),(-bw*.62,h1+.03),(bw*.62,h1+.03),(bw*.93,h1-.05),(bw*1.02,(h0+h1)/2),(bw,h0),(0,h0+.045)],.05)
    def ex(O,H_,D,q):
        common(O,H_,D,q);lamps(O,H_,D,q);detail.details(O,H_,D,q,surf,line,KEY[0]);o=O[''];xt and xt(O,H_,D,q)
        if bump:bumpers(O,H_,D,q,c,gc,nose,rt)
        if bed and q<3:bedbox(O,H_,c,Wm,B,rglass,tail)
        if open_ and q<2:
            for s_ in(1,-1):
                x=s_*Wm*.36;zz=rglass+.16;yy=c['belt'](zz)-.05;o.tube([(x-.13,yy,zz),(x-.12,yy+.20,zz),(x-.06,yy+.25,zz),(x+.06,yy+.25,zz),(x+.12,yy+.20,zz),(x+.13,yy,zz)],.018,'gloss' if not chr else 'chrome',10)
        if q<2:
            n=S.get('n',9)
            if g:slats(O,H_,g,n if q==0 else max(3,n//2),S['sl'] if not chr else 'chrome',vert=S.get('vert',0),dep=.018)
            if it:slats(O,H_,it,6 if q==0 else 3,'gloss',dep=.03)
            if g and chr:o.tube([tuple(surf(H_,2,x,y,1,.003)[0]) for x,y in g+g[:1]],.007,'chrome',6)
        if q==0:
            for y,s in((yb0+.955*(nose-yb0),1),(rt-.07 if box else tail-.075,-1)):
                p=surf(H_,2,0,y,s,.004)[0];o.sph(tuple(p),.036,'chrome',14,(1,1,.25))
            if chr:
                for s in(1,-1):o.tube([tuple(surf(H_,0,z,gc+.17,s,.004)[0]) for z in np.linspace(hz-.03,(zr+arc+.05) if doors==4 else zB+.03,10)],.006,'chrome',6)
        if clad and box and q<2:
            for s in(1,-1):
                o.tube([tuple(surf(H_,1,s*(Wt-.045),z,1,.032)[0]) for z in np.linspace(wtop-.25,B+.35,10)],.014,'alu',8)
                for z in(wtop-.3,(wtop+B)/2,B+.42):o.tube([tuple(surf(H_,1,s*(Wt-.045),z,1,k)[0]) for k in(-.01,.032)],.014,'alu',6)
        if box and q<2 and not (rs=='pillar' and fs=='cute') and fs!='old':# 지붕 끝 날개
            G=[];yy=c["top"](B+.25)-.022
            for x in np.linspace(-Wt*.93,Wt*.93,9):
                e=(abs(x)/(Wt*.93))**3*.03;z=B+.20+slope*.6;G.append([(x,yy-.005-e,z+.14),(x,yy+.012-e,z+.02),(x,yy+.004-e,z-.12),(x,yy-.02-e,z-.13),(x,yy-.035-e,z+.02),(x,yy-.05-e,z+.10)])
            o.grid(G,'paint');o.grid(G,'paint',flip=True)
        if wing:
            zz,yy,w=wing
            for s in(1,-1):
                p=surf(H_,1,s*w*.62,zz+.10,1)[0];o.tube([tuple(p),(s*w*.62,yy-.02,zz+.02)],[.03,.016],'gloss',8,.35)
            G=[[(x,yy+a*1.0+(abs(x)/w)**2*.015,zz+b) for a,b in((-.012,.13),(.008,.10),(.014,.03),(.028,-.09),(.022,-.10),(.0,.02))] for x in np.linspace(-w,w,13)];o.grid(G,'carbon' if dbl==0 else 'paint');o.grid(G,'carbon' if dbl==0 else 'paint',flip=True)
        if vent and q<2:
            for s in(1,-1):
                for k in range(3):o.tube([tuple(surf(H_,0,z,y+k*.05,s,.002)[0]) for z,y in((zf-arc-.10,gc+.42),(zf-arc-.02,gc+.45))],.007,'black',5)
        if not box and q<2:# 트렁크 선
            Lz=[(-Wm*.70,rglass-.03),(-Wm*.70,B+.16)],
            for s in(1,-1):
                P=[surf(H_,1,s*Wm*.71,z,1,.001)[0] for z in np.linspace(rglass-.03,B+.10,8)]
                for a_,b_ in zip(P,P[1:]):o.tube([tuple(a_),tuple(b_)],.0024,'black',4)
    r=dict(c=c,wh=wh,mid=(wtop+(rtop if not box else B+.6))/2,sill=gc+.095 if not clad else gc+.20,clad=clad,door=rnd(d1,.03,4),door2=d2 and rnd(d2,.025,3),win=win,gloss=gl,ws=ws,ws2=ws2,rw=rw,rw2=rw2,rwax=rax,front=fr,back=bk,
     mir=(zA-.06,bl(zA-.06)+.012),hdl=[(zB+.13,bm_-.082)]+([(max(zC,zr+.02)+.24,c['belt'](zr+.2)-.095)] if doors==4 else []),proj=fY(S['pr']),drl=[(fY(P),w) for P,w in S['dr']],tail=[(rY(P),w) for P,w in T['ln']] if not cab else [],pf=(yb0+.36*(nose-yb0),.012,.0 if not plate else .0),pr=(py,.006,.50),finz=(rtop-.02 if not box else B+.55),exh=[(Wm*.63,gc+.125)] if exh else [],chr=chr,extra=ex,fin=fin,mirb=mirb)
    if hd:r['hood']=hh
    if roofb:
        a=wtop+.0;b=(rtop+.02 if not box else B+.25);r['roofb']=[(-Wt*.86,b),(Wt*.86,b),(Wt*.86,a),(-Wt*.86,a)]
    r['hole']=[];r['inf']=dict(Wm=Wm,gc=gc,F=F,B=B,zf=zf,zr=zr,rf=wh[0][1],rr=wh[1][1],wy=wh[0][1],wy2=wh[1][1],nose=nose,tail=tail if not box else br-.02,rt=rt,box=box,clad=clad,open=open_,bed=bed,cab=cab,exh=exh,doors=doors,Wt=Wt,wtop=wtop,rtop=rtop,rglass=rglass,cowl=cowl,h0=h0,h1=h1,H=H,slope=slope,ky=ky+.05,bar=bool(T['bar']))
    if open_:
        z0=rglass-.02;P=[(z,c['belt'](z)+.012) for z in np.linspace(z0,cowl-.34,14)]+[(wtop-.05,H-.10),(wtop-.02,H+.3),(z0,H+.3)];r['hole'].append(('open',P,0,lambda p,n:True));r['win']=[];r['gloss']=[];r['fin']=0;r['rw']=None
        r['door']=[p for p in r['door'] if p[1]<=c['belt'](p[0])+.02]+[]
    if bed:r['hole'].append(('bed',rnd([(-Wm*.78,B+.16),(-Wm*.78,rglass-.10),(Wm*.78,rglass-.10),(Wm*.78,B+.16)][::-1],.05),1,lambda p,n:p.y>tail-.12 and n.y>.2))
    r['meta']=dict(door=[round(Wm*.94,3),round(hz,3)],hoodh=[round(top(h0),3),round(h0,3),1])
    return r
def bumpers(O,H,D,q,c,gc,nose,rt):
    """옛 차의 크롬 범퍼"""
    o=O[''];Wm=c['Wm']
    for sg,y in((1,gc+.27),(-1,gc+.31)):
        P=[surf(H,2,x,y,sg,.055)[0] for x in np.linspace(-Wm*.92,Wm*.92,[21,11,7][min(q,2)])];zE=(c['front']-.42) if sg>0 else (c['rear']+.42);P=[Vector((-Wm-.03,y,zE))]+P+[Vector((Wm+.03,y,zE))];o.tube([tuple(p) for p in P],.045,'chrome',[12,8,6][min(q,2)],.55)
        if q<2:
            for x in(-Wm*.45,Wm*.45):p=surf(H,2,x,y,sg,.075)[0];o.rbox(tuple(p),(.026,.085,.035),.022,'chrome')
def bedbox(O,H,c,Wm,B,zg,tail):
    """짐칸"""
    o=O[''];x=Wm*.78;z0,z1=B+.16,zg-.10;yf=.80;yt=lambda X,Z:surf(H,1,X,Z,1)[0].y;y=tail-.02
    o.tri([(-x,yf,z0),(-x,yf,z1),(x,yf,z1),(x,yf,z0)],(0,1,0),'black')
    for s in(1,-1):
        P=[(s*x,yf,z0),(s*x,yf,z1),(s*x,y,z1),(s*x,y,z0)];o.tri(P if s>0 else P[::-1],(-s,0,0),'black')
    o.tri([(-x,yf,z1),(-x,y+.05,z1),(x,y+.05,z1),(x,yf,z1)],(0,0,-1),'black');o.tri([(x,yf,z0),(x,y,z0),(-x,y,z0),(-x,yf,z0)],(0,0,1),'black')
    for k in range(9):o.rbox((-x+.12+k*(2*x-.24)/8,yf+.008,(z0+z1)/2),(.022,.010,(z1-z0)/2-.02),.005,'black',k=1)
w4=lambda a,b,c_,d,e=None:[(a[0],a[1],a[2],a[3]),(b[0],b[1],b[2],b[3])]
def W2(x,r,z0,z1,w,x2=None,r2=None,w2=None):return[(x,r,z0,w),(x2 or x,r2 or r,z1,w2 or w)]
def _pz(o,H,Q,s,mat,ax=0,off=.004,n=7,m=4,fr=None):
    """곡면을 따라 붙는 네모 판 (z,y) 네 점"""
    Q=np.array(Q,float);G=[]
    for i in range(n):
        u=i/(n-1);a=Q[0]*(1-u)+Q[1]*u;b=Q[3]*(1-u)+Q[2]*u
        G.append([tuple(surf(H,ax,*(a*(1-v)+b*v),s,off)[0]) for v in np.linspace(0,1,m)])
    o.grid(G,mat);o.grid(G,mat,flip=True)
    if fr:
        L=[tuple(surf(H,ax,*(Q[k]*(1-t)+Q[(k+1)%4]*t),s,off+.003)[0]) for k in range(4) for t in np.linspace(0,1,5)[:-1]];o.tube(L+L[:1],.008,fr,6)
def _xcun(O,H,D,q):
    if q>1:return
    o=O['']
    for s in(1,-1):
        _pz(o,H,[(-.34,.46),(-.78,.52),(-.86,.68),(-.46,.60)],s,'black',fr='gloss')
        for t in(.25,.5,.75):o.tube([tuple(surf(H,0,-.34-.46*k-.08*t,.46+.06*k+.14*t,s,.008)[0]) for k in(.05,.5,.92)],.006,'gloss',5)
        o.rbox((s*.70,.845,-.86),(.105,.085,.20),.028,'paint');o.rbox((s*.70,.848,-.655),(.085,.062,.012),.01,'black')
        for k in range(3):o.rbox((s*.70,.80+.045*k,-.648),(.085,.004,.012),.002,'gloss',k=1)
        for zz in(-1.26,):
            o.tube([tuple(surf(H,0,zz+math.cos(a)*.40,.335+math.sin(a)*.385,s,.012)[0]) for a in np.linspace(.12,3.02,12)],.020,'gloss',8,.6)
    for k in range(6):o.rbox((0,.80-.005*k,-1.08-.10*k),(.34,.008,.022),.004,'black',k=1)
def _xorz(O,H,D,q):
    if q>1:return
    o=O[''];G=[]
    for z in np.linspace(-.55,-2.25,10):
        y=surf(H,1,0,z,1)[0].y;h=.02+.20*((-.55-z)/1.7)**1.4;G.append([(.010,y-.02,z),(.006,y+h,z-.05),(-.006,y+h,z-.05),(-.010,y-.02,z)])
    o.grid(G,'carbon');o.grid(G,'carbon',flip=True)
    p=surf(H,2,0,.66,-1)[0]
    for x,y in((-.186,.735),(-.062,.735),(.062,.735),(.186,.735)):
        R=.055;o.grid([[(x+math.cos(a)*r,y+math.sin(a)*r,p.z+d) for d,r in((.04,R),(-.045,R),(-.045,R*.82),(.03,R*.80))] for a in np.linspace(0,2*math.pi,17)[:-1]],'chrome',close=True,flip=True);o.sph((x,y,p.z+.0),R*.8,'black',10,(1,1,.2))
    for s in(1,-1):
        for k in range(2):
            P=[surf(H,2,s*(.70+.16*t),.40+.10*k+.02*t,1,.0)[0] for t in(0,.5,1)];o.grid([[tuple(v),(v.x+s*.02,v.y+.012,v.z+.10),(v.x+s*.02,v.y+.004,v.z+.10),(v.x,v.y-.01,v.z)] for v in P],'carbon');o.grid([[tuple(v),(v.x+s*.02,v.y+.012,v.z+.10),(v.x+s*.02,v.y+.004,v.z+.10),(v.x,v.y-.01,v.z)] for v in P],'carbon',flip=True)
        _pz(o,H,[(-.30,.30),(-.74,.36),(-.80,.62),(-.40,.50)],s,'black',fr='carbon')
        for k in range(5):o.tube([tuple(surf(H,1,s*x,1.50-.075*k,1,.006)[0]) for x in(.62,.70,.79)],.010,'black',6)
        _pz(o,H,[(.62,.16),(-.72,.16),(-.72,.25),(.66,.23)],s,'carbon',n=12,m=3)
def _xalb(O,H,D,q):
    if q>1:return
    o=O['']
    for s in(1,-1):
        _pz(o,H,[(.52,.62),(-.62,.60),(-.80,.70),(.40,.68)],s,'gloss',n=14)
        _pz(o,H,[(-.44,.60),(-.78,.58),(-.82,.72),(-.50,.70)],s,'black',off=.008)
        _pz(o,H,[(.58,.14),(-.72,.14),(-.72,.21),(.62,.20)],s,'carbon',n=12,m=3)
    for k in range(5):o.tube([tuple(surf(H,2,x,.40+.045*k,-1,.004)[0]) for x in np.linspace(-.62,.62,9)],.007,'black',5)
def _xbel(O,H,D,q):
    if q>1:return
    o=O['']
    for s in(1,-1):
        for k in range(3):o.tube([tuple(surf(H,0,.80-.07*k-.02*t,.60+.05*t,s,.004)[0]) for t in(0,.5,1)],.013,'black',8,.6)
        _pz(o,H,[(-.52,.60),(-.82,.62),(-.84,.76),(-.62,.74)],s,'black',fr='gloss')
        _pz(o,H,[(.62,.15),(-.72,.15),(-.72,.21),(.66,.205)],s,'gloss',n=12,m=3)
        for k in range(3):o.tube([tuple(surf(H,1,s*(.10+.13*k)+s*.0,-1.02-.16*t,1,.006)[0]) for t in(0,1,2)],.012,'black',6)
ALL={
'car_sed':lambda:make(4.92,1.905,1.467,W2(.8,.34,1.52,-1.38,.225),2.46,-2.44,1.30,.42,-.78,-1.60,1.080,1.005,(.995,.885),.765,(.892,.920,.958),0,'hex','bar',chr=1,Wt=.575),
'car_lux':lambda:make(5.55,1.997,1.5247,W2(.83,.385,1.775,-1.705,.25),2.77,-2.75,1.44,.50,-1.00,-1.92,1.135,1.05,(1.045,.945),.835,(.935,.962,1.0),0,'suv','thin',chr=1,Wt=.60,gc=.175),
'car_evs':lambda:make(4.92,1.905,1.44,W2(.8,.34,1.52,-1.38,.225),2.44,-2.42,1.52,.55,-.62,-1.90,1.10,1.055,(.975,.865),.74,(.880,.905,.960),0,'ev','thin',Wt=.575,roofb=1,exh=0,gc=.15),
'car_suv':lambda:make(4.72,1.971,1.70,W2(.82,.375,1.41,-1.32,.24),2.36,-2.34,1.22,.42,0,-1.5,0,1.05,(1.165,1.075),.955,(1.075,1.100,1.150),0,'suv','thin',box=1,Wt=.625,gc=.235,clad=1,slope=.02),
'car_evx':lambda:make(4.72,1.971,1.66,W2(.82,.375,1.41,-1.32,.24),2.34,-2.32,1.34,.52,0,-1.5,0,1.05,(1.120,1.03),.895,(1.03,1.06,1.120),0,'ev','thin',box=1,Wt=.62,gc=.215,clad=1,slope=.10,roofb=1,exh=0),
'car_rdx':lambda:make(4.72,1.985,1.62,W2(.83,.385,1.41,-1.32,.27),2.38,-2.32,1.18,.36,0,-1.5,0,1.02,(1.130,1.03),.90,(1.03,1.07,1.140),0,'lam','thin',box=1,Wt=.60,gc=.20,clad=1,slope=.13,roofb=1),
'car_hat':lambda:make(3.68,1.721,1.517,W2(.72,.30,1.12,-1.18,.20),1.84,-1.83,1.10,.40,0,-1.2,0,.95,(1.035,.95),.84,(.935,.965,1.02),0,'cute','corner',box=1,Wt=.56,gc=.17,slope=.02,tuck=.018,exh=0),
'car_evm':lambda:make(3.68,1.721,1.54,W2(.72,.30,1.12,-1.18,.20),1.82,-1.80,1.18,.46,0,-1.2,0,.95,(1.03,.94),.82,(.935,.965,1.0),0,'cute','bar',box=1,Wt=.56,gc=.17,slope=.0,doors=2,roofb=1,exh=0,tuck=.014),
'car_ral':lambda:make(3.90,1.80,1.45,W2(.76,.32,1.18,-1.18,.235),1.93,-1.89,1.10,.38,0,-1.2,0,.95,(1.0,.92),.80,(.90,.935,1.0),0,'sport','ring',box=1,Wt=.56,gc=.14,slope=.05,doors=2,roofb=1,vent=1),
'car_ev':lambda:make(4.65,1.96,1.588,W2(.8,.375,1.485,-1.535,.25),2.33,-2.32,1.46,.62,0,-1.5,0,1.02,(1.06,.96),.835,(.975,1.01,1.075),0,'ev','thin',box=1,Wt=.60,gc=.19,slope=.12,roofb=1,exh=0),
'car_van':lambda:make(5.15,1.99,1.98,W2(.84,.36,1.66,-1.52,.24),2.56,-2.56,1.98,1.12,0,-1.5,0,1.1,(1.18,1.08),.93,(1.10,1.14,1.18),0,'suv','pillar',box=1,Wt=.72,gc=.20,chr=1,tuck=.012),
'car_kei':lambda:make(3.40,1.51,1.74,W2(.65,.28,1.10,-1.14,.17),1.69,-1.69,1.28,.86,0,-1.2,0,.95,(1.08,1.02),.93,(1.0,1.02,1.06),0,'cute','pillar',box=1,Wt=.57,gc=.17,tuck=.008,exh=0),
'car_mus':lambda:make(4.95,1.98,1.37,W2(.81,.35,1.50,-1.38,.26,.82,.36,.31),2.46,-2.46,1.02,.18,-.72,-1.62,1.075,1.045,(1.025,.945),.835,(.945,.955,.995),0,'sport','bar',doors=2,Wt=.565,gc=.145,tuck=.030,vent=1),
'car_drf':lambda:make(4.55,1.87,1.32,W2(.77,.34,1.38,-1.27,.25,.78,.34,.28),2.27,-2.26,1.08,.26,-.55,-1.60,1.02,.985,(.955,.86),.735,(.875,.895,.945),0,'sport','ring',doors=2,Wt=.545,gc=.125,tuck=.028,wing=(-1.98,1.19,.70)),
'car_por':lambda:make(4.52,1.861,1.296,W2(.79,.335,1.27,-1.18,.25,.775,.355,.31),2.26,-2.25,.98,.20,-.42,-1.72,.985,.90,(.955,.83),.70,(.855,.885,.925),0,'por','thin',doors=2,Wt=.545,gc=.12,tuck=.016,hd=1),
'car_prs':lambda:make(4.52,1.90,1.28,W2(.80,.335,1.27,-1.18,.26,.785,.355,.32),2.28,-2.27,.98,.20,-.42,-1.72,.985,.90,(.955,.83),.70,(.855,.885,.925),0,'por','thin',doors=2,Wt=.545,gc=.10,tuck=.016,wing=(-1.92,1.26,.78),vent=1),
'car_fer':lambda:make(4.58,1.99,1.21,W2(.82,.34,1.28,-1.37,.25,.80,.35,.32),2.27,-2.28,1.12,.22,-.42,-1.62,1.000,.985,(.905,.77),.60,(.83,.86,.945),0,'sport','ring',doors=2,Wt=.53,gc=.115,tuck=.034,exh=1,roofb=0),
'car_fsp':lambda:make(4.58,2.02,1.19,W2(.83,.34,1.28,-1.37,.26,.81,.35,.33),2.30,-2.30,1.12,.22,-.42,-1.62,1.000,.985,(.905,.77),.58,(.83,.86,.945),0,'sport','thin',doors=2,Wt=.53,gc=.10,tuck=.036,roofb=1,wing=(-1.98,1.16,.80)),
'car_lam':lambda:make(4.80,2.09,1.13,W2(.85,.35,1.35,-1.35,.26,.83,.36,.35),2.38,-2.36,1.30,.24,-.36,-1.78,.985,.965,(.865,.735),.555,(.80,.835,.945),0,'lam','thin',doors=2,Wt=.52,gc=.105,tuck=.040,roofb=0,mirb=1),
'car_hyp':lambda:make(4.62,2.11,1.21,W2(.86,.34,1.33,-1.39,.28,.84,.37,.36),2.30,-2.32,1.18,.24,-.36,-1.66,1.03,1.0,(.905,.775),.58,(.83,.87,.965),0,'lam','bar',doors=2,Wt=.53,gc=.10,tuck=.044,roofb=1,mirb=1,wing=(-2.02,1.20,.84)),
}
import vlt
ALL['car_vlt']=vlt.D
MATN={m[0] for m in json.load(open('/home/user/-/f/site/assets/world.json'))['mats']}
def _lift(D,h,wh,xt):
    def fn(q):
        O=build(D,q)
        for t in O:O[t].p=[(p[0],p[1]+h,p[2]) for p in O[t].p]
        xt(O,None,D,q);return O
    return dict(D,fn=fn,wh=wh,meta=dict(D['meta'],hoodh=[D['meta']['hoodh'][0]+h]+D['meta']['hoodh'][1:]))
def _mon(O,H,D,q):
    o=O[''];
    for z in(1.62,-1.62):
        o.rbox((0,.80,z),(.98,.085,.10),.03,'black')
        if q<2:
            for s in(1,-1):
                for d in(-.24,.24):o.tube([(s*.72,.82,z+d*.5),(s*.60,1.32,z+d*1.7)],.045,'chrome',10);o.tube([(s*.72,.86,z+d*.5),(s*.62,1.26,z+d*1.5)],.075,'paint',[12,6][q])
    if q<2:
        for s in(1,-1):o.tube([(s*.42,1.12,1.9),(s*.42,1.10,0),(s*.42,1.12,-1.9)],.06,'black',8);o.tube([(s*.42,1.10,.5),(s*.30,.86,1.55)],.04,'paint',8);o.tube([(s*.42,1.10,-.5),(s*.30,.86,-1.55)],.04,'paint',8)
        for s in(1,-1):o.tube([(s*.64,1.90,-1.05),(s*.62,2.62,-1.05),(0,2.66,-1.05)],.042,'chrome',10)
        for x in(-.42,-.14,.14,.42):o.sph((x,2.74,-.99),.085,'black',12,(1,1,.6));o.sph((x,2.74,-.96),.07,'drl',12,(1,1,.4))
def _rollbar(z,h,x,m='black'):
    def f(O,H,D,q):
        if q<2:O[''].tube([(-x,.95,z),(-x*.94,h-.08,z),(-x*.8,h,z),(x*.8,h,z),(x*.94,h-.08,z),(x,.95,z)],.035,m,10)
    return f
def _spare(z,y,r=.36):
    def f(O,H,D,q):
        o=O[''];n=[28,16,10][min(q,2)];a=np.linspace(0,6.2832,n+1);o.tube([(r*.80*math.cos(t),y+r*.80*math.sin(t),z-.11) for t in a],.105,'rubber' if 'rubber' in MATN else 'black',[10,6,5][min(q,2)]);o.cyl((0,y,z-.10),r*.74,.17,'paint' if q<2 else 'black',2,n)
    return f
def _rly(O,H,D,q):
    o=O['']
    if q<2:
        for x in(-.48,-.17,.17,.48):
            o.cyl((x,.70,1.90),.115,.11,'black',2,[22,12][q]);o.cyl((x,.70,1.965),.10,.012,'drl',2,[22,12][q])
        o.tube([(-.72,.58,1.86),(.72,.58,1.86)],.02,'chrome',8);o.rbox((0,1.45,.10),(.24,.07,.20),.05,'paint');o.rbox((0,1.46,.31),(.19,.045,.01),.01,'black')
        for s in(1,-1):
            for z in(.78,-1.60):o.rbox((s*.86,.19,z),(.13,.13,.008),.006,'black')
def _bug(O,H,D,q):
    o=O[''];R_=.032;n=[10,6,5][min(q,2)]
    for s in(1,-1):
        o.tube([(s*.62,.95,.62),(s*.55,1.52,.02),(s*.55,1.56,-.60),(s*.55,1.30,-1.15),(s*.45,.92,-1.55)],R_,'chrome',n);o.tube([(s*.55,1.54,-.55),(s*.62,.70,-.50)],R_,'chrome',n);o.tube([(s*.60,.98,.55),(s*.62,.72,-.45)],R_*.8,'chrome',n)
    for z,y in((.02,1.52),(-.60,1.56),(-1.12,1.31)):o.tube([(-.55,y,z),(.55,y,z)],R_,'chrome',n)
    if q<2:
        for x in(-.30,-.10,.10,.30):o.cyl((x,1.63,.02),.075,.07,'black',2,16);o.cyl((x,1.63,.06),.066,.012,'drl',2,16)
        o.rbox((0,.86,-1.45),(.26,.17,.22),.05,'black')
        for s in(1,-1):
            for k in range(3):o.cyl((s*.27,.86,-1.32-k*.12),.05,.10,'chrome',0,10)
            o.tube([(s*.30,.80,-1.40),(s*.42,.66,-1.62),(s*.36,.98,-1.88)],.036,'chrome',10)
def _lmp(O,H,D,q):
    o=O['']
    o.rbox((0,.86,-1.40),(.012,.17,.72),.01,'paint')
    for s in(1,-1):o.rbox((s*.90,.86,-2.10),(.012,.20,.20),.01,'paint')
    o.rbox((0,1.03,-2.10),(.90,.018,.17),.015,'gloss');o.rbox((0,1.085,-2.22),(.90,.014,.05),.01,'gloss')
    if q<2:
        o.rbox((0,1.045,-.42),(.13,.045,.22),.04,'black');o.rbox((0,.085,2.22),(.98,.012,.14),.01,'gloss')
def _trk(L0,boxh,mat):
    """1톤 트럭 적재함: L0=적재함 앞 끝 z"""
    def f(O,H,D,q):
        o=O[''];zb=-2.52;zc=(L0+zb)/2;hl=(L0-zb)/2;y=.70;W=.86
        for s in(1,-1):
            o.rbox((s*.34,.50,zc+.1),(.045,.075,hl+.25),.01,'black')
            if q<2:o.rbox((s*.62,.42,.15),(.20,.13,.36),.04,'black' if s<0 else 'chrome')
        if q<2:
            for z in np.linspace(L0-.2,zb+.2,6):o.rbox((0,.60,z),(W-.05,.035,.03),.008,'black')
            for s in(1,-1):
                o.rbox((s*.70,.30,zb+.32),(.16,.17,.006),.004,'black')
                a=np.linspace(-.1,3.24,9);o.grid([[(s*(.50+.18*u),.36+.42*math.sin(t),-1.72+.44*math.cos(t)) for t in a] for u in(0,1,2)],'black',flip=s<0) 
        o.rbox((0,y-.03,zc),(W,.035,hl),.01,'black')
        if boxh:
            o.rbox((0,y+boxh/2,zc),(W+.01,boxh/2,hl),.02,mat)
            if q<2:
                for s in(1,-1):
                    for yy in(y+.03,y+boxh-.03):o.rbox((s*(W+.008),yy,zc),(.014,.03,hl+.005),.006,'chrome')
                    for z in(L0-.02,zb+.02):o.rbox((s*(W+.006),y+boxh/2,z),(.016,boxh/2,.025),.006,'chrome')
                    for z in np.linspace(L0-.35,zb+.35,7):o.rbox((s*(W+.012),y+boxh/2,z),(.006,boxh/2-.08,.02),.004,mat)
                    for k in(0,1):o.tube([(s*(.10+.32*k),y+.05,zb-.03),(s*(.10+.32*k),y+boxh-.05,zb-.03)],.014,'chrome',6);o.rbox((s*(.10+.32*k),y+.55,zb-.045),(.05,.02,.012),.005,'chrome')
                o.rbox((0,y+boxh/2,zb-.012),(.010,boxh/2-.03,.010),.003,'black')
        else:
            for s in(1,-1):
                o.rbox((s*(W-.02),y+.20,zc),(.022,.20,hl),.008,mat)
                if q<2:
                    for z in np.linspace(L0-.05,zb+.05,5):o.rbox((s*(W+.006),y+.19,z),(.012,.20,.03),.005,mat)
                    o.tube([(s*(W+.004),y+.40,L0),(s*(W+.004),y+.40,zb)],.014,'chrome',6)
                    for z in(-.6,-1.6):o.rbox((s*(W+.015),y+.05,z),(.012,.04,.05),.006,'chrome')
            o.rbox((0,y+.20,zb+.02),(W,.20,.022),.008,mat);o.rbox((0,y+.42,L0-.02),(W,.42,.022),.008,mat)
            if q<2:
                o.tube([(-W+.05,y,L0-.03),(-W+.05,y+1.12,L0-.03),(W-.05,y+1.12,L0-.03),(W-.05,y,L0-.03)],.022,'chrome',8)
                for x in(-.4,0,.4):o.tube([(x,y+.8,L0-.03),(x,y+1.12,L0-.03)],.014,'chrome',6)
        for s in(1,-1):
            o.rbox((s*.68,.52,zb-.03),(.15,.055,.02),.01,'tail')
            if q<2:o.rbox((s*.50,.52,zb-.03),(.03,.045,.022),.008,'drl')
        if q<2:o.rbox((0,.50,zb-.02),(.17,.055,.008),.004,'white' if 'white' in MATN else 'chrome')
    return f
def _cmr(O,H,D,q):
    o=O[''];o.rbox((0,2.27,-.55),(.78,.16,1.80),.11,'paint')
    if q<2:
        o.rbox((0,2.30,1.22),(.60,.07,.05),.03,'gloss');o.tube([(-.985,2.16,.7),(-1.02,2.19,.6),(-1.02,2.19,-2.1),(-.985,2.16,-2.2)],.05,'chrome',10);o.rbox((0,2.46,-1.2),(.42,.05,.34),.04,'white')
        o.rbox((0,2.44,.15),(.5,.012,.42),.01,'gloss');o.tube([(-.4,.9,-2.62),(-.4,1.9,-2.60)],.02,'chrome',8)
        for k in range(5):o.tube([(-.55,.95+k*.24,-2.63),(-.25,.95+k*.24,-2.63)],.014,'chrome',6)
def _opn(O,H,D,q):
    _rollbar(-.40,1.80,.66)(O,H,D,q);_spare(-2.24,1.12,.36)(O,H,D,q)
def _vlt(O,H,D,q):
    o=O['']
    if q<2:
        for k in range(5):o.rbox((0,1.06,-.98-k*.30),(.74,.012,.130),.008,'gloss')
        for s in(1,-1):
            o.tube([(s*.80,1.28,-.75),(s*.86,1.16,-1.5),(s*.88,1.10,-2.35)],.03,'gloss',8);o.rbox((s*.985,.36,-.05),(.03,.04,1.0),.02,'gloss')
        o.tube([(-.62,1.88,.32),(.62,1.88,.32)],.028,'gloss',8)
        for x in np.linspace(-.5,.5,6):o.rbox((x,1.885,.345),(.07,.018,.012),.006,'drl')
def _strap(O,H,D,q):
    if q<2:
        for x in(-.22,.22):O[''].tube([tuple(surf(H,1,x,z,1,.006)[0]) for z in np.linspace(1.95,1.0,12)],.022,'black',6)
A2=ALL
A2.update({
'car_kgt':lambda:make(4.68,1.90,1.37,W2(.80,.35,1.44,-1.34,.26,.79,.35,.29),2.33,-2.33,1.12,.28,-.70,-1.60,1.09,1.06,(1.00,.915),.80,(.92,.94,1.00),0,'blade','stack',doors=2,Wt=.575,gc=.13,tuck=.018,sc=1.35,scx=dict(h=.30,C=.055),vent=1,hinge=.86),
'car_ksx':lambda:make(4.40,1.87,1.29,W2(.79,.335,1.32,-1.16,.25,.79,.345,.29),2.18,-2.20,.72,.02,-.62,-1.62,1.02,1.03,(.965,.87),.70,(.88,.895,.97),0,'long','arc',doors=2,Wt=.53,gc=.12,tuck=.034,sc=1.7,scx=dict(h=.27,hr=.045),hinge=.52),
'car_nc4':lambda:make(4.79,1.89,1.39,W2(.80,.345,1.50,-1.36,.255,.795,.35,.285),2.38,-2.38,1.10,.24,-.66,-1.62,1.08,1.05,(1.00,.90),.79,(.915,.94,.985),0,'nord','hook',doors=2,Wt=.56,gc=.13,tuck=.024,sc=1.25,roofb=1,hinge=.86),
'car_kr7':lambda:make(4.29,1.76,1.23,W2(.75,.32,1.26,-1.16,.235,.745,.32,.255),2.13,-2.14,.74,.06,-.56,-1.52,.96,.93,(.89,.79),.62,(.82,.84,.905),0,'oval','bar',doors=2,Wt=.50,gc=.12,tuck=.040,sc=1.45,scx=dict(h=.24,C=.030),hinge=.54),
'car_pik':lambda:make(5.50,2.01,1.85,W2(.86,.41,1.78,-1.80,.27),2.72,-2.72,1.52,.72,-.42,-.80,1.30,1.29,(1.29,1.21),1.10,(1.20,1.23,1.25),0,'pik','pik',Wt=.70,gc=.30,clad=1,bed=1,sc=1.25,scx=dict(h=.34,rk=.05),hinge=1.10,dbl=.12),
'car_bel':lambda:make(4.67,1.97,1.222,W2(.84,.345,1.32,-1.38,.26,.82,.36,.32),2.28,-2.30,1.17,.22,-.42,-1.66,.995,.975,(.90,.77),.57,(.825,.86,.94),0,'long','bar',doors=2,Wt=.525,gc=.105,tuck=.040,roofb=1,xt=_xbel),
'car_orz':lambda:make(4.90,2.07,1.17,W2(.86,.34,1.42,-1.375,.29,.84,.365,.36),2.38,-2.38,1.24,.24,-.36,-1.60,1.02,.985,(.90,.76),.53,(.82,.86,.955),0,'oval','cls',doors=2,Wt=.50,gc=.085,tuck=.046,roofb=1,mirb=1,wing=(-2.24,1.24,.92),vent=1,plate=0,exh=0,xt=_xorz),
'car_cun':lambda:make(4.14,2.00,1.08,W2(.81,.312,1.24,-1.26,.23,.83,.34,.36),2.04,-2.06,1.40,.30,-.28,-1.36,.975,.935,(.845,.745),.53,(.80,.82,.90),0,'slot','twin',doors=2,Wt=.50,gc=.115,tuck=.034,roofb=0,mirb=1,wing=(-1.86,1.16,.86),xt=_xcun),
'car_cu8':lambda:make(4.80,2.09,1.139,W2(.85,.345,1.36,-1.34,.26,.86,.36,.36),2.36,-2.36,1.38,.28,-.34,-1.56,1.01,.975,(.865,.745),.53,(.815,.845,.935),0,'lam','twin',doors=2,Wt=.50,gc=.095,tuck=.048,roofb=1,mirb=1,xt=_xcun),
'car_alb':lambda:make(4.543,1.95,1.196,W2(.84,.34,1.30,-1.37,.25,.81,.355,.31),2.24,-2.24,1.24,.26,-.34,-1.60,.99,.955,(.885,.75),.54,(.80,.84,.93),0,'eye','thin',doors=2,Wt=.515,gc=.10,tuck=.048,roofb=1,mirb=1,xt=_xalb),
'car_sbl':lambda:make(3.86,1.66,1.80,W2(.66,.355,1.12,-1.06,.17),1.84,-1.92,.70,.46,0,-1.2,0,1.10,(1.16,1.10),1.06,(1.11,1.13,1.15),0,'old','old',box=1,pil=1,doors=2,Wt=.695,gc=.27,chr=1,exh=0,sc=.8,scx=dict(h=.38,rk=.02,ln=.05,C=.03),tuck=.004,xt=_spare(-1.94,1.02),bump=1,hinge=.60),
'car_gwg':lambda:make(4.60,1.93,1.94,W2(.83,.40,1.42,-1.43,.27),2.26,-2.20,.98,.74,0,-1.5,0,1.1,(1.24,1.20),1.15,(1.20,1.215,1.22),0,'gcl','sq',box=1,pil=1,Wt=.765,gc=.27,clad=1,sc=.75,scx=dict(h=.40,rk=.02,ln=.05,C=.03),tuck=.004,xt=_spare(-2.24,1.05),chr=1,hinge=.86),
'car_gwx':lambda:make(4.60,2.00,1.84,W2(.88,.43,1.42,-1.43,.31),2.26,-2.20,.94,.66,0,-1.5,0,1.1,(1.24,1.18),1.12,(1.20,1.215,1.22),0,'pik','sq',box=1,pil=1,Wt=.735,gc=.32,clad=1,sc=1.2,scx=dict(h=.42,rk=.02,ln=.05,C=.04),tuck=.006,roofb=1,xt=_spare(-2.24,1.05,.40),hinge=.84),
'car_opn':lambda:make(4.60,1.93,1.84,W2(.83,.40,1.42,-1.43,.27),2.26,-2.20,.98,.80,-1.4,-2.0,1.20,1.19,(1.24,1.20),1.15,(1.18,1.19,1.19),0,'gcl','sq',Wt=.765,gc=.27,clad=1,sc=.8,scx=dict(h=.40,rk=.02,ln=.05,C=.03),tuck=.004,open_=1,xt=_opn,hinge=.86),
'car_cmp':lambda:make(4.40,1.76,1.94,W2(.75,.31,1.30,-1.24,.18),2.14,-2.18,1.90,1.30,0,-1.5,0,1.0,(1.10,1.02),.92,(1.05,1.06,1.07),0,'cls','cls',box=1,pil=1,Wt=.66,gc=.22,tuck=.012,sc=.7,chr=1,bump=1,scx=dict(rk=.02),exh=0,hinge=1.22),
'car_cmr':lambda:make(5.15,1.99,2.20,W2(.84,.36,1.66,-1.52,.24),2.56,-2.56,1.98,1.12,0,-1.5,0,1.1,(1.18,1.08),.93,(1.10,1.14,1.18),0,'suv','sq',box=1,pil=1,Wt=.76,gc=.20,chr=1,tuck=.012,xt=_cmr),
'car_ret':lambda:make(3.98,1.69,1.50,W2(.72,.32,1.20,-1.18,.19),1.94,-1.95,.86,.42,-.36,-1.10,.98,.93,(1.00,.95),.82,(.92,.93,.93),0,'cls','cls',doors=2,Wt=.52,gc=.19,sc=1.5,scx=dict(h=.30),tuck=.02,chr=1,bump=1,exh=1),
'car_rrl':lambda:make(3.98,1.74,1.52,W2(.75,.34,1.20,-1.18,.22),1.94,-1.95,.86,.42,-.36,-1.10,.98,.93,(1.00,.95),.82,(.92,.93,.93),0,'cls','cls',doors=2,Wt=.52,gc=.24,sc=1.9,scx=dict(h=.32),tuck=.02,clad=1,exh=1),
'car_rcb':lambda:make(3.98,1.69,1.42,W2(.72,.32,1.20,-1.18,.19),1.94,-1.95,.86,.44,-.60,-1.25,.95,.93,(1.00,.95),.82,(.92,.925,.92),0,'cls','cls',doors=2,Wt=.52,gc=.19,sc=1.5,scx=dict(h=.30),tuck=.02,chr=1,bump=1,open_=1),
'car_rds':lambda:make(4.00,1.83,1.24,W2(.76,.32,1.26,-1.12,.23),1.96,-1.96,.84,.36,-.60,-1.10,.92,.90,(.93,.85),.72,(.84,.86,.90),0,'sport','ring',doors=2,Wt=.52,gc=.13,sc=1.2,open_=1),
'car_cab':lambda:make(4.52,1.861,1.27,W2(.79,.335,1.27,-1.18,.25,.775,.355,.31),2.26,-2.25,.98,.40,-.72,-1.40,.95,.90,(.955,.83),.70,(.855,.885,.915),0,'por','thin',doors=2,Wt=.545,gc=.12,tuck=.016,open_=1),
'car_mcb':lambda:make(4.95,1.98,1.34,W2(.81,.35,1.50,-1.38,.26,.82,.36,.31),2.46,-2.46,1.02,.46,-.80,-1.42,1.03,1.03,(1.025,.945),.835,(.945,.955,.985),0,'sport','bar',doors=2,Wt=.565,gc=.145,tuck=.030,vent=1,open_=1),
'car_lmr':lambda:make(4.80,2.09,1.10,W2(.85,.35,1.35,-1.35,.26,.83,.36,.35),2.38,-2.36,1.30,.56,-.50,-1.10,.97,.965,(.865,.735),.555,(.80,.835,.945),0,'lam','thin',doors=2,Wt=.52,gc=.105,tuck=.040,mirb=1,open_=1),
'car_hyr':lambda:make(4.62,2.11,1.16,W2(.86,.34,1.33,-1.39,.28,.84,.37,.36),2.30,-2.32,1.18,.54,-.50,-1.10,1.01,1.0,(.905,.775),.58,(.83,.87,.965),0,'lam','bar',doors=2,Wt=.53,gc=.10,tuck=.044,mirb=1,open_=1,wing=(-2.02,1.20,.84)),
'car_drg':lambda:make(4.95,2.02,1.35,W2(.80,.34,1.50,-1.38,.18,.80,.40,.42),2.48,-2.46,1.02,.18,-.72,-1.62,1.075,1.045,(1.045,.955),.835,(.945,.955,.995),0,'cls','bar',doors=2,Wt=.565,gc=.145,tuck=.030,vent=1,rscoop=1,wing=(-2.30,1.36,.78),sc=1.4),
'car_gt3':lambda:make(4.62,2.05,1.18,W2(.84,.34,1.28,-1.37,.29,.82,.35,.33),2.32,-2.28,1.12,.22,-.42,-1.62,1.000,.985,(.905,.77),.58,(.83,.86,.945),0,'lam','ring',doors=2,Wt=.53,gc=.08,tuck=.036,vent=1,roofb=1,wing=(-2.02,1.26,.90),sc=1.6),
'car_hyt':lambda:make(4.70,2.11,1.17,W2(.86,.34,1.33,-1.39,.29,.84,.37,.36),2.36,-2.34,1.18,.24,-.36,-1.66,1.03,1.0,(.905,.775),.56,(.83,.87,.965),0,'vlt','bar',doors=2,Wt=.53,gc=.075,tuck=.044,roofb=1,mirb=1,wing=(-2.12,1.32,.94),sc=1.5,vent=1),
'car_gtc':lambda:make(4.45,1.78,1.26,W2(.74,.34,1.36,-1.15,.21,.75,.345,.24),2.22,-2.23,.62,.05,-.62,-1.62,.93,.90,(.935,.85),.70,(.84,.855,.89),0,'cls','cls',doors=2,Wt=.50,gc=.15,sc=1.6,scx=dict(h=.28,hr=.05),tuck=.03,chr=1,vent=1),
'car_rly':lambda:make(4.00,1.93,1.41,W2(.82,.33,1.22,-1.20,.27,.82,.33,.29),1.96,-1.96,1.02,.36,0,-1.2,0,.95,(.98,.90),.80,(.88,.90,.94),0,'rly','corner',box=1,Wt=.56,gc=.14,slope=.10,doors=2,sc=1.9,scx=dict(h=.30,C=.03),wing=(-1.80,1.44,.72),xt=_rly,vent=1,rscoop=0),
'car_bug':lambda:make(3.50,1.62,1.30,W2(.80,.34,1.18,-1.22,.24,.82,.38,.34),1.66,-1.30,.72,.40,-.55,-.95,.86,.80,(.86,.80),.70,(.82,.82,.80),0,'cls','cls',doors=2,Wt=.50,gc=.30,sc=1.0,scx=dict(h=.25),tuck=.02,open_=1,xt=_bug,exh=0,plate=0),
'car_lmp':lambda:make(4.65,2.07,1.02,W2(.86,.34,1.45,-1.40,.31,.85,.355,.34),2.34,-2.30,.98,.18,-.45,-2.0,.80,.70,(.78,.62),.44,(.72,.74,.70),0,'lam','thin',doors=2,Wt=.40,gc=.05,sc=1.5,scx=dict(h=.24,C=.02),tuck=.05,roofb=1,mirb=1,xt=_lmp,vent=1),
'car_mon':lambda:_lift(make(5.50,2.05,1.85,W2(.90,.47,1.74,-1.74,.30),2.72,-2.72,1.52,.72,-.42,-.80,1.30,1.29,(1.29,1.21),1.10,(1.20,1.23,1.25),0,'pik','sq',Wt=.70,gc=.30,bed=1,sc=1.5,scx=dict(h=.34,rk=.05),hinge=1.06,dbl=.10,exh=0),.70,[(.98,.78,1.74,.55),(.98,.78,-1.74,.55)],_mon),
'car_trk':lambda:make(5.10,1.74,1.98,W2(.75,.30,1.70,-1.72,.19),2.50,.88,2.40,1.74,0,1.0,0,1.0,(1.13,1.10),1.06,(1.09,1.10,1.11),0,'trk','trk',box=1,pil=1,Wt=.70,gc=.24,cab=1,hinge=2.16,doors=2,dbl=.16,sc=.5,scx=dict(rk=.01,C=.012,ln=.03),tuck=.008,xt=_trk(.80,0,'paint'),qw=0,exh=0,plate=0),
'car_box':lambda:make(5.10,1.74,1.98,W2(.75,.30,1.70,-1.72,.19),2.50,.88,2.40,1.74,0,1.0,0,1.0,(1.13,1.10),1.06,(1.09,1.10,1.11),0,'trk','trk',box=1,pil=1,Wt=.70,gc=.24,cab=1,hinge=2.16,doors=2,dbl=.16,sc=.5,scx=dict(rk=.01,C=.012,ln=.03),tuck=.008,xt=_trk(.80,1.90,'white'),qw=0,exh=0,plate=0),
})
if __name__=='__main__':
    MN={m[0]:i for i,m in enumerate(json.load(open('/home/user/-/f/site/assets/world.json'))['mats'])};k,out=sys.argv[1],sys.argv[2];KEY[0]=k;fast=len(sys.argv)>3;R={};D=ALL[k]()
    O=(D['fn'] if 'fn' in D else lambda q:build(D,q))(int(sys.argv[4]) if len(sys.argv)>4 else 0)
    for t in O:O[t].weld();R[k+t]=O[t].pack(MN)
    z_=detail.cabin(k)
    if z_.i:z_.weld();R[k+'_in']=z_.pack(MN)
    if 'inf' in D and not D['inf']['cab'] and k not in('car_bug','car_mon') and (not fast or len(sys.argv)>5):
        from hull import Hull
        KD=detail.kits(D,Hull(D['c'],58,15,12,12),surf,line,k)
        for a,t in KD.items():t.weld();R[k+'_k'+a]=t.pack(MN)
    if not fast:
        z=D['fn'](0 if k=='car_mon' else 1) if 'fn' in D else build(ALL[k](),1);w=z['']
        for t in('_dl','_dr','_hd'):
            b=len(w.p);w.p+=z[t].p;w.n+=z[t].n;w.m+=z[t].m;w.u+=z[t].u;w.i+=[a+b for a in z[t].i]
        w.weld();n=len(w.i)//3;R[k+'_l']=w.dec(min(1,6500/n)).pack(MN);R[k+'_f']=w.dec(min(1,1400/n)).pack(MN)
    print(k,{a[len(k):]:(len(v['m']),len(v['i'])//3) for a,v in R.items()},flush=True)
    json.dump({'g':R,'wh':D['wh'],'meta':D['meta'],'wd':bool(D.get('inf') and (D['inf']['clad'] or D['inf']['bed']))},open(out,'w'))
