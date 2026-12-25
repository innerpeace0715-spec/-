from base import *
S="async()=>{await shot()}"
with P() as p:
    start(p)
    p.ev("async()=>{const x=HW.x_,P=x('Pe')();for(const k of Object.keys(x('ee')))if(x('ee')[k].gun)P[k]=200}")
    for i,k in enumerate(['ak47','p90','m82','m29','ksg','aug']):
        p.ev("async()=>{const x=HW.x_;x('bs')();x('L0')('%s');HW.P.aim=%d;x('yt').mode=%d?2:0;x('S').aim=1;x('ks').M2=1;await R(60)}"%(k,0,i%2)); p.ev(S); p.shot('gg%d'%i)
