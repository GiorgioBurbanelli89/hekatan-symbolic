# API de gráficas para Calcpad (mlplot.js 2D · glplot.js 3D) — mapa de color y campos

> **Instalación y uso (GUI, compilada, CLI): [INSTALACION.md](INSTALACION.md)**

Se incluye con `#include mlplot.cpd` (deja `mlplot.js` y `glplot.js` al lado de la hoja; la GUI de
Calcpad VM los carga de `C:\Program Files\Calcpad VM\doc\`). Las macros van bajo `#val`.

## 1. Mapa de color: «abaqus» (defecto) y «calcpad» (= `$Map` de Calcpad VM)

**Defecto (9-dic-2026, elegido por Jorge): `abaqus`** = espectro Rainbow por defecto de Abaqus/Viewer, 12 intervalos
azul (mín) → rojo (máx), con promediado nodal y bandas. RGB leídos de una leyenda REAL de Abaqus/Explicit
(S, Mises, `hekatan-abaqus-bridge/baseplate/ab_f4.png`, franjas en x = 62 px):

| banda | 1 (mín) | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 (máx) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| RGB | 0,0,255 | 0,92,255 | 0,185,255 | 0,255,231 | 0,255,139 | 0,255,46 | 46,255,0 | 139,255,0 | 231,255,0 | 255,185,0 | 255,92,0 | 255,0,0 |

Continuo (`plotsmooth$(1)`): lineal entre esos 12. Sombras «auto»: sin relieve 2D en `abaqus` (colores exactos de la
leyenda), con relieve en las paletas de Calcpad; `plotshadows$(1)` lo fuerza. En 3D la luz de superficie va siempre.
`calcpad` = las 10 paletas de Calcpad VM (abajo); si no se elige paleta, Rainbow.

Port exacto de `Calcpad.Core/Plotter/MapPlotter.cs` (Calcpad VM 7.6.2, MIT, Ned Ganchovski):
`shared/calcpadmap/calcpadmap.js`. Probado contra el `$Map` de Calcpad VM en 10 combinaciones de opciones:
100 % de los píxeles idénticos.

Nombres de mapa en `body$`, `part3$`, `surf$`: `abaqus` (defecto), `calcpad`, y `_r` invertido.
`jet`, `jet_r`, `parula`… siguen como opción.

| macro | equivale a (Calcpad VM) | valores |
|---|---|---|
| `plotpalette$(p)` | `PlotPalette` / combo «Palette» | 0 None · 1 Gray · 2 Rainbow · 3 Terrain · 4 Violet to Yellow · 5 Green to Yellow · 6 Blues · 7 Blue to Yellow · 8 Blue to Red · 9 Purple to Yellow · **10 Abaqus** (Hekatan) |
| `plotlightdir$(d)` | `PlotLightDir` / «Shadows» | **0 North** · 1 NorthEast · 2 East · 3 SouthEast · 4 South · 5 SouthWest · 6 West · 7 NorthWest |
| `plotsmooth$(s)` | `PlotSmooth` / «Smooth» | **0 = 12 bandas** · 1 = continuo |
| `plotshadows$(s)` | `PlotShadows` | **auto** (sin en Abaqus, con en Calcpad) · 1 = relieve con luz · 0 = sin (Gray nunca lleva; None siempre) |
| `plotmap$(p; s; h; d)` | las cuatro | `plotmap$(PlotPalette; PlotSmooth; PlotShadows; PlotLightDir)` |

Acepta un número o una variable de la hoja. En negrita, el defecto (lo que muestra la GUI de Calcpad VM).
Desde JS: `CalcpadMap.setOptions({palette, light, smooth, shadows})` (números o nombres).

Barra: 12 bandas y 13 marcas `Min + i·(Max−Min)/12`, números con el formato de Calcpad (2 decimales).
Relieve 2D: la normal sale de la pendiente del campo (k = 0.5 / media(|∂v/∂x| + |∂v/∂y|)), luz elegida,
especular cos²⁰⁰·0.7. 3D: la misma paleta y la misma luz (en coordenadas de pantalla) con la normal de la superficie
(normales nodales promediadas: lámina suave, no facetada).

## 2. Campo dentro del elemento: por elemento (Gauss) o promediado nodal

`node$`/`node3u$` llevan UN valor por nudo: dentro de cada Q4 se interpola bilineal entre nudos ya promediados.
Para ver el campo del PROPIO elemento (con sus saltos reales entre elementos), se pasan sus valores:

| 2D (`figure$` + `body$`) | 3D (`model3$` + `part3$`) | datos |
|---|---|---|
| `quadg$(n1; n2; n3; n4; g1; g2; g3; g4)` | `shellg$(n1; n2; n3; n4; g1; g2; g3; g4)` | Gauss 2×2, orden (−,−) (+,−) (+,+) (−,+) |
| `quadg9$(n1..n4; g1..g9)` | `shellg9$(…)` | Gauss 3×3, fila a fila: η = −,0,+ ; ξ = −,0,+ |
| `quadg16$(n1..n4; g1..g16)` | `shellg16$(…)` | Gauss 4×4, fila a fila |
| `quade$(n1..n4; v1..v4)` | `shelle$(…)` | nodales DEL elemento, sin promediar |
| `fieldmode$(elem)` / `fieldmode$(avg)` | `fieldmode3$(elem)` / `fieldmode3$(avg)` | modo (antes de `body$` / `endfig$`) |

- ξ va del nudo 1 al 2, η del 1 al 4 (el orden en que se dan los nudos).
- Dentro del elemento: Lagrange por los puntos de Gauss (2×2: N_k(ξ√3, η√3), la extrapolación estándar a nudos),
  evaluado en una subrejilla 8×8 por elemento, color por fragmento. En los puntos de Gauss pinta g_k exacto.
- **avg** (DEFECTO, para todo, también tensiones): los valores extrapolados de cada elemento se promedian en cada
  nudo y se interpola bilineal entre nudos (suave, como Calcpad), con el relieve de la pendiente.
- **elem** (solo si la hoja lo pide con `fieldmode$(elem)` / `fieldmode3$(elem)`): valor del propio elemento, saltos
  entre elementos visibles (calidad de malla); SIN sombreado por pendiente dentro del elemento (colores planos de banda).
- Con `node$` solo, el modo es siempre promediado.
- Hover: valor en el cursor evaluado en su (ξ, η) del elemento, el modo, los valores de Gauss del elemento y, en el
  nudo más cercano, el valor del elemento y el promediado.
- Exactitud: Gauss 2×2 reproduce exacto un campo bilineal (tensiones del Q4; Deep Beam Nxy, 4 puntos interiores a
  4 decimales contra D·B(ξ,η)·u_e). 4×4 reproduce exacto un bicúbico (momentos del BFS). Losa BFS Mx con 3×3: ±0.003.
- Nota: en un Q4 rectangular la tensión es LINEAL en ξ y η (γxy = a + bξ + cη): sus bandas dentro del elemento son
  rectas paralelas por fuerza; las curvas aparecen con el promediado nodal o con elementos de mayor orden.

## 3. Rejilla fina desde la hoja

Para que el 2D y el 3D se vean como el `$Map`, la hoja puede dar el campo en una rejilla fina (p. ej. 60×40 con las
funciones de forma del elemento o el `spline` de Calcpad) con `node$`/`node3u$` + `quad$`/`shell$`, `edges3$(0)` y la
malla del modelo con `wire$`. Ejemplo: `branding/comparacion_slab_6_formas/slab_api.cpd` (secciones 3 y 4).
