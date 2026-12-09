🌐 [English](README.md) | **Español**

# SurveyMonkey Autofill

Extensión local de Google Chrome (**Manifest V3**) diseñada para capturar respuestas repetitivas en formularios de **SurveyMonkey** (`input`, `textarea`, `select`, `radio` y `checkbox`) y autocompletarlas en cargas posteriores, incluso navegando en **modo incógnito**, con interfaz bilingüe **Español / Inglés**.

> **Uso responsable y privacidad:**
> - Funciona **100% de forma local** en tu navegador (`chrome.storage.local`); no envía respuestas, plantillas ni listados a servidores externos.
> - **No** hace clic en *Siguiente* / *Enviar* automáticamente ni interactúa con CAPTCHAs, reCAPTCHA, hCaptcha o Cloudflare Turnstile. El usuario siempre revisa y envía manualmente cada página.

---

## Estructura del proyecto

```text
SMautofill/
├── manifest.json   # Configuración MV3, permisos mínimos y content script
├── content.js      # Captura/autocompletado en el DOM y barra flotante (Shadow DOM)
├── popup.html      # Interfaz bilingüe del popup de la extensión (EN / ES)
├── popup.js        # Gestión de plantillas, lista de valores, idioma y columnas
├── README.md       # Documentation (English)
└── README.es.md    # Documentación (Español)
```

---

## Cómo funciona por dentro

### 1. Alcance, idioma y almacenamiento por encuesta
- El *content script* (`content.js`) se activa únicamente en URLs que coinciden con:
  - `https://*.surveymonkey.com/r/*`
  - `https://*.surveymonkey.com/s/*`
- Cada encuesta se identifica por los primeros dos segmentos de su ruta (`getSurveyKey()`, por ejemplo `r/CODIGO_ENCUESTA`). Así podés mantener plantillas independientes para distintas encuestas sin que se mezclen.
- `manifest.json` usa `"incognito": "spanning"`, lo que permite compartir las plantillas, listas de valores y preferencias guardadas en `chrome.storage.local` entre tus pestañas normales y tus ventanas de incógnito (una vez habilitado el permiso en Chrome).
- La interfaz soporta **Inglés (`EN`)** y **Español (`ES`)**, tomando por defecto el idioma del navegador o pudiendo alternar en cualquier momento desde el encabezado del popup (actualizando tanto el popup como la barra flotante en tiempo real).
- Claves utilizadas en `chrome.storage.local`:
  - `sm_autofill_templates_v1`: campos capturados por encuesta y su asignación fija o variable (`variableCol`).
  - `sm_autofill_records_v1`: texto crudo de la lista de valores variables e índice activo (`index`).
  - `sm_autofill_ui_v1`: visibilidad de la barra flotante (`showFloatingBar`) e idioma elegido (`lang`).

### 2. Identificación resiliente de campos y soporte multipágina
En lugar de depender solo de atributos `id` dinámicos (que pueden variar entre sesiones o pestañas de incógnito), `buildInputDescriptors()` construye la clave de cada control combinando el texto normalizado de:
- La **pregunta** contenedora (`[data-question-id]`, `fieldset`, `.question-container`, `.question-fieldset`, etc.).
- La **fila** (en grillas o matrices `tr`, `.matrix-row`).
- La **etiqueta de la opción o subcampo** (`<label>`, `aria-label`, `placeholder`) y el `name` / índice como respaldo.

Además, al presionar **Capturar**, los campos detectados en la página actual se **fusionan** sobre la plantilla de esa encuesta en lugar de pisar páginas anteriores. Si un formulario tiene varias páginas, capturás una vez cada página al avanzar y después **Autocompletar** completa los campos visibles de la página actual.

### 3. Simulación de eventos compatibles con HTML clásico y React
Al autocompletar:
- **Campos de texto, números, fechas, `<textarea>` y `<select>` (`setNativeValue`):** usan el *setter* nativo de `HTMLInputElement` / `HTMLTextAreaElement` / `HTMLSelectElement` y disparan eventos `input`, `change` y `blur` con `bubbles: true` para que la validación del formulario registre los cambios. En `<select>` busca coincidencia tanto por `value` como por el texto visible normalizado de la `<option>`.
- **`radio` y `checkbox` (`setCheckedState`):** comparan el estado actual antes de actuar; si difiere, hacen clic sobre su `<label>` asociado (o directamente sobre el input) y aseguran el disparo de `input` y `change` si el control personalizado no actualizó en el primer clic.

