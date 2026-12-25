/* ===== 새 차체를 필요할 때 불러오고, 차마다 전용 부품을 단다 ===== */
var hwvD={},hwvN_={},hwvQ=0;
/* 가까이 갈 때만 자세한 차체를 받는다. 받는 동안은 가운데 단계로 그린다 */
function hwvN(m){let n=hwvN_[m];if(!n)return!0;let s=hwvD[m];if(s===2)return!0;if(!s&&hwvQ<3){hwvD[m]=1;hwvQ++;fetch(`assets/cars/${m}.json`).then(r=>r.ok?r.json():Promise.reject(r.status)).then(async j=>{let d=JSON.parse(await new Response(new Blob([Sa(j.z)]).stream().pipeThrough(new DecompressionStream("gzip"))).text());for(let k in d){hwxNG[k]=d[k];rc.geo[k]||={ok:1}}for(let k in d)if(!/_k[a-z]{3}\d$/.test(k)){await new Promise(r=>setTimeout(r,14));try{Ws(k)}catch(e){}}hwvD[m]=2}).catch(e=>{console.warn("car",m,e);setTimeout(()=>hwvD[m]=0,8e3)}).finally(()=>hwvQ--)}return!1}
/* 순정 휠은 차 성격에 맞춰 다르게 */
var hwvWm={car_sed:0,car_lux:3,car_lim:3,car_evs:9,car_ev:9,car_evx:9,car_evm:9,car_vlt:8,car_suv:5,car_rdx:7,car_hat:3,car_kei:6,car_van:0,car_ral:1,car_mus:2,car_mcb:2,car_drg:2,car_drf:1,car_por:7,car_cab:7,car_prs:1,car_fer:5,car_fsp:5,car_gt3:1,car_lam:4,car_lmr:4,car_hyp:4,car_hyr:4,car_hyt:1,car_gwg:8,car_gwx:7,car_opn:8,car_pik:8,car_mon:8,car_cmp:6,car_cmr:0,car_ret:6,car_rcb:6,car_rrl:1,car_gtc:10,car_rds:3,car_rly:1,car_bug:8,car_lmp:4,car_trk:6,car_box:6,car_kgt:7,car_ksx:3,car_kr7:1,car_nc4:5};
var hwvW=e=>"wheel"+(e.u.wheel||hwvWm[e.m]||0);
var hwvCc={sport:"red",drift:"yellow"},hwvM1=new N.Matrix4(),hwvM2=new N.Matrix4();
function hwvCal(e,i,f,h,o,r){let k=e.u.cal||(ie[e.m].ev?"blue":(ie[e.m].p||0)>12e7?"red":/drf|kgt|kr7|ksx/.test(e.m)?"yellow":"gloss"),u=f.x>0?1:-1;hwvM1.makeTranslation(f.x,f.r-i.ride+(f.c?f.y:-.09),f.z);f.f&&hwvM1.multiply(hwvM2.makeRotationY(-e.st*i.st*Cn(1,.13,F(Math.abs(e.s)/46,0,1)**.62)));hwvM1.multiply(hwvM2.makeScale(u*h[3],f.r,(f.f?-1:1)*f.r)).premultiply(os);Pa("cal_"+k,40,hwvM1,o)}
/* 전용 부품 */
var hwvS=["lip","skr","fen","dif","wng","hod","rof","sid"],hwvSN=["앞 범퍼 아래","옆 치마","펜더","뒤 디퓨저","뒷날개","보닛","지붕","옆면·앞날개"],
hwvNm={c:{lip:["스트리트 립","레이스 스플리터"],skr:["로우 스커트","카본 사이드 블레이드"],fen:["라인 오버펜더","리벳 와이드 펜더"],dif:["투톤 디퓨저","빗살 디퓨저"],wng:["덕테일","중형 날개","백조목 GT 날개"],hod:["루버 보닛","파워 벌지 스쿠프"],rof:["와류 돌기","지붕 흡입구"],sid:["2단 카나드","뒤 펜더 흡입구와 유리 루버"]},
s:{lip:["크롬 가드","라이트 바 가드"],skr:["크롬 발판","알루미늄 디딤판"],fen:["방수 오버펜더","리벳 오프로드 펜더"],dif:["크롬 뒤 범퍼","견인 고리 범퍼"],wng:["롤바","적재함 덮개","적재함 프레임"],hod:["루버 보닛","파워 벌지"],rof:["지붕 짐받이와 짐","LED 라이트 바"],sid:["스노클","흙받이"]}},
hwvBr={car_kgt:"카제 닌자",car_ksx:"카제 류",car_kr7:"카제 로터",car_nc4:"노르트 스트라세",car_vlt:"볼타 익스트림"};
var hwvHas=(m,k)=>!!rc.geo[`${m}_k${k}`]||hwvN_[m]?.includes("_k"+k),hwvTy=m=>hwvN_[m]?.wd?"s":"c";
function hwvBn(m){if(hwvBr[m])return hwvBr[m];let n=ie[m].n.split(" ");return n.length>1?n[n.length>2?1:n.length-1]:n[0]}
var hwvPr=(m,s,i)=>Math.round((6e5+Math.min((ie[m].p||3e7)*(.006+.007*i),6e7))/1e5)*1e5;
function hwvK(e,o,r){let k=e.u.kt;if(!k)return;for(let s of hwvS)if(k[s]&&s!=="hod"){let n=`${e.m}_k${s}${k[s]}`;Fo(n)&&Pa(n,4,os,o,r)}if(k.hod&&!Fo(e.m+"_hd"))hwvH(e,os,o,r)}
function hwvH(e,m,o,r){let k=e.u.kt?.hod;if(k&&!e.lost.hd){let n=`${e.m}_khod${k}`;Fo(n)&&Pa(n,4,m,o,r)}}
var hwvDf=t=>{let k=t?.kt,d=0;if(k)for(let s in k)k[s]&&(d+=s==="wng"?.05*k[s]:s==="lip"||s==="dif"?.03*k[s]:.012*k[s]);return d};
var hwvFull=e=>hwvS.every(s=>{for(let i of[s==="wng"?3:2,2,1])if(hwvHas(e.m,s+i))return e.kt?.[s]===i;return!0});
function hwvKt(e,t,a){if(!hwvN_[e.m]||!hwvHas(e.m,"skr1"))return[];hwvN(e.m);let ty=hwvTy(e.m),b=hwvBn(e.m),sum=()=>hwvS.filter(s=>e.kt?.[s]).length;
 return[{h:`${ie[e.m].n} 전용 키트`},{t:`${b} 와이드 바디 한 벌`,d:"이 차 곡면에 맞춰 만든 부품을 한 번에 답니다",off:hwvFull(e),why:"이미 한 벌을 다 달았습니다.",r:hwvFull(e)?"장착 중":lt(Math.round(hwvS.reduce((v,s)=>v+hwvPr(e.m,s,2),0)*.8/1e5)*1e5),hov:()=>hwgF(t,"kit"),act:()=>fn(Math.round(hwvS.reduce((v,s)=>v+hwvPr(e.m,s,2),0)*.8/1e5)*1e5,"gear",`${b} 와이드 바디`,()=>{e.kt={};for(let s of hwvS)for(let i of[s==="wng"?3:2,2,1])if(hwvHas(e.m,s+i)){e.kt[s]=i;break}t.u=e;a();hwgPop(t);Fn()})},
 ...hwvS.filter(s=>hwvHas(e.m,s+1)||hwvHas(e.m,s+2)).map(s=>{let L=[1,2,3].filter(i=>hwvHas(e.m,s+i));return{t:hwvSN[hwvS.indexOf(s)],r:e.kt?.[s]?hwvNm[ty][s][e.kt[s]-1]:"순정",hov:()=>hwgF(t,s),act:()=>{hwgF(t,s);Lt({title:hwvSN[hwvS.indexOf(s)],sub:`${b} 전용 · 위에 올려 두면 바로 달아 보여 줍니다`,cls:"clear",items:()=>[0,...L].map(i=>{let cur=e.kt?.[s]||0;return{t:i?`${b} ${hwvNm[ty][s][i-1]}`:"순정으로",d:i?`다운포스 +${Math.round((s==="wng"?.05*i:s==="lip"||s==="dif"?.03*i:.012*i)*100)}`:"",r:cur===i?"장착 중":i?lt(hwvPr(e.m,s,i)):"무료",hov:()=>{let v=(t.u.kt||{})[s]||0;t.u={...e,kt:{...e.kt,[s]:i}};v!==i&&hwgPop(t,1)},act:()=>{if(cur===i)return;let P=()=>{e.kt={...e.kt,[s]:i};t.u=e;a();hwgPop(t);ot(i?"달았습니다.":"순정으로 돌렸습니다.");Fn()};i?fn(hwvPr(e.m,s,i),"gear",`${b} ${hwvNm[ty][s][i-1]}`,P):P()}}}),onBack:()=>{t.u=e;hwgF(t,"")}})}}}),
 ...hwcCar(e,t,a),{t:"브레이크 캘리퍼 색",r:({red:"빨강",yellow:"노랑",blue:"파랑",gloss:"검정"})[e.cal]||"순정",hov:()=>hwgF(t,"whl"),act:()=>Lt({title:"브레이크 캘리퍼 색",cls:"clear",items:()=>[["red","빨강","#c8281e"],["yellow","노랑","#e8b81a"],["blue","파랑","#1f5fd0"],["gloss","검정","#111"]].map(c=>({t:c[1],sw:c[2],r:e.cal===c[0]?"장착 중":lt(18e4),hov:()=>{t.u={...e,cal:c[0]}},act:()=>fn(18e4,"gear","캘리퍼 도색",()=>{e.cal=c[0];t.u=e;a();hwgPop(t);Fn()})})),onBack:()=>{t.u=e}})}]}
