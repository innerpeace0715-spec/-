// readable friend's defs: usage node dump.js name...
const fs=require('fs');const {execSync}=require('child_process');const S=fs.readFileSync(process.env.F||'../f.js','utf8');const d=JSON.parse(fs.readFileSync(process.env.D||'defsB.json'));
const dec=t=>t.replace(/\\u([0-9a-fA-F]{4})/g,(m,h)=>{const c=parseInt(h,16);return c>=0x80&&!(c>=0xd800&&c<0xe000)?String.fromCharCode(c):m});
for(const n of process.argv.slice(2)){const l=d.filter(x=>x[0]===n);for(const x of l)console.log('//',n,x[1],x[2],'\n'+(x[1]==='v'?n+'=':'')+dec(S.slice(x[2],x[3])).replace(/[A-Za-z0-9+\/=]{400,}/g,'<B64>'))}
