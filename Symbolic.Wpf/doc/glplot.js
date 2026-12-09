/* calcpadmap.js — colormap «calcpad»: port EXACTO del $Map de Calcpad (paleta Rainbow
   en 12 bandas + sombreado tipo relieve con luz NorthWest + brillo especular + barra de 12 marcas).

   Origen: CALCPAD VM (C:\Program Files\Calcpad VM, Calcpad.Core.dll 7.6.2; fuente = Documents\Calcpad-codeberg,
   igual línea a línea que Hekatan.Core salvo un k++/++k). Verificado: $Map de Calcpad VM y este port = mismos píxeles.
     Calcpad-codeberg/Calcpad.Core/Plotter/MapPlotter.cs
       :12        NColors = 12
       :54-92     GetShadows  (normales escaladas: k = 0.5·(ny·dx + nx·dy)/dz)
       :195-226   GetColor    (k = Shadows ? 75 + 180·luz : 255; bandas = floor(v·12))
       :228-236   GetColorScale (12 colores = GetRgb(i/11))
       :239-279   GetRgb Rainbow (azul→cian→verde→amarillo→rojo, exponentes 3/5 y 5/3)
       :348-392   DrawColorScalePng (12 bandas, 13 marcas: Min + i·(Max−Min)/12)
       :424-501   Interpolate (bilineal por píxel de valor y normales)
       :503-576   SetBitmapBits (luz, especular: s = cos^200·0.7 si |cos| > 0.98)
     Calcpad-codeberg/Calcpad.Core/Settings.cs:113-116  defaults: Rainbow, SmoothScale=false, Shadows=true, NorthWest
     Calcpad.Core/Output/OutputWriter.cs:278-343  FormatNumberHelper (decimals = 2)

   ---------------------------------------------------------------------------------
   MIT License — Copyright (c) 2024 Ned Ganchovski (Calcpad)
   Permission is hereby granted, free of charge, to any person obtaining a copy
   of this software and associated documentation files (the "Software"), to deal
   in the Software without restriction, including without limitation the rights
   to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
   copies of the Software, and to permit persons to whom the Software is
   furnished to do so, subject to the following conditions:
   The above copyright notice and this permission notice shall be included in all
   copies or substantial portions of the Software.
   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
   IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
   FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
   AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
   LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
   OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
   SOFTWARE.
   --------------------------------------------------------------------------------- */