/* 새 차 */
{let k=hwxC,W2_=[{},{}];
k("car_kgt","car_drf",{n:"카제 GT-4",cls:"4륜 터보 쿠페",p:168e6,hp:592,kg:1730,dr:"A",g:6,cc:3799,rl:7100,tone:3,km:7.4,cd:.62,df:.5,d:"V6 트윈터보와 네 바퀴 굴림. 비가 와도 출발이 무섭도록 빠릅니다."},{ze:1.18},{0:1.12,3:1.1,4:1.05,5:1.15,7:"네 바퀴가 함께 물어 코너 탈출이 빠릅니다"});
k("car_ksx","car_drf",{n:"카제 SX-6",cls:"직렬 6기통 쿠페",p:92e6,hp:388,kg:1540,dr:"R",g:8,cc:2998,rl:7e3,tone:3,km:9.8,cd:.6,df:.3,d:"긴 보닛 아래 직렬 6기통 터보. 튜닝을 받을수록 다른 차가 됩니다."},{ze:1.1},{0:1.06,4:1.18,3:1.05,7:"짧은 축간거리라 코가 가볍게 돕니다"});
k("car_nc4","car_drf",{n:"노르트 C4",cls:"고성능 쿠페",p:138e6,hp:510,kg:1720,dr:"A",g:8,cc:2993,rl:7200,tone:3,km:8.9,cd:.61,df:.35,d:"단단한 차체와 직렬 6기통 트윈터보. 매일 타는 경주차를 만든다는 회사의 쿠페입니다."},{ze:1.15},{0:1.1,3:1.1,4:1.02,5:1.2,7:"묵직하고 정확합니다"});
k("car_kr7","car_drf",{n:"카제 RE-7",cls:"로터리 쿠페",p:74e6,hp:280,kg:1270,dr:"R",g:5,cc:1308,rl:8500,tone:6,km:6.2,cd:.55,df:.2,d:"피스톤 대신 삼각 회전자가 도는 엔진. 1.3리터로 8,500rpm까지 돌립니다."},{ze:1.02},{0:1.05,4:1.32,3:1.08,7:"가볍고 앞뒤 무게가 반반이라 손끝으로 돕니다"});
k("car_vlt","car_pik",{n:"볼타 T",cls:"전기 픽업",p:149e6,hp:845,kg:3010,dr:"A",g:2,cc:900,rl:14e3,tone:0,km:3.4,cd:.78,ev:1,d:"종이를 접은 듯 각진 전기 픽업. 짐칸을 싣고도 스포츠카만큼 빨리 출발합니다."},{ze:1.1},{0:1.05,4:1.1,3:1.05,7:"낮게 깔린 배터리 덕에 키에 비해 안 기웁니다"});
{let i=HWB.findIndex(h=>h.k==="u1"),z=HWB[i];HWB[HWB.length-1]=z;HWB[i]={k:"kz",n:"카제 · 노르트",d:"튜닝하기 좋은 일본식 쿠페와 북쪽에서 온 쿠페",ms:["car_kr7","car_ksx","car_nc4","car_kgt"]}}HWB.find(h=>h.k==="vt").ms.push("car_vlt");
q3.push(["진주 펄",38e5],["캔디",42e5],["새틴",26e5],["카본 랩",68e5],["브러시드 메탈",56e5],["왕펄 플레이크",49e5]);
WS.splice(0,WS.length,...hwxAll().sort((a,c)=>ie[a].p-ie[c].p));ZX.push(["car_kgt",.006],["car_ksx",.012],["car_nc4",.012],["car_kr7",.008],["car_vlt",.014])}

function hwvLz(i){let m=/^(car_[a-z0-9]+)(_.+)?$/.exec(i);return m&&hwvN_[m[1]]&&m[2]!=="_l"&&m[2]!=="_f"}