# Instalación y uso de la API de gráficas (mlplot 2D · glplot 3D) para Calcpad VM

Es la API de [API.md](API.md): dibuja mallas, mapas de color con hover y vistas 3D desde una hoja `.cpd`, sin imágenes.
Funciona en **3 formas**: GUI instalada, compilada desde el código y CLI. En las 3 la regla es la misma:
**los `.js` (`mlplot.js`, `glplot.js`) deben estar donde la página los pueda cargar.** Sin ellos no dibuja nada.

## Requisitos
- Calcpad VM 7.6.2 (instalado o compilado) y, para el CLI, .NET (`dotnet`).
- Archivos de la API (carpeta `Calcpad-FEM-3D/`): `mlplot.cpd`, `mlplot.js`, `glplot.js` (y `mlplot2.js` si lo usas).
- Un navegador para ver el HTML del CLI (hover y 3D).

## 1 · GUI instalada
1. Copia `mlplot.js` y `glplot.js` (y `mlplot2.js`) a la carpeta `doc` del programa: `C:\Program Files\Calcpad VM\doc\`
   (pide permiso de administrador).
2. Copia `mlplot.cpd` junto a tu hoja (o usa su ruta completa en `#include`).
3. Abre la hoja y calcula. La GUI sirve `https://calcpad.local` desde esa carpeta `doc`, y de ahí carga los `.js`.

Funciona 2D, 3D y hover (2D y 3D).

## 2 · Compilada desde el código
1. `dotnet build -c Release` en el proyecto de Calcpad VM.
2. La carpeta `doc\` de la salida **no trae los `.js`**: cópialos a `<salida>\doc\`.
3. Mientras no los copies, solo funciona si la hoja tiene los `.js` al lado (respaldo relativo `./`).

## 3 · CLI
```
dotnet Cli.dll hoja.cpd salida.html
```
1. Pon `mlplot.js`, `glplot.js` y `mlplot.cpd` **en la carpeta de la hoja y del HTML**.
2. El HTML intenta `calcpad.local` (solo existe dentro de la GUI: falla fuera, es normal) y después carga `./mlplot.js` y `./glplot.js`.
3. Abre `salida.html` en un navegador: ahí se ve el hover y se puede girar el 3D.

## 4 · Tu primera hoja
Ejemplo completo en [ejemplos/minimo_api.cpd](ejemplos/minimo_api.cpd): malla de 3 × 3 nudos (4 Q4), mapa de color «abaqus», números y hover.

```
#include mlplot.cpd
#hide
a = 4
n = 3
#show
#val
figure$(mapa; 520; 360)
axis$(-0.5; a + 0.5; -0.5; a + 0.5)
#for j = 0 : n - 1
	#for i = 0 : n - 1
		node$(i*a/(n - 1); j*a/(n - 1); 0; 0; sin(i*1.2)*cos(j*1.2) + i*j/4)
	#loop
#loop
body$(valor; abaqus; #333333)
#for j = 1 : n - 1
	#for i = 1 : n - 1
		quad$((j - 1)*n + i; (j - 1)*n + i + 1; j*n + i + 1; j*n + i)
	#loop
#loop
meshplot0$(0; 0; valor)
meshnum$(1; 1)
title$(Malla 2 × 2 Q4 y mapa: pasa el cursor)
endfig$
```
- `node$` = un valor por nudo; `quad$` = elemento por números de nudo; `body$` pinta el mapa.
- Usa el signo `-` normal del teclado (el «−» tipográfico da error de símbolo).
- Probado con el CLI y renderizado: dibuja malla, mapa de 12 bandas, barra y números de nudos/elementos.
- Mapas, paletas, sombras, campo por elemento y 3D (`model3$`, `part3$`, `deform3$`): ver [API.md](API.md).

## 5 · Problemas frecuentes
| Síntoma | Causa y arreglo |
|---|---|
| No dibuja (hoja en blanco o texto del script) | Faltan los `.js`: en `Calcpad VM\doc\` (GUI/compilada) o junto a la hoja (CLI). |
| Aviso `calcpad.local` / `ERR_NAME_NOT_RESOLVED` en el CLI | Normal fuera de la GUI. Se resuelve solo con `./mlplot.js`. |
| Salida angosta o recortada | Ensancha la ventana de salida de la GUI, o abre el HTML en el navegador. |
| `Macro not defined: xxx$` o texto crudo `ML.…` | La hoja no incluye la API: falta `#include mlplot.cpd` (o `mlplot.cpd` no está junto a la hoja). |
| `Invalid symbol: "−"` | Escribiste el menos tipográfico; usa `-`. |

## Estado de Hekatan Calc
Hekatan Calc (Hekatan.Wpf) todavía no compila con esta API: pendiente.

## Licencia
`calcpadmap.js` es un port de Calcpad (MIT, Ned Ganchovski): conserva su aviso de licencia. El resto de la API (mlplot, glplot, macros) es propio.

---

# English (short)
**Calcpad VM graphics API (mlplot 2D, glplot 3D): installation.** The `.js` files must be reachable by the page:
1. **Installed GUI:** copy `mlplot.js`, `glplot.js` to `C:\Program Files\Calcpad VM\doc\`; put `mlplot.cpd` next to your sheet; add `#include mlplot.cpd`.
2. **Built from source:** the build output `doc\` lacks the `.js`: copy them to `<output>\doc\` (or keep them next to the sheet).
3. **CLI:** `dotnet Cli.dll sheet.cpd out.html`, with the `.js` files and `mlplot.cpd` in the sheet folder. The `calcpad.local` warning is normal outside the GUI. Open the HTML in a browser for hover and 3D.

First sheet: `ejemplos/minimo_api.cpd`. Full reference: `API.md`. Hekatan Calc (Hekatan.Wpf): not building yet (pending).
License: `calcpadmap.js` is a port of Calcpad (MIT); the rest is original.
