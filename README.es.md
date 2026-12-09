🌐 [English](README.md) | **Español**

# SurveyMonkey Autofill

Extensión local de Google Chrome (**Manifest V3**) diseñada para capturar respuestas repetitivas en formularios de **SurveyMonkey** (`input`, `textarea`, `select`, `radio` y `checkbox`) y autocompletarlas en cargas posteriores, incluso navegando en **modo incógnito**, con interfaz bilingüe **Español / Inglés** y soporte de **múltiples perfiles** para páginas condicionales o variables.

> **Uso responsable y privacidad:**
> - Funciona **100% de forma local** en tu navegador (`chrome.storage.local`); no envía respuestas, plantillas, perfiles ni listados a servidores externos.
> - **No** hace clic en *Siguiente* / *Enviar* automáticamente ni interactúa con CAPTCHAs, reCAPTCHA, hCaptcha o Cloudflare Turnstile. El usuario siempre revisa y envía manualmente cada página.

---

## Estructura del proyecto

```text
SMautofill/
├── manifest.json   # Configuración MV3, permisos mínimos y content script
├── shared.js       # Claves compartidas, diccionario i18n y fusión de perfiles
├── content.js      # Captura/autocompletado en el DOM y barra flotante (Shadow DOM)
├── popup.html      # Interfaz bilingüe del popup de la extensión (EN / ES)
├── popup.js        # Gestión de perfiles, lista de valores, idioma y columnas
├── README.md       # Documentation (English)
└── README.es.md    # Documentación (Español)
```

---

## Cómo funciona por dentro

### 1. Plantillas multi-perfil (`Base` + Variantes)
En muchos formularios largos hay páginas fijas compartidas (por ejemplo la **Página 1** y la **Página 3** son siempre iguales), mientras otra página (como la **Página 2**) cambia según un plan, categoría o condición:
- Cada encuesta arranca con un perfil **`Base (Compartido)`** pensado para guardar las páginas o campos comunes.
- Podés crear todos los **perfiles variantes** que necesites (ej. `Plan A`, `Plan B`, `Plan C`) y capturar en cada uno solo la página o los campos que cambian.
- Cuando elegís una variante y tocás **Autocompletar**:
  - Todo campo guardado dentro de ese perfil **sobrescribe** a `Base`.
  - Cualquier página o campo que no hayas redefinido en la variante **hereda automáticamente `Base`**.
  - Así podés dejar elegido el perfil variante durante todo el recorrido del formulario: las páginas fijas toman las respuestas de `Base` y la página condicional toma las del perfil activo, sin volver a capturar las páginas fijas en cada variante.
- Cuando una encuesta tiene más de un perfil, aparece además un selector de perfil directamente dentro de la **barra flotante**.

### 2. Alcance, idioma y almacenamiento por encuesta
- El *content script* (`content.js`) se activa únicamente en URLs que coinciden con:
  - `https://*.surveymonkey.com/r/*`
  - `https://*.surveymonkey.com/s/*`
- Cada encuesta se identifica por los primeros dos segmentos de su ruta (`getSurveyKey()`, por ejemplo `r/CODIGO_ENCUESTA`), manteniendo separados los perfiles y plantillas de cada formulario.
- `manifest.json` usa `"incognito": "spanning"`, lo que permite compartir plantillas, perfiles, listas de valores y preferencias guardadas en `chrome.storage.local` entre pestañas normales y de incógnito (una vez habilitado en Chrome).
- La interfaz soporta **Inglés (`EN`)** y **Español (`ES`)**, tomando por defecto el idioma del navegador o permitiendo cambiarlo desde el encabezado del popup (actualizando tanto el popup como la barra flotante en tiempo real).
- Claves utilizadas en `chrome.storage.local`:
  - `sm_autofill_templates_v1`: `activeProfile` por encuesta y diccionario `profiles` (`base` + variantes creadas).
  - `sm_autofill_records_v1`: texto crudo de la lista de valores variables e índice activo (`index`).
  - `sm_autofill_ui_v1`: visibilidad de la barra flotante (`showFloatingBar`) e idioma elegido (`lang`).

### 3. Identificación resiliente de campos
En lugar de depender solo de atributos `id` dinámicos (que pueden variar entre sesiones o pestañas de incógnito), `buildInputDescriptors()` construye la clave de cada control combinando el texto normalizado de:
- La **pregunta** contenedora (`[data-question-id]`, `fieldset`, `.question-container`, `.question-fieldset`, etc.).
- La **fila** (en grillas o matrices `tr`, `.matrix-row`).
- La **etiqueta de la opción o subcampo** (`<label>`, `aria-label`, `placeholder`) y el `name` / índice como respaldo.

