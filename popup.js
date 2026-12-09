const {
  BASE_PROFILE_ID,
  STORAGE_KEYS,
  I18N,
  getLang,
  parseRecordRows,
  slugifyProfileId,
  extractSurveyKeyFromUrl,
  normalizeSurveyTemplate,
  getMergedFields
} = window.SMAutofillShared;

const surveyPathEl = document.getElementById('surveyPath');
const savedSurveyRowEl = document.getElementById('savedSurveyRow');
const savedSurveySelectEl = document.getElementById('savedSurveySelect');
const statusMsgEl = document.getElementById('statusMsg');
const profileSelectEl = document.getElementById('profileSelect');
const newProfileRowEl = document.getElementById('newProfileRow');
const newProfileNameEl = document.getElementById('newProfileName');
const btnDeleteProfileEl = document.getElementById('btnDeleteProfile');
const recordsInputEl = document.getElementById('recordsInput');
const recordCurrentEl = document.getElementById('recordCurrent');
const fieldsCountEl = document.getElementById('fieldsCount');
const fieldsListEl = document.getElementById('fieldsList');
const langEnBtn = document.getElementById('langEn');
const langEsBtn = document.getElementById('langEs');
const importFileInputEl = document.getElementById('importFileInput');

let activeTabId = null;
let liveSurveyKey = null;
let viewingSurveyKey = null;
let currentLang = getLang(null);
let recordsDebounceTimer = null;

function t() {
  return I18N[currentLang] || I18N.en;
}

