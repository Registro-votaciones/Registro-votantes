// =====================================================================
//  Dirección fácil: ubicación del celular + dirección armada por partes
//  (Calle/Carrera ... # ... - ...) para que quede bien escrita.
//  Mantiene actualizado el campo oculto #direccion que usa app.js.
// =====================================================================
(function () {
  "use strict";
  var C = window.APP_CONFIG || {};
  var $ = function (id) { return document.getElementById(id); };

  // Tipos de vía en Colombia y cómo se suelen abreviar
  var TIPOS = [
    ["Avenida Calle", /^(avenida\s+calle|av\.?\s*calle|ac)$/i],
    ["Avenida Carrera", /^(avenida\s+carrera|av\.?\s*(carrera|cra|kr)|ak)$/i],
    ["Calle", /^(calle|cll?|clle)$/i],
    ["Carrera", /^(carrera|cra|crr|kra?|kr|cr)$/i],
    ["Avenida", /^(avenida|av|avda)$/i],
    ["Diagonal", /^(diagonal|dg|diag)$/i],
    ["Transversal", /^(transversal|tv|tr|trans|transv)$/i],
    ["Circular", /^(circular|cq|cir|circ)$/i],
    ["Autopista", /^(autopista|aut|autop)$/i]
  ];
  var RE_TIPO = "(avenida\\s+calle|avenida\\s+carrera|av\\.?\\s*calle|av\\.?\\s*carrera|ac|ak|calle|clle|cll?|carrera|cra|crr|kra?|kr|cr|avenida|avda|av|diagonal|diag|dg|transversal|transv|trans|tv|tr|circular|circ|cir|cq|autopista|autop|aut)\\.?";
  var RE_NUM = "(\\d+\\s*(?:[a-z](?![a-z]))?(?:\\s*bis)?(?:\\s*[a-z](?![a-z]))?(?:\\s*(?:sur|este))?)";
  // "Calle 10A Bis # 20-30 apto 201"  /  "Cra. 7 No. 12 - 45"  /  "CL 45 SUR 23 10"
  var RE_DIR = new RegExp("^\\s*" + RE_TIPO + "\\s*" + RE_NUM + "\\s*(?:#|no\\.?|n[°º]\\.?|num\\.?|n[uú]mero)?\\s*" +
    RE_NUM + "\\s*(?:-|–|\\s)\\s*(\\d+\\s*[a-z]?)\\b[\\s,.]*(.*)$", "i");
  var RE_VIA = new RegExp("^\\s*" + RE_TIPO + "\\s+(.+)$", "i");
  var RE_PLACA = /^\s*(?:#|no\.?|n[°º]\.?)?\s*(\d+\s*[a-z]?(?:\s*bis)?)\s*(?:-|–|\s)\s*(\d+\s*[a-z]?)\s*$/i;

  function tipoDe(txt) {
    var t = String(txt || "").trim().replace(/\.$/, "").replace(/\s+/g, " ");
    for (var i = 0; i < TIPOS.length; i++) if (TIPOS[i][1].test(t)) return TIPOS[i][0];
    return "";
  }
  function limpiaNum(s) { return String(s || "").replace(/\s+/g, " ").trim().toUpperCase().replace(/(\d)\s+([A-Z])\b/g, "$1$2").replace(/BIS/, "Bis").replace(/SUR/, "Sur").replace(/ESTE/, "Este"); }

  /** Convierte un texto en partes {tipo, via, placa1, placa2, comp} o null. */
  function partir(txt) {
    var m = RE_DIR.exec(String(txt || ""));
    if (!m) return null;
    var tipo = tipoDe(m[1]);
    if (!tipo) return null;
    return { tipo: tipo, via: limpiaNum(m[2]), placa1: limpiaNum(m[3]), placa2: limpiaNum(m[4]), comp: (m[5] || "").replace(/^[,\-\s]+/, "").trim() };
  }

  var el = {};
  var libre = false;
  var ubic = null;        // {lat, lng, precision}
  var anterior = null;    // dirección de la persona registrada antes (misma casa)

  function armar() {
    var txt;
    if (libre) {
      txt = el.libre.value.trim();
    } else {
      var via = el.via.value.trim();
      txt = via ? el.tipo.value + " " + via : "";
      var p1 = el.p1.value.trim(), p2 = el.p2.value.trim();
      if (txt && (p1 || p2)) txt += " # " + p1 + (p2 ? "-" + p2 : "");
      if (txt && el.comp.value.trim()) txt += ", " + el.comp.value.trim();
    }
    el.oculto.value = txt;
    el.oculto.dispatchEvent(new Event("input"));
  }

  function ponerPartes(p) {
    el.tipo.value = p.tipo; el.via.value = p.via || "";
    el.p1.value = p.placa1 || ""; el.p2.value = p.placa2 || "";
    if (p.comp) el.comp.value = p.comp;
  }

  function modoLibre(si, texto) {
    libre = si;
    el.armada.hidden = si; el.comp.hidden = si;
    el.libre.hidden = !si;
    el.modo.textContent = si ? "Volver a escribirla por partes (Calle, Carrera...)" : "¿Vereda, finca, manzana u otra forma? Escríbela a tu manera";
    if (si && texto != null) el.libre.value = texto;
    armar();
  }

  function aviso(txt) { el.hint.hidden = !txt; el.hint.textContent = txt || ""; }

  // ---------- Ubicación del celular → dirección (OpenStreetMap / Nominatim) ----------
  function usarUbicacion() {
    if (!navigator.geolocation) { aviso("Este celular no deja compartir la ubicación. Escribe la dirección abajo."); return; }
    var b = el.ubicar;
    b.disabled = true; b.textContent = "📍 Buscando dónde estás...";
    aviso("Si el celular pregunta, toca Permitir.");
    var listo = function () { b.disabled = false; b.textContent = "📍 Estoy en mi casa: usar mi ubicación"; };

    navigator.geolocation.getCurrentPosition(function (pos) {
      ubic = { lat: +pos.coords.latitude.toFixed(6), lng: +pos.coords.longitude.toFixed(6), precision: Math.round(pos.coords.accuracy) };
      b.textContent = "📍 Buscando la dirección...";
      var url = "https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=es&lat=" + ubic.lat + "&lon=" + ubic.lng;
      fetch(url, { headers: { "Accept": "application/json" } })
        .then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); })
        .then(function (j) { llenarDesdeMapa(j && j.address || {}); })
        .catch(function () {
          aviso("Guardamos tu ubicación, pero no encontramos el nombre de la calle. Escribe la dirección abajo.");
        })
        .then(listo);
    }, function (err) {
      ubic = null;
      aviso(err && err.code === 1
        ? "No diste permiso de ubicación. No pasa nada: escribe la dirección abajo. (Para activarlo en iPhone: Ajustes > Privacidad > Localización > Safari)."
        : "No pudimos saber dónde estás. Escribe la dirección abajo.");
      listo();
    }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 });
  }

  function llenarDesdeMapa(a) {
    var barrio = a.neighbourhood || a.suburb || a.quarter || a.residential || a.city_district || a.hamlet || "";
    var muni = a.city || a.town || a.village || a.municipality || a.county || "";
    if (barrio && !el.barrio.value.trim()) el.barrio.value = barrio.replace(/^barrio\s+/i, "");
    if (muni) el.muni.value = muni;

    var calle = a.road || a.pedestrian || a.footway || "";
    var num = String(a.house_number || "");
    var p = partir(calle + " " + num) || null;
    var faltaPlaca = false;
    if (!p && calle) {
      var mv = RE_VIA.exec(calle), tipo = mv && tipoDe(mv[1]);
      if (tipo) {
        p = { tipo: tipo, via: limpiaNum(mv[2]) };
        var mp = RE_PLACA.exec(num);
        if (mp) { p.placa1 = limpiaNum(mp[1]); p.placa2 = limpiaNum(mp[2]); } else faltaPlaca = true;
      }
    }
    if (p) {
      modoLibre(false);
      ponerPartes(p);
    } else if (calle) {
      modoLibre(true, calle + (num ? " " + num : ""));
    }
    armar();
    el.barrio.dispatchEvent(new Event("input"));

    var precision = ubic && ubic.precision > 60 ? " La ubicación es aproximada (unos " + ubic.precision + " m), revísala bien." : "";
    if (!calle) aviso("Guardamos tu ubicación y el barrio. Escribe la calle y el número de tu casa abajo." + precision);
    else if (faltaPlaca || !p || !p.placa1) {
      aviso("Encontramos tu calle. Completa el número de tu casa (lo que va después del #)." + precision);
      if (!libre) (el.p1.value ? el.p2 : el.p1).focus();
    } else aviso("¡Listo! Revisa que la dirección y el número de la casa sean los correctos." + precision);
  }

  // ---------- Inicio ----------
  function init() {
    el = {
      ubicar: $("ubicar"), hint: $("ubicHint"), armada: $("dirArmada"),
      tipo: $("dirTipo"), via: $("dirVia"), p1: $("dirPlaca1"), p2: $("dirPlaca2"),
      comp: $("dirComp"), libre: $("dirLibre"), modo: $("dirModo"),
      barrio: $("barrio"), muni: $("municipio"), oculto: $("direccion"), misma: $("mismaDir")
    };
    if (!el.oculto) return;
    if (C.MUNICIPIO && !el.muni.value) el.muni.value = C.MUNICIPIO;

    el.ubicar.addEventListener("click", usarUbicacion);
    el.modo.addEventListener("click", function () {
      modoLibre(!libre, libre ? null : el.oculto.value);
      (libre ? el.libre : el.via).focus();
    });

    // Si el celular autocompleta o la persona pega la dirección completa en un solo cuadro, la repartimos.
    el.via.addEventListener("input", function () {
      var v = el.via.value;
      if (/[\s#-]/.test(v.trim()) && v.length > 5) {
        var p = partir(v) || partir(el.tipo.value + " " + v);
        if (p) { ponerPartes(p); el.comp.focus(); }
      }
    });
    el.libre.addEventListener("change", function () {
      var p = partir(el.libre.value);
      if (p) { modoLibre(false); ponerPartes(p); armar(); }
    });
    // Saltar solo al siguiente cuadro al escribir "#" o "-"
    el.via.addEventListener("keydown", function (e) { if (e.key === "#") { e.preventDefault(); el.p1.focus(); } });
    el.p1.addEventListener("keydown", function (e) { if (e.key === "-" || e.key === "#") { e.preventDefault(); el.p2.focus(); } });
    el.p2.addEventListener("input", function () { el.p2.value = el.p2.value.replace(/[^\dA-Za-z ]/g, "").slice(0, 5); });

    [el.tipo, el.via, el.p1, el.p2, el.comp, el.libre].forEach(function (x) {
      x.addEventListener(x.tagName === "SELECT" ? "change" : "input", armar);
    });

    el.misma.addEventListener("click", function () {
      if (!anterior) return;
      restaurar(anterior);
      el.misma.hidden = true;
      aviso("Pusimos la misma dirección de la persona anterior.");
    });
  }

  function foto() {
    return {
      libre: libre, tipo: el.tipo.value, via: el.via.value, p1: el.p1.value, p2: el.p2.value,
      comp: el.comp.value, texto: el.libre.value, barrio: el.barrio.value, muni: el.muni.value, ubic: ubic
    };
  }
  function restaurar(s) {
    modoLibre(s.libre, s.texto);
    el.tipo.value = s.tipo; el.via.value = s.via; el.p1.value = s.p1; el.p2.value = s.p2; el.comp.value = s.comp;
    el.barrio.value = s.barrio; el.muni.value = s.muni; ubic = s.ubic;
    armar();
    el.barrio.dispatchEvent(new Event("input"));
  }

  window.Direccion = {
    init: init,
    partir: partir,
    /** Datos extra para guardar en la hoja. */
    datos: function () {
      return {
        barrio: el.barrio.value.trim(),
        municipio: el.muni.value.trim(),
        lat: ubic ? ubic.lat : "",
        lng: ubic ? ubic.lng : ""
      };
    },
    /** Antes de limpiar el formulario: recordar la dirección por si la siguiente persona vive ahí mismo. */
    guardar: function () { anterior = foto(); },
    /** Después de form.reset(): dejar todo limpio y ofrecer la misma dirección. */
    reiniciar: function () {
      ubic = null;
      modoLibre(false);
      el.tipo.value = "Calle";
      if (C.MUNICIPIO) el.muni.value = C.MUNICIPIO;
      aviso("");
      if (!anterior) return;
      var resumen = anterior.libre ? anterior.texto : anterior.tipo + " " + anterior.via + (anterior.p1 ? " # " + anterior.p1 + "-" + anterior.p2 : "");
      el.misma.hidden = !resumen.trim();
      el.misma.textContent = "🏠 Vive en la misma casa: " + resumen + (anterior.barrio ? ", " + anterior.barrio : "");
    }
  };
})();