### 4. Filtros de seguridad integrados
Antes de leer o completar cualquier elemento, `isExcludedElement()` descarta:
- Controles `hidden`, `submit`, `button`, `reset`, `file`, `image`, `disabled` o `readOnly`.
- Cualquier elemento o contenedor relacionado con verificación anti-bot (`captcha`, `turnstile`, `recaptcha`, `hcaptcha`, `g-recaptcha`, `[data-sitekey]`).
- Los elementos internos de la propia barra flotante (`#sm-autofill-host`), encapsulada en **Shadow DOM** para no interferir con los estilos ni scripts de la página.

---

## Instalación en Chrome (1 sola vez)

1. Cloná este repositorio o descargalo como ZIP y descomprimilo en cualquier carpeta de tu computadora:
   ```bash
   git clone https://github.com/gabrielgagz/SMautofill.git
   ```
2. Abrí Google Chrome y entrá en `chrome://extensions/`.
3. Activá el interruptor **Modo de desarrollador** (esquina superior derecha).
4. Hacé clic en **Cargar descomprimida** y seleccioná la carpeta `SMautofill` que clonaste o descomprimiste.
5. *(Opcional, recomendado si usás incógnito)* Hacé clic en **Detalles** dentro de la tarjeta **SurveyMonkey Autofill** y activá **Permitir en modo incógnito**.

---

## Guía de uso paso a paso

### Flujo básico (respuestas iguales para todos)
1. Abrí la encuesta en SurveyMonkey. Vas a ver una pequeña barra flotante abajo a la derecha con los botones **Autocompletar** y **Capturar**.
2. Completá **una sola vez** la página 1 con las respuestas habituales y hacé clic en **Capturar** (desde la barra flotante o desde el ícono de la extensión).
3. Si el formulario tiene más páginas, avanzá manualmente a la página 2, completala una vez y volvé a tocar **Capturar**. Repetí en cada página.
4. En las cargas siguientes, solo tocá **Autocompletar** en cada página, verificá los datos y avanzá/enviá manualmente.

### Flujo con lista de valores (campos variables + respuestas fijas)
Si además tenés 1, 2 o 3 datos que cambian en cada envío (por ejemplo un **nombre**, **código** o **categoría**):

1. Abrí el ícono de la extensión en la barra de Chrome.
2. En **2. Lista de valores variables (opcional)** pegá un registro por línea; si hay más de un dato por fila, separalos con punto y coma (`;`):
   ```text
   Registro A;Valor 1;Grupo 1
   Registro B;Valor 2;Grupo 2
   ```
3. Hacé clic en **Guardar**.
4. En **3. Campos guardados**, ubicá los campos de texto o desplegables (`<select>`) que correspondan a esos datos y cambiá su selector de **`Fijo`** a **`Col 1`**, **`Col 2`** o **`Col 3`**.
   > *Tip:* Si querés capturar un campo de texto para poder asignarle una columna variable, asegurate de haber escrito algún valor de prueba antes de tocar **Capturar** (los textos vacíos sin columna asignada se omiten en la captura).
5. En la barra flotante de la encuesta aparecerá el registro activo (`1/N · Registro A`) con flechas `◀` y `▶` para pasar al siguiente elemento antes o después de cada **Autocompletar**.

---

## Preguntas frecuentes y resolución de problemas

- **No aparece la barra flotante en la encuesta:**
  - Verificá que la URL sea `surveymonkey.com/r/...` o `surveymonkey.com/s/...`.
  - Si acabás de instalar o recargar la extensión, presioná `F5` en la pestaña de la encuesta.
  - Si la cerraste con `✕`, abrí el ícono de la extensión y tocá **Barra flotante** para volver a mostrarla.
- **En incógnito no funciona o no ve las plantillas:**
  - Confirmá en `chrome://extensions/` → **Detalles** que esté activado **Permitir en modo incógnito**.
- **Quiero empezar de cero con una encuesta:**
  - Abrí el popup de la extensión sobre esa encuesta y hacé clic en **Limpiar** (borra únicamente la plantilla de la encuesta activa, manteniendo tu lista de valores).
