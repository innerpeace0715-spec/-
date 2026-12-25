import json
w=json.load(open('/home/claude/g/site/assets/world.json'));s=json.load(open('/home/claude/g/site/assets/shops.json'))
print(w.keys(),s.keys(),len(w['geo']),len(s['geo']))
for k,v in w['meta'].items():
    if k.startswith('car_'): print(k,json.dumps(v))
g={**w['geo'],**s['geo']}
print([ (k,v['n']) for k,v in g.items() if k.startswith('car_')])
print([ (k,v['n']) for k,v in g.items() if k.startswith('w_') or 'wheel' in k or 'wing' in k])
print({k:(v if not isinstance(v,str) else len(v)) for k,v in g['car_sed'].items()})
