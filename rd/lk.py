from sm import *
for r,i,c in sorted(R)[:14]:
    q=res(P(i),12)[:,[0,2]];a,b,c_=q[:-2],q[1:-1],q[2:];v1=b-a;v2=c_-b;an=np.degrees(np.arccos(np.clip((v1*v2).sum(1)/(np.hypot(*v1.T)*np.hypot(*v2.T)),-1,1)));k=an.argmax();print(i,c,round(r),'길이',round(arc(P(i))[-1]),'꺾임',round(an[k]),'자리',12*(k+1),'t',E[i][3:5],'굽은 점들',[(12*(j+1),round(x)) for j,x in enumerate(an) if x>14][:8])
