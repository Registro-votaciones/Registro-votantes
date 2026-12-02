# Registro de votantes

Formulario web (pensado para celular) donde las personas registran sus datos.
Cada registro llega a una Google Sheet que tú administras y compartes con los correos que elijas.

- **Formulario:** `index.html` + `app.js`, publicado gratis con GitHub Pages.
- **Configuración:** `config.js` (URL del script, textos y datos del responsable).
- **Backend:** `apps-script/Codigo.gs`, un proyecto de Apps Script que crea y llena la hoja en tu Google Drive.

Si una cédula ya está registrada, se actualiza esa fila en lugar de duplicarla.

## Paso a paso para conectar Google (unos 10 minutos, una sola vez, sirve desde iPhone)

1. **Copia el código.** Abre https://raw.githubusercontent.com/Registro-votaciones/Registro-votantes/main/apps-script/Codigo.gs, toca y mantén sobre el texto → **Seleccionar todo** → **Copiar**.
2. **Abre Apps Script en modo escritorio.** En Safari entra a https://script.google.com con tu cuenta de Google. Toca el ícono **"aA"** de la barra de direcciones → **Solicitar sitio web de escritorio**.
3. **Crea el proyecto.** Toca **Nuevo proyecto**. Borra lo que aparece en el editor y pega el código. Toca el ícono de guardar 💾.
4. **Crea la hoja.** Arriba, en la lista de funciones, elige **prepararHoja** y toca **Ejecutar**. Google pide permisos:
   *Revisar permisos → tu cuenta → "Configuración avanzada" → "Ir a ... (no seguro)" → Permitir.*
   (Sale "no seguro" solo porque el script es tuyo y Google no lo ha verificado.)
   Abajo, en el **Registro de ejecución**, aparece "LISTO" con el link de tu hoja **Registro votantes**, que también queda en tu Google Drive.
5. **Publica.** Botón azul **Implementar → Nueva implementación** → engranaje ⚙️ → **Aplicación web**.
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
   Toca **Implementar** y copia la **URL de la aplicación web** (termina en `/exec`).
6. **Envíame esa URL** y yo la conecto al formulario.
7. **Para que otras personas administren los datos:** abre la hoja en Google Drive → **Compartir** → agrega sus correos como **Editor** (o **Lector** si solo deben ver).

> Si más adelante cambia el código del Apps Script: **Implementar → Administrar implementaciones → lápiz ✏️ → Versión: Nueva versión → Implementar**. Así la URL sigue siendo la misma.

## Link para compartir

`https://registro-votaciones.github.io/Registro-votantes/`

Para saber quién trajo a cada persona, agrega `?ref=` y el nombre del líder:
`https://registro-votaciones.github.io/Registro-votantes/?ref=Carlos`
Ese nombre queda guardado en la columna **Referido por**.

## Celular ya escrito

WhatsApp no le entrega el número de la persona a las páginas web, así que hay dos ayudas:

- **Teclado del celular:** el campo Celular está marcado como teléfono, así que el iPhone y Android sugieren el número propio de la persona encima del teclado; con un toque queda escrito.
- **Link personalizado:** si el link lleva `?cel=` con el número, el formulario lo trae escrito:
  `https://registro-votaciones.github.io/Registro-votantes/?cel=3001234567&ref=Carlos`

Para no armar esos links a mano, abre
`https://registro-votaciones.github.io/Registro-votantes/enlaces.html`,
trae los contactos del líder o pega los celulares (uno por línea, con el nombre antes si quieres) y toca **Enviar** en cada uno:
se abre WhatsApp con el chat de esa persona y el mensaje con su link ya escrito.

Para traer los contactos (se leen en el mismo celular, no se suben a ningún lado):

- **Android (Chrome):** botón **Elegir contactos**, marca los que quieras.
- **iPhone:** Contactos → **Listas** → mantén presionado **Todos los contactos** (o una lista) → **Exportar** → **Guardar en Archivos**; luego **Importar archivo** en la página.
- **Google Contacts / Excel:** exporta en .vcf o .csv y usa **Importar archivo**.

Solo se toman celulares colombianos (10 números que empiezan por 3; quita +57 y espacios) y no se repiten números.

## Dirección fácil

Solo dos cuadros: **Dirección** y **Ciudad o municipio**.

- **Sugerencias del celular:** al tocar el cuadro, el iPhone o Android sugiere las direcciones que la persona tiene guardadas (su contacto, Autorrelleno). La ciudad también sugiere las principales de Colombia.
- **📍 Estoy en mi casa: llenar con mi ubicación:** con el GPS llena la calle o carrera y la ciudad (el número de la casa solo si el mapa lo tiene) y guarda las coordenadas. En la hoja aparece la columna **Ubicación (mapa)** con un link a Google Maps. Usa el servicio gratuito de OpenStreetMap (Nominatim), que admite un uso moderado.
- **Queda bien escrita:** "cra 7 no 12 45" se guarda como "Carrera 7 # 12-45".
- **Misma casa:** al tocar "Registrar a otra persona" aparece un botón para repetir la dirección anterior.

> Las direcciones sugeridas "estilo Google Maps" mientras se escribe requieren una clave de Google Places con tarjeta de crédito (tiene cupo gratis mensual). No está activado.
>
> Para las columnas nuevas (Ciudad y Ubicación) hay que pegar el `Codigo.gs` nuevo y publicar una **nueva versión**.

## Sobre el autocompletado con la cédula

La consulta de puesto de votación de la Registraduría tiene captcha y no existe una API pública,
así que no se puede llenar el puesto automáticamente de forma confiable ni legal.
El formulario trae un botón que copia la cédula y abre la consulta oficial para que la persona lo vea en segundos.

## Lectura de la cédula

`escaner.js` lee el código de barras (PDF417) del respaldo de la cédula amarilla, todo dentro del celular.

- Ubica el código solo, **mide cuánto está torcido** y lo endereza antes de leerlo.
- Prueba varios ajustes: ampliar, enfoque, enfoque fuerte (fotos desenfocadas), contraste (poca luz) y quitar grano (fotos de noche).
- Cámara en vivo: botón de **linterna** donde el celular lo permite (Android) y, cada ~6 s, analiza a fondo un cuadro a resolución completa.
- "o sube una foto" deja elegir de la galería (también en iPhone). "Mejor tomar foto" abre la cámara directo.

## Tratamiento de datos

El formulario incluye la casilla obligatoria de autorización (Ley 1581 de 2012).
Cambia `RESPONSABLE` y `CONTACTO` en `config.js` por los datos reales.
