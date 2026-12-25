// rename globals of a chunk from A names to B names; locals that would clash get a $ suffix
const acorn=require('acorn'),fs=require('fs');
const M=JSON.parse(fs.readFileSync(__dirname+'/map.json')),TA=new Set(JSON.parse(fs.readFileSync(__dirname+'/topA.json'))),TB=new Set(JSON.parse(fs.readFileSync(__dirname+'/topB.json')));
const X=fs.existsSync(__dirname+'/xmap.json')?JSON.parse(fs.readFileSync(__dirname+'/xmap.json')):{};Object.assign(M,X);
const miss=new Map();
function ren(code,kind,tag){const src=kind==='expr'?'('+code+')':code;const ast=acorn.parse(src,{ecmaVersion:'latest',allowAwaitOutsideFunction:true,allowReturnOutsideFunction:true});
 const refs=[];// {s,e,name,sh:shorthand,scope}
 let sc=null;const scopes=[];const push=()=>{sc={p:sc,d:Object.create(null),id:scopes.length};scopes.push(sc)},pop=()=>{sc=sc.p};
 push();const root=sc;
 const decl=n=>{sc.d[n]=1};
 const pats=(p,f)=>{if(!p)return;switch(p.type){case'Identifier':f(p.name);break;case'ObjectPattern':p.properties.forEach(q=>pats(q.type==='RestElement'?q.argument:q.value,f));break;case'ArrayPattern':p.elements.forEach(q=>pats(q,f));break;case'AssignmentPattern':pats(p.left,f);break;case'RestElement':pats(p.argument,f)}};
 const blockDecl=st=>{for(const s of st){if(s.type==='VariableDeclaration')s.declarations.forEach(d=>pats(d.id,decl));else if(s.type==='FunctionDeclaration'||s.type==='ClassDeclaration')decl(s.id.name)}};
 const v=(n,o={})=>{if(!n)return;if(Array.isArray(n)){n.forEach(x=>v(x));return}switch(n.type){
  case'Identifier':refs.push({s:n.start,e:n.end,n:n.name,sc,sh:o.sh});return;
  case'Literal':case'TemplateElement':return;
  case'MemberExpression':v(n.object);if(n.computed)v(n.property);return;
  case'Property':if(n.computed)v(n.key);if(n.shorthand){if(n.value.type==='AssignmentPattern'){refs.push({s:n.value.left.start,e:n.value.left.end,n:n.value.left.name,sc,sh:1});v(n.value.right)}else refs.push({s:n.value.start,e:n.value.end,n:n.value.name,sc,sh:1})}else v(n.value);return;
  case'MethodDefinition':case'PropertyDefinition':if(n.computed)v(n.key);v(n.value);return;
  case'FunctionDeclaration':v(n.id);push();n.params.forEach(p=>pats(p,decl));n.params.forEach(p=>v(p));blockDecl(n.body.body);n.body.body.forEach(x=>v(x));pop();return;
  case'FunctionExpression':case'ArrowFunctionExpression':push();if(n.id){decl(n.id.name);v(n.id)}n.params.forEach(p=>pats(p,decl));n.params.forEach(p=>v(p));if(n.body.type==='BlockStatement'){blockDecl(n.body.body);n.body.body.forEach(x=>v(x))}else v(n.body);pop();return;
  case'ClassDeclaration':v(n.id);push();v(n.superClass);n.body.body.forEach(x=>v(x));pop();return;case'ClassExpression':push();if(n.id){decl(n.id.name);v(n.id)}v(n.superClass);n.body.body.forEach(x=>v(x));pop();return;
  case'BlockStatement':push();blockDecl(n.body);n.body.forEach(x=>v(x));pop();return;
  case'ForStatement':case'ForInStatement':case'ForOfStatement':push();{const h=n.init||n.left;if(h&&h.type==='VariableDeclaration')h.declarations.forEach(d=>pats(d.id,decl))}for(const k of['init','left','right','test','update','body'])v(n[k]);pop();return;
  case'CatchClause':push();pats(n.param,decl);v(n.param);n.body.body&&blockDecl(n.body.body);n.body.body.forEach(x=>v(x));pop();return;
  case'SwitchStatement':v(n.discriminant);push();n.cases.forEach(c=>blockDecl(c.consequent));n.cases.forEach(c=>{v(c.test);c.consequent.forEach(x=>v(x))});pop();return;
  case'LabeledStatement':v(n.body);return;case'BreakStatement':case'ContinueStatement':return}
  for(const k in n){if(k==='type'||k==='start'||k==='end')continue;const c=n[k];if(Array.isArray(c))c.forEach(x=>x&&x.type&&v(x));else if(c&&c.type)v(c)}};
 blockDecl(ast.body);
 if(kind==='chunk'){ /* chunk-level names stay */ }
 ast.body.forEach(x=>v(x));
 const look=r=>{let s=r.sc;while(s){if(r.n in s.d)return s;s=s.p}return null};
 const targets=new Set();const glob=[];
 for(const r of refs){const s=look(r);if(s&&!(s===root&&kind==='stmt')){r.def=s;continue}if(TA.has(r.n)){const t=M[r.n];if(!t){(miss.get(r.n)||miss.set(r.n,new Set).get(r.n)).add(tag);r.t='__MISS_'+r.n}else{r.t=t;targets.add(t)}}else if(r.n.startsWith('$$')){r.t=r.n.slice(2);targets.add(r.t)}}
 const ed=[];for(const r of refs){if(r.def){if(r.def!==root&&targets.has(r.n))ed.push([r.s,r.e,(r.sh?r.n+':':'')+r.n+'$']);else if(r.def===root&&TB.has(r.n))console.error('ROOT NAME CLASH',tag,r.n)}else if(r.t&&r.t!==r.n)ed.push([r.s,r.e,(r.sh?r.n+':':'')+r.t])}
 ed.sort((a,b)=>b[0]-a[0]);let out=src,last=1e12;for(const[s,e,t]of ed){if(s===last)continue;last=s;out=out.slice(0,s)+t+out.slice(e)}
 return kind==='expr'?out.slice(1,-1):out}
module.exports={ren,miss,M};
