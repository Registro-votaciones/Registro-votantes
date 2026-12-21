// =====================================================================
//  CONFIGURACIÓN — este es el único archivo que normalmente hay que tocar
// =====================================================================
window.APP_CONFIG = {
  // Pega aquí la URL de tu Apps Script (termina en /exec).
  // Mientras esté vacía, el formulario funciona en "modo prueba" y no guarda nada.
  SCRIPT_URL: "https://script.google.com/macros/s/AKfycby2HIPCDEO91pblFBVIRqV3isKiPSS24JGTcx14ckaQV6ApjknAlszTQBdZLotfJ42o/exec",

  // Nombre de la app: pestaña del navegador, vista previa en WhatsApp y nombre de la hoja.
  NOMBRE_APP: "Registro votaciones",

  // Textos que ve la persona al abrir el link
  TITULO: "Únete y registra tus datos",
  SUBTITULO: "Te toma menos de un minuto. Así te mantenemos informado hasta el día de la votación.",

  // Agradecimiento (arriba del formulario y al terminar el registro)
  GRACIAS: "¡Gracias por tu apoyo! Tu colaboración hace la diferencia.",
  GRACIAS_FINAL: "Gracias por sumarte y por tu compromiso. Contamos contigo el día de la votación.",

  // Tratamiento de datos (Ley 1581 de 2012): nombre de la campaña y contacto.
  RESPONSABLE: "Votantes",
  CONTACTO: "el WhatsApp 321 425 3324",

  // Página oficial de la Registraduría para consultar puesto y mesa con la cédula.
  // La abre consultar.html (el botón "Consultar puesto" de la hoja). Solo funciona en
  // temporada electoral; si la Registraduría cambia la dirección, se cambia aquí.
  URL_CONSULTA_PUESTO: "https://eleccionescolombia.registraduria.gov.co/identificacion",

  // Chat de WhatsApp de la Registraduría, como segunda opción en consultar.html.
  // Déjalo vacío para ocultarlo.
  WHATSAPP_PUESTO: "573102579432",
};
