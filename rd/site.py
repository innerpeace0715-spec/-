from lay import *
E=L['edges'];N=L['nodes'];bt=L['bt'];ramps=[i for i,e in enumerate(E) if e[2]==4 and str(i) not in L['ow']]
def P(i):return np.array(E[i][5]).reshape(-1,3)
allp=[]
for i,e in enumerate(E):
    p=P(i);
    for k in range(len(p)-1):allp.append((i,e[2],p[k],p[k+1]))
A=np.array([[a[2][0],a[2][2],a[3][0],a[3][2]] for a in allp])
B=np.array([[b[1],b[3]] for b in L['bld']])
for r in ramps:
    e=E[r];hn=e[0];x,y,z,_=N[hn];p=P(r);inc=[i for i,q in enumerate(E) if hn in q[:2] and q[2]==3]
    # 고속도로 방향
    q=P(inc[0]);d=(q[1]-q[0]) if E[inc[0]][0]==hn else (q[-1]-q[-2]);d=np.array([d[0],d[2]]);d/=np.hypot(*d)
    t=p[-1]-p[0];t=np.array([t[0],t[2]]);side=np.sign(d[0]*t[1]-d[1]*t[0]);nn=np.array([-d[1],d[0]])*side  # 가까운 쪽
    def near(lo,hi,al):
        c=[];mid=(A[:,:2]+A[:,2:])/2-np.array([x,z]);u=mid@d;w=mid@nn;m=(abs(u)<al)&(w>lo)&(w<hi)
        return sorted({(allp[k][0],allp[k][1]) for k in np.where(m)[0] if allp[k][0] not in inc+[r]})
    b=B-np.array([x,z]);u=b@d;w=b@nn
    print(r,'위치',round(x),round(z),'길이',round(np.hypot(*np.diff(p[:,[0,2]],axis=0).T).sum()),'고속 간선',[ (i,E[i][0]==hn,round(np.hypot(*np.diff(P(i)[:,[0,2]],axis=0).T).sum())) for i in inc],'끝 높이',round(y,1),round(N[e[1]][1],1))
    print('   가까운쪽 도로',near(20,130,330),'건물',int(((abs(u)<330)&(w>15)&(w<130)).sum()))
    print('   먼쪽 도로',near(-130,-20,330),'건물',int(((abs(u)<330)&(w<-15)&(w>-130)).sum()),'먼쪽 땅높이',[round(H(x-nn[0]*k,z-nn[1]*k),1) for k in(30,70,110)],'교차간선',near(-20,20,330))
