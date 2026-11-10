/* Run with node check_custom.cjs. Compare the browser engine against the
   preset results distributed as data.js and an independent tubing count. */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ctx = vm.createContext({window:{}});
for (const f of ["data.js","custom-graph.js"]) vm.runInContext(fs.readFileSync(path.join(__dirname,f),"utf8"),ctx);
function generate(n,edges) {
  const vertices=Array.from({length:n},(_,i)=>({x:i*20,y:30}));
  return JSON.parse(JSON.stringify(ctx.generateGraphExample({vertices,edges})));
}
const tokens = text=>text.match(/b_\{\d+,\d+\}|\d+/g)||[];
const key = text=>tokens(text).sort().join(" ");
const clusterKey = tubes=>tubes.map(key).sort().join("|");
function polynomial(tex) {
  return tex.split("+").map(term=>{
    const factors=[];
    const remainder=term.replace(/\\widehat O_\{((?:b_\{\d+,\d+\}|[^{}])+)\}(?:\^\{(\d+)\})?/g,(_,seq,p)=>{
      for(let k=0;k<Number(p||1);k++)factors.push(key(seq));
      return "";
    }).replaceAll("\\,","");
    assert(/^\d*$/.test(remainder),term);
    return (remainder||"1")+":"+factors.sort().join("|");
  }).sort();
}
const cases=[[[0,1]],[[0,1],[1,2]],[[0,1],[0,2],[0,3]]];
for(const [index,edges] of cases.entries()) {
  const got=generate(index+2,edges), ref=ctx.window.LP_DATA.examples[index];
  assert.equal(String(got.fVector),String(ref.fVector));
  const clusters=got.clusters.map(c=>clusterKey(c.tubes));
  const saved=Array.from(ref.clusters,c=>clusterKey(c.tubes));
  assert.deepEqual(new Set(clusters),new Set(saved));
  assert.equal(got.mutationRules.length,ref.mutationRules.length);
  const rows=new Map(ref.mutationRules.map(row=>[saved[row.cluster-1]+"->"+saved[row.target-1],row]));
  for(const {cluster,target,detail} of got.mutationRules) {
    const r=rows.get(clusters[cluster-1]+"->"+clusters[target-1]);
    assert(r);
    for(const k of ["A","B","internalPath","intersection","offPath","exclusiveT","exclusiveTPrime"])assert.equal(key(detail[k]),key(r[k]));
    for(const k of ["i","j"])assert.equal(detail[k],r[k]);
    assert.deepEqual(polynomial(detail.relation.split("=")[1]),polynomial(r.relation.split("=")[1]));
  }
  if(got.dimension===3)assert.equal(new Set(got.polytope.points3d.map(p=>p.join(","))).size,14);
  console.log(ref.title,got.clusterCount,"clusters and",got.mutationRules.length,"directed exchanges agree.");
}