(function (root) {
  "use strict";
  var NC = 12, D1 = 3 / 5, D2 = 5 / 3, KF = Math.sqrt(1.5);
  var S2 = 0.70710678118654752440, S3 = 0.57735026918962576450;
  // Settings.LightDirections, mismo orden que Calcpad VM (Settings.cs: North, NorthEast, East, SouthEast, South, SouthWest, West, NorthWest)
  var LIGHT_NAMES = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
  var LIGHT_V = [[0, S2, S2], [S3, S3, S3], [S2, 0, S2], [S3, -S3, S3], [0, -S2, S2], [-S3, -S3, S3], [-S2, 0, S2], [-S3, S3, S3]];   // MapPlotter.cs:514-524
  var LIGHTS = { n: LIGHT_V[0], ne: LIGHT_V[1], e: LIGHT_V[2], se: LIGHT_V[3], s: LIGHT_V[4], sw: LIGHT_V[5], w: LIGHT_V[6], nw: LIGHT_V[7] };
  // Settings.ColorScales, mismo orden y nombres que Calcpad VM (combo «Palette» de la GUI)
  var PALETTES = ["none", "gray", "rainbow", "terrain", "violettoyellow", "greentoyellow", "blues", "bluetoyellow", "bluetored", "purpletoyellow", "abaqus"];
  // 10 = «abaqus»: espectro Rainbow por defecto de Abaqus/Viewer, 12 intervalos, azul (mín) -> rojo (máx).
  // RGB leídos de una leyenda REAL de Abaqus/Explicit 3DEXPERIENCE (S, Mises, 12 colores):
  // hekatan-abaqus-bridge/baseplate/ab_f4.png (franjas en x = 62 px, y = 432…719). Defecto de Hekatan desde el 9-dic-2026 (Jorge).
  var ABQ = [[0, 0, 255], [0, 92, 255], [0, 185, 255], [0, 255, 231], [0, 255, 139], [0, 255, 46], [46, 255, 0], [139, 255, 0], [231, 255, 0], [255, 185, 0], [255, 92, 0], [255, 0, 0]];

  function palIndex(x) {
    if (x == null || x === "") return 10;
    if (isFinite(+x)) return Math.max(0, Math.min(10, Math.round(+x)));
    var k = PALETTES.indexOf(("" + x).toLowerCase().replace(/[\s_-]/g, "")); return k < 0 ? 10 : k;
  }
  function lightIndex(x) {
    if (x == null || x === "") return 0;
    if (isFinite(+x)) return Math.max(0, Math.min(7, Math.round(+x)));
    var t = ("" + x).toLowerCase().replace(/[\s_-]/g, ""), ab = { n: 0, ne: 1, e: 2, se: 3, s: 4, sw: 5, w: 6, nw: 7 };
    if (ab[t] !== undefined) return ab[t];
    var k = LIGHT_NAMES.indexOf(t); return k < 0 ? 0 : k;
  }

  // GetRgb (MapPlotter.cs:239-346), todas las paletas. v en [0,1] -> [r,g,b]; Gray devuelve 0..255 como Calcpad.
  function rgb(v, pal) {
    if (pal == null) pal = M.opts.pal;
    var n, f = function (x) { return KF * x / Math.sqrt(0.5 + x * x); };
    switch (pal) {
      case 1: var gy = 75 + 180 * v; return [gy, gy, gy];
      case 2:
        v *= 4; n = Math.floor(v); v -= n;
        switch (n) {
          case 0: return [0, Math.pow(v, D1), 1];
          case 1: return [0, 1, 1 - Math.pow(v, D2)];
          case 2: return [Math.pow(v, D1), 1, 0];
          case 3: return [1, 1 - Math.pow(v, D2), 0];
          default: return [1 - 0.5 * v, 0, 0];
        }
      case 3:
        v *= 3; n = Math.floor(v); v -= n;
        switch (n) {
          case 0: return [0, 0.5 * (1 + v), 0.5 * (1 - v)];
          case 1: return [v, 1, 0];
          case 2: return [1, 1 - 0.5 * v, 0];
          default: return [1, 0.5 * (1 - v), 0];
        }
      case 4: return [0.6 + 0.4 * v, 0.2 + 0.8 * v, 0.8 - 0.8 * v];
      case 5: return [v, 0.4 + 0.6 * f(v), 0.4 - 0.2 * v * v];
      case 6: return [0.1 + 0.6 * v, 0.2 + 0.75 * v, 0.8 + 0.2 * v];
      case 7: var v2 = v * v; return [0.15 + 0.85 * v2, 0.3 + 0.65 * f(v), 0.15 + 0.65 * (1 - v2)];
      case 8: var gg = v - 0.45; return [0.8 * f(v) + 0.2 * (1 - Math.pow(v, 4) - Math.pow(1 - v, 4)), 2 * (0.4 - gg * gg), 1 - 0.8 * v * v];
      case 9: var v6 = Math.pow(1 - v, 6); return [0.4 + 0.6 * v - 0.4 * v6, 0.9 * v * v * v, 1.2 * (1 - v) - 0.6 * v6];
      case 10: var ta = Math.max(0, Math.min(1, v)) * 11, ia = Math.min(10, Math.floor(ta)), fa = ta - ia, A = ABQ[ia], Bq = ABQ[ia + 1];   // Abaqus: lineal entre sus 12 colores
        return [(A[0] + (Bq[0] - A[0]) * fa) / 255, (A[1] + (Bq[1] - A[1]) * fa) / 255, (A[2] + (Bq[2] - A[2]) * fa) / 255];
      default: return [1, 1, 1];
    }
  }
  var COLORS = [], CBY = {};
  // GetColorScale (MapPlotter.cs:228-236): 12 colores = GetRgb(i/11) de cada paleta (en Abaqus = sus 12 colores exactos)
  function colorsOf(pal) { if (!CBY[pal]) { CBY[pal] = []; for (var i = 0; i < NC; i++) CBY[pal].push(rgb(i / (NC - 1), pal)); } return CBY[pal]; }
  function buildColors() { COLORS.length = 0; colorsOf(M.opts.pal).forEach(function (c) { COLORS.push(c); }); }

  // Opciones = barra inferior de Calcpad VM: Palette, Shadows (luz), Smooth. Equivalen a las variables de hoja
  // PlotPalette, PlotLightDir, PlotSmooth, PlotShadows (Calcpad.Core/Parsers/MapParser.cs:110-115).
  // Defecto = lo que muestra la GUI de Calcpad VM de Jorge: Rainbow, Shadows North, Smooth off.
  function setOptions(o) {
    o = o || {}; var P = M.opts;
    if (o.palette !== undefined) P.pal = palIndex(o.palette);
    if (o.light !== undefined) P.light = lightIndex(o.light);
    if (o.smooth !== undefined) P.smooth = !(o.smooth === 0 || o.smooth === "0" || o.smooth === false || o.smooth === "off");
    if (o.shadows !== undefined) P.shadows = (o.shadows === null || o.shadows === "auto") ? null : !(o.shadows === 0 || o.shadows === "0" || o.shadows === false || o.shadows === "off");
    P.palette = PALETTES[P.pal]; P.lightName = LIGHT_NAMES[P.light];
    var L = LIGHT_V[P.light], z = L[2] + 1, len = Math.sqrt(L[0] * L[0] + L[1] * L[1] + z * z);
    M.light = L; M.spec = [L[0] / len, L[1] / len, z / len];
    M.ks = P.pal <= 3 ? 0.7 : 0.5;                                   // MapPlotter.cs:506-512 (sólo informativo: se calcula por paleta en ksOf)
    buildColors(); return P;
  }
  function setLight(dir) { return setOptions({ light: dir }); }
  // Nombre de mapa -> opciones: «abaqus» (defecto) = paleta 10; «calcpad» = la paleta elegida de Calcpad (Rainbow si no se eligió).
  function isName(n) { return /^(abaqus|calcpad)/i.test("" + (n || "")); }
  function optsFor(n, extra) { n = ("" + (n || "abaqus")).toLowerCase(); var o = { palette: /^abaqus/.test(n) ? 10 : (M.opts.pal === 10 ? 2 : M.opts.pal) }; for (var k in (extra || {})) o[k] = extra[k]; return o; }
  // PlotSettings.Shadows (Settings.cs): _shadows && ColorScale != Gray || ColorScale == None
  // Sombras «auto» (null, defecto): sí en las paletas de Calcpad (como su $Map), NO en «abaqus» (colores exactos de su leyenda)
  function palOf(o) { return o && o.palette !== undefined ? palIndex(o.palette) : M.opts.pal; }
  function ksOf(pal) { return pal <= 3 ? 0.7 : 0.5; }
  function shadowsOn(o) { var pal = palOf(o), sh = o && o.shadows !== undefined && o.shadows !== null ? o.shadows !== false : M.opts.shadows; if (sh === null || sh === undefined) sh = pal !== 10; return sh && pal !== 1 || pal === 0; }

  // SetBitmapBits (MapPlotter.cs:546-562): normal escalada (x, y) -> [p luz difusa, s especular]
  function shade(x, y, o) {
    var pal = palOf(o), L = M.light, P = M.spec, len = Math.sqrt(x * x + y * y + 1), p = (x * L[0] + y * L[1] + L[2]) / len, s = 0;
    if (pal > 1) { var c = (x * P[0] + y * P[1] + P[2]) / len; if (Math.abs(c) > 0.98) s = Math.pow(c, 200) * ksOf(pal); }
    if (p < 0) p = 0;
    return [p, s];
  }
  function b8(x) { x = Math.trunc(x); return x & 255; }   // (byte) de C# (unchecked)

  // GetColor (MapPlotter.cs:195-226) + mezcla especular (566-568). v normalizado [0,1]. Devuelve bytes [R,G,B].
  function color(v, p, s, o) {
    var P = M.opts, pal = palOf(o), sm = o && o.smooth !== undefined ? o.smooth : P.smooth, sh = shadowsOn(o), k = sh ? 75 + 180 * (p == null ? 1 : p) : 255, r, g, b;
    if (sm) {
      var d = rgb(v < 0 ? 0 : (v > 1 ? 1 : v), pal);
      if (pal === 1) r = g = b = b8(d[0]); else { r = b8(k * d[0]); g = b8(k * d[1]); b = b8(k * d[2]); }
    } else {
      var i = Math.floor(v * NC); if (i >= NC) i = NC - 1; if (i < 0) i = 0; var c = colorsOf(pal)[i];
      if (pal === 1) r = g = b = b8(c[0]); else if (pal === 0) r = g = b = b8(k); else { r = b8(k * c[0]); g = b8(k * c[1]); b = b8(k * c[2]); }
    }
    s = sh ? (s || 0) : 0;
    return [b8(r + (255 - r) * s), b8(g + (255 - g) * s), b8(b + (255 - b) * s)];
  }
  // color plano (barra de color, hover, leyendas): lightness = 1 (MapPlotter.cs:366)
  function css(v, o) { var c = color(v, 1, 0, o); return "rgb(" + c[0] + "," + c[1] + "," + c[2] + ")"; }
  function cssVal(val, vmin, vmax, o) { var d = vmax - vmin; return css(d ? (val - vmin) / d : 0, o); }

  // GetShadows para una REJILLA (MapPlotter.cs:54-92). X[i], Y[j], Z[i][j]; i = 0..nx, j = 0..ny
  function gridNormals(X, Y, Z) {
    var nx = X.length - 1, ny = Y.length - 1, dx = Math.abs(X[nx] - X[0]), dy = Math.abs(Y[ny] - Y[0]), dz = 0, i, j, i1, i2, j1, j2;
    for (i = 0; i < nx; ++i) {
      i1 = i === 0 ? 0 : i - 1; i2 = i === nx ? i : i + 1;
      for (j = 0; j < ny; ++j) {
        j1 = j === 0 ? 0 : j - 1; j2 = j === ny ? j : j + 1;
        dz += Math.abs(Z[i1][j] - Z[i2][j]) + Math.abs(Z[i][j1] - Z[i][j2]);
      }
    }
    var k = 1; if (dz > 0) k = 0.5 * ((ny + 1) * dx + (nx + 1) * dy) / dz;   // _ny, _nx = número de PUNTOS (MapPlotter.cs:75)
    var GX = [], GY = [];
    for (i = 0; i <= nx; ++i) {
      i1 = i === 0 ? 0 : i - 1; i2 = i === nx ? i : i + 1; GX.push([]); GY.push([]);
      var ddx = k / (X[i2] - X[i1]);
      for (j = 0; j <= ny; ++j) {
        j1 = j === 0 ? 0 : j - 1; j2 = j === ny ? j : j + 1;
        var ddy = k / (Y[j2] - Y[j1]);
        GX[i].push((Z[i1][j] - Z[i2][j]) * ddx); GY[i].push((Z[i][j1] - Z[i][j2]) * ddy);
      }
    }
    return { gx: GX, gy: GY };
  }

  // Generalización a una MALLA (tri/quad): gradiente nodal (promedio por área de los triángulos),
  // misma escala que Calcpad: k tal que media(|gx|+|gy|) = 0.5  (en rejilla regular GetShadows da eso).
  // xy = [[x,y],...] coordenadas FÍSICAS; vals = valores; tris = [[a,b,c],...]. Devuelve {gx:[], gy:[]}.
  function meshNormals(xy, vals, tris) {
    var n = xy.length, sx = new Float64Array(n), sy = new Float64Array(n), sw = new Float64Array(n), t, a, b, c;
    for (t = 0; t < tris.length; t++) {
      a = tris[t][0]; b = tris[t][1]; c = tris[t][2];
      var x1 = xy[a][0], y1 = xy[a][1], x2 = xy[b][0], y2 = xy[b][1], x3 = xy[c][0], y3 = xy[c][1];
      var det = (x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1); if (!det) continue;
      var z1 = vals[a], z2 = vals[b], z3 = vals[c];
      var gx = ((z2 - z1) * (y3 - y1) - (z3 - z1) * (y2 - y1)) / det;
      var gy = ((x2 - x1) * (z3 - z1) - (x3 - x1) * (z2 - z1)) / det, A = Math.abs(det);
      sx[a] += gx * A; sy[a] += gy * A; sw[a] += A; sx[b] += gx * A; sy[b] += gy * A; sw[b] += A; sx[c] += gx * A; sy[c] += gy * A; sw[c] += A;
    }
    var m = 0, GX = [], GY = [], i;
    for (i = 0; i < n; i++) { if (sw[i]) { sx[i] /= sw[i]; sy[i] /= sw[i]; } m += Math.abs(sx[i]) + Math.abs(sy[i]); }
    m /= n || 1; var k = m > 0 ? 0.5 / m : 1;
    for (i = 0; i < n; i++) { GX.push(-sx[i] * k); GY.push(-sy[i] * k); }
    return { gx: GX, gy: GY };
  }
  function quadsToTris(q) { var T = []; for (var i = 0; i < q.length; i++) { var e = q[i]; if (e.length === 3) T.push(e); else { T.push([e[0], e[1], e[2]]); T.push([e[0], e[2], e[3]]); } } return T; }

  // Pinta triángulos en un ImageData con interpolación lineal por píxel de (valor, gx, gy) y el color calcpad.
  // img: ImageData; P = [[px,py],...] píxeles del lienzo; vals; nrm = {gx,gy} (o null = sin relieve); tris; vmin, vmax
  function rasterTris(img, P, vals, nrm, tris, vmin, vmax, o) {
    var W = img.width, H = img.height, D = img.data, inv = vmax - vmin; inv = inv ? 1 / inv : 1;
    var sh = shadowsOn(o) && nrm;
    for (var t = 0; t < tris.length; t++) {
      var a = tris[t][0], b = tris[t][1], c = tris[t][2];
      var x1 = P[a][0], y1 = P[a][1], x2 = P[b][0], y2 = P[b][1], x3 = P[c][0], y3 = P[c][1];
      var det = (y2 - y3) * (x1 - x3) + (x3 - x2) * (y1 - y3); if (!det) continue;
      var x0 = Math.max(0, Math.floor(Math.min(x1, x2, x3))), xe = Math.min(W - 1, Math.ceil(Math.max(x1, x2, x3)));
      var y0 = Math.max(0, Math.floor(Math.min(y1, y2, y3))), ye = Math.min(H - 1, Math.ceil(Math.max(y1, y2, y3)));
      var va = (vals[a] - vmin) * inv, vb = (vals[b] - vmin) * inv, vc = (vals[c] - vmin) * inv;
      for (var py = y0; py <= ye; py++) for (var px = x0; px <= xe; px++) {
        var X = px + 0.5, Y = py + 0.5;
        var l1 = ((y2 - y3) * (X - x3) + (x3 - x2) * (Y - y3)) / det, l2 = ((y3 - y1) * (X - x3) + (x1 - x3) * (Y - y3)) / det, l3 = 1 - l1 - l2;
        if (l1 < -1e-9 || l2 < -1e-9 || l3 < -1e-9) continue;
        var v = l1 * va + l2 * vb + l3 * vc, ps = [1, 0];
        if (sh) ps = shade(l1 * nrm.gx[a] + l2 * nrm.gx[b] + l3 * nrm.gx[c], l1 * nrm.gy[a] + l2 * nrm.gy[b] + l3 * nrm.gy[c], o);
        var col = color(v, ps[0], ps[1], o), q = 4 * (py * W + px);
        D[q] = col[0]; D[q + 1] = col[1]; D[q + 2] = col[2]; D[q + 3] = 255;
      }
    }
    return img;
  }

  // Rejilla -> píxeles, port literal de Interpolate + SetBitmapBits (MapPlotter.cs:424-576).
  // Z[i][j] valores en los nudos (i = 0..nx a lo largo de x, j = 0..ny a lo largo de y), size = píxeles por celda.
  // Devuelve {w, h, data: Uint8ClampedArray RGBA}, fila 0 = arriba (y máx).
  function gridPixels(X, Y, Z, size, o) {
    var nx = X.length - 1, ny = Y.length - 1, mn = Infinity, mx = -Infinity, i, j, k, p;
    for (i = 0; i <= nx; i++) for (j = 0; j <= ny; j++) { var z = Z[i][j]; if (isFinite(z)) { if (z < mn) mn = z; if (z > mx) mx = z; } }
    if (o && o.vmin != null) mn = o.vmin; if (o && o.vmax != null) mx = o.vmax;
    var sh = shadowsOn(o), N = sh ? gridNormals(X, Y, Z) : null;
    var delta = mx - mn; delta = delta === 0 ? 1 : 1 / delta;
    var f = 1 / size, nxs = nx * size, nys = ny * size, d = [];
    for (i = 0; i <= nxs; i++) { d.push([]); for (j = 0; j <= nys; j++) d[i].push([0, 0, 0]); }
    var i0 = 0, i1 = 0;
    for (i = 0; i <= nxs; i += size) {
      var j0 = 0, j1 = 0;
      for (j = 0; j <= nys; j += size) {
        d[i][j][0] = (Z[i1][j1] - mn) * delta;
        if (sh) { d[i][j][1] = N.gx[i1][j1]; d[i][j][2] = N.gy[i1][j1]; }
        if (j > 0 && size > 1) for (p = 0; p <= (sh ? 2 : 0); p++) {
          var a0 = d[i][j0][p], a1 = (d[i][j][p] - a0) * f;
          for (k = 1; k < size; k++) { a0 += a1; d[i][j0 + k][p] = a0; }
        }
        j0 = j; ++j1;
      }
      if (i > 0 && size > 1) for (j = 0; j < nys; ++j) for (p = 0; p <= (sh ? 2 : 0); p++) {
        var b0 = d[i0][j][p], b1 = (b0 - d[i][j][p]) * f;
        for (k = 1; k < size; ++k) { b0 -= b1; d[i0 + k][j][p] = b0; }
      }
      i0 = i; ++i1;
    }
    var out = new Uint8ClampedArray(4 * nxs * nys);
    for (i = 0; i < nys; ++i) {
      var n1 = nys - i - 1;
      for (j = 0; j < nxs; ++j) {
        var v = d[j][n1][0]; if (!isFinite(v)) continue;
        var ps = sh ? shade(d[j][n1][1], d[j][n1][2], o) : [1, 0], c = color(v, ps[0], ps[1], o), q = 4 * (i * nxs + j);
        out[q] = c[0]; out[q + 1] = c[1]; out[q + 2] = c[2]; out[q + 3] = 255;
      }
    }
    return { w: nxs, h: nys, data: out, min: mn, max: mx };
  }

  // Campo DENTRO de un Q4 sacado del propio elemento (no de nudos promediados).
  // kind "g": valores en los puntos de Gauss — 4 (2×2, orden (−,−),(+,−),(+,+),(−,+)), 9 (3×3) o 16 (4×4), estos fila a fila (η = −…+ ; ξ = −…+);
  //           4×4 reproduce exacto un campo bicúbico (momentos del BFS); 2×2 exacto hasta bilineal (tensiones del Q4).
  //           se interpolan/extrapolan con Lagrange por los puntos de Gauss (2×2: N_i(ξ√3, η√3), extrapolación estándar a nudos).
  // kind "e": valores nodales DEL elemento (sin promediar), bilineales.
  // u, v en [0,1]: u de nudo 1 → 2 (ξ), v de nudo 1 → 4 (η). Devuelve {ev(u,v), corners[4]}.
  function elemField(vals, kind) {
    var g = vals.map(Number), ev;
    if (kind === "e" || (g.length === 4 && kind !== "g")) {
      ev = function (u, v) { return (1 - u) * (1 - v) * g[0] + u * (1 - v) * g[1] + u * v * g[2] + (1 - u) * v * g[3]; };
    } else if (g.length === 4) {
      var r3 = Math.sqrt(3), sx = [-1, 1, 1, -1], sy = [-1, -1, 1, 1];
      ev = function (u, v) { var X = (2 * u - 1) * r3, Y = (2 * v - 1) * r3, s = 0; for (var i = 0; i < 4; i++) s += 0.25 * (1 + X * sx[i]) * (1 + Y * sy[i]) * g[i]; return s; };
    } else if (g.length === 9 || g.length === 16) {   // 3×3 o 4×4 fila a fila (η = −…+ ; ξ = −…+): Lagrange por los puntos de Gauss-Legendre
      var nG = g.length === 9 ? 3 : 4, q = nG === 3 ? [-Math.sqrt(0.6), 0, Math.sqrt(0.6)] : [-0.8611363115940526, -0.3399810435848563, 0.3399810435848563, 0.8611363115940526];
      var L = function (x) { var r = []; for (var i = 0; i < nG; i++) { var t = 1; for (var k = 0; k < nG; k++) if (k !== i) t *= (x - q[k]) / (q[i] - q[k]); r.push(t); } return r; };
      ev = function (u, v) { var a = L(2 * u - 1), b = L(2 * v - 1), s = 0; for (var j = 0; j < nG; j++) for (var i = 0; i < nG; i++) s += a[i] * b[j] * g[nG * j + i]; return s; };
    } else throw new Error("elemField: se esperan 4, 9 o 16 valores");
    return { ev: ev, corners: [ev(0, 0), ev(1, 0), ev(1, 1), ev(0, 1)], kind: kind || "g", vals: g };
  }

  // FormatNumberHelper con decimals = 2 (OutputWriter.cs:307-343; Plotter usa Writer sin settings -> 2)
  function fmt(d) {
    if (!isFinite(d)) return isNaN(d) ? " Undefined " : (d > 0 ? "+∞" : "-∞");
    var a = Math.abs(d), dec = 2, i;
    if (a < 1e16) {
      if (a >= 1) i = a <= 1e4 ? 0 : Math.min(11, Math.ceil(Math.log10(a)) - 4);
      else i = a === 0 ? 0 : (a < 1e-14 ? -14 : (a < 1e-1 ? Math.floor(Math.log10(a)) : 0));
      if (i >= -2 * dec - 1) {
        if (i === 0) i = a < 1 ? dec + 1 : dec; else if (i > 0) { i = dec - i; if (i < 0) i = 0; } else i = dec - i + 1;
        var s = (+d.toFixed(i)).toString(); return s === "-0" ? "0" : s;
      }
    }
    return d.toExponential(dec).replace(/\.?0+e/, "e").replace("e", "E");
  }
  // 13 marcas de la barra: Min + i·(Max−Min)/12 (MapPlotter.cs:379-391)
  function ticks(vmin, vmax) { var T = [], dy = (vmax - vmin) / NC; for (var i = 0; i <= NC; i++) { var d = vmin + i * dy; if (Math.abs(d) < 1e-8 * Math.abs(dy)) d = 0; T.push(d); } return T; }

  // Barra de color estilo Calcpad sobre un ctx 2D: bandas, borde, 13 rayas y etiquetas a la derecha.
  function colorbar(ctx, x, y, w, h, vmin, vmax, o) {
    o = o || {}; var n = (o.smooth !== undefined ? o.smooth : M.opts.smooth) ? Math.max(100, Math.round(h)) : NC, dh = h / n, i;
    for (i = 0; i < n; i++) { ctx.fillStyle = css((i + 0.5) / n, o); ctx.fillRect(x, y + h - (i + 1) * dh, w, dh + 0.5); }
    ctx.strokeStyle = o.axis || "#000"; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    var T = ticks(vmin, vmax); ctx.fillStyle = o.text || "#000"; ctx.font = o.font || "11px Segoe UI, Arial"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.strokeStyle = o.grid || "rgba(0,0,0,0.35)";
    for (i = 0; i <= NC; i++) { var yy = y + h - i * h / NC; ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); ctx.stroke(); ctx.fillText(fmt(T[i]), x + w + 4, yy); }
  }

  // GLSL (WebGL1) equivalente, con las mismas opciones. Uniformes: cpPal (0..9), cpSm (0/1), cpSh (sombras efectivas 0/1),
  // cpKs, cpLd (luz, ya normalizada). Llamar CalcpadMap.glUniforms(gl, programa) tras useProgram.
  // cpColor(t, p, s): t [0,1], p = dot(N, cpLd), s = cpSpec(N). N en coordenadas de pantalla (x der., y arriba, z al observador).
  var GLSL = [
    "uniform float cpPal;uniform float cpSm;uniform float cpSh;uniform float cpKs;uniform vec3 cpLd;",
    "float cpF(float x){return 1.2247449*x/sqrt(0.5+x*x);}",
    "vec3 cpAbqC(float i){if(i<0.5)return vec3(0.0,0.0,255.0);if(i<1.5)return vec3(0.0,92.0,255.0);if(i<2.5)return vec3(0.0,185.0,255.0);if(i<3.5)return vec3(0.0,255.0,231.0);",
    " if(i<4.5)return vec3(0.0,255.0,139.0);if(i<5.5)return vec3(0.0,255.0,46.0);if(i<6.5)return vec3(46.0,255.0,0.0);if(i<7.5)return vec3(139.0,255.0,0.0);",
    " if(i<8.5)return vec3(231.0,255.0,0.0);if(i<9.5)return vec3(255.0,185.0,0.0);if(i<10.5)return vec3(255.0,92.0,0.0);return vec3(255.0,0.0,0.0);}",
    "vec3 cpAbq(float v){float t=clamp(v,0.0,1.0)*11.0;float i=min(floor(t),10.0);return mix(cpAbqC(i),cpAbqC(i+1.0),t-i)/255.0;}",
    "vec3 cpRgb(float v){float p=cpPal;float n;",
    " if(p<0.5)return vec3(1.0);",
    " if(p<1.5)return vec3((75.0+180.0*v)/255.0);",
    " if(p<2.5){v*=4.0;n=floor(v);v-=n;",
    "  if(n<0.5)return vec3(0.0,pow(v,0.6),1.0);",
    "  if(n<1.5)return vec3(0.0,1.0,1.0-pow(v,1.6666667));",
    "  if(n<2.5)return vec3(pow(v,0.6),1.0,0.0);",
    "  if(n<3.5)return vec3(1.0,1.0-pow(v,1.6666667),0.0);",
    "  return vec3(1.0-0.5*v,0.0,0.0);}",
    " if(p<3.5){v*=3.0;n=floor(v);v-=n;",
    "  if(n<0.5)return vec3(0.0,0.5*(1.0+v),0.5*(1.0-v));",
    "  if(n<1.5)return vec3(v,1.0,0.0);",
    "  if(n<2.5)return vec3(1.0,1.0-0.5*v,0.0);",
    "  return vec3(1.0,0.5*(1.0-v),0.0);}",
    " if(p<4.5)return vec3(0.6+0.4*v,0.2+0.8*v,0.8-0.8*v);",
    " if(p<5.5)return vec3(v,0.4+0.6*cpF(v),0.4-0.2*v*v);",
    " if(p<6.5)return vec3(0.1+0.6*v,0.2+0.75*v,0.8+0.2*v);",
    " if(p<7.5){float v2=v*v;return vec3(0.15+0.85*v2,0.3+0.65*cpF(v),0.15+0.65*(1.0-v2));}",
    " if(p<8.5){float g=v-0.45;return vec3(0.8*cpF(v)+0.2*(1.0-pow(v,4.0)-pow(1.0-v,4.0)),2.0*(0.4-g*g),1.0-0.8*v*v);}",
    " if(p>9.5)return cpAbq(v);",
    " float v6=pow(1.0-v,6.0);return vec3(0.4+0.6*v-0.4*v6,0.9*v*v*v,1.2*(1.0-v)-0.6*v6);}",
    "float cpSpec(vec3 N){if(cpPal<1.5||cpSh<0.5)return 0.0;vec3 H=normalize(cpLd+vec3(0.0,0.0,1.0));float c=dot(N,H);return abs(c)>0.98?pow(abs(c),200.0)*cpKs:0.0;}",
    "vec3 cpColor(float t,float p,float s){t=clamp(t,0.0,1.0);vec3 c=cpSm>0.5?cpRgb(t):cpRgb(min(floor(t*12.0),11.0)/11.0);",
    " if(cpPal>0.5&&cpPal<1.5)return c;",
    " float k=cpSh>0.5?(0.62+0.38*max(p,0.0)):1.0;",   // 3D: ambiente 0.62 + difusa 0.38 (la k de Calcpad 75+180·p es para el relieve 2D; en 3D oscurecía)
    " if(cpPal<0.5)return vec3(k);",
    " c=clamp(c*k,0.0,1.0);return c+(1.0-c)*s;}"
  ].join("\n");
  // En 3D la luz DIFUSA de la superficie va SIEMPRE (si no, se ve plano), sin especular; la opción Shadows solo apaga el relieve 2D.
  function glUniforms(gl, pr, o) {
    var P = M.opts, pal = palOf(o), u = function (n) { return gl.getUniformLocation(pr, n); };
    gl.uniform1f(u("cpPal"), pal); gl.uniform1f(u("cpSm"), P.smooth ? 1 : 0); gl.uniform1f(u("cpSh"), pal === 1 ? 0 : 1);
    gl.uniform1f(u("cpKs"), 0);   // 3D: SIN brillo especular (con la cara de frente a la cámara daba un parche blanquecino); solo luz difusa
    gl.uniform3f(u("cpLd"), -0.2873, 0.3831, 0.8779);   // 3D: luz fija respecto a la cámara (arriba-izquierda-delante)
  }

  var M = {
    NC: NC, COLORS: COLORS, LIGHTS: LIGHTS, PALETTES: PALETTES, LIGHT_NAMES: LIGHT_NAMES, ks: 0.7,
    opts: { pal: 10, light: 0, smooth: false, shadows: null },   // defecto: Abaqus, luz North, 12 bandas, sombras auto
    rgb: rgb, color: color, css: css, cssVal: cssVal, shade: shade, setLight: setLight, setOptions: setOptions, shadowsOn: shadowsOn, glUniforms: glUniforms, palIndex: palIndex, colorsOf: colorsOf, ABQ: ABQ, isName: isName, optsFor: optsFor,
    gridNormals: gridNormals, meshNormals: meshNormals, quadsToTris: quadsToTris, rasterTris: rasterTris, gridPixels: gridPixels, elemField: elemField,
    fmt: fmt, ticks: ticks, colorbar: colorbar, GLSL: GLSL
  };
  setOptions(root.CPM_OPTS || {});
  if (typeof module === "object" && module.exports) module.exports = M;
  root.CalcpadMap = M;
})(typeof globalThis !== "undefined" ? globalThis : this);

