# 몸·옷·머리 굽기 → /home/user/-/hum/out/*.npz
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
NK=lambda V:(V[:,1]>1.452)&(np.abs(V[:,0])<.115)
def skin(g,regs,hide,extra=None):
    P=BP[g];V=P/10;D=(BF[g]-P)/10;b=np.array([all(RG[f]!=255) for f in FV]);r=np.isin(RG[FV],regs).all(1)|(np.isin(RG[FV],regs).any(1)&np.isin(RG[FV],regs+[1] if 2 in regs else regs).all(1));h=np.isin(FV,list(hide)).all(1);k=b&r&~h
    if 2 in regs:k&=~NK(V)[FV].all(1)
    if extra is not None:k&=extra(V)[FV].all(1)
    F,U=tri(FV[k].tolist(),FU[k].tolist());Fa,_=tri(FV[b].tolist(),FU[b].tolist())
    return V,F,U,UV,W,D,0,0 if g=='m' else 1,vn(V,Fa)
def shoe(kind,g):
    i={'snk':0,'drs':1,'hel':2}[kind];sid={'snk':'shoes05','drs':'shoes04','hel':'shoes03'}[kind]
    it=item('shoes',sid);q=prox(it['file'],BP[g]);c,l,fl=comps(q);big=[j for j in range(c) if (fl==j).sum()>300 or (fl==j).sum()==40];sock=[j for j in range(c) if (fl==j).sum()==126]
    f=lambda uv:np.stack([(uv[:,0]%1)*.49+.005+(i%2)*.5,(uv[:,1]%1)*.49+.005+(i//2)*.5],1)
    return garm(sid,g,big,3,lay('shoe'),shoe=1,uvm=f),garm(sid,g,sock,5,lay('shoe'),shoe=1,uvm=f)
def skw(V,Wt,g,y0,y1,m=1.,band=.17):
    """치마: 다리 사이가 갈라지지 않게 좌우를 부드럽게 섞는다. 앉으면 허벅지를 따라가고 무릎 아래는 늘어진다"""
    W2=np.zeros_like(Wt);t=np.clip((y0-V[:,1])/(y0-y1),0,1);t=t*t*(3-2*t);t=np.clip(t*2.2,0,1)*m;x=V[:,0];l=np.clip(.5+x/band,0,1);l=l*l*(3-2*l);k=np.clip((.50-V[:,1])/.12,0,1)*.62
    W2[:,ID['hips']]=1-t
    for s,q in(('L',l),('R',1-l)):W2[:,ID['thi'+s]]=t*q*(1-k);W2[:,ID['shi'+s]]=t*q*k
    up=np.clip((V[:,1]-(y0-.02))/.05,0,1)[:,None];return W2*(1-up)+Wt*up
OUT={}
def top(nm,g,outf,cs,layer,part=1,skinr=(2,4,5,6),infl=0,infa=None,more=(),edit=None,keep=None,hidex=(),bare=0):
    m=Me();a=garm(outf,g,cs,part,layer,infl,infa,keep=keep);hide=a[8]|set(hidex)
    a=list(a[:8]);
    if edit:a=edit(a,g)
    m.add(*a)
    if bare:vv=BP[g]/10;q_=JX[g]/10;hide={i for i in hide if not (W[i][[ID[x+s] for x in('for','ftw','han') for s in 'LR']].sum()>.02 or W[i][[ID[x+s] for x in('arm','atw') for s in 'LR']].sum()>.5 and min(np.linalg.norm(vv[i]-q_[ID['for'+s]]) for s in 'LR')<.11)}
    for o,c,pt,ly in more:m.add(*garm(o,g,c,pt,ly)[:8])
    s=skin(g,list(skinr),hide);m.add(*s[:8],N=s[8]);OUT[nm+'_'+g]=m.done()
def bot(nm,g,outf,cs,layer,sh,infl=0,legs=(7,8),keep=None,edit=None,hidey=None,part=2):
    m=Me();a=garm(outf,g,cs,part,layer,infl,None,keep=keep);hide=a[8];a=list(a[:8])
    if edit:a=edit(a,g)
    m.add(*a);s1,s2=shoe(sh,g);m.add(*s1[:8]);
    if sh!='hel':m.add(*s2[:8])
    if legs:
        s=skin(g,list(legs)+([9] if sh=='hel' else []),set(s1[8]) if sh!='hel' else set(),extra=(lambda V:(V[:,1]<(hidey or 9))&(V[:,1]>(.052 if sh=='hel' else -1))) if hidey or sh=='hel' else None);m.add(*s[:8],N=s[8])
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
def band(y0,y1,r0,r1,fl=.0,front=.018,th=.006,cw=.75):
    """목을 두르는 깃: y0→y1 높이, r0→r1 반지름(목에서 떨어진 거리), front 앞쪽이 낮은 정도"""
    def f(a,g):
        V,F,U,uv,Wt,D,p,l=a;q=JX[g]/10;P=[];uu=[];T=[];n=30;pr=[(0,0),(.35,0),(.7,0),(1,0),(1.04,-.5),(1.0,-1),(.6,-1),(.2,-1)];k=len(pr);nr=.052 if g=='f' else .061
        c0=q[ID['neck']];c1=q[ID['head']];hd=(c1-c0)/np.linalg.norm(c1-c0)
        for i in range(n):
            t=i/n*2*np.pi;fr=.5+.5*np.cos(t)
            for j,(h,d) in enumerate(pr):
                y=y0+(y1-y0)*h;r=nr+r0+(r1-r0)*min(h,1)+fl*max(h,0)**2+d*th+.010*(1-fr)*(r1>.01);c=c0+hd*((y-c0[1])/hd[1])
                P.append([c[0]+np.sin(t)*r,y-front*fr*(1.2-.2*h),c[2]+np.cos(t)*r*1.10-.004]);uu.append((.10+.2*i/n,.75+.02*j/k))
        P=np.array(P)
        for i in range(n):
            for j in range(k-1):x=i*k+j;y=((i+1)%n)*k+j;T+=[(x,y,x+1),(y,y+1,x+1)]
        T=np.array(T);W2=np.zeros((len(P),NB));h=np.clip((P[:,1]-y0)/max(y1-y0,1e-3),0,1);W2[:,ID['neck']]=cw*h*.6+.2;W2[:,ID['chest']]=1-W2[:,ID['neck']];o=len(V);ou=len(uv);b=np.zeros((len(P),3))
        return [np.concatenate([V,P]),np.concatenate([F,T+o]),np.concatenate([U,T+ou]),np.concatenate([uv,np.array(uu)]),np.concatenate([Wt,W2]),np.concatenate([D,b]),p,l]
    return f
def coat(a,g):
    """재킷 밑단을 무릎께까지 늘인다. 고리의 반지름은 그 높이의 재킷 겉면에서 재서 이음매가 드러나지 않게 한다"""
    V,F,U,uv,Wt,D,p,l=a;u_=np.zeros(len(V),bool);u_[F.ravel()]=1;b=u_&(arm(Wt)<.25)&(V[:,1]<1.16);Q=V[b];hem=Q[:,1].min();z0=Q[Q[:,1]<hem+.15];cz=(z0[:,2].min()+z0[:,2].max())/2;n=56;ys=np.concatenate([[1.035,1.0,.965],np.linspace(.93,.47,11)]);R=len(ys);P=[];uu=[]
    A=np.arctan2(Q[:,0],Q[:,2]-cz);r_=np.hypot(Q[:,0],Q[:,2]-cz);rad=np.zeros((R,n))
    for r,y in enumerate(ys):
        if y<hem+.03:rad[r]=rad[r-1];continue
        for i in range(n):
            d=np.abs((A-i/n*2*np.pi+np.pi)%(2*np.pi)-np.pi);w=(d<.17)&(np.abs(Q[:,1]-y)<.045);rad[r,i]=np.percentile(r_[w],92) if w.any() else np.nan
        k=~np.isnan(rad[r]);rad[r]=np.interp(np.arange(n),np.nonzero(k)[0],rad[r][k],period=n)
        for _ in range(3):rad[r]=(np.roll(rad[r],1)+2*rad[r]+np.roll(rad[r],-1))/4
    for r,y in enumerate(ys):
        t=max(0,(1.0-y)/(1.0-.47));e=[-.006,.0035,.005][r] if r<3 else .006
        for i in range(n+1):
            th=i/n*2*np.pi;q=rad[r][i%n]*(1+.30*t**1.2)+e+.007*t*np.sin(th*7+1.3)*(1-.6*np.cos(th)**8);P.append([np.sin(th)*q,y,cz+np.cos(th)*q+(.010*t if abs(th-np.pi)>2.9 else 0)]);uu.append((.30+.16*abs(((i/n*4)%2)-1),.10+.30*abs(1-((r/(R-1)*1.0)%2))))
    P=np.array(P);T=[]
    for r in range(R-1):
        for i in range(n):
            if r>4 and (i==0 or i==n-1) and 0:continue
            x=r*(n+1)+i;y=x+n+1;T+=[(x,y,x+1),(x+1,y,y+1)]
    T=np.array(T);nn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]])
    if (nn*(P[T].mean(1)-[0,0,cz]))[:,[0,2]].sum()<0:T=T[:,::-1]
    from scipy.spatial import cKDTree
    _,ix=cKDTree(V[b]).query(P*[1,0,1]+[0,1,0]*np.clip(P[:,1:2],hem,None));D2=D[b][ix];w0=Wt[b][ix]
    o=len(V);ou=len(uv);return [np.concatenate([V,P]),np.concatenate([F,T+o]),np.concatenate([U,T+ou]),np.concatenate([uv,np.array(uu)]),np.concatenate([Wt,skw(P,w0,g,.94,.60)]),np.concatenate([D,D2]),p,l]
