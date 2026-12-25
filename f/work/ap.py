import sys
def add(L):
    s=open('/home/claude/f/src/patch.js').read().rstrip();assert s.endswith('};')
    open('/home/claude/f/src/patch.js','w').write(s[:-2]+'\n'.join(L)+'\n};\n')
