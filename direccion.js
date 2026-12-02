// =====================================================================
//  Dirección fácil: solo dos cuadros (Dirección y Ciudad).
//  - El celular sugiere las direcciones que tiene guardadas (autocompletar).
//  - Botón "usar mi ubicación": llena dirección y ciudad con el GPS
//    (datos de OpenStreetMap / Nominatim) y guarda las coordenadas.
//  - Ordena lo escrito: "cra 7 no 12 45" -> "Carrera 7 # 12-45".
// =====================================================================
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };

  var CIUDADES = ["Bogotá", "Medellín", "Cali", "Barranquilla", "Cartagena", "Cúcuta", "Bucaramanga",
    "Soacha", "Soledad", "Bello", "Villavicencio", "Ibagué", "Santa Marta", "Valledupar", "Montería",
    "Pereira", "Manizales", "Pasto", "Neiva", "Palmira", "Armenia", "Popayán", "Sincelejo", "Itagüí",
    "Floridablanca", "Envigado", "Tuluá", "Riohacha", "Dosquebradas", "Barrancabermeja", "Tunja",
    "Girardot", "Florencia", "Yopal", "Quibdó", "Fusagasugá", "Facatativá", "Zipaquirá", "Chía",
    "Mosquera", "Pitalito", "Garzón", "La Plata", "Sogamoso", "Duitama", "Arauca", "Mocoa",
    "San Andrés", "Leticia", "Mitú", "Puerto Carreño", "Inírida", "San José del Guaviare"];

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

  function tipoDe(txt) {
    var t = String(txt || "").trim().replace(/\.$/, "").replace(/\s+/g, " ");
    for (var i = 0; i < TIPOS.length; i++) if (TIPOS[i][1].test(t)) return TIPOS[i][0];
    return "";
  }
  function limpiaNum(s) {
    return String(s || "").replace(/\s+/g, " ").trim().toUpperCase().replace(/(\d)\s+([A-Z])\b/g, "$1$2")
      .replace(/BIS/, "Bis").replace(/SUR/, "Sur").replace(/ESTE/, "Este");
  }

  /** "cra 7 no 12 45 apto 3" -> "Carrera 7 # 12-45, apto 3". Si no la entiende, la deja igual. */
  function ordenar(txt) {
    var s = String(txt || "").trim().replace(/\s+/g, " ");
    var m = RE_DIR.exec(s), tipo = m && tipoDe(m[1]);
    if (tipo) {
      var comp = (m[5] || "").replace(/^[,\-\s]+/, "").trim();
      return tipo + " " + limpiaNum(m[2]) + " # " + limpiaNum(m[3]) + "-" + limpiaNum(m[4]) + (comp ? ", " + comp : "");
    }
    var v = RE_VIA.exec(s); tipo = v && tipoDe(v[1]);
    return tipo ? tipo + " " + v[2] : s;
  }

  var ubic = null;      // {lat, lng, precision}
  var anterior = null;  // dirección de la persona registrada antes (misma casa)
  var TXT_HINT;

  function aviso(txt) { $("dirHint").textContent = txt || TXT_HINT; }
  function avisar(el) { el.dispatchEvent(new Event("input")); }

  function usarUbicacion() {
    if (!navigator.geolocation) { aviso("Este celular no deja compartir la ubicación. Escribe la dirección."); return; }
    var b = $("ubicar");
    b.disabled = true; b.textContent = "📍 Buscando dónde estás...";
    aviso("Si el celular pregunta, toca Permitir.");
    var listo = function () { b.disabled = false; b.textContent = "📍 Estoy en mi casa: llenar con mi ubicación"; };

    navigator.geolocation.getCurrentPosition(function (pos) {
      ubic = { lat: +pos.coords.latitude.toFixed(6), lng: +pos.coords.longitude.toFixed(6), precision: Math.round(pos.coords.accuracy) };
      b.textContent = "📍 Buscando la dirección...";
      var url = "https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=es&lat=" + ubic.lat + "&lon=" + ubic.lng;
      fetch(url, { headers: { "Accept": "application/json" } })
        .then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); })
        .then(function (j) { llenarDesdeMapa(j && j.address || {}); })
        .catch(function () { aviso("Guardamos tu ubicación, pero no encontramos el nombre de la calle. Escribe la dirección."); })
        .then(listo);
    }, function (err) {
      ubic = null;
      aviso(err && err.code === 1
        ? "No diste permiso de ubicación. No pasa nada: escribe la dirección. (En iPhone se activa en Ajustes > Privacidad > Localización > Safari)."
        : "No pudimos saber dónde estás. Escribe la dirección.");
      listo();
    }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 });
  }

  function llenarDesdeMapa(a) {
    var ciudad = a.city || a.town || a.village || a.municipality || a.county || "";
    if (ciudad) { $("ciudad").value = ciudad; avisar($("ciudad")); }
    var calle = a.road || a.pedestrian || a.footway || "";
    var num = String(a.house_number || "").replace(/^\s*(#|no\.?)\s*/i, "");
    if (calle) {
      var dir = ordenar(calle + (num ? " # " + num : ""));
      if (!num) dir += " # ";
      $("direccion").value = dir;
      avisar($("direccion"));
    }
    var aprox = ubic && ubic.precision > 60 ? " La ubicación es aproximada (unos " + ubic.precision + " m)." : "";
    var fuente = " (Datos de © OpenStreetMap)";
    if (!calle) aviso("Guardamos tu ubicación" + (ciudad ? " y la ciudad" : "") + ". Escribe la dirección." + aprox + fuente);
    else if (!num) {
      aviso("Encontramos tu calle. Completa el número de tu casa después del #." + aprox + fuente);
      var d = $("direccion"); d.focus(); d.setSelectionRange(d.value.length, d.value.length);
    } else aviso("¡Listo! Revisa que el número de la casa sea el correcto." + aprox + fuente);
  }

  function init() {
    if (!$("direccion") || !$("ubicar")) return;
    TXT_HINT = $("dirHint").textContent;
    $("ciudades").innerHTML = CIUDADES.map(function (c) { return '<option value="' + c + '">'; }).join("");
    $("ubicar").addEventListener("click", usarUbicacion);
    // Al salir del cuadro, deja la dirección bien escrita
    $("direccion").addEventListener("change", function () {
      var d = $("direccion"), o = ordenar(d.value);
      if (o !== d.value.trim()) { d.value = o; avisar(d); }
    });
    $("mismaDir").addEventListener("click", function () {
      if (!anterior) return;
      $("direccion").value = anterior.direccion; $("ciudad").value = anterior.ciudad; ubic = anterior.ubic;
      avisar($("direccion")); avisar($("ciudad"));
      $("mismaDir").hidden = true;
    });
  }

  window.Direccion = {
    init: init,
    ordenar: ordenar,
    /** Datos extra para guardar en la hoja. */
    datos: function () {
      return { ciudad: $("ciudad").value.trim(), lat: ubic ? ubic.lat : "", lng: ubic ? ubic.lng : "" };
    },
    /** Antes de limpiar el formulario: recordar la dirección por si la siguiente persona vive ahí mismo. */
    guardar: function () {
      anterior = { direccion: $("direccion").value.trim(), ciudad: $("ciudad").value.trim(), ubic: ubic };
    },
    /** Después de form.reset(): ofrecer la misma dirección. */
    reiniciar: function () {
      ubic = null;
      aviso("");
      var b = $("mismaDir");
      b.hidden = !(anterior && anterior.direccion);
      if (!b.hidden) b.textContent = "🏠 Vive en la misma casa: " + anterior.direccion + (anterior.ciudad ? ", " + anterior.ciudad : "");
    }
  };
})();
