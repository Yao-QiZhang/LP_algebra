(* ::Package:: *)

(*
   LP_algebra.m
   A small, self-contained implementation of the graph LP/tubing data used
   in the accompanying demo notebook.  The package is combinatorial: it does
   not assign the LP variables to physical V-variables.
*)

BeginPackage["LPAlgebra`"];

PhysicalGraph::usage = "PhysicalGraph[n, type] returns the n-site physical graph. type is \"Chain\" or \"Star\".";
ExtendedGraph::usage = "ExtendedGraph[g] subdivides every edge of g once.";
DoubleExtendedGraph::usage = "DoubleExtendedGraph[gamma] subdivides every edge of gamma once.";
InitialExchangePolynomials::usage = "InitialExchangePolynomials[g] gives the linear graph-LP initial exchange polynomials a_i+Sum[x_j].";
InitialSeed::usage = "InitialSeed[g] returns the initial graph-LP variables and exchange polynomials.";
a::usage = "a[v] is the public coefficient symbol used in an initial exchange polynomial.";
x::usage = "x[v] is the public initial cluster-variable symbol.";
EVar::usage = "EVar[tube] is an inert public symbol for a graph-LP variable.";
b::usage = "b is the public symbol used to display auxiliary double-extension vertices.";
Tubes::usage = "Tubes[g] lists all nonempty connected vertex sets of g.";
TubeCompatibleQ::usage = "TubeCompatibleQ[g, a, b, mode] tests b- or u-compatibility.";
MaximalBTubings::usage = "MaximalBTubings[g] lists maximal b-tubings, including the full tube.";
MaximalUTubings::usage = "MaximalUTubings[g] lists maximal u-tubings, including the full tube.";
OrdinaryLift::usage = "OrdinaryLift[gamma, tube] gives the ordinary lift of a tube of gamma.";
LiftTubing::usage = "LiftTubing[gamma, tubing] lifts a tubing on gamma to the double extension.";
FrozenTubes::usage = "FrozenTubes[gamma] gives the old singleton tubes and the full double-extension tube.";
InitialCluster::usage = "InitialCluster[gamma] selects a deterministic lifted maximal b-tubing.";
MutateCluster::usage = "MutateCluster[k, cluster, tube] returns mutation data for one mutable tube.";
MutationNeighbors::usage = "MutationNeighbors[k, cluster, frozen] lists all allowed neighboring clusters and rules.";
ClusterOrbit::usage = "ClusterOrbit[k, initial, frozen] generates all clusters reachable by allowed mutations.";
MutationGraph::usage = "MutationGraph[k, clusters, frozen] returns the 1-skeleton graph of the cluster polytope.";
MutationRule::usage = "MutationRule[k, cluster, tube] returns the graph LP exchange relation for that mutation, including path sums on graphs with cycles.";
oplus::usage = "oplus[g, R, v] returns the connected component containing v in the induced subgraph on R joined with v.";
ominus::usage = "ominus[g, R, v] returns the remaining vertices of R joined with v after removing oplus[g, R, v].";
Pfrompath::usage = "Pfrompath[g, R, i, j] returns the graph-LP path sum over simple i-to-j paths whose internal vertices lie in R.";
MutationRows::usage = "MutationRows[clusters, frozen, graph] returns one row for each cluster, with its mutable tubing and all associated mutation rules.";
GraphDiagram::usage = "GraphDiagram[g] draws a graph with the manuscript's vertex labels.";
ClusterLabel::usage = "ClusterLabel[cluster, frozen, graph] gives the mutable lifted tubing label, with frozen tubes omitted.";
ClusterTable::usage = "ClusterTable[clusters, frozen, graph] returns the mutable lifted tubing labels.";
ClusterPolytope::usage = "ClusterPolytope[k, clusters, frozen] draws an unlabelled cluster mutation graph; 3-site chains are shown in 3D.";
TubeString::usage = "TubeString[tube] gives a compact printable tube label.";

Begin["`Private`"];

ClearAll[edgePairs, edgePosition, auxiliaryVertex, graphVertices, canonicalTube,
  canonicalCollection, fullTube, inducedConnectedQ, edgeBetweenQ, adjacency,
  maximalCliques, componentContaining, tubeProduct, mutationData, graphLabel,
  vertexStyle, selectedClusterSortKey, pathOrder, displayVertexMap,
  displayVertexLabel, displayTubeData, displayVertexOrder,
  tubingLabel, labelGraph, pathSumTerm, mutableTubes];

