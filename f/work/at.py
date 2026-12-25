import sys
s=open('/home/user/-/f/site/app.js').read()
q=sys.argv[1];b=int(sys.argv[2]);a=int(sys.argv[3]);k=int(sys.argv[4]) if len(sys.argv)>4 else 0
i=-1
for _ in range(k+1): i=s.index(q,i+1)
print(s[max(0,i-b):i+a])
