// Quadratic Bézier control points, indexed by edge instance. Use a canonical
// direction so connecting the same two vertices in reverse still adds a new arc.
function parallelEdgeControls(vertices, edges, bounds) {
  const groups = new Map();
  edges.forEach(([a,b], index) => {
    const key = [Math.min(a,b), Math.max(a,b)].join(",");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(index);
  });
  const controls = Array(edges.length).fill(null);
  for (const group of groups.values()) {
    if (group.length === 1) continue;
    const [a,b] = edges[group[0]];
    const u = vertices[Math.min(a,b)], v = vertices[Math.max(a,b)];
    const dx = v.x-u.x, dy = v.y-u.y, length = Math.hypot(dx,dy);
    const normal = length ? {x:-dy/length,y:dx/length} : {x:0,y:1};
    const mid = {x:(u.x+v.x)/2, y:(u.y+v.y)/2};
    let step = 2*Math.max(20, Math.min(70, length*0.30));
    let start = -(group.length-1)*step/2;
    if (bounds) {
      // Keep the whole bundle on the board, including edges near its boundary.
      let low=-Infinity, high=Infinity;
      for (const [axis,size] of [["x",bounds.width],["y",bounds.height]]) {
        if (!normal[axis]) continue;
        const a=(6-mid[axis])/normal[axis], b=(size-6-mid[axis])/normal[axis];
        low=Math.max(low,Math.min(a,b)); high=Math.min(high,Math.max(a,b));
      }
      step=Math.min(step,(high-low)/(group.length-1));
      start=Math.max(low,Math.min(start,high-(group.length-1)*step));
    }
    group.forEach((edge, i) => {
      const offset = start+i*step;
      if (!offset) return;
      controls[edge] = {x:mid.x+offset*normal.x, y:mid.y+offset*normal.y};
    });
  }
  return controls;
}

