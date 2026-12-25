# 뼈대: 38개. 이름, 부모, MakeHuman 관절에서 자리 잡기, 가중치 모으기
from hb import *
BN=BM['bones'];JN=BM['joints'];BI=[b['name'] for b in BN]
S=['L','R']
B=[('hips',-1),('sp1',0),('sp2',1),('chest',2),('neck',3),('head',4),
('claL',3),('armL',6),('forL',7),('hanL',8),('claR',3),('armR',10),('forR',11),('hanR',12),
('thiL',0),('shiL',14),('fooL',15),('toeL',16),('thiR',0),('shiR',18),('fooR',19),('toeR',20),
('ixaL',9),('ixbL',22),('fgaL',9),('fgbL',24),('thaL',9),('thbL',26),
('ixaR',13),('ixbR',28),('fgaR',13),('fgbR',30),('thaR',13),('thbR',32),
('ftwL',8),('ftwR',12),('atwL',7),('atwR',11)]
NB=len(B);ID={n:i for i,(n,_) in enumerate(B)};PAR=[p for _,p in B]
def coll(n):
    s=n[-1] if n[-2:] in('.L','.R') else '';b=n[:-2] if s else n
    M={'root':'hips','pelvis':'hips','spine05':'hips','spine04':'sp1','spine03':'sp1','spine02':'sp2','spine01':'chest','breast':'sp2','neck01':'neck','neck02':'neck','neck03':'neck',
     'clavicle':'cla'+s,'shoulder01':'cla'+s,'upperarm01':'atw'+s,'upperarm02':'arm'+s,'lowerarm01':'for'+s,'lowerarm02':'ftw'+s,'wrist':'han'+s,'upperleg01':'thi'+s,'upperleg02':'thi'+s,'lowerleg01':'shi'+s,'lowerleg02':'shi'+s,'foot':'foo'+s}
    if b in M:return M[b]
    if b.startswith('metacarpal'):return 'han'+s
    if b.startswith('finger1-1'):return 'tha'+s
    if b.startswith('finger1-'):return 'thb'+s
    if b.startswith('finger2-1'):return 'ixa'+s
    if b.startswith('finger2-'):return 'ixb'+s
    if b.startswith('finger') and b.endswith('-1'):return 'fga'+s
    if b.startswith('finger'):return 'fgb'+s
    if b.startswith('toe'):return 'toe'+s
    return 'head'
CM=np.array([ID[coll(n)] for n in BI])
W=np.zeros((len(P0),NB));o=BA['wOff'];
_v=np.repeat(np.arange(len(P0)),np.diff(o.astype(int)));np.add.at(W,(_v,CM[BA['wBone']]),BA['wVal']);W/=np.maximum(W.sum(1,keepdims=1),1e-9)
def J(P,n,e='head'):return P[JN[f'{n}____{e}']].mean(0)
def joints(P):
    q=np.zeros((NB,3));g={'hips':J(P,'root'),'sp1':J(P,'spine04'),'sp2':J(P,'spine02'),'chest':J(P,'spine01'),'neck':J(P,'neck01'),'head':J(P,'head')}
    a=[J(P,'upperleg01.L'),J(P,'upperleg01.R')];g['hips']=(a[0]+a[1])/2+[0,.35,-.0]
    for s in S:
        d='.'+s
        g|={'cla'+s:J(P,'clavicle'+d),'arm'+s:J(P,'upperarm01'+d),'for'+s:J(P,'lowerarm01'+d),'han'+s:J(P,'wrist'+d),'thi'+s:J(P,'upperleg01'+d),'shi'+s:J(P,'lowerleg01'+d),'foo'+s:J(P,'foot'+d),
        'toe'+s:J(P,'toe2-1'+d),'ixa'+s:J(P,'finger2-1'+d),'ixb'+s:J(P,'finger2-2'+d),'fga'+s:(J(P,'finger3-1'+d)+J(P,'finger4-1'+d))/2,'fgb'+s:(J(P,'finger3-2'+d)+J(P,'finger4-2'+d))/2,'tha'+s:J(P,'finger1-1'+d),'thb'+s:J(P,'finger1-2'+d)}
        g['ftw'+s]=g['for'+s];g['atw'+s]=g['arm'+s]
    for k,v in g.items():q[ID[k]]=v
    return q
def fix(P):
    b=RG!=255;lo=P[b][:,1].min();hi=P[b][:,1].max();P=P.copy();P[:,1]-=lo;return P*(17.6/(hi-lo))
KM=dict(g=1,age=.53,mus=.60,wgt=.47,hgt=.62,prop=.72);KF=dict(g=0,age=.52,mus=.45,wgt=.44,hgt=.62,prop=.72)
EXF={'_cup':.45}
PM=fix(macro(**KM));PF=fix(macro(**KF,ex=EXF))
if __name__=='__main__':
    for P in(PM,PF):
        q=joints(P)
        for (n,_),p in zip(B,q):print(n,(p/10).round(3),end='; ')
        print()