def cut(fn):
    """fn(V)>0 인 쪽만 남기고 삼각형을 반듯하게 자른다"""
    def f(a,g):
        V,F,U,uv,Wt,D,p,l=a;V=list(V);uv=list(uv);Wt=list(Wt);D=list(D);v0=np.array(V);d=fn(v0,np.array(Wt));F2=[];U2=[];E={};EU={}
        def mid(i,j,ui,uj):
            k=(i,j) if i<j else (j,i);
            if k not in E:
                t=d[k[0]]/(d[k[0]]-d[k[1]]);V.append(V[k[0]]*(1-t)+V[k[1]]*t);w=Wt[k[0]]*(1-t)+Wt[k[1]]*t;Wt.append(w);D.append(D[k[0]]*(1-t)+D[k[1]]*t);E[k]=len(V)-1
            t=d[i]/(d[i]-d[j]);uv.append(uv[ui]*(1-t)+uv[uj]*t);return E[k],len(uv)-1
        for f_,u_ in zip(F,U):
            s_=d[f_]>0
            if s_.all():F2.append(f_);U2.append(u_);continue
            if not s_.any():continue
            pf=[];pu=[]
            for i in range(3):
                j=(i+1)%3
                if s_[i]:pf.append(f_[i]);pu.append(u_[i])
                if s_[i]!=s_[j]:m,mu=mid(f_[i],f_[j],u_[i],u_[j]);pf.append(m);pu.append(mu)
            for i in range(1,len(pf)-1):F2.append([pf[0],pf[i],pf[i+1]]);U2.append([pu[0],pu[i],pu[i+1]])
        return [np.array(V),np.array(F2),np.array(U2),np.array(uv),np.array(Wt),np.array(D),p,l]
    return f
