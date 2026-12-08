window._c=window._c||function(l,d){return window.HK_DARK?d:l};
/* mlplot.js v3 (2026-12-08) — motor de graficas estilo MATLAB / Manim para Calcpad. SIN IMAGENES.
   Todo el dibujo canvas vive aqui. Los .cpd solo llaman ML.* (sin <> ) via las #def de mlplot.cpd.
   Version UNIDA: mlplot (FEM-3D: patchi, colorbar rev) + hekatan-opensees (modo oscuro, ejes 3D, hover 3D)
   + mlplot2 (smooth, isolines, fieldtip, bands, safebar) + NUEVO: hover SIEMPRE (2D y 3D), curvas y(x)
   muestreadas (pt/plotv), malla Q4 deformada por cuerpos (node/quad/body/meshplot), flechas de presion
   de contacto (cp/cpress), superficie z(x,y) 3D con orbita (spt/surf), animacion por paso (anim/frame/endanim).
   2D: mapeo DATOS->pixeles via ML.axis. 3D: arrastrar para ORBITAR. Colormap por defecto = jet_r (historico). */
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
      s.buf = []; s.nodes = []; s.bodies = []; s.cps = []; s.spts = []; s.cmap = "jet_r"; s.clim = null;
      s.ops = s.ops || []; s.ttl = ""; s.shade = "interp"; s.nsub = 6; s.sitems = null;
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
      t = Math.max(0, Math.min(1, isFinite(t) ? t : 0)); name = name || (this.S() ? this.S().cmap : "jet_r");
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
    colormap: function (name) { this.S().cmap = "" + name; },   // jet_r (defecto historico) | jet | parula | hot | cool | copper | gray | blues | greens | safe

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
    for (i = 0; i < s.hpts.length; i++) { q = s.hpts[i]; dx = this.X(q.x) - mx; dy = this.Y(q.y) - my; if (dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; best = i; } }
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
      var kn = 0, dn = Infinity; for (k = 0; k < 4; k++) { dx = this.X(q.p[2 * k]) - mx; dy = this.Y(q.p[2 * k + 1]) - my; if (dx * dx + dy * dy < dn) { dn = dx * dx + dy * dy; kn = k; } }
      var hd = (q.lab ? "<b>" + q.lab + "</b> · " : "") + (q.el ? "elemento " + q.el : "") + (q.nid ? "<br>nudo " + q.nid[kn] + ": " + (q.f || "v") + " = <b>" + nf(q.v[kn]) + "</b>" : "");
      if (q.nofield) return hd.replace(/: [^<]*<b>[^<]*<\/b>/, "") + "<br><span style='opacity:.75'>x = " + nf(x) + " &nbsp; y = " + nf(y) + "</span>";
      return hd + "<br>en el cursor: " + (q.f || "v") + " = " + nf(val) + "<br><span style='opacity:.75'>x = " + nf(x) + " &nbsp; y = " + nf(y) + "</span>";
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
  ML.body = function (label, cmap, edge) { var B = this.S().bodies, e0 = 0; for (var i = 0; i < B.length; i++) e0 += B[i].els.length; B.push({ label: "" + (label || ""), cmap: "" + (cmap || "jet"), edge: edge || "#333", els: [], e0: e0 }); };
  ML.quad = function (a, b, c, d) { var s = this.S(); if (!s.bodies.length) this.body("", "jet", "#333"); s.bodies[s.bodies.length - 1].els.push([a, b, c, d]); };
  ML.meshplot = function (scale, vmin, vmax, field, ghost) {   // escala de la deformada; vmin=vmax -> rango automatico POR CUERPO
    var s = this.S(), ctx = s.ctx, N = s.nodes, B = s.bodies, ib, k, i, e;
    field = field ? "" + field : "v"; scale = scale || 0;
    for (ib = 0; ib < B.length; ib++) {
      var b = B[ib], lo = vmin, hi = vmax;
      if (!(hi > lo)) { lo = Infinity; hi = -Infinity; for (k = 0; k < b.els.length; k++) for (i = 0; i < 4; i++) { var vv = N[b.els[k][i] - 1][4]; lo = Math.min(lo, vv); hi = Math.max(hi, vv); } if (!(hi > lo)) hi = lo + 1; }
      b.lo = lo; b.hi = hi;
      for (k = 0; k < b.els.length; k++) {
        e = b.els[k]; var p = [], t = [], vals = [], p0 = [];
        for (i = 0; i < 4; i++) { var n = N[e[i] - 1]; p0.push(n[0], n[1]); p.push(n[0] + scale * n[2], n[1] + scale * n[3]); vals.push(n[4]); t.push((n[4] - lo) / (hi - lo)); }
        if (ghost) { ctx.setLineDash([3, 3]); ctx.strokeStyle = "rgba(120,120,120,0.55)"; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(this.X(p0[0]), this.Y(p0[1])); for (i = 2; i < 8; i += 2) ctx.lineTo(this.X(p0[i]), this.Y(p0[i + 1])); ctx.closePath(); ctx.stroke(); ctx.setLineDash([]); }
        this.patchi(p, t[0], t[1], t[2], t[3], b.cmap);
        s.quads.push({ p: p, v: vals, lab: b.label, f: field, el: b.e0 + k + 1, nid: e.slice(0, 4) });
        b.els[k].p = p;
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
    for (ib = 0; ib < nb; ib++) { var y1 = top + ib * (hh + gap), bb = B[ord[ib].ib]; this._cbar(s, bb.lo, bb.hi, 0, bb.cmap, y1, y1 + hh, bb.label); }
    for (ib = 0; ib < B.length; ib++) {                // nombre del cuerpo escrito DENTRO de el (esquina superior izquierda), para no confundir A/B
      var bx = Infinity, by = -Infinity;
      for (k = 0; k < B[ib].els.length; k++) for (i = 0; i < 8; i += 2) { bx = Math.min(bx, B[ib].els[k].p[i]); by = Math.max(by, B[ib].els[k].p[i + 1]); }
      if (B[ib].label && isFinite(bx)) { ctx.font = "bold 11px Segoe UI"; ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.lineWidth = 3; ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.strokeText(B[ib].label, this.X(bx) + 5, this.Y(by) + 4); ctx.fillStyle = "#222"; ctx.fillText(B[ib].label, this.X(bx) + 5, this.Y(by) + 4); }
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
    cmap = cmap ? "" + cmap : "jet"; label = label ? "" + label : "z";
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
  ML.mesh2d = function (nn, ne) {                  // malla SIN campo: relleno claro + bordes + numeros (nudos y/o elementos); hover = elemento y nudo
    var s = this.S(), ctx = s.ctx, N = s.nodes, B = s.bodies, ib, k, i;
    for (ib = 0; ib < B.length; ib++) for (k = 0; k < B[ib].els.length; k++) {
      var e = B[ib].els[k], p = [];
      for (i = 0; i < 4; i++) { var n = N[e[i] - 1]; p.push(n[0], n[1]); }
      ctx.beginPath(); ctx.moveTo(this.X(p[0]), this.Y(p[1])); for (i = 2; i < 8; i += 2) ctx.lineTo(this.X(p[i]), this.Y(p[i + 1])); ctx.closePath();
      ctx.fillStyle = _c("#e8f0f8", "#2a3440"); ctx.fill(); ctx.strokeStyle = B[ib].edge || "#335"; ctx.lineWidth = 1.1; ctx.stroke();
      e.p = p; s.quads.push({ p: p, v: [0, 0, 0, 0], lab: B[ib].label, f: "", el: B[ib].e0 + k + 1, nid: e.slice(0, 4), nofield: 1 });
    }
    this.meshnum(nn, ne);
  };
  ML.meshnum = function (nn, ne) {                 // numeros de ELEMENTO (recuadro azul, en el centroide) y de NUDO (circulo, junto al nudo)
    var s = this.S(), ctx = s.ctx, N = s.nodes, B = s.bodies, ib, k, i, used = {};
    ctx.font = "bold 10px Segoe UI"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    if (+ne) for (ib = 0; ib < B.length; ib++) for (k = 0; k < B[ib].els.length; k++) {
      var e = B[ib].els[k], cx = 0, cy = 0;
      for (i = 0; i < 4; i++) { cx += N[e[i] - 1][0] / 4; cy += N[e[i] - 1][1] / 4; }
      var t = "" + (B[ib].e0 + k + 1), px = this.X(cx), py = this.Y(cy), w = ctx.measureText(t).width + 8;
      ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.fillRect(px - w / 2, py - 8, w, 16); ctx.strokeStyle = "#1f4fa2"; ctx.lineWidth = 1; ctx.strokeRect(px - w / 2, py - 8, w, 16);
      ctx.fillStyle = "#1f4fa2"; ctx.fillText(t, px, py);
    }
    if (+nn) for (ib = 0; ib < B.length; ib++) for (k = 0; k < B[ib].els.length; k++) for (i = 0; i < 4; i++) {
      var id = B[ib].els[k][i]; if (used[id]) continue; used[id] = 1;
      var n = N[id - 1], qx = this.X(n[0]), qy = this.Y(n[1]);
      ctx.fillStyle = "#c0392b"; ctx.beginPath(); ctx.arc(qx, qy, 2.4, 0, 6.2832); ctx.fill();
      ctx.font = "bold 10px Segoe UI"; ctx.textAlign = "left"; ctx.textBaseline = "bottom"; this._halo(ctx, "" + id, qx + 3, qy - 2, "#c0392b");
      s.hpts.push({ x: n[0], y: n[1], lab: "nudo " + id, html: "x = " + this._nf(n[0]) + " &nbsp; y = " + this._nf(n[1]) + (n[4] ? "<br>valor = " + this._nf(n[4]) : "") });
    }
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
    ctx.font = "bold 12px Segoe UI"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; this._halo(ctx, "" + label, (a + b) / 2, c + 12, "#d62728");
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
    function ap() { cv.style.transform = "translate(" + tx + "px," + ty + "px) scale(" + z + ")"; }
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
