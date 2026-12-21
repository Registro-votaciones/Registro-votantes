/**
 * Backend del formulario de registro.
 * Escribe en la hoja de Google que indica ID_HOJA (tu hoja de siempre).
 * No depende del orden de las columnas ni de en qué fila están los títulos: busca
 * la fila de encabezados entre las primeras filas y ubica cada dato por su nombre
 * (ver CAMPOS). Si a la hoja le falta alguna columna, la agrega al final de esa
 * fila con su nombre para no perder el dato.
 * Si la cédula ya existe, actualiza esa fila en lugar de duplicarla y solo
 * toca las columnas del formulario (Estado, Notas, etc. no se modifican).
 */
var NOMBRE_ARCHIVO = 'Registro votaciones';
// Hoja donde llegan los registros: el texto largo entre /d/ y /edit en su link.
// Si lo dejas vacío, el script crea su propia hoja "Registro votaciones".
var ID_HOJA = '1N_QgrvqtfVhFWxqyV-w8A8a9MWsvWLZWxctpFO2ksdo';
// Pestaña donde se escribe. Si no existe una con este nombre, se usa la primera pestaña.
var HOJA = 'Registros';

// Cada dato del formulario y los nombres de encabezado que se aceptan para él
// (no importan mayúsculas, tildes ni signos). El primero es el que se usa si hay que crear la columna.
var CAMPOS = [
  { id: 'fecha',      nombres: ['Fecha de registro', 'Fecha', 'Fecha registro', 'Fecha de inscripción'], formato: 'dd/mm/yyyy hh:mm' },
  { id: 'cedula',     nombres: ['Número de documento', 'Cédula', 'Cedula', 'CC', 'C.C.', 'No. cédula', 'Número de cédula', 'Cédula de ciudadanía', 'Documento', 'Número de documento', 'Identificación'] },
  { id: 'nombre',     nombres: ['Nombres y apellidos', 'Nombre', 'Nombres', 'Nombre completo', 'Nombre y apellido', 'Nombres completos'] },
  { id: 'telefono',   nombres: ['Celular', 'Teléfono', 'Telefono', 'Cel', 'Número de celular', 'Número celular', 'Móvil', 'WhatsApp', 'Contacto'] },
  { id: 'cumpleanos', nombres: ['Cumpleaños', 'Fecha de cumpleaños', 'Fecha de nacimiento', 'Nacimiento'], formato: 'dd/mm/yyyy' },
  { id: 'vinculo',    nombres: ['Vínculo con el responsable', 'Vínculo', 'Parentesco', 'Relación'] },
  { id: 'departamento', nombres: ['Departamento', 'Depto', 'Departamento de votación'] },
  { id: 'localidad',  nombres: ['Localidad', 'Comuna', 'Localidad o comuna'] },
  { id: 'direccion',  nombres: ['Dirección', 'Direccion', 'Dirección de residencia', 'Residencia'] },
  { id: 'puesto',     nombres: ['Puesto de votación', 'Puesto', 'Lugar de votación', 'Puesto votación'] },
  { id: 'mesa',       nombres: ['Mesa', 'Mesa de votación', 'No. mesa'] },
  { id: 'genero',     nombres: ['Género musical', 'Genero musical', 'Música', 'Gusto musical'] },
  { id: 'referido',   nombres: ['Referido por', 'Referido', 'Referente', 'Líder', 'Quién lo trajo'] },
  { id: 'autoriza',   nombres: ['Autoriza datos', 'Autorización', 'Autoriza tratamiento de datos', 'Habeas data'] },
  { id: 'actualizado', nombres: ['Última actualización', 'Actualización', 'Actualizado'], formato: 'dd/mm/yyyy hh:mm' },
  { id: 'ciudad',     nombres: ['Ciudad', 'Municipio', 'Ciudad o municipio', 'Ciudad de residencia'] },
  { id: 'ubicacion',  nombres: ['Ubicación (mapa)', 'Ubicación mapa', 'Ubicación', 'Mapa'] }
];
// Columna con el número de la fila ("#"): se llena sola si está vacía.
var NOMBRES_NUMERO = ['#', 'No.', 'No', 'Nº', 'N°', 'Número', 'Item', 'Consecutivo'];
// Cuántas filas de arriba se revisan buscando los títulos.
var FILAS_BUSCAR_ENCABEZADO = 25;
// Encabezados para una hoja nueva o vacía (incluye las columnas libres para el equipo).
var COLUMNAS = [
  'Fecha de registro', 'Cédula', 'Nombres y apellidos', 'Celular', 'Cumpleaños',
  'Dirección', 'Puesto de votación', 'Mesa', 'Género musical', 'Referido por',
  'Autoriza datos', 'Última actualización', 'Estado de seguimiento', 'Notas',
  'Ciudad', 'Ubicación (mapa)', 'Vínculo con el responsable', 'Departamento', 'Localidad'
];
// Página que abre el botón de la casilla del puesto: copia la cédula y lleva a la consulta
// oficial. La dirección de la Registraduría se cambia en config.js, no aquí.
var PAGINA_CONSULTA = 'https://registro-votaciones.github.io/Registro-votantes/consultar.html';
var TEXTO_BOTON = '🔎 Consultar puesto';
// Lo que queda en "Referido por" cuando el link no trae ?ref=Nombre.
var REFERIDO_POR_DEFECTO = 'Nicolas';

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var d = JSON.parse(e.postData.contents || '{}');
    if (d.website) return respuesta({ ok: true }); // trampa anti-bots

    var cedula = String(d.cedula || '').replace(/\D/g, '');
    var telefono = String(d.telefono || '').replace(/\D/g, '');
    if (!/^\d{6,10}$/.test(cedula)) return respuesta({ ok: false, error: 'Cédula no válida.' });
    if (!/^3\d{9}$/.test(telefono)) return respuesta({ ok: false, error: 'Celular no válido.' });
    if (d.autoriza !== true) return respuesta({ ok: false, error: 'Falta la autorización de datos.' });
    if (!limpio(d.nombre)) return respuesta({ ok: false, error: 'Faltan datos.' });

    var hoja = obtenerHoja();
    var cols = columnas(hoja);
    var ahora = new Date();
    var valores = {
      cedula: "'" + cedula,
      nombre: limpio(d.nombre),
      telefono: "'" + telefono,
      cumpleanos: limpio(d.cumpleanos),
      direccion: limpio(d.direccion),
      genero: limpio(d.genero),
      referido: limpio(d.referido),
      autoriza: 'Sí',
      actualizado: ahora,
      ciudad: limpio(d.ciudad),
      vinculo: limpio(d.vinculo),
      departamento: limpio(d.departamento),
      localidad: limpio(d.localidad)
    };

    var fila = buscarCedula(hoja, cols, cedula);
    var actualizado = !!fila;
    if (!fila) {
      fila = filaLibre(hoja, cols);
      valores.fecha = ahora; // en una actualización se conserva la fecha original
    }
    // Sin ?ref= queda el de siempre, sin reemplazar a quien ya estuviera anotado
    if (!valores.referido && String(hoja.getRange(fila, cols.referido).getValue()).trim() === '') {
      valores.referido = REFERIDO_POR_DEFECTO;
    }
    escribir(hoja, cols, fila, valores, actualizado);
    ponerNumero(hoja, cols, fila);
    ponerUbicacion(hoja, cols, fila, d);
    // El registro ya quedó guardado: un fallo con los botones no debe mostrarle error a la persona
    try { ponerBotones(hoja, cols); } catch (err) { console.error(err); }
    return respuesta({ ok: true, actualizado: actualizado });
  } catch (err) {
    return respuesta({ ok: false, error: 'Error guardando: ' + err.message });
  } finally {
    lock.releaseLock();
  }
}