function setStatus(text, type = '') {
  statusMsgEl.textContent = text;
  statusMsgEl.className = `status visible ${type}`.trim();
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

function getLatestProfileTimestamp(rawTpl) {
  if (!rawTpl) return 0;
  let best = Date.parse(rawTpl.updatedAt || '') || 0;
  if (rawTpl.profiles) {
    for (const p of Object.values(rawTpl.profiles)) {
      const ts = Date.parse(p?.updatedAt || '') || 0;
      if (ts > best) best = ts;
    }
  }
  return best;
}

function applyStaticTexts(hasSavedSurveys) {
  const dict = t();
  document.documentElement.lang = currentLang;
  langEnBtn.classList.toggle('active', currentLang === 'en');
  langEsBtn.classList.toggle('active', currentLang === 'es');

  if (liveSurveyKey) {
    surveyPathEl.textContent = dict.surveyPrefix(liveSurveyKey);
  } else {
    surveyPathEl.textContent = hasSavedSurveys ? dict.noSurveySubtitle : dict.noSavedSurveys;
  }

  document.getElementById('secTemplateTitle').textContent = dict.secTemplateTitle;
  newProfileNameEl.placeholder = dict.profilePlaceholder;
  document.getElementById('btnAddProfile').textContent = dict.btnAddProfile;
  document.getElementById('btnCreateProfile').textContent = dict.btnCreateProfile;
  document.getElementById('btnCancelProfile').textContent = dict.btnCancelProfile;
  btnDeleteProfileEl.title = dict.btnDeleteProfile;
  document.getElementById('btnCapture').textContent = dict.btnCapture;
  document.getElementById('btnFill').textContent = dict.btnFill;
  document.getElementById('templateHelper').innerHTML = dict.templateHelper;
  document.getElementById('secRecordsTitle').textContent = dict.secRecordsTitle;
  recordsInputEl.placeholder = dict.recordsPlaceholder;
  document.getElementById('btnSaveRecords').textContent = dict.btnSave;
  document.getElementById('secFieldsLabel').textContent = dict.secFieldsLabel;
  document.getElementById('btnToggleBar').textContent = dict.btnToggleBar;
  document.getElementById('btnClearTemplate').textContent = dict.btnClear;
  document.getElementById('btnExport').textContent = dict.btnExport;
  document.getElementById('btnImport').textContent = dict.btnImport;
}

async function renderState() {
  const data = await chrome.storage.local.get([
    STORAGE_KEYS.TEMPLATES,
    STORAGE_KEYS.RECORDS,
    STORAGE_KEYS.UI
  ]);

  const uiState = data[STORAGE_KEYS.UI] || {};
  currentLang = getLang(uiState);

  const templates = data[STORAGE_KEYS.TEMPLATES] || {};
  const savedKeys = Object.keys(templates).sort(
    (a, b) => getLatestProfileTimestamp(templates[b]) - getLatestProfileTimestamp(templates[a])
  );

  if (liveSurveyKey) {
    viewingSurveyKey = liveSurveyKey;
  } else if (!viewingSurveyKey || !templates[viewingSurveyKey]) {
    viewingSurveyKey = savedKeys[0] || null;
  }

  applyStaticTexts(savedKeys.length > 0);
  const dict = t();

  // Show saved survey selector whenever not on a SurveyMonkey tab and there are saved templates
  if (!liveSurveyKey && savedKeys.length > 0) {
    savedSurveyRowEl.classList.add('visible');
    savedSurveySelectEl.innerHTML = '';
    for (const key of savedKeys) {
      const tpl = templates[key];
      const label = tpl?.surveyTitle ? `${tpl.surveyTitle} (${key})` : key;
      const opt = document.createElement('option');
      opt.value = key;
      opt.textContent = `${dict.savedSurveyPrefix} ${label}`;
      savedSurveySelectEl.appendChild(opt);
    }
    savedSurveySelectEl.value = viewingSurveyKey;
  } else {
    savedSurveyRowEl.classList.remove('visible');
  }

  const recordsState = data[STORAGE_KEYS.RECORDS] || { raw: '', index: 0 };
  const rows = parseRecordRows(recordsState.raw);

  if (document.activeElement !== recordsInputEl) {
    recordsInputEl.value = recordsState.raw || '';
  }
  if (rows.length > 0) {
    const idx = Math.min(Math.max(recordsState.index || 0, 0), rows.length - 1);
    recordCurrentEl.textContent = dict.recordCounter(idx + 1, rows.length, rows[idx][0] || '');
  } else {
    recordCurrentEl.textContent = dict.noListLoaded;
  }

  const surveyKey = viewingSurveyKey || '_default';
  const surveyTpl = normalizeSurveyTemplate(templates[surveyKey], surveyKey, currentLang);
  const profiles = Object.values(surveyTpl.profiles);

  profileSelectEl.innerHTML = '';
  for (const prof of profiles) {
    const opt = document.createElement('option');
    opt.value = prof.id;
    opt.textContent = prof.name;
    profileSelectEl.appendChild(opt);
  }
  profileSelectEl.value = surveyTpl.activeProfile;
  profileSelectEl.disabled = !viewingSurveyKey;
  btnDeleteProfileEl.disabled = !viewingSurveyKey || surveyTpl.activeProfile === BASE_PROFILE_ID;

  const mergedFields = viewingSurveyKey ? getMergedFields(surveyTpl, surveyTpl.activeProfile) : {};
  const fields = Object.values(mergedFields);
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

    const lblRow = document.createElement('div');
    lblRow.className = 'field-label-row';

    const lbl = document.createElement('div');
    lbl.className = 'field-label';
    lbl.textContent = field.label || field.key;
    lbl.title = field.label || field.key;
    lblRow.appendChild(lbl);

    if (field._inherited) {
      const tag = document.createElement('span');
      tag.className = 'inherited-tag';
      tag.textContent = dict.inheritedTag;
      lblRow.appendChild(tag);
    }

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

    info.appendChild(lblRow);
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
        const latest = await chrome.storage.local.get(STORAGE_KEYS.TEMPLATES);
        const all = latest[STORAGE_KEYS.TEMPLATES] || {};
        const tpl = normalizeSurveyTemplate(all[viewingSurveyKey], viewingSurveyKey, currentLang);
        const ownerId = field._ownerProfile || tpl.activeProfile;
        if (tpl.profiles[ownerId]?.fields?.[field.key]) {
          tpl.profiles[ownerId].fields[field.key].variableCol = sel.value;
          all[viewingSurveyKey] = tpl;
          await chrome.storage.local.set({ [STORAGE_KEYS.TEMPLATES]: all });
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
  const data = await chrome.storage.local.get(STORAGE_KEYS.UI);
  const current = data[STORAGE_KEYS.UI] || { showFloatingBar: true };
  await chrome.storage.local.set({
    [STORAGE_KEYS.UI]: { ...current, lang }
  });
  await renderState();
}

langEnBtn.addEventListener('click', () => setLanguage('en'));
langEsBtn.addEventListener('click', () => setLanguage('es'));

savedSurveySelectEl.addEventListener('change', async () => {
  viewingSurveyKey = savedSurveySelectEl.value || null;
  await renderState();
});

profileSelectEl.addEventListener('change', async () => {
  if (!viewingSurveyKey) return;
  const data = await chrome.storage.local.get(STORAGE_KEYS.TEMPLATES);
  const templates = data[STORAGE_KEYS.TEMPLATES] || {};
  const tpl = normalizeSurveyTemplate(templates[viewingSurveyKey], viewingSurveyKey, currentLang);
  if (tpl.profiles[profileSelectEl.value]) {
    tpl.activeProfile = profileSelectEl.value;
    templates[viewingSurveyKey] = tpl;
    await chrome.storage.local.set({ [STORAGE_KEYS.TEMPLATES]: templates });
    await renderState();
  }
});

document.getElementById('btnAddProfile').addEventListener('click', () => {
  newProfileRowEl.classList.add('visible');
  newProfileNameEl.value = '';
  newProfileNameEl.focus();
});

document.getElementById('btnCancelProfile').addEventListener('click', () => {
  newProfileRowEl.classList.remove('visible');
});

async function createProfile() {
  if (!viewingSurveyKey) {
    setStatus(t().openSurveyFirst, 'err');
    return;
  }
  const name = newProfileNameEl.value.trim();
  if (!name) {
    setStatus(t().profileNameRequired, 'err');
    return;
  }

  const data = await chrome.storage.local.get(STORAGE_KEYS.TEMPLATES);
  const templates = data[STORAGE_KEYS.TEMPLATES] || {};
  const tpl = normalizeSurveyTemplate(templates[viewingSurveyKey], viewingSurveyKey, currentLang);

  let id = slugifyProfileId(name);
  if (id === BASE_PROFILE_ID || tpl.profiles[id]) {
    id = `${id}_${Date.now().toString(36)}`;
  }

  tpl.profiles[id] = {
    id,
    name,
    updatedAt: new Date().toISOString(),
    fields: {}
  };
  tpl.activeProfile = id;
  templates[viewingSurveyKey] = tpl;

  await chrome.storage.local.set({ [STORAGE_KEYS.TEMPLATES]: templates });
  newProfileRowEl.classList.remove('visible');
  setStatus(t().profileCreated(name), 'ok');
  await renderState();
}

document.getElementById('btnCreateProfile').addEventListener('click', createProfile);
newProfileNameEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    createProfile();
  }
});

