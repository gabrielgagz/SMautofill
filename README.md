🌐 **English** | [Español](README.es.md)

# SurveyMonkey Autofill

Local Google Chrome extension (**Manifest V3**) built to capture repetitive form answers on **SurveyMonkey** (`input`, `textarea`, `select`, `radio`, and `checkbox`) and autofill them on subsequent runs, including in **Incognito mode**, with a bilingual **English / Spanish** interface and **multi-profile templates** for branching or conditional pages.

> **Responsible use & privacy:**
> - Runs **100% locally** inside your browser (`chrome.storage.local`); no survey answers, templates, profiles, or batch lists are ever sent to external servers.
> - **Never** clicks *Next* / *Submit* automatically and **never** interacts with CAPTCHAs, reCAPTCHA, hCaptcha, or Cloudflare Turnstile. You always review and submit each page manually.

---

## Project Structure

```text
SMautofill/
├── manifest.json   # MV3 configuration, minimal permissions, and content script
├── shared.js       # Shared storage keys, i18n dictionary, and profile merging logic
├── content.js      # DOM capture/autofill logic and Shadow DOM floating bar
├── popup.html      # Bilingual extension popup UI (EN / ES)
├── popup.js        # Profile management, batch list, i18n, and column mapping
├── README.md       # Documentation (English)
└── README.es.md    # Documentación (Español)
```

---

## How It Works Under the Hood

### 1. Multi-Profile Templates (`Base` + Variants) for Any Survey Length
Whether a SurveyMonkey form has 1 page or 20 pages, some sections often stay identical across submissions while other pages or specific questions vary depending on a category, track, branch, or scenario:
- Every survey (`r/...` or `s/...`, isolated automatically per URL) starts with a **`Base (Shared)`** profile where you capture shared pages or common fields.
- You can create any number of named **variant profiles** (e.g. `Variant A`, `Variant B`, `Category X`) and capture only the page(s) or fields that differ for each one.
- When you select a variant profile and click **Autofill**:
  - Any field captured inside that variant profile **overrides** `Base`.
  - Any page or question not overridden in the variant **automatically falls back to `Base`**.
  - This means you keep the variant profile selected across as many pages as your survey has—shared pages fill from `Base` and branching/conditional pages fill with the variant's answers.
- When multiple profiles exist for a survey, a profile dropdown also appears directly inside the **floating bar** on the page.

### 2. Scope, Language & Per-Survey Storage
- The content script (`content.js`) only runs on URLs matching:
  - `https://*.surveymonkey.com/r/*`
  - `https://*.surveymonkey.com/s/*`
- Each survey is keyed cleanly from its URL (`r/SURVEY_CODE` or `s/SURVEY_CODE`), preserving the same key across multi-page redirects (e.g. `/r/?sm=...`) via canonical metadata, `sessionStorage`, referrer, and survey title matching.
- `manifest.json` uses `"incognito": "spanning"`, allowing templates, profiles, batch lists, and UI preferences in `chrome.storage.local` to be shared across normal and Incognito windows once allowed in Chrome.
- The extension UI supports **English (`EN`)** and **Spanish (`ES`)**, defaulting to your browser language or selectable from the popup header (updating both the popup and the floating bar immediately).
- You can **Export / Import JSON** backups directly from the popup to keep your templates, profiles, and batch lists across browsers or devices, and view/manage any saved survey even when no SurveyMonkey tab is open.
- Keys stored in `chrome.storage.local`:
  - `sm_autofill_templates_v1`: per-survey `activeProfile` and `profiles` map (`base` + user-created variants).
  - `sm_autofill_records_v1`: raw batch values text and active row index (`index`).
  - `sm_autofill_ui_v1`: floating bar visibility (`showFloatingBar`) and selected UI language (`lang`).

