#!/usr/bin/env python3
"""Generate the static data used by the LP-algebra explainer.

The definitions mirror archive/20261003_legacy_anc/anc/LP_algebra.m: connected tubes, u/b
compatibility, ordinary lifts, the frozen old singletons plus the full tube,
and the vertex-order mutation rule.  Keeping this as a small, dependency-free
script makes the web page reproducible without a Wolfram runtime.
"""

from __future__ import annotations

import json
from collections import Counter
from itertools import combinations
from pathlib import Path


def key_set(s):
    return tuple(sorted(s))


def edge_key(a, b):
    return tuple(sorted((a, b)))


def connected(vertices, edges):
    vertices = set(vertices)
    if not vertices:
        return False
    seen = {next(iter(vertices))}
    todo = list(seen)
    adjacency = {v: set() for v in vertices}
    for a, b in edges:
        if a in vertices and b in vertices:
            adjacency[a].add(b)
            adjacency[b].add(a)
    while todo:
        v = todo.pop()
        for w in adjacency[v]:
            if w not in seen:
                seen.add(w)
                todo.append(w)
    return seen == vertices


def all_tubes(vertices, edges):
    vertices = list(vertices)
    tubes = []
    for size in range(1, len(vertices) + 1):
        for subset in combinations(vertices, size):
            if connected(subset, edges):
                tubes.append(subset)
    return tubes


def adjacent_sets(a, b, edges):
    return any((x, y) in edges or (y, x) in edges for x in a for y in b)


def compatible(a, b, edges, mode="u"):
    a, b = set(a), set(b)
    return (
        a == b
        or a.issubset(b)
        or b.issubset(a)
        or (not a.intersection(b) and (mode == "b" or not adjacent_sets(a, b, edges)))
    )


def maximal_cliques(items, edges):
    """Bron--Kerbosch maximal cliques, with stable output."""
    def item_key(z):
        return (len(z), z) if isinstance(z, tuple) else (0, z)

    index = {item: i for i, item in enumerate(items)}
    adjacency = {item: set() for item in items}
    for a, b in combinations(items, 2):
        if edge_key(index[a], index[b]) in edges:
            adjacency[a].add(b)
            adjacency[b].add(a)
    out = []

    def bronk(r, p, x):
        if not p and not x:
            out.append(tuple(sorted(r, key=item_key)))
            return
        pivot_pool = p | x
        pivot = max(pivot_pool, key=lambda z: len(adjacency[z])) if pivot_pool else None
        candidates = p - (adjacency[pivot] if pivot else set())
        for v in sorted(candidates, key=item_key):
            bronk(r | {v}, p & adjacency[v], x & adjacency[v])
            p.remove(v)
            x.add(v)

    bronk(set(), set(items), set())
    return out


def maximal_tubings(vertices, edges, mode):
    full = key_set(vertices)
    proper = [t for t in all_tubes(vertices, edges) if t != full]
    compatible_edges = set()
    for i, j in combinations(range(len(proper)), 2):
        if compatible(proper[i], proper[j], edges, mode):
            compatible_edges.add(edge_key(i, j))
    cliques = maximal_cliques(list(range(len(proper))), compatible_edges)
    largest = max((len(c) for c in cliques), default=0)
    tubings = []
    for clique in cliques:
        if len(clique) == largest:
            tubings.append(tuple(sorted([proper[i] for i in clique] + [full], key=lambda z: (len(z), z))))
    return sorted(set(tubings), key=lambda c: tuple((len(t), t) for t in c))


def make_extended(n, kind):
    if kind == "chain":
        physical = list(range(1, n + 1))
        physical_edges = [edge_key(i, i + 1) for i in range(1, n)]
    else:
        physical = list(range(1, n + 1))
        physical_edges = [edge_key(1, i) for i in range(2, n + 1)]
    gamma_vertices = list(physical)
    gamma_edges = []
    for i, (a, b) in enumerate(physical_edges, start=1):
        y = n + i if kind == "star" else n + i
        gamma_vertices.append(y)
        gamma_edges.extend([edge_key(a, y), edge_key(y, b)])
    return physical, physical_edges, gamma_vertices, gamma_edges