btnDeleteProfileEl.addEventListener('click', async () => {
  if (!viewingSurveyKey) return;
  const data = await chrome.storage.local.get(STORAGE_KEYS.TEMPLATES);
  const templates = data[STORAGE_KEYS.TEMPLATES] || {};
  const tpl = normalizeSurveyTemplate(templates[viewingSurveyKey], viewingSurveyKey, currentLang);
  const activeId = tpl.activeProfile;
  if (activeId === BASE_PROFILE_ID || !tpl.profiles[activeId]) return;

  const deletedName = tpl.profiles[activeId].name;
  delete tpl.profiles[activeId];
  tpl.activeProfile = BASE_PROFILE_ID;
  templates[viewingSurveyKey] = tpl;

  await chrome.storage.local.set({ [STORAGE_KEYS.TEMPLATES]: templates });
  setStatus(t().profileDeleted(deletedName), 'ok');
  await renderState();
});

document.getElementById('btnCapture').addEventListener('click', async () => {
  const res = await sendToTab({ type: 'SM_CAPTURE' });
  if (res?.ok) {
    setStatus(t().capturedOk(res.capturedCount, res.profileName, res.totalFields), 'ok');
    await renderState();
  }
});

document.getElementById('btnFill').addEventListener('click', async () => {
  const res = await sendToTab({ type: 'SM_FILL' });
  if (res) {
    setStatus(res.message, res.ok ? 'ok' : 'err');
  }
});

async function persistRecords(showToast = false) {
  const raw = recordsInputEl.value;
  const latest = await chrome.storage.local.get(STORAGE_KEYS.RECORDS);
  const prevIndex = latest[STORAGE_KEYS.RECORDS]?.index || 0;
  const rows = parseRecordRows(raw);
  const clampedIdx = rows.length > 0 ? Math.min(prevIndex, rows.length - 1) : 0;

  await chrome.storage.local.set({
    [STORAGE_KEYS.RECORDS]: { raw, index: clampedIdx }
  });
  if (showToast) {
    setStatus(t().recordsSaved, 'ok');
  }
  await renderState();
}

recordsInputEl.addEventListener('input', () => {
  clearTimeout(recordsDebounceTimer);
  recordsDebounceTimer = setTimeout(() => persistRecords(false), 300);
});

