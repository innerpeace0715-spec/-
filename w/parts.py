import json,glob,re
for f in glob.glob('*read_file-*.txt'):
    d=json.load(open(f))
    for i,b in enumerate(d):
        t=b['text']
        m=re.match(r'\s*<untrusted-document-(\w+)>',t)
        if t.startswith('{'):
            j=json.loads(t); print(f,{k:j.get(k) for k in('offset','next_offset','total_lines','size')},end=' ')
        elif m: print(len(t))
