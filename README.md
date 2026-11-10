# Graph LP explorer

Static interactive ancillary page for the graph LP-algebra construction. It
shows the general path-sum exchange identity, the physical/extended/double
extended graphs, the selected graph-associahedral faces, their f-vectors, and
the mutation data for the two-site chain, three-site chain, and four-site star.

The title and notation follow *Laurent Phenomenon Algebras for Cosmology: Tree Graphs*. The Mathematica package and example notebook are intended for the paper’s arXiv ancillary files.
The physical graph is `G`, its extended graph is `\widetilde G`, and its double
extended graph is `\widehat G`. General LP variables are `O_T`. Tubes on the
double extended graph carry variables `\widehat O_{\widehat T}`. The vertex
associated with a tube is written `\phi_\tau(T)`, and `\operatorname{Conn}(S)`
denotes the set of connected components of `S`. The examples use compact
subscripts such as `\widehat O_{1b_{12}2}` and show the common off-path factor squared.
The general path-sum formula remains available for graphs with cycles.

## Local preview

Open `index.html` in a browser, or serve this directory with any static HTTP
server. The page has no build step and uses MathJax 3.2.2 from its CDN for
formulas, cluster labels, and the explicit mutation relations. An internet
connection is needed to load MathJax.

## Regenerating the data

To regenerate the browser dataset using Python’s standard library, run

```bash
python3 generate_data.py
```

This rewrites `data.js`. The generated counts are:

| example | selected-face dimension | clusters | f-vector |
| --- | ---: | ---: | --- |
| two-site chain | 1 | 2 | `(2)` |
| three-site chain | 3 | 14 | `(14, 21, 9)` |
| four-site star | 5 | 222 | `(222, 555, 496, 189, 28)` |

The mutation panels contain 2, 42, and 1110 directed exchanges respectively,
including reverse directions. Each relation is generated from the general
path-sum identity: disconnected sets become products of connected-component
variables, common factors are cancelled, and repeated factors are shown as
powers. Frozen variables are retained. The star panel initially shows 60
relations; **Show more** makes every remaining relation accessible. Cluster
labels and the polytopes remain collapsed until selected.

Check the generated data with:

```bash
python3 check_data.py
```

This checks every replacement and inverse mutation, the expected counts,
and every displayed exchange, including the equivalent tree remainder formula,
using two exact integer principal-minor assignments. These are finite regression
checks, not an all-graph proof.
A four-cycle test also checks that the path sum retains both admissible
paths and their cross term; it is not added to the website examples.
