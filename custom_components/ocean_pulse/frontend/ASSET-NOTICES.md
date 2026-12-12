# Ocean Control Centre asset notices

Fisker Ocean 3D model adapted by the [fisker-ocean-3d-model project](https://github.com/jdebardi/fisker-ocean-3d-model) (jdebardi and contributors), based on [Fisker Ocean (low-poly)](https://sketchfab.com/3d-models/fisker-ocean-low-poly-f506bfe876864c04b68bdfc59070739a) by LagzDesign. Licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Modified geometry, materials, wheels, lighting and opening-part controls. Ocean Control Centre uses the v3.1.0 lite GLB without geometry modifications and adapts paint/wheel catalogue data for its editor. This is not manufacturer CAD or an endorsed Fisker product.

The bundled `ocean-top.png` is a transparent top-down still rendered from the same model, with Great White paint and closed openings. The Security panel uses a still in the selected paint/wheels when the live model is available; surrounding indicators report actual or unknown opening states. The still image is covered by the same model attribution and CC BY 4.0 terms above.

The locally bundled renderer uses Three.js 0.187.0, MIT, with its licence shipped as THREE-LICENSE.txt. Preserve these notices in every distribution.

Full model terms are in MODEL-CC-BY-4.0.txt; model-project software terms are in MODEL-SOFTWARE-MIT.txt. The Ocean renderer adapts the reference controller behavior to Home Assistant; additional changes include lifecycle handling, keyboard camera control and a capped rendering rate. The original model geometry, UVs, materials and pivots are unchanged.

## Defrost symbols

Front defrost uses the ISO 7000-0635A glyph and rear defrost uses ISO 7000-0636A, from Mrmw's CC0 vectorizations:

- https://commons.wikimedia.org/wiki/File:ISO_7000_-_Ref-No_0635A.svg
- https://commons.wikimedia.org/wiki/File:ISO_7000_-_Ref-No_0636A.svg
- CC0 dedication: https://creativecommons.org/publicdomain/zero/1.0/

Original SVGs are preserved under `icons/`. The inline UI versions preserve glyph geometry, omit reference corner marks, scale uniformly and use theme colour. The source pages identify the corresponding ISO reference graphics. Other UI symbols are independently drawn.
