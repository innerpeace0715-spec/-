const acorn=require('acorn'),fs=require('fs'),crypto=require('crypto');
function load(p){const s=fs.readFileSync(p,'utf8');const ast=acorn.parse(s,{ecmaVersion:'latest'});const body=ast.body[0].expression.callee.body.body;
 const top=new Set();const defs=[];// {n,kind,node}
 const pat=(p,f)=>{if(!p)return;if(p.type==='Identifier')f(p.name);else if(p.type==='ObjectPattern')p.properties.forEach(q=>pat(q.value||q.argument,f));else if(p.type==='ArrayPattern')p.elements.forEach(q=>pat(q,f));else if(p.type==='AssignmentPattern')pat(p.left,f);else if(p.type==='RestElement')pat(p.argument,f)};
 for(const n of body){if(n.type==='FunctionDeclaration'||n.type==='ClassDeclaration')top.add(n.id.name);else if(n.type==='VariableDeclaration')n.declarations.forEach(d=>pat(d.id,x=>top.add(x)))}
 const inits=[];
 const exprs=e=>e.type==='SequenceExpression'?e.expressions.flatMap(exprs):[e];
 const walkInit=(stmts)=>{for(const st of stmts){if(st.type==='ExpressionStatement')for(const e of exprs(st.expression)){if(e.type==='AssignmentExpression'&&e.operator==='='&&e.left.type==='Identifier'&&top.has(e.left.name))defs.push({n:e.left.name,k:'v',node:e.right});else defs.push({n:null,k:'x',node:e})}else defs.push({n:null,k:'x',node:st})}};
 for(const n of body){if(n.type==='FunctionDeclaration'||n.type==='ClassDeclaration')defs.push({n:n.id.name,k:'f',node:n});
  else if(n.type==='VariableDeclaration')for(const d of n.declarations){if(!d.init){continue}
    if(d.id.type==='Identifier'){const c=d.init;if(c.type==='CallExpression'&&c.arguments.length===1&&c.arguments[0].type==='ArrowFunctionExpression'&&c.arguments[0].body.type==='BlockStatement'&&c.arguments[0].params.length===0&&c.callee.type==='Identifier'&&/^(In|Xr)$/.test(c.callee.name)){defs.push({n:d.id.name,k:'m',node:{type:'Literal',value:0,raw:'0',start:0,end:0}});walkInit(c.arguments[0].body.body)}else defs.push({n:d.id.name,k:'v',node:d.init})}else defs.push({n:null,k:'x',node:d})}
  else if(n.type==='ExpressionStatement')walkInit([n]);else defs.push({n:null,k:'x',node:n})}
 return{s,top,defs}}
