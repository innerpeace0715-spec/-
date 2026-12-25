const fs=require('fs');const W='/home/user/-/f/work/',S='/home/user/-/f/src/';
const esc=t=>t.replace(/[^\x00-\x7f]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
let src=fs.readFileSync('/home/user/-/f/f.js','utf8');
const pairs=new Map(JSON.parse(fs.readFileSync(W+'pairs.json')).map(p=>[p[2],p]));
const rep=JSON.parse(fs.readFileSync(W+'rep.json')).map(r=>[r[0],r[1],r[2]]);
const upU=t=>t.replace(/\\u([0-9a-fA-F]{4})/g,(m,h)=>'\\u'+h.toLowerCase());
const skip=JSON.parse(process.env.SKIP||'[]');
const ov=require('./man.js');
for(const [id,n,a,b,c,e] of JSON.parse(fs.readFileSync(W+'m3/index.json'))){let h=fs.readFileSync(W+`m3/${id}.r`,'utf8');
 // resolve conflicts to segments
 let out='',mode=0,seg={f:'',o:'',m:''},ci=0;for(const l of h.split('\n')){if(l.startsWith('<<<<<<<')){mode='f';seg={f:'',o:'',m:''};continue}if(l.startsWith('|||||||')){mode='o';continue}if(l.startsWith('=======')&&mode){mode='m';continue}if(l.startsWith('>>>>>>>')){const r=(ov.res[id]||[])[ci++];if(r===undefined)throw Error('unresolved '+id+' '+JSON.stringify(seg));out+=esc(typeof r==='function'?r(seg):r);mode=0;continue}if(!l)continue;const t=JSON.parse(l);if(mode)seg[mode]+=t;else out+=t}
 out=upU(out);for(const [x,y,k=1] of ov.fix[id]||[]){const X=upU(esc(x));const cnt=out.split(X).length-1;if(cnt!==k)throw Error(`fix ${id} count ${cnt}: ${x}`);out=out.split(X).join(esc(y))}
 if(e)out=out.trim().replace(/^\(/,'').replace(/\)$/,'');rep.push([a,b,out])}
rep.sort((x,y)=>y[0]-x[0]);let last=1e12;for(const [a,b,t] of rep){if(b>last)throw Error('overlap '+a);last=a;src=src.slice(0,a)+t+src.slice(b)}
src=upU(src);
const P=(a,b,n=1)=>{const A=upU(esc(a));const c=src.split(A).length-1;if(c!==n)throw Error(`PATCH count=${c}: ${a.slice(0,160)}`);src=src.split(A).join(esc(b))};
require('./patch.js')(P,()=>src);
const code=['a.js','b.js','c.js','d.js','e.js','p.js','g.js','k.js','h.js','w.js','m.js','s.js','t.js','y.js','r.js','n.js','o.js','u.js','q.js','i.js','v.js','z.js','j.js','l.js','gar.js','ad.js','fac.js','chr.js','mot.js','gun.js','act.js','opt.js','pol.js','hit.js','ramp.js','gd.js','cmc.js','tut.js','sty.js','bus2.js','new6.js','say.js','foe.js','arm.js','ent.js','ui.js'].map(f=>fs.readFileSync(S+f,'utf8')).join('\n');
const k='fJ().catch(e=>';const i=src.lastIndexOf(k);if(i<0)throw Error('boot');
const hook='\nsetTimeout(function hx(){window.HW?Object.assign(window.HW,{law:hwxL,f1:di,go:wc,W2:hwxW,x_:n=>eval(n)}):setTimeout(hx,500)},500);\n';
const mk=h=>src.slice(0,i)+'\n'+esc(code)+h+src.slice(i);
fs.writeFileSync('/home/user/-/f/site/app.js',mk(hook));fs.mkdirSync('/home/user/-/f/pub',{recursive:true});fs.writeFileSync('/home/user/-/f/pub/app.js',mk('\n'));
let H=fs.readFileSync('/home/user/-/f/f.html','utf8');const css=fs.readFileSync(S+'x.css','utf8')+fs.readFileSync(S+'ui.css','utf8');H=H.replace('</style></head>',css+'\n</style></head>');for(const d of['site','pub'])fs.writeFileSync(`/home/user/-/f/${d}/index.html`,H);
console.log('built',src.length);

try{require('child_process').execSync('node --check /home/user/-/f/site/app.js',{stdio:'pipe'});console.log('syntax ok')}catch(e){const m=String(e.stderr).split('\n');console.log('SYNTAX',m[0],m.slice(1).map(x=>{const c=(m[2]||'').indexOf('^');return x.length>400?x.slice(Math.max(0,c-200),c+200):x}).join('\n').slice(0,1200))}