seq=lambda *fs:(lambda a,g:[a:=f(a,g) for f in fs][-1])
puf=lambda V,Wt:(np.where(arm(Wt)>.5,.020,.030)+np.where(arm(Wt)>.5,.0,.008)*np.sin(V[:,1]*11*2*np.pi))*np.clip((V[:,1]-.0)/.1,0,1)*np.clip((1.56-V[:,1])/.10,.15,1)
T4,T2,T3,T5,TE=lay('c04'),lay('c02'),lay('c03'),lay('c05'),lay('eleg');SH=lay('shoe');F2,FE,FS,TU,HM=lay('fc02'),lay('fel'),lay('fsuit'),lay('tunic'),lay('halt')
def main():
    for g in 'mf':
        if g=='m':top('tee',g,'male_casualsuit04',[0],T4)
        else:top('tee',g,'female_casualsuit02',[2],F2)
        top('lng',g,'male_casualsuit02',[1],T2,infl=.002)
        top('ttl',g,'male_casualsuit02',[1],T2,infl=.003,edit=band(1.455,1.545,.006,.004,th=.004,front=.006))
        top('jkt',g,'male_casualsuit02',[1],T2,infa=lambda V,Wt:np.where(arm(Wt)>.5,.007,.012),edit=band(1.455,1.520,.012,.020,th=.006,front=.030))
        top('hod',g,'male_casualsuit02',[1],T2,infa=lambda V,Wt:np.where(arm(Wt)>.5,.006,.010),edit=hood)
        top('puf',g,'male_casualsuit02',[1],T2,infa=puf,edit=band(1.450,1.545,.018,.026,th=.014,front=.022))
        if g=='m':top('sht',g,'male_casualsuit03',[0],T3)
        else:top('sht',g,'female_elegantsuit01',[1],FE)
        q_=JX[g]/10;hf={s:(q_[ID['arm'+s]],q_[ID['for'+s]]) for s in 'LR'}
        def slv(V,Wt,hf=hf):
            d=np.ones(len(V));a_=arm(Wt)>.45
            for s,k in(('L',1),('R',-1)):
                p0,p1=hf[s];u=p1-p0;t=((V-p0)@u)/(u@u);m=a_&(V[:,0]*k>0);d[m]=.80-t[m]
            return d
        if g=='m':top('ssh',g,'male_casualsuit03',[0],T3,edit=cut(slv),bare=1,infl=.002)
        else:top('ssh',g,'female_elegantsuit01',[1],FE,edit=cut(slv),bare=1,infl=.002)
        top('fld',g,'male_casualsuit05',[1],T5,more=[('male_casualsuit05',[0,2],4,T5)])
        if g=='m':top('sut',g,'male_elegantsuit01',[1],TE)
        else:top('sut',g,'toigo_female_suit',[5,3,4],FS,more=[('toigo_female_suit',[2],4,FS)])
        if g=='m':top('cot',g,'male_elegantsuit01',[1],TE,edit=coat)
        else:top('cot',g,'toigo_female_suit',[5,3,4],FS,more=[('toigo_female_suit',[2],4,FS)],edit=coat)
        bot('jen',g,'male_casualsuit04' if g=='m' else 'female_casualsuit01',[1],T4,'snk',legs=None) if g=='m' else bot('jen',g,'male_casualsuit04',[1],T4,'snk',legs=None,infl=-.002)
        bot('slk',g,'male_elegantsuit01',[0],TE,'drs',legs=None,edit=lambda a,g:(a.__setitem__(0,a[0]+vn(a[0],a[1])*(.008*np.clip((.20-a[0][:,1])/.10,0,1))[:,None]),a)[1])
        if g=='m':
            def wide(a,g):
                V=a[0].copy();t=np.clip((.86-V[:,1])/.3,0,1);s=np.sign(V[:,0]);cx=s*(.107+(.95-V[:,1])*.10);V[:,0]=cx+(V[:,0]-cx)*(1+.13*t);V[:,2]=V[:,2]*(1+.12*t);a[0]=V;return a
            bot('sho',g,'male_casualsuit04',[1],T4,'snk',infl=.004,hidey=.60,edit=seq(wide,cut(lambda V,Wt:V[:,1]-.52)))
        else:bot('sho',g,'female_casualsuit02',[0],F2,'snk',hidey=.86)
        if g=='f':
            def sk1(a,g):a[4]=skw(a[0],a[4],g,.95,.60);return a
            bot('ski',g,'female_elegantsuit01',[0],FE,'hel',hidey=.63,edit=sk1)
            def sk2(a,g):a[4]=skw(a[0],a[4],g,.95,.36);return a
            bot('lsk',g,'toigo_halter_dress_midi',[0],HM,'hel',hidey=.40,keep=lambda V:V[:,1]<1.04,edit=sk2)
            def dr(a,g):
                w=skw(a[0],a[4],g,.95,.55);a[4]=np.where((a[0][:,1]<.95)[:,None],w,a[4]);return a
            top('drs',g,'wdg_mycenaean_tunic',[0],TU,edit=dr)
            m=Me();s1,_=shoe('hel',g);m.add(*s1[:8]);s=skin(g,[7,8,9],set(),extra=lambda V:(V[:,1]<.56)&(V[:,1]>.052));m.add(*s[:8],N=s[8]);OUT['leg_f']=m.done()
    for k,v in OUT.items():print(k,len(v['V']),len(v['F']),v['V'].min(0).round(2),v['V'].max(0).round(2))
    pickle.dump((OUT,LAY),open('out/body.pkl','wb'));print(LAY)
if __name__=='__main__':main()
