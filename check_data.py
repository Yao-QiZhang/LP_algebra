#!/usr/bin/env python3
"""Check every displayed exchange using exact integer principal minors.

These two diagonal assignments are finite regression checks, not a proof of
the general graph-LP identity. No O-to-H substitution is involved.
"""
import json
import re
from fractions import Fraction
from functools import lru_cache
from pathlib import Path

from generate_data import exchange_terms, path_sum_terms


def ordered_vertices(label):
    return re.findall(r"b_\{\d+,\d+\}|\d+", label)


def vertices(label):
    return frozenset(ordered_vertices(label))


def check_label_order(example, edges):
    labels = set(example["frozen"])
    for cluster in example["clusters"]:
        labels.update(cluster["tubes"])
        assert cluster["label"] == "{" + ", ".join(cluster["tubes"]) + "}"
    assert example["initialCluster"] == example["clusters"][0]["label"]
    for rule in example["mutationRules"]:
        labels.update(rule[k] for k in ("A", "B", "parent", "R", "RplusI", "RplusJ", "RminusI", "RminusJ",
                                      "internalPath", "intersection", "exclusiveT", "exclusiveTPrime", "offPath"))
        labels.update(f["tube"] for t in rule["rhs"] for f in t["factors"])
    for label in labels:
        sequence = ordered_vertices(label)
        assert len(sequence) == len(set(sequence)), label
        adjacency = {v: {w for w in sequence if frozenset((v, w)) in edges} for v in sequence}
        remaining = set(sequence)
        while remaining:
            component, todo = set(), [next(iter(remaining))]
            while todo:
                v = todo.pop()
                if v not in component:
                    component.add(v)
                    todo.extend(adjacency[v] - component)
            remaining -= component
            positions = [i for i, v in enumerate(sequence) if v in component]
            assert positions == list(range(positions[0], positions[-1] + 1)), label
            if all(len(adjacency[v]) <= 2 for v in component):
                path = sequence[positions[0]:positions[-1] + 1]
                assert all(frozenset((a, b)) in edges for a, b in zip(path, path[1:])), label
    if example["id"] == "chain-2":
        assert example["initialCluster"] == "{{1, b_{1,2}, 2}}"
        assert {c["label"] for c in example["clusters"]} == {
            "{{1, b_{1,2}, 2}}", "{{2, b_{2,3}, 3}}"}
    print(f"PASS {example['id']}: {len(labels)} distinct vertex-set labels, component and path ordering")


def determinant(matrix):
    """Fraction-free elimination; test matrices are positive definite."""
    a = [row[:] for row in matrix]
    previous = 1
    for k in range(len(a) - 1):
        pivot = a[k][k]
        assert pivot != 0
        for i in range(k + 1, len(a)):
            for j in range(k + 1, len(a)):
                numerator = a[i][j] * pivot - a[i][k] * a[k][j]
                assert numerator % previous == 0
                a[i][j] = numerator // previous
        previous = pivot
    return a[-1][-1] if a else 1


def check_example(example):
    graph = example["graphs"]["double"]
    names = {v["id"]: v["label"] for v in graph["nodes"]}
    edges = {frozenset((names[a], names[b])) for a, b in graph["edges"]}
    check_label_order(example, edges)
    frozen = {vertices(t) for t in example["frozen"]}
    clusters = {c["index"]: {vertices(t) for t in c["tubes"]} | frozen
                for c in example["clusters"]}
    pairs = {(r["cluster"], r["target"]) for r in example["mutationRules"]}
    assert len(pairs) == example["dimension"] * example["clusterCount"]
    assert all((b, a) in pairs for a, b in pairs)
    assert len(pairs) // 2 == (1 if example["dimension"] == 1 else example["fVector"][1])
    for assignment in (0, 1):
        diagonal = {name: 20 + (i + 1) * (3 if assignment else 2)
                    for i, name in enumerate(sorted(names.values(), reverse=bool(assignment)))}

        @lru_cache(None)
        def energy(tube):
            assert tube.issubset(diagonal), tube
            order = sorted(tube)
            return determinant([[diagonal[a] if a == b else
                                 (-1 if frozenset((a, b)) in edges else 0)
                                 for b in order] for a in order])

        for rule in example["mutationRules"]:
            A, B = vertices(rule["A"]), vertices(rule["B"])
            path = frozenset(rule["path"][1:-1])
            assert vertices(rule["internalPath"]) == path <= A & B
            assert vertices(rule["intersection"]) == A & B
            assert vertices(rule["exclusiveT"]) == A - B - {rule["i"]}
            assert vertices(rule["exclusiveTPrime"]) == B - A - {rule["j"]}
            assert vertices(rule["offPath"]) == (A & B) - path
            assert r"\widehat O_" in rule["relation"] and "E_" not in rule["relation"]
            source, target = clusters[rule["cluster"]], clusters[rule["target"]]
            assert source - target == {A} and target - source == {B}
            assert all(f["power"] > 0 for t in rule["rhs"] for f in t["factors"])
            rhs = Fraction(0)
            for term in rule["rhs"]:
                value = Fraction(term["coefficient"])
                for factor in term["factors"]:
                    value *= Fraction(energy(vertices(factor["tube"]))) ** factor["power"]
                rhs += value
            assert energy(A) * energy(B) == rhs, (example["id"], rule)
            tree_rhs = energy(A | B) * energy(A & B) + (
                energy(vertices(rule["exclusiveT"])) * energy(vertices(rule["exclusiveTPrime"])) *
                energy(vertices(rule["offPath"])) ** 2)
            assert tree_rhs == rhs, (example["id"], "tree decomposition", rule)
    print(f"PASS {example['id']}: {len(clusters)} clusters, {len(pairs)} explicit exchanges, two exact assignments")


def main():
    source = Path(__file__).with_name("data.js").read_text()
    data = json.loads(source.removeprefix("window.LP_DATA = ").rstrip(";\n"))
    expected = [(2, [2]), (14, [14, 21, 9]), (222, [222, 555, 496, 189, 28])]
    assert [(e["clusterCount"], e["fVector"]) for e in data["examples"]] == expected
    for example in data["examples"]:
        check_example(example)
    # Cyclic regression stays outside the three-example demo.
    edges = [(1, 2), (2, 3), (3, 4), (4, 1)]
    paths = path_sum_terms({2, 4}, 1, 3, [1, 2, 3, 4], edges)
    assert {p["path"] for p in paths} == {(1, 2, 3), (1, 4, 3)}
    assert path_sum_terms(set(), 1, 3, [1, 2, 3, 4], edges) == []
    terms = dict((factors, c) for c, factors in exchange_terms(
        {"R": (2, 4), "i": 1, "j": 3}, [1, 2, 3, 4], edges))
    assert terms[((2,), 1), ((4,), 1)] == 2
    assert terms[(((2,), 2),)] == terms[(((4,), 2),)] == 1
    print("PASS cyclic path sum: both paths and the cross-term multiplicity are retained")


if __name__ == "__main__":
    main()
