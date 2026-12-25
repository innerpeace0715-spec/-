const fs=require('fs');const l=JSON.parse(fs.readFileSync('left.json'));const A=fs.readFileSync('/home/user/-/g/orig.js','utf8');
console.log('LEFT A');for(const[n,k,t,s,e]of l.a)console.log(n,k,t,A.slice(s,e).slice(0,110).replace(/\n/g,' '))
