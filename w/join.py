import json,glob,re,hashlib,shutil
D='/tmp/claude-tool-results/ad03497a-636f-5045-9ee8-d2a0cb585dbf/'
S='/home/user/-/g/site/assets/'
import os; os.makedirs(S,exist_ok=True)
P={25697517:{},14073809:{}}
for f in glob.glob(D+'*read_file-*.txt'):
    d=json.load(open(f)); j=body=None
    for b in d:
        t=b['text']
        if t.startswith('{') and j is None: j=json.loads(t)
        else:
            m=re.match(r'<untrusted-document-(\w+)>',t)
            if m: body=t[m.end():t.rindex('</untrusted-document-'+m[1]+'>')]
    if j and body is not None and not(j['offset']==2): P[j['size']][j['offset']]=body
for sz,name,h in((25697517,'world.json','d60895a065c34c0f7bcaa92812e24aa13be67232d71385cb40e6cee814a575e4'),(14073809,'shops.json','d07878a5f3abe23f5ca2d7a019a85bbede8a605dc6e77ca3fc1afc0b724aba9d')):
    s=''.join(P[sz][k] for k in sorted(P[sz])).encode()
    ok=hashlib.sha256(s).hexdigest()==h
    print(name,len(P[sz]),len(s),sz,ok)
    if not ok and s.endswith(b'\n'): s=s[:-1]
    open(S+name,'wb').write(s)
for f in glob.glob(D+'*blob*.json'):
    h=hashlib.sha256(open(f,'rb').read()).hexdigest()
    shutil.copy(f,S+('layout.json' if h.startswith('bffa4b') else 'tex.json'))