// Independently enumerate every compatible family of proper connected subsets
// on the reconnected complement of the frozen XY vertices.
function independentFaces(ex) {
  const g=ex.graphs.double, aux=g.nodes.filter(v=>v.role==="auxiliary");
  const neighbors=aux.map(v=>new Set(g.edges.filter(e=>e.includes(v.id)).map(e=>e.find(x=>x!==v.id))));
  const adjacency=neighbors.map(ns=>neighbors.reduce((mask,other,i)=>[...ns].some(x=>other.has(x)) ? mask|1<<i : mask,0));
  const all=(1<<aux.length)-1, tubes=[];
  const boundary = mask=>adjacency.reduce((res,adj,i)=>(mask&(1<<i)) ? res|adj : res,0) & ~mask;
  for(let mask=1;mask<all;mask++) {
    let reached=mask & -mask, old;
    do{old=reached; reached|=boundary(reached)&mask;}while(reached!==old);
    if(reached===mask)tubes.push(mask);
  }
  const compatible=(a,b)=>(a&b)===a || (a&b)===b || (!(a&b) && !(boundary(a)&b));
  const count=Array(ex.dimension).fill(0), maximal=new Set();
  function visit(chosen,options) {
    if(chosen.length)count[ex.dimension-chosen.length]++;
    if(chosen.length===ex.dimension)maximal.add(chosen.join(","));
    options.forEach((t,k)=>visit([...chosen,t], options.slice(k+1).filter(u=>compatible(t,u))));
  }
  visit([],tubes);
  const observed=new Set(ex.clusters.map(c=>c.tubes.map(label=>{
    const names=tokens(label);
    return aux.reduce((mask,v,i)=>names.includes(v.label)?mask|1<<i:mask,0);
  }).sort((a,b)=>a-b).join(",")));
  assert.deepEqual(observed,maximal);assert.deepEqual(ex.fVector,count);
}
const triangle=generate(3,[[0,1],[1,2],[2,0]]);
independentFaces(triangle);
assert.deepEqual(triangle.fVector,[252,630,560,210,30]);
assert.equal(triangle.mutationRules.length,1260);
function verifyExchanges(ex) {
  const reverse=new Set(ex.mutationRules.map(r=>r.target+"/"+r.cluster));
  const g=ex.graphs.double;
  const adj=g.nodes.map(()=>[]);
  for(const [a,b] of g.edges){adj[a].push(b);adj[b].push(a);}
  const id=new Map(g.nodes.map(v=>[v.label,v.id]));
  const minors=new Map([["",1n]]);
  function minor(label) {
    const k=key(label);
    if(minors.has(k))return minors.get(k);
    const vs=tokens(label).map(v=>id.get(v));
    const rows=vs.map(a=>vs.map(b=>a===b ? BigInt(10+a) : adj[a].includes(b) ? -1n : 0n));
    let previous=1n;
    for(let j=0;j<rows.length-1;j++){
      for(let a=j+1;a<rows.length;a++)for(let b=j+1;b<rows.length;b++)
        rows[a][b]=(rows[j][j]*rows[a][b]-rows[a][j]*rows[j][b])/previous;
      previous=rows[j][j];
    }
    const value=rows.at(-1).at(-1);minors.set(k,value);return value;
  }
  function sumValue(tex) {
    return polynomial(tex).reduce((sum,t)=>{
      const [coefficient,factors]=t.split(":");
      return sum+factors.split("|").filter(Boolean).reduce((p,f)=>p*minor(f),BigInt(coefficient));
    },0n);
  }
  let multiple=0;
  for(const row of ex.mutationRules) {
    assert(reverse.has(row.cluster+"/"+row.target));
    const r=row.detail;
    const rhs=r.relation.split("=")[1];
    const [prefix,square]=rhs.split("\\left(");
    assert.equal(square!==undefined,r.paths.length>1);
    let value;
    if (square===undefined) value=sumValue(rhs);
    else {
      assert(square.endsWith("\\right)^{2}"));
      const [first,outside]=prefix.split("+");
      const pathSum=sumValue(square.slice(0,-"\\right)^{2}".length));
      value=sumValue(first) + sumValue(outside||"1")*pathSum**2n;
    }
    assert.equal(value,minor(r.A)*minor(r.B));
    if(r.paths.length>1)multiple++;
    const used=new Set();
    for(const p of r.paths){
      assert.equal(p.vertices[0],r.i);assert.equal(p.vertices.at(-1),r.j);
      assert.equal(new Set(p.vertices).size,p.vertices.length);
      for(let h=1;h<p.vertices.length;h++)assert(adj[id.get(p.vertices[h-1])].includes(id.get(p.vertices[h])));
      assert(!used.has(p.vertices.join("/")));used.add(p.vertices.join("/"));
    }
  }
  assert(multiple>0);
}
verifyExchanges(triangle);
console.log("Triangle: all clusters, faces and 1260 directed exchanges checked.");

function checkSubdivision(ex,n,m) {
  const {physical, extended, double} = ex.graphs;
  assert.deepEqual([physical,extended,double].map(g=>g.nodes.length),[n,n+m,n+3*m]);
  assert.deepEqual([physical,extended,double].map(g=>g.edges.length),[m,2*m,4*m]);
  assert.equal(new Set(double.nodes.map(v=>v.label)).size,n+3*m);
  assert.equal(ex.frozen.length,n+m+1);
  assert.equal(ex.dimension,2*m-1);
  // One fresh edge vertex per occurrence, even if its physical endpoints repeat.
  physical.edges.forEach(([a,b],k)=>{
    const y=extended.nodes[n+k];
    assert.equal(y.role,"inserted");
    assert.deepEqual(extended.edges.slice(2*k,2*k+2),[[a,y.id],[y.id,b]]);
  });
  assert.equal(ex.mutationRules.length,ex.dimension*ex.clusterCount);
}
for (const [m,expected] of [[2,[20,30,12]],[3,[504,1260,1104,396,50]]]) {
  const edges=Array.from({length:m},(_,i)=>i%2?[1,0]:[0,1]);
  const ex=generate(2,edges);
  checkSubdivision(ex,2,m);
  assert.deepEqual(ex.fVector,expected);
  assert.deepEqual(ex.graphs.extended.nodes.slice(0,4).map(v=>v.label),["1","3","2","4"]);
  assert.equal(new Set(ex.graphs.extended.nodes.slice(2).map(v=>v.y)).size,m);
  independentFaces(ex);
  verifyExchanges(ex);
  console.log(m+" parallel edges:",ex.clusterCount,"clusters, all faces and",ex.mutationRules.length,"directed exchanges checked.");
}
// Two distinct parallel-edge bundles sharing a physical vertex.
const compound=ctx.generateGraphExample({vertices:[{x:10,y:80},{x:100,y:45},{x:190,y:90}],
  edges:[[0,1],[1,2],[1,0],[2,1]]});
assert.equal(compound.clusterCount,11936);
assert.equal(new Set(compound.graphs.extended.nodes.filter(v=>v.role==="inserted").map(v=>v.label)).size,4);
assert.equal(compound.mutationRules.length,83552);
assert.throws(()=>generate(1,[[0,0]]),/distinct vertices/);
assert.equal(generate(1,[]).clusterCount,1);
assert.throws(()=>generate(2,[]),/Connect all/);
