# Graph LP explorer

Interactive companion to *Laurent Phenomenon Algebras for Cosmology: Tree Graphs*.

## Open the explorer

[Download the offline explorer](./Graph-LP-Explorer.zip?raw=true)

Extract the ZIP and open `index.html` in a desktop browser. If you received it by email or through a shared drive, download it first and open the extracted file in your browser. The HTML includes the example data, formula fonts, and graph editor. It works offline and requires no installation.

## Explore the examples

Select **Explore examples** to start with the two-site chain. Use the buttons above the graph to switch examples. Each example shows the physical graph, its extended and double extended graphs, and the face obtained by freezing the root and all XY singlets.

| Physical graph | Clusters | Directed mutations |
| --- | ---: | ---: |
| Two-site chain | 2 | 2 |
| Three-site chain | 14 | 42 |
| Four-site star | 222 | 1,110 |

**Graph associahedron** shows the vertices and edges of the selected face. **Mutation rules** lists each exchange in both directions. Enter a cluster label such as `C1` or a tube label in the filter to find a relation. **Cluster labels** lists the mutable tubes in each cluster. For longer tables, **Show more clusters** appends up to 60 rows per click. Frozen tubes are listed under **Initial seed**.

## Draw a graph

Choose **Draw your own graph**. Click empty space to add vertices, then click two distinct vertices to join them. Select the same pair again to add a parallel edge. **Generate** computes the clusters and exchanges for the connected graph you drew. Use **Cancel** to stop a long calculation.

For a quick check, draw two vertices and join them twice. The resulting graph has 20 clusters and 60 directed mutations.

MathJax 3.2.2 and its TeX fonts are included in `index.html`, together with their licence notices.
