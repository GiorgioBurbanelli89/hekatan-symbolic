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

window._c=window._c||function(l,d){return window.HK_DARK?d:l};
/* mlplot.js v3 (2026-12-08) — motor de graficas estilo MATLAB / Manim para Calcpad. SIN IMAGENES.
   Todo el dibujo canvas vive aqui. Los .cpd solo llaman ML.* (sin <> ) via las #def de mlplot.cpd.
   Version UNIDA: mlplot (FEM-3D: patchi, colorbar rev) + hekatan-opensees (modo oscuro, ejes 3D, hover 3D)
   + mlplot2 (smooth, isolines, fieldtip, bands, safebar) + NUEVO: hover SIEMPRE (2D y 3D), curvas y(x)
   muestreadas (pt/plotv), malla Q4 deformada por cuerpos (node/quad/body/meshplot), flechas de presion
   de contacto (cp/cpress), superficie z(x,y) 3D con orbita (spt/surf), animacion por paso (anim/frame/endanim).
   2D: mapeo DATOS->pixeles via ML.axis. 3D: arrastrar para ORBITAR. Colormap por defecto = abaqus (Rainbow de Abaqus, 12 bandas, promediado nodal; ver shared/calcpadmap). calcpad (10 paletas de Calcpad VM), jet_r… siguen como opcion. */
