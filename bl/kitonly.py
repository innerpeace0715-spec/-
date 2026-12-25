import sys,json,os
import cars,detail
from cars import *
from hull import Hull
MN={m[0]:i for i,m in enumerate(json.load(open('/home/claude/f/site/assets/world.json'))['mats'])}
for k in sys.argv[1:]:
    f=f'out/{k}.json'
    if not os.path.exists(f):continue
    KEY[0]=k;D=ALL[k]();j=json.load(open(f))
    if 'inf' not in D or D['inf']['cab'] or k in('car_bug','car_mon'):continue
    j['g']={a:v for a,v in j['g'].items() if not a.startswith(k+'_k')}
    for a,t in detail.kits(D,Hull(D['c'],58,15,12,12),surf,line,k).items():t.weld();j['g'][k+'_k'+a]=t.pack(MN)
    j['wd']=bool(D['inf']['clad'] or D['inf']['bed']);json.dump(j,open(f,'w'));print(k,flush=True)