graphVertices[g_Graph] := Sort[VertexList[g]];
edgePairs[g_Graph] := Sort /@ (List @@@ EdgeList[g]);
edgePosition[g_Graph, pair_List] := First @ FirstPosition[edgePairs[g], Sort[pair]];
auxiliaryVertex[g_Graph, pair_List] := 1000 + edgePosition[g, pair];
canonicalTube[s_List] := Sort[DeleteDuplicates[s]];
canonicalCollection[c_List] := SortBy[canonicalTube /@ DeleteDuplicates[c], {Length[#], ToString[#, InputForm]} &];
fullTube[g_Graph] := graphVertices[g];

PhysicalGraph[n_Integer?Positive, type_:"Chain"] := Module[{edges},
  edges = Switch[type,
    "Chain", UndirectedEdge @@@ Partition[Range[n], 2, 1],
    "Star", If[n < 2, {}, UndirectedEdge[1, #] & /@ Range[2, n]],
    _, Message[PhysicalGraph::type, type]; Return[$Failed]
  ];
  labelGraph[Graph[Range[n], edges]]
];
PhysicalGraph::type = "Unknown graph type `1`; use \"Chain\" or \"Star\".";

ExtendedGraph[g_Graph] := Module[{v = graphVertices[g], e = edgePairs[g], y, edges},
  y = 100 + Range[Length[e]];
  edges = Flatten[MapThread[{#1 <-> #2, #2 <-> #3} &, {e[[All, 1]], y, e[[All, 2]]}]];
  labelGraph[Graph[Join[v, y], edges]]
];

DoubleExtendedGraph[gamma_Graph] := Module[{v = graphVertices[gamma], e = edgePairs[gamma], b, edges},
  b = 1000 + Range[Length[e]];
  edges = Flatten[MapThread[{#1 <-> #2, #2 <-> #3} &, {e[[All, 1]], b, e[[All, 2]]}]];
  labelGraph[Graph[Join[v, b], edges]]
];

InitialExchangePolynomials[g_Graph] := AssociationThread[
  graphVertices[g],
  (a[#] + Total[x /@ AdjacencyList[g, #]]) & /@ graphVertices[g]
];

InitialSeed[g_Graph] := <|
  "Variables" -> AssociationThread[graphVertices[g], x /@ graphVertices[g]],
  "ExchangePolynomials" -> InitialExchangePolynomials[g]
|>;

inducedConnectedQ[g_Graph, s_List] := Length[s] > 0 && (Length[s] == 1 || ConnectedGraphQ[Subgraph[g, s]]);
edgeBetweenQ[g_Graph, a_List, b_List] := AnyTrue[edgePairs[g], Function[e,
  (MemberQ[a, e[[1]]] && MemberQ[b, e[[2]]]) ||
  (MemberQ[a, e[[2]]] && MemberQ[b, e[[1]]])]];

Tubes[g_Graph] := SortBy[
  Select[Subsets[graphVertices[g]], inducedConnectedQ[g, #] &],
  {Length[#], ToString[#, InputForm]} &
];

TubeCompatibleQ[g_Graph, a_List, b_List, mode_:"u"] := Module[{aa = canonicalTube[a], bb = canonicalTube[b]},
  aa === bb || SubsetQ[aa, bb] || SubsetQ[bb, aa] ||
  (Intersection[aa, bb] === {} && (mode === "b" || !edgeBetweenQ[g, aa, bb]))
];

maximalCliques[g_Graph] := Module[{m = Length[VertexList[g]], adj, out = {}, bk},
  adj[i_] := AdjacencyList[g, i];
  bk[r_, p_, xx_] := Module[{u, cand, pp = p, qq},
    If[pp === {} && xx === {}, AppendTo[out, r]; Return[]];
    u = If[pp === {}, None, First[pp]];
    cand = If[u === None, pp, Complement[pp, adj[u]]];
    Do[
      qq = Select[pp, MemberQ[adj[v], #] &];
      bk[Append[r, v], qq, Select[xx, MemberQ[adj[v], #] &]];
      pp = DeleteCases[pp, v]; xx = Append[xx, v],
      {v, cand}]
  ];
  If[m > 0, bk[{}, Range[m], {}]];
  DeleteDuplicates[out]
];

MaximalCompatibleTubings[g_Graph, mode_:"u"] := Quiet[Module[{proper, cg, pairs, cliques, f = fullTube[g]},
  proper = DeleteCases[Tubes[g], f];
  pairs = Select[Subsets[Range[Length[proper]], {2}],
    TubeCompatibleQ[g, proper[[#[[1]]]], proper[[#[[2]]]], mode] &];
  cg = Graph[Range[Length[proper]], UndirectedEdge @@@ pairs];
  cliques = maximalCliques[cg];
  (* The tubing complex is pure in the examples below.  Filtering to the
     largest maximal compatible collections also protects against accidental
     lower-dimensional cliques in a numerical clique enumeration. *)
  cliques = Select[cliques, Length[#] == Max[Length /@ cliques] &];
  SortBy[(Append[proper[[#]], f] & /@ cliques), {Length[#], ToString[#, InputForm]} &]
], Set::shape];

MaximalBTubings[g_Graph] := MaximalCompatibleTubings[g, "b"];
MaximalUTubings[g_Graph] := MaximalCompatibleTubings[g, "u"];

OrdinaryLift[gamma_Graph, tube_List] := Module[{t = canonicalTube[tube], e = edgePairs[gamma]},
  Sort[Join[t, auxiliaryVertex[gamma, #] & /@ Select[e, SubsetQ[t, #] &]]]
];

LiftTubing[gamma_Graph, tubing_List] := canonicalCollection[OrdinaryLift[gamma, #] & /@ tubing];

FrozenTubes[gamma_Graph] := Module[{hat = DoubleExtendedGraph[gamma]},
  canonicalCollection[Join[List /@ graphVertices[gamma], {fullTube[hat]}]]
];

InitialCluster[gamma_Graph] := First @ SortBy[LiftTubing[gamma, #] & /@ MaximalBTubings[gamma], ToString[#, InputForm] &];

componentContaining[g_Graph, s_List, v_] := SelectFirst[ConnectedComponents[Subgraph[g, s]], MemberQ[#, v] &];

mutationData[k_Graph, cluster_List, tube_List] := Module[
  {c = canonicalCollection[cluster], a = canonicalTube[tube], verts, smallest, i, parent, j, b},
  verts = graphVertices[k];
  smallest[v_] := First @ SortBy[Select[c, MemberQ[#, v] &], {Length[#], ToString[#, InputForm]} &];
  i = First @ Select[verts, smallest[#] === a &];
  parent = First @ SortBy[Select[c, SubsetQ[#, a] && Length[#] > Length[a] &], {Length[#], ToString[#, InputForm]} &];
  j = First @ Select[verts, smallest[#] === parent &];
  b = componentContaining[k, DeleteCases[parent, i], j];
  <|"Tube" -> a, "MutationVertex" -> i, "ParentVertex" -> j,
    "ParentTube" -> parent, "Replacement" -> canonicalTube[b],
    "Cluster" -> c,
    "NewCluster" -> canonicalCollection[Join[DeleteCases[c, a], {b}]]|>
];

MutateCluster[k_Graph, cluster_List, tube_List] := mutationData[k, cluster, tube];

MutationNeighbors[k_Graph, cluster_List, frozen_:{}] := Module[{c = canonicalCollection[cluster], ff = canonicalCollection[frozen], muts},
  muts = mutationData[k, c, #] & /@ Select[c, !MemberQ[ff, #] && # =!= fullTube[k] &];
  Select[muts, CompatibleCollectionQ[k, #"NewCluster", "u"] &]
];

CompatibleCollectionQ[g_Graph, c_List, mode_:"u"] := And @@ (TubeCompatibleQ[g, #[[1]], #[[2]], mode] & /@ Subsets[c, {2}]);

ClusterOrbit[k_Graph, initial_List, frozen_:{}] := Module[{seen = <||>, queue = {canonicalCollection[initial]}, out = {}, key, c, m, n},
  key[z_] := ToString[canonicalCollection[z], InputForm];
  seen[key[First[queue]]] = True;
  While[queue =!= {}, c = First[queue]; queue = Rest[queue]; AppendTo[out, c];
    Do[n = m["NewCluster"]; If[!KeyExistsQ[seen, key[n]], seen[key[n]] = True; AppendTo[queue, n]],
      {m, MutationNeighbors[k, c, frozen]}]
  ];
  out
];

(* Display labels follow the manuscript.  The internal IDs 100+i and
   1000+i are implementation details; path graphs are relabelled in their
   consecutive order, while branching graphs keep the draft's old-vertex
   numbering and use b_{u,v} for a new auxiliary vertex. *)
pathOrder[g_Graph] := Module[{v = graphVertices[g], ends},
  If[Length[v] <= 1, v,
    ends = Select[v, VertexDegree[g, #] == 1 &];
    If[Length[ends] >= 2, First@FindPath[g, ends[[1]], ends[[2]]], v]
  ]
];

displayVertexMap[g_Graph] := Module[{v = graphVertices[g], map = <||>, p, oldPath, old, new,
    physical, n, i, ends, labels},
  If[v === {}, Return[map]];
  If[Max[v] < 100, Return[AssociationThread[v, v]]];
  If[Max[v] < 1000,
    If[Max[VertexDegree[g]] <= 2,
      p = pathOrder[g];
      Return[AssociationThread[p, Range[Length[p]]]]
    ];
    physical = Select[v, # < 100 &]; n = Length[physical];
    Do[AssociateTo[map, q -> q], {q, physical}];
    Do[AssociateTo[map, q -> n + q - 100], {q, Select[v, 100 <= # < 1000 &]}];
    Return[map]
  ];
  old = Select[v, # < 1000 &]; new = Select[v, # >= 1000 &];
  If[Max[VertexDegree[g]] <= 2,
    p = pathOrder[g]; oldPath = Select[p, # < 1000 &];
    Do[AssociateTo[map, oldPath[[i]] -> i], {i, Length[oldPath]}],
    physical = Select[old, # < 100 &]; n = Length[physical];
    Do[AssociateTo[map, q -> q], {q, physical}];
    Do[AssociateTo[map, q -> n + q - 100], {q, Select[old, 100 <= # < 1000 &]}]
  ];
  Do[
    ends = Sort[AdjacencyList[g, q]];
    labels = Sort[Lookup[map, #] & /@ ends];
    AssociateTo[map, q -> Subscript[b, Row[{labels[[1]], ",", labels[[2]]}]]],
    {q, new}];
  map
];

displayVertexLabel[g_Graph, v_Integer] := Lookup[displayVertexMap[g], v, v];
displayVertexOrder[g_Graph] := Module[{v = graphVertices[g], p},
  If[Max[VertexDegree[g]] <= 2,
    p = pathOrder[g];
    AssociationThread[p, Range[Length[p]]],
    AssociationThread[Sort[v], Range[Length[v]]]
  ]
];
displayTubeData[g_Graph, s_List] := Module[{m = displayVertexMap[g], o = displayVertexOrder[g]},
  Lookup[m, #, #] & /@ SortBy[DeleteDuplicates[s], Lookup[o, #, Infinity] &]
];

TubeString[s_List, g_Graph] := Row[{"{", Row[Riffle[displayTubeData[g, s], ","]], "}"}];
TubeString[s_List] := Row[{"{", Row[Riffle[canonicalTube[s], ","]], "}"}];
tubingLabel[c_List, g_Graph] := Row[{"{", Row[Riffle[TubeString[#, g] & /@ canonicalCollection[c], ","]], "}"}];
tubingLabel[c_List] := Row[{"{", Row[Riffle[TubeString /@ canonicalCollection[c], ","]], "}"}];
labelGraph[g_Graph] := SetProperty[g,
  VertexLabels -> Thread[graphVertices[g] -> (displayVertexLabel[g, #] & /@ graphVertices[g])]
];

ClearAll[lpE, tubeProduct];
lpE[k_Graph, s_List] := EVar[displayTubeData[k, s]];
tubeProduct[k_Graph, s_List] := If[s === {}, 1, Times @@ (lpE[k, #] & /@ ConnectedComponents[Subgraph[k, s]])];

(* Component operations used in the graph-LP exchange formula.  They do not
   assume that the ambient graph is a tree. *)
oplus[g_Graph, r_List, v_] := Module[{support, components},
  support = DeleteDuplicates[Join[r, {v}]];
  If[!MemberQ[support, v], Return[{}]];
  components = ConnectedComponents[Subgraph[g, support]];
  SelectFirst[components, MemberQ[#, v] &, {}]
];
ominus[g_Graph, r_List, v_] := Complement[DeleteDuplicates[Join[r, {v}]], oplus[g, r, v]];

(* The path sum P_R^(i,j) is a sum over all simple paths whose internal
   vertices lie in R.  The endpoints are not required to lie in R. *)
Pfrompath[g_Graph, r_List, i_, j_] /; i =!= j := Module[{paths},
  paths = Select[
    FindPath[g, i, j, Infinity, Infinity],
    SubsetQ[r, Complement[#, {i, j}]] &
  ];
  Total[tubeProduct[g, Complement[r, #]] & /@ paths]
];
Pfrompath[g_Graph, r_List, i_, i_] :=
  tubeProduct[g, If[MemberQ[r, i], Complement[r, {i}], r]];

(* A symbolic exchange expression with EVar[tube] left unevaluated is more
   useful in a notebook than a replacement by physical V-variables.  The
   expression is built from the general graph path identity; on a tree the
   path sum happens to have one contribution, while a graph with cycles keeps
   all admissible path contributions. *)
MutationRule[k_Graph, cluster_List, tube_List] := Module[
  {m = mutationData[k, cluster, tube], i, j, u, r, a, b, numerator, denominator},
  i = m["MutationVertex"]; j = m["ParentVertex"]; u = m["ParentTube"];
  r = Complement[u, {i, j}];
  a = oplus[k, r, i];
  b = oplus[k, r, j];
  numerator = tubeProduct[k, Join[r, {i, j}]] tubeProduct[k, r] +
    Pfrompath[k, r, i, j] Pfrompath[k, r, j, i];
  denominator = tubeProduct[k, ominus[k, r, i]] tubeProduct[k, ominus[k, r, j]];
  Inactive[Equal][tubeProduct[k, a] tubeProduct[k, b], Cancel[numerator/denominator]]
];

graphLabel[v_Integer] := Which[v < 100, "x" <> ToString[v], v < 1000, "y" <> ToString[v - 100], True, "b" <> ToString[v - 1000]];
vertexStyle[g_Graph] := Thread[graphVertices[g] -> (Which[# < 100, LightBlue, # < 1000, LightOrange, True, LightGreen] & /@ graphVertices[g])];
GraphDiagram[g_Graph] := Graph[VertexList[g], EdgeList[g], VertexLabels -> Thread[graphVertices[g] -> (displayVertexLabel[g, #] & /@ graphVertices[g])],
  VertexStyle -> vertexStyle[g], EdgeShapeFunction -> "Line",
  GraphLayout -> If[Max[VertexDegree[g]] <= 2, "LinearEmbedding", "SpringElectricalEmbedding"], ImageSize -> 320];

ClusterLabel[c_List, frozen_: {}] :=
  tubingLabel[Select[canonicalCollection[c], !MemberQ[canonicalCollection[frozen], #] &]];
ClusterLabel[c_List, frozen_List, g_Graph] :=
  tubingLabel[Select[canonicalCollection[c], !MemberQ[canonicalCollection[frozen], #] &], g];
ClusterTable[clusters_List, frozen_: {}] :=
  Prepend[MapIndexed[{First[#2], ClusterLabel[#1, frozen]} &, clusters],
    {"index", "mutable cluster"}];
ClusterTable[clusters_List, frozen_List, g_Graph] :=
  Prepend[MapIndexed[{First[#2], ClusterLabel[#1, frozen, g]} &, clusters],
    {"index", "mutable cluster"}];

mutableTubes[c_List, frozen_List] := Select[c, Function[t, !MemberQ[frozen, t]]];
MutationRows[clusters_List, frozen_List, g_Graph] := Prepend[
  MapIndexed[
    Function[{c, index},
      {First[index], ClusterLabel[c, frozen, g],
       MutationRule[g, c, #] & /@ mutableTubes[c, frozen]}],
    clusters],
  {"index", "mutable cluster", "mutation rules"}
];

MutationGraph[k_Graph, clusters_List, frozen_:{}] := Module[{edges, n = Length[clusters], common},
  common = Length[clusters[[1]]] - 1;
  edges = Select[Subsets[Range[n], {2}], Length[Intersection[clusters[[#[[1]]]], clusters[[#[[2]]]]]] == common &];
  Graph[Range[n], UndirectedEdge @@@ edges, EdgeShapeFunction -> "Line",
    VertexSize -> .35, GraphLayout -> "SpringElectricalEmbedding", ImageSize -> Large]
];

ClusterPolytope[k_Graph, clusters_List, frozen_:{}] := Module[{mg = MutationGraph[k, clusters, frozen], d = Length[clusters[[1]]] - Length[frozen]},
  If[Length[clusters] == 2, Graph[mg, GraphLayout -> "LinearEmbedding", ImageSize -> 500],
   If[Length[clusters] == 14, GraphPlot3D[mg, EdgeShapeFunction -> "Line",
     VertexSize -> .04, ImageSize -> Large],
    Labeled[mg, Row[{"1-skeleton of selected face; vertices = ", Length[clusters], ", dimension = ", d}], Top]]]
];

End[];
EndPackage[];
