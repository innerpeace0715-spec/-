import json,sys
import matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
d=json.load(open('roads.json'));E=d['E'];N={n['i']:n for n in d['N']}
C={0:'#d08a1c',1:'#6b7a88',2:'#b8bec4',3:'#c0302a',4:'#2a62c0',5:'#8a6a3a'}
fig,ax=plt.subplots(1,2,figsize=(18,9))
for a in ax:
    for e in sorted(E,key=lambda e:-e['c'] if e['c'] not in(3,4) else 9-e['c']*-1):
        P=e['P'];a.plot(P[0::3],P[2::3],c=C[e['c']],lw={0:1.2,1:.8,2:.4,3:2,4:1.6,5:.5}[e['c']])
    a.set_aspect('equal');a.invert_yaxis()
xs=[v for e in E if e['c'] in(4,) for v in e['P'][0::3]];zs=[v for e in E if e['c']==4 for v in e['P'][2::3]]
hub=[n for n in N.values() if sum(1 for e in E if e['c']==3 and n['i'] in(e['a'],e['b']))>=3];print('분기점',[(h['i'],round(h['x']),round(h['z']),h['deg']) for h in hub])
R=[(e['i'],e['a'],e['b'],e['ow'],e['ln'],round(e['P'][0]),round(e['P'][2]),round(e['P'][-3]),round(e['P'][-1])) for e in E if e['c']==4];print(R)
a=ax[1]
if len(sys.argv)>1:x,z,r=map(float,sys.argv[1:4])
else:x,z,r=xs[0],zs[0],700
a.set_xlim(x-r,x+r);a.set_ylim(z+r,z-r)
plt.tight_layout();plt.savefig('rp.png',dpi=60)