/* glplot.js — motor 3D REAL con WebGL crudo sobre <canvas> (sin three.js, sin CDN).
   GPU, depth-test, perspectiva, orbita con el mouse. fill3 = caras; line3 = lineas
   (malla sin deformar, apoyos, flecha de carga, caja de ejes). Embebible inline en figure3$. */
(function (global) {
  var GL3 = {
    st: null,
    etabs: false,   // true = paleta de bandas DISCRETAS de ETABS; false = jet_r suave
    calcpad: true,  // true (defecto) = motor calcpadmap con GL3.palette (defecto "abaqus"; "calcpad" = paletas de Calcpad VM); false vuelve a jet
    palette: "abaqus",
    // paleta de contorno de ETABS — INGENIERIA INVERSA (15 bandas muestreadas de la
    // leyenda real, capture_20260624_174436): magenta(min) -> rojo -> amarillo -> verde -> azul(max)
    pal: [[0.784,0,0.784],[0.894,0,0.392],[1,0,0],[1,0.251,0],[1,0.502,0],[1,0.667,0],
          [1,0.831,0],[1,1,0],[0.502,1,0],[0,1,0],[0,1,0.502],[0,1,1],[0,0.667,1],[0,0.333,1],[0,0,1]],
    _ins: function (el) {                       // inserta un elemento donde esta el <script> actual
      var sc = document.currentScript;
      if (sc && sc.parentNode) sc.parentNode.insertBefore(el, sc); else document.body.appendChild(el);
    },
    figure3: function (id, w, h) {              // el .js CREA el canvas WebGL + un overlay 2D para el texto
      var wrap = document.createElement("div");
      wrap.style.cssText = "position:relative;display:inline-block;vertical-align:top;margin:4px";
      var cv = document.createElement("canvas"); cv.id = id; cv.style.cssText = "display:block;border:1px solid #ccc";
      var ov = document.createElement("canvas"); ov.style.cssText = "position:absolute;left:0;top:0;pointer-events:none";
      var tip = document.createElement("div");   // datatip tipo MATLAB (sigue al cursor, sobre la malla)
      tip.style.cssText = "position:absolute;pointer-events:none;display:none;background:rgba(25,28,32,0.9);color:#fff;font:11px Segoe UI;padding:3px 7px;border-radius:4px;white-space:nowrap;transform:translate(12px,-50%);z-index:5;box-shadow:0 1px 4px rgba(0,0,0,0.3)";
      wrap.appendChild(cv); wrap.appendChild(ov); wrap.appendChild(tip);
      var row = document.createElement("div");   // fila flex: canvas + colorbar SIEMPRE en la misma línea
      row.style.cssText = "display:flex;align-items:flex-start;flex-wrap:nowrap";
      this._ins(row); row.appendChild(wrap);
      var dpr = Math.max(2, window.devicePixelRatio || 1);   // render a >=2x para que no pixele al acercar
      cv.width = w * dpr; cv.height = h * dpr; cv.style.width = w + "px"; cv.style.height = h + "px";
      ov.width = w * dpr; ov.height = h * dpr; ov.style.width = w + "px"; ov.style.height = h + "px";
      var octx = ov.getContext("2d"); octx.scale(dpr, dpr);
      var opt = { preserveDrawingBuffer: true, antialias: true };
      var gl = cv.getContext("webgl", opt) || cv.getContext("experimental-webgl", opt);
      this.st = { gl: gl, cv: cv, octx: octx, w: w, h: h, row: row, verts: [], lverts: [], cverts: [], tverts: [], ticks: [], dpts: [], tip: tip, tipOn: false, tipLabel: "", az: 0.8, el: 0.5, bb: [0, 1, 0, 1, 0, 1], dist: 3 };
      gl.viewport(0, 0, cv.width, cv.height); gl.enable(gl.DEPTH_TEST); gl.clearColor(1, 1, 1, 1);
    },
    tick3: function (x, y, z, t) { this.st.ticks.push({ x: x, y: y, z: z, t: "" + t }); },   // texto 3D (numero/etiqueta) que sigue la rotacion
    datatip: function (label) { this.st.tipOn = true; this.st.tipLabel = "" + label; },      // activa el datatip (hover) tipo MATLAB datacursormode
    datapoint: function (x, y, z, v) { this.st.dpts.push({ x: x, y: y, z: z, v: v }); },      // registra un nudo y su valor para el hover
    cartesian3: function (x0, x1, y0, y1, z0, z1, ndx, ndz) {   // plano cartesiano 3D: caja + numeros X/Z (1 llamada)
      var L = this.st.lverts, c = this.hex("cfd4d8"), i, dx = x1 - x0, dz = z1 - z0;
      function ln(ax, ay, az, bx, by, bz) { L.push(ax, ay, az, c[0], c[1], c[2], bx, by, bz, c[0], c[1], c[2]); }
      ln(x0, y0, z0, x1, y0, z0); ln(x1, y0, z0, x1, y1, z0); ln(x1, y1, z0, x0, y1, z0); ln(x0, y1, z0, x0, y0, z0);
      ln(x0, y0, z1, x1, y0, z1); ln(x1, y0, z1, x1, y1, z1); ln(x1, y1, z1, x0, y1, z1); ln(x0, y1, z1, x0, y0, z1);
      ln(x0, y0, z0, x0, y0, z1); ln(x1, y0, z0, x1, y0, z1); ln(x1, y1, z0, x1, y1, z1); ln(x0, y1, z0, x0, y1, z1);
      for (i = 0; i <= ndx; i++) { var xv = x0 + i * dx / ndx; this.tick3(xv, y0, z0 - dz * 0.05, Math.round(xv)); }
      for (i = 0; i <= ndz; i++) { var zv = z0 + i * dz / ndz; this.tick3(x0 - dx * 0.06, y0, zv, Math.round(zv)); }
      this.tick3((x0 + x1) / 2, y0, z0 - dz * 0.13, "X (ancho, m)");
      this.tick3(x0 - dx * 0.15, y0, (z0 + z1) / 2, "Z (altura, m)");
    },
    _proj2: function (s, x, y, z) {              // proyecta un punto 3D a pixeles de pantalla (con la MVP actual)
      var m = s.mvp, cw = m[3] * x + m[7] * y + m[11] * z + m[15];
      var cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13];
      return [(cx / cw * 0.5 + 0.5) * s.w, (1 - (cy / cw * 0.5 + 0.5)) * s.h];
    },
    _nf: function (v) {                          // formato: notacion cientifica para valores muy chicos/grandes
      var a = Math.abs(v);
      if (a < 1e-12) return "0";
      if (a >= 1e4 || a < 1e-3) return v.toExponential(2);
      if (a < 1) return parseFloat(v.toPrecision(3)).toString();
      return v.toFixed(2);
    },
    colorbar3: function (vmin, vmax, h) {        // el .js CREA el <div> de la barra de color
      var d = document.createElement("div");
      d.style.cssText = "display:inline-flex;vertical-align:top;margin:6px 0 0 10px;font:11px Segoe UI;color:#333";
      function rgb(c){ return "rgb(" + Math.round(c[0]*255) + "," + Math.round(c[1]*255) + "," + Math.round(c[2]*255) + ")"; }
      var grad, lab = "", k, i;
      if (this.calcpad && !this.etabs) {         // barra Calcpad: 12 bandas, 13 marcas (MapPlotter.cs:348-392)
        var CM = global.CalcpadMap, st2 = [], T = CM.ticks(vmin, vmax), po = CM.optsFor(this.palette);
        for (i = 0; i < CM.NC; i++) { var cc = CM.css((i + 0.5) / CM.NC, po), q0 = (i / CM.NC * 100).toFixed(2), q1 = ((i + 1) / CM.NC * 100).toFixed(2); st2.push(cc + " " + q0 + "%", cc + " " + q1 + "%"); }
        grad = "linear-gradient(to top," + st2.join(",") + ")";
        for (k = CM.NC; k >= 0; k--) lab += "<span>" + CM.fmt(T[k]) + "</span>";
      } else if (this.etabs) {                   // BANDAS DISCRETAS con la paleta ETABS (15 colores)
        var N = 15, stops = [];
        for (i = 0; i < N; i++) {                 // cada banda = color solido de la paleta, con corte duro
          var col = rgb(this.pal[i]), p0 = (i / N * 100).toFixed(2), p1 = ((i + 1) / N * 100).toFixed(2);
          stops.push(col + " " + p0 + "%", col + " " + p1 + "%");
        }
        grad = "linear-gradient(to top," + stops.join(",") + ")";
        for (k = N; k >= 0; k--) lab += "<span>" + this._nf(vmin + k / N * (vmax - vmin)) + "</span>";
      } else {                                    // jet suave (didactico)
        grad = "linear-gradient(to top,rgb(128,0,0),rgb(255,0,0),rgb(255,128,0),rgb(255,255,0),rgb(120,255,120),rgb(0,220,255),rgb(0,120,255),rgb(0,0,255),rgb(0,0,140))";
        for (k = 4; k >= 0; k--) lab += "<span>" + this._nf(vmin + k / 4 * (vmax - vmin)) + "</span>";
      }
      d.innerHTML = '<div style="width:18px;height:' + h + 'px;background:' + grad + ';border:1px solid #444"></div>'
        + '<div style="display:flex;flex-direction:column;justify-content:space-between;height:' + h + 'px;margin-left:5px">' + lab + '</div>';
      if (this.st && this.st.row) this.st.row.appendChild(d); else this._ins(d);   // misma fila que el canvas
    },
    view3: function (azd, eld) { var a = azd * 0.0174533, e = eld * 0.0174533; this.st.az = a; this.st.el = e; this.st.rot = this._mul(this._rotX(e - 1.5707963), this._rotZ(-a)); },   // azimut (rotZ) PRIMERO, luego elevacion (rotX): columna vertical sin ladeo, estilo MATLAB view(az,el)
    axis3: function (x0, x1, y0, y1, z0, z1) {
      this.st.bb = [x0, x1, y0, y1, z0, z1]; this.st.verts = []; this.st.lverts = []; this.st.cverts = []; this.st.tverts = []; this.st.ticks = []; this.st.dpts = []; this.st.tipOn = false;
      var dx = x1 - x0, dy = y1 - y0, dz = z1 - z0; this.st.dist = 1.7 * Math.sqrt(dx * dx + dy * dy + dz * dz);
    },
    jet: function (t) {
      t = Math.max(0, Math.min(1, t)); var u = 1 - t;
      function c(z) { return Math.max(0, Math.min(1, 1.5 - Math.abs(4 * u - z))); }
      return [c(3), c(2), c(1)];
    },
    hex: function (s) {
      if (s.charCodeAt(0) === 35) s = s.substr(1);
      if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
      return [parseInt(s.substr(0, 2), 16) / 255, parseInt(s.substr(2, 2), 16) / 255, parseInt(s.substr(4, 2), 16) / 255];
    },
    fill3: function (p, t1, t2, t3, t4) {        // guarda el ESCALAR t por vertice (el shader hace jet suave O bandas ETABS)
      if (t2 === undefined) { t2 = t1; t3 = t1; t4 = t1; }
      var tt = [t1, t2, t3, t4], V = this.st.verts, n = (t1 === t2 && t2 === t3 && t3 === t4) ? 1 : 8, iu, iv;   // v3.5: Q4 BILINEAL en subrejilla n×n (isolineas curvas)
      function bl(u, v) { var w = [(1 - u) * (1 - v), u * (1 - v), u * v, (1 - u) * v], o = [0, 0, 0, 0]; for (var q = 0; q < 4; q++) { o[0] += w[q] * p[3 * q]; o[1] += w[q] * p[3 * q + 1]; o[2] += w[q] * p[3 * q + 2]; o[3] += w[q] * tt[q]; } return o; }
      for (iu = 0; iu < n; iu++) for (iv = 0; iv < n; iv++) { var A = bl(iu / n, iv / n), B = bl((iu + 1) / n, iv / n), C = bl((iu + 1) / n, (iv + 1) / n), D = bl(iu / n, (iv + 1) / n);
        [A, B, C, A, C, D].forEach(function (q) { V.push(q[0], q[1], q[2], q[3], q[3], q[3]); }); }
    },
    fill3c: function (p, col) {                   // cara cuadrilatera de COLOR SOLIDO (= patch 'FaceColor' de MATLAB)
      var c = this.hex(col), idx = [0, 1, 2, 0, 2, 3], i, k, V = this.st.cverts;
      for (i = 0; i < 6; i++) { k = idx[i]; V.push(p[3 * k], p[3 * k + 1], p[3 * k + 2], c[0], c[1], c[2]); }
    },
    cone3: function (cx, cy, z0, z1, r, col) {     // cono color solido (perfil de radios [r 0], como cylinder de MATLAB)
      var c = this.hex(col), V = this.st.cverts, n = 24, i;
      for (i = 0; i < n; i++) {
        var a0 = 2 * Math.PI * i / n, a1 = 2 * Math.PI * (i + 1) / n;
        var x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0);
        var x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
        V.push(x0, y0, z0, c[0], c[1], c[2], x1, y1, z0, c[0], c[1], c[2], cx, cy, z1, c[0], c[1], c[2]);
      }
    },
    fill3a: function (p, col) {                   // cara TRANSLUCIDA de color (= patch 'FaceAlpha' de MATLAB)
      var c = this.hex(col), idx = [0, 1, 2, 0, 2, 3], i, k, V = this.st.tverts;
      for (i = 0; i < 6; i++) { k = idx[i]; V.push(p[3 * k], p[3 * k + 1], p[3 * k + 2], c[0], c[1], c[2]); }
    },
    cone3a: function (cx, cy, z0, z1, r, col) {    // cono TRANSLUCIDO (cono de dano del concreto)
      var c = this.hex(col), V = this.st.tverts, n = 24, i;
      for (i = 0; i < n; i++) {
        var a0 = 2 * Math.PI * i / n, a1 = 2 * Math.PI * (i + 1) / n;
        var x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0);
        var x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
        V.push(x0, y0, z0, c[0], c[1], c[2], x1, y1, z0, c[0], c[1], c[2], cx, cy, z1, c[0], c[1], c[2]);
      }
    },
    line3: function (x1, y1, z1, x2, y2, z2, col) {
      var c = this.hex(col), L = this.st.lverts;
      L.push(x1, y1, z1, c[0], c[1], c[2], x2, y2, z2, c[0], c[1], c[2]);
    },
    point3: function (x, y, z, t, sz) {          // scatter3: marcador 3D = 3 quads cruzados (visible desde cualquier angulo)
      var b = this.st.bb, d = Math.max(b[1] - b[0], b[3] - b[2], b[5] - b[4]) * (sz || 0.015);
      this.fill3([x - d, y - d, z, x + d, y - d, z, x + d, y + d, z, x - d, y + d, z], t, t, t, t);  // plano XY
      this.fill3([x - d, y, z - d, x + d, y, z - d, x + d, y, z + d, x - d, y, z + d], t, t, t, t);  // plano XZ
      this.fill3([x, y - d, z - d, x, y + d, z - d, x, y + d, z + d, x, y - d, z + d], t, t, t, t);  // plano YZ
    },
    quiver3: function (x, y, z, dx, dy, dz, col) {  // vector 3D: tallo + cabeza de flecha (2 lineas)
      this.line3(x, y, z, x + dx, y + dy, z + dz, col);
      var L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, ux = dx / L, uy = dy / L, uz = dz / L, h = L * 0.22;
      var ax = x + dx, ay = y + dy, az = z + dz, px = -uy, py = ux, pz = 0, pl = Math.sqrt(px * px + py * py + pz * pz);
      if (pl < 1e-6) { px = 0; py = -uz; pz = uy; pl = Math.sqrt(py * py + pz * pz) || 1; } px /= pl; py /= pl; pz /= pl;
      this.line3(ax, ay, az, ax - ux * h + px * h * 0.5, ay - uy * h + py * h * 0.5, az - uz * h + pz * h * 0.5, col);
      this.line3(ax, ay, az, ax - ux * h - px * h * 0.5, ay - uy * h - py * h * 0.5, az - uz * h - pz * h * 0.5, col);
    },
    stem3: function (x, y, z, t) {               // tallo 3D vertical (z=0 -> z) + marcador
      this.line3(x, y, 0, x, y, z, "808080"); this.point3(x, y, z, t);
    },
    tri3: function (x1, y1, z1, x2, y2, z2, x3, y3, z3, t1, t2, t3) {  // trisurf/trimesh: cara TRIANGULAR (4o vertice = 3o, degenerado)
      this.fill3([x1, y1, z1, x2, y2, z2, x3, y3, z3, x3, y3, z3], t1, t2, t3 === undefined ? t1 : t3, t3 === undefined ? t1 : t3);
    },
    sphere: function (cx, cy, cz, r, t, nu, nv) {  // esfera completa (loops lat/long -> fill3)
      nu = nu || 16; nv = nv || 10; var i, j, GL = this;
      function P(u, v) { var th = u / nu * 6.28318, ph = v / nv * 3.14159; return [cx + r * Math.sin(ph) * Math.cos(th), cy + r * Math.sin(ph) * Math.sin(th), cz + r * Math.cos(ph)]; }
      for (j = 0; j < nv; j++) for (i = 0; i < nu; i++) { var a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); GL.fill3([a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]], t, t, t, t); }
    },
    cylinder: function (cx, cy, z0, z1, r, t, nu) {  // cilindro (cara lateral) -> fill3
      nu = nu || 20; var i; for (i = 0; i < nu; i++) { var a0 = i / nu * 6.28318, a1 = (i + 1) / nu * 6.28318, x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0), x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1); this.fill3([x0, y0, z0, x1, y1, z0, x1, y1, z1, x0, y0, z1], t, t, t, t); }
    },
    cylinder3c: function (cx, cy, z0, z1, r, col, nu) {  // cilindro de COLOR SOLIDO (pernos/varillas grises, como surf 'FaceColor' de MATLAB)
      nu = nu || 18; for (var i = 0; i < nu; i++) { var a0 = i / nu * 6.28318, a1 = (i + 1) / nu * 6.28318, x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0), x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1); this.fill3c([x0, y0, z0, x1, y1, z0, x1, y1, z1, x0, y0, z1], col); }
    },
    light: false,                                          // iluminacion 3D (GL3.lighting / lighting$ en el .cpd)
    lighting: function (on) { this.light = !(on === 0 || on === "off" || on === "none" || on === false); },
    shading: function (m) { this.light = !(m === "none" || m === "off" || m === 0); },   // flat/interp -> con luz
    render3: function () {
      var s = this.st, gl = s.gl, GL3 = this;
      gl.getExtension("OES_standard_derivatives");          // normal por derivadas de pantalla (para iluminar)
      var vs = "attribute vec3 a;attribute vec3 c;uniform mat4 m;varying vec3 v;varying vec3 vp;void main(){gl_Position=m*vec4(a,1.0);v=c;vp=a;}";
      // uMode: 0=jet suave · 1=bandas DISCRETAS con la paleta ETABS · 2=linea (rgb directo). uLight: 0/1 iluminacion difusa.
      var fs = "#extension GL_OES_standard_derivatives : enable\n"
        + "precision highp float;varying vec3 v;varying vec3 vp;uniform float uMode;uniform float uLight;uniform float uAlpha;uniform vec3 pal[15];uniform float uCpd;\n"
        + global.CalcpadMap.GLSL + "\n"
        + "void main(){"
        + " if(uMode>2.5){vec3 cc=v; if(uLight>0.5){vec3 Nn=normalize(cross(dFdx(vp),dFdy(vp)));vec3 Ll=normalize(vec3(0.4,0.5,0.85));cc=cc*(0.55+0.45*abs(dot(Nn,Ll)));} gl_FragColor=vec4(cc,uAlpha);return;}" // modo 3: rgb solido + luz + alpha
        + " if(uMode>1.5){gl_FragColor=vec4(v,1.0);return;}" // lineas: rgb directo, sin luz
        + " float t=clamp(v.r,0.0,1.0); vec3 col;"
        + " if(uCpd>0.5&&uMode<0.5){ vec3 Nc=normalize(cross(dFdx(vp),dFdy(vp))); if(Nc.z<0.0)Nc=-Nc;"
        + "   col=uLight>0.5?cpColor(t,dot(Nc,cpLd),cpSpec(Nc)):cpColor(t,1.0,0.0); gl_FragColor=vec4(col,1.0); return; }"
        + " if(uMode>0.5){"                                  // BANDAS ETABS: indexar la paleta de 15 colores
        + "   int bi=int(clamp(floor(t*15.0),0.0,14.0)); col=pal[0];"
        + "   for(int i=0;i<15;i++){ if(i<=bi) col=pal[i]; } }"
        + " else { float u=1.0-t;"                           // jet suave (didactico)
        + "   col=vec3(clamp(1.5-abs(4.0*u-3.0),0.0,1.0),clamp(1.5-abs(4.0*u-2.0),0.0,1.0),clamp(1.5-abs(4.0*u-1.0),0.0,1.0)); }"
        + " if(uLight>0.5){"                                 // luz difusa: normal de la cara = cross de las derivadas
        + "   vec3 N=normalize(cross(dFdx(vp),dFdy(vp))); vec3 L=normalize(vec3(0.4,0.5,0.85));"
        + "   col=col*(0.55+0.45*abs(dot(N,L))); }"          // dos caras (abs): ambiente 0.55 + difuso 0.45
        + " gl_FragColor=vec4(col,1.0);}";
      function sh(t, src) { var o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); return o; }
      var pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(pr); gl.useProgram(pr); s.pr = pr;
      s.um = gl.getUniformLocation(pr, "m"); s.la = gl.getAttribLocation(pr, "a"); s.lc = gl.getAttribLocation(pr, "c");
      global.CalcpadMap.glUniforms(gl, pr, global.CalcpadMap.optsFor(GL3.palette)); s.ucpd = gl.getUniformLocation(pr, "uCpd"); s.umode = gl.getUniformLocation(pr, "uMode"); s.ulight = gl.getUniformLocation(pr, "uLight"); s.ualpha = gl.getUniformLocation(pr, "uAlpha");
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);   // para caras translucidas
      var P = this.pal, pf = []; for (var pi = 0; pi < 15; pi++) { pf.push(P[pi][0], P[pi][1], P[pi][2]); }
      gl.uniform3fv(gl.getUniformLocation(pr, "pal"), new Float32Array(pf));
      s.tb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, s.tb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(s.verts), gl.STATIC_DRAW); s.nv = s.verts.length / 6;
      s.lb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, s.lb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(s.lverts), gl.STATIC_DRAW); s.nl = s.lverts.length / 6;
      s.cb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, s.cb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(s.cverts), gl.STATIC_DRAW); s.ncf = s.cverts.length / 6;
      s.tb2 = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, s.tb2); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(s.tverts), gl.STATIC_DRAW); s.ntf = s.tverts.length / 6;
      var draw = function () { GL3._draw(s); }; s.draw = draw; draw();
      var cv = s.cv, drag = false, panning = false, px = 0, py = 0; cv.style.cursor = "grab";
      cv.oncontextmenu = function (e) { e.preventDefault(); };   // permitir arrastrar con boton derecho (pan)
      cv.onmousedown = function (e) { drag = true; panning = e.shiftKey || e.button === 2; px = e.clientX; py = e.clientY; cv.style.cursor = panning ? "move" : "grabbing"; e.preventDefault(); };
      cv.onmousemove = function (e) {
        if (drag && panning) {                        // PAN (shift o boton derecho): desplaza el centro en pantalla
          s.panx = (s.panx || 0) + (e.clientX - px) * s.dist * 0.0022; s.pany = (s.pany || 0) - (e.clientY - py) * s.dist * 0.0022;
          px = e.clientX; py = e.clientY; draw(); return;
        }
        if (drag) {                                   // TRACKBALL: rotación incremental en TODOS los sentidos
          var dx = (e.clientX - px) * 0.01, dy = (e.clientY - py) * 0.01; px = e.clientX; py = e.clientY;
          var dR = GL3._mul(GL3._rotX(dy), GL3._rotY(dx));
          s.rot = GL3._mul(dR, s.rot); draw(); return;
        }
        if (!s.tipOn || !s.dpts.length || !s.mvp) return;   // hover: nudo más cercano al cursor → datatip
        var r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, best = -1, bd = 324, i, p, dx, dy;
        for (i = 0; i < s.dpts.length; i++) { p = GL3._proj2(s, s.dpts[i].x, s.dpts[i].y, s.dpts[i].z); dx = p[0] - mx; dy = p[1] - my; if (dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; best = i; } }
        if (best >= 0) { var dp = s.dpts[best], pp = GL3._proj2(s, dp.x, dp.y, dp.z); s.tip.style.display = "block"; s.tip.style.left = pp[0] + "px"; s.tip.style.top = pp[1] + "px"; s.tip.innerHTML = (s.tipLabel ? s.tipLabel + " = " : "") + GL3._nf(dp.v); }
        else s.tip.style.display = "none";
      };
      var up = function () { drag = false; cv.style.cursor = "grab"; if (s.tip) s.tip.style.display = "none"; };
      cv.onmouseup = up; cv.onmouseleave = up;
      cv.onwheel = function (e) { s.dist *= e.deltaY > 0 ? 1.1 : 0.9; draw(); e.preventDefault(); };
    },
    _attr: function (s, b) {
      var gl = s.gl; gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.enableVertexAttribArray(s.la); gl.vertexAttribPointer(s.la, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(s.lc); gl.vertexAttribPointer(s.lc, 3, gl.FLOAT, false, 24, 12);
    },
    _draw: function (s) {
      var gl = s.gl; gl.clearColor(0.07, 0.08, 0.10, 1.0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);   // fondo oscuro (los translucidos resaltan)
      var b = s.bb, cx = (b[0] + b[1]) / 2, cy = (b[2] + b[3]) / 2, cz = (b[4] + b[5]) / 2;
      // TRACKBALL: rotación libre acumulada en s.rot (todos los sentidos). V = pull-back · rot · centrar.
      if (!s.rot) s.rot = this._mul(this._rotX(-1.2566), this._rotZ(-0.6632));   // vista iso inicial (modelo Z-up): el=18, az=38 (rotX·rotZ, sin ladeo)
      var V = this._mul(this._trans(s.panx || 0, s.pany || 0, -s.dist), this._mul(s.rot, this._trans(-cx, -cy, -cz)));
      var P = this._persp(0.8, s.w / s.h, 0.01, s.dist * 12);
      s.mvp = this._mul(P, V);
      gl.uniformMatrix4fv(s.um, false, s.mvp);
      gl.uniform1f(s.umode, GL3.etabs ? 1 : 0);                 // caras: jet suave o bandas ETABS
      gl.uniform1f(s.ucpd, GL3.calcpad && !GL3.etabs ? 1 : 0); global.CalcpadMap.glUniforms(gl, s.pr, global.CalcpadMap.optsFor(GL3.palette));  // caras: mapa Calcpad (defecto)
      gl.uniform1f(s.ulight, GL3.light ? 1 : 0);                // iluminacion difusa on/off
      gl.uniform1f(s.ualpha, 1.0);                              // opaco por defecto
      this._attr(s, s.tb); gl.drawArrays(gl.TRIANGLES, 0, s.nv);
      if (s.ncf > 0) { gl.uniform1f(s.umode, 3); gl.uniform1f(s.ulight, 1); this._attr(s, s.cb); gl.drawArrays(gl.TRIANGLES, 0, s.ncf); }  // caras SOLIDAS rgb + luz (fill3c/cone3)
      if (s.nl > 0) { gl.uniform1f(s.umode, 2); this._attr(s, s.lb); gl.drawArrays(gl.LINES, 0, s.nl); }  // lineas: rgb directo
      if (s.ntf > 0) { gl.uniform1f(s.umode, 3); gl.uniform1f(s.ulight, 1); gl.uniform1f(s.ualpha, 0.13); gl.depthMask(false); this._attr(s, s.tb2); gl.drawArrays(gl.TRIANGLES, 0, s.ntf); gl.depthMask(true); gl.uniform1f(s.ualpha, 1.0); }  // caras TRANSLUCIDAS al final (blending)
      var oc = s.octx; oc.clearRect(0, 0, s.w, s.h);
      if (s.ticks.length) {
        oc.fillStyle = "#444"; oc.font = "11px Segoe UI"; oc.textAlign = "center"; oc.textBaseline = "middle";
        for (var i = 0; i < s.ticks.length; i++) { var k = s.ticks[i], p = this._proj2(s, k.x, k.y, k.z); oc.fillText(k.t, p[0], p[1]); }
      }
    },
    _persp: function (fy, a, n, f) {
      var t = 1 / Math.tan(fy / 2), nf = 1 / (n - f);
      return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) * nf, -1, 0, 0, 2 * f * n * nf, 0];
    },
    _look: function (e, c, u) {
      var z0 = e[0] - c[0], z1 = e[1] - c[1], z2 = e[2] - c[2], zl = 1 / Math.sqrt(z0 * z0 + z1 * z1 + z2 * z2);
      z0 *= zl; z1 *= zl; z2 *= zl;
      var x0 = u[1] * z2 - u[2] * z1, x1 = u[2] * z0 - u[0] * z2, x2 = u[0] * z1 - u[1] * z0, xl = Math.sqrt(x0 * x0 + x1 * x1 + x2 * x2);
      if (xl) { xl = 1 / xl; x0 *= xl; x1 *= xl; x2 *= xl; }
      var y0 = z1 * x2 - z2 * x1, y1 = z2 * x0 - z0 * x2, y2 = z0 * x1 - z1 * x0;
      return [x0, y0, z0, 0, x1, y1, z1, 0, x2, y2, z2, 0, -(x0 * e[0] + x1 * e[1] + x2 * e[2]), -(y0 * e[0] + y1 * e[1] + y2 * e[2]), -(z0 * e[0] + z1 * e[1] + z2 * e[2]), 1];
    },
    _mul: function (a, b) {
      var o = new Array(16), c, r, k;
      for (c = 0; c < 4; c++) for (r = 0; r < 4; r++) { var s = 0; for (k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; }
      return o;
    },
    _trans: function (x, y, z) { return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]; },          // column-major
    _rotX: function (a) { var c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; },
    _rotY: function (a) { var c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; },
    _rotZ: function (a) { var c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
  };
  global.GL3 = GL3;
})(window);

