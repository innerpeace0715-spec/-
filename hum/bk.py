# 몸·옷·머리 굽기 → /home/claude/hum/out/*.npz
from cmp import *
import os,pickle
os.makedirs('out',exist_ok=True)
FATM=fix(macro(**{**KM,'wgt':.93,'mus':.45}));FATF=fix(macro(**{**KF,'wgt':.93},ex={'_cup':.8}))
JM,JF=joints(PM),joints(PF);JX={'m':JM,'f':JF};BP={'m':PM,'f':PF};BF={'m':FATM,'f':FATF}
LAY={}  # 옷감 장 번호: 이름
def lay(n):return LAY.setdefault(n,len(LAY))
def tri(F,U):
    a=[];b=[]
    for f,u in zip(F,U):
        for i in range(1,len(f)-1):a.append((f[0],f[i],f[i+1]));b.append((u[0],u[i],u[i+1]))
    return np.array(a).reshape(-1,3),np.array(b).reshape(-1,3)
def vn(V,T):
    n=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]);N=np.zeros_like(V)
    for i in range(3):np.add.at(N,T[:,i],n)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9)
class Me:
    """V: 자리(m), F: 삼각형, 꼭짓점 자료 dict"""
    def __init__(s):s.L=[]
    def add(s,V,F,U,uv,W,FD,part,layer,N=None):
        N=vn(V,F) if N is None else N
        # uv 이음새 나누기
        k=np.stack([F.ravel(),U.ravel()],1);u,i=np.unique(k,axis=0,return_inverse=True);i=i.ravel()
        s.L.append(dict(V=V[u[:,0]],N=N[u[:,0]],uv=uv[u[:,1]],W=W[u[:,0]],D=FD[u[:,0]],p=np.broadcast_to(part,(len(V),))[u[:,0]].astype(np.uint8),l=np.full(len(u),layer,np.uint8),F=i.reshape(-1,3)));return s
    def done(s):
        o=0;R={k:np.concatenate([x[k] for x in s.L]) for k in('V','N','uv','W','D','p','l')};F=[]
        for x in s.L:F.append(x['F']+o);o+=len(x['V'])
        R['F']=np.concatenate(F);return R
def garm(outf,g,cs,part,layer,infl=0.,infa=None,shoe=0,keep=None,uvm=None):
    """옷 조각. cs: 이어진 조각 번호들"""
    it=item('shoes' if shoe else 'outfits',outf);P=BP[g];q=prox(it['file'],P);qf=prox(it['file'],BF[g]);c,l,fl=comps(q)
    sel=[i for i in range(len(q['F'])) if fl[i] in cs];F,U=tri([q['F'][i] for i in sel],[q['U'][i] for i in sel]);V=q['V']/10;D=qf['V']/10-V
    Wt=np.einsum('ij,ijk->ik',np.maximum(q['w'],0),W[q['refs']]);Wt/=np.maximum(Wt.sum(1,keepdims=1),1e-9)
    N=vn(V,F)
    if infl or infa:V=V+N*((infa(V,Wt) if infa else infl))[:,None] if infa else V+N*infl
    uv=q['uv'].copy()
    if uvm:uv=uvm(uv)
    if keep is not None:
        m=keep(V);k=m[F].all(1);F=F[k];U=U[k]
    return V,F,U,uv,Wt,D,part,layer,set(q['dele'].tolist())
def skin(g,regs,hide,extra=None):
    P=BP[g];V=P/10;D=(BF[g]-P)/10;b=np.array([all(RG[f]!=255) for f in FV]);r=np.isin(RG[FV],regs).all(1)|(np.isin(RG[FV],regs).any(1)&np.isin(RG[FV],regs+[1] if 2 in regs else regs).all(1));h=np.isin(FV,list(hide)).all(1);k=b&r&~h
    if extra is not None:k&=extra(V)[FV].all(1)
    F,U=tri(FV[k].tolist(),FU[k].tolist());Fa,_=tri(FV[b].tolist(),FU[b].tolist())
    return V,F,U,UV,W,D,0,0 if g=='m' else 1,vn(V,Fa)
