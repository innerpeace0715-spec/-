from base import *
import sys
with P() as p:
    start(p); print(p.ev(sys.argv[1]))
