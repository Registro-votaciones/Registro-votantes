# Registro votaciones

Formulario web (pensado para celular) donde las personas registran sus datos.
Cada registro llega a una Google Sheet que tú administras y compartes con los correos que elijas.

- **Formulario:** `index.html` + `app.js`, publicado gratis con GitHub Pages.
- **Configuración:** `config.js` (URL del script, textos y datos del responsable).
- **Backend:** `apps-script/Codigo.gs`, un proyecto de Apps Script que crea y llena la hoja en tu Google Drive.

Si una cédula ya está registrada, se actualiza esa fila en lugar de duplicarla.

## Dónde quedan los registros

Los registros llegan a **tu hoja de Google de siempre** (su ID está en `ID_HOJA`, arriba de `apps-script/Codigo.gs`),
en la pestaña **Registros** si existe, o si no en la primera pestaña. Una fila por persona.

- El script **no depende del orden de tus columnas ni de la fila de los títulos**: busca la fila de títulos
  entre las primeras 25 filas y ubica cada dato por su nombre (por ejemplo "Número de documento", "Cédula" o "CC";
  "Teléfono" o "Celular"; "Municipio" o "Ciudad"). La lista completa está en `CAMPOS`.
- Cada registro nuevo va en la primera fila vacía debajo de los títulos (sin documento ni nombre). Si hay columna **#**,
  respeta el número que ya tiene la fila y, cuando se acaban las filas numeradas, sigue la numeración.
- Si a tu hoja le falta una columna (por ejemplo "Dirección"), la agrega en la fila de títulos, después de la última, para no perder el dato.
  Las columnas que el formulario no pregunta (vínculo, departamento, localidad) quedan vacías para llenarlas a mano.
- Si la cédula ya está, actualiza esa fila sin borrar lo que ya tenía y sin tocar tus otras columnas (Estado, Notas, etc.).
- La hoja tiene que ser de Google Sheets (no un archivo .xlsx subido) y la cuenta del Apps Script debe poder editarla.
- Para revisar cómo quedó todo emparejado: en Apps Script ejecuta `prepararHoja` y mira el Registro de ejecución.

Así se veía la hoja que creaba el script antes (datos inventados):

![Ejemplo de hoja con registros (datos inventados)](hoja-ejemplo.png)

## Que no salga el nombre ni el correo del dueño

- Las personas solo ven el formulario. El Apps Script corre por detrás, así que no ven tu correo ni la hoja.
- La hoja solo la ven los correos con los que la compartes.
- Pestaña del navegador y vista previa del link en WhatsApp dicen "Registro votaciones" (`NOMBRE_APP` en `config.js`).
- La dirección es `registro-votaciones.github.io/...` porque el repositorio está en la organización
  **Registro-votaciones**, así que no aparece tu usuario de GitHub.
- Cambia `RESPONSABLE` y `CONTACTO` en `config.js`: pueden ser el nombre de la campaña y un WhatsApp de la campaña.

## Actualización automática del Apps Script

Cuando cambia `apps-script/` en `main`, GitHub sube el código y publica una nueva versión en la
**misma** implementación (la URL `/exec` no cambia). Ya no hay que copiar y pegar el código.
Para eso hay que conectar Google con GitHub **una sola vez** (unos 10 minutos; sirve desde el iPhone):

1. **Activa la API de Apps Script:** entra a https://script.google.com/home/usersettings y pon
   **API de Google Apps Script** en **Activado**.
2. **Copia el ID del script:** abre tu proyecto en script.google.com → **Configuración del proyecto** (engranaje ⚙️)
   → copia el **ID de secuencia de comandos**.
3. **Inicia sesión con clasp.** Sin computador, usa un Codespace (un computador en la nube de GitHub que abre en Safari):
   - Abre https://github.com/codespaces/templates → **Blank** → **Use this template** y espera a que salga la terminal.
   - Escribe `npx @google/clasp@2.4.2 login` (Enter a lo que pregunte) y toca el enlace largo que aparece.
   - Entra con la misma cuenta de Google y toca **Permitir**. Safari dirá "no se puede conectar": es normal.
     Copia la dirección completa de esa página (empieza con `http://localhost`).
   - En el Codespace abre otra terminal (**+**) y escribe `curl "` + la dirección pegada + `"`. La primera terminal confirma el inicio de sesión.
   - Escribe `code ~/.clasprc.json`, toca dentro del archivo → **Seleccionar todo** → **Copiar**.
   - Al terminar el paso 4, borra el Codespace en https://github.com/codespaces.

   **Con Mac (más fácil):**
   - Instala Node.js: descarga el instalador "LTS" para macOS en https://nodejs.org y ábrelo (Continuar → Instalar).
   - Abre **Terminal** (Cmd + espacio, escribe "Terminal", Enter) y escribe `npx @google/clasp@2.4.2 login` (Enter, y "y" si pregunta).
   - Se abre el navegador: entra con la cuenta de Google dueña del Apps Script y toca **Permitir**. La Terminal dice "Authorization successful".
   - Escribe `pbcopy < ~/.clasprc.json`: el contenido queda copiado, listo para pegar en el secreto del paso 4.