(function (global) {
  if (global.ML && global.ML._v === 3) return;   // ya cargado (cada figure$ vuelve a pedir el .js): conservar el registro de figuras
  var ML = {
    _v: 3, figs: {}, cur: null,

    figure: function (id, w, h) {              // el .js CREA el canvas (no hay <canvas> en el .cpd)
      var wrap = document.createElement("div");
      wrap.style.cssText = "position:relative;display:inline-block;vertical-align:top;margin:4px";
      var cv = document.createElement("canvas"); cv.id = id;
      cv.style.cssText = "display:block;background:" + _c("#FFFDF6","#1a1712") + ";border:1px solid #ccc;width:" + w + "px;height:" + h + "px";
      var tip = document.createElement("div");   // datatip 2D (hover) que sigue al cursor
      tip.style.cssText = "position:absolute;pointer-events:none;display:none;background:rgba(25,28,32,0.9);color:#fff;font:11px Segoe UI;padding:3px 7px;border-radius:4px;white-space:nowrap;transform:translate(10px,-50%);z-index:5;box-shadow:0 1px 4px rgba(0,0,0,0.3)";
      wrap.appendChild(cv); wrap.appendChild(tip);
      var sc = document.currentScript;
      if (sc && sc.parentNode) sc.parentNode.insertBefore(wrap, sc); else document.body.appendChild(wrap);
      var dpr = Math.max(2, window.devicePixelRatio || 1);   // render a >=2x para que no pixele al acercar
      cv.width = w * dpr; cv.height = h * dpr;
      var ctx = cv.getContext("2d");
      ctx.scale(dpr, dpr);
      ctx.lineJoin = "round"; ctx.lineCap = "round";
      ctx.font = "11px Segoe UI";
      var s = this.figs[id] = { id: id, wrap: wrap, ctx: ctx, cv: cv, tip: tip, dpr: dpr, w: w, h: h, xmin: 0, xmax: w, ymin: 0, ymax: h,
                        sc: 1, scx: 1, scy: 1, bx0: 0, by0: 0, mL: 0, mB: 0, mR: 0, mT: 0,
                        padx: 8, pady: 8, mode: "2d", az: 0.7, el: 0.45, prims: [], dpts: [], tipOn: false, tipLabel: "" };
      this._reset(s);
      this.cur = id;
      this._hoverInit(s);
      if (this._zoomInit) this._zoomInit(s);
    },
    _reset: function (s) {                     // estado que se reconstruye en cada repeticion (animacion)
      s.dpts = []; s.hpts = []; s.dpts3 = []; s.quads = []; s.gr = null; s.vr = null; s.ftip = null;
      s.buf = []; s.nodes = []; s.bodies = []; s.cps = []; s.spts = []; s.cmap = "abaqus"; s.clim = null;
      s.ops = s.ops || []; s.numJob = null; s.numBlock = []; s.ttl = ""; s.shade = "interp"; s.nsub = 6; s.sitems = null;
    },
    S: function () { return this.figs[this.cur]; },
    hold: function () { },

    // ===================== 2D =====================
    axis: function (x0, x1, y0, y1) {            // EQUAL-aspect (geometria / FEM)
      var s = this.S(); s.mode = "2d";
      s.xmin = x0; s.xmax = x1; s.ymin = y0; s.ymax = y1;
      s.mL = 38; s.mB = 26; s.mR = 84; s.mT = 14;   // margenes: izq(numeros y), abajo(numeros x), der(colorbar), arriba
      var aW = s.w - s.mL - s.mR, aH = s.h - s.mT - s.mB;
      s.sc = Math.min(aW / (x1 - x0), aH / (y1 - y0));
      s.scx = s.sc; s.scy = s.sc; s.bx0 = x0; s.by0 = y0; s.xlog = 0; s.ylog = 0;
    },
    axischart: function (x0, x1, y0, y1) {       // escala INDEPENDIENTE (datos: estira para llenar)
      var s = this.S(); s.mode = "2d";
      s.xmin = x0; s.xmax = x1; s.ymin = y0; s.ymax = y1; s.xlog = 0; s.ylog = 0;
      s.mL = 46; s.mB = 28; s.mR = 18; s.mT = 16;
      s.scx = (s.w - s.mL - s.mR) / (x1 - x0); s.scy = (s.h - s.mT - s.mB) / (y1 - y0);
      s.sc = Math.min(s.scx, s.scy); s.bx0 = x0; s.by0 = y0;
    },
    axislog: function (x0, x1, y0, y1, xl, yl) { // ejes log (semilogx/semilogy/loglog)
      this.axischart(x0, x1, y0, y1); var s = this.S(); s.xlog = xl ? 1 : 0; s.ylog = yl ? 1 : 0;
      s.bx0 = s.xlog ? Math.log10(x0) : x0; s.by0 = s.ylog ? Math.log10(y0) : y0;
      s.scx = (s.w - s.mL - s.mR) / ((s.xlog ? Math.log10(x1) : x1) - s.bx0);
      s.scy = (s.h - s.mT - s.mB) / ((s.ylog ? Math.log10(y1) : y1) - s.by0);
    },
    X: function (x) { var s = this.S(); return s.mL + ((s.xlog ? Math.log10(x) : x) - s.bx0) * s.scx; },
    Y: function (y) { var s = this.S(); return s.h - s.mB - ((s.ylog ? Math.log10(y) : y) - s.by0) * s.scy; },
    grid: function (ndx, ndy) {                  // plano cartesiano 2D: grilla + ticks + numeros + caja
      var s = this.S(), ctx = s.ctx, i;
      ctx.lineWidth = 1; ctx.font = "10px Segoe UI";
      for (i = 0; i <= ndx; i++) {
        var xv = s.xmin + i * (s.xmax - s.xmin) / ndx, px = this.X(xv);
        ctx.strokeStyle = _c("rgba(0,0,0,0.06)","rgba(255,255,255,0.08)"); ctx.beginPath(); ctx.moveTo(px, this.Y(s.ymax)); ctx.lineTo(px, this.Y(s.ymin)); ctx.stroke();
        ctx.fillStyle = _c("#555","#c9c0ad"); ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillText(this._fmt(xv, (s.xmax - s.xmin) / ndx), px, this.Y(s.ymin) + 4);
      }
      for (i = 0; i <= ndy; i++) {
        var yv = s.ymin + i * (s.ymax - s.ymin) / ndy, py = this.Y(yv);
        ctx.strokeStyle = _c("rgba(0,0,0,0.06)","rgba(255,255,255,0.08)"); ctx.beginPath(); ctx.moveTo(this.X(s.xmin), py); ctx.lineTo(this.X(s.xmax), py); ctx.stroke();
        ctx.fillStyle = _c("#555","#c9c0ad"); ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.fillText(this._fmt(yv, (s.ymax - s.ymin) / ndy), this.X(s.xmin) - 5, py);
      }
      ctx.strokeStyle = _c("#888","#8a8272"); ctx.lineWidth = 1;
      ctx.strokeRect(this.X(s.xmin), this.Y(s.ymax), this.X(s.xmax) - this.X(s.xmin), this.Y(s.ymin) - this.Y(s.ymax));
    },
    _fmt: function (v, step) {                   // rotulo de tick: decimales segun el paso (0.0043 -> 0.0043, 0.25 -> 0.25), exponencial si es muy grande o muy chico
      step = Math.abs(step || 0); var a = Math.abs(v);
      if (!step) return a < 1e-9 ? "0" : (v === Math.round(v) ? v.toFixed(0) : parseFloat(v.toPrecision(4)).toString());
      if (a < step * 1e-6) return "0";
      if (Math.max(a, step) >= 1e6 || step < 1e-4) return v.toExponential(Math.max(1, Math.min(4, Math.ceil(Math.log10(a / step + 1e-12)))));
      var d = 0; while (d < 10 && Math.abs(Math.round(step * Math.pow(10, d)) / Math.pow(10, d) - step) > 0.01 * step) d++;
      return v.toFixed(d);
    },
    _nf: function (v) { var a = Math.abs(v); if (a < 1e-12) return "0"; if (a >= 1e4 || a < 1e-3) return v.toExponential(2); if (a < 1) return parseFloat(v.toPrecision(3)).toString(); return v.toFixed(2); },
    iX: function (px) { var s = this.S(), v = s.bx0 + (px - s.mL) / s.scx; return s.xlog ? Math.pow(10, v) : v; },   // pixel -> dato
    iY: function (py) { var s = this.S(), v = s.by0 + (s.h - s.mB - py) / s.scy; return s.ylog ? Math.pow(10, v) : v; },
    datatip: function (label) {                  // datatip 2D (hover) estilo MATLAB datacursormode: nudo mas cercano de los datapoint$
      var s = this.S(); s.tipOn = true; s.tipLabel = "" + label;   // el hover lo maneja SIEMPRE _hoverInit (aqui solo se activa la etiqueta)
    },
    datapoint: function (x, y, v) { this.S().dpts.push({ x: x, y: y, v: v }); },
    jet: function (t) {
      t = Math.max(0, Math.min(1, t)); var u = 1 - t;
      function c(z) { return Math.round(255 * Math.max(0, Math.min(1, 1.5 - Math.abs(4 * u - z)))); }
      return "rgb(" + c(3) + "," + c(2) + "," + c(1) + ")";
    },
    // ---- mapas de color (colormap$): jet_r (historico de mlplot: bajo=rojo), jet (MATLAB: bajo=azul), parula, hot, cool, copper, gray, safe ----
    _CM: {
      parula: [[0, 53, 42, 135], [0.25, 15, 119, 219], [0.5, 19, 176, 167], [0.75, 165, 190, 50], [1, 249, 251, 14]],
      hot: [[0, 10, 0, 0], [0.38, 230, 0, 0], [0.75, 255, 210, 0], [1, 255, 255, 255]],
      cool: [[0, 0, 255, 255], [1, 255, 0, 255]],
      copper: [[0, 0, 0, 0], [0.8, 255, 160, 102], [1, 255, 199, 127]],
      gray: [[0, 20, 20, 20], [1, 235, 235, 235]],
      blues: [[0, 222, 235, 247], [0.5, 107, 174, 214], [1, 8, 48, 107]],
      greens: [[0, 229, 245, 224], [0.5, 116, 196, 118], [1, 0, 90, 50]],
      safe: [[0, 30, 120, 210], [0.14, 0, 190, 235], [0.30, 0, 175, 90], [0.45, 150, 215, 40], [0.56, 255, 235, 0], [0.70, 255, 150, 30], [0.85, 235, 40, 45], [1, 215, 0, 140]]
    },
    cmc: function (t, name) {                    // color [r,g,b] del mapa `name` (o el actual) en t∈[0,1]
      t = Math.max(0, Math.min(1, isFinite(t) ? t : 0)); name = name || (this.S() ? this.S().cmap : "abaqus");
      if (CalcpadMap.isName(name)) { if (/_r$/i.test(name)) t = 1 - t; return CalcpadMap.color(t, 1, 0, CalcpadMap.optsFor(name)); }   // color plano de banda (MapPlotter.cs:366)
      if (name === "jet_r" || name === "jet") {
        var u = name === "jet" ? t : 1 - t;
        var c = function (z) { return Math.round(255 * Math.max(0, Math.min(1, 1.5 - Math.abs(4 * u - z)))); };
        return [c(3), c(2), c(1)];
      }
      var S = this._CM[name] || this._CM.parula, i;
      for (i = 1; i < S.length; i++) if (t <= S[i][0]) { var f = (t - S[i - 1][0]) / (S[i][0] - S[i - 1][0]); return [Math.round(S[i - 1][1] + f * (S[i][1] - S[i - 1][1])), Math.round(S[i - 1][2] + f * (S[i][2] - S[i - 1][2])), Math.round(S[i - 1][3] + f * (S[i][3] - S[i - 1][3]))]; }
      var L = S[S.length - 1]; return [L[1], L[2], L[3]];
    },
    cm: function (t, name) { var c = this.cmc(t, name); return "rgb(" + c[0] + "," + c[1] + "," + c[2] + ")"; },
    caxis: function (vmin, vmax) { this.S().clim = [vmin, vmax]; },   // MATLAB caxis: rango de valores para patchv/colorbar
    patch: function (p, t) {
      var ctx = this.S().ctx; ctx.beginPath(); ctx.moveTo(this.X(p[0]), this.Y(p[1]));
      for (var i = 2; i < p.length; i += 2) ctx.lineTo(this.X(p[i]), this.Y(p[i + 1]));
      ctx.closePath(); ctx.fillStyle = this.cm(t); ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.18)"; ctx.lineWidth = 0.5; ctx.stroke();
    },
    patchi: function (p, t1, t2, t3, t4, cmap) {   // cuadrilatero con color INTERPOLADO (bilineal) = surf 'FaceColor','interp' de MATLAB; sin borde -> mapa suave
      var ctx = this.S().ctx, GL = this, iu, iv;
      var ex = Math.max(Math.abs(GL.X(p[4]) - GL.X(p[0])), Math.abs(GL.X(p[2]) - GL.X(p[6])), Math.abs(GL.Y(p[5]) - GL.Y(p[1])), Math.abs(GL.Y(p[3]) - GL.Y(p[7])));
      var N = Math.max(8, Math.min(40, Math.ceil(ex / 3)));   // subceldas segun el tamano en pantalla (suave tambien con zoom)
      function bx(u, v) { return (1 - u) * (1 - v) * p[0] + u * (1 - v) * p[2] + u * v * p[4] + (1 - u) * v * p[6]; }
      function by(u, v) { return (1 - u) * (1 - v) * p[1] + u * (1 - v) * p[3] + u * v * p[5] + (1 - u) * v * p[7]; }
      for (iu = 0; iu < N; iu++) for (iv = 0; iv < N; iv++) {
        var u0 = iu / N, u1 = (iu + 1) / N, v0 = iv / N, v1 = (iv + 1) / N, uc = (u0 + u1) / 2, vc = (v0 + v1) / 2;
        var tc = (1 - uc) * (1 - vc) * t1 + uc * (1 - vc) * t2 + uc * vc * t3 + (1 - uc) * vc * t4;
        ctx.beginPath();
        ctx.moveTo(GL.X(bx(u0, v0)), GL.Y(by(u0, v0)));
        ctx.lineTo(GL.X(bx(u1, v0)), GL.Y(by(u1, v0)));
        ctx.lineTo(GL.X(bx(u1, v1)), GL.Y(by(u1, v1)));
        ctx.lineTo(GL.X(bx(u0, v1)), GL.Y(by(u0, v1)));
        ctx.closePath();
        var col = GL.cm(tc, cmap); ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 0.6; ctx.fill(); ctx.stroke();   // stroke del mismo color = sin costuras entre subceldas
      }
    },
    fill: function (p, col) {
      var ctx = this.S().ctx; ctx.beginPath(); ctx.moveTo(this.X(p[0]), this.Y(p[1]));
      for (var i = 2; i < p.length; i += 2) ctx.lineTo(this.X(p[i]), this.Y(p[i + 1]));
      ctx.closePath(); ctx.fillStyle = col; ctx.fill();
      ctx.strokeStyle = _c("#888","#8a8272"); ctx.lineWidth = 1; ctx.stroke();
    },
    line: function (x1, y1, x2, y2, col) {
      var ctx = this.S().ctx; ctx.strokeStyle = col; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(this.X(x1), this.Y(y1)); ctx.lineTo(this.X(x2), this.Y(y2)); ctx.stroke();
    },
    plot: function (x1, y1, x2, y2, col) {
      var ctx = this.S().ctx; ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(this.X(x1), this.Y(y1)); ctx.lineTo(this.X(x2), this.Y(y2)); ctx.stroke();
      this._h(x1, y1); this._h(x2, y2);
    },
    scatter: function (x, y, col) {
      var ctx = this.S().ctx; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(this.X(x), this.Y(y), 4, 0, 6.2832); ctx.fill();
      this._h(x, y);
    },
    rectangle: function (x1, y1, x2, y2, col) {
      var ctx = this.S().ctx; ctx.strokeStyle = col; ctx.lineWidth = 1.5;
      ctx.strokeRect(this.X(x1), this.Y(y1), this.X(x2) - this.X(x1), this.Y(y2) - this.Y(y1));
    },
    fixed: function (x1, y, x2) {                  // apoyo EMPOTRADO: linea + rayado de tierra
      var ctx = this.S().ctx, a = this.X(x1), b = this.X(x2), yy = this.Y(y), i, n, d = 8;
      ctx.strokeStyle = _c("#333","#e8e2d4"); ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(a, yy); ctx.lineTo(b, yy); ctx.stroke();
      ctx.lineWidth = 1; n = Math.max(4, Math.round((b - a) / 11));
      for (i = 0; i <= n; i++) { var px = a + i * (b - a) / n; ctx.beginPath(); ctx.moveTo(px, yy); ctx.lineTo(px - d, yy + d); ctx.stroke(); }
    },
    pinned: function (x, y) {                       // apoyo ARTICULADO: triangulo + rayado
      var ctx = this.S().ctx, px = this.X(x), py = this.Y(y), w = 8, h = 11, i;
      ctx.strokeStyle = _c("#333","#e8e2d4"); ctx.fillStyle = "#fff"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - w, py + h); ctx.lineTo(px + w, py + h); ctx.closePath(); ctx.stroke();
      ctx.lineWidth = 1;
      for (i = 0; i <= 5; i++) { var qx = px - w + i * 2 * w / 5; ctx.beginPath(); ctx.moveTo(qx, py + h); ctx.lineTo(qx - 5, py + h + 5); ctx.stroke(); }
    },
    quiver: function (x, y, dx, dy, col) {
      var ctx = this.S().ctx, x1 = this.X(x), y1 = this.Y(y), x2 = this.X(x + dx), y2 = this.Y(y + dy);
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      var a = Math.atan2(y2 - y1, x2 - x1), h = 8;
      ctx.beginPath(); ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - h * Math.cos(a - 0.4), y2 - h * Math.sin(a - 0.4));
      ctx.lineTo(x2 - h * Math.cos(a + 0.4), y2 - h * Math.sin(a + 0.4));
      ctx.closePath(); ctx.fill();
      this._h(x + dx, y + dy, "", "dx = " + this._nf(dx) + "<br>dy = " + this._nf(dy));
    },
    moment: function (x, y, col) {
      var ctx = this.S().ctx, cx = this.X(x), cy = this.Y(y), r = 16, a1 = -2.2, a2 = 2.2;
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(cx, cy, r, a1, a2, false); ctx.stroke();
      var ex = cx + r * Math.cos(a2), ey = cy + r * Math.sin(a2), tx = -Math.sin(a2), ty = Math.cos(a2), h = 8;
      ctx.beginPath(); ctx.moveTo(ex + h * tx, ey + h * ty);
      ctx.lineTo(ex - 0.5 * h * ty, ey + 0.5 * h * tx); ctx.lineTo(ex + 0.5 * h * ty, ey - 0.5 * h * tx);
      ctx.closePath(); ctx.fill();
    },
    text: function (x, y, s, col) {
      var ctx = this.S().ctx; ctx.fillStyle = col || _c("#333","#e8e2d4"); ctx.font = "12px Segoe UI";
      ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(s, this.X(x), this.Y(y));
    },
    title: function (s) {                        // en 3D se guarda y se redibuja al orbitar
      var st = this.S(), ctx = st.ctx; st.ttl = s;
      if (st.mode === "3d" && st.prims && st.prims.length) { this._draw3(st); return; }   // 3D: reserva el margen superior y redibuja (el titulo no pisa los rotulos de eje)
      ctx.fillStyle = _c("#222","#f3eddd"); ctx.font = "bold 14px Segoe UI";
      ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillText(s, st.w / 2, 4); ctx.textAlign = "left";
    },
    xlabel: function (s) {
      var st = this.S(), ctx = st.ctx; ctx.fillStyle = _c("#333","#e8e2d4"); ctx.font = "12px Segoe UI";
      ctx.textAlign = "center"; ctx.textBaseline = "bottom"; ctx.fillText(s, st.w / 2, st.h - 3); ctx.textAlign = "left";
    },
    ylabel: function (s) {
      var st = this.S(), ctx = st.ctx; ctx.save(); ctx.translate(12, st.h / 2); ctx.rotate(-1.5708);
      ctx.fillStyle = _c("#333","#e8e2d4"); ctx.font = "12px Segoe UI"; ctx.textAlign = "center"; ctx.fillText(s, 0, 0); ctx.restore();
    },
    colorbar: function (vmin, vmax, rev) {
      var s = this.S();
      if (s.mode === "3d") { s.prims.push({ k: "cbar", a: vmin, b: vmax, rev: rev, cmap: s.cmap }); return; }
      this._cbar(s, vmin, vmax, rev);
    },
    _cbar: function (s, vmin, vmax, rev, cmap, ya0, ya1, label) {   // ya0/ya1: tramo vertical opcional (varias barras, una por cuerpo)
      if (CalcpadMap.isName(cmap || s.cmap)) return this._cbarCp(s, vmin, vmax, rev, cmap || s.cmap, ya0, ya1, label);
      var ctx = s.ctx, n = 160, x0 = s.w - 76, y1 = ya0 !== undefined ? ya0 : (s.mT || 14), y0 = ya1 !== undefined ? ya1 : s.h - (s.mB || 26), w = 18, i, k;
      cmap = cmap || s.cmap;
      for (i = 0; i < n; i++) {
        var t = (i + 0.5) / n, ya = y0 - i / n * (y0 - y1), yb = y0 - (i + 1) / n * (y0 - y1);
        ctx.fillStyle = this.cm(rev ? 1 - t : t, cmap); ctx.fillRect(x0, yb, w, ya - yb + 0.6);   // rev=1: valor alto (arriba) = ROJO con jet_r
      }
      ctx.strokeStyle = _c("#444","#a89f8c"); ctx.lineWidth = 1; ctx.strokeRect(x0, y1, w, y0 - y1);
      ctx.fillStyle = _c("#333","#e8e2d4"); ctx.font = "11px Segoe UI"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      var nk = (y0 - y1) > 150 ? 5 : 2;
      for (k = 0; k <= nk; k++) {
        var v = vmin + k / nk * (vmax - vmin), yy = y0 - k / nk * (y0 - y1);
        ctx.fillText(this._nf(v), x0 + w + 6, yy);
        ctx.beginPath(); ctx.moveTo(x0 + w, yy); ctx.lineTo(x0 + w + 4, yy); ctx.stroke();
      }
      if (label) { ctx.font = "bold 10px Segoe UI"; ctx.textAlign = "center"; ctx.textBaseline = "bottom"; ctx.fillText(label, x0 + w / 2 + 12, y1 - 8); ctx.textAlign = "left"; }
    },
    _cbarCp: function (s, vmin, vmax, rev, cmap, ya0, ya1, label) {   // barra estilo Calcpad: 12 bandas, 13 marcas, numeros con su formato (MapPlotter.cs:348-392)
      var smB = s._cpSm || CalcpadMap.opts.smooth, ctx = s.ctx, NC = smB ? 100 : CalcpadMap.NC, x0 = s.w - 76, y1 = ya0 !== undefined ? ya0 : (s.mT || 14), y0 = ya1 !== undefined ? ya1 : s.h - (s.mB || 26), w = 14, h = y0 - y1, i;
      for (i = 0; i < NC; i++) { var t = (i + 0.5) / NC; if (rev) t = 1 - t; ctx.fillStyle = s._cpSm ? CalcpadMap.css(/_r$/i.test(cmap) ? 1 - t : t, CalcpadMap.optsFor(cmap, { smooth: true })) : this.cm(t, cmap); ctx.fillRect(x0, y0 - (i + 1) * h / NC, w, h / NC + 0.5); }
      ctx.strokeStyle = _c("#000", "#a89f8c"); ctx.lineWidth = 1; ctx.strokeRect(x0, y1, w, h);
      var T = CalcpadMap.ticks(vmin, vmax), fs = Math.max(8, Math.min(11, h / CalcpadMap.NC - 2));
      ctx.font = fs + "px Segoe UI"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      for (i = 0; i <= CalcpadMap.NC; i++) {
        var yy = y0 - i * h / CalcpadMap.NC; ctx.strokeStyle = "rgba(0,0,0,0.35)"; ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x0 + w, yy); ctx.stroke();
        ctx.fillStyle = _c("#000", "#e8e2d4"); ctx.fillText(CalcpadMap.fmt(T[i]), x0 + w + 4, yy);
      }
      if (label) { ctx.font = "bold 10px Segoe UI"; ctx.textAlign = "center"; ctx.textBaseline = "bottom"; ctx.fillStyle = _c("#333", "#e8e2d4"); ctx.fillText(label, x0 + w / 2 + 12, y1 - 8); ctx.textAlign = "left"; }
    },
    plotmap: function (pal, smooth, shadows, light) { CalcpadMap.setOptions({ palette: pal, smooth: smooth, shadows: shadows, light: light }); },   // = barra de Calcpad VM: Palette, Smooth, Shadows, dirección
    colormap: function (name) { this.S().cmap = "" + name; },   // abaqus (defecto) | calcpad | *_r   // jet_r (defecto historico) | jet | parula | hot | cool | copper | gray | blues | greens | safe

    // ===================== CHARTS MATLAB (elemento por elemento; el .cpd hace el #for) =====================
    bar: function (x, y, w, col) {                  // una barra (de 0 a y), centrada en x, ancho w
      var ctx = this.S().ctx, x1 = this.X(x - w / 2), x2 = this.X(x + w / 2), y0 = this.Y(0), y1 = this.Y(y);
      ctx.fillStyle = col || "#1f6feb"; ctx.fillRect(x1, Math.min(y0, y1), x2 - x1, Math.abs(y1 - y0));
      ctx.strokeStyle = "rgba(0,0,0,0.35)"; ctx.lineWidth = 1; ctx.strokeRect(x1, Math.min(y0, y1), x2 - x1, Math.abs(y1 - y0));
      this._h(x, y);
    },
    stem: function (x, y, col) {                    // tallo (stem): linea 0->y + circulo
      var ctx = this.S().ctx, c = col || "#1f6feb"; ctx.strokeStyle = c; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(this.X(x), this.Y(0)); ctx.lineTo(this.X(x), this.Y(y)); ctx.stroke();
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(this.X(x), this.Y(y), 3.5, 0, 6.2832); ctx.fill();
      this._h(x, y);
    },
    area: function (x1, y1, x2, y2, col) {          // relleno hasta y=0 (trapecio) + borde superior
      var ctx = this.S().ctx; ctx.beginPath();
      ctx.moveTo(this.X(x1), this.Y(0)); ctx.lineTo(this.X(x1), this.Y(y1)); ctx.lineTo(this.X(x2), this.Y(y2)); ctx.lineTo(this.X(x2), this.Y(0)); ctx.closePath();
      ctx.fillStyle = col || "rgba(31,111,235,0.35)"; ctx.fill();
      ctx.strokeStyle = "#1f6feb"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(this.X(x1), this.Y(y1)); ctx.lineTo(this.X(x2), this.Y(y2)); ctx.stroke();
    },
    stairs: function (x1, y1, x2, y2, col) {        // escalon: horizontal en y1 hasta x2, luego sube a y2
      var ctx = this.S().ctx; ctx.strokeStyle = col || _c("#333","#e8e2d4"); ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(this.X(x1), this.Y(y1)); ctx.lineTo(this.X(x2), this.Y(y1)); ctx.lineTo(this.X(x2), this.Y(y2)); ctx.stroke();
    },
    errorbar: function (x, y, e, col) {             // punto + barra vertical ±e con tapas
      var ctx = this.S().ctx, c = col || _c("#333","#e8e2d4"), px = this.X(x), pa = this.Y(y - e), pb = this.Y(y + e), w = 4;
      ctx.strokeStyle = c; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(px, pa); ctx.lineTo(px, pb); ctx.moveTo(px - w, pa); ctx.lineTo(px + w, pa); ctx.moveTo(px - w, pb); ctx.lineTo(px + w, pb); ctx.stroke();
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(px, this.Y(y), 3, 0, 6.2832); ctx.fill();
      this._h(x, y, "", "x = " + this._nf(x) + "<br>y = " + this._nf(y) + " &plusmn; " + this._nf(e));
    },
    marker: function (x, y, type, col) {            // marcadores MATLAB: o . * + x s d ^ v
      var ctx = this.S().ctx, px = this.X(x), py = this.Y(y), r = 4, c = col || "#1f6feb", t = "" + type; this._h(x, y);
      ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 1.5;
      if (t === "o") { ctx.beginPath(); ctx.arc(px, py, r, 0, 6.2832); ctx.stroke(); }
      else if (t === ".") { ctx.beginPath(); ctx.arc(px, py, 2, 0, 6.2832); ctx.fill(); }
      else if (t === "*" || t === "+") { ctx.beginPath(); ctx.moveTo(px - r, py); ctx.lineTo(px + r, py); ctx.moveTo(px, py - r); ctx.lineTo(px, py + r); if (t === "*") { ctx.moveTo(px - r * 0.7, py - r * 0.7); ctx.lineTo(px + r * 0.7, py + r * 0.7); ctx.moveTo(px - r * 0.7, py + r * 0.7); ctx.lineTo(px + r * 0.7, py - r * 0.7); } ctx.stroke(); }
      else if (t === "x") { ctx.beginPath(); ctx.moveTo(px - r, py - r); ctx.lineTo(px + r, py + r); ctx.moveTo(px - r, py + r); ctx.lineTo(px + r, py - r); ctx.stroke(); }
      else if (t === "s") { ctx.strokeRect(px - r, py - r, 2 * r, 2 * r); }
      else if (t === "d") { ctx.beginPath(); ctx.moveTo(px, py - r); ctx.lineTo(px + r, py); ctx.lineTo(px, py + r); ctx.lineTo(px - r, py); ctx.closePath(); ctx.stroke(); }
      else if (t === "^") { ctx.beginPath(); ctx.moveTo(px, py - r); ctx.lineTo(px + r, py + r); ctx.lineTo(px - r, py + r); ctx.closePath(); ctx.stroke(); }
      else if (t === "v") { ctx.beginPath(); ctx.moveTo(px, py + r); ctx.lineTo(px + r, py - r); ctx.lineTo(px - r, py - r); ctx.closePath(); ctx.stroke(); }
    },
    imagesc: function (x, y, w, h, t) {             // una celda coloreada (imagesc/pcolor/heatmap) por valor t∈[0,1]
      var ctx = this.S().ctx, x1 = this.X(x), y1 = this.Y(y + h);
      ctx.fillStyle = this.jet(t); ctx.fillRect(x1, y1, this.X(x + w) - x1 + 0.6, this.Y(y) - y1 + 0.6);
    },
    contourCell: function (x0, y0, x1, y1, v00, v10, v11, v01, lv, col) {  // marching squares de 1 celda
      var c = [v00, v10, v11, v01], xx = [x0, x1, x1, x0], yy = [y0, y0, y1, y1], pts = [], i, j;
      for (i = 0; i < 4; i++) { j = (i + 1) % 4; var a = c[i], b = c[j]; if ((a < lv) !== (b < lv)) { var tt = (lv - a) / (b - a); pts.push(xx[i] + tt * (xx[j] - xx[i]), yy[i] + tt * (yy[j] - yy[i])); } }
      if (pts.length >= 4) { var ctx = this.S().ctx; ctx.strokeStyle = col || _c("#222","#f3eddd"); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(this.X(pts[0]), this.Y(pts[1])); for (var k = 2; k < pts.length; k += 2) ctx.lineTo(this.X(pts[k]), this.Y(pts[k + 1])); ctx.stroke(); }
    },
    polar: function (theta, r, col) {               // un punto polar (theta en GRADOS); usar axis simetrico ±rmax
      var a = theta * 0.0174533, ctx = this.S().ctx;
      ctx.fillStyle = col || "#1f6feb"; ctx.beginPath(); ctx.arc(this.X(r * Math.cos(a)), this.Y(r * Math.sin(a)), 3, 0, 6.2832); ctx.fill();
    },
    legend: function (x, y, label, col) {           // una entrada de leyenda (swatch + texto) en coords de DATOS
      var ctx = this.S().ctx, px = this.X(x), py = this.Y(y);
      ctx.fillStyle = col || "#1f6feb"; ctx.fillRect(px, py - 5, 16, 3.5);
      ctx.fillStyle = _c("#222","#f3eddd"); ctx.font = "11px Segoe UI"; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(label, px + 22, py - 3);
    },
    pie: function (cx, cy, r, a0, a1, col) {         // una porcion de pastel (angulos en GRADOS, a0>a1 = horario); el .cpd recorre las rebanadas
      var s = this.S(), ctx = s.ctx, pcx = this.X(cx), pcy = this.Y(cy), pr = r * s.scx;
      ctx.beginPath(); ctx.moveTo(pcx, pcy); ctx.arc(pcx, pcy, pr, -a0 * 0.0174533, -a1 * 0.0174533, false); ctx.closePath();
      ctx.fillStyle = col || "#1f6feb"; ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.stroke();
    },
    compass: function (dx, dy, col) {               // flecha desde el ORIGEN (0,0) — campo polar/direccional
      this.quiver(0, 0, dx, dy, col || "#1f6feb");
    },

    // ===================== 3D (interactivo: arrastrar para orbitar) =====================
    view3: function (azd, eld) { var s = this.S(); s.az = azd * 0.0174533; s.el = eld * 0.0174533; },
    axis3: function (x0, x1, y0, y1, z0, z1) {
      var s = this.S(); s.mode = "3d"; s.prims = []; s.dpts3 = []; s.bb = [x0, x1, y0, y1, z0, z1];
    },
    datapoint3: function (x, y, z, v) { var s = this.S(); (s.dpts3 || (s.dpts3 = [])).push({ x: x, y: y, z: z, v: v }); },
    fill3: function (p, t) { this.S().prims.push({ k: "face", p: p, c: this.jet(t) }); },
    line3: function (x1, y1, z1, x2, y2, z2, col) { this.S().prims.push({ k: "line3", p: [x1, y1, z1, x2, y2, z2], c: col }); },
    text3: function (x, y, z, str, col) { this.S().prims.push({ k: "text3", p: [x, y, z], s: str, c: col || _c("#333","#e8e2d4") }); },
    _pr: function (s, x, y, z) {                       // proyeccion ortografica con s.az, s.el
      var ca = Math.cos(s.az), sa = Math.sin(s.az), ce = Math.cos(s.el), se = Math.sin(s.el);
      if (s.k3) { x *= s.k3[0]; y *= s.k3[1]; z *= s.k3[2]; }   // escala por eje (surf$: caja tipo MATLAB)
      var x1 = x * ca + y * sa, y1 = -x * sa + y * ca;
      return [x1, -(y1 * se) + z * ce, y1 * ce + z * se];
    },
    _fit: function (s) {                               // escala/centro segun bbox proyectada
      var b = s.bb, p = [], i, j, k;
      for (i = 0; i < 2; i++) for (j = 0; j < 2; j++) for (k = 0; k < 2; k++)
        p.push(this._pr(s, i ? b[1] : b[0], j ? b[3] : b[2], k ? b[5] : b[4]));
      var mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
      for (i = 0; i < p.length; i++) { mnx = Math.min(mnx, p[i][0]); mxx = Math.max(mxx, p[i][0]); mny = Math.min(mny, p[i][1]); mxy = Math.max(mxy, p[i][1]); }
      var tp = s.ttl ? 26 : 0, aW = s.w - 2 * s.padx - 80, aH = s.h - 2 * s.pady - tp;
      s.sc3 = Math.min(aW / (mxx - mnx), aH / (mxy - mny));
      s.ox3 = s.padx + (aW - (mxx - mnx) * s.sc3) / 2 - mnx * s.sc3;
      s.oy3 = s.h - s.pady - (aH - (mxy - mny) * s.sc3) / 2 + mny * s.sc3;
    },
    _P: function (s, x, y, z) { var q = this._pr(s, x, y, z); return [s.ox3 + q[0] * s.sc3, s.oy3 - q[1] * s.sc3, q[2]]; },
    // ---- ejes cartesianos 3D: caja (bbox) + ejes X/Y/Z con ticks, numeros y etiquetas ----
    _axes3: function (s) {
      var ctx = s.ctx, ML = this, b = s.bb, i;
      function P(x, y, z) { return ML._P(s, x, y, z); }
      var c = [[b[0], b[2], b[4]], [b[1], b[2], b[4]], [b[1], b[3], b[4]], [b[0], b[3], b[4]],
               [b[0], b[2], b[5]], [b[1], b[2], b[5]], [b[1], b[3], b[5]], [b[0], b[3], b[5]]];
      var e = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
      ctx.strokeStyle = "rgba(120,130,140,0.30)"; ctx.lineWidth = 1;
      for (i = 0; i < e.length; i++) { var a = P.apply(null, c[e[i][0]]), d = P.apply(null, c[e[i][1]]); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(d[0], d[1]); ctx.stroke(); }
      this._axis3line(s, b[0], b[2], b[4], b[1], b[2], b[4], "x");
      this._axis3line(s, b[0], b[2], b[4], b[0], b[3], b[4], "y");
      this._axis3line(s, b[0], b[2], b[4], b[0], b[2], b[5], "z");
    },
    _axis3line: function (s, x0, y0, z0, x1, y1, z1, w) {
      var ctx = s.ctx, ML = this, a = ML._P(s, x0, y0, z0), b = ML._P(s, x1, y1, z1), i, n = 4;
      ctx.strokeStyle = _c("#777","#9a9180"); ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      ctx.fillStyle = _c("#555","#c9c0ad"); ctx.font = "10px Segoe UI"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (i = 0; i <= n; i++) {
        var t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, z = z0 + (z1 - z0) * t, q = ML._P(s, x, y, z);
        var val = w === "x" ? x : (w === "y" ? y : z);
        ctx.fillText(ML._nf(val), q[0] + (w === "y" ? -13 : (w === "z" ? -13 : 0)), q[1] + (w === "x" ? 11 : 0));
      }
      ctx.fillStyle = _c("#222","#f3eddd"); ctx.font = "bold 12px Segoe UI";
      ctx.fillText(w.toUpperCase(), b[0] + (w === "x" ? 16 : (w === "y" ? -16 : -16)), b[1] + (w === "z" ? -10 : 10));
    },
    _draw3: function (s) {                             // re-dibuja toda la escena 3D
      var ctx = s.ctx, ML = this, i, k, q;
      ctx.clearRect(0, 0, s.w, s.h);
      this._fit(s);
      if (s.bb) this._axes3(s);                        // ejes cartesianos XYZ al fondo
      var items = [];
      for (i = 0; i < s.prims.length; i++) {
        var o = s.prims[i];
        if (o.k === "face") {
          var poly = [], d = 0, n = o.p.length / 3;
          for (k = 0; k < n; k++) { q = ML._P(s, o.p[3 * k], o.p[3 * k + 1], o.p[3 * k + 2]); poly.push(q[0], q[1]); d += q[2]; }
          items.push({ k: "face", poly: poly, depth: d / n, c: o.c });
        } else if (o.k === "surf") {
          ML._surfItems(s, o, items);
        } else if (o.k === "line3") {
          var a = ML._P(s, o.p[0], o.p[1], o.p[2]), b = ML._P(s, o.p[3], o.p[4], o.p[5]);
          items.push({ k: "line", a: a, b: b, depth: (a[2] + b[2]) / 2, c: o.c });
        } else if (o.k === "text3") {
          q = ML._P(s, o.p[0], o.p[1], o.p[2]); items.push({ k: "text", x: q[0], y: q[1], s: o.s, depth: q[2] + 1e6, c: o.c });
        }
      }
      items.sort(function (a, b) { return a.depth - b.depth; });
      s.sitems = items;                                // para el hover (valor interpolado bajo el cursor)
      for (i = 0; i < items.length; i++) {
        var t = items[i];
        if (t.k === "sub") {
          ctx.beginPath(); ctx.moveTo(t.poly[0], t.poly[1]); ctx.lineTo(t.poly[2], t.poly[3]); ctx.lineTo(t.poly[4], t.poly[5]); ctx.lineTo(t.poly[6], t.poly[7]); ctx.closePath();
          ctx.fillStyle = t.col; ctx.fill();
          if (t.ec) { ctx.strokeStyle = t.ec; ctx.lineWidth = t.ew; ctx.stroke(); }
          else if (!t.noseam) { ctx.strokeStyle = t.col; ctx.lineWidth = 0.7; ctx.stroke(); }     // borde del mismo color: sin costuras entre subceldas
          if (t.ed) { ctx.strokeStyle = "rgba(0,0,0,0.30)"; ctx.lineWidth = 0.5; ctx.beginPath(); for (k = 0; k < t.ed.length; k++) { ctx.moveTo(t.ed[k][0], t.ed[k][1]); ctx.lineTo(t.ed[k][2], t.ed[k][3]); } ctx.stroke(); }   // solo la malla ORIGINAL, fina
        } else if (t.k === "face") {
          ctx.beginPath(); ctx.moveTo(t.poly[0], t.poly[1]);
          for (k = 2; k < t.poly.length; k += 2) ctx.lineTo(t.poly[k], t.poly[k + 1]);
          ctx.closePath(); ctx.fillStyle = t.c; ctx.fill();
          ctx.strokeStyle = "rgba(0,0,0,0.22)"; ctx.lineWidth = 0.4; ctx.stroke();
        } else if (t.k === "line") {
          ctx.strokeStyle = t.c; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(t.a[0], t.a[1]); ctx.lineTo(t.b[0], t.b[1]); ctx.stroke();
        } else { ctx.fillStyle = t.c; ctx.font = "12px Segoe UI"; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(t.s, t.x + 4, t.y); }
      }
      for (i = 0; i < s.prims.length; i++) if (s.prims[i].k === "cbar") { var cb = s.prims[i]; this._cbar(s, cb.a, cb.b, cb.rev, cb.cmap, 30, s.h - 30, cb.label); }
      if (s.ttl) { ctx.fillStyle = _c("#222","#f3eddd"); ctx.font = "bold 14px Segoe UI"; ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillText(s.ttl, s.w / 2, 4); }
      ctx.fillStyle = "#999"; ctx.font = "10px Segoe UI"; ctx.textAlign = "left"; ctx.textBaseline = "bottom";
      ctx.fillText("(arrastra para girar)", 6, s.h - 4);
    },
    _surfItems: function (s, o, items) {               // superficie con shading interp/flat/faceted: subdivide cada celda n x n (bilineal en x,y,z y color)
      var ML = this, mode = s.shade || "interp", n = (mode === "interp" && !s.drag) ? Math.max(1, Math.min(16, Math.round(s.nsub || 6))) : 1;
      var nx = o.nx, ny = o.ny, P = o.P, NX = (nx - 1) * n + 1, NY = (ny - 1) * n + 1, G = new Array(NX * NY), I, J, zr = (o.z1 - o.z0) || 1;
      var lut = o.lut || (o.lut = (function () { var L = [], q; for (q = 0; q <= 255; q++) L.push(ML.cm(q / 255, o.cmap)); return L; })());
      for (J = 0; J < NY; J++) {
        var cj = Math.min(Math.floor(J / n), ny - 2), v = J / n - cj;
        for (I = 0; I < NX; I++) {
          var ci = Math.min(Math.floor(I / n), nx - 2), u = I / n - ci;
          var a = P[cj * nx + ci], b = P[cj * nx + ci + 1], c = P[(cj + 1) * nx + ci + 1], d = P[(cj + 1) * nx + ci];
          var w0 = (1 - u) * (1 - v), w1 = u * (1 - v), w2 = u * v, w3 = (1 - u) * v;
          var x = w0 * a[0] + w1 * b[0] + w2 * c[0] + w3 * d[0], y = w0 * a[1] + w1 * b[1] + w2 * c[1] + w3 * d[1], z = w0 * a[2] + w1 * b[2] + w2 * c[2] + w3 * d[2];
          var q = ML._P(s, x, y, z); G[J * NX + I] = [q[0], q[1], q[2], z, x, y];
        }
      }
      for (J = 0; J < NY - 1; J++) for (I = 0; I < NX - 1; I++) {
        var g0 = G[J * NX + I], g1 = G[J * NX + I + 1], g2 = G[(J + 1) * NX + I + 1], g3 = G[(J + 1) * NX + I];
        var zc = (g0[3] + g1[3] + g2[3] + g3[3]) / 4, ti = Math.max(0, Math.min(255, Math.round((zc - o.z0) / zr * 255)));
        var it = { k: "sub", poly: [g0[0], g0[1], g1[0], g1[1], g2[0], g2[1], g3[0], g3[1]], depth: (g0[2] + g1[2] + g2[2] + g3[2]) / 4, col: lut[ti], g: [g0, g1, g2, g3] };
        if (mode === "faceted") { it.ec = "rgba(0,0,0,0.45)"; it.ew = 0.6; }
        else if (mode === "interp") {
          var ed = [];
          if (I % n === 0) ed.push([g0[0], g0[1], g3[0], g3[1]]);
          if (J % n === 0) ed.push([g0[0], g0[1], g1[0], g1[1]]);
          if (I === NX - 2) ed.push([g1[0], g1[1], g2[0], g2[1]]);
          if (J === NY - 2) ed.push([g3[0], g3[1], g2[0], g2[1]]);
          if (ed.length) it.ed = ed;
        }
        items.push(it);
      }
    },
    render3: function () {                             // primer dibujo + handlers de rotacion (el hover 3D lo hace _hoverInit)
      var ML = this, s = this.S(), cv = s.cv;
      ML._draw3(s);
      cv.style.cursor = "grab";
      var x0 = 0, y0 = 0, az0 = 0, el0 = 0;
      cv.onmousedown = function (e) { s.drag = true; x0 = e.clientX; y0 = e.clientY; az0 = s.az; el0 = s.el; cv.style.cursor = "grabbing"; s.tip.style.display = "none"; e.preventDefault(); };
      cv.onmousemove = function (e) {
        if (!s.drag) return;
        s.az = az0 + (e.clientX - x0) * 0.01;
        s.el = el0 + (e.clientY - y0) * 0.01;
        if (s.el > 1.5) s.el = 1.5; if (s.el < -1.5) s.el = -1.5;
        ML._draw3(s);
      };
      var up = function () { var was = s.drag; s.drag = false; cv.style.cursor = "grab"; if (was && s.sitems && s.shade === "interp") ML._draw3(s); };   // plano al arrastrar, interpolado al soltar
      cv.onmouseup = up; window.addEventListener("mouseup", up);
    },

    // ===================== STEPPER (botones "paso a paso") =====================
    // steps$("titulo") -> step$("titulo paso"; "texto") x N -> endsteps$
    // El usuario navega con los botones ◀ Anterior / Siguiente ▶. En el texto:
    //   *negrita*  y  //  = salto de linea. (sin " ; ' < > para no romper el .cpd)
    steps: function (title) {
      var wrap = document.createElement("div");
      wrap.style.cssText = "display:inline-block;vertical-align:top;width:560px;max-width:100%;margin:6px;border:1px solid #cfd6dd;border-radius:10px;background:" + _c("#FFFDF6","#1a1712") + ";font:13px Segoe UI;box-shadow:0 1px 4px rgba(0,0,0,0.08);overflow:hidden";
      var head = document.createElement("div");
      head.style.cssText = "background:#1f6feb;color:#fff;padding:8px 14px;font-weight:bold;font-size:14px";
      head.textContent = title || "Pasos";
      var body = document.createElement("div");
      body.style.cssText = "padding:14px 16px;min-height:96px;line-height:1.55;color:#222";
      var foot = document.createElement("div");
      foot.style.cssText = "display:flex;align-items:center;gap:10px;padding:8px 14px;border-top:1px solid #eee;background:#fafbfc";
      var bcss = "border:1px solid #1f6feb;border-radius:6px;padding:5px 14px;font:13px Segoe UI;cursor:pointer";
      var bprev = document.createElement("button"); bprev.style.cssText = bcss + ";background:" + _c("#FFFDF6","#1a1712") + ";color:#1f6feb"; bprev.textContent = "◀ Anterior";
      var bnext = document.createElement("button"); bnext.style.cssText = bcss + ";background:#1f6feb;color:#fff"; bnext.textContent = "Siguiente ▶";
      var dots = document.createElement("div"); dots.style.cssText = "flex:1;text-align:center;color:#9aa4ad;letter-spacing:2px";
      foot.appendChild(bprev); foot.appendChild(dots); foot.appendChild(bnext);
      wrap.appendChild(head); wrap.appendChild(body); wrap.appendChild(foot);
      var sc = document.currentScript;
      if (sc && sc.parentNode) sc.parentNode.insertBefore(wrap, sc); else document.body.appendChild(wrap);
      this._stp = { cards: [], cur: 0, body: body, dots: dots, prev: bprev, next: bnext };
    },
    step: function (t, html) { if (this._stp) this._stp.cards.push({ t: t, h: html }); },
    endsteps: function () {
      var st = this._stp; if (!st || !st.cards.length) return;
      function fmt(s) { return String(s).replace(/\*([^*]+)\*/g, "<b>$1</b>").replace(/\/\//g, "<br>"); }
      function show(i) {
        st.cur = Math.max(0, Math.min(st.cards.length - 1, i));
        var c = st.cards[st.cur];
        st.body.innerHTML = "<div style='font-weight:bold;color:#1f6feb;margin-bottom:7px;font-size:14px'>" + fmt(c.t) + "</div>" + fmt(c.h);
        var d = ""; for (var k = 0; k < st.cards.length; k++) d += (k === st.cur ? "●" : "○") + " ";
        st.dots.innerHTML = d + "<span style='margin-left:6px;font-size:12px;letter-spacing:0'>" + (st.cur + 1) + " / " + st.cards.length + "</span>";
        st.prev.style.opacity = st.cur === 0 ? 0.4 : 1;
        st.next.style.opacity = st.cur === st.cards.length - 1 ? 0.4 : 1;
      }
      st.prev.onclick = function () { show(st.cur - 1); };
      st.next.onclick = function () { show(st.cur + 1); };
      show(0);
      this._stp = null;
    }
  };

  // ===================== mlplot2: relleno suave, isolineas, campo con hover continuo, bandas tipo SAFE =====================
  // Orden de uso (despues de figure$/axis$):  datapoint$ (nx*ny nudos, fila a fila, x rapido) -> smooth$|bands$ -> isolines$ -> fieldtip$
  ML._jetc = function (t) { return this.cmc(t, "jet_r"); };
  ML._grid = function (nx, ny) {               // arma la grilla regular a partir de los datapoint$
    var s = this.S(), d = s.dpts, V = [], i, j, x0 = 1e300, x1 = -1e300, y0 = 1e300, y1 = -1e300;
    for (j = 0; j < ny; j++) {
      V.push([]);
      for (i = 0; i < nx; i++) { var p = d[j * nx + i]; V[j].push(p.v); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    }
    s.gr = { nx: nx, ny: ny, V: V, x0: x0, x1: x1, y0: y0, y1: y1 };
    return s.gr;
  };
  ML._bil = function (g, x, y) {               // valor bilineal en (x,y) de datos; null fuera de la grilla
    var e = 1e-9 * (g.x1 - g.x0), fx, fy, i, j, a, b;
    if (x < g.x0 - e || x > g.x1 + e || y < g.y0 - e || y > g.y1 + e) return null;
    fx = Math.max(0, Math.min(g.nx - 1, (x - g.x0) / (g.x1 - g.x0) * (g.nx - 1)));
    fy = Math.max(0, Math.min(g.ny - 1, (y - g.y0) / (g.y1 - g.y0) * (g.ny - 1)));
    i = Math.min(g.nx - 2, Math.floor(fx)); j = Math.min(g.ny - 2, Math.floor(fy)); a = fx - i; b = fy - j;
    return (1 - a) * (1 - b) * g.V[j][i] + a * (1 - b) * g.V[j][i + 1] + (1 - a) * b * g.V[j + 1][i] + a * b * g.V[j + 1][i + 1];
  };
  ML._pixfill = function (nx, ny, colfn) {     // relleno por PIXEL de la grilla (putImageData en pixeles de dispositivo)
    var s = this.S(), g = this._grid(nx, ny), ctx = s.ctx, dpr = s.dpr, px, py, q = 0;
    var xa = Math.round(this.X(g.x0) * dpr), xb = Math.round(this.X(g.x1) * dpr), ya = Math.round(this.Y(g.y1) * dpr), yb = Math.round(this.Y(g.y0) * dpr);
    var W = xb - xa, H = yb - ya; if (W <= 0 || H <= 0) return;
    var im = ctx.createImageData(W, H), dd = im.data;
    for (py = 0; py < H; py++) for (px = 0; px < W; px++, q += 4) {
      var v = this._bil(g, this.iX((xa + px + 0.5) / dpr), this.iY((ya + py + 0.5) / dpr));
      if (v === null) continue;
      var c = colfn(v); dd[q] = c[0]; dd[q + 1] = c[1]; dd[q + 2] = c[2]; dd[q + 3] = 255;
    }
    ctx.putImageData(im, xa, ya);
  };
  ML.smooth = function (nx, ny, vmin, vmax) {  // relleno SUAVE (color por pixel, bilineal entre nudos) con el colormap actual
    var s = this.S(), self = this, cmap = s.cmap; s.vr = [vmin, vmax];
    this._pixfill(nx, ny, function (v) { return self.cmc((v - vmin) / (vmax - vmin), cmap); });
  };
  ML.isolines = function (nx, ny, v0, dv, v1) { // ISOLINEAS cada dv desde v0 hasta v1, rotuladas, con color de contraste respecto al relleno
    var s = this.S(), g = s.gr || this._grid(nx, ny), ctx = s.ctx, K = 6, NX = (nx - 1) * K + 1, NY = (ny - 1) * K + 1, U = [], i, j, n, L;
    var vr = s.vr || [v0, v1], yc = (g.y0 + g.y1) / 2;
    for (j = 0; j < NY; j++) { U.push([]); for (i = 0; i < NX; i++) U[j].push(this._bil(g, g.x0 + i * (g.x1 - g.x0) / (NX - 1), g.y0 + j * (g.y1 - g.y0) / (NY - 1))); }
    function gx(i) { return g.x0 + i * (g.x1 - g.x0) / (NX - 1); }
    function gy(j) { return g.y0 + j * (g.y1 - g.y0) / (NY - 1); }
    for (n = 0; n < 500; n++) {
      L = v0 + n * dv; if (L > v1 + 1e-9) break;
      var cc = this.cmc((L - vr[0]) / (vr[1] - vr[0])), lum = 0.299 * cc[0] + 0.587 * cc[1] + 0.114 * cc[2];
      var line = lum > 150 ? "rgba(0,0,0,0.80)" : "rgba(255,255,255,0.95)", halo = lum > 150 ? "rgba(255,255,255,0.75)" : "rgba(0,0,0,0.65)";
      var segs = [];
      for (j = 0; j < NY - 1; j++) for (i = 0; i < NX - 1; i++) {
        var a = U[j][i], b = U[j][i + 1], c = U[j + 1][i + 1], d = U[j + 1][i], p = [];
        var cr = function (va, vb, xa, ya, xb, yb) { if ((va > L) === (vb > L)) return; var f = (L - va) / (vb - va); p.push([xa + f * (xb - xa), ya + f * (yb - ya)]); };
        cr(a, b, gx(i), gy(j), gx(i + 1), gy(j)); cr(b, c, gx(i + 1), gy(j), gx(i + 1), gy(j + 1));
        cr(d, c, gx(i), gy(j + 1), gx(i + 1), gy(j + 1)); cr(a, d, gx(i), gy(j), gx(i), gy(j + 1));
        if (p.length === 2) segs.push([p[0], p[1]]);
        else if (p.length === 4) { segs.push([p[0], p[3]]); segs.push([p[1], p[2]]); }
      }
      if (!segs.length) continue;
      ctx.strokeStyle = line; ctx.lineWidth = 1.3; ctx.beginPath();
      var best = null, bd = 1e300, k;
      for (k = 0; k < segs.length; k++) {
        ctx.moveTo(this.X(segs[k][0][0]), this.Y(segs[k][0][1])); ctx.lineTo(this.X(segs[k][1][0]), this.Y(segs[k][1][1]));
        var my = (segs[k][0][1] + segs[k][1][1]) / 2, dd = Math.abs(my - yc);
        if (dd < bd) { bd = dd; best = segs[k]; }
      }
      ctx.stroke();
      var lx = this.X((best[0][0] + best[1][0]) / 2), ly = this.Y((best[0][1] + best[1][1]) / 2), txt = "" + parseFloat(L.toFixed(3));
      ctx.font = "bold 10px Segoe UI"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.lineWidth = 3; ctx.strokeStyle = halo; ctx.strokeText(txt, lx, ly); ctx.fillStyle = line; ctx.fillText(txt, lx, ly);
    }
    ctx.textAlign = "left";
  };
  ML.fieldtip = function (label, dec) {        // hover CONTINUO del campo de la grilla: nombre (con unidades) + valor con `dec` decimales + coordenadas
    this.S().ftip = { label: "" + label, dec: dec === undefined ? 3 : dec };
  };
  ML.safecolor = function (t) { return this.cmc(t, "safe"); };
  ML.bands = function (nx, ny, vmin, vmax, step) {   // relleno por pixel CUANTIZADO a niveles de `step` (estilo SAFE, sin lineas)
    var s = this.S(), self = this, nb = Math.max(1, Math.round((vmax - vmin) / step)); s.vr = [vmin, vmax];
    this._pixfill(nx, ny, function (v) { var k = Math.max(0, Math.min(nb - 1, Math.floor((v - vmin) / step + 1e-9))); return self.safecolor((k + 0.5) / nb); });
  };
  ML.safebar = function (vmin, vmax, step) {         // barra de color por bandas con etiquetas cada `step`
    var s = this.S(), ctx = s.ctx, nb = Math.max(1, Math.round((vmax - vmin) / step)), x0 = s.w - 56, y1 = s.mT, y0 = s.h - s.mB, w = 18, i;
    for (i = 0; i < nb; i++) {
      var ya = y0 - i / nb * (y0 - y1), yb = y0 - (i + 1) / nb * (y0 - y1), c = this.safecolor((i + 0.5) / nb);
      ctx.fillStyle = "rgb(" + c[0] + "," + c[1] + "," + c[2] + ")"; ctx.fillRect(x0, yb, w, ya - yb + 0.6);
    }
    ctx.strokeStyle = _c("#444","#a89f8c"); ctx.lineWidth = 1; ctx.strokeRect(x0, y1, w, y0 - y1);
    ctx.fillStyle = _c("#333","#e8e2d4"); ctx.font = "11px Segoe UI"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
    for (i = 0; i <= nb; i++) { var yy = y0 - i / nb * (y0 - y1); ctx.fillText("" + parseFloat((vmin + i * step).toFixed(3)), x0 + w + 6, yy); ctx.beginPath(); ctx.moveTo(x0 + w, yy); ctx.lineTo(x0 + w + 4, yy); ctx.stroke(); }
  };

  // ===================== HOVER SIEMPRE (2D y 3D): un solo manejador por figura =====================
  // Prioridad 2D: punto de curva/flecha a <= 12 px -> datatip$ (nudo mas cercano) -> elemento Q4 (valor interpolado)
  //               -> campo de grilla (fieldtip$/smooth$/bands$) -> coordenadas del cursor.   3D: nudo mas cercano a <= 22 px.
  ML._h = function (x, y, lab, html) { var s = this.S(); if (s) s.hpts.push({ x: x, y: y, lab: lab, html: html }); };
  ML._hoverInit = function (s) {
    var self = this, cv = s.cv;
    cv.addEventListener("mousemove", function (e) {
      if (s.drag) return;
      var r = cv.getBoundingClientRect(), mx = (e.clientX - r.left) * s.w / r.width, my = (e.clientY - r.top) * s.h / r.height, prev = self.cur, html = null;
      var rw = s.wrap.getBoundingClientRect(), tx = e.clientX - rw.left, ty = e.clientY - rw.top;
      self.cur = s.id;
      try { html = self._hoverHtml(s, mx, my); } catch (er) { html = null; }
      self.cur = prev;
      if (html === null) { s.tip.style.display = "none"; return; }
      s.tip.style.display = "block"; s.tip.innerHTML = html;
      var tw = s.tip.offsetWidth || 120, left = tx + 10 + tw > s.w ? tx - tw - 24 : tx;   // no salirse por la derecha
      s.tip.style.left = left + "px"; s.tip.style.top = ty + "px";
    });
    cv.addEventListener("mouseleave", function () { s.tip.style.display = "none"; });
  };
  ML._invbil = function (p, x, y) {            // (x,y) -> (u,v) del Q4 bilineal (Newton); null si cae fuera
    var u = 0.5, v = 0.5, k;
    for (k = 0; k < 25; k++) {
      var N0 = (1 - u) * (1 - v), N1 = u * (1 - v), N2 = u * v, N3 = (1 - u) * v;
      var fx = N0 * p[0] + N1 * p[2] + N2 * p[4] + N3 * p[6] - x, fy = N0 * p[1] + N1 * p[3] + N2 * p[5] + N3 * p[7] - y;
      var xu = (1 - v) * (p[2] - p[0]) + v * (p[4] - p[6]), xv = (1 - u) * (p[6] - p[0]) + u * (p[4] - p[2]);
      var yu = (1 - v) * (p[3] - p[1]) + v * (p[5] - p[7]), yv = (1 - u) * (p[7] - p[1]) + u * (p[5] - p[3]);
      var det = xu * yv - xv * yu; if (Math.abs(det) < 1e-300) return null;
      var du = (yv * fx - xv * fy) / det, dv = (-yu * fx + xu * fy) / det;
      u -= du; v -= dv; if (Math.abs(du) + Math.abs(dv) < 1e-12) break;
    }
    return (u < -1e-6 || u > 1 + 1e-6 || v < -1e-6 || v > 1 + 1e-6) ? null : [u, v];
  };
  ML._hoverHtml = function (s, mx, my) {
    var nf = this._nf, i, best = -1, bd, dx, dy, q, d;
    if (s.mode === "3d") {
      if (s.sitems) {                                  // superficie: valor INTERPOLADO bajo el cursor (subcelda mas cercana al frente)
        var it, k, p, xs, ys;
        for (i = s.sitems.length - 1; i >= 0; i--) {
          it = s.sitems[i]; if (it.k !== "sub") continue; p = it.poly;
          if (mx < Math.min(p[0], p[2], p[4], p[6]) || mx > Math.max(p[0], p[2], p[4], p[6]) || my < Math.min(p[1], p[3], p[5], p[7]) || my > Math.max(p[1], p[3], p[5], p[7])) continue;
          var uv = this._invbil(p, mx, my); if (!uv) continue;
          var u = uv[0], v = uv[1], N = [(1 - u) * (1 - v), u * (1 - v), u * v, (1 - u) * v], vx = 0, vy = 0, vz = 0;
          for (k = 0; k < 4; k++) { vx += N[k] * it.g[k][4]; vy += N[k] * it.g[k][5]; vz += N[k] * it.g[k][3]; }
          return "<b>" + (s.surfLabel || "z") + "</b><br>x = " + nf(vx) + " &nbsp; y = " + nf(vy) + "<br>z = " + nf(vz);
        }
        return null;
      }
      if (!s.dpts3.length || !s.sc3) return null;
      bd = 484;
      for (i = 0; i < s.dpts3.length; i++) { d = s.dpts3[i]; q = this._P(s, d.x, d.y, d.z); dx = q[0] - mx; dy = q[1] - my; if (dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; best = i; } }
      if (best < 0) return null;
      d = s.dpts3[best];
      return (d.lab ? "<b>" + d.lab + "</b><br>" : "") + "x = " + nf(d.x) + " &nbsp; y = " + nf(d.y) + "<br>z = " + nf(d.z) +
             (d.v !== undefined && d.v !== d.z ? "<br>" + (s.tipLabel || "v") + " = " + nf(d.v) : "");
    }
    if (!s.scx || mx < s.mL - 6 || mx > s.w - s.mR + 6 || my < s.mT - 6 || my > s.h - s.mB + 6) return null;
    var x = this.iX(mx), y = this.iY(my);
    bd = 144;                                                       // 1) curvas / flechas / marcadores
    var rmn = s.numJob ? Math.min(144, Math.pow(0.3 * s.numJob.h * (s.zoom || 1), 2)) : 144;   // nudos de malla: radio segun el elemento en pantalla (malla fina -> manda el elemento)
    for (i = 0; i < s.hpts.length; i++) { q = s.hpts[i]; dx = this.X(q.x) - mx; dy = this.Y(q.y) - my; var dq = dx * dx + dy * dy; if (q.mn && dq * Math.pow(s.zoom || 1, 2) > rmn) continue; if (dq < bd) { bd = dq; best = i; } }
    if (best >= 0) { q = s.hpts[best]; return (q.lab ? "<b>" + q.lab + "</b><br>" : "") + (q.html || ("x = " + nf(q.x) + "<br>y = " + nf(q.y))); }
    if (s.tipOn && s.dpts.length) {                                 // 2) datatip$ (como siempre: nudo mas cercano)
      bd = Infinity;
      for (i = 0; i < s.dpts.length; i++) { d = s.dpts[i]; dx = this.X(d.x) - mx; dy = this.Y(d.y) - my; if (dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; best = i; } }
      d = s.dpts[best];
      return "x = " + nf(d.x) + "<br>y = " + nf(d.y) + (s.tipLabel ? "<br>" + s.tipLabel + " = " + nf(d.v) : "");
    }
    for (i = s.quads.length - 1; i >= 0; i--) {                     // 3) malla Q4 (meshplot$): valor interpolado dentro del elemento
      q = s.quads[i]; var uv = this._invbil(q.p, x, y);
      if (!uv) continue;
      var u = uv[0], v = uv[1], N = [(1 - u) * (1 - v), u * (1 - v), u * v, (1 - u) * v], val = 0, k;
      for (k = 0; k < 4; k++) val += N[k] * q.v[k];
      if (q.ev) val = q.ev(u, v);                                   // v3.4: valor del propio elemento en (ξ, η)
      var kn = 0, dn = Infinity; for (k = 0; k < 4; k++) { dx = this.X(q.p[2 * k]) - mx; dy = this.Y(q.p[2 * k + 1]) - my; if (dx * dx + dy * dy < dn) { dn = dx * dx + dy * dy; kn = k; } }
      var hd = (q.lab ? "<b>" + q.lab + "</b> · " : "") + (q.el ? "elemento " + q.el + (q.nid ? " · nudos " + q.nid.join("-") : "") : "") + (q.nid ? "<br>nudo " + q.nid[kn] + ": " + (q.f || "v") + " = <b>" + nf(q.v[kn]) + "</b>" : "");
      if (q.nofield) return hd.replace(/: [^<]*<b>[^<]*<\/b>/, "") + "<br><span style='opacity:.75'>x = " + nf(x) + " &nbsp; y = " + nf(y) + "</span>";
      var exq = q.EFo ? "<br><span style='opacity:.8'>ξ = " + nf(2 * u - 1) + ", η = " + nf(2 * v - 1) + (q.mode === "avg" ? " · promediado nodal" : " · por elemento") + "</span>"
        + (q.EFo.kind === "g" ? "<br>Gauss " + (q.EFo.vals.length === 9 ? "3×3" : "2×2") + ": " + q.EFo.vals.map(nf).join(", ") : "<br>nodales del elemento: " + q.EFo.vals.map(nf).join(", "))
        + "<br>nudo " + q.nid[kn] + ": elemento = " + nf(q.EFo.corners[kn]) + " · promediado = " + nf(q.Vavg[kn]) : "";
      return hd + "<br>en el cursor: " + (q.f || "v") + " = <b>" + nf(val) + "</b>" + exq + "<br><span style='opacity:.75'>x = " + nf(x) + " &nbsp; y = " + nf(y) + "</span>";
    }
    if (s.gr && (s.ftip || s.vr)) {                                 // 4) campo de grilla
      var g = this._bil(s.gr, x, y);
      if (g !== null) {
        if (s.ftip) return "<b>" + s.ftip.label + "</b><br>" + g.toFixed(s.ftip.dec) + " &nbsp; <span style='opacity:.75'>x=" + x.toFixed(2) + " y=" + y.toFixed(2) + "</span>";
        return "v = " + nf(g) + "<br><span style='opacity:.75'>x = " + nf(x) + " &nbsp; y = " + nf(y) + "</span>";
      }
    }
    return "x = " + nf(x) + " &nbsp; y = " + nf(y);               // 5) siempre: coordenadas del cursor
  };

  // ===================== NUEVO v3: ejes tipo Manim, curvas y(x) muestreadas =====================
  ML.axes = function (x0, x1, y0, y1, ndx, ndy) {   // Manim Axes(x_range, y_range) = axischart$ + grid$
    this.axischart(x0, x1, y0, y1); this.grid(ndx || 5, ndy || 5);
  };
  ML.pt = function (x, y) { this.S().buf.push(x, y); };   // acumula un punto (x,y) de la curva (el .cpd hace el #for)
  ML._legend = function (s, lab, col, kind) {
    var ctx = s.ctx, k = (s.nleg = (s.nleg || 0) + 1) - 1, px = s.w - s.mR - 130, py = s.mT + 12 + 16 * k;
    ctx.fillStyle = _c("rgba(255,253,246,0.85)","rgba(26,23,18,0.85)"); ctx.fillRect(px - 4, py - 8, 128, 16);
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2.5;
    if (kind === "o") { ctx.beginPath(); ctx.arc(px + 8, py, 3.5, 0, 6.2832); ctx.fill(); } else { ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 18, py); ctx.stroke(); }
    ctx.fillStyle = _c("#222","#f3eddd"); ctx.font = "11px Segoe UI"; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(lab, px + 24, py);
  };
  ML.plotv = function (col, label, lw) {       // une los pt$ acumulados = plot(x,y) de MATLAB = axes.plot() de Manim; hover en cada muestra
    var s = this.S(), b = s.buf, ctx = s.ctx, i; s.buf = [];
    if (b.length < 4) return;
    col = col || "#1f6feb"; label = label ? "" + label : "";
    ctx.strokeStyle = col; ctx.lineWidth = lw || 2; ctx.beginPath(); ctx.moveTo(this.X(b[0]), this.Y(b[1]));
    for (i = 2; i < b.length; i += 2) ctx.lineTo(this.X(b[i]), this.Y(b[i + 1]));
    ctx.stroke();
    for (i = 0; i < b.length; i += 2) this._h(b[i], b[i + 1], label);
    if (label) this._legend(s, label, col, "-");
  };
  ML.scatterv = function (col, label) {        // marcadores en los pt$ acumulados = scatter(x,y) / Manim Dot
    var s = this.S(), b = s.buf, ctx = s.ctx, i; s.buf = [];
    col = col || "#d62728"; label = label ? "" + label : "";
    ctx.fillStyle = col;
    for (i = 0; i < b.length; i += 2) { ctx.beginPath(); ctx.arc(this.X(b[i]), this.Y(b[i + 1]), 3.5, 0, 6.2832); ctx.fill(); this._h(b[i], b[i + 1], label); }
    if (label) this._legend(s, label, col, "o");
  };

  // ===================== NUEVO v3: malla Q4 deformada, varios cuerpos con colores distintos =====================
  // node$(x;y;ux;uy;v) x N  (numeracion 1..N por orden)  ->  body$(nombre;cmap;borde)  ->  quad$(n1;n2;n3;n4) x E  -> (otro body$ ...) -> meshplot$(escala;vmin;vmax;campo;fantasma)
  ML.node = function (x, y, ux, uy, v) { this.S().nodes.push([x, y, ux || 0, uy || 0, v || 0]); };
  ML.body = function (label, cmap, edge) { var B = this.S().bodies, e0 = 0; for (var i = 0; i < B.length; i++) e0 += B[i].els.length; B.push({ label: "" + (label || ""), cmap: "" + (cmap || "abaqus"), edge: edge || "#333", els: [], e0: e0 }); };
  ML.quadg = function (a, b, c, d) {   // v3.4: Q4 con valores en los PUNTOS DE GAUSS (4, 9 o 16) a partir del 5.o argumento
    var gv = Array.prototype.slice.call(arguments, 4); this.quad(a, b, c, d); var B = this.S().bodies, E = B[B.length - 1].els, e = E[E.length - 1];
    e.EF = gv.filter(function (x) { return x !== undefined && x !== null && x !== ""; }).map(Number); e.EK = "g"; };
  ML.quade = function (a, b, c, d, v1, v2, v3, v4) { this.quad(a, b, c, d); var B = this.S().bodies, E = B[B.length - 1].els, e = E[E.length - 1]; e.EF = [v1, v2, v3, v4].map(Number); e.EK = "e"; };   // nodales DEL elemento
  ML.fieldmode = function (m) { m = ("" + m).toLowerCase(); this.S().fmode = /^(av|prom|nod|suave|smooth)/.test(m) ? "avg" : "elem"; };
  ML.quad = function (a, b, c, d) { var s = this.S(); if (!s.bodies.length) this.body("", "abaqus", "#333"); s.bodies[s.bodies.length - 1].els.push([a, b, c, d]); };
  ML.meshplot = function (scale, vmin, vmax, field, ghost) {   // escala de la deformada; vmin=vmax -> rango automatico POR CUERPO
    var s = this.S(), ctx = s.ctx, N = s.nodes, B = s.bodies, ib, k, i, e;
    field = field ? "" + field : "v"; scale = scale || 0;
    var AVs = {}, AVn = {};                              // v3.4: campo por elemento: promedio nodal (opcion avg y hover)
    for (ib = 0; ib < B.length; ib++) for (k = 0; k < B[ib].els.length; k++) { e = B[ib].els[k]; if (!e.EF) continue; e.EFo = CalcpadMap.elemField(e.EF, e.EK); for (i = 0; i < 4; i++) { AVs[e[i]] = (AVs[e[i]] || 0) + e.EFo.corners[i]; AVn[e[i]] = (AVn[e[i]] || 0) + 1; } }
    for (ib = 0; ib < B.length; ib++) for (k = 0; k < B[ib].els.length; k++) { e = B[ib].els[k]; if (!e.EFo) continue;
      e.Vavg = [0, 1, 2, 3].map(function (q) { return AVs[e[q]] / AVn[e[q]]; });
      if (s.fmode !== "elem") { e.V4 = e.Vavg; e.ev = (function (A4) { return function (u, v) { return (1 - u) * (1 - v) * A4[0] + u * (1 - v) * A4[1] + u * v * A4[2] + (1 - u) * v * A4[3]; }; })(e.Vavg); }
      else { e.V4 = e.EFo.corners; e.ev = e.EFo.ev; } }
    for (ib = 0; ib < B.length; ib++) {
      var b = B[ib], lo = vmin, hi = vmax;
      if (!(hi > lo)) { lo = Infinity; hi = -Infinity; for (k = 0; k < b.els.length; k++) { var ek = b.els[k];
          if (ek.ev) { for (var su = 0; su <= 4; su++) for (var sv = 0; sv <= 4; sv++) { var vq = ek.ev(su / 4, sv / 4); lo = Math.min(lo, vq); hi = Math.max(hi, vq); } }
          else for (i = 0; i < 4; i++) { var vv = N[ek[i] - 1][4]; lo = Math.min(lo, vv); hi = Math.max(hi, vv); } }
        if (!(hi > lo)) hi = lo + 1; }
      b.lo = lo; b.hi = hi;
      var cpm = CalcpadMap.isName(b.cmap), cpN = {}, cpXY = [], cpV = [], cpP = [], cpT = [], cpW = [], nN = {}, nXY = [], nV = [], nT = [];   // cpW: por vertice de subrejilla, [nudos locales, u, v] para interpolar la normal NODAL   // calcpad: se pinta por PIXEL al final del cuerpo
      for (k = 0; k < b.els.length; k++) {
        e = b.els[k]; var p = [], t = [], vals = [], p0 = [];
        for (i = 0; i < 4; i++) { var n = N[e[i] - 1], nv4 = e.V4 ? e.V4[i] : n[4]; p0.push(n[0], n[1]); p.push(n[0] + scale * n[2], n[1] + scale * n[3]); vals.push(nv4); t.push((nv4 - lo) / (hi - lo)); }
        if (ghost) { ctx.setLineDash([3, 3]); ctx.strokeStyle = "rgba(120,120,120,0.55)"; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(this.X(p0[0]), this.Y(p0[1])); for (i = 2; i < 8; i += 2) ctx.lineTo(this.X(p0[i]), this.Y(p0[i + 1])); ctx.closePath(); ctx.stroke(); ctx.setLineDash([]); }
        var tri3 = e[3] === e[2] || e[3] === e[0];      // triangulo escrito como Q4 colapsado: sigue lineal
        if (cpm && !tri3) {                              // v3.5: cada Q4 se pinta con su campo BILINEAL u(ξ,η) = Σ N_i v_i (o el del elemento, Gauss) en una subrejilla
          var evq = (e.ev && s.fmode === "elem") ? e.ev : (function (V) { return function (u, v) { return (1 - u) * (1 - v) * V[0] + u * (1 - v) * V[1] + u * v * V[2] + (1 - u) * v * V[3]; }; })(vals);
          var epx = 0; for (i = 0; i < 4; i++) { var i2 = (i + 1) % 4; epx = Math.max(epx, Math.hypot(this.X(p[2 * i2]) - this.X(p[2 * i]), this.Y(p[2 * i2 + 1]) - this.Y(p[2 * i + 1])) * s.dpr); }
          var ns = Math.max(2, Math.min(48, Math.ceil(epx / 3))), b0 = cpXY.length, iu, iv;   // adaptativo: ~3 px de pantalla por subcelda (isolíneas curvas, hipérbolas del Q4)
          var ln = []; for (i = 0; i < 4; i++) { var idn = e[i]; if (nN[idn] === undefined) { nN[idn] = nXY.length; nXY.push([p[2 * i], p[2 * i + 1]]); nV.push(vals[i]); } ln.push(nN[idn]); }
          nT.push([ln[0], ln[1], ln[2]], [ln[0], ln[2], ln[3]]);   // malla de NUDOS (relieve como antes: normal promediada en el nudo, sin ruido en los bordes)
          for (iv = 0; iv <= ns; iv++) for (iu = 0; iu <= ns; iu++) { var uu = iu / ns, vv2 = iv / ns, w0 = (1 - uu) * (1 - vv2), w1 = uu * (1 - vv2), w2 = uu * vv2, w3 = (1 - uu) * vv2;
            var px = w0 * p[0] + w1 * p[2] + w2 * p[4] + w3 * p[6], py = w0 * p[1] + w1 * p[3] + w2 * p[5] + w3 * p[7];
            cpXY.push([px, py]); cpV.push(evq(uu, vv2)); cpP.push([this.X(px) * s.dpr, this.Y(py) * s.dpr]); cpW.push([ln, uu, vv2]); }
          for (iv = 0; iv < ns; iv++) for (iu = 0; iu < ns; iu++) { var q0 = b0 + iv * (ns + 1) + iu; cpT.push([q0, q0 + 1, q0 + ns + 2], [q0, q0 + ns + 2, q0 + ns + 1]); }
        } else if (cpm) {                                     // nudos del cuerpo (indice local), geometria deformada, valores
          var li = [];
          for (i = 0; i < 4; i++) { var id = e[i]; if (cpN[id] === undefined) { cpN[id] = cpXY.length; cpXY.push([p[2 * i], p[2 * i + 1]]); cpV.push(vals[i]); cpP.push([this.X(p[2 * i]) * s.dpr, this.Y(p[2 * i + 1]) * s.dpr]); cpW.push(null); } li.push(cpN[id]); }
          cpT.push([li[0], li[1], li[2]], [li[0], li[2], li[3]]);
        } else this.patchi(p, t[0], t[1], t[2], t[3], b.cmap);
        s.quads.push({ p: p, v: vals, lab: b.label, f: field, el: b.e0 + k + 1, nid: e.slice(0, 4), ev: e.ev, EFo: e.EFo, Vavg: e.Vavg, mode: s.fmode === "elem" ? "elem" : "avg" });
        b.els[k].p = p;
      }
      if (cpm && cpT.length) {                         // relleno Calcpad: bandas + relieve del gradiente del campo + especular, por pixel
        var rv = /_r$/i.test(b.cmap), vv2 = rv ? cpV.map(function (v) { return -v; }) : cpV;
        var img = ctx.getImageData(0, 0, s.cv.width, s.cv.height);
        b.smE = s.fmode === "elem" && b.els.some(function (q) { return q.ev; });   // por elemento: color CONTINUO (Smooth) y sin relieve por pendiente
        var nrmS = null;
        if (!b.smE) {
          if (cpW.length === cpXY.length && nT.length && cpW.every(function (q) { return q; })) {   // normales en los NUDOS (malla original) e interpoladas bilineal dentro de cada Q4
            var nn0 = CalcpadMap.meshNormals(nXY, rv ? nV.map(function (v) { return -v; }) : nV, nT), gxs = [], gys = [];
            cpW.forEach(function (q) { var L4 = q[0], u = q[1], v = q[2], w = [(1 - u) * (1 - v), u * (1 - v), u * v, (1 - u) * v], gx = 0, gy = 0; for (var m = 0; m < 4; m++) { gx += w[m] * nn0.gx[L4[m]]; gy += w[m] * nn0.gy[L4[m]]; } gxs.push(gx); gys.push(gy); });
            nrmS = { gx: gxs, gy: gys };
          } else nrmS = CalcpadMap.meshNormals(cpXY, vv2, cpT);
        }
        CalcpadMap.rasterTris(img, cpP, vv2, nrmS, cpT, rv ? -hi : lo, rv ? -lo : hi, CalcpadMap.optsFor(b.cmap, b.smE ? { smooth: true } : {}));
        ctx.putImageData(img, 0, 0);
      }
    }
    for (ib = 0; ib < B.length; ib++) {                // bordes encima del relleno, color propio de cada cuerpo
      ctx.strokeStyle = B[ib].edge; ctx.lineWidth = 0.7;
      for (k = 0; k < B[ib].els.length; k++) { var q = B[ib].els[k].p; ctx.beginPath(); ctx.moveTo(this.X(q[0]), this.Y(q[1])); for (i = 2; i < 8; i += 2) ctx.lineTo(this.X(q[i]), this.Y(q[i + 1])); ctx.closePath(); ctx.stroke(); }
    }
    var top = (s.mT || 14) + 14, bot = s.h - (s.mB || 26), nb = B.length, gap = 30, hh = (bot - top - gap * (nb - 1)) / Math.max(1, nb);
    var ord = [];                                      // la barra del cuerpo que esta ARRIBA va arriba (orden por posicion vertical, no por orden de definicion)
    for (ib = 0; ib < nb; ib++) { var ys = 0, nn = 0; for (k = 0; k < B[ib].els.length; k++) for (i = 0; i < 8; i += 2) { ys += B[ib].els[k].p[i + 1]; nn++; } ord.push({ ib: ib, y: nn ? ys / nn : 0 }); }
    ord.sort(function (p1, p2) { return p2.y - p1.y; });
    for (ib = 0; ib < nb; ib++) { var y1 = top + ib * (hh + gap), bb = B[ord[ib].ib]; s._cpSm = !!bb.smE; this._cbar(s, bb.lo, bb.hi, 0, bb.cmap, y1, y1 + hh, bb.label); s._cpSm = false; }
    for (ib = 0; ib < B.length; ib++) {                // nombre del cuerpo escrito DENTRO de el (esquina superior izquierda), para no confundir A/B
      var bx = Infinity, by = -Infinity;
      for (k = 0; k < B[ib].els.length; k++) for (i = 0; i < 8; i += 2) { bx = Math.min(bx, B[ib].els[k].p[i]); by = Math.max(by, B[ib].els[k].p[i + 1]); }
      if (B[ib].label && B.length > 1 && isFinite(bx)) { ctx.font = "bold 11px Segoe UI"; ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.lineWidth = 3; ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.strokeText(B[ib].label, this.X(bx) + 5, this.Y(by) + 4); ctx.fillStyle = "#222"; ctx.fillText(B[ib].label, this.X(bx) + 5, this.Y(by) + 4); }
    }
  };

  // ===================== NUEVO v3: flechas de presion de contacto =====================
  // cp$(x;y;nx;ny;p) x M (punto de la superficie, normal SALIENTE del cuerpo que recibe la presion, presion; p>0 compresion)  ->  cpress$(largo_px;color;nombre)
  ML.cp = function (x, y, nx, ny, p) { this.S().cps.push([x, y, nx, ny, p]); };
  ML._arrowPx = function (ctx, x1, y1, x2, y2, col, lw) {
    var a = Math.atan2(y2 - y1, x2 - x1), h = 7;
    ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = (lw || 1.6) + 2.2;     // halo blanco: la flecha se lee sobre el campo de color
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = lw || 1.6;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 - h * Math.cos(a - 0.42), y2 - h * Math.sin(a - 0.42)); ctx.lineTo(x2 - h * Math.cos(a + 0.42), y2 - h * Math.sin(a + 0.42)); ctx.closePath(); ctx.fill();
  };
  ML.cpress = function (Lpx, col, label) {     // compresion: la flecha EMPUJA la superficie (punta en la superficie); traccion: sale de ella
    var s = this.S(), ctx = s.ctx, C = s.cps, pm = 0, i, tails = [], nf = this._nf; s.cps = [];
    Lpx = Lpx || 40; col = col || "#d62728"; label = label ? "" + label : "p";
    for (i = 0; i < C.length; i++) pm = Math.max(pm, Math.abs(C[i][4]));
    if (!(pm > 0)) pm = 1;
    for (i = 0; i < C.length; i++) {
      var c = C[i], L = Math.abs(c[4]) / pm * Lpx, nl = Math.hypot(c[2], c[3]) || 1, ux = c[2] / nl, uy = -c[3] / nl;   // y de pantalla invertida
      var sx = this.X(c[0]), sy = this.Y(c[1]), tx = sx + L * ux, ty = sy + L * uy;
      if (L > 3) { if (c[4] >= 0) this._arrowPx(ctx, tx, ty, sx, sy, col); else this._arrowPx(ctx, sx, sy, tx, ty, col); }
      tails.push([tx, ty]);
      var html = label + " = " + nf(c[4]) + "<br><span style='opacity:.75'>x = " + nf(c[0]) + " &nbsp; y = " + nf(c[1]) + "</span>";
      this._h(c[0], c[1], "", html); this._h(this.iX(tx), this.iY(ty), "", html);
    }
    if (tails.length > 1 && C.some(function (c) { return c[4] !== 0; })) { ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(tails[0][0], tails[0][1]); for (i = 1; i < tails.length; i++) ctx.lineTo(tails[i][0], tails[i][1]); ctx.stroke(); }
  };

  // ===================== NUEVO v3: superficie z(x,y) 3D con orbita + hover =====================
  // spt$(x;y;z) x (nx*ny) fila a fila (x rapido)  ->  surf$(nx;ny;nombre;cmap)   (view$(az;el) antes, opcional)
  ML.view = function (azd, eld) { this.view3(azd, eld); };
  ML.spt = function (x, y, z) { this.S().spts.push([x, y, z]); };
  ML.shading = function (mode, n) {              // shading$(interp|flat|faceted [; n]) : interp = suave (MATLAB shading interp), flat = color plano sin bordes, faceted = plano con bordes
    var s = this.S(); mode = ("" + mode).toLowerCase(); if (mode) s.shade = (mode === "flat" || mode === "faceted") ? mode : "interp";
    if (n !== undefined && isFinite(+n) && +n >= 1) s.nsub = +n;
  };
  ML.subdiv = function (n) { if (isFinite(+n) && +n >= 1) this.S().nsub = +n; };   // subdiv$(n): subceldas n x n por celda en shading interp
  ML.surf = function (nx, ny, label, cmap) {
    var s = this.S(), P = s.spts, i, j, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity; s.spts = [];
    for (i = 0; i < P.length; i++) { x0 = Math.min(x0, P[i][0]); x1 = Math.max(x1, P[i][0]); y0 = Math.min(y0, P[i][1]); y1 = Math.max(y1, P[i][1]); z0 = Math.min(z0, P[i][2]); z1 = Math.max(z1, P[i][2]); }
    if (!(z1 > z0)) { z1 = z0 + 1; }
    cmap = cmap ? "" + cmap : "abaqus"; label = label ? "" + label : "z";
    s.mode = "3d"; s.prims = []; s.dpts3 = []; s.bb = [x0, x1, y0, y1, z0, z1];
    var Lxy = Math.max(x1 - x0, y1 - y0) || 1; s.k3 = [1 / Lxy, 1 / Lxy, 0.6 / (z1 - z0)];   // caja tipo MATLAB: z escalado a 0.6 del lado en planta
    s.prims.push({ k: "surf", nx: nx, ny: ny, P: P, z0: z0, z1: z1, cmap: cmap }); s.surfLabel = label;   // shading$(interp|flat|faceted; n): subdivision n x n por celda, color bilineal
    for (i = 0; i < P.length; i++) s.dpts3.push({ x: P[i][0], y: P[i][1], z: P[i][2], lab: label });
    s.prims.push({ k: "cbar", a: z0, b: z1, cmap: cmap, label: label });
    this.render3();
  };

  // ===================== NUEVO v3: animacion por paso (ValueTracker de Manim -> slider) =====================
  // anim$(nombre) -> frame$(valor) + dibujos del paso ... (x pasos) -> endanim$   (lo dibujado ANTES de anim$ es fondo comun)
  ML.anim = function (label) { this.S().anim = { label: "" + (label || "paso"), frames: [], vals: [] }; };
  ML.frame = function (val) { var s = this.S(); if (!s.anim) this.anim("paso"); s.anim.frames.push([]); s.anim.vals.push(val); };
  ML._replay = function (s, k) {
    var prev = this.cur, i, ops = s.ops.slice(), fr = s.A.frames[k];
    this.cur = s.id; s.replay = true;
    s.ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0); s.ctx.clearRect(0, 0, s.w, s.h);
    this._reset(s); s.prims = []; s.nleg = 0;
    try {
      for (i = 0; i < ops.length; i++) this[ops[i][0]].apply(this, ops[i][1]);
      for (i = 0; i < fr.length; i++) this[fr[i][0]].apply(this, fr[i][1]);
    } finally { s.replay = false; this.cur = prev; }
  };
  ML.endanim = function () {
    var s = this.S(), A = s.anim, self = this; if (!A || !A.frames.length) { s.anim = null; return; }
    s.anim = null; s.A = A;
    var bar = document.createElement("div");
    bar.style.cssText = "display:flex;align-items:center;gap:8px;margin-top:4px;font:12px Segoe UI;width:" + s.w + "px;color:" + _c("#333","#e8e2d4");
    var btn = document.createElement("button"); btn.textContent = "▶";
    btn.style.cssText = "border:1px solid #1f6feb;background:#1f6feb;color:#fff;border-radius:5px;padding:2px 10px;cursor:pointer;font:12px Segoe UI";
    var rg = document.createElement("input"); rg.type = "range"; rg.min = 0; rg.max = A.frames.length - 1; rg.step = 1; rg.style.cssText = "flex:1";
    var lb = document.createElement("span"); lb.style.cssText = "min-width:130px;text-align:right;font-variant-numeric:tabular-nums";
    bar.appendChild(btn); bar.appendChild(rg); bar.appendChild(lb); s.wrap.appendChild(bar);
    var timer = null;
    function show(k) { rg.value = k; self._replay(s, k); lb.textContent = A.label + " = " + self._nf(A.vals[k]) + "  (" + (k + 1) + "/" + A.frames.length + ")"; }
    rg.oninput = function () { show(+rg.value); };
    btn.onclick = function () {
      if (timer) { clearInterval(timer); timer = null; btn.textContent = "▶"; return; }
      var k = +rg.value; if (k >= A.frames.length - 1) k = -1; btn.textContent = "❚❚";
      timer = setInterval(function () { k++; if (k >= A.frames.length) { clearInterval(timer); timer = null; btn.textContent = "▶"; return; } show(k); }, 300);
    };
    show(A.frames.length - 1);                         // se muestra el ULTIMO paso (estado final: sirve tambien impreso/PDF)
  };

  // ===================== grabacion de llamadas (para animar y repetir) =====================
  // Cada llamada publica de nivel superior se guarda en s.ops (fondo) o en el paso actual (si hay anim$ abierto).
  var REC = ["axis", "axischart", "axislog", "axes", "grid", "datatip", "datapoint", "patch", "patchi", "fill", "line", "plot", "scatter",
    "rectangle", "fixed", "pinned", "quiver", "moment", "text", "title", "xlabel", "ylabel", "colorbar", "colormap", "caxis", "bar", "stem",
    "area", "stairs", "errorbar", "marker", "imagesc", "contourCell", "polar", "legend", "pie", "compass", "smooth", "isolines", "fieldtip",
    "bands", "safebar", "pt", "plotv", "scatterv", "node", "body", "quad", "meshplot", "cp", "cpress", "spt", "surf", "shading", "subdiv", "view", "view3"];
  REC.forEach(function (n) {
    var f = ML[n]; if (!f) return;
    ML[n] = function () {
      var s = this.figs[this.cur];
      if (!s || s.replay || s.depth > 0) return f.apply(this, arguments);
      var a = Array.prototype.slice.call(arguments);
      if (s.anim) { var F = s.anim.frames; if (!F.length) { F.push([]); s.anim.vals.push(0); } F[F.length - 1].push([n, a]); return; }
      s.ops.push([n, a]);
      s.depth = 1; try { return f.apply(this, arguments); } finally { s.depth = 0; }
    };
  });

  // ===================== v3.1: MALLA NUMERADA 2D (tipo «Rectangular Slab FEA»), apoyos, cotas, carga de area, ejes, zoom =====================
  ML._halo = function (ctx, t, x, y, col) { ctx.lineJoin = "round"; ctx.lineWidth = 3; ctx.strokeStyle = _c("rgba(255,253,246,0.92)", "rgba(26,23,18,0.9)"); ctx.strokeText(t, x, y); ctx.fillStyle = col; ctx.fillText(t, x, y); };
  ML.mesh2d = function (nn, ne, box) {                  // malla SIN campo: relleno claro + bordes + numeros (nudos y/o elementos); hover = elemento y nudo
    var s = this.S(), ctx = s.ctx, N = s.nodes, B = s.bodies, ib, k, i;
    for (ib = 0; ib < B.length; ib++) for (k = 0; k < B[ib].els.length; k++) {
      var e = B[ib].els[k], p = [];
      for (i = 0; i < 4; i++) { var n = N[e[i] - 1]; p.push(n[0], n[1]); }
      ctx.beginPath(); ctx.moveTo(this.X(p[0]), this.Y(p[1])); for (i = 2; i < 8; i += 2) ctx.lineTo(this.X(p[i]), this.Y(p[i + 1])); ctx.closePath();
      var hp = Math.min(Math.abs(this.X(p[4]) - this.X(p[0])), Math.abs(this.Y(p[5]) - this.Y(p[1]))) || 20;   // lado del elemento en px: malla fina -> linea fina
      ctx.fillStyle = _c("#f1f6d6", "#2a3440"); ctx.fill(); ctx.strokeStyle = B[ib].edge || "#335"; ctx.lineWidth = Math.max(0.3, Math.min(1, hp / 14)); ctx.stroke();
      e.p = p; s.quads.push({ p: p, v: [0, 0, 0, 0], lab: B[ib].label, f: "", el: B[ib].e0 + k + 1, nid: e.slice(0, 4), nofield: 1 });
    }
    this.meshnum(nn, ne, box);
  };
  ML.meshnum = function (nn, ne, box) {            // numeros de ELEMENTO y de NUDO, ADAPTATIVOS al tamano del elemento EN PANTALLA (se recalculan con el zoom):
    // malla gruesa -> todos (estilo Calcpad: texto simple, elemento arriba-izquierda dentro, nudo pequeno arriba-derecha); intermedia -> alternados (bordes primero);
    // fina (< 9 px) -> sin numeros: solo la malla; el numero sale con ZOOM o en el HOVER (elemento · nudos). box = 1: recuadro azul (estilo anterior, solo si cabe)
    var s = this.S(), N = s.nodes, B = s.bodies, ib, k, i, els = [], used = {}, ecnt = {}, hmin = Infinity;
    for (ib = 0; ib < B.length; ib++) for (k = 0; k < B[ib].els.length; k++) {
      var e = B[ib].els[k], xs = [], ys = [];
      for (i = 0; i < 4; i++) { xs.push(this.X(N[e[i] - 1][0])); ys.push(this.Y(N[e[i] - 1][1])); var a1 = e[i], a2 = e[(i + 1) % 4], key = Math.min(a1, a2) + "_" + Math.max(a1, a2); ecnt[key] = (ecnt[key] || 0) + 1; }
      var bx = [Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys)];
      hmin = Math.min(hmin, bx[2] - bx[0], bx[3] - bx[1]);
      els.push({ id: B[ib].e0 + k + 1, b: bx, c: [(bx[0] + bx[2]) / 2, (bx[1] + bx[3]) / 2] });
    }
    var bnd = {}; Object.keys(ecnt).forEach(function (kk) { if (ecnt[kk] === 1) { var q = kk.split("_"); bnd[q[0]] = 1; bnd[q[1]] = 1; } });
    var nb = [], ni = [];
    for (ib = 0; ib < B.length; ib++) for (k = 0; k < B[ib].els.length; k++) for (i = 0; i < 4; i++) {
      var id = B[ib].els[k][i]; if (used[id]) continue; used[id] = 1;
      var n = N[id - 1], o = { id: id, p: [this.X(n[0]), this.Y(n[1])] };
      (bnd[id] ? nb : ni).push(o);
      s.hpts.push({ mn: 1, x: n[0], y: n[1], lab: "nudo " + id, html: "x = " + this._nf(n[0]) + " &nbsp; y = " + this._nf(n[1]) + (n[4] ? "<br>valor = " + this._nf(n[4]) : "") });
    }
    s.numJob = { nn: +nn, ne: +ne, box: +box, els: els, nb: nb, ni: ni, h: isFinite(hmin) ? hmin : 60 };
    this._nums(s, s.zoom || 1);
  };
  ML._nums = function (s, z) {                     // dibuja los numeros en una capa propia (encima del lienzo), para el zoom z
    var J = s.numJob; if (!J) return;
    if (!s.ncv) {
      var c2 = document.createElement("canvas"); c2.width = s.cv.width; c2.height = s.cv.height;
      c2.style.cssText = "position:absolute;left:0;top:0;pointer-events:none;border:1px solid transparent;width:" + s.w + "px;height:" + s.h + "px";
      s.cv.parentNode.insertBefore(c2, s.cv.nextSibling); s.ncv = c2; s.nctx = c2.getContext("2d");
    }
    var ctx = s.nctx, rects = (s.numBlock || []).slice(), H = J.h * z;   // H = lado menor del elemento EN PANTALLA [px]
    var zt = s.zt || [0, 0]; ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0); ctx.clearRect(0, 0, s.w, s.h);
    ctx.setTransform(s.dpr * z, 0, 0, s.dpr * z, s.dpr * zt[0], s.dpr * zt[1]);   // la capa NO se escala por CSS: texto nitido con zoom
    if (H < 9) return;                               // malla fina: solo la malla (hover / zoom)
    var free = function (x, y, w, h, g) { g = g || 0; for (var r = 0; r < rects.length; r++) { var u = rects[r]; if (x - g < u[0] + u[2] && x + w + g > u[0] && y - g < u[1] + u[3] && y + h + g > u[1]) return false; } rects.push([x, y, w, h]); return true; };
    var fsE = Math.max(7, Math.min(12, 0.27 * H)) / z, fsN = Math.max(6.5, Math.min(10, 0.22 * H)) / z, rN = Math.max(1.2, Math.min(2.4, 0.07 * H)) / z, gap = 3 / z;
    var halo = function (t, x, y, col) { ctx.lineJoin = "round"; ctx.lineWidth = 2 / z; ctx.strokeStyle = _c("rgba(255,253,246,0.85)", "rgba(26,23,18,0.85)"); ctx.strokeText(t, x, y); ctx.fillStyle = col; ctx.fillText(t, x, y); };
    function nodes(L) {
      L.forEach(function (o) {
        var qx = o.p[0], qy = o.p[1]; ctx.fillStyle = "#c0392b"; ctx.beginPath(); ctx.arc(qx, qy, rN, 0, 6.2832); ctx.fill();
        if (!J.nn) return;
        ctx.font = fsN + "px Segoe UI"; ctx.textAlign = "left"; ctx.textBaseline = "bottom";
        var tw = ctx.measureText("" + o.id).width, cand = [[qx + rN, qy - rN - fsN], [qx + rN, qy + rN], [qx - rN - tw, qy - rN - fsN], [qx - rN - tw, qy + rN]];   // arriba-derecha; si choca (apoyo, otro numero): abajo-derecha, arriba-izq., abajo-izq.
        for (var ci = 0; ci < 4; ci++) if (free(cand[ci][0], cand[ci][1], tw, fsN, gap)) { ctx.textBaseline = "top"; halo("" + o.id, cand[ci][0], cand[ci][1], "#c0392b"); break; }
      });
    }
    if (J.ne) J.els.forEach(function (e) {           // 1) elementos
      var t = "" + e.id, b = e.b, pad = Math.max(2 / z, 0.1 * Math.min(b[2] - b[0], b[3] - b[1]));
      if (J.box) {
        ctx.font = "bold " + fsE + "px Segoe UI"; var w = ctx.measureText(t).width + 6 / z, hh = fsE + 4 / z;
        if (w > b[2] - b[0] - 2 * pad || hh > b[3] - b[1] - 2 * pad || !free(e.c[0] - w / 2, e.c[1] - hh / 2, w, hh, gap)) return;
        ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.fillRect(e.c[0] - w / 2, e.c[1] - hh / 2, w, hh); ctx.strokeStyle = "#1f4fa2"; ctx.lineWidth = 1 / z; ctx.strokeRect(e.c[0] - w / 2, e.c[1] - hh / 2, w, hh);
        ctx.fillStyle = "#1f4fa2"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(t, e.c[0], e.c[1]); return;
      }
      ctx.font = fsE + "px Segoe UI"; var tw2 = ctx.measureText(t).width, col = _c("#1f4fa2", "#8fb4ff");
      if (tw2 + 2 * pad <= b[2] - b[0] && fsE + 2 * pad <= b[3] - b[1]) {   // cabe dentro: arriba-izquierda
        if (free(b[0] + pad, b[1] + pad, tw2, fsE, gap)) { ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.fillStyle = col; ctx.fillText(t, b[0] + pad, b[1] + pad); }
      } else if (free(e.c[0] - tw2 / 2, e.c[1] - fsE / 2, tw2, fsE, gap)) { ctx.textAlign = "center"; ctx.textBaseline = "middle"; halo(t, e.c[0], e.c[1], col); }   // no cabe: en el centro, alternados
    });
    nodes(J.nb);                                     // 2) nudos del borde
    nodes(J.ni);                                     // 3) nudos interiores (elementos primero: su numero no se pierde)
  };
  ML.support = function (x, y, tipo, ang) {        // apoyo con su SIMBOLO: pin (articulado), roller (rodillo), fixed (empotrado), simple (placa: w = 0); ang = hacia donde esta el suelo (270 = abajo)
    var s = this.S(), ctx = s.ctx, px = this.X(x), py = this.Y(y), a = (isFinite(+ang) ? +ang : 270) * Math.PI / 180, i;
    tipo = ("" + (tipo || "pin")).toLowerCase();
    ctx.save(); ctx.translate(px, py); ctx.rotate(-(a - 1.5 * Math.PI)); ctx.strokeStyle = _c("#333", "#e8e2d4"); ctx.lineWidth = 1.4;
    if (tipo === "fixed" || tipo === "empotrado") {
      ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.stroke(); ctx.lineWidth = 1;
      for (i = -9; i <= 9; i += 4.5) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i - 4, 5); ctx.stroke(); }
    } else {
      var h = 9, w = 6;
      ctx.fillStyle = tipo === "simple" ? "#2ca02c" : _c("#fff", "#1a1712");
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-w, h); ctx.lineTo(w, h); ctx.closePath(); ctx.fill(); ctx.stroke();
      var yb = h;
      if (tipo === "roller" || tipo === "rodillo") { ctx.beginPath(); ctx.arc(-3, h + 2.5, 2.2, 0, 6.2832); ctx.arc(3, h + 2.5, 2.2, 0, 6.2832); ctx.stroke(); yb = h + 5; }
      ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-w - 2, yb); ctx.lineTo(w + 2, yb); ctx.stroke();
      for (i = -w; i <= w; i += 3) { ctx.beginPath(); ctx.moveTo(i, yb); ctx.lineTo(i - 3, yb + 3); ctx.stroke(); }
    }
    ctx.restore();
    (s.numBlock || (s.numBlock = [])).push([px + Math.cos(a) * 10 - 9, py - Math.sin(a) * 10 - 9, 18, 18]);   // el simbolo del apoyo no lo pisan los numeros
    this._h(x, y, "apoyo " + tipo, "x = " + this._nf(x) + " &nbsp; y = " + this._nf(y));
  };
  ML.dim = function (x1, y1, x2, y2, off, label) { // COTA: linea paralela desplazada `off` px (izquierda del sentido 1->2), flechas y texto
    var s = this.S(), ctx = s.ctx, a = [this.X(x1), this.Y(y1)], b = [this.X(x2), this.Y(y2)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.sqrt(dx * dx + dy * dy) || 1;
    var nx = dy / L, ny = -dx / L; off = +off || 20;
    var A = [a[0] + nx * off, a[1] + ny * off], Bp = [b[0] + nx * off, b[1] + ny * off], col = _c("#444", "#cfc6b4");
    ctx.strokeStyle = col; ctx.lineWidth = 0.8; ctx.beginPath();
    ctx.moveTo(a[0] + nx * 3, a[1] + ny * 3); ctx.lineTo(A[0] + nx * 4, A[1] + ny * 4); ctx.moveTo(b[0] + nx * 3, b[1] + ny * 3); ctx.lineTo(Bp[0] + nx * 4, Bp[1] + ny * 4);
    ctx.moveTo(A[0], A[1]); ctx.lineTo(Bp[0], Bp[1]); ctx.stroke();
    function head(p, ux, uy) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] - ux * 7 + uy * 2.5, p[1] - uy * 7 - ux * 2.5); ctx.lineTo(p[0] - ux * 7 - uy * 2.5, p[1] - uy * 7 + ux * 2.5); ctx.closePath(); ctx.fill(); }
    head(Bp, dx / L, dy / L); head(A, -dx / L, -dy / L);
    ctx.save(); ctx.translate((A[0] + Bp[0]) / 2 + nx * 7, (A[1] + Bp[1]) / 2 + ny * 7); var ang = Math.atan2(dy, dx); if (ang > Math.PI / 2 || ang <= -Math.PI / 2) ang += Math.PI; ctx.rotate(ang);
    ctx.font = "bold 11px Segoe UI"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; this._halo(ctx, "" + label, 0, 0, col); ctx.restore();
  };
  ML.areaload = function (x0, y0, x1, y1, label) { // CARGA DE AREA en planta: rayado rojo translucido + rotulo
    var s = this.S(), ctx = s.ctx, a = this.X(x0), b = this.X(x1), c = this.Y(y1), d = this.Y(y0), i;
    ctx.save(); ctx.beginPath(); ctx.rect(a, c, b - a, d - c); ctx.clip();
    ctx.strokeStyle = "rgba(214,39,40,0.28)"; ctx.lineWidth = 1;
    for (i = -(d - c); i < (b - a); i += 9) { ctx.beginPath(); ctx.moveTo(a + i, d); ctx.lineTo(a + i + (d - c), c); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = "rgba(214,39,40,0.75)"; ctx.lineWidth = 1; ctx.strokeRect(a, c, b - a, d - c);
    ctx.font = "bold 12px Segoe UI"; ctx.textAlign = "center"; ctx.textBaseline = "bottom"; this._halo(ctx, "" + label, (a + b) / 2, c - 20, "#d62728");   // rotulo ARRIBA del bloque, fuera de la fila de numeros
    (s.numBlock || (s.numBlock = [])).push([a, c - 34, b - a, 16]);   // solo el rotulo bloquea numeros
  };
  ML.triad = function (x, y, L) {                  // EJES X (rojo) e Y (verde) en (x,y) de datos, largo L px
    var s = this.S(), ctx = s.ctx, px = this.X(x), py = this.Y(y); L = +L || 30;
    this._arrowPx(ctx, px, py, px + L, py, "#d62728", 2); this._arrowPx(ctx, px, py, px, py - L, "#2ca02c", 2);
    ctx.font = "bold 11px Segoe UI"; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillStyle = "#d62728"; ctx.fillText("X", px + L + 3, py);
    ctx.textAlign = "center"; ctx.textBaseline = "bottom"; ctx.fillStyle = "#2ca02c"; ctx.fillText("Y", px, py - L - 2);
  };
  ML._zoomInit = function (s) {                    // ZOOM 2D: rueda (hacia el cursor), arrastrar = mover si hay zoom, doble clic = original (el lienzo ya esta a 2x)
    var cv = s.cv, z = 1, tx = 0, ty = 0, drag = null;
    s.wrap.style.overflow = "hidden"; cv.style.transformOrigin = "0 0";
    var raf = 0; function ap() { var T = "translate(" + tx + "px," + ty + "px) scale(" + z + ")"; cv.style.transform = T; s.zoom = z; s.zt = [tx, ty]; if (s.numJob && !raf) raf = requestAnimationFrame(function () { raf = 0; ML._nums(s, z); }); }
    cv.addEventListener("wheel", function (e) {
      var r = s.wrap.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, k = Math.exp(-e.deltaY * 0.0015), nz = Math.max(1, Math.min(6, z * k));
      k = nz / z; tx = mx - (mx - tx) * k; ty = my - (my - ty) * k; z = nz; if (z === 1) { tx = 0; ty = 0; } ap(); e.preventDefault();
    }, { passive: false });
    cv.addEventListener("mousedown", function (e) { if (z > 1 && !s.anim) { drag = [e.clientX - tx, e.clientY - ty]; s.drag = true; s.tip.style.display = "none"; e.preventDefault(); } });
    window.addEventListener("mousemove", function (e) { if (drag) { tx = e.clientX - drag[0]; ty = e.clientY - drag[1]; ap(); } });
    window.addEventListener("mouseup", function () { if (drag) { drag = null; s.drag = false; } });
    cv.addEventListener("dblclick", function () { z = 1; tx = 0; ty = 0; ap(); });
  };
  global.ML = ML;
})(window);
