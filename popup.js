const STORAGE_KEY_TEMPLATES = 'sm_autofill_templates_v1';
const STORAGE_KEY_RECORDS = 'sm_autofill_records_v1';
const STORAGE_KEY_UI = 'sm_autofill_ui_v1';

const I18N = {
  en: {
    noSurveySubtitle: 'Open a surveymonkey.com form to capture or fill',
    surveyPrefix: (key) => `Survey: ${key}`,
    openSurveyFirst: 'Open a SurveyMonkey form first.',
    reloadTab: 'Reload the survey tab to activate the extension.',
    secTemplateTitle: '1. Current page template',
    btnCapture: 'Capture answers',
    btnFill: 'Autofill',
    templateHelper: 'Fill out the page manually once and click <strong>Capture answers</strong>. On subsequent entries click <strong>Autofill</strong> and review before advancing or submitting.',
    secRecordsTitle: '2. Batch values list (optional)',
    recordsPlaceholder: 'One entry per line. Separate multiple values per row with semicolons (;). E.g.:\nEntry A;Value 1\nEntry B;Value 2',
    btnSave: 'Save',
    noListLoaded: 'No list loaded',
    recordCounter: (idx, total, label) => `Item ${idx}/${total}: ${label}`,
    secFieldsLabel: '3. Saved fields',
    btnToggleBar: 'Floating bar',
    btnClear: 'Clear',
    noFieldsYet: 'No captured fields for this survey yet.',
    checkedText: (opt) => `☑ ${opt || 'Checked'}`,
    uncheckedText: '☐ Unchecked',
    colValueText: (col) => `[List column ${col}]`,
    optFixed: 'Fixed',
    optCol: (n) => `Col ${n}`,
    capturedOk: (n, total) => `Saved ${n} field(s) on this page (total: ${total}).`,
    recordsSaved: 'Values list saved.',
    barOn: 'Floating bar enabled.',
    barOff: 'Floating bar hidden.',
    templateCleared: 'Template cleared for this survey.'
  },
  es: {
    noSurveySubtitle: 'Abrí surveymonkey.com para capturar o llenar',
    surveyPrefix: (key) => `Encuesta: ${key}`,
    openSurveyFirst: 'Abrí una encuesta de SurveyMonkey primero.',
    reloadTab: 'Recargá la pestaña de la encuesta para activar la extensión.',
    secTemplateTitle: '1. Plantilla de la página actual',
    btnCapture: 'Capturar respuestas',
    btnFill: 'Autocompletar',
    templateHelper: 'Completá una vez la página manualmente y tocá <strong>Capturar respuestas</strong>. En los envíos siguientes usá <strong>Autocompletar</strong> y revisá antes de avanzar o enviar.',
    secRecordsTitle: '2. Lista de valores variables (opcional)',
    recordsPlaceholder: 'Un registro por línea. Si hay más de un dato por fila, separalos con punto y coma (;). Ej:\nRegistro A;Valor 1\nRegistro B;Valor 2',
    btnSave: 'Guardar',
    noListLoaded: 'Sin lista cargada',
    recordCounter: (idx, total, label) => `Registro ${idx}/${total}: ${label}`,
    secFieldsLabel: '3. Campos guardados',
    btnToggleBar: 'Barra flotante',
    btnClear: 'Limpiar',
    noFieldsYet: 'Todavía no capturaste campos para esta encuesta.',
    checkedText: (opt) => `☑ ${opt || 'Marcado'}`,
    uncheckedText: '☐ Sin marcar',
    colValueText: (col) => `[Columna ${col} de lista]`,
    optFixed: 'Fijo',
    optCol: (n) => `Col ${n}`,
    capturedOk: (n, total) => `Guardados ${n} campo(s) de esta página (total acumulado: ${total}).`,
    recordsSaved: 'Lista de valores guardada.',
    barOn: 'Barra flotante activada.',
    barOff: 'Barra flotante oculta.',
    templateCleared: 'Plantilla eliminada para esta encuesta.'
  }
};

const surveyPathEl = document.getElementById('surveyPath');
const statusMsgEl = document.getElementById('statusMsg');
const recordsInputEl = document.getElementById('recordsInput');
const recordCurrentEl = document.getElementById('recordCurrent');
const fieldsCountEl = document.getElementById('fieldsCount');
const fieldsListEl = document.getElementById('fieldsList');
const langEnBtn = document.getElementById('langEn');
const langEsBtn = document.getElementById('langEs');

