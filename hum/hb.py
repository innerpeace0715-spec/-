from mh import *
import itertools
T=TM['targets'];P0=BA['positions'].reshape(-1,3).astype(np.float64);_C={}
def tgt(k):
    if k not in _C:
        o,n,s=T[k];i=np.cumsum(TA['idx'][o:o+n].astype(np.int64));v=[]
        for a in 'xyz':
            c=np.cumsum(TA[a+'lo'][o:o+n].astype(np.int64)|TA[a+'hi'][o:o+n].astype(np.int64)<<8)&65535;v.append(np.where(c>32767,c-65536,c)*s)
        _C[k]=(i,np.stack(v,1))
    return _C[k]
def macro(g=1.,age=.5,mus=.5,wgt=.5,hgt=.5,prop=.6,race=(.9,.1,0),ex={}):
    """g 1=남. age .5=25살 1=90살. ex: 'nose/nose-hump':-1..1 또는 정확한 이름"""
    W={}
    G={'male':g,'female':1-g};A={'young':1-(age-.5)*2,'old':(age-.5)*2} if age>=.5 else {'child':1-age*2,'young':age*2}
    lo=lambda v,a:{'min'+a:max(0,1-2*v),'average'+a:1-abs(2*v-1),'max'+a:max(0,2*v-1)}
    M=lo(mus,'muscle');K=lo(wgt,'weight');R=dict(zip(('asian','caucasian','african'),race))
    for (a,x),(b,y) in itertools.product(G.items(),A.items()):
        if x*y<=0:continue
        for r,z in R.items():W[f'macrodetails/{r}-{a}-{b}']=x*y*z
        for (m,p),(k,q) in itertools.product(M.items(),K.items()):
            f=x*y*p*q
            if f<=0:continue
            W[f'macrodetails/universal-{a}-{b}-{m}-{k}']=f
            for n,v in(('maxheight',max(0,2*hgt-1)),('minheight',max(0,1-2*hgt))):W[f'macrodetails/height/{a}-{b}-{m}-{k}-{n}']=f*v
            for n,v in(('idealproportions',max(0,2*prop-1)),('uncommonproportions',max(0,1-2*prop))):W[f'macrodetails/proportions/{a}-{b}-{m}-{k}-{n}']=f*v
            if a=='female' and b!='child':W[f'breast/{a}-{b}-{m}-{k}-averagecup-averagefirmness']=f*ex.get('_cup',.0)
    for k,v in ex.items():
        if k[0]=='_':continue
        if k in T:W[k]=W.get(k,0)+v;continue
        ok=0
        for pre in('','l-','r-'):
            d,n=k.split('/');b=f'{d}/{pre}{n}'
            for neg,pos in(('decr','incr'),('down','up'),('in','out'),('backward','forward'),('concave','convex')):
                if b+'-'+pos in T and b+'-'+neg in T:W[b+'-'+(pos if v>0 else neg)]=abs(v);ok=1;break
            else:
                if b in T:W[b]=v;ok=1
        assert ok,k
    P=P0.copy()
    for k,w in W.items():
        if w and k in T:
            i,d=tgt(k);np.add.at(P,i,d*w)
    return P
def prox(f,P):
    m,A=pack(f);r=A['refs'].reshape(-1,3);w=A['weights'].reshape(-1,3);o=A['offsets'].reshape(-1,3);s=np.array([abs(P[a][i]-P[b][i])/c for i,(a,b,c) in enumerate(m['scale'])]) if m.get('scale') and all(m['scale']) else np.ones(3)
    V=np.einsum('ij,ijk->ik',w,P[r])+o*s
    F=[];U=[];p=0
    for n in A['faceSizes'].tolist():F.append(A['faceVerts'][p:p+n].tolist());U.append(A['faceUVs'][p:p+n].tolist());p+=n
    return dict(m=m,V=V,F=F,U=U,uv=A['uvs'].reshape(-1,2),dele=A['deleteVerts'],refs=r,w=w)
FV=BA['faceVerts'].reshape(-1,4);FU=BA['faceUVs'].reshape(-1,4);UV=BA['uvs'].reshape(-1,2);RG=BA['regions']
if __name__=='__main__':
    P=macro();b=RG!=255;print(P[b].min(0),P[b].max(0))
    for i in range(10):
        q=P[RG==i];print(i,len(q),q.min(0).round(2),q.max(0).round(2))