// serialise to token list with scoping
function ser(d,S){const out=[];const T=S.top;let scopes=[];let cnt=0;
 const find=n=>{for(let i=scopes.length-1;i>=0;i--)if(n in scopes[i])return scopes[i][n];return null};
 const decl=n=>{const s=scopes[scopes.length-1];if(!Object.prototype.hasOwnProperty.call(s,n))s[n]='L'+(cnt++)};
 const push=()=>scopes.push(Object.create(null)),pop=()=>scopes.pop();
 const pats=p=>{if(!p)return;switch(p.type){case'Identifier':decl(p.name);break;case'ObjectPattern':p.properties.forEach(q=>pats(q.value||q.argument));break;case'ArrayPattern':p.elements.forEach(pats);break;case'AssignmentPattern':pats(p.left);break;case'RestElement':pats(p.argument)}};
 const hoist=n=>{// var + function decl in block
  if(!n||typeof n!=='object')return;if(Array.isArray(n)){n.forEach(hoist);return}};
 const id=n=>{const l=find(n);if(l)out.push(['l',l]);else if(T.has(n))out.push(['g',n]);else out.push(['u',n])};
 const blockDecl=st=>{for(const s of st){if(s.type==='VariableDeclaration')s.declarations.forEach(d=>pats(d.id));else if(s.type==='FunctionDeclaration'||s.type==='ClassDeclaration')decl(s.id.name)}};
 const v=n=>{if(!n)return;switch(n.type){
  case'Identifier':id(n.name);return;
  case'Literal':out.push(['c',n.regex?n.raw:typeof n.value+':'+n.value]);return;
  case'TemplateLiteral':n.quasis.forEach((q,i)=>{out.push(['c','t:'+q.value.cooked]);if(n.expressions[i])v(n.expressions[i])});return;
  case'MemberExpression':v(n.object);if(n.computed){out.push(['p','[]']);v(n.property)}else out.push(['p','.'+n.property.name]);return;
  case'Property':if(n.computed)v(n.key);else out.push(['p',':'+(n.key.name??n.key.value)]);v(n.value);return;
  case'MethodDefinition':case'PropertyDefinition':if(n.computed)v(n.key);else out.push(['p',':'+(n.key.name??n.key.value)]);v(n.value);return;
  case'FunctionDeclaration':case'FunctionExpression':case'ArrowFunctionExpression':out.push(['k',n.type+(n.async?'a':'')]);push();if(n.id&&n.type==='FunctionExpression')decl(n.id.name);n.params.forEach(pats);n.params.forEach(v);if(n.body.type==='BlockStatement'){blockDecl(n.body.body);n.body.body.forEach(v)}else v(n.body);pop();out.push(['k','end']);return;
  case'ClassDeclaration':case'ClassExpression':out.push(['k','class']);push();if(n.id)decl(n.id.name);v(n.superClass);n.body.body.forEach(v);pop();return;
  case'BlockStatement':push();blockDecl(n.body);n.body.forEach(v);pop();return;
  case'ForStatement':case'ForInStatement':case'ForOfStatement':push();out.push(['k',n.type]);const h=n.init||n.left;if(h&&h.type==='VariableDeclaration')h.declarations.forEach(d=>pats(d.id));for(const k of['init','left','right','test','update','body'])v(n[k]);pop();return;
  case'CatchClause':push();pats(n.param);v(n.param);v(n.body);pop();return;
  case'SwitchStatement':push();v(n.discriminant);n.cases.forEach(c=>blockDecl(c.consequent));n.cases.forEach(c=>{out.push(['k','case']);v(c.test);c.consequent.forEach(v)});pop();return;
  case'LabeledStatement':v(n.body);return;case'BreakStatement':case'ContinueStatement':out.push(['k',n.type]);return;}
  out.push(['k',n.type+(n.operator||'')+(n.kind&&n.type!=='VariableDeclaration'?n.kind:'')]);
  for(const k in n){if(k==='type'||k==='start'||k==='end'||k==='operator'||k==='kind')continue;const c=n[k];if(Array.isArray(c))c.forEach(x=>x&&x.type&&v(x));else if(c&&c.type)v(c)}};
 if(d.k==='f'){ // skip own name
  if(d.node.type==='FunctionDeclaration'){const n=d.node;v({...n,type:'FunctionExpression',id:null})}else v({...d.node,type:'ClassExpression',id:null})}else v(d.node);
 return out}