def make_double(gamma_vertices, gamma_edges):
    hat_vertices = list(gamma_vertices)
    hat_edges = []
    aux_by_edge = {}
    for i, (a, b) in enumerate(gamma_edges, start=1):
        aux = 1000 + i
        aux_by_edge[edge_key(a, b)] = aux
        hat_vertices.append(aux)
        hat_edges.extend([edge_key(a, aux), edge_key(aux, b)])
    return hat_vertices, hat_edges, aux_by_edge


def lift(tube, gamma_edges, aux_by_edge):
    t = set(tube)
    for a, b in gamma_edges:
        if a in t and b in t:
            t.add(aux_by_edge[edge_key(a, b)])
    return key_set(t)


def lift_tubing(tubing, gamma_edges, aux_by_edge):
    return tuple(sorted((lift(t, gamma_edges, aux_by_edge) for t in tubing), key=lambda z: (len(z), z)))


def components(vertices, edges):
    remaining = set(vertices)
    out = []
    while remaining:
        start = next(iter(remaining))
        comp = {start}
        todo = [start]
        while todo:
            v = todo.pop()
            for a, b in edges:
                if a == v and b in remaining and b not in comp:
                    comp.add(b); todo.append(b)
                elif b == v and a in remaining and a not in comp:
                    comp.add(a); todo.append(a)
        remaining -= comp
        out.append(key_set(comp))
    return sorted(out)


def component_containing(vertices, edges, target):
    return next((c for c in components(vertices, edges) if target in c), ())


def ordinary_label_map(vertices, edges, kind):
    """Labels follow the manuscript's numbering conventions."""
    if kind == "chain":
        ordered = list(vertices)
        # The graph is a path; recover its endpoint-to-endpoint order.
        deg = {v: sum(v in e for e in edges) for v in vertices}
        start = min(v for v in vertices if deg[v] == 1)
        order = [start]
        previous = None
        while True:
            nxt = [w for e in edges if (e[0] == order[-1] and e[1] != previous) for w in [e[1]]]
            nxt += [w for e in edges if (e[1] == order[-1] and e[0] != previous) for w in [e[0]]]
            nxt = [w for w in nxt if w not in order]
            if not nxt:
                break
            previous = order[-1]
            order.append(nxt[0])
        return {v: str(i + 1) for i, v in enumerate(order)}, order
    return {v: str(v) for v in vertices}, list(vertices)


def tube_vertex_order(tube, order, edges):
    """List each component along its path, or branch by branch if it forks."""
    rank = {v: i for i, v in enumerate(order)}
    adjacency = {v: set() for v in tube}
    for a, b in edges:
        if a in adjacency and b in adjacency:
            adjacency[a].add(b)
            adjacency[b].add(a)
    result, seen = [], set()

    def visit(v):
        seen.add(v)
        result.append(v)
        for w in sorted(adjacency[v], key=rank.__getitem__):
            if w not in seen:
                visit(w)

    for component in sorted(components(tube, edges), key=lambda c: min(rank[v] for v in c)):
        branches = [v for v in component if len(adjacency[v]) > 2]
        endpoints = [v for v in component if len(adjacency[v]) <= 1]
        visit(min(branches or endpoints or component, key=rank.__getitem__))
    return result