4. **Guarda los dos secretos en GitHub:** en el repositorio → **Settings → Secrets and variables → Actions →
   New repository secret**:
   - `SCRIPT_ID` con el ID del paso 2.
   - `CLASPRC_JSON` con el texto del paso 3.
5. **Pruébalo:** **Actions → Publicar Apps Script → Run workflow**. Si sale en verde, quedó conectado.

> `.clasprc.json` es como una llave de tu cuenta de Google: solo pégalo en el secreto de GitHub, no lo compartas.

## Paso a paso para conectar Google (unos 10 minutos, una sola vez, sirve desde iPhone)

1. **Copia el código.** Abre https://raw.githubusercontent.com/Registro-votaciones/Registro-votantes/main/apps-script/Codigo.gs, toca y mantén sobre el texto → **Seleccionar todo** → **Copiar**.
2. **Abre Apps Script en modo escritorio.** En Safari entra a https://script.google.com con tu cuenta de Google. Toca el ícono **"aA"** de la barra de direcciones → **Solicitar sitio web de escritorio**.
3. **Crea el proyecto.** Toca **Nuevo proyecto**. Borra lo que aparece en el editor y pega el código. Toca el ícono de guardar 💾.
4. **Crea la hoja.** Arriba, en la lista de funciones, elige **prepararHoja** y toca **Ejecutar**. Google pide permisos:
   *Revisar permisos → tu cuenta → "Configuración avanzada" → "Ir a ... (no seguro)" → Permitir.*
   (Sale "no seguro" solo porque el script es tuyo y Google no lo ha verificado.)
   Abajo, en el **Registro de ejecución**, aparece "LISTO" con el link de tu hoja **Registro votaciones**, que también queda en tu Google Drive.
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
Ese nombre queda guardado en la columna **Referido por**. Si el link no trae `?ref=`, queda **Nicolas**
(`REFERIDO_POR_DEFECTO` en `apps-script/Codigo.gs`).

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

- **Sugerencias del celular:** al tocar el cuadro, el iPhone o Android sugiere las direcciones que la persona tiene guardadas (su contacto, Autorrelleno). El municipio sugiere todos los de Colombia y el departamento sale solo (`lugares.js`, datos del DANE).
- **Lugar de votación:** la persona escribe el municipio donde vota. En Bogotá, Barranquilla, Cartagena y Santa Marta elige la localidad de una lista; en los demás es opcional y vacía queda "No aplica". El puesto y la mesa no se preguntan: se consultan desde la hoja.
- **📍 Estoy en mi casa: llenar con mi ubicación:** con el GPS llena la calle o carrera y la ciudad (el número de la casa solo si el mapa lo tiene) y guarda las coordenadas. En la hoja aparece la columna **Ubicación (mapa)** con un link a Google Maps. Usa el servicio gratuito de OpenStreetMap (Nominatim), que admite un uso moderado.
- **Queda bien escrita:** "cra 7 no 12 45" se guarda como "Carrera 7 # 12-45".
- **Misma casa:** al tocar "Registrar a otra persona" aparece un botón para repetir la dirección anterior.

> Las direcciones sugeridas "estilo Google Maps" mientras se escribe requieren una clave de Google Places con tarjeta de crédito (tiene cupo gratis mensual). No está activado.
>
> Para las columnas nuevas (Ciudad y Ubicación) hay que pegar el `Codigo.gs` nuevo y publicar una **nueva versión**.

## Consultar el puesto desde la hoja

El formulario no pregunta puesto ni mesa. En la hoja, la casilla **PUESTO** de cada persona con cédula y sin puesto
trae el botón **🔎 Consultar puesto**, que abre `consultar.html` con esa cédula:

1. Toca **Copiar cédula y abrir la Registraduría**.
2. Pega la cédula en la página oficial y consulta.
3. Vuelve a la hoja y escribe el puesto encima del botón (el botón desaparece) y la mesa al lado.

- La Registraduría solo habilita la consulta en temporada electoral. Si cambia la dirección, se actualiza
  `URL_CONSULTA_PUESTO` en `config.js` y todos los botones quedan al día.
- Los botones que falten (por ejemplo, de personas agregadas a mano) se ponen solos con cada registro nuevo
  y cada vez que se publica el Apps Script.
- No se llena solo: la consulta oficial no tiene una API pública para hacerlo de forma automática.

## Lectura de la cédula

`escaner.js` lee el código de barras (PDF417) del respaldo de la cédula amarilla, todo dentro del celular.

- Ubica el código solo, **mide cuánto está torcido** y lo endereza antes de leerlo.
- Prueba varios ajustes: ampliar, enfoque, enfoque fuerte (fotos desenfocadas), contraste (poca luz) y quitar grano (fotos de noche).
- Cámara en vivo: botón de **linterna** donde el celular lo permite (Android) y, cada ~6 s, analiza a fondo un cuadro a resolución completa.
- "o sube una foto" deja elegir de la galería (también en iPhone). "Mejor tomar foto" abre la cámara directo.

## Tratamiento de datos

El formulario incluye la casilla obligatoria de autorización (Ley 1581 de 2012).
Cambia `RESPONSABLE` y `CONTACTO` en `config.js` por los datos reales.
