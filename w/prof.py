from base import *
import collections
with P() as p:
  start(p,960,540)
  p.ev("async()=>{const h=HW,G=h.G;G.noR=true;h.S.min=720;h.emit('tp',{x:906,z:1110});await R(300)}")
  s=p.cd;s.send('Profiler.enable');s.send('Profiler.setSamplingInterval',{'interval':200});s.send('Profiler.start')
  print(p.ev("async()=>{const a=performance.now();for(let i=0;i<400;i++)HW.step(1/60,1/60);return (performance.now()-a)/400}"))
  r=s.send('Profiler.stop')['profile'];N={n['id']:n for n in r['nodes']};c=collections.Counter(r['samples']);self_=collections.Counter();tot=collections.Counter();par={}
  for n in r['nodes']:
    for ch in n.get('children',[]):par[ch]=n['id']
  T=len(r['samples'])
  for i,k in c.items():
    self_[N[i]['callFrame']['functionName'] or '?'+str(N[i]['callFrame']['lineNumber'])]+=k
    seen=set();j=i
    while j:
      f=N[j]['callFrame'];nm=f['functionName'] or '?'+str(f['lineNumber'])
      if nm not in seen:tot[nm]+=k;seen.add(nm)
      j=par.get(j)
  print('SELF',[(a,round(b/T*100,1)) for a,b in self_.most_common(28)]);print('TOT',[(a,round(b/T*100,1)) for a,b in tot.most_common(60)])
