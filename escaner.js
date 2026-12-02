// Lector del código de barras (PDF417) del respaldo de la cédula amarilla.
// Todo ocurre en el celular de la persona: ni la imagen ni el video se suben a ningún lado.
(function () {
  "use strict";

  // ---------------- Carga del decodificador ----------------
  var cargando = null;
  function cargarZXing() {
    if (window.ZXing) return Promise.resolve(window.ZXing);
    if (cargando) return cargando;
    cargando = new Promise(function (ok, mal) {
      var s = document.createElement("script");
      s.src = "lib/zxing-0.21.3.min.js";
      s.onload = function () { ok(window.ZXing); };
      s.onerror = function () { cargando = null; mal(new Error("No se pudo cargar el lector")); };
      document.head.appendChild(s);
    });
    return cargando;
  }

  // Lector nativo (Android/Chrome). En iPhone no existe y se usa ZXing.
  var nativo = null;
  function lectorNativo() {
    if (nativo !== null) return Promise.resolve(nativo);
    if (!("BarcodeDetector" in window)) { nativo = false; return Promise.resolve(false); }
    return window.BarcodeDetector.getSupportedFormats().then(function (f) {
      nativo = f.indexOf("pdf417") >= 0 ? new window.BarcodeDetector({ formats: ["pdf417"] }) : false;
      return nativo;
    }).catch(function () { nativo = false; return false; });
  }

  function decodificarZX(Z, canvas, fuerte) {
    var hints = new Map();
    if (fuerte) hints.set(Z.DecodeHintType.TRY_HARDER, true);
    hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.PDF_417]);
    var fuente = new Z.HTMLCanvasElementLuminanceSource(canvas);
    var bins = fuerte ? [Z.HybridBinarizer, Z.GlobalHistogramBinarizer] : [Z.HybridBinarizer];
    for (var i = 0; i < bins.length; i++) {
      try {
        return new Z.PDF417Reader().decode(new Z.BinaryBitmap(new bins[i](fuente)), hints).getText();
      } catch (e) { /* siguiente */ }
    }
    return null;
  }

  // Dibuja una región de una fuente (imagen o video) en un canvas, con escala y giro
  function recorte(src, sw, sh, r, maxLado, grados) {
    var x = Math.round(r.x * sw), y = Math.round(r.y * sh);
    var w = Math.round(r.w * sw), h = Math.round(r.h * sh);
    var k = Math.min(1, maxLado / Math.max(w, h));
    var dw = Math.round(w * k), dh = Math.round(h * k);
    var c = document.createElement("canvas");
    var rad = grados * Math.PI / 180, cs = Math.abs(Math.cos(rad)), sn = Math.abs(Math.sin(rad));
    c.width = Math.round(dw * cs + dh * sn); c.height = Math.round(dw * sn + dh * cs);
    var ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate(grados * Math.PI / 180);
    ctx.drawImage(src, x, y, w, h, -dw / 2, -dh / 2, dw, dh);
    return c;
  }

  // Recorte del código llevado a un tamaño fijo (agranda o achica), girado y con
  // ajustes de imagen. op = { largo, grados, nitidez, contraste, suave }
  //  - largo: px del lado largo del recorte (el código queda con ~4-6 px por barra)
  //  - nitidez: enfoque digital (0 = nada) para fotos algo borrosas
  //  - contraste: estira los grises (fotos oscuras, con poca luz o lavadas)
  //  - suave: quita "grano" antes de enfocar (fotos de noche, con ruido)
  //  - radio/fuerza: enfoque fuerte para fotos desenfocadas
  function preparar(src, sw, sh, r, op) {
    var x = r.x * sw, y = r.y * sh, w = r.w * sw, h = r.h * sh;
    var k = op.largo / Math.max(w, h);
    var dw = w * k, dh = h * k;
    var rad = (op.grados || 0) * Math.PI / 180, cs = Math.abs(Math.cos(rad)), sn = Math.abs(Math.sin(rad));
    var c = document.createElement("canvas");
    c.width = Math.round(dw * cs + dh * sn) + 40; c.height = Math.round(dw * sn + dh * cs) + 40;
    var ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate(rad);
    ctx.drawImage(src, x, y, w, h, -dw / 2, -dh / 2, dw, dh);
    if (op.nitidez || op.contraste || op.suave || op.radio) ajustar(ctx, c.width, c.height, op);
    return c;
  }

  function ajustar(ctx, w, h, op) {
    var d = ctx.getImageData(0, 0, w, h), s = d.data, n = w * h, i;
    var g = new Float32Array(n);
    for (i = 0; i < n; i++) g[i] = s[i * 4] * 0.3 + s[i * 4 + 1] * 0.59 + s[i * 4 + 2] * 0.11;
    if (op.suave) g = suavizar(g, w, h);
    if (op.contraste) {
      // Estira los grises entre el 2% más oscuro y el 2% más claro (sin contar el borde blanco)
      var hist = new Uint32Array(256), cuenta = 0;
      for (i = 0; i < n; i += 3) { if (g[i] < 254.5) { hist[g[i] | 0]++; cuenta++; } }
      var bajo = 0, alto = 255, acum = 0;
      for (i = 0; i < 256; i++) { acum += hist[i]; if (acum > cuenta * 0.02) { bajo = i; break; } }
      acum = 0;
      for (i = 255; i >= 0; i--) { acum += hist[i]; if (acum > cuenta * 0.02) { alto = i; break; } }
      if (alto - bajo > 8) {
        var f = 255 / (alto - bajo);
        for (i = 0; i < n; i++) if (g[i] < 254.5) g[i] = (g[i] - bajo) * f;
      }
    }
    if (op.radio) {
      // Enfoque fuerte (máscara de desenfoque de radio amplio) para fotos movidas o desenfocadas
      var b = cajaBlur(cajaBlur(g, w, h, op.radio), w, h, op.radio), fuerza = op.fuerza || 1.5;
      for (i = 0; i < n; i++) g[i] = g[i] + fuerza * (g[i] - b[i]);
    }
    var amt = op.nitidez || 0;
    for (var yy = 0; yy < h; yy++) for (var xx = 0; xx < w; xx++) {
      var j = yy * w + xx, v = g[j];
      if (amt && xx > 0 && xx < w - 1 && yy > 0 && yy < h - 1) v = g[j] * (1 + 4 * amt) - amt * (g[j - 1] + g[j + 1] + g[j - w] + g[j + w]);
      v = v < 0 ? 0 : v > 255 ? 255 : v;
      s[j * 4] = s[j * 4 + 1] = s[j * 4 + 2] = v; s[j * 4 + 3] = 255;
    }
    ctx.putImageData(d, 0, 0);
  }

  // Promedio en una ventana de (2r+1) x (2r+1), por filas y luego columnas
  function cajaBlur(g, w, h, r) {
    var t = new Float32Array(w * h), o = new Float32Array(w * h), x, y, acc, a, z;
    for (y = 0; y < h; y++) {
      a = y * w; acc = 0;
      for (x = -r; x <= r; x++) acc += g[a + Math.min(w - 1, Math.max(0, x))];
      for (x = 0; x < w; x++) {
        t[a + x] = acc / (2 * r + 1);
        acc += g[a + Math.min(w - 1, x + r + 1)] - g[a + Math.max(0, x - r)];
      }
    }
    for (x = 0; x < w; x++) {
      acc = 0;
      for (y = -r; y <= r; y++) acc += t[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (y = 0; y < h; y++) {
        o[y * w + x] = acc / (2 * r + 1);
        z = Math.min(h - 1, y + r + 1) * w + x;
        acc += t[z] - t[Math.max(0, y - r) * w + x];
      }
    }
    return o;
  }

  // Promedio 3x3 (en dos pasadas) para quitar ruido
  function suavizar(g, w, h) {
    var t = new Float32Array(w * h), o = new Float32Array(w * h), x, y, j;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      j = y * w + x;
      t[j] = (x > 0 && x < w - 1) ? (g[j - 1] + g[j] + g[j + 1]) / 3 : g[j];
    }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      j = y * w + x;
      o[j] = (y > 0 && y < h - 1) ? (t[j - w] + t[j] + t[j + w]) / 3 : t[j];
    }
    return o;
  }

  // ---------------- Interpretación de los datos ----------------
  function titulo(s) {
    return s.toLowerCase().replace(/(^|\s)\S/g, function (c) { return c.toUpperCase(); });
  }
  function fechaValida(f) {
    var y = +f.slice(0, 4), m = +f.slice(4, 6), d = +f.slice(6, 8);
    if (y < 1900 || y > new Date().getFullYear()) return false;
    var dt = new Date(y, m - 1, d);
    return dt.getMonth() === m - 1 && dt.getDate() === d;
  }
  function limpiarNombre(s) {
    return (s || "").replace(/[^A-Za-zÑñÁÉÍÓÚáéíóúÜü ]/g, " ").replace(/\s+/g, " ").trim();
  }

  function interpretar(raw) {
    if (!raw) return null;
    var t = raw.replace(/[^\x20-\x7EÑñÁÉÍÓÚáéíóúÜü]/g, "\0").replace(/PubDSK_1/g, "\0\0\0\0\0\0\0\0");
    var m = /(\d{6,10})([A-ZÑ][A-ZÑ\0 ]{1,22})/.exec(t);
    if (!m) return null;
    var cedula = String(+m[1]);
    var p = m.index + m[1].length;

    // Formato de campos fijos (23 caracteres por cada apellido/nombre)
    var bloque = t.substr(p, 102);
    var sexo = bloque.charAt(93), fecha = bloque.substr(94, 8);
    var nombres, apellidos;
    if ((sexo === "M" || sexo === "F") && /^\d{8}$/.test(fecha) && fechaValida(fecha)) {
      apellidos = [bloque.substr(0, 23), bloque.substr(23, 23)].map(limpiarNombre).filter(Boolean);
      nombres = [bloque.substr(46, 23), bloque.substr(69, 23)].map(limpiarNombre).filter(Boolean);
    } else {
      // Respaldo: separa por el relleno y busca sexo + fecha (AAAAMMDD)
      var resto = t.slice(p).replace(/\0+/g, " ");
      var sf = /\s0?([MF])((?:19|20)\d{6})/.exec(resto);
      if (!sf || !fechaValida(sf[2])) return null;
      sexo = sf[1]; fecha = sf[2];
      var tokens = limpiarNombre(resto.slice(0, sf.index)).split(" ").filter(Boolean);
      if (tokens.length < 2) return null;
      if (tokens.length === 2) { apellidos = [tokens[0]]; nombres = [tokens[1]]; }
      else { apellidos = tokens.slice(0, 2); nombres = tokens.slice(2); }
    }
    if (!nombres.length || !apellidos.length) return null;
    return {
      cedula: cedula,
      nombre: titulo(nombres.concat(apellidos).join(" ")),
      dia: fecha.slice(6, 8), mes: fecha.slice(4, 6), anio: fecha.slice(0, 4),
      sexo: sexo
    };
  }

  function pausa() { return new Promise(function (r) { setTimeout(r, 0); }); }

  // ---------------- Desde una foto ----------------
  function leerImagen(file) {
    return new Promise(function (ok, mal) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); ok(img); };
      img.onerror = function () { URL.revokeObjectURL(url); mal(new Error("Imagen no válida")); };
      img.src = url;
    });
  }

  // Busca dónde está el código de barras: la zona con más "rayas" (bordes) muy juntas.
  // Devuelve la región en fracciones de la imagen y si el código está vertical.
  function ubicarCodigo(src, sw, sh) {
    var k = 640 / Math.max(sw, sh);
    var w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
    var c = document.createElement("canvas"); c.width = w; c.height = h;
    var ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(src, 0, 0, w, h);
    var px = ctx.getImageData(0, 0, w, h).data;
    var g = new Float32Array(w * h);
    for (var i = 0; i < w * h; i++) g[i] = px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11;
    var T = 8, gw = Math.floor(w / T), gh = Math.floor(h / T);
    var gx = new Float32Array(gw * gh), gy = new Float32Array(gw * gh), sc = new Float32Array(gw * gh), max = 0;
    for (var by = 0; by < gh; by++) for (var bx = 0; bx < gw; bx++) {
      var sx = 0, sy = 0;
      for (var y = by * T; y < by * T + T; y++) for (var x = bx * T; x < bx * T + T; x++) {
        var o = y * w + x;
        if (x + 1 < w) sx += Math.abs(g[o + 1] - g[o]);
        if (y + 1 < h) sy += Math.abs(g[o + w] - g[o]);
      }
      var j = by * gw + bx;
      gx[j] = sx; gy[j] = sy;
      sc[j] = sx + sy;
      if (sc[j] > max) max = sc[j];
    }
    if (!max) return null;
    // celdas "fuertes" y su componente conectada más grande
    var umbral = max * 0.5, vis = new Uint8Array(gw * gh), mejor = null;
    for (var s0 = 0; s0 < gw * gh; s0++) {
      if (vis[s0] || sc[s0] < umbral) continue;
      var pila = [s0], suma = 0, sgx = 0, sgy = 0, x0 = gw, y0 = gh, x1 = 0, y1 = 0, n = 0;
      vis[s0] = 1;
      while (pila.length) {
        var q = pila.pop(), qx = q % gw, qy = (q / gw) | 0;
        suma += sc[q]; sgx += gx[q]; sgy += gy[q]; n++;
        if (qx < x0) x0 = qx; if (qx > x1) x1 = qx; if (qy < y0) y0 = qy; if (qy > y1) y1 = qy;
        [q - 1, q + 1, q - gw, q + gw].forEach(function (v) {
          if (v < 0 || v >= gw * gh || vis[v] || sc[v] < umbral) return;
          if ((v === q - 1 && qx === 0) || (v === q + 1 && qx === gw - 1)) return;
          vis[v] = 1; pila.push(v);
        });
      }
      if (n >= 6 && (!mejor || suma > mejor.suma)) mejor = { suma: suma, x0: x0, y0: y0, x1: x1, y1: y1, sgx: sgx, sgy: sgy };
    }
    if (!mejor) return null;
    var bw = (mejor.x1 - mejor.x0 + 1) * T, bh = (mejor.y1 - mejor.y0 + 1) * T;
    var vertical = bh > bw * 1.2;
    var mx = vertical ? 0.35 : 0.08, my = vertical ? 0.08 : 0.35; // margen extra (más en el lado corto)
    var rx = mejor.x0 * T - bw * mx, ry = mejor.y0 * T - bh * my;
    var rw = bw * (1 + 2 * mx), rh = bh * (1 + 2 * my);
    rx = Math.max(0, rx); ry = Math.max(0, ry);
    rw = Math.min(w - rx, rw); rh = Math.min(h - ry, rh);
    return { x: rx / w, y: ry / h, w: rw / w, h: rh / h, vertical: vertical };
  }

  // Mide qué tan girado está el código: las barras del PDF417 son rayas paralelas,
  // así que la dirección dominante de los bordes dice el ángulo exacto.
  // Devuelve los grados que hay que girar para dejarlo derecho (horizontal).
  function estimarAngulo(src, sw, sh, r) {
    var x = r.x * sw, y = r.y * sh, w = r.w * sw, h = r.h * sh;
    var k = Math.min(1, 1000 / Math.max(w, h));
    var cw = Math.max(3, Math.round(w * k)), ch = Math.max(3, Math.round(h * k));
    var c = document.createElement("canvas"); c.width = cw; c.height = ch;
    var ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(src, x, y, w, h, 0, 0, cw, ch);
    var px = ctx.getImageData(0, 0, cw, ch).data, n = cw * ch;
    var g = new Float32Array(n);
    for (var i = 0; i < n; i++) g[i] = px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11;
    var sxx = 0, syy = 0, sxy = 0;
    for (var yy = 1; yy < ch - 1; yy++) for (var xx = 1; xx < cw - 1; xx++) {
      var j = yy * cw + xx, gx = g[j + 1] - g[j - 1], gy = g[j + cw] - g[j - cw];
      sxx += gx * gx; syy += gy * gy; sxy += gx * gy;
    }
    if (!(sxx + syy)) return { grados: 0, coherencia: 0 };
    var phi = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    var coh = Math.sqrt((sxx - syy) * (sxx - syy) + 4 * sxy * sxy) / (sxx + syy);
    return { grados: -phi * 180 / Math.PI, coherencia: coh };
  }

  var ANGULOS = [0, 1, -1, 2, -2, 3, -3, 4, -4, 6, -6, 9, -9, 12, -12];

  // Lista de intentos sobre la zona del código, de lo más probable a lo menos probable
  function planZona(zona, base, vertical) {
    var L = [];
    [0, 1, -1, 2, -2].forEach(function (a) { L.push({ largo: 1800, grados: base + a, nitidez: 0.5 }); });
    L.push({ largo: 1800, grados: base, radio: 3, fuerza: 1.5, contraste: 1 });
    L.push({ largo: 1800, grados: base, contraste: 1, suave: 1, nitidez: 0.4 });
    [0, 1, -1].forEach(function (a) {
      L.push({ largo: 1800, grados: base + a, contraste: 1, suave: 1, nitidez: 0.4 });
      L.push({ largo: 2600, grados: base + a, nitidez: 0.5 });
      L.push({ largo: 1300, grados: base + a });
      L.push({ largo: 1800, grados: base + a, contraste: 1 });
      L.push({ largo: 2600, grados: base + a, nitidez: 1, contraste: 1 });
      L.push({ largo: 2200, grados: base + a, contraste: 1, suave: 1, nitidez: 0.8 });
    });
    // Fotos desenfocadas: enfoque fuerte a varios tamaños
    [0, 1, -1].forEach(function (a) {
      L.push({ largo: 1800, grados: base + a, radio: 3, fuerza: 1.5, contraste: 1 });
      L.push({ largo: 1800, grados: base + a, radio: 5, fuerza: 2, contraste: 1, suave: 1 });
      L.push({ largo: 1300, grados: base + a, radio: 3, fuerza: 2, contraste: 1 });
    });
    [3, -3, 4, -4, 180, 181, 179].forEach(function (a) { L.push({ largo: 1800, grados: base + a, nitidez: 0.5 }); });
    // Por si el ángulo medido falló: barrido completo como antes
    var g0 = vertical ? 90 : 0;
    [{ largo: 1800, nitidez: 0.5 }, { largo: 2400, nitidez: 0.5, contraste: 1 }, { largo: 1800, contraste: 1, suave: 1, nitidez: 0.4 }].forEach(function (p) {
      ANGULOS.forEach(function (a) { L.push({ largo: p.largo, grados: g0 + a, nitidez: p.nitidez, contraste: p.contraste, suave: p.suave }); });
    });
    return L;
  }

  // Analiza una imagen fija (foto o cuadro del video) con todos los trucos, hasta ms milisegundos.
  // Resuelve { datos, leido } (leido = texto crudo si hubo código pero no era cédula)
  function analizar(src, W, H, Z, nat, ms, avance) {
    var leido = null;
    var intento = function (texto) {
      if (!texto) return null;
      leido = texto;
      return interpretar(texto);
    };
    var cola = [];
    if (nat) cola.push(function () {
      return nat.detect(src).then(function (c) { return c.length ? intento(c[0].rawValue) : null; });
    });
    var zona = ubicarCodigo(src, W, H);
    if (zona) {
      var est = estimarAngulo(src, W, H, zona);
      planZona(zona, est.grados, zona.vertical).forEach(function (op) {
        cola.push(function () { return intento(decodificarZX(Z, preparar(src, W, H, zona, op), true)); });
      });
    }
    // Respaldo: imagen completa (por si no se ubicó bien el código)
    var todo = { x: 0, y: 0, w: 1, h: 1 };
    var gTodo = estimarAngulo(src, W, H, todo).grados;
    [gTodo, 0, 90].forEach(function (g) {
      [0, 1, -1, 2, -2].forEach(function (a) {
        cola.push(function () { return intento(decodificarZX(Z, recorte(src, W, H, todo, 2400, g + a), true)); });
      });
    });

    var i = 0, limite = Date.now() + ms;
    function siguiente() {
      if (i >= cola.length || Date.now() > limite) return null;
      if (avance) avance(i / cola.length);
      var f = cola[i++];
      return pausa().then(f).then(function (d) { return d || siguiente(); }).catch(siguiente);
    }
    return Promise.resolve(siguiente()).then(function (d) { return { datos: d, leido: leido }; });
  }

  function escanearFoto(file, avance) {
    return Promise.all([cargarZXing(), leerImagen(file), lectorNativo()]).then(function (r) {
      var img = r[1];
      return analizar(img, img.naturalWidth, img.naturalHeight, r[0], r[2], 30000, avance);
    }).then(function (res) {
      if (!res.datos && res.leido) { var e = new Error("formato"); e.codigo = "formato"; throw e; }
      return res.datos;
    });
  }

  // ---------------- Cámara en vivo ----------------
  var css = "" +
    ".esc-overlay{position:fixed;inset:0;background:#000;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center}.esc-txt{order:-1;margin:0 16px 18px!important;z-index:2;text-shadow:0 1px 3px #000}.esc-bar{z-index:2}" +
    ".esc-overlay video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}" +
    ".esc-guia{position:relative;width:92%;aspect-ratio:3.4/1;border:3px solid #22c55e;border-radius:10px;box-shadow:0 0 0 9999px rgba(0,0,0,.55)}" +
    ".esc-txt{position:relative;color:#fff;text-align:center;font:600 1rem system-ui;margin:18px 16px 0;max-width:420px}" +
    ".esc-bar{position:absolute;bottom:24px;left:16px;right:16px;display:flex;gap:10px}" +
    ".esc-bar button{flex:1;padding:14px;border-radius:12px;border:0;font:700 1rem system-ui}" +
    ".esc-cerrar{background:#fff;color:#111}.esc-foto{background:#22c55e;color:#fff}" +
    ".esc-luz{flex:0 0 auto!important;background:#facc15;color:#111}.esc-luz[aria-pressed=true]{background:#fff7cc;box-shadow:0 0 0 3px #facc15}";

  function escanearCamara(opciones) {
    opciones = opciones || {};
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return Promise.reject(Object.assign(new Error("sin cámara"), { codigo: "sincamara" }));
    }
    if (!document.getElementById("esc-css")) {
      var st = document.createElement("style"); st.id = "esc-css"; st.textContent = css; document.head.appendChild(st);
    }
    var ov = document.createElement("div");
    ov.className = "esc-overlay";
    ov.innerHTML = '<video playsinline muted autoplay></video>' +
      '<div class="esc-guia"></div>' +
      '<div class="esc-txt">Voltea la cédula y apunta al <b>código de barras</b>. Que se vea nítido: si sale borroso, aléjala un poco. Buena luz y sin reflejos.</div>' +
      '<div class="esc-bar"><button class="esc-cerrar" type="button">Cancelar</button>' +
      '<button class="esc-luz" type="button" aria-pressed="false" hidden>🔦 Luz</button>' +
      '<button class="esc-foto" type="button">Mejor tomar foto</button></div>';
    document.body.appendChild(ov);
    var video = ov.querySelector("video");
    var txt = ov.querySelector(".esc-txt");
    var stream = null, vivo = true, leido = null;

    function cerrar() {
      vivo = false;
      if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
      if (ov.parentNode) ov.parentNode.removeChild(ov);
    }

    return new Promise(function (ok, mal) {
      ov.querySelector(".esc-cerrar").onclick = function () { cerrar(); ok(null); };
      ov.querySelector(".esc-foto").onclick = function () { cerrar(); mal(Object.assign(new Error("foto"), { codigo: "foto" })); };

      Promise.all([
        navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" }, width: { ideal: 3840 }, height: { ideal: 2160 } }
        }),
        cargarZXing(),
        lectorNativo()
      ]).then(function (r) {
        stream = r[0];
        var Z = r[1], nat = r[2];
        var track = stream.getVideoTracks()[0];
        try { // enfoque continuo donde se pueda
          var cap = track.getCapabilities ? track.getCapabilities() : {};
          var adv = {};
          if (cap.focusMode && cap.focusMode.indexOf("continuous") >= 0) adv.focusMode = "continuous";
          // Un poco de zoom permite tener la cédula más lejos, donde la cámara sí enfoca
          if (cap.zoom && cap.zoom.max >= 1.5) adv.zoom = Math.min(2, cap.zoom.max);
          if (Object.keys(adv).length) track.applyConstraints({ advanced: [adv] }).catch(function () {});
          // Linterna (en los celulares que la dejan usar desde el navegador, casi todos Android)
          if (cap.torch) {
            var luz = ov.querySelector(".esc-luz"), prendida = false;
            luz.hidden = false;
            luz.onclick = function () {
              prendida = !prendida;
              luz.setAttribute("aria-pressed", String(prendida));
              track.applyConstraints({ advanced: [{ torch: prendida }] }).catch(function () {});
            };
          }
        } catch (e) { /* no pasa nada */ }
        video.srcObject = stream;
        return video.play().then(function () { return [Z, nat]; });
      }).then(function (r) {
        var Z = r[0], nat = r[1], n = 0;
        var inicio = Date.now(), ultimoFondo = Date.now();
        var TXT0 = txt.innerHTML;
        // Variantes que se van alternando cuadro a cuadro (giro extra sobre el ángulo medido + ajustes)
        var VARIANTES = [
          { off: 0, nitidez: 0.5 }, { off: 1, nitidez: 0.5 }, { off: -1, nitidez: 0.5 },
          { off: 0, contraste: 1, suave: 1, nitidez: 0.4 }, { off: 0, radio: 3, fuerza: 1.5, contraste: 1 },
          { off: 2, nitidez: 0.5 }, { off: -2, nitidez: 0.5 }, { off: 0 }
        ];
        function resultado(texto) {
          if (!texto) return false;
          leido = texto;
          var d = interpretar(texto);
          if (d) { cerrar(); ok(d); return true; }
          txt.textContent = "Leímos un código pero no parece de una cédula amarilla. Intenta de nuevo.";
          return false;
        }
        // Cada tanto: congela un cuadro a resolución completa y lo analiza con todos los
        // trucos de las fotos (unos 2,5 s). Ayuda cuando el código se ve pero no alcanza a leerse.
        function aFondo(vw, vh) {
          var c = document.createElement("canvas"); c.width = vw; c.height = vh;
          c.getContext("2d").drawImage(video, 0, 0, vw, vh);
          txt.textContent = "Analizando la imagen a fondo... no muevas la cédula.";
          return analizar(c, vw, vh, Z, null, 2500).then(function (res) {
            ultimoFondo = Date.now();
            if (!vivo) return true;
            if (res.datos) { cerrar(); ok(res.datos); return true; }
            if (res.leido) leido = res.leido;
            txt.innerHTML = TXT0;
            return false;
          });
        }
        function ciclo() {
          if (!vivo) return;
          var vw = video.videoWidth, vh = video.videoHeight;
          if (!vw) { setTimeout(ciclo, 200); return; }
          // Región del video que corresponde al recuadro verde (video con object-fit: cover)
          var g = ov.querySelector(".esc-guia").getBoundingClientRect();
          var sw = ov.clientWidth, sh = ov.clientHeight;
          var esc = Math.max(sw / vw, sh / vh);
          var ox = (vw * esc - sw) / 2, oy = (vh * esc - sh) / 2;
          var reg = {
            x: Math.max(0, (g.left + ox) / esc / vw - 0.02),
            y: Math.max(0, (g.top + oy) / esc / vh - 0.04),
            w: Math.min(1, g.width / esc / vw + 0.04),
            h: Math.min(1, g.height / esc / vh + 0.08)
          };
          n++;
          var p;
          var zona = ubicarCodigo(video, vw, vh);
          if (Date.now() - ultimoFondo > 6000 && zona) {
            aFondo(vw, vh).then(function (listo) { if (!listo) setTimeout(ciclo, 60); }, function () { ultimoFondo = Date.now(); setTimeout(ciclo, 200); });
            return;
          }
          if (nat) {
            p = nat.detect(video).then(function (c) { return c.length ? c[0].rawValue : null; });
          } else {
            // Zona detectada automáticamente (no hace falta alinear) o, si no, el recuadro verde.
            // El ángulo se mide en cada cuadro, así no importa si la cédula está algo torcida.
            var v = VARIANTES[n % VARIANTES.length];
            var r0 = zona || reg;
            var base = zona ? estimarAngulo(video, vw, vh, zona).grados : 0;
            p = Promise.resolve(decodificarZX(Z, preparar(video, vw, vh, r0, {
              largo: 1600, grados: base + v.off, nitidez: v.nitidez, contraste: v.contraste, suave: v.suave, radio: v.radio, fuerza: v.fuerza
            }), n % 3 === 0));
          }
          p.then(function (texto) {
            if (!vivo || resultado(texto)) return;
            if (Date.now() - inicio > 25000 && !leido) {
              txt.textContent = "Sigue intentando: buena luz" + (ov.querySelector(".esc-luz").hidden ? "" : " (prende la linterna)") +
                ", sin reflejos, el código completo dentro del recuadro. O toca \"Mejor tomar foto\".";
            }
            setTimeout(ciclo, nat ? 150 : 60);
          }).catch(function () { setTimeout(ciclo, 200); });
        }
        ciclo();
      }).catch(function (e) {
        cerrar();
        mal(Object.assign(new Error("sin cámara"), { codigo: "sincamara", causa: e }));
      });
    });
  }

  window.Escaner = { escanearFoto: escanearFoto, escanearCamara: escanearCamara, interpretar: interpretar, ubicarCodigo: ubicarCodigo, estimarAngulo: estimarAngulo };
})();
