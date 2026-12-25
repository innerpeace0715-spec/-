import sys,re
L=open('/home/claude/g/read/k.js',encoding='utf8').read().split('\n')
r=re.compile(sys.argv[1]);n=int(sys.argv[2]) if len(sys.argv)>2 else 60
c=0
for i,l in enumerate(L,1):
  m=r.search(l)
  if m:
    c+=1
    if c<=n:
      s=max(0,m.start()-90);print(i,l[s:s+230].strip())
print('total',c)
