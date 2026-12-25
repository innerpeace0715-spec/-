from base import *
with P() as p:
    start(p)
    print(p.ev("""async()=>performance.getEntriesByType('resource').filter(r=>r.responseStatus>=400).map(r=>r.name)"""))
