import sys
s=open('/home/user/-/g/orig.js',encoding='utf8').read()
for a in sys.argv[1:]:
    k,_,n=a.rpartition('@');b,f=(n.split(',')+['0'])[:2]
    i=s.find(k);c=s.count(k)
    print('##',k,c);print(s[max(0,i-int(b)):i+int(f)]);print()
