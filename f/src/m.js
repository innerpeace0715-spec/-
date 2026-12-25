/* ===== Blender로 새로 만든 모델 ===== */
var hwxNG={},hwxNGm={},hwxNGi=()=>0;
function hwxInF(R,id){let M=Kc[id],zf=M.wh[0][2]-.42,zr=M.wh[1][2]-.05,hy=M.hoodh?.[0]||1;for(let i=0;i<R.p.length;i+=3){let z=R.p[i+2];if(z>zf){R.p[i+2]=zf+(z-zf)*.62;R.p[i+1]=Math.min(R.p[i+1]*.92,hy-.10)}else if(z<zr)R.p[i+2]=zr+(z-zr)*.70}return R}
async function hwxMdl(){try{let r=await fetch("assets/models.json");if(!r.ok)return;let j=await r.json(),a=Sa(j.z),d=JSON.parse(await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream("gzip"))).text());hwxNG=d.car;hwxNGm=d.meta;let lo=g.q<.8;
for(let k in d.geo)if(!(lo&&/^tree_/.test(k)))rc.geo[k]=d.geo[k];
for(let k in d.geo)if(k.startsWith('w_')){delete hwxGG[k];delete ju[k];delete hwxRaw[k]}Object.assign(hwsGS,d.gs||{});for(let k in hwxNG)rc.geo[k]||={ok:1};
/* 옛 실내 모형의 엔진룸과 짐칸이 새 앞코 밖으로 나오지 않게 눌러 넣는다 */
hwxNGi=k=>{let m=/^(car_[a-z0-9]+)_in$/.exec(k);return m&&d.meta[m[1]]};
Object.assign(hwvN_,d.near||{});for(let k in d.near||{})for(let s of d.near[k])rc.geo[k+s]||={ok:1};for(let k in d.near||{})if(d.wd?.includes(k))d.near[k].wd=1;
for(let k in d.meta)if(rc.meta[k])Object.assign(rc.meta[k],d.meta[k]);else if(HWD[k])HWD[k].meta=Object.assign(HWD[k].meta||{},d.meta[k])}catch(e){console.warn("models",e)}}
/* 새 차체는 이미 다듬어져 있어 그대로 쓴다. 옛 저사양 기기는 가운데 단계를 가까이에서도 쓴다 */
function hwxNGb(e){let q=hwxNG[e];if(!q)return null;let o=rc.geo["~n"];rc.geo["~n"]=q;let R=hwxDec("~n");o?rc.geo["~n"]=o:delete rc.geo["~n"];let G=hwxBld(R);G.hwx=1;hwxNG[e]={u:1};return ju[e]=G}
/* ----- 보도 위 시설물 ----- */
Object.assign(wC,{n_hyd:{r:.2,ht:.8,m:90,f:9e3},n_bol:{r:.09,ht:.9,m:30,f:7e3},n_pla:{r:.55,ht:.5,m:420,f:26e3},n_pbx:{r:.5,ht:1.35,m:300,f:3e4},n_abd:{r:.28,ht:1,m:6,f:300},n_rck:{r:.9,ht:1,m:60,f:5e3},n_kck:{r:.3,ht:1.1,m:14,f:500},n_pst:{r:.3,ht:1.3,m:80,f:9e3},n_acu:{r:.4,ht:.7,m:40,f:3e3},n_caf:{r:.45,ht:2.4,m:35,f:1500},n_dmp:{r:.5,ht:.5,m:9,f:300},n_man:{r:0,ht:.05,m:1e5,f:1e9}});
function hwxStF(s,c,l,e,t,city){if(!rc.geo.n_hyd||!s.sw||s.c>1||l-c<24)return;let o=Xl(s.i*31+977),put=(k,h,d,a=0,y=.15,sc=1)=>{te(s,h,d,t);t.br||e(k,t.x,t.z,t.y+y,t.h+a,sc)},wide=s.sw>3.6;
for(let u of[1,-1]){let f=u>0?-Math.PI/2:Math.PI/2,b=s.hw+s.sw-.55,q=s.hw+.42;
 /* 횡단보도 앞 말뚝 */
 if(o()<.75)for(let end of[c-.6,l+.6])for(let k=0;k<3;k++)put("n_bol",end+(end<l?1:-1)*k*1.55,u*q);
 let last="";for(let h=c+9+o()*5;h<l-8;h+=(city?9:17)+o()*9){let r=o(),k=r<.17?"n_pla":r<.27?"n_pbx":r<.40?"n_abd":r<.50?"n_rck":r<.60?"n_dmp":r<.66?"n_pst":r<.74?"n_hyd":r<.84?"n_kck":r<.94&&wide&&city?"n_caf":r<.97?"n_acu":"";if(!k||k===last)continue;last=k;if(!city&&/caf|abd|kck/.test(k))continue;
  if(k==="n_hyd")put(k,h,u*(q+.05),f);else if(k==="n_kck"){let m=1+(o()*3|0);for(let j=0;j<m;j++)put(k,h+j*.62,u*(b-.1),f+1.2+o()*.3)}else if(k==="n_caf")put(k,h,u*(b-.55),o()*6);else if(k==="n_abd")put(k,h,u*(b-.1),f+(o()-.5)*.9);else if(k==="n_rck")put(k,h,u*(b-.25),f+Math.PI/2);else put(k,h,u*b,f)}}
 for(let h=c+20+o()*20;h<l-10;h+=45+o()*40)put("n_man",h,(o()<.5?1:-1)*s.hw*.45,o()*6,.012)}