// The input is an undirected graph with zero-based endpoints; each entry
// in edges is a distinct physical edge.
function generateGraphExample(input, progress = () => {}) {
  const {vertices, edges} = input;
  const n = vertices.length;
  if (!n) throw new Error("Add a vertex to start.");
  const graph = () => ({nodes: [], edges: []});
  const physical = graph(), extended = graph(), double = graph();
  const outputGraphs = {physical, extended, double};
  function node(g, label, role, x, y) {
    const id = g.nodes.length;
    g.nodes.push({id, label, role, x, y});
    return id;
  }
  for (const [v, p] of vertices.entries()) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) throw new Error("Invalid vertex position.");
    node(physical, String(v + 1), "physical", p.x, p.y);
  }
  for (const [a,b] of edges) {
    if (![a,b].every(v => Number.isInteger(v) && v >= 0 && v < n) || a === b)
      throw new Error("Join two distinct vertices.");
    const pair = [Math.min(a,b), Math.max(a,b)];
    physical.edges.push(pair);
  }
  physical.edges.sort(([a,b],[c,d]) => a-c || b-d);
  physical.controls = parallelEdgeControls(physical.nodes, physical.edges, input.bounds);
  function neighbors(g) {
    const adj = g.nodes.map(() => []);
    for (const [a,b] of g.edges) { adj[a].push(b); adj[b].push(a); }
    return adj;
  }
  const physAdj = neighbors(physical);
  const visited = new Set([0]);
  for (const v of visited) for (const w of physAdj[v]) visited.add(w);
  if (visited.size !== n) throw new Error("Connect all vertices before generating.");

  function subdivide(g, next, role) {
    const midpoint = (u,v) => ({x:(u.x+v.x)/2, y:(u.y+v.y)/2});
    next.controls = [];
    for (const v of g.nodes) node(next, v.label, v.role, v.x, v.y);
    for (const [index,[a,b]] of g.edges.entries()) {
      const u = g.nodes[a], v = g.nodes[b];
      const endpoints = [Number(u.label), Number(v.label)].sort((x,y) => x-y);
      const label = role === "auxiliary" ? `b_{${endpoints.join(",")}}` : String(next.nodes.length+1);
      const c = g.controls[index];
      const left = c && midpoint(u,c), right = c && midpoint(c,v);
      const p = c ? midpoint(left,right) : midpoint(u,v);
      const mid = node(next, label, role, p.x, p.y);
      next.controls.push(left,right);
      next.edges.push([a,mid], [mid,b]);
    }
  }
  subdivide(physical, extended, "inserted");
  const tree = edges.length === n-1;
  if (n === 2) {
    // Physical sites 1 and 3, with a separate Y vertex for each edge.
    extended.nodes[1].label = "3";
    extended.nodes[2].label = "2";
  } else if (tree && n > 1 && physAdj.every(adj => adj.length <= 2)) {
    const adj = neighbors(extended);
    let prev = -1, v = physAdj.findIndex(list => list.length === 1), label = 1;
    while (v !== undefined) {
      extended.nodes[v].label = String(label++);
      [prev,v] = [v,adj[v].find(w => w !== prev)];
    }
  }
  subdivide(extended, double, "auxiliary");

  const adj = neighbors(double);
  const bits = adj.map((_,i) => 1n << BigInt(i));
  const all = (1n << BigInt(adj.length))-1n;
  const ids = new Map(bits.map((bit,i) => [bit,i]));
  function members(mask) {
    const result = [];
    while (mask) { const bit = mask & -mask; result.push(ids.get(bit)); mask ^= bit; }
    return result;
  }
  const adjacency = adj.map(list => list.reduce((mask,i) => mask | bits[i], 0n));
  function component(mask, start) {
    let seen = start, front = start;
    while (front) {
      let reach = 0n;
      for (const v of members(front)) reach |= adjacency[v];
      front = reach & mask & ~seen; seen |= front;
    }
    return seen;
  }
  const componentCache = new Map();
  function components(mask) {
    if (componentCache.has(mask)) return componentCache.get(mask);
    let remaining = mask;
    const found = [];
    while (remaining) {
      const c = component(remaining, remaining & -remaining);
      found.push(c); remaining ^= c;
    }
    componentCache.set(mask, found);
    return found;
  }

  // A tube and all its occurrences share an id, even if reached by different flips.
  const tubeIds = new Map(), tubes = [];
  const labels = double.nodes.map(v => v.label);
  const order = double.nodes.map((_,i) => i).sort((a,b) =>
    (Number(labels[a]) || Infinity) - (Number(labels[b]) || Infinity) || a-b);
  function labelMask(mask) {
    const out = [];
    for (const c of components(mask)) {
      const inside = order.filter(v => (bits[v] & c) !== 0n);
      const degree = v => adj[v].filter(w => (bits[w] & c) !== 0n).length;
      const first = inside.find(v => degree(v)>2) ?? inside.find(v => degree(v)<=1) ?? inside[0];
      const seen = new Set();
      function visit(v) {
        seen.add(v); out.push(labels[v]);
        for (const w of inside) if (!seen.has(w) && (adjacency[v] & bits[w])) visit(w);
      }
      visit(first);
    }
    return "{" + out.join(", ") + "}";
  }
  function tube(mask) {
    if (!tubeIds.has(mask)) {
      tubeIds.set(mask, tubes.length);
      tubes.push({mask, label:labelMask(mask), size:members(mask).length});
    }
    return tubeIds.get(mask);
  }
  const label = mask => tubes[tube(mask)].label;
  const energy = mask => "\\widehat O_{" + label(mask).slice(1,-1) + "}";
  const frozenMasks = [...new Set([...bits.slice(0, extended.nodes.length), all])];
  const frozen = new Set(frozenMasks.map(tube));
  let active = 0n;
  const seed = [];
  for (const bit of bits) {
    active |= bit;
    const id = tube(component(active, bit));
    if (!frozen.has(id)) seed.push(id);
  }
  const sortTubeIds = seq => seq.sort((a,b) => tubes[a].size-tubes[b].size || a-b);
  sortTubeIds(seed);
  const dimension = seed.length;

  function pathTerms(U, i, j) {
    const paths = [], path = [i];
    function walk(v, used) {
      if (v === j) { paths.push({vertices:path.slice(), mask:used}); return; }
      for (const w of adj[v]) {
        if ((bits[w] & U) && !(bits[w] & used)) {
          path.push(w); walk(w, used | bits[w]); path.pop();
        }
      }
    }
    walk(i, bits[i]);
    return paths;
  }
  const compareMasks = (a,b) => a < b ? -1 : a > b ? 1 : 0;
  function product(factors) {
    const vals = [];
    for (let k=0; k<factors.length;) {
      const factor=factors[k]; let end=k+1;
      while (end<factors.length && factor===factors[end]) end++;
      vals.push(energy(factor) + (end-k>1 ? `^{${end-k}}` : ""));
      k=end;
    }
    return vals.join("\\,") || "1";
  }

  const detailCache = new Map();
  function exchange(A, B, i, j) {
    const key = [A,B,i,j].join("/");
    if (detailCache.has(key)) return detailCache.get(key);
    const U = A | B, I = A & B, R = U & ~(bits[i] | bits[j]);
    const paths = pathTerms(U,i,j);
    const denominator = [...components((R|bits[i]) & ~A), ...components((R|bits[j]) & ~B)];
    function cancelDenominator(factors) {
      const result = factors.slice();
      for (const factor of denominator) {
        const index = result.indexOf(factor);
        if (index < 0) throw new Error("The path-sum denominator failed to cancel.");
        result.splice(index, 1);
      }
      return result.sort(compareMasks);
    }
    const firstTerm = product(cancelDenominator([U, ...components(R)]));
    // For an undirected graph the numerator contains P². Each summand of P
    // contains the component product D in the denominator, so P²/D = D(P/D)².
    const terms = new Map();
    for (const path of paths) {
      const factors = cancelDenominator(components(R & ~path.mask));
      const key = factors.join(",");
      const term = terms.get(key) || {factors, count:0n};
      term.count++;
      terms.set(key, term);
    }
    const summands = [...terms.values()];
    let pathTerm;
    if (summands.length === 1 && summands[0].count === 1n) {
      const factors = summands[0].factors;
      pathTerm = product([...denominator, ...factors, ...factors].sort(compareMasks));
    } else {
      const sum = summands.map(({count, factors}) => {
        if (!factors.length) return String(count);
        return (count === 1n ? "" : count + "\\,") + product(factors);
      }).join("+");
      const outside = denominator.length ? product(denominator.slice().sort(compareMasks)) + "\\," : "";
      pathTerm = outside + "\\left(" + sum + "\\right)^{2}";
    }
    const detail = {A:label(A), B:label(B), i:labels[i], j:labels[j], intersection:label(I),
      relation:energy(A)+"\\,"+energy(B)+"="+firstTerm+"+"+pathTerm};
    if (tree) {
      const p = paths[0].mask & ~(bits[i]|bits[j]);
      Object.assign(detail,{internalPath:label(p), exclusiveT:label(A & ~(B|bits[i])),
        exclusiveTPrime:label(B & ~(A|bits[j])), offPath:label(I & ~p)});
    } else {
      detail.R = label(R);
      detail.paths = paths.map(p => ({vertices:p.vertices.map(v=>labels[v]),
        contribution:product(components(R & ~p.mask).slice().sort(compareMasks))}));
    }
    detailCache.set(key,detail); return detail;
  }

  const orbit = [seed], lookup = new Map([[seed.join(),1]]);
  const mutations=[], skeleton=[], layers=[0], fVector=Array(dimension).fill(0);
  let lastReport=0;
  for (let k=0;k<orbit.length;k++) {
    const mutable = orbit[k];
    const nested = [...mutable,...frozen].sort((a,b)=>tubes[a].size-tubes[b].size);
    // Smallest containing tube for each vertex and immediate parent for each tube.
    const uncovered = new Map(), parent = new Map();
    let covered = 0n;
    for (let t=0;t<nested.length;t++) {
      const id=nested[t], mask=tubes[id].mask;
      uncovered.set(id,ids.get(mask & ~covered));
      covered |= mask;
      if (!frozen.has(id)) parent.set(id,nested.slice(t+1).find(u=>(tubes[u].mask & mask)===mask));
    }
    let outgoing=0;
    mutable.forEach((id,pos) => {
      const u=parent.get(id), i=uncovered.get(id), j=uncovered.get(u);
      const A=tubes[id].mask, U=tubes[u].mask;
      const B=component(U & ~bits[i],bits[j]);
      const next=mutable.slice(); next[pos]=tube(B); sortTubeIds(next);
      const key=next.join();
      let target=lookup.get(key);
      if (target===undefined) {
        target=orbit.length+1; lookup.set(key,target); orbit.push(next); layers.push(layers[k]+1);
      }
      if (k+1<target) skeleton.push([k+1,target]);
      if (i<j) outgoing++;
      mutations.push({cluster:k+1, target, detail:exchange(A,B,i,j)});
    });
    // In the graph associahedron's nested fan, a flip swaps the order of i and j.
    // Ordering vertices by id gives a generic linear orientation. Each k-face
    // has one minimum, with k outgoing incident edges there (the face is simple).
    let choose=1;
    for (let f=0; f<=outgoing && f<dimension; f++) {
      fVector[f]+=choose;
      choose=choose*(outgoing-f)/(f+1);
    }
    if (Date.now()-lastReport>160) {
      progress({found:orbit.length, processed:k+1}); lastReport=Date.now();
    }
  }
  const clusters=orbit.map((seq,k)=>{
    const names=seq.map(id=>tubes[id].label);
    return {index:k+1,tubes:names,label:"{"+names.join(", ")+"}"};
  });
  const depthCounts=[], slots=[];
  for(const layer of layers) depthCounts[layer]=(depthCounts[layer]||0)+1;
  const points=layers.map((depth,k)=>{
    const slot=slots[depth]||0; slots[depth]=slot+1;
    const theta=2*Math.PI*slot/depthCounts[depth] + depth*0.37;
    const radius=156*depth/Math.max(1,depthCounts.length-1);
    return {id:k+1,x:180+radius*Math.cos(theta),y:170+radius*Math.sin(theta)};
  });
  const polytope={width:360,height:340,points,edges:skeleton};
  if (dimension===1) {
    polytope.height=100;
    polytope.points=[{id:1,x:35,y:50},{id:2,x:325,y:50}];
  } else if (dimension===3) {
    // Four auxiliary vertices. Realize the face as the Minkowski sum of
    // simplices for connected sets on their reconnected complement. Each
    // simplex contributes to the top vertex of its smallest containing tube.
    const aux=bits.slice(extended.nodes.length);
    const lineAdj=aux.map((_,k)=>adjacency[extended.nodes.length+k]);
    const summands=[];
    for(let s=1;s<16;s++) {
      const chosen=aux.map((_,a)=>a).filter(a=>s & (1<<a));
      const reached=new Set([chosen[0]]);
      for(const a of reached) for(const b of chosen) if(lineAdj[a]&lineAdj[b]) reached.add(b);
      if(reached.size===chosen.length) summands.push(chosen.reduce((mask,a)=>mask|aux[a],0n));
    }
    const xyz=orbit.map(seq=>{
      const coords=[0,0,0,0], nested=[...seq,tube(all)].map(id=>tubes[id].mask);
      for(const s of summands) {
        const top=nested.find(t=>(t&s)===s);
        const below=nested.filter(t=>t!==top && (t&top)===t).reduce((a,b)=>a|b,0n);
        const k=aux.findIndex(bit=>(bit & top & ~below)!==0n);
        coords[k]++;
      }
      const [a,b,c,d]=coords;
      return [(a-b)/Math.sqrt(2),(a+b-2*c)/Math.sqrt(6),(a+b+c-3*d)/Math.sqrt(12)];
    });
    const scale=1.1/Math.max(...xyz.flat().map(Math.abs));
    polytope.points3d=xyz.map(row=>row.map(x=>1.1+x*scale));
  }
  return {id:"custom",title:"Your graph",description:"", graphs:outputGraphs,
    dimension, clusterCount:clusters.length, initialCluster:clusters[0].label,
    frozen:frozenMasks.map(label), clusters, mutationRules:mutations, fVector,
    polytope};
}