// Al abrir la URL /exec se ponen los botones que falten (GitHub la abre después de publicar).
// Es pública: no debe mostrar ningún dato de la hoja.
function doGet() {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var hoja = obtenerHoja();
    var limpieza = limpiezaUnica(hoja);
    ponerBotones(hoja, columnas(hoja));
    return ContentService.createTextOutput('El formulario está conectado correctamente. Botones de consulta: OK' + limpieza);
  } catch (err) {
    console.error(err);
    return ContentService.createTextOutput('No se pudieron poner los botones de consulta. Revisa las ejecuciones en Apps Script.');
  } finally {
    lock.releaseLock();
  }
}

function obtenerLibro() {
  if (ID_HOJA) return SpreadsheetApp.openById(ID_HOJA);
  var activo = SpreadsheetApp.getActiveSpreadsheet && SpreadsheetApp.getActiveSpreadsheet();
  if (activo) return activo;
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('ID_HOJA');
  if (id) {
    try {
      var hojaCreada = SpreadsheetApp.openById(id);
      // La hoja que creó el script toma el nombre nuevo (antes se llamaba "Registro votantes")
      if (hojaCreada.getName() !== NOMBRE_ARCHIVO) hojaCreada.rename(NOMBRE_ARCHIVO);
      return hojaCreada;
    } catch (e) { /* se borró: se crea otra */ }
  }
  var libro = SpreadsheetApp.create(NOMBRE_ARCHIVO);
  props.setProperty('ID_HOJA', libro.getId());
  return libro;
}