let activeTabId = null;
let currentSurveyKey = null;
let currentLang = navigator.language?.toLowerCase().startsWith('es') ? 'es' : 'en';

function t() {
  return I18N[currentLang] || I18N.en;
}

function setStatus(text, type = '') {
  statusMsgEl.textContent = text;
  statusMsgEl.className = `status visible ${type}`.trim();
}

function parseRecordRows(raw) {
  return String(raw || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split(';').map((col) => col.trim()));
}

async function getActiveSurveyTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab.url || !tab.url.includes('surveymonkey.com')) {
    return null;
  }
  return tab;
}

async function sendToTab(payload) {
  if (!activeTabId) {
    setStatus(t().openSurveyFirst, 'err');
    return null;
  }
  try {
    return await chrome.tabs.sendMessage(activeTabId, payload);
  } catch {
    setStatus(t().reloadTab, 'err');
    return null;
  }
}

function applyStaticTexts() {
  const dict = t();
  document.documentElement.lang = currentLang;
  langEnBtn.classList.toggle('active', currentLang === 'en');
  langEsBtn.classList.toggle('active', currentLang === 'es');

  surveyPathEl.textContent = currentSurveyKey
    ? dict.surveyPrefix(currentSurveyKey)
    : dict.noSurveySubtitle;

  document.getElementById('secTemplateTitle').textContent = dict.secTemplateTitle;
  document.getElementById('btnCapture').textContent = dict.btnCapture;
  document.getElementById('btnFill').textContent = dict.btnFill;
  document.getElementById('templateHelper').innerHTML = dict.templateHelper;
  document.getElementById('secRecordsTitle').textContent = dict.secRecordsTitle;
  recordsInputEl.placeholder = dict.recordsPlaceholder;
  document.getElementById('btnSaveRecords').textContent = dict.btnSave;
  document.getElementById('secFieldsLabel').textContent = dict.secFieldsLabel;
  document.getElementById('btnToggleBar').textContent = dict.btnToggleBar;
  document.getElementById('btnClearTemplate').textContent = dict.btnClear;
}

async function renderState() {
  const data = await chrome.storage.local.get([
    STORAGE_KEY_TEMPLATES,
    STORAGE_KEY_RECORDS,
    STORAGE_KEY_UI
  ]);

  const uiState = data[STORAGE_KEY_UI] || {};
  if (uiState.lang === 'en' || uiState.lang === 'es') {
    currentLang = uiState.lang;
  }
  applyStaticTexts();

  const dict = t();
  const templates = data[STORAGE_KEY_TEMPLATES] || {};
  const recordsState = data[STORAGE_KEY_RECORDS] || { raw: '', index: 0 };
  const rows = parseRecordRows(recordsState.raw);

  recordsInputEl.value = recordsState.raw || '';
  if (rows.length > 0) {
    const idx = Math.min(Math.max(recordsState.index || 0, 0), rows.length - 1);
    recordCurrentEl.textContent = dict.recordCounter(idx + 1, rows.length, rows[idx][0] || '');
  } else {
    recordCurrentEl.textContent = dict.noListLoaded;
  }

  const tpl = currentSurveyKey ? templates[currentSurveyKey] : null;
  const fields = tpl?.fields ? Object.values(tpl.fields) : [];
  fieldsCountEl.textContent = String(fields.length);

  if (fields.length === 0) {
    fieldsListEl.innerHTML = `<div class="helper" style="margin:0;">${dict.noFieldsYet}</div>`;
    return;
  }

  fieldsListEl.innerHTML = '';
  for (const field of fields) {
    const item = document.createElement('div');
    item.className = 'field-item';

    const info = document.createElement('div');
    info.className = 'field-info';

    const lbl = document.createElement('div');
    lbl.className = 'field-label';
    lbl.textContent = field.label || field.key;
    lbl.title = field.label || field.key;

    const val = document.createElement('div');
    val.className = 'field-val';
    if (field.kind === 'checkbox') {
      val.textContent = field.checked ? dict.checkedText(field.optionLabel) : dict.uncheckedText;
    } else if (field.kind === 'radio') {
      val.textContent = `◉ ${field.optionLabel || field.value}`;
    } else if (field.kind === 'select') {
      val.textContent = `▾ ${field.selectedText || field.value}`;
    } else {
      val.textContent = field.variableCol ? dict.colValueText(field.variableCol) : `"${field.value}"`;
    }

    info.appendChild(lbl);
    info.appendChild(val);
    item.appendChild(info);

    if (field.kind === 'text' || field.kind === 'select') {
      const sel = document.createElement('select');
      sel.className = 'var-select';
      sel.innerHTML = `
        <option value="">${dict.optFixed}</option>
        <option value="1">${dict.optCol(1)}</option>
        <option value="2">${dict.optCol(2)}</option>
        <option value="3">${dict.optCol(3)}</option>
      `;
      sel.value = field.variableCol || '';
      sel.addEventListener('change', async () => {
        const latest = await chrome.storage.local.get(STORAGE_KEY_TEMPLATES);
        const all = latest[STORAGE_KEY_TEMPLATES] || {};
        if (all[currentSurveyKey]?.fields?.[field.key]) {
          all[currentSurveyKey].fields[field.key].variableCol = sel.value;
          await chrome.storage.local.set({ [STORAGE_KEY_TEMPLATES]: all });
          renderState();
        }
      });
      item.appendChild(sel);
    }

    fieldsListEl.appendChild(item);
  }
}

