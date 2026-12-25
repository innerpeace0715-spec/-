from t import *
import sys,json
with P() as p:
    print(p.ev(open('turn.js').read(),[json.loads(sys.argv[1]),[25,60,110,170]]))