function obtenerHoja() {
  var libro = obtenerLibro();
  var hoja = libro.getSheetByName(HOJA);
  if (!hoja && ID_HOJA) hoja = libro.getSheets()[0]; // tu hoja: su primera pestaña
  if (!hoja) hoja = libro.insertSheet(HOJA);
  if (hoja.getLastRow() === 0) {
    // Pestaña vacía: pone los encabezados
    hoja.getRange(1, 1, 1, COLUMNAS.length).setValues([COLUMNAS]).setFontWeight('bold').setBackground('#dbeafe');
    hoja.setFrozenRows(1);
  }
  return hoja;
}

// Quita tildes, mayúsculas y signos para comparar encabezados.
function normalizar(t) {
  return String(t == null ? '' : t).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

// Busca la fila de títulos entre las primeras filas (la que más nombres de CAMPOS tenga)
// y devuelve { fila: filaDeTitulos, numero: columna "#", idCampo: columna, ... }.
// Las columnas que falten se agregan en esa fila, después del último título.
function columnas(hoja) {
  var ancho = Math.max(hoja.getLastColumn(), 1);
  var alto = Math.max(Math.min(hoja.getLastRow(), FILAS_BUSCAR_ENCABEZADO), 1);
  var arriba = hoja.getRange(1, 1, alto, ancho).getValues();
  var conocidos = {};
  CAMPOS.forEach(function (c) { c.nombres.forEach(function (n) { conocidos[normalizar(n)] = true; }); });
  var filaTit = 1, mejor = 0;
  for (var r = 0; r < arriba.length; r++) {
    var aciertos = arriba[r].filter(function (v) { return conocidos[normalizar(v)]; }).length;
    if (aciertos > mejor) { mejor = aciertos; filaTit = r + 1; }
  }
  var encabezados = (arriba[filaTit - 1] || []).map(normalizar);
  var cols = { fila: filaTit, numero: 0 };
  NOMBRES_NUMERO.forEach(function (n) {
    if (!normalizar(n)) return; // "#" se busca abajo, tal cual
    var pos = encabezados.indexOf(normalizar(n));
    if (!cols.numero && pos >= 0) cols.numero = pos + 1;
  });
  (arriba[filaTit - 1] || []).forEach(function (v, i) {
    if (!cols.numero && String(v).trim() === '#') cols.numero = i + 1;
  });
  CAMPOS.forEach(function (c) {
    for (var i = 0; i < c.nombres.length && !cols[c.id]; i++) {
      var pos = encabezados.indexOf(normalizar(c.nombres[i]));
      if (pos >= 0 && !esUsada(cols, pos + 1)) cols[c.id] = pos + 1;
    }
  });
  var ultimaTit = 0;
  (arriba[filaTit - 1] || []).forEach(function (v, i) { if (String(v).trim() !== '') ultimaTit = i + 1; });
  CAMPOS.forEach(function (c) {
    if (cols[c.id]) return;
    ultimaTit++;
    hoja.getRange(filaTit, ultimaTit).setValue(c.nombres[0]).setFontWeight('bold');
    cols[c.id] = ultimaTit;
  });
  return cols;
}

// Primera fila debajo de los títulos sin cédula ni nombre (respeta las filas ya numeradas).
function filaLibre(hoja, cols) {
  var ultima = hoja.getLastRow();
  var desde = cols.fila + 1;
  if (ultima >= desde) {
    var n = ultima - desde + 1;
    var ced = hoja.getRange(desde, cols.cedula, n, 1).getValues();
    var nom = hoja.getRange(desde, cols.nombre, n, 1).getValues();
    for (var i = 0; i < n; i++) {
      if (String(ced[i][0]).trim() === '' && String(nom[i][0]).trim() === '') return desde + i;
    }
  }
  return Math.max(ultima, cols.fila) + 1;
}

// Si la columna "#" de esa fila está vacía, sigue la numeración de la fila de arriba.
function ponerNumero(hoja, cols, fila) {
  if (!cols.numero) return;
  var celda = hoja.getRange(fila, cols.numero);
  if (String(celda.getValue()).trim() !== '') return;
  var antes = fila > cols.fila + 1 ? Number(hoja.getRange(fila - 1, cols.numero).getValue()) : 0;
  celda.setValue(isFinite(antes) && antes > 0 ? antes + 1 : fila - cols.fila);
}

function esUsada(cols, n) {
  for (var k in cols) if (k !== 'fila' && cols[k] === n) return true;
  return false;
}

// Al actualizar, un dato que llegó vacío no borra lo que ya estaba en tu hoja.
function escribir(hoja, cols, fila, valores, actualizando) {
  CAMPOS.forEach(function (c) {
    if (!(c.id in valores)) return;
    if (actualizando && valores[c.id] === '') return;
    var celda = hoja.getRange(fila, cols[c.id]);
    // "No aplica" tampoco reemplaza un dato real que ya estaba
    if (actualizando && /^No aplica$/.test(valores[c.id]) && String(celda.getValue()).trim() !== '') return;
    celda.setValue(valores[c.id]);
    if (c.formato) celda.setNumberFormat(c.formato);
  });
}

// Se ejecuta UNA sola vez (queda anotado en las propiedades del script), pedida por el dueño
// el 21/12/2026: borra el registro de prueba y la columna vieja "Consultar puesto".
// Solo borra el registro si es el único de la hoja, para no tocar nunca datos reales.
function limpiezaUnica(hoja) {
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('LIMPIEZA_PRUEBA_2026_12_21')) return '';
  props.setProperty('LIMPIEZA_PRUEBA_2026_12_21', 'hecha');

  var cols = columnas(hoja);
  var desde = cols.fila + 1;
  var n = Math.max(hoja.getLastRow() - cols.fila, 0);
  var filas = [];
  if (n) {
    var ced = hoja.getRange(desde, cols.cedula, n, 1).getValues();
    var nom = hoja.getRange(desde, cols.nombre, n, 1).getValues();
    for (var i = 0; i < n; i++) {
      if (String(ced[i][0]).trim() !== '' || String(nom[i][0]).trim() !== '') filas.push(desde + i);
    }
  }
  var texto = '. Registro de prueba: ';
  if (filas.length === 1) {
    CAMPOS.forEach(function (c) { hoja.getRange(filas[0], cols[c.id]).clearContent(); });
    texto += 'borrado';
  } else {
    texto += 'no se borró, hay ' + filas.length + ' registros';
  }

  texto += '. Columna vieja: ';
  var titulos = hoja.getRange(cols.fila, 1, 1, hoja.getLastColumn()).getValues()[0].map(normalizar);
  var vieja = titulos.lastIndexOf('consultar puesto') + 1;
  if (!vieja || esUsada(cols, vieja)) return texto + 'no existe';
  if (n) {
    var rango = hoja.getRange(desde, vieja, n, 1);
    var formulas = rango.getFormulas();
    var ajeno = rango.getValues().some(function (v, k) {
      return String(v[0]).trim() !== '' && formulas[k][0].indexOf('https://wa.me/') < 0;
    });
    if (ajeno) return texto + 'no se borró, tiene otros datos';
  }
  hoja.deleteColumn(vieja);
  return texto + 'borrada';
}

