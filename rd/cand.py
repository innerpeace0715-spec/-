from ic import *
# 4815: 옮긴 자리 J 근처 시내 마디
e=E[4815];p1,p2=P(4803),P(4784);G=np.concatenate([p1,p2[1:]]);s=arc(G)
for sh in (400,450,520,600):
    C,d=at(G,s,arc(p1)[-1]+sh);r=np.array([-d[1],d[0]]);t=np.array([5988,1788])-C[[0,2]];r*=1 if r@t>0 else -1;J=C[[0,2]]+r*150
    c=[]
    for i,n_ in enumerate(N):
        v=np.array([n_[0],n_[2]])-J;D=np.hypot(*v)
        if 60<D<330 and v@r>0:c.append((round(D),i,round(v@r),round(v@np.array([d[0],d[1]])),[E[k][2] for k in range(len(E)) if i in E[k][:2]]))
    print(sh,C.round(),J.round(),sorted(c)[:8])
