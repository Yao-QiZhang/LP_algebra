(function () {
  "use strict";

  const DATA = window.LP_DATA;
  const tabs = document.getElementById("example-tabs");
  const panel = document.getElementById("example-panel");
  let current = 0;

  const esc = (value) => String(value)
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  const code = (value) => `<code>${esc(value)}</code>`;
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

  function init() {
    DATA.examples.forEach((example, index) => {
      const button = document.createElement("button");
      button.className = "tab" + (index === 0 ? " active" : "");
      button.type = "button";
      button.role = "tab";
      button.textContent = example.title;
      button.setAttribute("aria-selected", index === 0 ? "true" : "false");
      button.addEventListener("click", () => selectExample(index));
      tabs.appendChild(button);
    });
    renderExample(0);
  }

  function selectExample(index) {
    current = index;
    [...tabs.children].forEach((button, i) => {
      const active = i === index;
      button.classList.toggle("active", active);
      button.setAttribute("aria-selected", active ? "true" : "false");
    });
    renderExample(index);
  }

  function renderExample(index) {
    const example = DATA.examples[index];
    panel.innerHTML = `
      <div class="panel-header">
        <div><h3>${esc(example.title)}</h3><p>${esc(example.description)}</p></div>
        <div class="panel-badge">${example.dimension}D selected face · ${plural(example.clusterCount, "cluster")}</div>
      </div>
      <div class="graph-grid">
        ${graphCard("Physical graph G", example.graphs.physical, "physical")}
        ${graphCard("Extended graph Γ", example.graphs.extended, "extended")}
        ${graphCard("Double extended graph Γ̂", example.graphs.double, "double")}
      </div>
      <div class="info-grid">
        <div class="info-card">
          <h4>Selected graph-associahedral face</h4>
          <div class="metric-row">
            <div class="metric"><strong>${example.dimension}</strong><small>dimension</small></div>
            <div class="metric"><strong>${example.clusterCount}</strong><small>vertices / clusters</small></div>
            <div class="metric"><strong>${example.mutationRules.length}</strong><small>directed mutation rows</small></div>
          </div>
          <div class="fvector-line">\\(f\\)-vector: \\(f=(${example.fVector.join(",")})\\)</div>
        </div>
        <div class="info-card">
          <h4>Frozen variables and seed</h4>
          <div class="initial-cluster">${esc(example.initialCluster)}</div>
          <span class="label-title">Frozen tubes</span>
          <details><summary class="muted">Show ${example.frozen.length} frozen labels</summary><div class="frozen-list">${example.frozen.map(esc).join(" · ")}</div></details>
        </div>
      </div>
      <div class="disclosure-row">
        <button class="disclosure" type="button" data-target="polytope-panel" aria-expanded="false">Graph associahedron <span class="chev">⌄</span></button>
        <button class="disclosure" type="button" data-target="rules-panel" aria-expanded="false">Mutation rules <span class="chev">⌄</span></button>
      </div>
      <div id="polytope-panel" class="hidden-panel">${polytopeMarkup(example)}</div>
      <div id="rules-panel" class="hidden-panel">${rulesMarkup(example)}</div>
      <details class="cluster-table-section"><summary>Cluster labels · maximal u-tubings with frozen tubes omitted</summary>${clusterTableMarkup(example)}</details>
    `;
    bindDisclosures(example);
    if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise([panel]);
  }

  function graphCard(title, graph, kind) {
    return `<article class="graph-card"><div class="card-top"><h4>${title}</h4><span>${graph.nodes.length} vertices</span></div><div class="graph-svg">${graphSvg(graph, kind)}</div><div class="legend"><span><i class="physical"></i>old site</span><span><i class="inserted"></i>edge vertex</span><span><i class="auxiliary"></i>auxiliary</span></div></article>`;
  }

  function graphSvg(graph) {
    const positions = layoutGraph(graph);
    const width = positions.width, height = positions.height;
    const byId = Object.fromEntries(positions.nodes.map((node) => [node.id, node]));
    let svg = `<svg class="graph-canvas" viewBox="0 0 ${width} ${height}" role="img" aria-label="graph diagram">`;
    graph.edges.forEach(([a, b]) => {
      const x1 = byId[a].x, y1 = byId[a].y, x2 = byId[b].x, y2 = byId[b].y;
      svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#9eb1aa" stroke-width="1.4"/>`;
    });
    graph.nodes.forEach((node) => {
      const p = byId[node.id];
      if (node.role === "inserted") {
        svg += `<rect x="${p.x - 5}" y="${p.y - 5}" width="10" height="10" rx="2" fill="#f7e5d7" stroke="#d9905b" stroke-width="1.4"/>`;
      } else if (node.role === "auxiliary") {
        svg += `<circle cx="${p.x}" cy="${p.y}" r="6" fill="#fff" stroke="#355b51" stroke-width="1.5"/>`;
      } else {
        svg += `<circle cx="${p.x}" cy="${p.y}" r="6" fill="#e0edf2" stroke="#406f87" stroke-width="1.4"/>`;
      }
      svg += `<text x="${p.x}" y="${p.y - 11}" text-anchor="middle" fill="#354440" font-size="9" font-family="SFMono-Regular,Consolas,monospace">${esc(node.label)}</text>`;
    });
    return svg + "</svg>";
  }

  function layoutGraph(graph) {
    const width = 360, height = 185, nodes = graph.nodes, edges = graph.edges;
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
        const radius = depth === 0 ? 0 : Math.min(75, 25 + depth * 25);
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
    if (poly.points3d) {
      svg = demoPolytopeSvg(poly);
    } else {
      const points = Object.fromEntries(poly.points.map((point) => [point.id, point]));
      const lines = poly.edges.map(([a, b]) => `<line class="poly-edge" x1="${points[a].x}" y1="${points[a].y}" x2="${points[b].x}" y2="${points[b].y}"/>`).join("");
      const nodes = poly.points.map((point) => `<circle class="poly-node" cx="${point.x}" cy="${point.y}" r="${poly.points.length > 50 ? 2.25 : 5}" data-cluster="${point.id}"><title>cluster ${point.id}</title></circle>`).join("");
      svg = `<svg class="polytope-svg" viewBox="0 0 ${poly.width} ${poly.height}" role="img" aria-label="graph associahedral mutation skeleton">${lines}${nodes}</svg>`;
    }
    const note = example.id === "star-4" ? "The 5D star face is shown by its mutation 1-skeleton; the complete combinatorial information is retained in the f-vector and cluster labels below." : "The three-dimensional chain rendering uses the saved Graphics3D output from anc/demo.nb.";
    return `<div class="polytope-card"><div class="polytope-meta"><span>${esc(poly.caption)}</span><span>${example.clusterCount} vertices · ${example.fVector[example.fVector.length - 1]} facets</span></div><div class="polytope-wrap">${svg}</div><p class="muted" style="margin:12px 0 0;font-size:12px">${note}</p></div>`;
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
    const nodes = projected.slice().sort((a, b) => a.depth - b.depth).map((point) => `<circle class="poly-node demo-node" cx="${point.x.toFixed(2)}" cy="${point.y.toFixed(2)}" r="4.1" data-cluster="${point.id}"><title>cluster ${point.id}</title></circle>`).join("");
    return `<svg class="polytope-svg" viewBox="0 0 370 340" role="img" aria-label="three-dimensional graph associahedron from the ancillary notebook">${lines}${nodes}</svg>`;
  }

  function rulesMarkup(example) {
    return `<div class="rules-card"><div class="rules-head"><div><h4>Double-extension mutations</h4><p>Each row replaces one tube A by its unique partner B; the path and R-data expose the general graph identity.</p></div><input class="search-input" type="search" placeholder="Filter by cluster or tube" aria-label="Filter mutation rules"></div><div class="rules-table-wrap"><table><thead><tr><th>cluster</th><th>replacement</th><th>parent path</th><th>path-sum data</th></tr></thead><tbody class="rules-body"></tbody></table><div class="table-foot"><span class="rules-count"></span><button type="button" class="show-more" hidden>Show more</button></div></div></div>`;
  }

  function bindDisclosures(example) {
    panel.querySelectorAll(".disclosure").forEach((button) => {
      button.addEventListener("click", () => {
        const target = document.getElementById(button.dataset.target);
        const expanded = button.getAttribute("aria-expanded") === "true";
        button.setAttribute("aria-expanded", expanded ? "false" : "true");
        target.classList.toggle("visible", !expanded);
        if (!expanded && button.dataset.target === "rules-panel") setupRules(example, target);
      });
    });
  }

  function setupRules(example, target) {
    const body = target.querySelector(".rules-body");
    const count = target.querySelector(".rules-count");
    const more = target.querySelector(".show-more");
    const input = target.querySelector(".search-input");
    let limit = 80;
    const render = () => {
      const query = input.value.trim().toLowerCase();
      const filtered = example.mutationRules.filter((rule) => !query || JSON.stringify(rule).toLowerCase().includes(query));
      const visible = filtered.slice(0, limit);
      body.innerHTML = visible.map((rule) => `<tr><td>${code(`C${rule.cluster} → C${rule.target}`)}</td><td>${code(`${rule.A}  ↔  ${rule.B}`)}</td><td>${code(`${rule.i} → ${rule.j}`)}<br><span class="muted">${code(`[${rule.path.join(" — ")}]`)} · R = ${code(rule.R)}</span></td><td>${code(`R⊕i=${rule.RplusI}`)}<br>${code(`R⊕j=${rule.RplusJ}`)}<br><span class="muted">${code("E_A E_B = E_{A∩B}E_{A∪B}+E_{A-ip}E_{B-jp}")}</span></td></tr>`).join("");
      count.textContent = `${visible.length} of ${filtered.length} matching rows`;
      more.hidden = visible.length >= filtered.length;
    };
    input.addEventListener("input", () => { limit = 80; render(); });
    more.addEventListener("click", () => { limit += 160; render(); });
    render();
  }

  function clusterTableMarkup(example) {
    const initial = example.clusters.slice(0, Math.min(24, example.clusters.length));
    const rows = initial.map((cluster) => `<tr><td>${cluster.index}</td><td class="cluster-label">${esc(cluster.label)}</td></tr>`).join("");
    const note = example.clusters.length > initial.length ? `<p class="muted" style="font-size:12px;margin:10px 0 0">Showing the first ${initial.length} labels here; the mutation table contains all ${example.clusters.length} clusters.</p>` : "";
    return `<div class="cluster-table-wrap"><table><thead><tr><th>#</th><th>mutable cluster</th></tr></thead><tbody>${rows}</tbody></table></div>${note}`;
  }

  init();
})();