def labels_for_graph(vertices, edges, kind, aux_by_edge=None):
    if aux_by_edge is None:
        mapping, order = ordinary_label_map(vertices, edges, kind)
        return mapping, order
    old = [v for v in vertices if v < 1000]
    old_edges = list(aux_by_edge.keys())
    old_map, order = ordinary_label_map(old, old_edges, kind)
    mapping = dict(old_map)
    for (a, b), aux in aux_by_edge.items():
        endpoints = sorted((old_map.get(a, str(a)), old_map.get(b, str(b))), key=lambda z: (len(z), z))
        mapping[aux] = "b_{%s,%s}" % (endpoints[0], endpoints[1])
    return mapping, tube_vertex_order(vertices, order + list(aux_by_edge.values()), edges)


def tube_label(tube, label_map, order, edges):
    return "{" + ", ".join(label_map[v] for v in tube_vertex_order(tube, order, edges)) + "}"


def tubing_label(tubing, frozen, label_map, order, edges):
    frozen = set(frozen)
    mutable = [t for t in tubing if t not in frozen]
    return "{" + ", ".join(tube_label(t, label_map, order, edges) for t in mutable) + "}"


def induced_connected_subsets(vertices, edges):
    return all_tubes(vertices, edges)


def mutation_data(cluster, mutable_tube, vertices, edges):
    cluster = list(cluster)
    a = tuple(mutable_tube)

    def smallest(v):
        containing = [t for t in cluster if v in t]
        return min(containing, key=lambda t: (len(t), t))

    i = next(v for v in vertices if smallest(v) == a)
    parents = [t for t in cluster if set(a).issubset(t) and len(t) > len(a)]
    parent = min(parents, key=lambda t: (len(t), t))
    j = next(v for v in vertices if smallest(v) == parent)
    parent_minus_i = [v for v in parent if v != i]
    replacement = component_containing(parent_minus_i, edges, j)
    new_cluster = tuple(sorted([t for t in cluster if t != a] + [replacement], key=lambda z: (len(z), z)))
    path = shortest_path(i, j, edges)
    R = tuple(v for v in parent if v not in {i, j})
    return {"A": a, "B": replacement, "i": i, "j": j, "parent": parent,
            "path": tuple(path), "R": R, "new": new_cluster}


def shortest_path(start, target, edges):
    todo = [(start, [start])]
    seen = {start}
    while todo:
        v, path = todo.pop(0)
        if v == target:
            return path
        for a, b in edges:
            w = b if a == v else a if b == v else None
            if w is not None and w not in seen:
                seen.add(w); todo.append((w, path + [w]))
    return []


def path_sum_terms(R, i, j, vertices, edges):
    """All simple paths with internal vertices in R, including cyclic graphs."""
    allowed = set(R) | {i, j}
    adjacency = {v: [] for v in allowed}
    for a, b in edges:
        if a in allowed and b in allowed:
            adjacency[a].append(b)
            adjacency[b].append(a)
    paths = []

    def visit(path):
        if path[-1] == j:
            paths.append({"path": tuple(path), "remainder": key_set(set(R) - set(path))})
            return
        for v in adjacency[path[-1]]:
            if v not in path:
                visit(path + [v])

    visit([i])
    return paths


def exchange_terms(m, vertices, edges):
    """Expand the general path-sum identity and cancel component factors.

    A term is (coefficient, ((connected tube, exponent), ...)); negative
    exponents are retained if a denominator does not cancel.
    """
    R, i, j = set(m["R"]), m["i"], m["j"]
    plus_i = component_containing(R | {i}, edges, i)
    plus_j = component_containing(R | {j}, edges, j)
    denominator = Counter(components((R | {i}) - set(plus_i), edges))
    denominator.update(components((R | {j}) - set(plus_j), edges))
    terms = [Counter(components(R | {i, j}, edges) + components(R, edges))]
    forward = path_sum_terms(R, i, j, vertices, edges)
    backward = path_sum_terms(R, j, i, vertices, edges)
    for p in forward:
        for q in backward:
            terms.append(Counter(components(p["remainder"], edges) + components(q["remainder"], edges)))
    combined = Counter()
    for term in terms:
        term.subtract(denominator)
        combined[tuple(sorted((tube, power) for tube, power in term.items() if power))] += 1
    return [(coefficient, factors) for factors, coefficient in combined.items()]


