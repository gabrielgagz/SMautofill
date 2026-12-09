🌐 **English** | [Español](README.es.md)

# SurveyMonkey Autofill

Local Google Chrome extension (**Manifest V3**) built to capture repetitive form answers on **SurveyMonkey** (`input`, `textarea`, `select`, `radio`, and `checkbox`) and autofill them on subsequent runs, including in **Incognito mode**, with a bilingual **English / Spanish** interface.

> **Responsible use & privacy:**
> - Runs **100% locally** inside your browser (`chrome.storage.local`); no survey answers, templates, or batch lists are ever sent to external servers.
> - **Never** clicks *Next* / *Submit* automatically and **never** interacts with CAPTCHAs, reCAPTCHA, hCaptcha, or Cloudflare Turnstile. You always review and submit each page manually.

---

## Project Structure

```text
SMautofill/
├── manifest.json   # MV3 configuration, minimal permissions, and content script
├── content.js      # DOM capture/autofill logic and Shadow DOM floating bar
├── popup.html      # Bilingual extension popup UI (EN / ES)
├── popup.js        # Template, batch values list, i18n, and column mapping logic
├── README.md       # Documentation (English)
└── README.es.md    # Documentación (Español)
```

---

## How It Works Under the Hood

### 1. Scope, Language & Per-Survey Storage
- The content script (`content.js`) only runs on URLs matching:
  - `https://*.surveymonkey.com/r/*`
  - `https://*.surveymonkey.com/s/*`
- Each survey is keyed by the first two segments of its pathname (`getSurveyKey()`, e.g. `r/SURVEY_CODE`), keeping templates for different surveys completely separate.
- `manifest.json` uses `"incognito": "spanning"`, so templates, batch lists, and UI preferences saved in `chrome.storage.local` are shared between normal and Incognito windows once allowed in Chrome.
- The UI supports **English (`EN`)** and **Spanish (`ES`)**, defaulting to your browser language or selectable at any time from the popup header (updating both the popup and the in-page floating bar in real time).
- Keys stored in `chrome.storage.local`:
  - `sm_autofill_templates_v1`: captured fields per survey and optional variable column assignments (`variableCol`).
  - `sm_autofill_records_v1`: raw batch values text and active row index (`index`).
  - `sm_autofill_ui_v1`: floating bar visibility (`showFloatingBar`) and selected UI language (`lang`).

### 2. Resilient Field Matching & Multi-Page Support
Rather than relying solely on dynamic DOM `id` attributes (which can vary across sessions or Incognito tabs), `buildInputDescriptors()` identifies each control using normalized text from:
- The enclosing **question** (`[data-question-id]`, `fieldset`, `.question-container`, `.question-fieldset`, etc.).
- The **matrix row** (`tr`, `.matrix-row`), when applicable.
- The **option or subfield label** (`<label>`, `aria-label`, `placeholder`), plus `name` / index fallback.

Clicking **Capture** merges fields from the active page into that survey's template instead of overwriting previous pages. On multi-page surveys, capture each page once as you navigate through it; **Autofill** then fills only the captured fields present on the current page.

### 3. Native + React-Compatible Event Dispatching
When filling fields:
- **Text inputs, numbers, dates, `<textarea>`, and `<select>` (`setNativeValue`):** use the native prototype `value` setter (`HTMLInputElement` / `HTMLTextAreaElement` / `HTMLSelectElement`) and dispatch bubbling `input`, `change`, and `blur` events so form validation registers updates properly. For `<select>`, it matches by `option.value` or normalized option label text.
- **`radio` and `checkbox` (`setCheckedState`):** compare the current checked state first; when different, click the associated `<label>` (or the input itself) and ensure `input` and `change` events fire for custom wrappers.

### 4. Built-In Safety Exclusions
Before reading or filling any element, `isExcludedElement()` skips:
- `hidden`, `submit`, `button`, `reset`, `file`, `image`, `disabled`, and `readOnly` controls.
- Any element or container associated with anti-bot challenges (`captcha`, `turnstile`, `recaptcha`, `hcaptcha`, `g-recaptcha`, `[data-sitekey]`).
- The extension's own floating toolbar (`#sm-autofill-host`), isolated inside a **Shadow DOM** root so page styles never collide with the widget.

---

## Installation in Chrome (One-Time Setup)

1. Clone this repository or download it as a ZIP and extract it to any folder on your computer:
   ```bash
   git clone https://github.com/gabrielgagz/SMautofill.git
   ```
2. Open Google Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the cloned/extracted `SMautofill` folder.
5. *(Recommended for Incognito)* Click **Details** on **SurveyMonkey Autofill** and turn on **Allow in Incognito**.

---

## Step-by-Step Usage

### Basic Workflow (Fixed Answers)
1. Open your SurveyMonkey survey. A compact floating bar will appear in the bottom-right corner with **Autofill** and **Capture**.
2. Fill out page 1 manually **once** with your standard answers and click **Capture** (from the floating bar or extension popup).
3. If the survey has multiple pages, advance manually to page 2, fill it out once, and click **Capture** again. Repeat for each page.
4. On subsequent runs, click **Autofill** on each page, review the pre-filled values, and advance/submit manually.

### Batch Values Workflow (Variable Fields + Fixed Answers)
If 1, 2, or 3 fields change on every submission (for example a **name**, **code**, or **category**):

1. Click the extension icon in Chrome's toolbar.
2. Under **2. Batch values list (optional)**, paste one entry per line; separate multiple columns per row with semicolons (`;`):
   ```text
   Entry A;Value 1;Group 1
   Entry B;Value 2;Group 2
   ```
3. Click **Save**.
4. Under **3. Saved fields**, locate any text or `<select>` field that should change per entry and switch its dropdown from **`Fixed`** to **`Col 1`**, **`Col 2`**, or **`Col 3`**.
   > *Tip:* Make sure a text field has a sample value typed in before clicking **Capture**, so it gets saved in the template and becomes available for column assignment.
5. The floating toolbar will display the active item (`1/N · Entry A`) with `◀` / `▶` arrows to step through your list before clicking **Autofill**.

---

## Troubleshooting

- **Floating bar does not appear:**
  - Confirm the URL matches `surveymonkey.com/r/...` or `surveymonkey.com/s/...`.
  - Refresh the survey tab (`F5`) right after loading or reloading the extension.
  - If you hid the bar with `✕`, open the extension popup and click **Floating bar** to show it again.
- **Not working or empty templates in Incognito:**
  - Verify **Allow in Incognito** is enabled under `chrome://extensions/` → **Details**.
- **Resetting a survey template:**
  - Open the extension popup while on that survey and click **Clear** (removes only the active survey's template while keeping your batch list).
