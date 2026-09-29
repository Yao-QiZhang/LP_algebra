# Graph LP explorer

Static interactive ancillary page for the graph LP-algebra construction. It
shows the general path-sum exchange identity, the physical/extended/double
extended graphs, the selected graph-associahedral faces, their f-vectors, and
the mutation data for the two-site chain, three-site chain, and four-site star.

## Local preview

Open `index.html` in a browser, or serve this directory with any static HTTP
server. The page has no build step and uses MathJax from its CDN for the one
displayed formula.

## Regenerating the data

`generate_data.py` is a dependency-free Python port of the combinatorial
definitions in `anc/LP_algebra.m`. Run:

```bash
python3 generate_data.py
```

This rewrites `data.js`. The generated counts are:

| example | selected-face dimension | clusters | f-vector |
| --- | ---: | ---: | --- |
| two-site chain | 1 | 2 | `(2)` |
| three-site chain | 3 | 14 | `(14, 21, 9)` |
| four-site star | 5 | 222 | `(222, 555, 496, 189, 28)` |

The ancillary Mathematica package and notebook used as the source are kept in
`anc/` for reference. The web page intentionally does not perform an
`E`-to-`V` kinematic substitution.
