// show my insertions in friend's-context
const fs=require('fs'),{execFileSync}=require('child_process');const dec=t=>t.replace(/\\u([0-9a-fA-F]{4})/g,(m,h)=>{const c=parseInt(h,16);return c>=0x80&&!(c>=0xd800&&c<0xe000)?String.fromCharCode(c):m});
for(const [id,n] of JSON.parse(fs.readFileSync('m3/index.json'))){if(process.argv[2]&&!process.argv.slice(2).includes(id))continue;
 let d='';try{execFileSync('git',['diff','--no-index','-U14',`m3/${id}.f`,`m3/${id}.r`],{maxBuffer:1e9})}catch(e){d=e.stdout.toString()}
 console.log('\n######',n,id);let o='',md='';for(const l of d.split('\n').slice(4)){if(l.startsWith('@@')){o+='\n--- ';md='';continue}const c=l[0];if(!l||c==='\\')continue;let t=l.slice(1);try{t=JSON.parse(t)}catch(e){}if(c!==md){if(md==='+'||md==='-')o+=md==='+'?'»]':'⟫';if(c==='+')o+='[«';if(c==='-')o+='⟪-';md=c}o+=t}
 console.log(dec(o).slice(0,id==='lq'?1500:6000))}