async function setLanguage(lang) {
  currentLang = lang;
  const data = await chrome.storage.local.get(STORAGE_KEY_UI);
  const current = data[STORAGE_KEY_UI] || { showFloatingBar: true };
  await chrome.storage.local.set({
    [STORAGE_KEY_UI]: { ...current, lang }
  });
  await renderState();
}

langEnBtn.addEventListener('click', () => setLanguage('en'));
langEsBtn.addEventListener('click', () => setLanguage('es'));

document.getElementById('btnCapture').addEventListener('click', async () => {
  const res = await sendToTab({ type: 'SM_CAPTURE' });
  if (res?.ok) {
    setStatus(t().capturedOk(res.capturedCount, res.totalFields), 'ok');
    await renderState();
  }
});

document.getElementById('btnFill').addEventListener('click', async () => {
  const res = await sendToTab({ type: 'SM_FILL' });
  if (res) {
    setStatus(res.message, res.ok ? 'ok' : 'err');
  }
});

document.getElementById('btnSaveRecords').addEventListener('click', async () => {
  const raw = recordsInputEl.value;
  await chrome.storage.local.set({
    [STORAGE_KEY_RECORDS]: { raw, index: 0 }
  });
  setStatus(t().recordsSaved, 'ok');
  await renderState();
});

const stepRecord = async (delta) => {
  const data = await chrome.storage.local.get(STORAGE_KEY_RECORDS);
  const state = data[STORAGE_KEY_RECORDS] || { raw: '', index: 0 };
  const rows = parseRecordRows(state.raw);
  if (rows.length === 0) return;
  const nextIdx = (state.index + delta + rows.length) % rows.length;
  await chrome.storage.local.set({
    [STORAGE_KEY_RECORDS]: { ...state, index: nextIdx }
  });
  await renderState();
};

document.getElementById('btnPrevRecord').addEventListener('click', () => stepRecord(-1));
document.getElementById('btnNextRecord').addEventListener('click', () => stepRecord(1));

document.getElementById('btnToggleBar').addEventListener('click', async () => {
  const data = await chrome.storage.local.get(STORAGE_KEY_UI);
  const current = data[STORAGE_KEY_UI] || { showFloatingBar: true };
  const nextVal = current.showFloatingBar === false;
  await chrome.storage.local.set({
    [STORAGE_KEY_UI]: { ...current, showFloatingBar: nextVal }
  });
  setStatus(nextVal ? t().barOn : t().barOff, 'ok');
});

document.getElementById('btnClearTemplate').addEventListener('click', async () => {
  if (!currentSurveyKey) return;
  const data = await chrome.storage.local.get(STORAGE_KEY_TEMPLATES);
  const templates = data[STORAGE_KEY_TEMPLATES] || {};
  delete templates[currentSurveyKey];
  await chrome.storage.local.set({ [STORAGE_KEY_TEMPLATES]: templates });
  setStatus(t().templateCleared, 'ok');
  await renderState();
});

(async () => {
  const tab = await getActiveSurveyTab();
  if (tab) {
    activeTabId = tab.id;
    const info = await sendToTab({ type: 'SM_GET_INFO' });
    if (info?.ok) {
      currentSurveyKey = info.surveyKey;
    } else {
      currentSurveyKey = new URL(tab.url).pathname.split('/').filter(Boolean).slice(0, 2).join('/');
    }
  }
  await renderState();
})();
