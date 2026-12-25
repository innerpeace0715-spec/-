const fs=require('fs');const{ren,miss}=require('./ren.js');
const A=fs.readFileSync('/home/claude/g/orig.js','utf8'),S=fs.readFileSync('s1.js','utf8');
const dA=JSON.parse(fs.readFileSync('defsA.json')),dS=JSON.parse(fs.readFileSync('t1/defsB.json'));dS.splice(2787,1);
const pr=new Map(JSON.parse(fs.readFileSync('pairs.json')).map(p=>[p[0],p]));const rep=[],man=[];
dA.forEach((d,i)=>{const a=A.slice(d[2],d[3]),s=S.slice(dS[i][2],dS[i][3]);if(a===s)return;const p=pr.get(d[2]);if(p&&p[4]){rep.push([p[2],p[3],ren(s,d[1]==='f'?'stmt':'expr',d[0])])}else man.push([d[0],p&&p[6],a,s,p])});
fs.writeFileSync('rep.json',JSON.stringify(rep));fs.writeFileSync('man.json',JSON.stringify(man));
console.log('auto',rep.length,'manual',man.map(m=>m[0]+'>'+m[1]).join(' '));
for(const f of process.argv.slice(2)){fs.writeFileSync('out_'+f,ren(fs.readFileSync('/home/claude/g/src/'+f,'utf8'),'chunk',f))}
console.log('MISS',[...miss].map(([k,v])=>k+':'+[...v].join(',')).join(' | '));