const A=load(process.argv[2]),B=load(process.argv[3]);
for(const S of[A,B])for(const d of S.defs){d.t=ser(d,S);d.len=d.node.end-d.node.start}
console.error('defs',A.defs.length,B.defs.length);
const m=new Map(),r=new Map();const H=(d,mp)=>{const h=crypto.createHash('md5');for(const[a,x]of d.t)h.update(a==='g'?'g'+(mp?mp(x):''):a+x+'\0');return h.digest('hex')};
const bind=(a,b)=>{if(a&&b&&!m.has(a)&&!r.has(b)){m.set(a,b);r.set(b,a);return 1}return 0};
const pair=new Map();// def a -> def b
function link(a,b){if(pair.has(a)||b.pd)return 0;pair.set(a,b);b.pd=a;bind(a.n,b.n);let ga=a.t.filter(t=>t[0]==='g'),gb=b.t.filter(t=>t[0]==='g');if(a.eq=(H(a)===H(b)))for(let i=0;i<ga.length;i++)bind(ga[i][1],gb[i][1]);return 1}
let ch=1,it=0,lo=0;while((ch||lo++<6)&&it++<40){ch=0;
 const f=(x)=>m.has(x)?'#'+x:'?',g=(x)=>r.has(x)?'#'+r.get(x):'?';
 for(const mode of[0,1]){const ia=new Map(),ib=new Map();for(const a of A.defs)if(!pair.has(a)){const h=H(a,mode?f:null);(ia.get(h)||ia.set(h,[]).get(h)).push(a)}for(const b of B.defs)if(!b.pd){const h=H(b,mode?g:null);(ib.get(h)||ib.set(h,[]).get(h)).push(b)}
  for(const[h,L]of ia){const M=ib.get(h);if(!M)continue;if(L.length===1&&M.length===1)ch+=link(L[0],M[0]);else if(L.length===M.length&&it>3){L.forEach((a,i)=>{ch+=link(a,M[i])})}}}
 // named known pair
 for(const a of A.defs)if(!pair.has(a)&&a.n&&m.has(a.n)){const L=A.defs.filter(d=>d.n===a.n&&!pair.has(d)),M=B.defs.filter(d=>d.n===m.get(a.n)&&!d.pd);if(L.length&&L.length===M.length)L.forEach((q,i)=>ch+=link(q,M[i]))}
 // fuzzy
 if(!ch||it>2){const sig=d=>{const c=new Map();for(const[a,x]of d.t)if(a!=='l'){const k=a==='g'?(S=>S)(d.A?(m.has(x)?'g#'+x:'g?'):(r.has(x)?'g#'+r.get(x):'g?')):a+x;c.set(k,(c.get(k)||0)+1)}return c};
  const UA=A.defs.filter(d=>!pair.has(d)&&d.t.length>6),UB=B.defs.filter(d=>!d.pd&&d.t.length>6);UA.forEach(d=>{d.A=1;d.g=sig(d)});UB.forEach(d=>d.g=sig(d));
  const sc=[];for(const a of UA)for(const b of UB){if(a.k!==b.k)continue;let i=0,big=Math.max(a.t.length,b.t.length);if(Math.min(a.t.length,b.t.length)/big<.2)continue;for(const[k,v]of a.g){const w=b.g.get(k);w&&(i+=Math.min(v,w))}let na=0,nb=0;for(const v of a.g.values())na+=v;for(const v of b.g.values())nb+=v;const s=i/Math.min(na,nb)*.6+i/Math.max(na,nb)*.4;if(s>([.8,.7,.6,.5,.42,.36,.3][lo]??.3))sc.push([s,a,b])}
  sc.sort((p,q)=>q[0]-p[0]);for(const[s,a,b]of sc)if(!pair.has(a)&&!b.pd){ch+=link(a,b);a.sc=s}}
 console.error('iter',it,'pairs',pair.size,'names',m.size,'left',A.defs.filter(d=>!pair.has(d)).length,B.defs.filter(d=>!d.pd).length)}
// refine names inside changed defs by alignment (LCS on local context)
fs.writeFileSync('map.json',JSON.stringify(Object.fromEntries(m)));
const chg=[];for(const[a,b]of pair)if(!a.eq)chg.push([a.n,b.n,a.sc?.toFixed(2)||'-',a.t.length,b.t.length,a.node.start,b.node.start,a.k]);
fs.writeFileSync('chg.json',JSON.stringify(chg));
fs.writeFileSync('left.json',JSON.stringify({a:A.defs.filter(d=>!pair.has(d)).map(d=>[d.n,d.k,d.t.length,d.node.start,d.node.end]),b:B.defs.filter(d=>!d.pd).map(d=>[d.n,d.k,d.t.length,d.node.start,d.node.end])}));
fs.writeFileSync('defsB.json',JSON.stringify(B.defs.map(d=>[d.n,d.k,d.node.start,d.node.end])));fs.writeFileSync('defsA.json',JSON.stringify(A.defs.map(d=>[d.n,d.k,d.node.start,d.node.end])));
fs.writeFileSync('pairs.json',JSON.stringify([...pair].map(([a,b])=>[a.node.start,a.node.end,b.node.start,b.node.end,a.eq?1:0,a.n,b.n])));fs.writeFileSync('topA.json',JSON.stringify([...A.top]));fs.writeFileSync('topB.json',JSON.stringify([...B.top]));
console.log('top A',A.top.size,'mapped',m.size,'changed',chg.length);
