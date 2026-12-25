from base import *
import sys
with P() as p:
    start(p,640,360); print(p.ev(sys.argv[1]))