def shoe(kind,g):
    i={'snk':0,'drs':1,'hel':2}[kind];sid={'snk':'shoes05','drs':'shoes04','hel':'shoes03'}[kind]
    it=item('shoes',sid);q=prox(it['file'],BP[g]);c,l,fl=comps(q);big=[j for j in range(c) if (fl==j).sum()>300 or (fl==j).sum()==40];sock=[j for j in range(c) if (fl==j).sum()==126]
    f=lambda uv:np.stack([(uv[:,0]%1)*.49+.005+(i%2)*.5,(uv[:,1]%1)*.49+.005+(i//2)*.5],1)
    return garm(sid,g,big,3,lay('shoe'),shoe=1,uvm=f),garm(sid,g,sock,5,lay('shoe'),shoe=1,uvm=f)
def skw(V,Wt,g,y0,y1):
    """치마: 다리 사이가 갈라지지 않게 좌우를 부드럽게 섞는다"""
    W2=np.zeros_like(Wt);t=np.clip((y0-V[:,1])/(y0-y1),0,1);x=V[:,0];l=np.clip(.5+x/.26,0,1);l=l*l*(3-2*l)
    W2[:,ID['hips']]=1-t*.80;W2[:,ID['thiL']]=t*.80*l;W2[:,ID['thiR']]=t*.80*(1-l);up=np.clip((V[:,1]-(y0-.02))/.05,0,1)[:,None];return W2*(1-up)+Wt*up
OUT={}
def top(nm,g,outf,cs,layer,part=1,skinr=(2,4,5,6),infl=0,infa=None,more=(),edit=None,keep=None,hidex=()):
    m=Me();a=garm(outf,g,cs,part,layer,infl,infa,keep=keep);hide=a[8]|set(hidex)
    a=list(a[:8]);
    if edit:a=edit(a,g)
    m.add(*a)
    for o,c,pt,ly in more:m.add(*garm(o,g,c,pt,ly)[:8])
    s=skin(g,list(skinr),hide);m.add(*s[:8],N=s[8]);OUT[nm+'_'+g]=m.done()
def bot(nm,g,outf,cs,layer,sh,infl=0,legs=(7,8),keep=None,edit=None,hidey=None,part=2):
    m=Me();a=garm(outf,g,cs,part,layer,infl,None,keep=keep);hide=a[8];a=list(a[:8])
    if edit:a=edit(a,g)
    m.add(*a);s1,s2=shoe(sh,g);m.add(*s1[:8]);
    if sh!='hel':m.add(*s2[:8])
    if legs:
        s=skin(g,list(legs),set(s1[8]),extra=(lambda V:V[:,1]<hidey) if hidey else None);m.add(*s[:8],N=s[8])
    OUT[nm+'_'+g]=m.done()
arm=lambda Wt:Wt[:,[ID[a+s] for a in('arm','for','atw','ftw','han') for s in 'LR']].sum(1)
def hood(a,g):
    """목 뒤로 늘어진 모자와 앞주머니 자리: 목둘레를 도는 두툼한 띠"""
    V,F,U,uv,Wt,D,p,l=a;q=JX[g]/10;c=q[ID['neck']];n=28;k=9;P=[];T=[];uu=[]
    for i in range(n):
        t=i/n*2*np.pi;bk=.5-.5*np.cos(t) # 0 앞, 1 뒤
        rx,rz=.078+.016*bk,.066+.020*bk
        cx,cz=np.sin(t)*rx,np.cos(t)*rz
        for j in range(k):
            s=j/(k-1)*1.5*np.pi-.35*np.pi;r=.017+.030*bk**1.5;o=np.array([np.sin(t),0,np.cos(t)])
            p_=np.array([c[0]+cx,c[1]-.028+.020*bk-.052*(1-bk),c[2]+cz+.004-.012*bk])+o*(r*np.cos(s)+.012)+np.array([0,1,0])*(r*np.sin(s)*1.25-.012*bk);P.append(p_);uu.append((.10+.2*j/k,.75+.02*np.sin(t)))
    P=np.array(P);uu=np.array(uu)
    for i in range(n):
        for j in range(k-1):
            x=i*k+j;y=((i+1)%n)*k+j;T+=[(x,y,x+1),(y,y+1,x+1)]
    T=np.array(T);nn=vn(P,T);cen=P-np.array([c[0],c[1],c[2]]);
    if (nn*cen).sum()<0:T=T[:,::-1]
    W2=np.zeros((len(P),NB));W2[:,ID['chest']]=.8;W2[:,ID['neck']]=.2
    o=len(V);ou=len(uv);b=np.zeros((len(P),3));b[:,2]=-.0
    return [np.concatenate([V,P]),np.concatenate([F,T+o]),np.concatenate([U,T+ou]),np.concatenate([uv,uu]),np.concatenate([Wt,W2]),np.concatenate([D,b]),p,l]
def coat(a,g):
    """재킷 밑단을 무릎께까지 늘인다: 밑단 둘레를 각도로 재서 고리를 만들고 안쪽에서 내려 붙인다"""
    V,F,U,uv,Wt,D,p,l=a;u_=np.zeros(len(V),bool);u_[F.ravel()]=1;b=u_&(arm(Wt)<.2)&(V[:,1]<1.10);Q=V[b];hem=Q[:,1].min();z0=Q[Q[:,1]<hem+.12];cz=(z0[:,2].min()+z0[:,2].max())/2;n=48;R=11;P=[];uu=[]
    A=np.arctan2(z0[:,0],z0[:,2]-cz);r_=np.hypot(z0[:,0],z0[:,2]-cz);rad=np.zeros(n)
    for i in range(n):
        d=np.abs((A-i/n*2*np.pi+np.pi)%(2*np.pi)-np.pi);w=d<.16;rad[i]=np.percentile(r_[w],70) if w.any() else np.nan
    rad=np.interp(np.arange(n),np.nonzero(~np.isnan(rad))[0],rad[~np.isnan(rad)],period=n)
    for _ in range(3):rad=(np.roll(rad,1)+2*rad+np.roll(rad,-1))/4
    ys=np.concatenate([[hem+.05,hem+.02],np.linspace(hem-.005,.47,R-2)])
    for r,y in enumerate(ys):
        t=max(0,(hem-y)/(hem-.47))
        for i in range(n+1):
            th=i/n*2*np.pi;q=rad[i%n]*(1+.24*t)+(-.004 if r==0 else .003*(r>1))+.006*t*np.sin(th*7+1.3);P.append([np.sin(th)*q,y,cz+np.cos(th)*q]);uu.append((.30+.16*abs(((i/n*4)%2)-1),.10+.30*abs(1-((r/(R-1)*1.0)%2))))
    P=np.array(P);T=[]
    for r in range(R-1):
        for i in range(n):x=r*(n+1)+i;y=x+n+1;T+=[(x,y,x+1),(x+1,y,y+1)]
    T=np.array(T);nn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]])
    if (nn*(P[T].mean(1)-[0,0,cz]))[:,[0,2]].sum()<0:T=T[:,::-1]
    w0=np.zeros((len(P),NB));w0[:,0]=1;o=len(V);ou=len(uv);up=np.array([V[b][np.argmin(((V[b]-x)**2).sum(1))] for x in P[:0]]) if 0 else None
    from scipy.spatial import cKDTree
    _,ix=cKDTree(V[b]).query(P*[1,0,1]+[0,1,0]*np.clip(P[:,1:2],hem,None));D2=D[b][ix]
    print('coat',g,hem.round(3),rad.min().round(3),rad.max().round(3))
    return [np.concatenate([V,P]),np.concatenate([F,T+o]),np.concatenate([U,T+ou]),np.concatenate([uv,np.array(uu)]),np.concatenate([Wt,skw(P,w0,g,.92,.50)]),np.concatenate([D,D2]),p,l]
