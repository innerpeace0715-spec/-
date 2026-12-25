const fs=require('fs'),acorn=require('acorn'),{execFileSync}=require('child_process');const{ren}=require('./ren.js');
const B=fs.readFileSync('../f.js','utf8');const man=JSON.parse(fs.readFileSync('man.json'));
const tk=(c,e)=>{const src=e?'('+c+')':c;const t=[];let last=0;for(const k of acorn.tokenizer(src,{ecmaVersion:'latest',allowAwaitOutsideFunction:true})){ t.push([src.slice(last,k.start),src.slice(k.start,k.end)]);last=k.end}
 return t.map(x=>JSON.stringify(x[0]+x[1])).join('\n')+'\n'};
fs.mkdirSync('m3',{recursive:true});const out=[];
for(const [n,nb,a,s,p] of man){if(!p){console.log(n,'NO PAIR',a.length,s.length);continue}const e=!/^(async )?function\b/.test(a);const k=e?'expr':'stmt';const id=nb||'x'+p[2];
 const w=(x,t)=>fs.writeFileSync(`m3/${id}.${x}`,t);w('o',tk(ren(a,k,n),e));w('m',tk(ren(s,k,n),e));w('f',tk(B.slice(p[2],p[3]),e));
 let r,c=0;try{r=execFileSync('git',['merge-file','-p','--diff3',`m3/${id}.f`,`m3/${id}.o`,`m3/${id}.m`],{maxBuffer:1e9}).toString()}catch(x){r=x.stdout.toString();c=x.status}
 w('r',r);
 // human view
 const lines=r.split('\n');let h='',code='',inC=0;for(const l of lines){if(/^(<{7}|={7}|>{7}|\|{7})/.test(l)){h+='\n@@'+l.slice(0,3)+' ';continue}if(!l)continue;const t=JSON.parse(l);h+=t}
 w('h',h);out.push([id,n,p[2],p[3],c,e]);console.log(n,id,'conflicts',c,'len',a.length,s.length,p[3]-p[2])}
fs.writeFileSync('m3/index.json',JSON.stringify(out));
