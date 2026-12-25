import json,base64,gzip,numpy as np,glob,sys
b64=lambda a:base64.b64encode(a).decode()
def planes(A,q):
    A=np.asarray(A,np.int64);n,c=A.shape;o=b''
    for r in range(c):
        v=A[:,r];d=np.diff(np.r_[0,v]);h=1<<(8*q-1);d=(d+h)%(2*h)-h;z=((d<<1)^(d>>63)).astype(np.uint64)&((1<<(8*q))-1)
        for k in range(q):o+=((z>>np.uint64(8*k))&np.uint64(255)).astype(np.uint8).tobytes()
    return o
def enc(R):
    n=len(R['m']);p=np.array(R['p']).reshape(n,3);s=float(np.abs(p).max()/32000);g={'s':s,'us':1.0,'n':n,'z':1,'p':b64(planes(np.round(p/s),2)),'nr':b64(np.array(R['n'],np.int8).tobytes()),'m':b64(np.array(R['m'],np.uint8).tobytes())}
    i=np.array(R['i']).reshape(-1,1);big=n>65535;g['big']=bool(big);g['i']=b64(planes(i,4 if big else 2));u=np.array(R['u']).reshape(n,2)
    if np.abs(u).max()>0:us=float(np.abs(u).max()/32000);g['us']=us;g['uv']=b64(planes(np.round(u/us),2))
    if 'w' in R:e=np.zeros((4,n),np.uint8);e[3]=R['w'];g['ex']=b64(e.tobytes())
    return g
if __name__=='__main__':
    import os
    S='/home/claude/f/site/assets/';os.makedirs(S+'cars',exist_ok=True);O={'car':{},'geo':{},'meta':{},'near':{},'wd':[]};tot=0
    gz=lambda D:{'z':b64(gzip.compress(json.dumps(D,separators=(',',':')).encode(),9))}
    for f in ['out/props.json','out/wheels.json']+sorted(glob.glob('out/*.json')):
        k=f.split('/')[-1][:-5];car=k.startswith('car_')
        if not car and k not in('props','wheels','guns','props2','people') or car and f in O.get('done',[]):continue
        d=json.load(open(f))
        if not car:
            for a,R in d['g'].items():O['geo'][a]=enc(R)
            if 'sl' in d:O['gs']=d['sl']
            continue
        N={}
        for a,R in d['g'].items():
            m=np.array(R['m']);i=np.array(R['i']).reshape(-1,3)
            if not len(i):continue
            P_=np.array(R['p'],float).reshape(-1,3);N_=np.array(R['n'],float).reshape(-1,3);C_=np.cross(P_[i[:,1]]-P_[i[:,0]],P_[i[:,2]]-P_[i[:,0]])
            if a.endswith(('_l','_f')):
                if np.einsum('ij,ij->i',P_[i[:,0]],C_).sum()<0:
                    i=i[:,::-1]
                    if (C_*N_[i].sum(1)).sum()>0:R['n']=(-N_).astype(int).tolist()
            elif '_k' in a[7:]:
                b_=(C_*N_[i].sum(1)).sum(1)<0;i[b_]=i[b_][:,::-1]
            R['i']=i[m[i[:,0]]!=44].reshape(-1).tolist()
            (O['car'] if a.endswith(('_l','_f')) else N)[a]=enc(R)
        P=np.array(d['g'][k]['p']).reshape(-1,3);O['meta'][k]={**d['meta'],'wh':[[round(v,3) for v in w] for w in d['wh']],'L':round(float(np.ptp(P[:,2])),3),'W':round(float(np.abs(P[:,0]).max()*2-.32),3),'H':round(float(P[:,1].max()),3)}
        O['near'][k]=[a[len(k):] for a in N]
        if d.get('wd'):O['wd'].append(k)
        z=json.dumps(gz(N));open(S+f'cars/{k}.json','w').write(z);tot+=len(z)
    s=json.dumps(gz(O));open(S+'models.json','w').write(s);print('models',len(s)>>10,'KB cars',tot>>10,'KB',len(O['near']))
