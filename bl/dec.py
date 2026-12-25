import json,base64,numpy as np
W=None
def load():
    global W
    if W is None:W=json.load(open('/home/claude/f/site/assets/world.json'))
    return W
def fS(e,t,n,i,dt):
    e=np.frombuffer(e,np.uint8);o=np.zeros((t,n),np.int64)
    for r in range(n):
        a=r*i*t;f=e[a:a+t].astype(np.int64)|(e[a+t:a+2*t].astype(np.int64)<<8)
        if i==4:f|=(e[a+2*t:a+3*t].astype(np.int64)<<16)|(e[a+3*t:a+4*t].astype(np.int64)<<24)
        o[:,r]=np.cumsum((f>>1)^-(f&1))
    return o.astype(dt)
def dec(k):
    W=load();g=W['geo'][k];b=lambda s:base64.b64decode(g[s]);n=g['n'];R={}
    p=fS(b('p'),n,3,2,np.int16) if g.get('z') else np.frombuffer(b('p'),np.int16).reshape(n,3)
    R['p']=p*g['s'];R['n']=np.frombuffer(b('nr'),np.int8)[:n*3].reshape(n,3)/127;R['m']=np.frombuffer(b('m'),np.uint8)[:n]
    R['u']=(fS(b('uv'),n,2,2,np.int16) if g.get('z') else np.frombuffer(b('uv'),np.int16).reshape(n,2))*g['us'] if g.get('uv') else np.zeros((n,2))
    e=np.frombuffer(b('ex'),np.uint8) if g.get('ex') else np.zeros(n*4,np.uint8);R['x']=e[:n*4].reshape(4,n).T if g.get('z') else e[:n*4].reshape(n,4)
    i=b('i');q=4 if g['big'] else 2;R['i']=(fS(i,len(i)//q,1,q,np.uint32 if q==4 else np.uint16) if g.get('z') else np.frombuffer(i,np.uint32 if q==4 else np.uint16)).reshape(-1)
    return R
if __name__=='__main__':
    import sys
    M=[m[0] for m in load()['mats']]
    for k in sys.argv[1:]:
        R=dec(k);P=R['p'];l=R['m']==59
        print(k,len(P),len(R['i'])//3,'bb',P.min(0).round(2),P.max(0).round(2),{M[a]:int(c) for a,c in zip(*np.unique(R['m'],return_counts=True))},'uvleaf',R['u'][l].min(0).round(2) if l.any() else '',R['u'][l].max(0).round(2) if l.any() else '','x',R['x'].min(0),R['x'].max(0),R['x'].mean(0).round())
