# Graph LP explorer

Interactive companion to *Laurent Phenomenon Algebras for Cosmology*.

## Open the explorer

Download the HTML and open the saved file in a browser. On GitHub, open the file and choose **Download raw file**. The standalone edition includes the example data, editor, MathJax 3.2.2, and its TeX fonts and licence notices. It works offline. [Open the explorer](./index.html)

## General LP algebra

Open **[General LP algebra](./index.html#general-lp)** in the top navigation. The page starts with the seed from [Example 2.5](https://arxiv.org/pdf/1206.2611v3#page=5) of Lam and Pylyavskyy. Click **Mutate c** to reproduce [Example 2.10](https://arxiv.org/pdf/1206.2611v3#page=6). **Mutation details** expands the substitution, cancellation and normalization. Click an earlier step to revisit it or try a different direction.

Enter one variable and its exchange polynomial per row, then click **Apply seed**. Use integer coefficients, parentheses, `+`, `-`, `*` and `^`. Additional symbols such as `A_1` are polynomial parameters. The calculator assumes irreducible input and checks common errors. Large expansions have a computation limit.

Use a lock to freeze or unfreeze a variable. A frozen row with its polynomial keeps the full seed for normalization. A frozen row with an empty polynomial defines an invertible coefficient. To follow [Example 3.6](https://arxiv.org/pdf/1206.2611v3#page=11), enter `b+1`, `a+c`, `b+1` for **a**, **b**, **c**, freeze **c** and apply. Mutate **a → b → d → e → f** to return to the starting cluster.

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
