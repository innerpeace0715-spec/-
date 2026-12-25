from base import *
import sys
exec(open('gv.py').read().split('with P()')[0].split('import sys')[1].replace("sys.argv[1:4]","('dot0','ak47','ads')").replace("dict(a.split('=') for a in sys.argv[4].split(',')) if len(sys.argv)>4 else {}","{'optic':'dot'}"))
exec('with P()'+open('gv.py').read().split('with P()')[1])
