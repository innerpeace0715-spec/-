import gzip,json,glob,numpy as np
R=glob.glob('/home/claude/ext/ara3d-data*/package/assets/')[0]
def pack(f):
    b=gzip.decompress(open(R+f,'rb').read());n=int.from_bytes(b[4:8],'little');h=json.loads(b[8:8+n].decode().rstrip('\0 '));o=8+n
    A={}
    for a in h['arrays']:
        t={'Uint32Array':'<u4','Float32Array':'<f4','Uint8Array':'u1','Int16Array':'<i2','Uint16Array':'<u2','Int32Array':'<i4','Int8Array':'i1'}[a['type']]
        A[a['name']]=np.frombuffer(b,t,a['length'],o+a['offset'])
    return h['meta'],A
BM,BA=pack('base.pack');TM,TA=pack('targets.pack');CAT=json.load(open(R+'catalog.json'))
if __name__=='__main__':
    print({k:(v.dtype,len(v)) for k,v in BA.items()});print([k for k in BM]);print({k:(str(v)[:200]) for k,v in BM.items() if k not in('joints',)})
    print({k:(v.dtype,len(v)) for k,v in TA.items()});T=TM['targets'];print(len(T))
    import collections;g=collections.defaultdict(list)
    for k in T:g[k.rsplit('/',1)[0]].append(k.rsplit('/',1)[1])
    for k,v in g.items():print(k,len(v),v[:14] if 'macro' not in k and 'expr' not in k else v[:80])