puf=lambda V,Wt:np.where(arm(Wt)>.5,.017,.026)*np.clip((V[:,1]-.0)/.1,0,1)*np.clip((1.56-V[:,1])/.10,.15,1)
T4,T2,T3,T5,TE=lay('c04'),lay('c02'),lay('c03'),lay('c05'),lay('eleg');SH=lay('shoe');F2,FE,FS,TU,HM=lay('fc02'),lay('fel'),lay('fsuit'),lay('tunic'),lay('halt')
for g in 'mf':
    if g=='m':top('tee',g,'male_casualsuit04',[0],T4)
    else:top('tee',g,'female_casualsuit02',[2],F2)
    top('lng',g,'male_casualsuit02',[1],T2,infl=.002)
    top('hod',g,'male_casualsuit02',[1],T2,infa=lambda V,Wt:np.where(arm(Wt)>.5,.006,.010),edit=hood)
    top('puf',g,'male_casualsuit02',[1],T2,infa=puf)
    if g=='m':top('sht',g,'male_casualsuit03',[0],T3)
    else:top('sht',g,'female_elegantsuit01',[1],FE)
    top('fld',g,'male_casualsuit05',[1],T5,more=[('male_casualsuit05',[0,2],4,T5)])
    if g=='m':top('sut',g,'male_elegantsuit01',[1],TE)
    else:top('sut',g,'toigo_female_suit',[5,3,4],FS,more=[('toigo_female_suit',[2],4,FS)])
    if g=='m':top('cot',g,'male_elegantsuit01',[1],TE,edit=coat)
    else:top('cot',g,'toigo_female_suit',[5,3,4],FS,more=[('toigo_female_suit',[2],4,FS)],edit=coat)
    bot('jen',g,'male_casualsuit04' if g=='m' else 'female_casualsuit01',[1],T4,'snk',legs=None) if g=='m' else bot('jen',g,'male_casualsuit04',[1],T4,'snk',legs=None,infl=-.002)
    bot('slk',g,'male_elegantsuit01',[0],TE,'drs',legs=None)
    if g=='m':
        def wide(a,g):
            V=a[0].copy();t=np.clip((.86-V[:,1])/.3,0,1);s=np.sign(V[:,0]);cx=s*(.107+(.95-V[:,1])*.10);V[:,0]=cx+(V[:,0]-cx)*(1+.13*t);V[:,2]=V[:,2]*(1+.12*t);a[0]=V;return a
        bot('sho',g,'male_casualsuit04',[1],T4,'snk',infl=.004,keep=lambda V:V[:,1]>.50,hidey=.60,edit=wide)
    else:bot('sho',g,'female_casualsuit02',[0],F2,'snk',hidey=.86)
    if g=='f':
        def sk1(a,g):a[4]=skw(a[0],a[4],g,.95,.60);return a
        bot('ski',g,'female_elegantsuit01',[0],FE,'hel',hidey=.80,edit=sk1)
        def sk2(a,g):a[4]=skw(a[0],a[4],g,.95,.36);return a
        bot('lsk',g,'toigo_halter_dress_midi',[0],HM,'hel',hidey=.62,keep=lambda V:V[:,1]<1.04,edit=sk2)
        def dr(a,g):
            w=skw(a[0],a[4],g,.95,.55);a[4]=np.where((a[0][:,1]<.95)[:,None],w,a[4]);return a
        top('drs',g,'wdg_mycenaean_tunic',[0],TU,edit=dr)
        m=Me();s1,_=shoe('hel',g);m.add(*s1[:8]);s=skin(g,[7,8],set(s1[8]),extra=lambda V:V[:,1]<.70);m.add(*s[:8],N=s[8]);OUT['leg_f']=m.done()
for k,v in OUT.items():print(k,len(v['V']),len(v['F']),v['V'].min(0).round(2),v['V'].max(0).round(2))
pickle.dump((OUT,LAY),open('out/body.pkl','wb'));print(LAY)