// En la casilla del puesto de cada persona con cédula y sin puesto deja un botón (link) para
// consultarlo. Al escribir el puesto encima, el botón desaparece. Toma la cédula de la misma
// fila, así que sigue bien si la hoja se ordena o la cédula se corrige.
function ponerBotones(hoja, cols) {
  var desde = cols.fila + 1;
  var n = hoja.getLastRow() - cols.fila;
  if (n < 1) return;
  var cedulas = hoja.getRange(desde, cols.cedula, n, 1).getValues();
  var puestos = hoja.getRange(desde, cols.puesto, n, 1);
  var valores = puestos.getValues();
  var formulas = puestos.getFormulas();
  for (var i = 0; i < n; i++) {
    if (!/^\d{6,10}$/.test(String(cedulas[i][0]).replace(/\D/g, ''))) continue;
    if (formulas[i][0]) continue; // ya tiene el botón (o una fórmula tuya)
    if (!/^(por consultar)?$/i.test(String(valores[i][0]).trim())) continue; // ya tiene puesto
    var celdaCedula = hoja.getRange(desde + i, cols.cedula).getA1Notation();
    hoja.getRange(desde + i, cols.puesto)
      .setFormula('=HYPERLINK("' + PAGINA_CONSULTA + '#"&' + celdaCedula + ',"' + TEXTO_BOTON + '")');
  }
}

