from t import *
import json
with P() as p:
    p.load(); p.ev(open('boot.js').read()); p.ev('()=>{HW.emit("tp",{x:1200,z:1200});HW.close();}')
    ids=["car_hat","car_sed","car_suv","car_van","car_mus","car_por","car_lam","car_trk"]
    print(p.ev(open('turn.js').read(),[ids,[25,60,110,170]]))
    ids=["car_lim","car_ral","car_ev","car_evs","car_evx","car_cmp","car_box","car_mon","car_opn","car_gwx","car_drg","car_rrl","car_prs","car_gt3","car_rdx","car_hyt","car_bus"]
    print(p.ev(open('turn.js').read(),[ids,[60,140]]))
