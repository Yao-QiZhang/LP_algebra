(function () {
  "use strict";

  const DATA = window.LP_DATA;
  const tabs = document.getElementById("example-tabs");
  const panel = document.getElementById("example-panel");
  const editor = createGraphEditor(document.getElementById("graph-editor"), example => {
    if (example) renderExample(example);
    else { clearMath(panel); panel.replaceChildren(); }
  });

  const esc = (value) => String(value)
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  const math = (tex, display = false) => display ? `\\[${esc(tex)}\\]` : `\\(${esc(tex)}\\)`;
  const edgeIndex = (a, b) => a.length === 1 && b.length === 1 ? a + b : a + "," + b;
  const setTex = (label) => String(label).replace(/b_\{(\d+),(\d+)\}|[{}]/g, (token, a, b) =>
    a ? `b_{${edgeIndex(a, b)}}` : `\\${token}`);
  const clusterTex = (index) => `\\chi_{\\tau_{${index}}}`;
  const tubeVariableTex = (vertices, separator) =>
    `O_{${setTex(vertices).split(", ").join(separator)}}`;

  function exchangeTex(relation, separator) {
    // Normalize older hatted variables and format their comma-separated vertex lists.
    return relation.replace(/(?:O|\\widehat\s*(?:O|\{O\}))_\{((?:b_\{\d+,\d+\}|[^{}])+)\}/g,
      (_, vertices) => tubeVariableTex(vertices, separator));
  }

  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  let typesetting = Promise.resolve();

  function typeset(root) {
    if (!window.MathJax?.startup?.promise) return;
    typesetting = typesetting.then(() => MathJax.startup.promise).then(() => {
      if (root.isConnected) return MathJax.typesetPromise([root]);
    }).catch((error) => console.error("Formula rendering failed:", error));
  }

  function clearMath(root) {
    if (window.MathJax?.typesetClear) MathJax.typesetClear([root]);
  }

  function init() {
    [...DATA.examples, {id:"custom", title:"Draw your own graph"}].forEach((example, index) => {
      const button = document.createElement("button");
      button.className = "tab";
      button.type = "button";
      button.setAttribute("aria-controls", "graph-editor example-panel");
      button.textContent = ["2-site chain", "3-site chain", "4-site star"][index] || example.title;
      button.addEventListener("click", () => {
        selectExample(index);
        document.querySelector(index === DATA.examples.length ? "#graph-editor h3" : "#example-title").focus({preventScroll:true});
      });
      tabs.appendChild(button);
    });
    selectExample(0);
  }

  function selectExample(index) {
    [...tabs.children].forEach((button, i) => {
      button.hidden = i === index;
    });
    const custom = index === DATA.examples.length;
    if (custom) editor.show();
    else { editor.hide(); renderExample(DATA.examples[index]); }
  }

  function renderExample(example) {
    const indexSeparator = example.graphs.extended.nodes.some(node => node.label.length > 1) ? ", " : "";
    clearMath(panel);
    panel.innerHTML = `
      <div class="panel-header">
        <div><h3 id="example-title" tabindex="-1">${esc(example.title)}</h3><p>${esc(example.description)}</p></div>
        <div class="panel-badge">${example.dimension}D selected face · ${plural(example.clusterCount, "cluster")}</div>
      </div>
      <div class="graph-grid">
        ${graphCard(`Physical graph ${math("G")}`, example.graphs.physical)}
        ${graphCard(`Extended graph ${math("\\widetilde{G}")}`, example.graphs.extended)}
        ${graphCard(`Double extended graph ${math("\\widehat{G}")}`, example.graphs.double)}
      </div>
      <div class="info-grid">
        <div class="info-card">
          <h4>Selected face ${math("\\mathcal P_G")}</h4>
          <div class="metric-row">
            <div class="metric"><strong>${example.dimension}</strong><small>dimension</small></div>
            <div class="metric"><strong>${example.clusterCount}</strong><small>vertices / clusters</small></div>
            <div class="metric"><strong>${example.mutationRules.length}</strong><small>directed mutation rows</small></div>
          </div>
          <div class="fvector-line">\\(f\\)-vector: \\(f=(${example.fVector.join(",")})\\)</div>
        </div>
        <div class="info-card">
          <h4>Initial seed</h4>
          <div class="initial-cluster math-scroll">${math(setTex(example.initialCluster))}</div>
          <span class="label-title">Frozen tubes</span>
          <details><summary class="muted">Show ${example.frozen.length} frozen labels</summary><div class="frozen-list">${example.frozen.map(tube => `<div class="math-scroll">${math(tubeVariableTex(tube.slice(1, -1), indexSeparator))}</div>`).join("")}</div></details>
        </div>
      </div>
      <div class="disclosure-row">
        <button class="disclosure" type="button" data-target="polytope-panel" aria-expanded="false">Graph associahedron <span class="chev">⌄</span></button>
        <button class="disclosure" type="button" data-target="rules-panel" aria-expanded="false">Mutation rules <span class="chev">⌄</span></button>
      </div>
      <div id="polytope-panel" class="hidden-panel"></div>
      <div id="rules-panel" class="hidden-panel">${rulesMarkup(example)}</div>
      <details class="cluster-table-section"><summary>Cluster labels · maximal u-tubings with frozen tubes omitted</summary><div class="cluster-table-content"></div></details>
    `;
    bindDisclosures(example, indexSeparator);
    const clusterDetails = panel.querySelector(".cluster-table-section");
    clusterDetails.addEventListener("toggle", () => {
      if (!clusterDetails.open || clusterDetails.dataset.initialized) return;
      clusterDetails.dataset.initialized = "true";
      const content = clusterDetails.querySelector(".cluster-table-content");
      showClusterTable(example.clusters, content);
    });
    typeset(panel);
  }

  function graphCard(title, graph) {
    return `<article class="graph-card"><div class="card-top"><h4>${title}</h4><span>${graph.nodes.length} vertices</span></div><div class="graph-svg">${graphSvg(graph)}</div><div class="legend"><span><i class="physical"></i>X vertex</span><span><i class="inserted">×</i>Y vertex</span><span><i class="auxiliary"></i>auxiliary</span></div></article>`;
  }

  function graphSvg(graph) {
    const positions = layoutGraph(graph);
    const width = positions.width, height = positions.height;
    const byId = Object.fromEntries(positions.nodes.map((node) => [node.id, node]));
    let svg = `<svg class="graph-canvas" viewBox="0 0 ${width} ${height}" role="img" aria-label="graph diagram">`;
    graph.edges.forEach(([a, b], index) => {
      const x1 = byId[a].x, y1 = byId[a].y, x2 = byId[b].x, y2 = byId[b].y;
      const c = positions.controls?.[index];
      const d = `M${x1},${y1} ` + (c ? `Q${c.x},${c.y} ` : "L") + `${x2},${y2}`;
      svg += `<path d="${d}" fill="none" stroke="#9eb1aa" stroke-width="1.4"/>`;
    });
    graph.nodes.forEach((node) => {
      const p = byId[node.id];
      if (node.role === "inserted") {
        svg += `<path d="M${p.x - 5},${p.y - 5} L${p.x + 5},${p.y + 5} M${p.x - 5},${p.y + 5} L${p.x + 5},${p.y - 5}" fill="none" stroke="#000" stroke-width="1.8" stroke-linecap="round"/>`;
      } else if (node.role === "auxiliary") {
        svg += `<circle cx="${p.x}" cy="${p.y}" r="6" fill="#fff" stroke="#000" stroke-width="1.5"/>`;
      } else {
        svg += `<circle cx="${p.x}" cy="${p.y}" r="4.5" fill="#000"/>`;
      }
      const auxiliary = /^b_\{(\d+),(\d+)\}$/.exec(node.label);
      const label = auxiliary ? `<tspan font-style="italic">b</tspan><tspan baseline-shift="sub" font-size="8">${edgeIndex(auxiliary[1], auxiliary[2])}</tspan>` : esc(node.label);
      svg += `<text x="${p.x}" y="${p.y - 13}" text-anchor="middle" fill="#354440" font-size="12" font-family="Georgia,Times New Roman,serif">${label}</text>`;
    });
    return svg + "</svg>";
  }

  function layoutGraph(graph) {
    if (graph.nodes.every(node => Number.isFinite(node.x) && Number.isFinite(node.y))) {
      const extent = graph.nodes.concat((graph.controls || []).filter(Boolean));
      const xs = extent.map(v=>v.x), ys = extent.map(v=>v.y);
      const left = Math.min(...xs), top = Math.min(...ys);
      const w = Math.max(...xs)-left, h = Math.max(...ys)-top;
      const scale = Math.min(305/Math.max(1,w), 182/Math.max(1,h));
      const project = v => ({x:180+(v.x-left-w/2)*scale, y:124+(v.y-top-h/2)*scale});
      return {width:360, height:240, nodes:graph.nodes.map(v=>({id:v.id,...project(v)})),
        controls:graph.controls?.map(c => c && project(c))};
    }
    const width = 360, height = graph.nodes.length > 9 ? 300 : 185, nodes = graph.nodes, edges = graph.edges;
    const adjacency = Object.fromEntries(nodes.map((node) => [node.id, []]));
    edges.forEach(([a, b]) => { adjacency[a].push(b); adjacency[b].push(a); });
    const maxDegree = Math.max(...nodes.map((node) => adjacency[node.id].length));
    const pathLike = maxDegree <= 2;
    const positions = {};
    if (pathLike) {
      const start = nodes.find((node) => adjacency[node.id].length <= 1)?.id ?? nodes[0].id;
      const order = [], seen = new Set(), queue = [start];
      while (queue.length) {
        const v = queue.shift(); if (seen.has(v)) continue; seen.add(v); order.push(v);
        adjacency[v].forEach((w) => { if (!seen.has(w)) queue.push(w); });
      }
      const margin = 28, step = order.length === 1 ? 0 : (width - 2 * margin) / (order.length - 1);
      order.forEach((id, i) => { positions[id] = { x: margin + i * step, y: height / 2 + (i % 2 ? 2 : -2) }; });
    } else {
      const root = nodes.slice().sort((a, b) => adjacency[b.id].length - adjacency[a.id].length)[0].id;
      const layers = [[root]], seen = new Set([root]);
      for (let depth = 0; depth < 8; depth++) {
        const next = [];
        (layers[depth] || []).forEach((v) => adjacency[v].forEach((w) => { if (!seen.has(w)) { seen.add(w); next.push(w); } }));
        if (!next.length) break;
        layers.push(next);
      }
      const cy = height / 2;
      layers.forEach((layer, depth) => {
        const radius = depth === 0 ? 0 : (height / 2 - 25) * depth / (layers.length - 1);
        const centerX = width / 2, centerY = cy;
        layer.forEach((id, i) => {
          const angle = -Math.PI / 2 + (2 * Math.PI * i / Math.max(layer.length, 1));
          positions[id] = { x: centerX + radius * Math.cos(angle), y: centerY + radius * Math.sin(angle) };
        });
      });
      nodes.forEach((node, i) => { if (!positions[node.id]) positions[node.id] = { x: 30 + (i % 10) * 32, y: 25 + (i % 4) * 38 }; });
    }
    return { width, height, nodes: nodes.map((node) => ({ id: node.id, ...positions[node.id] })) };
  }

  function polytopeMarkup(example) {
    const poly = example.polytope;
    let svg;
    if (poly.edges.length > 2000) {
      svg = '<canvas class="polytope-svg" width="900" height="850" role="img" aria-label="Mutation graph, drawn with straight edges"></canvas>';
    } else if (poly.points3d) {
      svg = demoPolytopeSvg(poly);
    } else {
      const points = Object.fromEntries(poly.points.map((point) => [point.id, point]));
      const lines = poly.edges.map(([a, b]) => `<line class="poly-edge" x1="${points[a].x}" y1="${points[a].y}" x2="${points[b].x}" y2="${points[b].y}"/>`).join("");
      const nodes = poly.points.map((point) => `<circle class="poly-node" cx="${point.x}" cy="${point.y}" r="${poly.points.length > 50 ? 2.25 : 5}"/>`).join("");
      svg = `<svg class="polytope-svg" viewBox="-12 -12 ${poly.width + 24} ${poly.height + 24}" role="img" aria-label="graph associahedral mutation skeleton">${lines}${nodes}</svg>`;
    }
    return `<div class="polytope-card"><div class="polytope-meta"><span>${example.clusterCount + (example.clusterCount===1 ? " vertex" : " vertices")} · ${example.fVector.at(-1) ?? 0} facets</span></div><div class="polytope-wrap">${svg}</div></div>`;
  }

  function demoPolytopeSvg(poly) {
    const coords = poly.points3d;
    const projected = coords.map(([x, y, z], index) => ({
      id: index + 1,
      x: 185 + (x - y) * 104,
      y: 176 + (x + y) * 34 - z * 78,
      depth: x + y + z,
    }));
    const points = Object.fromEntries(projected.map((point) => [point.id, point]));
    const lines = poly.edges.slice().sort((a, b) => ((points[a[0]].depth + points[a[1]].depth) - (points[b[0]].depth + points[b[1]].depth))).map(([a, b]) => `<line class="poly-edge demo-edge" x1="${points[a].x.toFixed(2)}" y1="${points[a].y.toFixed(2)}" x2="${points[b].x.toFixed(2)}" y2="${points[b].y.toFixed(2)}"/>`).join("");
    const nodes = projected.slice().sort((a, b) => a.depth - b.depth).map((point) => `<circle class="poly-node demo-node" cx="${point.x.toFixed(2)}" cy="${point.y.toFixed(2)}" r="4.1"/>`).join("");
    return `<svg class="polytope-svg" viewBox="0 0 370 340" role="img" aria-label="three-dimensional graph associahedron">${lines}${nodes}</svg>`;
  }

  function rulesMarkup(example) {
    return `<div class="rules-card"><div class="rules-head"><div><h4>Explicit mutation rules</h4><p>All ${example.mutationRules.length} directed mutations from the ${example.clusterCount} clusters are listed, including reverse directions. The subscript of each tube variable lists its vertices on the double extended graph. Disconnected factors are expanded; frozen variables are retained.</p></div><input class="search-input" type="search" placeholder="Filter by cluster or tube" aria-label="Filter mutation rules"></div><div class="rules-body"></div><div class="table-foot"><span class="rules-count" aria-live="polite"></span><button type="button" class="show-more" hidden>Show more</button></div></div>`;
  }

  function bindDisclosures(example, indexSeparator) {
    panel.querySelectorAll(".disclosure").forEach((button) => {
      button.addEventListener("click", () => {
        const target = document.getElementById(button.dataset.target);
        const expanded = button.getAttribute("aria-expanded") === "true";
        button.setAttribute("aria-expanded", expanded ? "false" : "true");
        target.classList.toggle("visible", !expanded);
        if (!expanded && target.id === "polytope-panel" && !target.hasChildNodes()) {
          target.innerHTML = polytopeMarkup(example);
          const canvas = target.querySelector("canvas");
          if (canvas) drawSkeleton(canvas, example.polytope);
        }
        if (!expanded && button.dataset.target === "rules-panel" && !target.dataset.initialized) {
          target.dataset.initialized = "true";
          setupRules(example, target, indexSeparator);
        }
      });
    });
  }

  function setupRules(example, target, indexSeparator) {
    const body = target.querySelector(".rules-body");
    const count = target.querySelector(".rules-count");
    const more = target.querySelector(".show-more");
    const input = target.querySelector(".search-input");
    let limit = 60;
    const render = () => {
      const query = input.value.trim().toLowerCase();
      const filtered = !query ? example.mutationRules : example.mutationRules.filter((row) => {
        const rule = row.detail || row;
        const clusterLabels = `C${row.cluster} C${row.target} ${clusterTex(row.cluster)} ${clusterTex(row.target)}`;
        return clusterLabels.toLowerCase().includes(query) || searchableRule(rule).includes(query);
      });
      const visible = filtered.slice(0, limit);
      clearMath(body);
      body.innerHTML = visible.map((row) => {
        const rule = row.detail || row;
        return `<article class="mutation-rule">
        <h5>${math(`${clusterTex(row.cluster)}\\longrightarrow ${clusterTex(row.target)}`)}</h5>
        <div class="mutation-equation math-scroll" tabindex="0" role="region" aria-label="Explicit exchange relation">${math(exchangeTex(rule.relation, indexSeparator), true)}</div>
        <details class="rule-details"><summary>Tube replacement and path data</summary>
          <div class="math-scroll">${math(`\\widehat T=${setTex(rule.A)},\\quad \\widehat T'=${setTex(rule.B)}`)}</div>
          <div class="math-scroll">${math(`i=\\phi_\\tau(\\widehat T)=${setTex(rule.i)},\\quad j=\\phi_{\\tau'}(\\widehat T')=${setTex(rule.j)}`)}</div>
          ${rule.paths ? pathSumDetails(rule, indexSeparator) : `<div class="math-scroll">${math(`\\widehat p=${setTex(rule.internalPath)},\\quad \\widehat T\\cap\\widehat T'=${setTex(rule.intersection)}`)}</div>
          <div class="math-scroll">${math(`\\widehat L_i=\\widehat T\\setminus(\\widehat T'\\cup\\{i\\})=${setTex(rule.exclusiveT)}`)}</div>
          <div class="math-scroll">${math(`\\widehat L_j=\\widehat T'\\setminus(\\widehat T\\cup\\{j\\})=${setTex(rule.exclusiveTPrime)}`)}</div>
          <div class="math-scroll">${math(`\\widehat J=(\\widehat T\\cap\\widehat T')\\setminus\\widehat p=${setTex(rule.offPath)}`)}</div>`}
        </details></article>`;}).join("") || '<p class="muted">No matching mutations.</p>';
      count.textContent = `${visible.length} of ${filtered.length} matching rows`;
      more.hidden = visible.length >= filtered.length;
      typeset(body);
    };
    input.addEventListener("input", () => { limit = 60; render(); });
    more.addEventListener("click", () => { limit += 60; render(); });
    const searchCache = new WeakMap();
    function searchableRule(rule) {
      if (!searchCache.has(rule)) searchCache.set(rule, `${rule.A} ${rule.B} ${rule.relation} ${setTex(rule.A)} ${setTex(rule.B)} ${exchangeTex(rule.relation,indexSeparator)}`.toLowerCase());
      return searchCache.get(rule);
    }
    render();
  }

  function pathSumDetails(rule, separator) {
    const terms = rule.paths.map(p=>exchangeTex(p.contribution,separator));
    const paths = rule.paths.map((p,k)=>`<div class="math-scroll">${math(`${p.vertices.map(setTex).join("\\to ")}\\,:\\quad ${terms[k]}`)}</div>`);
    return `<div class="math-scroll">${math(`R=${setTex(rule.R)},\\quad \\widehat T\\cap\\widehat T'=${setTex(rule.intersection)}`)}</div>${paths.join("")}<div class="math-scroll">${math(`P_R^{i,j}=P_R^{j,i}=${terms.join("+")}`)}</div>`;
  }

  function drawSkeleton(canvas, poly) {
    const ctx = canvas.getContext("2d");
    ctx.scale(canvas.width / (poly.width + 24), canvas.height / (poly.height + 24));
    ctx.translate(12, 12);
    ctx.strokeStyle = "rgba(53,91,81,.12)";
    ctx.lineWidth = .35;
    ctx.fillStyle = "#355b51";
    let edge = 0, vertex = 0;
    function paintBatch() {
      if (!canvas.isConnected) return;
      if (edge < poly.edges.length) {
        const end = Math.min(edge + 4000, poly.edges.length);
        ctx.beginPath();
        for (; edge < end; edge++) {
          const [i,j] = poly.edges[edge];
          const a = poly.points[i-1], b = poly.points[j-1];
          ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y);
        }
        ctx.stroke();
      } else {
        const end = Math.min(vertex + 4000, poly.points.length);
        for (; vertex < end; vertex++) {
          const p = poly.points[vertex];
          ctx.fillRect(p.x-.65, p.y-.65, 1.3, 1.3);
        }
      }
      if (vertex < poly.points.length) requestAnimationFrame(paintBatch);
    }
    paintBatch();
  }

  function showClusterTable(clusters, content) {
    content.innerHTML = `<div class="cluster-table-wrap"><table><thead><tr><th>cluster</th><th>mutable tubes</th></tr></thead></table></div>
      <div class="table-foot"><span role="status"></span><button type="button" hidden>Show more clusters</button></div>`;
    const table = content.querySelector("table");
    const count = content.querySelector('[role="status"]');
    const more = content.querySelector("button");
    let shown = 0;

    function append() {
      const batch = clusters.slice(shown, shown + 60);
      const body = table.createTBody();
      body.innerHTML = batch.map(cluster =>
        `<tr><td>${math(clusterTex(cluster.index))}</td><td class="cluster-label">${math(setTex(cluster.label))}</td></tr>`
      ).join("");
      shown += batch.length;
      count.textContent = `${shown} of ${plural(clusters.length, "cluster")}`;
      more.hidden = shown === clusters.length;
      typeset(body);
    }

    more.addEventListener("click", append);
    append();
  }

  init();
})();