Al presionar **Capturar**, los campos detectados en la página actual se **fusionan** dentro del perfil activo sin borrar las páginas ya capturadas.

### 4. Simulación de eventos compatibles con HTML clásico y React
- **Campos de texto, números, fechas, `<textarea>` y `<select>` (`setNativeValue`):** usan el *setter* nativo de `HTMLInputElement` / `HTMLTextAreaElement` / `HTMLSelectElement` y disparan eventos `input`, `change` y `blur` con `bubbles: true` para que la validación del formulario registre los cambios. En `<select>` busca coincidencia por `value` o texto visible normalizado.
- **`radio` y `checkbox` (`setCheckedState`):** comparan el estado actual antes de actuar; si difiere, hacen clic sobre su `<label>` asociado (o sobre el input) y aseguran `input` y `change` cuando hay wrappers personalizados.

### 5. Filtros de seguridad integrados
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

### A. Plantilla única (todas las páginas fijas)
1. Abrí la encuesta en SurveyMonkey. Abajo a la derecha vas a ver la barra flotante con **Autocompletar** y **Capturar**.
2. Con **`Base (Compartido)`** seleccionado, completá **una vez** cada página y apretá **Capturar** en cada una.
3. En las cargas siguientes, tocá **Autocompletar** en cada página, revisá los datos y avanzá/enviá manualmente.

### B. Páginas condicionales o variables (Flujo multi-perfil)
Ejemplo: la página 1 y la página 3 son siempre iguales, pero la página 2 cambia según un plan o categoría:
1. Con **`Base (Compartido)`** seleccionado, capturá solo las páginas fijas (**Página 1** y **Página 3**).
2. Abrí el popup de la extensión, tocá **`+ Perfil`**, escribí el nombre (ej. `Plan A`) y apretá **Crear**.
3. Entrá a la **Página 2** del `Plan A`, completala una vez y apretá **Capturar** (se guarda únicamente dentro de `Plan A`).
4. Repetí los pasos 2 y 3 para cada variante (`Plan B`, `Plan C`, etc.).
5. Desde entonces, seleccioná `Plan A` (o `Plan B`) desde la barra flotante o el popup y completá todo el formulario: las páginas 1 y 3 toman `Base` automáticamente y la página 2 toma el perfil elegido.

### C. Lista de valores variables (campos variables + respuestas fijas)
Si además tenés 1, 2 o 3 datos que cambian en cada envío (por ejemplo un **nombre**, **código** o **categoría**):
1. Abrí el ícono de la extensión y en **2. Lista de valores variables (opcional)** pegá un registro por línea; separá múltiples columnas con punto y coma (`;`):
   ```text
   Registro A;Valor 1;Grupo 1
   Registro B;Valor 2;Grupo 2
   ```
2. Hacé clic en **Guardar**.
3. En **3. Campos guardados**, ubicá los campos de texto o desplegables (`<select>`) que varían por registro y cambiá su selector de **`Fijo`** a **`Col 1`**, **`Col 2`** o **`Col 3`**.
   > *Tip:* Escribí algún valor de prueba en el campo de texto antes de tocar **Capturar** para que quede guardado y puedas asignarle una columna.
4. En la barra flotante usá las flechas `◀` y `▶` (`1/N · Registro A`) para pasar al siguiente elemento antes de tocar **Autocompletar**.

---

## Preguntas frecuentes y resolución de problemas

- **No aparece la barra flotante en la encuesta:**
  - Verificá que la URL sea `surveymonkey.com/r/...` o `surveymonkey.com/s/...`.
  - Si acabás de instalar o recargar la extensión, presioná `F5` en la pestaña de la encuesta.
  - Si la cerraste con `✕`, abrí el popup de la extensión y tocá **Barra flotante** para volver a mostrarla.
- **En incógnito no funciona o no ve las plantillas:**
  - Confirmá en `chrome://extensions/` → **Detalles** que esté activado **Permitir en modo incógnito**.
- **Quiero limpiar solo un perfil:**
  - Elegilo en el desplegable del popup y tocá **Limpiar perfil** (borra únicamente los campos de ese perfil sin afectar a los demás ni a tu lista de valores).
