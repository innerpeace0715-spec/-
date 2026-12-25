const fs=require('fs'),cp=require('child_process');
cp.execSync('mkdir -p t1 && cd t1 && node ../map.js /home/claude/g/orig.js ../s1.js 2>/dev/null');
const A=fs.readFileSync('/home/claude/g/orig.js','utf8'),S=fs.readFileSync('s1.js','utf8');
const dA=JSON.parse(fs.readFileSync('defsA.json')),dS=JSON.parse(fs.readFileSync('t1/defsB.json'));
const EX=dS.splice(2787,1);if(dA.length!==dS.length)throw 'len';
const map=JSON.parse(fs.readFileSync('map.json')),chg=JSON.parse(fs.readFileSync('chg.json'));const cs=new Set(chg.map(c=>c[5]));
const left=new Set(JSON.parse(fs.readFileSync('left.json')).a.map(l=>l[3]));
const out=[];dA.forEach((d,i)=>{const a=A.slice(d[2],d[3]),s=S.slice(dS[i][2],dS[i][3]);if(a!==s)out.push([i,d[0],d[1],map[d[0]]||null,left.has(d[2])?'NOPAIR':cs.has(d[2])?'CHANGED':'same',a.length,s.length])});
console.log(out.map(o=>o.join(' ')).join('\n'));fs.writeFileSync('pt.json',JSON.stringify(out));
