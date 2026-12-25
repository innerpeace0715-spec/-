import json,base64,numpy as np,math
SRC='/home/claude/rd/layout0.json'
import os,shutil
if not os.path.exists(SRC):shutil.copy('/home/claude/f/site/assets/layout.json',SRC)
L=json.load(open(SRC));HALF,CELL,n=L['half'],L['cell'],L['n']
def ter():
    s=np.frombuffer(base64.b64decode(L['ter']),dtype=np.int8);o=np.frombuffer(base64.b64decode(L['terx']),dtype=np.int16)
    u=s.astype(np.int32).copy();u[s==-128]=o[:(s==-128).sum()];u=u.reshape(n,n)
    # r[f]=u+left+up-diag  (첫 행·열은 한 방향 누적)
    r=np.cumsum(np.cumsum(u,axis=0),axis=1);return r
def enc(r):
    u=r.astype(np.int64).copy();a=r.astype(np.int64);u[1:,1:]=a[1:,1:]-a[1:,:-1]-a[:-1,1:]+a[:-1,:-1];u[0,1:]=a[0,1:]-a[0,:-1];u[1:,0]=a[1:,0]-a[:-1,0]
    f=u.reshape(-1);big=(f<-127)|(f>127);s=f.copy();s[big]=-128;return base64.b64encode(s.astype(np.int8).tobytes()).decode(),base64.b64encode(f[big].astype(np.int16).tobytes()).decode()
T=ter()
def H(x,z):
    a=(x+HALF)/CELL;b=(z+HALF)/CELL;i=int(a);j=int(b);r=a-i;c=b-j
    l,f,h,u=T[j,i],T[j,i+1],T[j+1,i],T[j+1,i+1]
    return (l+(f-l)*r+(h-l)*c if r+c<1 else u+(h-u)*(1-r)+(f-u)*(1-c))/20
if __name__=='__main__':
    s,o=enc(T);print('복원 일치',s==L['ter'],o==L['terx'],T.min()/20,T.max()/20)
    for i in (2792,600,2827):x,y,z,_=L['nodes'][i];print(i,y,H(x,z))