def energy_tex(tube, label_map, order, edges):
    label = tube_label(tube, label_map, order, edges)
    return r"\widehat O_{" + label[1:-1] + "}"


def term_tex(coefficient, factors, label_map, order, edges):
    numerator, denominator = [], []
    if coefficient != 1:
        numerator.append(str(coefficient))
    for tube, power in factors:
        factor = energy_tex(tube, label_map, order, edges)
        if abs(power) != 1:
            factor += "^{" + str(abs(power)) + "}"
        (numerator if power > 0 else denominator).append(factor)
    top = r"\,".join(numerator) or "1"
    return r"\frac{" + top + "}{" + r"\,".join(denominator) + "}" if denominator else top


def polytope_layout(clusters, mutation_edges, dimension):
    n = len(clusters)
    if n == 2:
        points = [(16, 70), (284, 70)]
    elif n == 14:
        # Coordinates and edges copied from the Graphics3DBox stored in
        # anc/demo.nb (the notebook's ClusterPolytope[hat3, cl3, fr3]
        # output).  The browser applies a fixed isometric projection.
        points3d = [
            [0.6792879861757295, 0.36262956213544395, 1.666140474336824],
            [1.2899528074613715, 0., 1.0233549445405354],
            [1.142013953897709, 1.2299488278756696, 2.0486698180021135],
            [0.03649820454487829, 0.6670579568974362, 1.0246290488936116],
            [2.1813723060599237, 0.5555974433706654, 1.0237747382619722],
            [0.6786782557447335, 0.36284454303322633, 0.38222525169783816],
            [2.1247907784510867, 1.2646846751940368, 1.6657715580834054],
            [0.6205036849439528, 2.0642370398614966, 1.666573260127146],
            [0., 1.716030765781794, 1.024967332958668],
            [2.1237191309801315, 1.264897888217796, 0.3819855435331003],
            [1.140527977100949, 1.231084887812772, 0.],
            [2.1316915327961024, 1.975621865218984, 1.0236599406976898],
            [1.2046671031023695, 2.4691628244587642, 1.0242469343219929],
            [0.6192048672581386, 2.064663064847994, 0.38253537466438925],
        ]
        demo_edges = [[1, 2], [1, 3], [1, 4], [2, 5], [2, 6],
                      [3, 7], [3, 8], [4, 6], [4, 9], [5, 7],
                      [5, 10], [6, 11], [7, 12], [8, 9], [8, 13],
                      [9, 14], [10, 11], [10, 12], [11, 14], [12, 13],
                      [13, 14]]
        return {"width": 370, "height": 340, "points3d": points3d,
                "edges": demo_edges, "caption": "3D graph-associahedral face from anc/demo.nb",
                "source": "anc/demo.nb"}
    else:
        # Concentric rings give a stable overview for the five-dimensional
        # selected face without pretending it is a literal planar polytope.
        import math
        points = []
        for i in range(n):
            ring = 0 if i < min(12, n) else 1
            count = min(12, n) if ring == 0 else n - min(12, n)
            idx = i if ring == 0 else i - min(12, n)
            radius = 105 if ring == 0 else 172
            center = (185, 170)
            angle = 2 * math.pi * idx / max(count, 1) - math.pi / 2
            points.append((round(center[0] + radius * math.cos(angle), 2),
                           round(center[1] + radius * math.sin(angle), 2)))
    return {"width": 370, "height": 340 if n != 2 else 140,
            "points": [{"id": i + 1, "x": x, "y": y} for i, (x, y) in enumerate(points)],
            "edges": [[a + 1, b + 1] for a, b in mutation_edges],
            "caption": "mutation 1-skeleton of the selected face" if dimension > 3 else "graph-associahedral face"}