### 3. Resilient Field Matching
Rather than relying solely on dynamic DOM `id` attributes (which may vary across sessions or Incognito tabs), `buildInputDescriptors()` builds each field key from normalized text of:
- The enclosing **question** (`[data-question-id]`, `fieldset`, `.question-container`, `.question-fieldset`, etc.).
- The **matrix row** (`tr`, `.matrix-row`), when applicable.
- The **option or subfield label** (`<label>`, `aria-label`, `placeholder`), plus `name` / index fallback.

Clicking **Capture** merges fields detected on the active page into the active profile without erasing other pages. During **Autofill**, a second quick pass also catches same-page conditional questions or *"Other (please specify)"* inputs that appear dynamically after selecting an option.

### 4. Native + React-Compatible Event Dispatching
- **Text inputs, numbers, dates, `<textarea>`, and `<select>` (`setNativeValue`):** use the native prototype `value` setter (`HTMLInputElement` / `HTMLTextAreaElement` / `HTMLSelectElement`) and dispatch bubbling `input`, `change`, and `blur` events so form validation registers updates properly. `<select>` controls match by `option.value` or normalized option label text.
- **`radio` and `checkbox` (`setCheckedState`):** compare the current checked state first; when different, click the associated `<label>` (or the input itself) and dispatch `input` and `change` events when custom wrappers are used.

### 5. Built-In Safety Exclusions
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

### A. Single Template (All Pages Fixed)
1. Open your SurveyMonkey survey. A compact floating bar appears in the bottom-right corner with **Autofill** and **Capture**.
2. Fill out each page manually **once** with **`Base (Shared)`** selected and click **Capture** on each page.
3. On subsequent runs, click **Autofill** on every page, review the pre-filled values, and advance/submit manually.

### B. Conditional / Branching Pages (Multi-Profile Workflow)
Works with surveys of any page count whenever some pages stay the same and others change by case:
1. Keep **`Base (Shared)`** selected and capture only the **shared pages or fields** as you go through them once.
2. Open the extension popup, click **`+ Profile`**, enter a name (e.g. `Variant A`), and click **Create**.
3. On any page whose answers differ for `Variant A`, fill out those answers once and click **Capture** (fields are stored only in `Variant A`).
4. Repeat steps 2–3 for as many variants as you need (`Variant B`, `Variant C`, etc.).
5. For future submissions, pick a profile once—either in the popup or directly in the floating bar—and click **Autofill** on every page: shared pages pull from `Base`, while customized pages/fields pull from the active profile.

### C. Batch Values List (Variable Fields + Fixed Answers)
If 1, 2, or 3 fields change on every submission (such as a **name**, **code**, or **category**):
1. Open the extension popup and under **2. Batch values list (optional)** paste one entry per line; separate multiple columns with semicolons (`;`):
   ```text
   Entry A;Value 1;Group 1
   Entry B;Value 2;Group 2
   ```
2. Click **Save**.
3. Under **3. Active fields**, locate any text or `<select>` field that should vary per row and switch its dropdown from **`Fixed`** to **`Col 1`**, **`Col 2`**, or **`Col 3`**.
   > *Tip:* Type a sample value into a text field before clicking **Capture** so the field is stored and becomes available for column assignment.
4. Use the `◀` / `▶` arrows on the floating bar (`1/N · Entry A`) to advance to the next item before clicking **Autofill**.

---

## Troubleshooting

- **Floating bar does not appear:**
  - Confirm the URL matches `surveymonkey.com/r/...` or `surveymonkey.com/s/...`.
  - Refresh the survey tab (`F5`) right after loading or reloading the extension.
  - If you hid the bar with `✕`, open the extension popup and click **Floating bar** to show it again.
- **Not working or empty templates in Incognito:**
  - Verify **Allow in Incognito** is enabled under `chrome://extensions/` → **Details**.
- **Resetting a profile:**
  - Select the profile in the popup and click **Clear profile** (clears fields only in that profile while keeping other profiles and your batch list).
