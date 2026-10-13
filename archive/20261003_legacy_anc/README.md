# Historical tree-only ancillary

`anc/LP_algebra.m`, `anc/build_demo.wl` and `anc/demo.nb` are the original
reference set for the website's tree data generator. They were moved together
on 2026-10-03 without changing their bytes. The browser and Python generator do
not load these files at runtime.

This version predates the cyclic-initialization and vertex-label corrections.
The corrected manuscript ancillary is maintained separately and is not
bundled with this website. The website's generated data keeps this archived
tree reference as its provenance; moving it did not change the enumerations.

The old builder retains its original working-directory assumptions. Do not
run a builder inside an archive without first restoring the original layout.
