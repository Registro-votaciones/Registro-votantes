/**
 * Backend del formulario de registro.
 * Escribe en la hoja de Google que indica ID_HOJA (tu hoja de siempre).
 * No depende del orden de las columnas: busca cada dato por el nombre del
 * encabezado de la fila 1 (ver CAMPOS). Si a la hoja le falta alguna columna,
 * la agrega al final con su nombre para no perder el dato.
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
  { id: 'cedula',     nombres: ['Cédula', 'Cedula', 'CC', 'C.C.', 'No. cédula', 'Número de cédula', 'Cédula de ciudadanía', 'Documento', 'Número de documento', 'Identificación'] },
  { id: 'nombre',     nombres: ['Nombres y apellidos', 'Nombre', 'Nombres', 'Nombre completo', 'Nombre y apellido', 'Nombres completos'] },
  { id: 'telefono',   nombres: ['Celular', 'Teléfono', 'Telefono', 'Cel', 'Número de celular', 'Número celular', 'Móvil', 'WhatsApp', 'Contacto'] },
  { id: 'cumpleanos', nombres: ['Cumpleaños', 'Fecha de nacimiento', 'Nacimiento', 'Fecha de cumpleaños'] },
  { id: 'direccion',  nombres: ['Dirección', 'Direccion', 'Dirección de residencia', 'Residencia'] },
  { id: 'puesto',     nombres: ['Puesto de votación', 'Puesto', 'Lugar de votación', 'Puesto votación'] },
  { id: 'mesa',       nombres: ['Mesa', 'Mesa de votación', 'No. mesa'] },
  { id: 'genero',     nombres: ['Género musical', 'Genero musical', 'Música', 'Gusto musical'] },
  { id: 'referido',   nombres: ['Referido por', 'Referido', 'Referente', 'Líder', 'Quién lo trajo'] },
  { id: 'autoriza',   nombres: ['Autoriza datos', 'Autorización', 'Autoriza tratamiento de datos', 'Habeas data'] },
  { id: 'actualizado', nombres: ['Última actualización', 'Actualización', 'Actualizado'], formato: 'dd/mm/yyyy hh:mm' },
  { id: 'link',       nombres: ['Consultar puesto'] },
  { id: 'ciudad',     nombres: ['Ciudad', 'Municipio', 'Ciudad o municipio', 'Ciudad de residencia'] },
  { id: 'ubicacion',  nombres: ['Ubicación (mapa)', 'Ubicación mapa', 'Ubicación', 'Mapa'] }
];
// Encabezados para una hoja nueva o vacía (incluye las columnas libres para el equipo).
var COLUMNAS = [
  'Fecha de registro', 'Cédula', 'Nombres y apellidos', 'Celular', 'Cumpleaños',
  'Dirección', 'Puesto de votación', 'Mesa', 'Género musical', 'Referido por',
  'Autoriza datos', 'Última actualización', 'Estado de seguimiento', 'Notas', 'Consultar puesto',
  'Ciudad', 'Ubicación (mapa)'
];
// Chat oficial de WhatsApp de la Registraduría para consultar el puesto con la cédula
var WHATSAPP_PUESTO = '573102579432';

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
    if (!limpio(d.nombre) || !limpio(d.puesto)) return respuesta({ ok: false, error: 'Faltan datos.' });

    var hoja = obtenerHoja();
    var cols = columnas(hoja);
    var ahora = new Date();
    var puesto = limpio(d.puesto);
    var valores = {
      cedula: "'" + cedula,
      nombre: limpio(d.nombre),
      telefono: "'" + telefono,
      cumpleanos: limpio(d.cumpleanos),
      direccion: limpio(d.direccion),
      puesto: puesto,
      mesa: limpio(d.mesa),
      genero: limpio(d.genero),
      referido: limpio(d.referido),
      autoriza: 'Sí',
      actualizado: ahora,
      ciudad: limpio(d.ciudad)
    };

    var fila = buscarCedula(hoja, cols, cedula);
    var actualizado = !!fila;
    if (!fila) {
      fila = hoja.getLastRow() + 1;
      valores.fecha = ahora; // en una actualización se conserva la fecha original
    }
    escribir(hoja, cols, fila, valores, actualizado);
    ponerLink(hoja, cols, fila, cedula, puesto);
    ponerUbicacion(hoja, cols, fila, d);
    return respuesta({ ok: true, actualizado: actualizado });
  } catch (err) {
    return respuesta({ ok: false, error: 'Error guardando: ' + err.message });
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return ContentService.createTextOutput('El formulario está conectado correctamente.');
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

// Devuelve { idCampo: númeroDeColumna } leyendo la fila 1. Las columnas que falten se agregan al final.
function columnas(hoja) {
  var ancho = Math.max(hoja.getLastColumn(), 1);
  var encabezados = hoja.getRange(1, 1, 1, ancho).getValues()[0].map(normalizar);
  var cols = {};
  CAMPOS.forEach(function (c) {
    for (var i = 0; i < c.nombres.length && !cols[c.id]; i++) {
      var pos = encabezados.indexOf(normalizar(c.nombres[i]));
      if (pos >= 0 && !esUsada(cols, pos + 1)) cols[c.id] = pos + 1;
    }
  });
  CAMPOS.forEach(function (c) {
    if (cols[c.id]) return;
    var nueva = hoja.getLastColumn() + 1;
    hoja.getRange(1, nueva).setValue(c.nombres[0]).setFontWeight('bold');
    cols[c.id] = nueva;
  });
  return cols;
}

function esUsada(cols, n) {
  for (var k in cols) if (cols[k] === n) return true;
  return false;
}

// Al actualizar, un dato que llegó vacío no borra lo que ya estaba en tu hoja.
function escribir(hoja, cols, fila, valores, actualizando) {
  CAMPOS.forEach(function (c) {
    if (!(c.id in valores)) return;
    if (actualizando && valores[c.id] === '') return;
    var celda = hoja.getRange(fila, cols[c.id]);
    celda.setValue(valores[c.id]);
    if (c.formato) celda.setNumberFormat(c.formato);
  });
}

// En los registros sin puesto deja un link de un toque que abre el WhatsApp de la
// Registraduría con la cédula ya escrita: solo hay que darle Enviar.
function ponerLink(hoja, cols, fila, cedula, puesto) {
  var celda = hoja.getRange(fila, cols.link);
  if (!puesto || puesto === 'Por consultar') {
    celda.setFormula('=HYPERLINK("https://wa.me/' + WHATSAPP_PUESTO + '?text=' + cedula + '","📲 Consultar")');
  } else {
    celda.clearContent();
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

/** Ejecútala una vez: pone el link "Consultar" en todos los registros que aún no tienen puesto. */
function linksPendientes() {
  var hoja = obtenerHoja();
  var cols = columnas(hoja);
  var ultima = hoja.getLastRow();
  if (ultima < 2) return;
  var ced = hoja.getRange(2, cols.cedula, ultima - 1, 1).getValues();
  var pue = hoja.getRange(2, cols.puesto, ultima - 1, 1).getValues();
  for (var i = 0; i < ced.length; i++) {
    var c = String(ced[i][0]).replace(/\D/g, '');
    if (c) ponerLink(hoja, cols, i + 2, c, String(pue[i][0]).trim());
  }
}

function buscarCedula(hoja, cols, cedula) {
  var ultima = hoja.getLastRow();
  if (ultima < 2) return 0;
  var valores = hoja.getRange(2, cols.cedula, ultima - 1, 1).getValues();
  for (var i = 0; i < valores.length; i++) {
    if (String(valores[i][0]).replace(/\D/g, '') === cedula) return i + 2;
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
  var encabezados = hoja.getRange(1, 1, 1, hoja.getLastColumn()).getValues()[0];
  CAMPOS.forEach(function (c) {
    Logger.log(c.nombres[0] + ' → columna ' + encabezados[cols[c.id] - 1] + ' (' + cols[c.id] + ')');
  });
  Logger.log('LISTO. Pestaña "' + hoja.getName() + '" de: ' + hoja.getParent().getUrl());
}
