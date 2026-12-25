from base import *
with P() as p:
  start(p,960,540)
  print(p.ev("async()=>{await R(60);await shot();return HW.G.errN}"));p.shot('fin')