recordsInputEl.addEventListener('blur', () => {
  clearTimeout(recordsDebounceTimer);
  persistRecords(false);
});

document.getElementById('btnSaveRecords').addEventListener('click', () => {
  clearTimeout(recordsDebounceTimer);
  persistRecords(true);
});

const stepRecord = async (delta) => {
  const data = await chrome.storage.local.get(STORAGE_KEYS.RECORDS);
  const state = data[STORAGE_KEYS.RECORDS] || { raw: '', index: 0 };
  const rows = parseRecordRows(state.raw);
  if (rows.length === 0) return;
  const nextIdx = (state.index + delta + rows.length) % rows.length;
  await chrome.storage.local.set({
    [STORAGE_KEYS.RECORDS]: { ...state, index: nextIdx }
  });
  await renderState();
};

document.getElementById('btnPrevRecord').addEventListener('click', () => stepRecord(-1));
document.getElementById('btnNextRecord').addEventListener('click', () => stepRecord(1));

document.getElementById('btnToggleBar').addEventListener('click', async () => {
  const data = await chrome.storage.local.get(STORAGE_KEYS.UI);
  const current = data[STORAGE_KEYS.UI] || { showFloatingBar: true };
  const nextVal = current.showFloatingBar === false;
  await chrome.storage.local.set({
    [STORAGE_KEYS.UI]: { ...current, showFloatingBar: nextVal }
  });
  setStatus(nextVal ? t().barOn : t().barOff, 'ok');
});

document.getElementById('btnClearTemplate').addEventListener('click', async () => {
  if (!viewingSurveyKey) return;
  const data = await chrome.storage.local.get(STORAGE_KEYS.TEMPLATES);
  const templates = data[STORAGE_KEYS.TEMPLATES] || {};
  const tpl = normalizeSurveyTemplate(templates[viewingSurveyKey], viewingSurveyKey, currentLang);
  const activeId = tpl.activeProfile;
  const name = tpl.profiles[activeId]?.name || t().baseProfileName;
  tpl.profiles[activeId].fields = {};
  templates[viewingSurveyKey] = tpl;
  await chrome.storage.local.set({ [STORAGE_KEYS.TEMPLATES]: templates });
  setStatus(t().templateCleared(name), 'ok');
  await renderState();
});

document.getElementById('btnExport').addEventListener('click', async () => {
  const data = await chrome.storage.local.get([
    STORAGE_KEYS.TEMPLATES,
    STORAGE_KEYS.RECORDS
  ]);
  const backup = {
    version: 1,
    exportedAt: new Date().toISOString(),
    templates: data[STORAGE_KEYS.TEMPLATES] || {},
    records: data[STORAGE_KEYS.RECORDS] || { raw: '', index: 0 }
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'surveymonkey-autofill-backup.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  setStatus(t().exportedOk, 'ok');
});

document.getElementById('btnImport').addEventListener('click', () => {
  importFileInputEl.value = '';
  importFileInputEl.click();
});

importFileInputEl.addEventListener('change', async () => {
  const file = importFileInputEl.files?.[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!parsed || typeof parsed.templates !== 'object') {
      setStatus(t().invalidJson, 'err');
      return;
    }
    const existing = await chrome.storage.local.get([STORAGE_KEYS.TEMPLATES, STORAGE_KEYS.RECORDS]);
    const mergedTemplates = {
      ...(existing[STORAGE_KEYS.TEMPLATES] || {}),
      ...parsed.templates
    };
    const nextStorage = { [STORAGE_KEYS.TEMPLATES]: mergedTemplates };
    if (parsed.records && typeof parsed.records.raw === 'string') {
      nextStorage[STORAGE_KEYS.RECORDS] = parsed.records;
    }
    await chrome.storage.local.set(nextStorage);
    setStatus(t().importedOk(Object.keys(parsed.templates).length), 'ok');
    await renderState();
  } catch {
    setStatus(t().invalidJson, 'err');
  }
});

(async () => {
  const tab = await getActiveSurveyTab();
  if (tab) {
    activeTabId = tab.id;
    const info = await sendToTab({ type: 'SM_GET_INFO' });
    if (info?.ok && info.surveyKey) {
      liveSurveyKey = info.surveyKey;
    } else {
      liveSurveyKey = extractSurveyKeyFromUrl(tab.url);
    }
  }
  await renderState();
})();