/* ----- 건물 벽과 옥상에 붙는 설비: 실제 벽 표면을 재서 붙인다 ----- */
var hwxFcC={},hwxFcM=/^(conc|conc_d|brick|stone|white|cream|metal_w|tile|wood|wood_d|metal_b)$/;
function hwxFcT(t){if(hwxFcC[t])return hwxFcC[t];let m=Kc[t],g_=Ws(t),L=[];if(!m||!g_?.index)return hwxFcC[t]=L;let P=g_.attributes.position,I=g_.index,M_=g_.attributes.aM,n=I.count,T=[],W=m.w/2+1.2,D=m.d/2+1.2,nm=rc.mats;
for(let i=0;i<n;i+=3){let a=I.getX(i),b=I.getX(i+1),c=I.getX(i+2);T.push([P.getX(a),P.getY(a),P.getZ(a),P.getX(b),P.getY(b),P.getZ(b),P.getX(c),P.getY(c),P.getZ(c),M_.getX(a)])}
let ray=(o,ax,s)=>{/* ax 0: x방향, 1: z방향 */let u=ax?0:2,v=1,w=ax?2:0,B_=1e9,R=null,pu=o[u],pv=o[1];for(let q of T){let ax_=q[u],ay=q[v],bx=q[3+u],by=q[3+v],cx=q[6+u],cy=q[6+v];if(pv<Math.min(ay,by,cy)||pv>Math.max(ay,by,cy))continue;let d=(by-cy)*(ax_-cx)+(cx-bx)*(ay-cy);if(Math.abs(d)<1e-9)continue;let A=((by-cy)*(pu-cx)+(cx-bx)*(pv-cy))/d,B=((cy-ay)*(pu-cx)+(ax_-cx)*(pv-cy))/d,C=1-A-B;if(A<0||B<0||C<0)continue;let k=(A*q[w]+B*q[3+w]+C*q[6+w]-o[w])*s;if(k>0&&k<B_){B_=k;R=q[9]}}return B_<1e8?[o[w]+s*B_,nm[R][0]]:null},
/* 판판한 자리인지: 네 귀퉁이가 같은 깊이여야 한다 */
flat=(ax,s,u,y,hw,hh,wn)=>{let w0=ax?(s>0?-D:D):(s>0?-W:W),z=null;for(let[a,b]of[[0,0],[-hw,-hh],[hw,-hh],[-hw,hh],[hw,hh],[0,hh],[0,-hh]]){let o=ax?[u+a,y+b,w0]:[w0,y+b,u+a],r=ray(o,ax,s);if(!r||!(hwxFcM.test(r[1])||wn&&/^win_/.test(r[1])))return null;if(z===null)z=r[0];else if(Math.abs(r[0]-z)>.03)return null}return z},
r=Xl(t.length*131+(m.w*10|0)),add=(k,ax,s,u,y,z)=>L.push({k,x:ax?u:z,y,z:ax?z:u,h:ax?(s>0?Math.PI:0):(s>0?-Math.PI/2:Math.PI/2)}),used=[];
for(let[ax,s]of[[0,1],[0,-1],[1,1],[1,-1]]){let len=(ax?m.w:m.d)-1.2,lw=-1e9;for(let u=-len/2;u<len/2;u+=1.15){let o=r(),pick=(k,y,hw,hh,yb=y)=>{let z=flat(ax,s,u,y,hw,hh);if(z===null)return 0;add(k,ax,s,u,yb,z);return 1};
 if(o<.10){pick("n_dor",1.3,.62,1.1,.0)&&(u+=.8)}else if(o<.17){pick("n_sht",1.4,1.45,1.3,.0)&&(u+=2.2)}else if(o<.27)pick("n_vnt",.9+r()*1.4,.58,.42);else if(o<.34)pick("n_gas",1.5,1.0,.6,.0)&&(u+=1.2);else if(o<.40)pick("n_psr",1.7,1.18,.68)&&(u+=1.5);else if(o<.52){if(!(u-lw<4.5))pick("n_wlp",2.5,.12,.2)&&(lw=u)}else if(o<.60){for(let y=0;y<Math.min(m.h-2,38);y+=3.5){if(flat(ax,s,u,y+1.75,.08,1.6)===null)break;add("n_pip",ax,s,u,y,flat(ax,s,u,y+1.75,.08,1.6))}}
}}
/* 광고 자리 */
for(let[ax,s]of[[0,1],[0,-1],[1,1],[1,-1]]){let len=(ax?m.w:m.d)-1.6;for(let u=-len/2;u<=len/2;u+=2.3){let z=flat(ax,s,u,1.55,.85,.42);if(z!==null&&r()<.62)add('a_p',ax,s,u,1.55,z)}let zz;for(let y of[3.6,4.3,7.2]){let u0=(r()-.5)*Math.max(0,len-4.8);if(r()<.6&&(zz=flat(ax,s,u0,y,2.35,.34,1))!==null){add('a_b',ax,s,u0,y,zz);break}}if(m.h>9&&len>7)for(let y of[m.h-2.6,m.h-4,9])if((zz=flat(ax,s,0,y,2.9,1.45,1))!==null){add('a_w',ax,s,0,y,zz);break}}
return hwxFcC[t]=L}
function hwxFaD(e,t,n){if(!rc.geo.n_dor||g.q<.8||g.inside&&g.inside.f>1)return;let R=g.q>1.3?150:95;Qc(e,n,R,b=>{if(b.gone||tf.has(b.i)||/^s_|^void|mansion|terminal|ctower|terms/.test(b.t))return;let D=Math.hypot(b.x-e,b.z-n);if(D>R+Math.max(b.w,b.d)*.5)return;let c=Math.cos(b.h),s=Math.sin(b.h),L=hwxFcT(b.t),k0=0;for(let q of L){k0++;if(Et(b.i*7+k0,3)<.38)continue;if(q.k[0]==='a'){(q.k==='a_w'?Et(b.i,51)<.3:q.k==='a_b'?Et(b.i,52)<.6:D<60)&&hwaWall(b,q,k0,D);continue}if(q.y>12&&t<30&&D>60)continue;zr(q.k,q.k==="n_pip"?1400:500,"PROP",{shadow:D<45}).put(b.x+q.x*c+q.z*s,b.y+q.y,b.z-q.x*s+q.z*c,b.h+q.h,1,[0,0,0,0],[Et(b.i,k0),0,0,0],[0,0,0,1])}
 /* 옥상 */
 if(b.H>4&&b.H<70&&/^(shop3|row2|villa|of_mid|of_sign|apt_slab|tw_slab|tw_step|hotel|school|factory)$/.test(b.t)){let y=b.y+b.H,a=b.m.col[0]||[0,0,4,4],m=1+(Et(b.i,9)*2.6|0);for(let k=0;k<m;k++){if(!k&&b.H>7&&b.H<44&&b.w>8&&Et(b.i,61)<.22){let z=b.d*.5-1.3,X=b.x+z*s,Z=b.z+z*c,Y=Ue(X,Z,y+9);if(Math.abs(Y-y)<4){zr('a_rbb',90,'PROP',{shadow:!0}).put(X,Y,Z,b.h,1,[0,0,0,0],[0,0,0,0],[0,0,0,1]);(hwa.W||=[]).push(()=>hwaPut(2,Et(b.i,62)*1e6|0,X+s*.05,Y+3.05,Z+c*.05,b.h,6.3,3.15))}}let kd=Et(b.i,11+k),nm_=kd<.45?"n_hva":kd<.8&&b.H<34?"n_tnk":"n_ant",x=(Et(b.i,21+k)-.5)*b.w*.5,z=(Et(b.i,31+k)-.5)*b.d*.45,Y=Ue(b.x+x*c+z*s,b.z-x*s+z*c,y+9);if(Math.abs(Y-y)>4)continue;zr(nm_,200,"PROP",{shadow:!0}).put(b.x+x*c+z*s,Y,b.z-x*s+z*c,b.h,1,[0,0,0,0],[kd,0,0,0],[0,0,0,1])}}})}
