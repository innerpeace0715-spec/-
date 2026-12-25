import re,sys,os
# ss.py 문자열 앞 뒤 [개수] : 한글 푼 app.js 검색
A='/home/claude/f/site/app.js';K='/home/claude/f/work/app.ko.js'
if not os.path.exists(K) or os.path.getmtime(K)<os.path.getmtime(A):
    s=open(A,encoding='utf8').read();open(K,'w',encoding='utf8',errors='replace').write(re.sub(r'\\u([0-9a-f]{4})',lambda m:chr(int(m[1],16)) if not 0xd800<=int(m[1],16)<0xe000 else m[0],s))
s=open(K,encoding='utf8').read();q,b,a=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);n=int(sys.argv[4]) if len(sys.argv)>4 else 5
m=[x.start() for x in re.finditer(q if q.startswith('(?') else re.escape(q),s)];print(f'## {q} : {len(m)}')
for x in m[:n]:print(f'[{x}]',s[max(0,x-b):x+a].replace('\n',' '))
