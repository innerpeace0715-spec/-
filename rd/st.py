from sm import *
fixed=0;fail=[];touched=set()
def leaves(n_,ex):return [hd(i,d,30) for i,d in adj[n_] if (i,d)!=ex]
for pas in range(2):
  for r,i,c in sorted([(curv(P(i)),i,e[2]) for i,e in enumerate(E) if e[2] in(0,1,2,5)]):
    if r>=(30 if c<2 else 20):break
    e=E[i]
    for d in(1,-1):
        n_=e[0] if d>0 else e[1];old=P(i);p=old if d>0 else old[::-1];s=arc(p);q=res(p,12)[:,[0,2]];v=np.diff(q,axis=0);an=np.degrees(np.arccos(np.clip((v[1:]*v[:-1]).sum(1)/(np.hypot(*v[1:].T)*np.hypot(*v[:-1].T)),-1,1)))
        L_=int(min(84,s[-1]*.5)//12)
        if not len(an) or an[:L_].max(initial=0)<22:continue
        oth=leaves(n_,(i,d));sb=bcl(old,wid(i));best=None;g=np.array([p[0,0],p[0,2]])
        for D in(50,65,80,100,125,150):
            if D>s[-1]*.62:continue
            a,b=[np.array([np.interp(D+k,s,p[:,j]) for j in(0,2)]) for k in(0,6)];td=(b-a)/np.hypot(*(b-a));base=(a-g)/np.hypot(*(a-g))
            for ph in range(-90,91,10):
                x=math.radians(ph);h0=np.array([base[0]*math.cos(x)-base[1]*math.sin(x),base[0]*math.sin(x)+base[1]*math.cos(x)]);ma=min([math.degrees(math.acos(np.clip(h0@o,-1,1))) for o in oth] or [180])
                if ma<38:continue
                l=np.hypot(*(a-g))
                for kk in(.33,.42):
                    h=herm(g,h0,a,td,l*kk,l*kk,24);tail=np.stack([np.interp(np.arange(D,min(s[-1],D+30),6),s,p[:,j]) for j in(0,2)],1);hh=np.concatenate([h,tail[1:]]);sr=curv(np.stack([hh[:,0],hh[:,0]*0,hh[:,1]],1))
                    sc=min(sr,45)+min(ma,75)*.25-abs(ph)*.05
                    if best is None or sc>best[0]:best=(sc,sr,ma,h,D)
        if best is None or best[1]<min(r*1.6,18):fail.append((round(r),i));continue
        h,D=best[3],best[4];pr=[proj(p,x) for x in h];y=np.interp(np.linspace(0,1,len(h)),[0,1],[p[0,1],np.interp(D,s,p[:,1])]);nw=np.stack([h[:,0],y,h[:,1]],1);m=s>D+1;br=e[6] if d>0 else e[6][::-1];np_=np.concatenate([nw,p[m]]);nb='0'*len(nw)+''.join(np.array(list(br))[m])
        bad=bcl(np_,wid(i))-sb;hard=[k for k in bad if L['bt'][L['bld'][k][0]][:2]=='s_' or L['bt'][L['bld'][k][0]] in('mansion','school','hangar','tw_land','lodge','terminal','hotel','hut')]
        if hard or len(bad)>6:fail.append((round(r),i,'건물'));continue
        vd|=bad
        if d<0:np_=np_[::-1];nb=nb[::-1]
        e[5]=[round(float(v),2) for v in np_.reshape(-1)];e[6]=nb;touched.add(n_);fixed+=1
for n_ in touched:trims(n_,cap=60)
print('고친 어귀',fixed,'실패',len(fail),fail[:10],'없앨 건물 누계',len(vd))
R=[(curv(P(i)),i,e[2]) for i,e in enumerate(E) if e[2]!=4]
for c in(0,1,2,5):
    v=[r for r,i,k in R if k==c];print(c,len(v),{t:int(sum(x<t for x in v)) for t in(8,12,18,25,35,50)})