// Si la persona compartió su ubicación, un link que abre el mapa.
function ponerUbicacion(hoja, cols, fila, d) {
  var lat = Number(d.lat), lng = Number(d.lng);
  var hayUbic = isFinite(lat) && isFinite(lng) && lat !== 0 && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && d.lat !== '' && d.lng !== '';
  var celda = hoja.getRange(fila, cols.ubicacion);
  if (hayUbic) celda.setFormula('=HYPERLINK("https://www.google.com/maps?q=' + lat + ',' + lng + '","📍 Ver en el mapa")');
  else celda.clearContent();
}

function buscarCedula(hoja, cols, cedula) {
  var ultima = hoja.getLastRow();
  var desde = cols.fila + 1;
  if (ultima < desde) return 0;
  var valores = hoja.getRange(desde, cols.cedula, ultima - desde + 1, 1).getValues();
  for (var i = 0; i < valores.length; i++) {
    if (String(valores[i][0]).replace(/\D/g, '') === cedula) return desde + i;
  }
  return 0;
}

// Quita espacios, limita el largo y evita que un texto se interprete como fórmula
function limpio(v) {
  var s = String(v == null ? '' : v).trim().slice(0, 200);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function respuesta(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/**
 * Ejecútala una vez desde el editor para revisar la conexión: muestra en el
 * "Registro de ejecución" en qué columna de tu hoja va cada dato.
 */
function prepararHoja() {
  var hoja = obtenerHoja();
  var cols = columnas(hoja);
  var encabezados = hoja.getRange(cols.fila, 1, 1, hoja.getLastColumn()).getValues()[0];
  Logger.log('Títulos en la fila ' + cols.fila + (cols.numero ? ', numeración "#" en la columna ' + cols.numero : ''));
  CAMPOS.forEach(function (c) {
    Logger.log(c.nombres[0] + ' → columna ' + encabezados[cols[c.id] - 1] + ' (' + cols[c.id] + ')');
  });
  Logger.log('LISTO. Pestaña "' + hoja.getName() + '" de: ' + hoja.getParent().getUrl());
}
