import json,base64,numpy as np,math
from scipy import ndimage as nd
import lay
L=json.load(open('layout1.json'));T=lay.ter() if False else None
import lay
lay.L=L;T=lay.ter();H,CELL,n=L['half'],L['cell'],L['n']
Z=np.frombuffer(base64.b64decode(L['zone']),dtype=np.uint8).copy();ac=math.ceil(n/2);Z=Z.reshape(ac,ac)
print('구역 분포',np.bincount(Z.reshape(-1)))
h=T/20.0;occ=np.zeros((n,n),bool)
for b in L['bld']:
    if L['bt'][b[0]]=='void':continue
    i=int((b[1]+H)/CELL);j=int((b[3]+H)/CELL);occ[max(0,j-2):j+3,max(0,i-2):i+3]=1
for e in L['edges']:
    p=np.array(e[5]).reshape(-1,3);s=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]);t=np.arange(0,s[-1]+8,8);x=np.interp(t,s,p[:,0]);z=np.interp(t,s,p[:,2]);i=((x+H)/CELL).astype(int);j=((z+H)/CELL).astype(int)
    for a in(-1,0,1,2):
        for c in(-1,0,1,2):occ[np.clip(j+a,0,n-1),np.clip(i+c,0,n-1)]=1
for a in L['airs']:pass
k=11;rng=nd.maximum_filter(h,k)-nd.minimum_filter(h,k);oc=nd.maximum_filter(occ,k+2);ok=(~oc)&(rng<3)&(h>3)
J,I=np.where(ok);X=I*CELL-H;Zz=J*CELL-H;D=np.hypot(X-1000,Zz-3000);o=np.argsort(D)[:12]
for q in o:print(X[q],Zz[q],round(D[q]),'높이',h[J[q],I[q]],'폭',round(rng[J[q],I[q]],2),'구역',Z[J[q]//2,I[q]//2])
X0,Z0,Y0=-2125,7900,15.8
i0=int((X0+H)/CELL);j0=int((Z0+H)/CELL)
for j in range(j0-8,j0+9):
    for i in range(i0-8,i0+9):
        d=max(abs(i-i0),abs(j-j0));w=1 if d<=5 else max(0,1-(d-5)/3);T[j,i]=int(round(T[j,i]*(1-w)+Y0*20*w))
a,b=j0//2,i0//2;Z[a-3:a+5,b-3:b+5]=6
L['zone']=base64.b64encode(Z.astype(np.uint8).tobytes()).decode();s,o=lay.enc(T);L['ter'],L['terx']=s,o
L['lot']=[X0,Y0,Z0]
assert (lay.ter()==T).all()
json.dump(L,open('layout2.json','w'),separators=(',',':'),ensure_ascii=False);print('저장',lay.H(X0,Z0),lay.H(X0+100,Z0-90))
