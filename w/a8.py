from t import *
import sys,json
with P() as p:
    print(p.ev(open('side.js').read(),json.loads(sys.argv[1]))); p.shot(sys.argv[2])