/* ===== FE3 v1 (mlplot v3.1, 2026-12-08): MODELO FEM 3D con WebGL — SOLIDOS (hex8 / box), PLACAS con espesor
   (shell4 / tri, extruidas +-t/2 segun la normal), BARRAS con seccion real (rect b x h, circular d, perfil I) y
   orientacion, lineas finas, flechas de fuerza/reaccion 3D, presion sobre una cara. Color INTERPOLADO por pixel
   (mapa en textura), barra de color continua, ORBITA (arrastrar), ZOOM (rueda), PAN (der./Mayus), doble clic =
   encuadrar, HOVER (parte, elemento, nudo, valor en el cursor). Caras interiores compartidas: ocultas.
   Deformada opcional: factor 0 por defecto (estado de equilibrio). Flujo .cpd: model3$ ... endfig$ (se dibuja solo). */
(function (global) {
  var FE3_V = 2;
  function patchGL3() {                          // view3$ (GL3.view3) tambien orienta la figura FE3 activa
    var G = global.GL3; if (!G || G._fe3p) return; G._fe3p = true;
    var v0 = G.view3, f0 = G.figure3;
    G.view3 = function (a, e) { if (global.FE3 && FE3.act) return FE3.view(a, e); return v0.call(G, a, e); };
    G.figure3 = function () { if (global.FE3) FE3.act = false; return f0.apply(G, arguments); };
  }
  patchGL3();
  if (global.FE3 && global.FE3._v === FE3_V) return;
  function dark() { return !!global.HK_DARK; }
  // ---- mapas de color: [pos, r, g, b] ; sufijo _r = invertido ----
  var ST = {
    jet: [[0, 0, 0, .5], [.125, 0, 0, 1], [.375, 0, 1, 1], [.625, 1, 1, 0], [.875, 1, 0, 0], [1, .5, 0, 0]],
    parula: [[0, .208, .166, .529], [.2, .02, .42, .88], [.4, .08, .6, .75], [.6, .35, .74, .45], [.8, .85, .73, .24], [1, .976, .984, .055]],
    viridis: [[0, .267, .005, .329], [.25, .229, .322, .546], [.5, .128, .567, .551], [.75, .369, .789, .383], [1, .993, .906, .144]],
    turbo: [[0, .19, .07, .23], [.13, .27, .42, .89], [.25, .16, .73, .87], [.38, .14, .93, .6], [.5, .64, .99, .24], [.63, .93, .81, .23], [.75, .99, .55, .12], [.88, .85, .22, .03], [1, .48, .02, .01]],
    hot: [[0, .04, 0, 0], [.37, 1, 0, 0], [.75, 1, 1, 0], [1, 1, 1, 1]],
    cool: [[0, 0, 1, 1], [1, 1, 0, 1]],
    copper: [[0, 0, 0, 0], [.8, 1, .62, .4], [1, 1, .78, .5]],
    gray: [[0, .1, .1, .1], [1, .95, .95, .95]],
    blues: [[0, .97, .98, 1], [.5, .42, .68, .84], [1, .03, .19, .42]],
    reds: [[0, 1, .96, .94], [.5, .98, .42, .29], [1, .4, 0, .05]],
    coolwarm: [[0, .23, .3, .75], [.5, .87, .87, .87], [1, .71, .02, .15]]
  };
  function isMap(n) { n = ("" + (n || "")).toLowerCase().replace(/_r$/, ""); return !!ST[n] || n === "calcpad" || n === "abaqus"; }
  function cmap(name, t) {
    name = ("" + (name || "abaqus")).toLowerCase(); var rv = /_r$/.test(name); if (rv) name = name.slice(0, -2);
    if (name === "calcpad" || name === "abaqus") { var cc = global.CalcpadMap.color(rv ? 1 - t : t, 1, 0, global.CalcpadMap.optsFor(name)); return [cc[0] / 255, cc[1] / 255, cc[2] / 255]; }   // banda plana Calcpad
    var S = ST[name] || ST.jet, i; if (rv) t = 1 - t; t = t < 0 ? 0 : (t > 1 ? 1 : t);
    for (i = 1; i < S.length; i++) if (t <= S[i][0]) { var a = S[i - 1], b = S[i], u = (t - a[0]) / ((b[0] - a[0]) || 1); return [a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, a[3] + (b[3] - a[3]) * u]; }
    var l = S[S.length - 1]; return [l[1], l[2], l[3]];
  }
  var _pc = null;
  function rgb(col) {                              // cualquier color CSS (nombre, #hex, rgb) -> [r,g,b] 0..1
    var s = ("" + (col == null ? "" : col)).trim(); if (!s) return [.62, .64, .68];
    if (!_pc) _pc = document.createElement("canvas").getContext("2d");
    _pc.fillStyle = "#9ea3ad"; _pc.fillStyle = s; var h = _pc.fillStyle;
    if (h[0] === "#") return [parseInt(h.substr(1, 2), 16) / 255, parseInt(h.substr(3, 2), 16) / 255, parseInt(h.substr(5, 2), 16) / 255];
    var m = h.match(/[\d.]+/g); return m ? [m[0] / 255, m[1] / 255, m[2] / 255] : [.62, .64, .68];
  }
  function css(c) { return "rgb(" + Math.round(c[0] * 255) + "," + Math.round(c[1] * 255) + "," + Math.round(c[2] * 255) + ")"; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function scl(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function crs(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function len(a) { return Math.sqrt(dot(a, a)); }
  function nrm(a) { var l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function nf(v) {
    if (v == null || !isFinite(v)) return "-"; var a = Math.abs(v); if (a < 1e-12) return "0";
    if (a >= 1e5 || a < 1e-3) return v.toExponential(3); return parseFloat(v.toPrecision(4)).toString();
  }
  function N(v) { var x = +("" + v).replace("−", "-"); return isFinite(x) ? x : 0; }
  var HEXF = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];   // caras del hexaedro (nudos 1-4 abajo, 5-8 arriba)

  var FE3 = {
    _v: FE3_V, figs: {}, cur: null, act: false,
    S: function () { return this.figs[this.cur]; },
    figure: function (id, w, h) {
      w = N(w) || 640; h = N(h) || 440;
      var wrap = document.createElement("div");
      wrap.style.cssText = "position:relative;display:inline-block;vertical-align:top;margin:4px";
      var cv = document.createElement("canvas"); cv.id = id;
      cv.style.cssText = "display:block;border:1px solid #ccc;width:" + w + "px;height:" + h + "px;background:" + (dark() ? "#1a1712" : "#FFFDF6") + ";touch-action:none;cursor:grab";
      var ov = document.createElement("canvas"); ov.style.cssText = "position:absolute;left:0;top:0;pointer-events:none;width:" + w + "px;height:" + h + "px";
      var tip = document.createElement("div");
      tip.style.cssText = "position:absolute;pointer-events:none;display:none;background:rgba(25,28,32,0.92);color:#fff;font:11px Segoe UI;padding:4px 8px;border-radius:4px;white-space:nowrap;z-index:5;box-shadow:0 1px 4px rgba(0,0,0,0.3);line-height:1.35";
      wrap.appendChild(cv); wrap.appendChild(ov); wrap.appendChild(tip);
      var sc = document.currentScript;
      if (sc && sc.parentNode) sc.parentNode.insertBefore(wrap, sc); else document.body.appendChild(wrap);
      var dpr = Math.max(2, global.devicePixelRatio || 1);
      cv.width = w * dpr; cv.height = h * dpr; ov.width = w * dpr; ov.height = h * dpr;
      var octx = ov.getContext("2d"); octx.scale(dpr, dpr);
      var s = { id: id, w: w, h: h, dpr: dpr, wrap: wrap, cv: cv, ov: ov, octx: octx, tip: tip,
        nodes: [], parts: [], wires: [], arrows: [], texts: [], cps: [], dots: [], sups: [],
        sec: { k: "rect", b: 0.3, h: 0.5, tf: 0, tw: 0 }, ori: null, fac: null, ghost: 1, clim: null, shade: "interp", edges: true,
        ttl: "", az: -37.5, el: 30, s: 1, ox: 0, oy: 0 };
      this.figs[id] = s; this.cur = id; this.act = true;
      this.part("", "abaqus", "");
      var me = this; setTimeout(function () { try { me._build(s); } catch (e) { if (global.console) console.error("FE3: " + e.message); } }, 0);
    },
    // ---------------- datos ----------------
    view: function (az, el) { var s = this.S(); s.az = N(az); s.el = N(el); },
    title: function (t) { this.S().ttl = "" + t; },
    nums: function (nn, ne, box) { var s = this.S(); s.nn = +nn; s.ne = +ne; s.nbox = +box || 0; },   // box = 1: recuadro azul (estilo anterior); defecto texto simple   // numeros de nudos (rojo) y elementos (azul) en 3D
    deform: function (f) { var s = this.S(); s.fac = (f === "auto" || N(f) < 0) ? null : N(f); },   // v3.2: deform3$(-1) = factor automatico (por defecto si hay u)
    ghost: function (on) { this.S().ghost = (on === 0 || on === "0" || on === "off") ? 0 : 1; },   // sin deformar en gris tenue
    caxis: function (a, b) { a = N(a); b = N(b); this.S().clim = b > a ? [a, b] : null; },
    mesh: function (f, a, b) { this.deform(f); this.caxis(a, b); },
    shading: function (m) { this.S().shade = ("" + m).toLowerCase(); },
    edgesOn: function (on) { this.S().edges = !(on === 0 || on === "0" || on === "off"); },
    part: function (label, cm, field) {
      var s = this.S(), P = s.parts[s.parts.length - 1];
      var p = { label: "" + (label || ""), cmap: "" + (cm || "abaqus"), field: "" + (field || ""), items: [], n: 0 };
      if (P && !P.items.length && !P.label) s.parts[s.parts.length - 1] = p; else s.parts.push(p);
    },
    _P: function () { var s = this.S(); return s.parts[s.parts.length - 1]; },
    node: function (x, y, z, v, ux, uy, uz) { this.S().nodes.push({ p: [N(x), N(y), N(z)], u: [N(ux), N(uy), N(uz)], v: N(v) }); },
    hex: function (n) { this._P().items.push({ k: "hex", n: n.map(N) }); },
    hex8: function (p, v) { var P = []; for (var i = 0; i < 8; i++) P.push([N(p[3 * i]), N(p[3 * i + 1]), N(p[3 * i + 2])]); this._P().items.push({ k: "hex", P: P, V: v.map(N) }); },
    box: function (x0, y0, z0, x1, y1, z1, v) {
      x0 = N(x0); y0 = N(y0); z0 = N(z0); x1 = N(x1); y1 = N(y1); z1 = N(z1);
      var P = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
      var num = isFinite(+("" + v).replace("−", "-")) && ("" + v).trim() !== "";
      this._P().items.push(num ? { k: "hex", P: P, V: [N(v), N(v), N(v), N(v), N(v), N(v), N(v), N(v)] } : { k: "hex", P: P, V: null, col: rgb(v) });
    },
    shell: function (n, t) { this._P().items.push({ k: "shell", n: n.map(N), t: N(t) }); },
    shellg: function (n, g) { this._P().items.push({ k: "shell", n: n.map(N), t: 0, EF: g.map(N), EK: "g" }); },   // v3.4: lamina con valores en los PUNTOS DE GAUSS (4 = 2×2 o 9 = 3×3)
    shelle: function (n, v) { this._P().items.push({ k: "shell", n: n.map(N), t: 0, EF: v.map(N), EK: "e" }); },   // v3.4: lamina con valores nodales DEL ELEMENTO (sin promediar)
    fieldmode: function (m) { m = ("" + m).toLowerCase(); this.S().fmode = /^(av|prom|nod|suave|smooth)/.test(m) ? "avg" : "elem"; },   // avg (DEFECTO: promediado nodal, suave como Calcpad) | elem (campo del elemento desde Gauss, con saltos)   // t = 0 (o sin t): LAMINA ; t > 0: placa extruida +-t/2
    quad3: function (p, t, v) {
      var P = [], k = p.length / 3; for (var i = 0; i < k; i++) P.push([N(p[3 * i]), N(p[3 * i + 1]), N(p[3 * i + 2])]);
      this._P().items.push({ k: "shell", P: P, t: N(t), V: v.map(N) });
    },
    section: function (k, b, h, tf, tw) { this.S().sec = { k: ("" + k).toLowerCase(), b: N(b), h: N(h), tf: N(tf), tw: N(tw) }; },
    orient: function (x, y, z) { var v = [N(x), N(y), N(z)]; this.S().ori = len(v) > 0 ? v : null; },
    bar: function (x1, y1, z1, x2, y2, z2, v1, v2) {
      var s = this.S(); this._P().items.push({ k: "bar", A: [N(x1), N(y1), N(z1)], B: [N(x2), N(y2), N(z2)], v: [N(v1), N(v2)], sec: s.sec, ori: s.ori });
    },
    barn: function (n1, n2, v1, v2) { var s = this.S(); this._P().items.push({ k: "bar", n: [N(n1), N(n2)], v: [N(v1), N(v2)], sec: s.sec, ori: s.ori }); },
    wire: function (x1, y1, z1, x2, y2, z2, col) { this.S().wires.push({ a: [N(x1), N(y1), N(z1)], b: [N(x2), N(y2), N(z2)], c: rgb(col) }); },
    arrow: function (x, y, z, dx, dy, dz, F, col, label, notext) {   // flecha con la PUNTA en (x,y,z); d = vector (direccion y largo en unidades del modelo)
      this.S().arrows.push({ tip: [N(x), N(y), N(z)], d: [N(dx), N(dy), N(dz)], F: N(F), c: rgb(col), lab: "" + (label || ""), cp: notext ? 1 : 0 });
    },
    text: function (x, y, z, t, col) { this.S().texts.push({ p: [N(x), N(y), N(z)], t: "" + t, c: "" + (col || "") }); },
    support: function (x, y, z, tipo, dz) {                // APOYO 3D con su simbolo: simple/pin = cono (w = 0) ; roller = cono + rodillo ; fixed = bloque empotrado ; dz = lado del suelo (-1 abajo)
      this.S().sups.push({ p: [N(x), N(y), N(z)], k: ("" + (tipo || "pin")).toLowerCase(), s: N(dz) || -1 });
    },
    dot: function (x, y, z, col, label) { this.S().dots.push({ p: [N(x), N(y), N(z)], c: rgb(col || "#d62728"), lab: "" + (label || "") }); },
    cnode: function (k, col) { var s = this.S(); s.dots.push({ n: N(k), c: rgb(col || "#d62728"), lab: "nudo de contacto " + N(k) }); },
    cp: function (x, y, z, nx, ny, nz, p) { this.S().cps.push({ p: [N(x), N(y), N(z)], n: nrm([N(nx), N(ny), N(nz)]), v: N(p) }); },
    cpress: function (L, col, label) {                     // flechas de presion: compresion EMPUJA la cara (punta en la cara, desde afuera segun n)
      var s = this.S(), c = s.cps, pm = 0, i; L = N(L) || 0.1;
      for (i = 0; i < c.length; i++) pm = Math.max(pm, Math.abs(c[i].v));
      var prev = null, cc = rgb(col || "#d62728"), lab = "" + (label || "p"), pq = null, pv = 0, prt = { label: "diagrama de " + lab, cmap: "jet", field: lab, items: [], n: 0, diag: 1 };
      for (i = 0; i < c.length; i++) {
        var q = c[i], l = pm > 0 ? L * Math.abs(q.v) / pm : 0, tail;
        if (l > 1e-9 * L) {
          if (q.v > 0) { tail = add(q.p, scl(q.n, l)); s.arrows.push({ tip: q.p, d: scl(q.n, -l), F: q.v, c: cc, lab: lab, cp: 1 }); }
          else { tail = q.p; s.arrows.push({ tip: add(q.p, scl(q.n, l)), d: scl(q.n, l), F: q.v, c: cc, lab: lab, cp: 1 }); }
        } else { tail = q.p; s.dots.push({ p: q.p, c: cc, lab: lab + " = 0", small: 1 }); }
        var e = q.v > 0 ? tail : add(q.p, scl(q.n, l));
        if (prev) { s.wires.push({ a: prev, b: e, c: cc }); prt.items.push({ k: "face", P: [pq, q.p, e, prev], V: [pv, q.v, q.v, pv] }); }   // diagrama RELLENO coloreado por p (solo en la franja de la cara)
        prev = e; pq = q.p; pv = q.v;
      }
      if (prt.items.length) s.parts.unshift(prt);       // al inicio: la parte "actual" (la ultima) no cambia
      s.cps = [];
    },
    // ---------------- geometria ----------------
    _build: function (s) {
      var ML = this, i, j, k, f = s.fac;
      if (f === null || f === undefined) {          // v3.2: factor automatico = la mayor u se dibuja como ~15 % de la diagonal del modelo (numero redondo 1-2-5)
        var umax = 0, b0 = [1e30, -1e30, 1e30, -1e30, 1e30, -1e30];
        s.nodes.forEach(function (n) { var uu = Math.sqrt(n.u[0] * n.u[0] + n.u[1] * n.u[1] + n.u[2] * n.u[2]); if (uu > umax) umax = uu;
          for (var qq = 0; qq < 3; qq++) { if (n.p[qq] < b0[2 * qq]) b0[2 * qq] = n.p[qq]; if (n.p[qq] > b0[2 * qq + 1]) b0[2 * qq + 1] = n.p[qq]; } });
        var Dm = s.nodes.length ? Math.sqrt(Math.pow(b0[1] - b0[0], 2) + Math.pow(b0[3] - b0[2], 2) + Math.pow(b0[5] - b0[4], 2)) : 0;
        f = 0; if (umax > 0 && Dm > 0) { var fr = 0.15 * Dm / umax, e10 = Math.pow(10, Math.floor(Math.log10(fr))), mm = fr / e10; f = (mm < 1.5 ? 1 : mm < 3.5 ? 2 : mm < 7.5 ? 5 : 10) * e10; }
      }
      s.facUsed = f;
      var X = s.nodes.map(function (n) { return [n.p[0] + f * n.u[0], n.p[1] + f * n.u[1], n.p[2] + f * n.u[2]]; });
      function nd(id) { return X[id - 1] || [0, 0, 0]; }
      function nv(id) { var n = s.nodes[id - 1]; return n ? n.v : 0; }
      // tamano del modelo (para tolerancias y grosor de flechas)
      var bb = [1e30, -1e30, 1e30, -1e30, 1e30, -1e30];
      function grow(p) { for (var q = 0; q < 3; q++) { if (p[q] < bb[2 * q]) bb[2 * q] = p[q]; if (p[q] > bb[2 * q + 1]) bb[2 * q + 1] = p[q]; } }
      X.forEach(grow);
      s.parts.forEach(function (P) { P.items.forEach(function (it) { if (it.P) it.P.forEach(grow); if (it.A) { grow(it.A); grow(it.B); } }); });
      s.wires.forEach(function (w) { grow(w.a); grow(w.b); });
      s.arrows.forEach(function (a) { grow(a.tip); grow(sub(a.tip, a.d)); });
      s.texts.forEach(function (t) { grow(t.p); }); s.dots.forEach(function (d) { if (d.p) grow(d.p); });
      s.sups.forEach(function (sp) { grow(sp.p); });
      if (bb[0] > bb[1]) bb = [0, 1, 0, 1, 0, 1];
      var D = Math.sqrt(Math.pow(bb[1] - bb[0], 2) + Math.pow(bb[3] - bb[2], 2) + Math.pow(bb[5] - bb[4], 2)) || 1;
      s.D = D; var tol = D * 1e-6;
      function key(p) { return Math.round(p[0] / tol) + "," + Math.round(p[1] / tol) + "," + Math.round(p[2] / tol); }
      // normales nodales de placas (promedio por parte, con signo consistente)
      var F = [];                                    // caras del modelo: {X:[pts], V:[vals]|null, col, pi, el, typ, nid:[], dd, sn:[normales]|null, ne}
      s.parts.forEach(function (P, pi) {
        var solid = !isMap(P.cmap), pc = solid ? rgb(P.cmap) : null, nn = {};
        P.items.forEach(function (it) {
          if (it.k === "shell" && it.n) {
            var q = it.n.map(nd), en = nrm(q.length === 4 ? crs(sub(q[2], q[0]), sub(q[3], q[1])) : crs(sub(q[1], q[0]), sub(q[2], q[0])));
            it.n.forEach(function (id) { var a = nn[id]; if (!a) nn[id] = en.slice(); else { var sg = dot(a, en) < 0 ? -1 : 1; nn[id] = add(a, scl(en, sg)); } });
          }
        });
        var el = 0;
        P.items.forEach(function (it) {
          el++; var col = it.col || pc;
          if (it.k === "hex") {
            var Q = it.P || it.n.map(nd), V = it.V || (it.n ? it.n.map(nv) : null), ids = it.n || null;
            HEXF.forEach(function (fc) {
              F.push({ X: fc.map(function (a) { return Q[a]; }), V: V ? fc.map(function (a) { return V[a]; }) : null, col: col, pi: pi, el: el, typ: "sólido hex8",
                nid: ids ? fc.map(function (a) { return ids[a]; }) : null, dd: 1 });
            });
          } else if (it.k === "shell") {
            var q = it.P || it.n.map(nd), m = q.length, Vs = it.V || (it.n ? it.n.map(nv) : null), id2 = it.n || null, t2 = it.t / 2;
            if (!(it.t > 0)) {                         // LAMINA (shell = superficie media, sin espesor): una cara, color en ambas caras, aristas de la malla
              var fcL = { X: q, V: Vs, col: col, pi: pi, el: el, typ: m === 4 ? "lámina shell4" : "lámina tri3", nid: id2 };
              if (it.EF && m === 4) { var efL = global.CalcpadMap.elemField(it.EF, it.EK); fcL.EFo = efL; fcL.Ve = efL.corners; fcL.V = efL.corners.slice(); }
              F.push(fcL); return;
            }
            var en2 = nrm(m === 4 ? crs(sub(q[2], q[0]), sub(q[3], q[1])) : crs(sub(q[1], q[0]), sub(q[2], q[0])));
            var nrmv = q.map(function (p, a) { if (id2 && nn[id2[a]]) { var v = nrm(nn[id2[a]]); return dot(v, en2) < 0 ? scl(v, -1) : v; } return en2; });
            var top = q.map(function (p, a) { return add(p, scl(nrmv[a], t2)); }), bot = q.map(function (p, a) { return sub(p, scl(nrmv[a], t2)); });
            var typ = m === 4 ? "placa extruida t" : "placa extruida t (tri)";
            F.push({ X: top, V: Vs, col: col, pi: pi, el: el, typ: typ, nid: id2, dd: 1 });
            F.push({ X: bot.slice().reverse(), V: Vs ? Vs.slice().reverse() : null, col: col, pi: pi, el: el, typ: typ, nid: id2 ? id2.slice().reverse() : null, dd: 1 });
            for (var a = 0; a < m; a++) {
              var b = (a + 1) % m;
              F.push({ X: [bot[a], bot[b], top[b], top[a]], V: Vs ? [Vs[a], Vs[b], Vs[b], Vs[a]] : null, col: col, pi: pi, el: el, typ: typ,
                nid: id2 ? [id2[a], id2[b], id2[b], id2[a]] : null, dd: 1 });
            }
          } else if (it.k === "face") {
            F.push({ X: it.P, V: it.V, col: null, pi: pi, el: el, typ: "diagrama", nid: null, ne: 1 });
          } else if (it.k === "bar") {
            var A = it.A || nd(it.n[0]), B = it.B || nd(it.n[1]);
            ML._barFaces(F, A, B, it.v, it.sec, it.ori, col, pi, el, it.n || null);
          }
        });
        P.n = el;
      });
      s.elc = []; s.usedN = {}; var ecount = 0, hs = [];
      s.ghW = [];                                    // v3.2: malla SIN deformar (gris tenue) cuando hay deformada
      s.parts.forEach(function (P) { P.items.forEach(function (it) { if (!it.n || it.k === "bar") return; var m = it.n.length;
        for (var a2 = 0; a2 < m; a2++) { var A0 = s.nodes[it.n[a2] - 1], B0 = s.nodes[it.n[(a2 + 1) % m] - 1]; if (!A0 || !B0) continue;
          var L0 = Math.sqrt(Math.pow(A0.p[0] - B0.p[0], 2) + Math.pow(A0.p[1] - B0.p[1], 2) + Math.pow(A0.p[2] - B0.p[2], 2)); if (L0 > 0) hs.push(L0);
          if (s.ghost && f) s.ghW.push({ a: A0.p, b: B0.p, c: dark() ? [0.45, 0.43, 0.40] : [0.72, 0.72, 0.72] }); } }); });
      hs.sort(function (x1, x2) { return x1 - x2; }); s.hE = hs.length ? hs[Math.floor(hs.length / 2)] : 0;   // lado tipico del elemento (para el tamano de los numeros)
      s.parts.forEach(function (P) { P.items.forEach(function (it) { if (!it.n || it.k === "bar") return; ecount++; var c = [0, 0, 0]; it.n.forEach(function (id) { c = add(c, nd(id)); s.usedN[id] = 1; }); s.elc.push({ p: scl(c, 1 / it.n.length), id: ecount }); }); });
      s.X = X;
      // ocultar caras interiores compartidas (misma parte, mismos vertices)
      var cnt = {};
      F.forEach(function (fc) { if (fc.dd) { fc.key = fc.pi + "|" + fc.X.map(key).sort().join("|"); cnt[fc.key] = (cnt[fc.key] || 0) + 1; } });
      F = F.filter(function (fc) { return !fc.dd || cnt[fc.key] === 1; });
      // v3.4: campo por elemento (Gauss / nodal del elemento): promedio nodal para la opcion «avg» y para el hover
      var AVs = {}, AVn = {};
      F.forEach(function (fc) { if (!fc.EFo || !fc.nid) return; fc.nid.forEach(function (id, a) { AVs[id] = (AVs[id] || 0) + fc.Ve[a]; AVn[id] = (AVn[id] || 0) + 1; }); });
      F.forEach(function (fc) {
        if (!fc.EFo) return;
        fc.Vavg = fc.nid ? fc.nid.map(function (id) { return AVs[id] / AVn[id]; }) : fc.Ve.slice();
        if (s.fmode !== "elem") { var A4 = fc.Vavg; fc.V = A4.slice(); fc.evUse = function (u, v) { return (1 - u) * (1 - v) * A4[0] + u * (1 - v) * A4[1] + u * v * A4[2] + (1 - u) * v * A4[3]; }; }
        else { fc.V = fc.Ve.slice(); fc.evUse = fc.EFo.ev; }
        fc.Vrange = []; for (var su = 0; su <= 4; su++) for (var sv = 0; sv <= 4; sv++) fc.Vrange.push(fc.evUse(su / 4, sv / 4));   // extremos interiores (3×3) para el rango
      });
      // rangos de color por grupo (campo + mapa); caxis3 fija uno comun
      var G = {}, rows = [];
      s.parts.forEach(function (P, pi) {
        if (!isMap(P.cmap)) return;
        var gk = P.field + "|" + P.cmap.toLowerCase(); P.gk = gk;
        if (!G[gk]) { G[gk] = { field: P.field, cmap: P.cmap, lo: 1e30, hi: -1e30, labs: [] }; }
        if (P.label) G[gk].labs.push(P.label);
        var cm = P.cmap.toLowerCase(); if (rows.indexOf(cm) < 0 && rows.length < 8) rows.push(cm);
      });
      F.forEach(function (fc) { var P = s.parts[fc.pi]; if (fc.V && P.gk) fc.V.concat(fc.Vrange || []).forEach(function (v) { var g = G[P.gk]; if (v < g.lo) g.lo = v; if (v > g.hi) g.hi = v; }); });
      Object.keys(G).forEach(function (gk) {
        var g = G[gk]; if (s.clim) { g.lo = s.clim[0]; g.hi = s.clim[1]; }
        if (!(g.hi > g.lo)) { var c = isFinite(g.lo) ? g.lo : 0, dd = Math.abs(c) * 0.01 || 1; g.lo = c - dd; g.hi = c + dd; }
      });
      s.groups = G; s.rows = rows; s.F = F;
      // ---- buffers: 11 floats por vertice: P3 N3 t row C3 ----
      var T = [], E = [], Wl = [], flat = s.shade === "flat" || s.shade === "faceted";
      function vx(arr, p, n, t, row, c) { arr.push(p[0], p[1], p[2], n[0], n[1], n[2], t, row, c[0], c[1], c[2]); }
      var ek = {};
      function edge(a, b) { var k1 = key(a), k2 = key(b), kk = k1 < k2 ? k1 + "/" + k2 : k2 + "/" + k1; if (ek[kk]) return; ek[kk] = 1; E.push(a[0], a[1], a[2], 0, 0, 0, -1, 0, 0, 0, 0, b[0], b[1], b[2], 0, 0, 0, -1, 0, 0, 0, 0); }
      var nsd = F.length < 60 ? 24 : (F.length < 240 ? 16 : (F.length < 600 ? 10 : (F.length < 2500 ? 4 : (F.length < 8000 ? 2 : 1))));   // v3.5: malla chica -> subdivision fina (bilineal del Q4: isolineas curvas)
      var NN = {};                                   // v3.3: normal NODAL de las laminas (suma de normales de cara por posicion): superficie suave, no facetada
      F.forEach(function (fc) { if (!/^l.mina/.test(fc.typ || "")) return; var m0 = fc.X.length;
        var fn = nrm(m0 >= 4 ? crs(sub(fc.X[2], fc.X[0]), sub(fc.X[3], fc.X[1])) : crs(sub(fc.X[1], fc.X[0]), sub(fc.X[2], fc.X[0])));
        fc.X.forEach(function (p) { var kk = key(p); NN[kk] = NN[kk] ? add(NN[kk], fn) : fn; }); });
      F.forEach(function (fc) {
        if (/^l.mina/.test(fc.typ || "") && !fc.sn) { var f0 = nrm(fc.X.length >= 4 ? crs(sub(fc.X[2], fc.X[0]), sub(fc.X[3], fc.X[1])) : crs(sub(fc.X[1], fc.X[0]), sub(fc.X[2], fc.X[0])));
          fc.sn = fc.X.map(function (p) { var v = nrm(NN[key(p)] || f0); return dot(v, f0) < 0 ? scl(v, -1) : v; }); fc.snL = 1; }
        var P = s.parts[fc.pi], g = P.gk ? G[P.gk] : null, row = g ? Math.max(0, rows.indexOf(P.cmap.toLowerCase())) : 0, m = fc.X.length, a;
        var fnrm = nrm(m >= 4 ? crs(sub(fc.X[2], fc.X[0]), sub(fc.X[3], fc.X[1])) : crs(sub(fc.X[1], fc.X[0]), sub(fc.X[2], fc.X[0])));
        if (m > 4) fnrm = nrm(crs(sub(fc.X[1], fc.X[0]), sub(fc.X[2], fc.X[0])));
        var ts = [], c = fc.col || [.6, .6, .6], tm = 0;
        for (a = 0; a < m; a++) { ts.push(g && fc.V && !fc.col ? (fc.V[a] - g.lo) / (g.hi - g.lo) : -1); tm += ts[a]; }
        if (flat && ts[0] >= -0.5) { tm /= m; for (a = 0; a < m; a++) ts[a] = tm; }
        if (m === 4 && ts[0] >= -0.5 && !flat && nsd > 1 && (!fc.sn || fc.snL)) {   // cuadrilatero con campo: subdivision BILINEAL n x n (sin la diagonal del triangulo)
          var X4 = fc.X, iu, iv;
          var bl = function (u, v) { var w0 = (1 - u) * (1 - v), w1 = u * (1 - v), w2 = u * v, w3 = (1 - u) * v;
            return [[w0 * X4[0][0] + w1 * X4[1][0] + w2 * X4[2][0] + w3 * X4[3][0], w0 * X4[0][1] + w1 * X4[1][1] + w2 * X4[2][1] + w3 * X4[3][1], w0 * X4[0][2] + w1 * X4[1][2] + w2 * X4[2][2] + w3 * X4[3][2]],
              fc.evUse && g ? (fc.evUse(u, v) - g.lo) / (g.hi - g.lo) : w0 * ts[0] + w1 * ts[1] + w2 * ts[2] + w3 * ts[3]]; };   // v3.4: valor del PROPIO elemento (Gauss) en (u, v)
          for (iu = 0; iu < nsd; iu++) for (iv = 0; iv < nsd; iv++) {
            var A0 = bl(iu / nsd, iv / nsd), A1 = bl((iu + 1) / nsd, iv / nsd), A2 = bl((iu + 1) / nsd, (iv + 1) / nsd), A3 = bl(iu / nsd, (iv + 1) / nsd);
            if (fc.snL) { var S4 = fc.sn, bn = function (u, v) { var w0 = (1 - u) * (1 - v), w1 = u * (1 - v), w2 = u * v, w3 = (1 - u) * v; return nrm([w0 * S4[0][0] + w1 * S4[1][0] + w2 * S4[2][0] + w3 * S4[3][0], w0 * S4[0][1] + w1 * S4[1][1] + w2 * S4[2][1] + w3 * S4[3][1], w0 * S4[0][2] + w1 * S4[1][2] + w2 * S4[2][2] + w3 * S4[3][2]]); };
              [[A0, iu, iv], [A1, iu + 1, iv], [A2, iu + 1, iv + 1], [A0, iu, iv], [A2, iu + 1, iv + 1], [A3, iu, iv + 1]].forEach(function (q) { vx(T, q[0][0], bn(q[1] / nsd, q[2] / nsd), q[0][1], row, c); });
            } else
            [A0, A1, A2, A0, A2, A3].forEach(function (q) { vx(T, q[0], fnrm, q[1], row, c); });
          }
        } else
        for (a = 1; a < m - 1; a++) {
          [0, a, a + 1].forEach(function (q) { vx(T, fc.X[q], fc.sn ? fc.sn[q] : fnrm, ts[q], row, c); });
        }
        if (!fc.ne) for (a = 0; a < m; a++) { if (fc.skipE && fc.skipE[a]) continue; edge(fc.X[a], fc.X[(a + 1) % m]); }
      });
      // decoracion: flechas, puntos (color solido, iluminados)
      s.hp = [];                                     // puntos con hover
      s.sups.forEach(function (sp) {
        var h = D * 0.028, r = h * 0.6, p = sp.p, base = [p[0], p[1], p[2] + sp.s * h], gc = [0.35, 0.55, 0.3], gr = [0.55, 0.57, 0.6];
        if (sp.k === "fixed" || sp.k === "empotrado") { var q = h * 0.7; ML._boxSolid(T, [p[0] - q, p[1] - q, Math.min(p[2], p[2] + sp.s * h)], [p[0] + q, p[1] + q, Math.max(p[2], p[2] + sp.s * h)], gr); }
        else {
          ML._cyl(T, base, p, r, 0, 16, sp.k === "simple" ? gc : gr);    // cono con la punta en el nudo
          if (sp.k === "roller" || sp.k === "rodillo") ML._sphere(T, [base[0], base[1], base[2] + sp.s * r * 0.5], r * 0.45, gr);
        }
        s.hp.push({ p: p, html: "<b>apoyo " + sp.k + "</b><br>(" + nf(p[0]) + ", " + nf(p[1]) + ", " + nf(p[2]) + ")" });
      });
      s.arrows.forEach(function (ar) {
        ML._arrowGeom(T, ar, D);
        var lab = ar.lab ? ar.lab + " = " + nf(ar.F) : nf(ar.F);
        s.hp.push({ p: ar.tip, html: "<b>" + lab + "</b>" + (ar.cp ? "" : "<br>punta en (" + nf(ar.tip[0]) + ", " + nf(ar.tip[1]) + ", " + nf(ar.tip[2]) + ")") });
        if (ar.lab && !ar.cp) s.texts.push({ p: sub(ar.tip, ar.d), tip: ar.tip, t: lab, c: css(ar.c), arrow: 1 });
      });
      s.dots.forEach(function (d) {
        var p = d.p || (d.n ? X[d.n - 1] : null); if (!p) return; d.p = p;
        ML._sphere(T, p, D * (d.small ? 0.004 : 0.008), d.c);
        s.hp.push({ p: p, html: "<b>" + (d.lab || "punto") + "</b><br>(" + nf(p[0]) + ", " + nf(p[1]) + ", " + nf(p[2]) + ")" });
      });
      s.wires.concat(s.ghW || []).forEach(function (w) { Wl.push(w.a[0], w.a[1], w.a[2], 0, 0, 0, -1, 0, w.c[0], w.c[1], w.c[2], w.b[0], w.b[1], w.b[2], 0, 0, 0, -1, 0, w.c[0], w.c[1], w.c[2]); });
      s.T = new Float32Array(T); s.E = new Float32Array(E); s.Wl = new Float32Array(Wl);
      s.c = [(bb[0] + bb[1]) / 2, (bb[2] + bb[3]) / 2, (bb[4] + bb[5]) / 2]; s.R = D / 2;
      this._gl(s); this._fit(s); this._events(s); this._draw(s);
    },
    _barFaces: function (F, A, B, v, sec, ori, col, pi, el, ids) {
      var L = len(sub(B, A)); if (L < 1e-12) return;
      var x = nrm(sub(B, A)), vo = ori || (Math.abs(x[2]) > 0.99 ? [1, 0, 0] : [0, 0, 1]);
      var u = sub(vo, scl(x, dot(vo, x))); if (len(u) < 1e-9) u = Math.abs(x[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]; u = nrm(sub(u, scl(x, dot(u, x))));
      var w = crs(x, u), b = sec.b || 0.1, h = sec.h || b, k = sec.k;
      function P0(pw, pu) { return add(A, add(scl(w, pw), scl(u, pu))); }
      function P1(pw, pu) { return add(B, add(scl(w, pw), scl(u, pu))); }
      var V = v || [0, 0], typ = "barra", nid = ids ? ids : null;
      function prism(poly, smooth) {                 // extruye un poligono (pw,pu) de A a B: laterales + tapas
        var m = poly.length, a;
        for (a = 0; a < m; a++) {
          var c = (a + 1) % m, q0 = poly[a], q1 = poly[c];
          var f = { X: [P0(q0[0], q0[1]), P0(q1[0], q1[1]), P1(q1[0], q1[1]), P1(q0[0], q0[1])], V: [V[0], V[0], V[1], V[1]], col: col, pi: pi, el: el, typ: typ,
            nid: nid ? [nid[0], nid[0], nid[1], nid[1]] : null, ends: [A, A, B, B] };
          if (smooth) { var n0 = nrm(add(scl(w, q0[0]), scl(u, q0[1]))), n1 = nrm(add(scl(w, q1[0]), scl(u, q1[1]))); f.sn = [n0, n1, n1, n0]; f.ne = 1; }
          F.push(f);
        }
        F.push({ X: poly.map(function (q) { return P0(q[0], q[1]); }), V: poly.map(function () { return V[0]; }), col: col, pi: pi, el: el, typ: typ, nid: nid ? poly.map(function () { return nid[0]; }) : null, ends: poly.map(function () { return A; }) });
        F.push({ X: poly.map(function (q) { return P1(q[0], q[1]); }), V: poly.map(function () { return V[1]; }), col: col, pi: pi, el: el, typ: typ, nid: nid ? poly.map(function () { return nid[1]; }) : null, ends: poly.map(function () { return B; }) });
      }
      function rect(w0, w1, u0, u1) { prism([[w0, u0], [w1, u0], [w1, u1], [w0, u1]]); }
      if (k === "circ" || k === "circle" || k === "c" || k === "o") {
        var r = b / 2, poly = [], a; for (a = 0; a < 20; a++) poly.push([r * Math.cos(a * Math.PI / 10), r * Math.sin(a * Math.PI / 10)]); prism(poly, true);
      } else if (k === "i" || k === "w" || k === "h") {
        var tf = sec.tf || 0.07 * h, tw = sec.tw || 0.05 * h;
        rect(-b / 2, b / 2, h / 2 - tf, h / 2); rect(-b / 2, b / 2, -h / 2, -h / 2 + tf); rect(-tw / 2, tw / 2, -h / 2 + tf, h / 2 - tf);
      } else rect(-b / 2, b / 2, -h / 2, h / 2);
    },
    _cyl: function (T, A, B, r0, r1, n, c) {         // cilindro / cono (r1=0) solido con normales suaves
      var L = len(sub(B, A)); if (L < 1e-12) return;
      var x = nrm(sub(B, A)), u = nrm(crs(x, Math.abs(x[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])), w = crs(x, u), a;
      var sl = (r0 - r1) / L;
      function push(p, nn) { T.push(p[0], p[1], p[2], nn[0], nn[1], nn[2], -1, 0, c[0], c[1], c[2]); }
      for (a = 0; a < n; a++) {
        var t0 = 2 * Math.PI * a / n, t1 = 2 * Math.PI * (a + 1) / n;
        var d0 = add(scl(u, Math.cos(t0)), scl(w, Math.sin(t0))), d1 = add(scl(u, Math.cos(t1)), scl(w, Math.sin(t1)));
        var n0 = nrm(add(d0, scl(x, sl))), n1 = nrm(add(d1, scl(x, sl)));
        var a0 = add(A, scl(d0, r0)), a1 = add(A, scl(d1, r0)), b0 = add(B, scl(d0, r1)), b1 = add(B, scl(d1, r1));
        push(a0, n0); push(a1, n1); push(b1, n1); push(a0, n0); push(b1, n1); push(b0, n0);
        if (r0 > 0) { var mx = scl(x, -1); push(A, mx); push(a1, mx); push(a0, mx); }
      }
    },
    _arrowGeom: function (T, ar, D) {
      var L = len(ar.d); if (L < 1e-12) return;
      var tail = sub(ar.tip, ar.d), u = scl(ar.d, 1 / L);
      var r = Math.max(Math.min(0.035 * L, 0.009 * D), 0.0025 * D), hl = Math.min(0.32 * L, 6 * r);
      var neck = sub(ar.tip, scl(u, hl));
      this._cyl(T, tail, neck, r, r, 12, ar.c);
      this._cyl(T, neck, ar.tip, 2.4 * r, 0, 14, ar.c);
    },
    _boxSolid: function (T, a, b, c) {
      var P = [[a[0], a[1], a[2]], [b[0], a[1], a[2]], [b[0], b[1], a[2]], [a[0], b[1], a[2]], [a[0], a[1], b[2]], [b[0], a[1], b[2]], [b[0], b[1], b[2]], [a[0], b[1], b[2]]];
      HEXF.forEach(function (f) { var n = nrm(crs(sub(P[f[2]], P[f[0]]), sub(P[f[3]], P[f[1]]))); [0, 1, 2, 0, 2, 3].forEach(function (k) { var q = P[f[k]]; T.push(q[0], q[1], q[2], n[0], n[1], n[2], -1, 0, c[0], c[1], c[2]); }); });
    },
    _sphere: function (T, p, r, c) {
      var nu = 12, nv = 8, i, j;
      function P(i, j) { var th = Math.PI * j / nv, ph = 2 * Math.PI * i / nu; return [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)]; }
      function push(n) { T.push(p[0] + r * n[0], p[1] + r * n[1], p[2] + r * n[2], n[0], n[1], n[2], -1, 0, c[0], c[1], c[2]); }
      for (j = 0; j < nv; j++) for (i = 0; i < nu; i++) { var a = P(i, j), b = P(i + 1, j), d = P(i + 1, j + 1), e = P(i, j + 1); push(a); push(b); push(d); push(a); push(d); push(e); }
    },
    // ---------------- WebGL ----------------
    _gl: function (s) {
      var gl = s.cv.getContext("webgl", { antialias: true, preserveDrawingBuffer: true, alpha: true }) || s.cv.getContext("experimental-webgl");
      s.gl = gl; if (!gl) { s.octx.fillStyle = "#c00"; s.octx.fillText("WebGL no disponible", 10, 20); return; }
      var vs = "precision highp float;attribute vec3 aP;attribute vec3 aN;attribute float aT;attribute float aR;attribute vec3 aC;"
        + "uniform vec3 uC;uniform vec3 uX;uniform vec3 uY;uniform vec3 uZ;uniform vec4 uV;uniform vec2 uWH;"
        + "varying float vT;varying float vR;varying vec3 vC;varying vec3 vN;"
        + "void main(){vec3 q=aP-uC;float xv=dot(uX,q),yv=dot(uY,q),zv=dot(uZ,q);"
        + "float px=uWH.x*0.5+uV.y+xv*uV.x;float py=uWH.y*0.5+uV.z-yv*uV.x;"
        + "gl_Position=vec4(px/uWH.x*2.0-1.0,1.0-py/uWH.y*2.0,-zv/uV.w,1.0);"
        + "vN=vec3(dot(uX,aN),dot(uY,aN),dot(uZ,aN));vT=aT;vR=aR;vC=aC;}";
      var fs = "precision highp float;uniform sampler2D uL;uniform float uLine;uniform float uA;uniform float uCp[8];"
        + "varying float vT;varying float vR;varying vec3 vC;varying vec3 vN;\n" + global.CalcpadMap.GLSL + "\n"
        + "void main(){if(uLine>0.5){gl_FragColor=vec4(vC,uA);return;}"
        + "if(vT>-0.5){float cp=0.0;for(int k=0;k<8;k++){if(abs(float(k)-vR)<0.5)cp=uCp[k];}"   // fila con mapa calcpad: banda + luz de Calcpad (MapPlotter.cs:197,546-568)
        + " if(cp>0.5){float t=clamp(vT,0.0,1.0);if(cp>1.5)t=1.0-t;vec3 m=normalize(vN);if(m.z<0.0)m=-m;"
        + "  gl_FragColor=vec4(cpColor(t,dot(m,cpLd),cpSpec(m)),1.0);return;}}"
        + "vec3 b=vC;if(vT>-0.5){b=texture2D(uL,vec2(clamp(vT,0.0,1.0)*0.996+0.002,(vR+0.5)/8.0)).rgb;}"
        + "vec3 n=normalize(vN);if(n.z<0.0)n=-n;vec3 L=normalize(vec3(-0.35,0.55,1.0));float d=max(dot(n,L),0.0);"
        + "vec3 H=normalize(L+vec3(0.0,0.0,1.0));float sp=pow(max(dot(n,H),0.0),40.0)*0.16;"
        + "gl_FragColor=vec4(b*(0.40+0.60*d)+vec3(sp),1.0);}";
      function sh(t, src) { var o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error("FE3 shader: " + gl.getShaderInfoLog(o)); return o; }
      var pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr); gl.useProgram(pr); s.pr = pr;
      ["uC", "uX", "uY", "uZ", "uV", "uWH", "uL", "uLine", "uA"].forEach(function (n) { s[n] = gl.getUniformLocation(pr, n); });
      s.aP = gl.getAttribLocation(pr, "aP"); s.aN = gl.getAttribLocation(pr, "aN"); s.aT = gl.getAttribLocation(pr, "aT"); s.aR = gl.getAttribLocation(pr, "aR"); s.aC = gl.getAttribLocation(pr, "aC");
      function buf(a) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); return b; }
      s.bT = buf(s.T); s.bE = buf(s.E); s.bW = buf(s.Wl);
      var lut = new Uint8Array(256 * 8 * 4), r, i;           // textura: una fila de 256 colores por mapa
      for (r = 0; r < 8; r++) for (i = 0; i < 256; i++) { var c = cmap(s.rows[r] || "jet", i / 255), o = (r * 256 + i) * 4; lut[o] = c[0] * 255; lut[o + 1] = c[1] * 255; lut[o + 2] = c[2] * 255; lut[o + 3] = 255; }
      var tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 8, 0, gl.RGBA, gl.UNSIGNED_BYTE, lut);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(s.uL, 0);
      var cpf = []; for (r = 0; r < 8; r++) { var nm = "" + (s.rows[r] || ""); cpf.push(/^(calcpad|abaqus)/.test(nm) ? (/_r$/.test(nm) ? 2 : 1) : 0); if (!s.cpo && /^(calcpad|abaqus)/.test(nm)) s.cpo = global.CalcpadMap.optsFor(nm); }
      gl.uniform1fv(gl.getUniformLocation(pr, "uCp"), new Float32Array(cpf)); global.CalcpadMap.glUniforms(gl, pr, s.cpo);
    },
    _basis: function (s) {                           // view(az,el) de MATLAB: Z arriba, az desde -Y antihorario
      var el = Math.max(-89.5, Math.min(89.5, s.el)) * Math.PI / 180, az = s.az * Math.PI / 180;
      var e = [Math.sin(az) * Math.cos(el), -Math.cos(az) * Math.cos(el), Math.sin(el)], f = scl(e, -1);
      var r = nrm(crs(f, [0, 0, 1])), u = crs(r, f);
      s.bx = r; s.by = u; s.bz = e;
    },
    _rows: function (s) { return Object.keys(s.groups || {}).length; },
    _area: function (s) { var ncb = this._rows(s); return { x0: 8, x1: s.w - (ncb ? 92 : 12), y0: s.ttl ? 30 : 10, y1: s.h - 22 }; },
    _fit: function (s) {
      this._basis(s);
      var T = s.T, i, xmin = 1e30, xmax = -1e30, ymin = 1e30, ymax = -1e30, c = s.c;
      function acc(x, y, z) { var q = [x - c[0], y - c[1], z - c[2]], a = dot(s.bx, q), b = dot(s.by, q); if (a < xmin) xmin = a; if (a > xmax) xmax = a; if (b < ymin) ymin = b; if (b > ymax) ymax = b; }
      for (i = 0; i < T.length; i += 11) acc(T[i], T[i + 1], T[i + 2]);
      for (i = 0; i < s.Wl.length; i += 11) acc(s.Wl[i], s.Wl[i + 1], s.Wl[i + 2]);
      s.texts.forEach(function (t) { acc(t.p[0], t.p[1], t.p[2]); });
      if (xmin > xmax) { xmin = ymin = -1; xmax = ymax = 1; }
      var A = this._area(s), aw = A.x1 - A.x0, ah = A.y1 - A.y0;
      s.s = 0.94 * Math.min(aw / ((xmax - xmin) || 1), ah / ((ymax - ymin) || 1));
      s.ox = (A.x0 + A.x1) / 2 - s.w / 2 - s.s * (xmin + xmax) / 2;
      s.oy = (A.y0 + A.y1) / 2 - s.h / 2 + s.s * (ymin + ymax) / 2;
    },
    _scr: function (s, p) { var q = sub(p, s.c); return [s.w / 2 + s.ox + dot(s.bx, q) * s.s, s.h / 2 + s.oy - dot(s.by, q) * s.s, dot(s.bz, q)]; },
    _attr: function (s, b) {
      var gl = s.gl; gl.bindBuffer(gl.ARRAY_BUFFER, b);
      [[s.aP, 3, 0], [s.aN, 3, 12], [s.aT, 1, 24], [s.aR, 1, 28], [s.aC, 3, 32]].forEach(function (a) { if (a[0] < 0) return; gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, 44, a[2]); });
    },
    _draw: function (s) {
      this._basis(s); s.ver = (s.ver || 0) + 1;
      var gl = s.gl;
      if (gl) {
        gl.viewport(0, 0, s.cv.width, s.cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
        global.CalcpadMap.glUniforms(gl, s.pr, s.cpo); if (s.fmode === "elem") gl.uniform1f(gl.getUniformLocation(s.pr, "cpSm"), 1); gl.uniform3fv(s.uC, s.c); gl.uniform3fv(s.uX, s.bx); gl.uniform3fv(s.uY, s.by); gl.uniform3fv(s.uZ, s.bz);
        gl.uniform4f(s.uV, s.s, s.ox, s.oy, s.R * 1.6); gl.uniform2f(s.uWH, s.w, s.h);
        gl.disable(gl.BLEND); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1);
        gl.uniform1f(s.uLine, 0); gl.uniform1f(s.uA, 1);
        this._attr(s, s.bT); gl.drawArrays(gl.TRIANGLES, 0, s.T.length / 11);
        gl.disable(gl.POLYGON_OFFSET_FILL); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform1f(s.uLine, 1);
        if (s.edges && s.E.length && !(s.shade === "interp" && s.drag && s.E.length > 60000)) { gl.uniform1f(s.uA, dark() ? 0.5 : 0.42); this._attr(s, s.bE); gl.drawArrays(gl.LINES, 0, s.E.length / 11); }
        if (s.Wl.length) { gl.uniform1f(s.uA, 1); this._attr(s, s.bW); gl.drawArrays(gl.LINES, 0, s.Wl.length / 11); }
      }
      this._over(s);
    },
    _over: function (s) {                            // capa 2D: titulo, barras de color, triedro, rotulos, ayuda, marca de hover
      var c = s.octx, ML = this, i; c.clearRect(0, 0, s.w, s.h);
      var fg = dark() ? "#f3eddd" : "#222", fg2 = dark() ? "#c9c0ad" : "#555";
      var ttl = s.ttl + (s.facUsed && !/[×x]\s*\d/.test(s.ttl) ? " · deformada ×" + nf(s.facUsed) : "");
      if (ttl) { c.fillStyle = fg; c.font = "bold 14px Segoe UI"; c.textAlign = "center"; c.textBaseline = "top"; c.fillText(ttl, s.w / 2, 6); }
      // barras de color (una por grupo campo+mapa), continuas
      var gk = Object.keys(s.groups || {}), ng = gk.length, y0 = s.ttl ? 40 : 22, y1 = s.h - 30, gap = 40, hh = ng ? (y1 - y0 - (ng - 1) * gap) / ng : 0;
      gk.forEach(function (k, gi) {
        var g = s.groups[k], top = y0 + gi * (hh + gap), x = s.w - 80, n = 120, j;
        if (/^(calcpad|abaqus)/i.test(g.cmap)) {                // barra Calcpad: 12 bandas y 13 marcas (MapPlotter.cs:348-392)
          var NC = global.CalcpadMap.NC, T = global.CalcpadMap.ticks(g.lo, g.hi), fsz = Math.max(8, Math.min(10, hh / NC - 2)), smB = s.fmode === "elem" || global.CalcpadMap.opts.smooth, nb3 = smB ? 100 : NC, rv3 = /_r$/i.test(g.cmap);
          for (j = 0; j < nb3; j++) { var tj = (j + 0.5) / nb3; c.fillStyle = s.fmode === "elem" ? global.CalcpadMap.css(rv3 ? 1 - tj : tj, global.CalcpadMap.optsFor(g.cmap, { smooth: true })) : css(cmap(g.cmap, tj)); c.fillRect(x, top + hh - (j + 1) * hh / nb3, 14, hh / nb3 + 0.5); }
          c.strokeStyle = fg2; c.lineWidth = 0.8; c.strokeRect(x, top, 14, hh);
          c.fillStyle = fg; c.font = fsz + "px Segoe UI"; c.textAlign = "left"; c.textBaseline = "middle";
          for (j = 0; j <= NC; j++) { var yc = top + hh - j * hh / NC; c.strokeStyle = "rgba(0,0,0,0.35)"; c.beginPath(); c.moveTo(x, yc); c.lineTo(x + 14, yc); c.stroke(); c.fillText(global.CalcpadMap.fmt(T[j]), x + 18, yc); }
          c.font = "bold 10px Segoe UI"; c.textAlign = "center"; c.textBaseline = "bottom";
          ML._fitText(c, g.field + (ng > 1 && g.labs.length ? " · " + g.labs.join(", ") : ""), x + 20, top - 10, 150, s.w);
          return;
        }
        for (j = 0; j < n; j++) { c.fillStyle = css(cmap(g.cmap, 1 - j / n)); c.fillRect(x, top + hh * j / n, 14, hh / n + 0.6); }
        c.strokeStyle = fg2; c.lineWidth = 0.8; c.strokeRect(x, top, 14, hh);
        c.fillStyle = fg; c.font = "10px Segoe UI"; c.textAlign = "left"; c.textBaseline = "middle";
        for (j = 0; j <= 4; j++) { var yy = top + hh * j / 4; c.fillText(nf(g.hi - (g.hi - g.lo) * j / 4), x + 18, yy); c.beginPath(); c.moveTo(x + 14, yy); c.lineTo(x + 17, yy); c.stroke(); }
        c.font = "bold 10px Segoe UI"; c.textAlign = "center"; c.textBaseline = "bottom";
        var lab = g.field + (ng > 1 && g.labs.length ? " · " + g.labs.join(", ") : "");
        ML._fitText(c, lab, x + 20, top - 10, 150, s.w);
      });
      // rotulos 3D
      s.texts.forEach(function (t) {
        var q = ML._scr(s, t.p), tx = q[0] + 6, ty = q[1]; c.fillStyle = t.c || fg; c.font = (t.arrow ? "bold " : "") + "11px Segoe UI"; c.textAlign = "left"; c.textBaseline = "middle";
        if (t.arrow && t.tip) { var r = ML._scr(s, t.tip), dx = q[0] - r[0], dy = q[1] - r[1];   // rotulo en la cola, del lado opuesto a la punta
          c.textAlign = "center"; tx = q[0]; ty = Math.abs(dy) >= Math.abs(dx) ? q[1] + (dy < 0 ? -10 : 10) : q[1] - 10;
          if (Math.abs(dy) < Math.abs(dx)) { c.textAlign = dx < 0 ? "right" : "left"; tx = q[0] + (dx < 0 ? -4 : 4); } }
        c.lineJoin = "round"; c.strokeStyle = dark() ? "rgba(20,18,14,0.85)" : "rgba(255,253,246,0.9)"; c.lineWidth = 3.5; c.strokeText(t.t, tx, ty);
        c.fillText(t.t, tx, ty);
      });
      var hpx = (s.hE || 0) * s.s, fsE = Math.max(7, Math.min(14, 0.22 * hpx)), fsN = Math.max(6.5, Math.min(11, 0.15 * hpx));   // v3.2: numeros proporcionales al elemento en pantalla (zoom)
      var used = [], free = function (x, y, w, h) { for (var r = 0; r < used.length; r++) { var u = used[r]; if (x < u[0] + u[2] && x + w > u[0] && y < u[1] + u[3] && y + h > u[1]) return false; } used.push([x, y, w, h]); return true; };   // sin encimarse
      var halo = function (t, x, y) { c.lineJoin = "round"; c.lineWidth = 2.5; c.strokeStyle = dark() ? "rgba(20,18,14,0.85)" : "rgba(255,253,246,0.9)"; c.strokeText(t, x, y); c.fillText(t, x, y); };
      if (s.nn && s.usedN) { c.font = fsN + "px Segoe UI"; c.textAlign = "left"; c.textBaseline = "bottom"; Object.keys(s.usedN).forEach(function (id) { if (hpx < 9) return; var q = ML._scr(s, s.X[id - 1]), rr = Math.max(1.6, 0.16 * fsN); c.fillStyle = "#c0392b"; c.beginPath(); c.arc(q[0], q[1], rr, 0, 6.2832); c.fill(); if (hpx < 22) return; var tw2 = c.measureText(id).width; if (!free(q[0] + rr, q[1] - rr - fsN, tw2, fsN)) return; halo(id, q[0] + rr, q[1] - rr); }); }   // nudos primero: numero pequeno arriba-derecha del nudo
      if (s.ne && s.elc && hpx >= 14) { c.font = (s.nbox ? "bold " : "") + fsE + "px Segoe UI"; c.textAlign = "center"; c.textBaseline = "middle"; s.elc.forEach(function (e) { var q = ML._scr(s, e.p), t = "" + e.id, w = c.measureText(t).width + (s.nbox ? 0.6 * fsE : 0), hh2 = fsE + (s.nbox ? 4 : 0); if (!free(q[0] - w / 2, q[1] - hh2 / 2, w, hh2)) return;
        if (s.nbox) { c.fillStyle = "rgba(255,255,255,0.88)"; c.fillRect(q[0] - w / 2, q[1] - hh2 / 2, w, hh2); c.strokeStyle = "#1f4fa2"; c.lineWidth = 0.8; c.strokeRect(q[0] - w / 2, q[1] - hh2 / 2, w, hh2); c.fillStyle = "#1f4fa2"; c.fillText(t, q[0], q[1]); return; }
        c.fillStyle = dark() ? "#8fb4ff" : "#1f4fa2"; halo(t, q[0], q[1]); }); }   // elemento: texto simple en el centro, sin recuadro
      // triedro XYZ
      var ox = 34, oy = s.h - 40, L = 22, ax = [[1, 0, 0, "#d62728", "X"], [0, 1, 0, "#2ca02c", "Y"], [0, 0, 1, "#1f6feb", "Z"]];
      ax.forEach(function (a) { var v = [a[0], a[1], a[2]], px = ox + dot(s.bx, v) * L, py = oy - dot(s.by, v) * L;
        c.strokeStyle = a[3]; c.lineWidth = 2; c.beginPath(); c.moveTo(ox, oy); c.lineTo(px, py); c.stroke();
        c.fillStyle = a[3]; c.font = "bold 10px Segoe UI"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(a[4], ox + dot(s.bx, v) * (L + 8), oy - dot(s.by, v) * (L + 8)); });
      c.fillStyle = "#999"; c.font = "10px Segoe UI"; c.textAlign = "right"; c.textBaseline = "bottom";
      c.fillText("arrastrar: girar · rueda: zoom · der./Mayús: mover · doble clic: encuadrar", s.w - 6, s.h - 4);
      if (s.hm) { c.strokeStyle = "#fff"; c.lineWidth = 3; c.beginPath(); c.arc(s.hm[0], s.hm[1], 5, 0, 6.2832); c.stroke(); c.strokeStyle = "#111"; c.lineWidth = 1.5; c.stroke(); }
    },
    _fitText: function (c, t, x, y, wmax, W) { var f = 10; c.font = "bold " + f + "px Segoe UI"; while (c.measureText(t).width > wmax && f > 7) { f--; c.font = "bold " + f + "px Segoe UI"; } var tw = c.measureText(t).width; c.textAlign = "center"; c.fillText(t, Math.max(tw / 2 + 2, Math.min(x, W - tw / 2 - 3)), y); },
    // ---------------- interaccion ----------------
    _events: function (s) {
      var ML = this, cv = s.cv, ptr = {}, mode = null, lx = 0, ly = 0, pd = 0, raf = 0;
      function redraw() { if (raf) return; raf = requestAnimationFrame(function () { raf = 0; ML._draw(s); }); }
      function pos(e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
      cv.addEventListener("contextmenu", function (e) { e.preventDefault(); });
      cv.addEventListener("pointerdown", function (e) {
        ptr[e.pointerId] = pos(e); try { cv.setPointerCapture(e.pointerId); } catch (x) { }
        var k = Object.keys(ptr);
        if (k.length === 2) { var a = ptr[k[0]], b = ptr[k[1]]; pd = Math.hypot(a[0] - b[0], a[1] - b[1]); mode = "pinch"; }
        else { mode = (e.button === 2 || e.button === 1 || e.shiftKey) ? "pan" : "rot"; }
        lx = e.clientX; ly = e.clientY; s.drag = true; s.hm = null; s.tip.style.display = "none"; cv.style.cursor = mode === "pan" ? "move" : "grabbing"; e.preventDefault();
      });
      cv.addEventListener("pointermove", function (e) {
        var p = pos(e);
        if (!s.drag) { ML._hover(s, p[0], p[1]); return; }
        if (ptr[e.pointerId]) ptr[e.pointerId] = p;
        if (mode === "pinch") { var k = Object.keys(ptr); if (k.length === 2) { var a = ptr[k[0]], b = ptr[k[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pd > 0) ML._zoom(s, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, d / pd); pd = d; redraw(); } return; }
        var dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY;
        if (mode === "pan") { s.ox += dx; s.oy += dy; } else { s.az -= dx * 0.45; s.el = Math.max(-89.5, Math.min(89.5, s.el + dy * 0.45)); }
        redraw();
      });
      function up(e) { delete ptr[e.pointerId]; if (!Object.keys(ptr).length) { s.drag = false; mode = null; cv.style.cursor = "grab"; redraw(); } }
      cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
      cv.addEventListener("pointerleave", function () { if (!s.drag) { s.tip.style.display = "none"; s.hm = null; redraw(); } });
      cv.addEventListener("wheel", function (e) { var p = pos(e); ML._zoom(s, p[0], p[1], Math.exp(-e.deltaY * 0.0015)); redraw(); e.preventDefault(); }, { passive: false });
      cv.addEventListener("dblclick", function () { ML._fit(s); redraw(); });
    },
    _zoom: function (s, px, py, k) { s.ox = px - s.w / 2 - (px - s.w / 2 - s.ox) * k; s.oy = py - s.h / 2 - (py - s.h / 2 - s.oy) * k; s.s *= k; },
    _hover: function (s, mx, my) {
      var ML = this, i, best = null, bz = -1e30, F = s.F || [], html = null, hm = null;
      // 1) puntos (flechas, contacto) a <= 9 px
      var bd = 81;
      (s.hp || []).forEach(function (h) { var q = ML._scr(s, h.p), d = (q[0] - mx) * (q[0] - mx) + (q[1] - my) * (q[1] - my); if (d < bd) { bd = d; html = h.html; hm = q; } });
      if (!html) {
        // 2) cara mas cercana bajo el cursor (triangulos en abanico) + baricentricas
        for (i = 0; i < F.length; i++) {
          var fc = F[i], Q = fc.Q && fc.qv === s.ver ? fc.Q : (fc.Q = fc.X.map(function (p) { return ML._scr(s, p); }), fc.qv = s.ver, fc.Q), m = Q.length, a;
          for (a = 1; a < m - 1; a++) {
            var A = Q[0], B = Q[a], C = Q[a + 1], det = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]); if (Math.abs(det) < 1e-9) continue;
            var l1 = ((B[1] - C[1]) * (mx - C[0]) + (C[0] - B[0]) * (my - C[1])) / det, l2 = ((C[1] - A[1]) * (mx - C[0]) + (A[0] - C[0]) * (my - C[1])) / det, l3 = 1 - l1 - l2;
            if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
            var z = l1 * A[2] + l2 * B[2] + l3 * C[2];
            if (z > bz) { bz = z; best = { fc: fc, i: [0, a, a + 1], l: [l1, l2, l3] }; }
          }
        }
        if (best) {
          var fc2 = best.fc, P = s.parts[fc2.pi], Qs = fc2.Q, k, nb = 0, nd = 1e30;
          for (k = 0; k < Qs.length; k++) { var dd = (Qs[k][0] - mx) * (Qs[k][0] - mx) + (Qs[k][1] - my) * (Qs[k][1] - my); if (dd < nd) { nd = dd; nb = k; } }
          var pc = [0, 0, 0], vc = 0; for (k = 0; k < 3; k++) { pc = add(pc, scl(fc2.X[best.i[k]], best.l[k])); if (fc2.V) vc += best.l[k] * fc2.V[best.i[k]]; }
          var exH = "";
          if (fc2.evUse && fc2.X.length === 4) {                // v3.4: valor del elemento en su (ξ, η) bajo el cursor + Gauss + promedio nodal
            var UV = [[0, 0], [1, 0], [1, 1], [0, 1]], uu = 0, vv = 0; for (k = 0; k < 3; k++) { uu += best.l[k] * UV[best.i[k]][0]; vv += best.l[k] * UV[best.i[k]][1]; }
            vc = fc2.evUse(uu, vv);
            exH = "<br><span style='opacity:.8'>ξ = " + nf(2 * uu - 1) + ", η = " + nf(2 * vv - 1) + (s.fmode !== "elem" ? " · promediado nodal" : " · por elemento") + "</span>"
              + (fc2.EFo.kind === "g" ? "<br>Gauss " + (fc2.EFo.vals.length === 9 ? "3×3" : "2×2") + ": " + fc2.EFo.vals.map(nf).join(", ") : "<br>nodales del elemento: " + fc2.EFo.vals.map(nf).join(", "))
              + "<br>nudo " + (fc2.nid ? fc2.nid[nb] : "") + ": elemento = " + nf(fc2.Ve[nb]) + " · promediado = " + nf(fc2.Vavg[nb]);
          }
          var fld = P.field || "valor", np = fc2.ends ? fc2.ends[nb] : fc2.X[nb];
          if (!isMap(P.cmap)) fc2 = { X: fc2.X, V: null, nid: fc2.nid, typ: fc2.typ, el: fc2.el, pi: fc2.pi, ends: fc2.ends };   // parte de color solido: sin campo
          html = "<b>" + (P.label || "parte " + (fc2.pi + 1)) + "</b> · " + fc2.typ + " " + fc2.el
            + "<br>" + (fc2.nid ? "nudo " + fc2.nid[nb] : "vértice") + " (" + nf(np[0]) + ", " + nf(np[1]) + ", " + nf(np[2]) + ")" + (fc2.V ? ": " + fld + " = <b>" + nf(fc2.V[nb]) + "</b>" : "")
            + (fc2.V ? "<br>en el cursor: " + fld + " = <b>" + nf(vc) + "</b>" : "") + exH
            + "<br><span style='opacity:.75'>(x, y, z) = (" + nf(pc[0]) + ", " + nf(pc[1]) + ", " + nf(pc[2]) + ")</span>";
          hm = ML._scr(s, np);
        }
      }
      if (html) { s.tip.innerHTML = html; s.tip.style.display = "block"; var tw = s.tip.offsetWidth; s.tip.style.left = (mx + 14 + tw > s.w ? mx - tw - 12 : mx + 14) + "px"; s.tip.style.top = Math.max(0, my - 20) + "px"; }
      else s.tip.style.display = "none";
      s.hm = hm; this._over(s);
    }
  };
  global.FE3 = FE3;
})(window);