def graph_payload(n, kind, title, description):
    physical, physical_edges, gamma_vertices, gamma_edges = make_extended(n, kind)
    hat_vertices, hat_edges, aux_by_edge = make_double(gamma_vertices, gamma_edges)
    gamma_tubings = maximal_tubings(gamma_vertices, gamma_edges, "b")
    clusters = sorted({lift_tubing(t, gamma_edges, aux_by_edge) for t in gamma_tubings}, key=lambda c: tuple((len(t), t) for t in c))
    gamma_label, gamma_order = labels_for_graph(gamma_vertices, gamma_edges, kind)
    hat_label, hat_order = labels_for_graph(hat_vertices, hat_edges, kind, aux_by_edge)
    physical_label, physical_order = labels_for_graph(physical, physical_edges, kind)
    frozen = tuple(sorted([key_set([v]) for v in gamma_vertices] + [key_set(hat_vertices)], key=lambda t: (len(t), t)))
    mutable_by_cluster = [[t for t in c if t not in frozen] for c in clusters]
    mutable_tubes = sorted({t for c in mutable_by_cluster for t in c}, key=lambda t: (len(t), t))
    index_by_cluster = {c: i + 1 for i, c in enumerate(clusters)}
    mutation_edges = set()
    rules = []
    for cluster in clusters:
        ci = index_by_cluster[cluster]
        for a in mutable_by_cluster[index_by_cluster[cluster] - 1]:
            m = mutation_data(cluster, a, hat_vertices, hat_edges)
            ni = index_by_cluster.get(m["new"])
            if ni is None:
                continue
            pair = tuple(sorted((ci - 1, ni - 1)))
            mutation_edges.add(pair)
            # R⊕/⊖ component sets and the path data in the general formula.
            R = set(m["R"])
            plus_i = component_containing(list(R | {m["i"]}), hat_edges, m["i"])
            plus_j = component_containing(list(R | {m["j"]}), hat_edges, m["j"])
            minus_i = tuple(sorted((R | {m["i"]}) - set(plus_i)))
            minus_j = tuple(sorted((R | {m["j"]}) - set(plus_j)))
            terms = exchange_terms(m, hat_vertices, hat_edges)
            lhs = energy_tex(m["A"], hat_label, hat_order, hat_edges) + r"\," + energy_tex(m["B"], hat_label, hat_order, hat_edges)
            rhs = [term_tex(c, factors, hat_label, hat_order, hat_edges) for c, factors in terms]
            rules.append({
                "cluster": ci, "target": ni,
                "A": tube_label(m["A"], hat_label, hat_order, hat_edges),
                "B": tube_label(m["B"], hat_label, hat_order, hat_edges),
                "i": hat_label[m["i"]], "j": hat_label[m["j"]],
                "parent": tube_label(m["parent"], hat_label, hat_order, hat_edges),
                "path": [hat_label[v] for v in m["path"]],
                "internalPath": tube_label(m["path"][1:-1], hat_label, hat_order, hat_edges),
                "intersection": tube_label(set(m["A"]) & set(m["B"]), hat_label, hat_order, hat_edges),
                "exclusiveT": tube_label(set(m["A"]) - set(m["B"]) - {m["i"]}, hat_label, hat_order, hat_edges),
                "exclusiveTPrime": tube_label(set(m["B"]) - set(m["A"]) - {m["j"]}, hat_label, hat_order, hat_edges),
                "offPath": tube_label((set(m["A"]) & set(m["B"])) - set(m["path"]), hat_label, hat_order, hat_edges),
                "R": tube_label(m["R"], hat_label, hat_order, hat_edges),
                "RplusI": tube_label(plus_i, hat_label, hat_order, hat_edges),
                "RplusJ": tube_label(plus_j, hat_label, hat_order, hat_edges),
                "RminusI": tube_label(minus_i, hat_label, hat_order, hat_edges),
                "RminusJ": tube_label(minus_j, hat_label, hat_order, hat_edges),
                "rhs": [{"coefficient": c, "factors": [
                    {"tube": tube_label(tube, hat_label, hat_order, hat_edges), "power": power}
                    for tube, power in factors]} for c, factors in terms],
                "relation": lhs + "=" + "+".join(rhs),
                "displayRelation": r"\begin{aligned}&" + lhs + r"\\&\quad=" +
                    r"\\&\qquad+".join(rhs) + r"\end{aligned}",
            })
    mutation_edges = sorted(mutation_edges)
    # Count the face f-vector from compatible subsets of mutable tubes.
    d = len(mutable_by_cluster[0])
    f = []
    for j in range(d):
        size = d - j
        count = 0
        for subset in combinations(mutable_tubes, size):
            if all(compatible(a, b, hat_edges, "u") for a, b in combinations(subset, 2)):
                # Only tubes in the selected face are counted; every compatible
                # selected subset extends to a lifted maximal b-tubing here.
                count += 1
        f.append(count)
    def graph_obj(vertices, edges, label_map, node_kind):
        nodes = []
        for v in vertices:
            if node_kind == "physical":
                role = "physical"
            elif node_kind == "extended":
                role = "physical" if v <= n else "inserted"
            else:
                role = "auxiliary" if v >= 1000 else ("physical" if v <= n else "inserted")
            nodes.append({"id": v, "label": label_map[v], "role": role})
        return {"nodes": nodes, "edges": [[a, b] for a, b in edges]}

    clusters_json = []
    for i, c in enumerate(clusters, start=1):
        clusters_json.append({"index": i, "label": tubing_label(c, frozen, hat_label, hat_order, hat_edges),
                              "tubes": [tube_label(t, hat_label, hat_order, hat_edges) for t in c if t not in frozen]})
    f_vector = f
    return {
        "id": f"{kind}-{n}", "title": title, "description": description,
        "dimension": d, "clusterCount": len(clusters), "fVector": f_vector,
        "frozen": [tube_label(t, hat_label, hat_order, hat_edges) for t in frozen],
        "initialCluster": tubing_label(clusters[0], frozen, hat_label, hat_order, hat_edges),
        "graphs": {
            "physical": graph_obj(physical, physical_edges, physical_label, "physical"),
            "extended": graph_obj(gamma_vertices, gamma_edges, gamma_label, "extended"),
            "double": graph_obj(hat_vertices, hat_edges, hat_label, "double"),
        },
        "clusters": clusters_json,
        "mutationRules": rules,
        "polytope": polytope_layout(clusters, mutation_edges, d),
    }


