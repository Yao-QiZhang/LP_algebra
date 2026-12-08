# Graph LP explorer

Interactive companion to *Laurent Phenomenon Algebras for Cosmology*.

## Open the explorer

Download the HTML and open the saved file in a browser. On GitHub, open the file and choose **Download raw file**. The standalone edition includes the example data, editor, MathJax 3.2.2, and its TeX fonts and licence notices. It works offline. [Open the explorer](./index.html)

## Explore the examples

**Explore examples** starts with the two-site chain. The buttons above the diagrams switch between four examples. For each physical graph, compare the original graph with its two successive edge subdivisions. Solid dots mark physical sites, crosses mark propagators, and open circles mark the auxiliary vertices.

| Physical graph | Face dimension | Clusters | Directed mutations |
| --- | ---: | ---: | ---: |
| Two-site chain | 1 | 2 | 2 |
| Three-site chain | 3 | 14 | 42 |
| Four-site star | 5 | 222 | 1,110 |
| Two-site bubble | 3 | 20 | 60 |

**Initial seed** lists the frozen root and XY singlets. **Graph associahedron** shows the edges and vertices of the face selected by these singlets. **Cluster labels** lists the mutable tubes in each cluster. **Show more clusters** adds up to 60 rows per click.

**Mutation rules** lists each flip in both directions. Filter by cluster (for example, `C1`) or by tube, then expand a row to see the exchanged tubes and paths.

In **2-site bubble**, the two parallel propagators are labelled separately. The extended graph is a four-cycle and so is its line graph. Their graph associahedron is the three-dimensional cyclohedron shown at the top of the page. Expand a mutation to see the one admissible path for an acyclic union or both paths when the union closes the cycle.

## Draw a graph

Choose **Draw your own graph**. Click empty space to add a vertex, then click two distinct vertices to join them. Join the same pair again to add a parallel propagator. **Generate** enumerates clusters and exchanges on your device. **Cancel** interrupts a long calculation. Drawing two vertices and joining them twice reproduces the bubble preset.