def main():
    payload = {
        "generatedFrom": "LP algebra/website/archive/20261003_legacy_anc/anc/LP_algebra.m",
        "generalFormula": r"O_{R\oplus i}O_{R\oplus j}=\frac{O_{R\cup\{i,j\}}O_R+P_R^{i,j}P_R^{j,i}}{O_{R\ominus i}O_{R\ominus j}}",
        "examples": [
            graph_payload(2, "chain", "Two-site chain", "The selected face is an interval: one mutable tube and two clusters."),
            graph_payload(3, "chain", "Three-site chain", r"The selected face is the three-dimensional \(A_3\) associahedron with fourteen clusters."),
            graph_payload(4, "star", "Four-site star", "The selected face has dimension five. The 222 clusters are the lifted maximal b-tubings of the extended star."),
        ],
    }
    target = Path(__file__).with_name("data.js")
    target.write_text("window.LP_DATA = " + json.dumps(payload, separators=(",", ":"), ensure_ascii=False) + ";\n", encoding="utf-8")
    print(f"wrote {target} ({target.stat().st_size} bytes)")
    for example in payload["examples"]:
        print(example["id"], "clusters=", example["clusterCount"], "dimension=", example["dimension"], "f=", example["fVector"], "rules=", len(example["mutationRules"]))


if __name__ == "__main__":
    main()
