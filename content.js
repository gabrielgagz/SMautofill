(() => {
  const {
    BASE_PROFILE_ID,
    STORAGE_KEYS,
    I18N,
    getLang,
    parseRecordRows,
    extractSurveyKeyFromUrl,
    cleanSurveyTitle,
    normalizeSurveyTemplate,
    getMergedFields
  } = window.SMAutofillShared;

  const BAR_HOST_ID = 'sm-autofill-host';
  const SESSION_SURVEY_KEY = 'sm_autofill_active_survey_key';

  const normalize = (str) =>
    String(str || '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

  function resolveSurveyKey(templatesMap = {}) {
    const direct = extractSurveyKeyFromUrl(location.href);
    if (direct) {
      try {
        sessionStorage.setItem(SESSION_SURVEY_KEY, direct);
      } catch {
        // ignore sessionStorage restriction
      }
      return direct;
    }

    const metaUrl =
      document.querySelector('link[rel="canonical"]')?.href ||
      document.querySelector('meta[property="og:url"]')?.content ||
      '';
    const fromMeta = extractSurveyKeyFromUrl(metaUrl);
    if (fromMeta) {
      try {
        sessionStorage.setItem(SESSION_SURVEY_KEY, fromMeta);
      } catch {
        // ignore
      }
      return fromMeta;
    }

    try {
      const fromSession = sessionStorage.getItem(SESSION_SURVEY_KEY);
      if (fromSession) return fromSession;
    } catch {
      // ignore
    }

    const fromReferrer = extractSurveyKeyFromUrl(document.referrer);
    if (fromReferrer) {
      try {
        sessionStorage.setItem(SESSION_SURVEY_KEY, fromReferrer);
      } catch {
        // ignore
      }
      return fromReferrer;
    }

    const pageTitle = cleanSurveyTitle(document.title);
    if (pageTitle) {
      const matched = Object.values(templatesMap).find(
        (tpl) => tpl?.surveyKey && cleanSurveyTitle(tpl.surveyTitle) === pageTitle
      );
      if (matched?.surveyKey) return matched.surveyKey;
    }

    const parts = location.pathname.split('/').filter(Boolean);
    return parts.slice(0, 2).join('/') || location.pathname || 'surveymonkey';
  }

  function isExcludedElement(el) {
    if (!el || el.disabled || el.readOnly) return true;
    if (el.closest(`#${BAR_HOST_ID}`)) return true;

    const type = (el.type || '').toLowerCase();
    if (['hidden', 'submit', 'button', 'reset', 'file', 'image'].includes(type)) {
      return true;
    }

    const nameAndId = `${el.name || ''} ${el.id || ''} ${el.className || ''}`.toLowerCase();
    if (/(captcha|turnstile|recaptcha|hcaptcha|g-recaptcha)/.test(nameAndId)) {
      return true;
    }
    if (el.closest('[id*="captcha" i], [class*="captcha" i], [class*="turnstile" i], [data-sitekey]')) {
      return true;
    }

    return false;
  }

  function findAssociatedLabel(el) {
    if (el.id) {
      const byFor = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (byFor) return byFor;
    }
    return el.closest('label') || null;
  }

  function getQuestionText(el) {
    const qContainer = el.closest(
      '[data-question-id], [data-testid*="question" i], .sm-question, fieldset, .question-container, .question-fieldset, [role="group"], [role="radiogroup"]'
    );
    if (!qContainer) return '';

    const titleEl = qContainer.querySelector(
      '.question-title-container, .question-title-text, [class*="QuestionTitle" i], legend, h4, h3, [class*="question-title" i]'
    );
    if (titleEl && titleEl.textContent) {
      return titleEl.textContent.replace(/\s+/g, ' ').trim().slice(0, 140);
    }

    const ariaLabel = qContainer.getAttribute('aria-label');
    return ariaLabel ? ariaLabel.trim().slice(0, 140) : '';
  }

  function getRowText(el) {
    const row = el.closest('tr, .matrix-row, [class*="matrix-row" i]');
    if (!row) return '';
    const rowHeader = row.querySelector('th, td.matrix-row-label, .question-matrix-row-label, td:first-child');
    if (rowHeader && !rowHeader.contains(el)) {
      return rowHeader.textContent.replace(/\s+/g, ' ').trim().slice(0, 100);
    }
    return '';
  }

  function getOptionOrSubLabel(el) {
    const label = findAssociatedLabel(el);
    if (label) {
      const clone = label.cloneNode(true);
      clone.querySelectorAll('input, select, textarea').forEach((n) => n.remove());
      const txt = clone.textContent.replace(/\s+/g, ' ').trim();
      if (txt) return txt.slice(0, 120);
    }
    const aria = el.getAttribute('aria-label') || el.getAttribute('placeholder') || '';
    return aria.replace(/\s+/g, ' ').trim().slice(0, 120);
  }

  function buildInputDescriptors(t) {
    const elements = Array.from(document.querySelectorAll('input, select, textarea')).filter(
      (el) => !isExcludedElement(el)
    );

    const descriptors = [];
    const seenRadioInputs = new Set();
    const radioCounterByGroup = new Map();
    const checkboxCounterByGroup = new Map();
    const textCounterByGroup = new Map();

    for (const el of elements) {
      const tag = el.tagName.toLowerCase();
      const type = tag === 'input' ? (el.type || 'text').toLowerCase() : tag;
      const questionText = getQuestionText(el);
      const rowText = getRowText(el);
      const optLabel = getOptionOrSubLabel(el);
      const baseScope = `${normalize(questionText)}||${normalize(rowText)}`;

      if (type === 'radio') {
        if (seenRadioInputs.has(el)) continue;

        const groupRadios = el.name
          ? Array.from(document.querySelectorAll(`input[type="radio"][name="${CSS.escape(el.name)}"]`)).filter(
              (r) => !isExcludedElement(r)
            )
          : [el];
        groupRadios.forEach((r) => seenRadioInputs.add(r));

        const rCount = radioCounterByGroup.get(baseScope) || 0;
        radioCounterByGroup.set(baseScope, rCount + 1);
        const stableId = baseScope !== '||' ? rCount : (el.name || rCount);
        const key = `radio::${baseScope}::${stableId}`;

        const checkedRadio = groupRadios.find((r) => r.checked) || null;
        descriptors.push({
          key,
          kind: 'radio',
          name: el.name || '',
          questionText,
          rowText,
          label: [questionText, rowText].filter(Boolean).join(' — ') || el.name || t.defaultRadio,
          value: checkedRadio ? checkedRadio.value : '',
          optionLabel: checkedRadio ? getOptionOrSubLabel(checkedRadio) : '',
          hasValue: Boolean(checkedRadio),
          elements: groupRadios
        });
        continue;
      }

      if (type === 'checkbox') {
        const cbCount = checkboxCounterByGroup.get(baseScope) || 0;
        checkboxCounterByGroup.set(baseScope, cbCount + 1);
        const cbIdentity = normalize(optLabel) || normalize(el.value) || el.name || cbCount;
        const key = `checkbox::${baseScope}::${cbIdentity}`;
        descriptors.push({
          key,
          kind: 'checkbox',
          name: el.name || '',
          questionText,
          rowText,
          optionLabel: optLabel,
          optionValue: el.value || '',
          label: [questionText, rowText, optLabel].filter(Boolean).join(' — ') || el.name || t.defaultCheckbox,
          checked: Boolean(el.checked),
          hasValue: Boolean(el.checked),
          elements: [el]
        });
        continue;
      }

      if (tag === 'select') {
        const count = textCounterByGroup.get(baseScope) || 0;
        textCounterByGroup.set(baseScope, count + 1);
        const key = `select::${baseScope}::${normalize(optLabel)}::${count}`;
        const selectedOption = el.options[el.selectedIndex] || null;
        descriptors.push({
          key,
          kind: 'select',
          name: el.name || '',
          questionText,
          rowText,
          optionLabel: optLabel,
          label: [questionText, rowText, optLabel].filter(Boolean).join(' — ') || el.name || t.defaultSelect(count + 1),
          value: el.value || '',
          selectedText: selectedOption ? selectedOption.textContent.trim() : '',
          hasValue: Boolean(el.value),
          elements: [el]
        });
        continue;
      }

      const count = textCounterByGroup.get(baseScope) || 0;
      textCounterByGroup.set(baseScope, count + 1);
      const key = `text::${baseScope}::${normalize(optLabel)}::${count}`;
      descriptors.push({
        key,
        kind: 'text',
        inputType: type,
        name: el.name || '',
        questionText,
        rowText,
        optionLabel: optLabel,
        label: [questionText, rowText, optLabel].filter(Boolean).join(' — ') || el.name || t.defaultText(count + 1),
        value: el.value || '',
        hasValue: String(el.value || '').trim() !== '',
        elements: [el]
      });
    }

    return descriptors;
  }

  function setNativeValue(el, value) {
    const proto =
      el.tagName === 'TEXTAREA'
        ? window.HTMLTextAreaElement.prototype
        : el.tagName === 'SELECT'
          ? window.HTMLSelectElement.prototype
          : window.HTMLInputElement.prototype;

    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) {
      setter.call(el, value);
    } else {
      el.value = value;
    }

    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('blur', { bubbles: true }));
  }

  function setCheckedState(el, desiredChecked) {
    if (Boolean(el.checked) === Boolean(desiredChecked)) return false;

    const label = findAssociatedLabel(el);
    if (label) {
      label.click();
    }
    if (Boolean(el.checked) !== Boolean(desiredChecked)) {
      el.click();
    }
    if (Boolean(el.checked) !== Boolean(desiredChecked)) {
      el.checked = Boolean(desiredChecked);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return true;
  }

  async function loadStorage() {
    const data = await chrome.storage.local.get([
      STORAGE_KEYS.TEMPLATES,
      STORAGE_KEYS.RECORDS,
      STORAGE_KEYS.UI
    ]);
    return {
      templates: data[STORAGE_KEYS.TEMPLATES] || {},
      recordsState: data[STORAGE_KEYS.RECORDS] || { raw: '', index: 0 },
      uiState: data[STORAGE_KEYS.UI] || { showFloatingBar: true }
    };
  }

  async function captureCurrentPage() {
    const { templates, uiState } = await loadStorage();
    const surveyKey = resolveSurveyKey(templates);
    const lang = getLang(uiState);
    const t = I18N[lang];
    const surveyTpl = normalizeSurveyTemplate(templates[surveyKey], surveyKey, lang);
    surveyTpl.surveyTitle = cleanSurveyTitle(document.title) || surveyTpl.surveyTitle || '';
    const profileId = surveyTpl.activeProfile;
    const profile = surveyTpl.profiles[profileId];
    const baseFields = surveyTpl.profiles[BASE_PROFILE_ID]?.fields || {};
    const fields = { ...(profile.fields || {}) };

    const descriptors = buildInputDescriptors(t);
    let capturedCount = 0;

    for (const d of descriptors) {
      const prev = fields[d.key] || (profileId !== BASE_PROFILE_ID ? baseFields[d.key] : null);
      const variableCol = prev?.variableCol || '';

      if (d.kind === 'radio') {
        if (!d.hasValue) continue;
        fields[d.key] = {
          key: d.key,
          kind: d.kind,
          name: d.name,
          label: d.label,
          value: d.value,
          optionLabel: d.optionLabel,
          variableCol
        };
        capturedCount++;
      } else if (d.kind === 'checkbox') {
        fields[d.key] = {
          key: d.key,
          kind: d.kind,
          name: d.name,
          label: d.label,
          checked: d.checked,
          optionLabel: d.optionLabel,
          optionValue: d.optionValue,
          variableCol
        };
        if (d.checked) capturedCount++;
      } else if (d.kind === 'select') {
        if (!d.hasValue) continue;
        fields[d.key] = {
          key: d.key,
          kind: d.kind,
          name: d.name,
          label: d.label,
          value: d.value,
          selectedText: d.selectedText,
          variableCol
        };
        capturedCount++;
      } else {
        const baseHasText = profileId !== BASE_PROFILE_ID && String(baseFields[d.key]?.value || '').trim() !== '';
        if (!d.hasValue && !variableCol && !baseHasText) continue;
        fields[d.key] = {
          key: d.key,
          kind: 'text',
          name: d.name,
          label: d.label,
          value: d.value,
          variableCol
        };
        capturedCount++;
      }
    }

    surveyTpl.profiles[profileId] = {
      ...profile,
      updatedAt: new Date().toISOString(),
      fields
    };
    templates[surveyKey] = surveyTpl;

    await chrome.storage.local.set({ [STORAGE_KEYS.TEMPLATES]: templates });
    await refreshFloatingBar();

    const mergedTotal = Object.keys(getMergedFields(surveyTpl, profileId)).length;
    return {
      ok: true,
      capturedCount,
      profileName: profile.name,
      totalFields: mergedTotal,
      message: t.capturedBarMsg(capturedCount, profile.name)
    };
  }

  function applyFillPass(fieldsMap, currentRecord, t, alreadyFilledKeys) {
    const descriptors = buildInputDescriptors(t);
    let filledCount = 0;

    for (const d of descriptors) {
      if (alreadyFilledKeys.has(d.key)) continue;

      let rule = fieldsMap[d.key];
      if (!rule && d.name) {
        rule = Object.values(fieldsMap).find((f) => f.kind === d.kind && f.name && f.name === d.name);
      }
      if (!rule && d.label) {
        const normLabel = normalize(d.label);
        rule = Object.values(fieldsMap).find((f) => f.kind === d.kind && normalize(f.label) === normLabel);
      }
      if (!rule) continue;

      if (d.kind === 'radio') {
        const target =
          d.elements.find((r) => rule.value && r.value === rule.value) ||
          d.elements.find((r) => rule.optionLabel && normalize(getOptionOrSubLabel(r)) === normalize(rule.optionLabel));
        if (target) {
          setCheckedState(target, true);
          alreadyFilledKeys.add(d.key);
          filledCount++;
        }
      } else if (d.kind === 'checkbox') {
        const el = d.elements[0];
        if (el) {
          setCheckedState(el, Boolean(rule.checked));
          alreadyFilledKeys.add(d.key);
          if (rule.checked) filledCount++;
        }
      } else if (d.kind === 'select') {
        const el = d.elements[0];
        if (!el) continue;

        let valueToUse = rule.value;
        if (rule.variableCol && currentRecord) {
          const colIdx = Number(rule.variableCol) - 1;
          if (currentRecord[colIdx] !== undefined) {
            valueToUse = currentRecord[colIdx];
          }
        }

        const matchedOpt =
          Array.from(el.options).find((opt) => opt.value === valueToUse) ||
          Array.from(el.options).find((opt) => normalize(opt.textContent) === normalize(valueToUse)) ||
          Array.from(el.options).find((opt) => rule.selectedText && normalize(opt.textContent) === normalize(rule.selectedText));

        if (matchedOpt) {
          setNativeValue(el, matchedOpt.value);
          alreadyFilledKeys.add(d.key);
          filledCount++;
        }
      } else {
        const el = d.elements[0];
        if (!el) continue;

        let textToUse = rule.value ?? '';
        if (rule.variableCol) {
          if (currentRecord) {
            const colIdx = Number(rule.variableCol) - 1;
            textToUse = currentRecord[colIdx] ?? '';
          } else {
            textToUse = '';
          }
        }

        el.focus();
        setNativeValue(el, textToUse);
        alreadyFilledKeys.add(d.key);
        filledCount++;
      }
    }

    return filledCount;
  }

  async function fillCurrentPage() {
    const { templates, recordsState, uiState } = await loadStorage();
    const surveyKey = resolveSurveyKey(templates);
    const lang = getLang(uiState);
    const t = I18N[lang];
    const surveyTpl = normalizeSurveyTemplate(templates[surveyKey], surveyKey, lang);
    const profileId = surveyTpl.activeProfile;
    const profileName = surveyTpl.profiles[profileId]?.name || t.baseProfileName;
    const fieldsMap = getMergedFields(surveyTpl, profileId);

    if (Object.keys(fieldsMap).length === 0) {
      return {
        ok: false,
        filledCount: 0,
        message: t.noTemplate
      };
    }

    const records = parseRecordRows(recordsState.raw);
    const activeIdx = Math.min(Math.max(recordsState.index || 0, 0), Math.max(records.length - 1, 0));
    const currentRecord = records[activeIdx] || null;

    const alreadyFilledKeys = new Set();
    let filledCount = applyFillPass(fieldsMap, currentRecord, t, alreadyFilledKeys);

    // Second pass after a brief delay catches same-page conditional questions or "Other (specify)" inputs
    await new Promise((resolve) => setTimeout(resolve, 140));
    filledCount += applyFillPass(fieldsMap, currentRecord, t, alreadyFilledKeys);

    return {
      ok: true,
      filledCount,
      message: t.filledMsg(filledCount, profileName)
    };
  }

  let barRefs = null;

  function ensureFloatingBar() {
    let host = document.getElementById(BAR_HOST_ID);
    if (host) return host;

    host = document.createElement('div');
    host.id = BAR_HOST_ID;
    host.style.cssText = 'position:fixed;bottom:16px;right:16px;z-index:2147483000;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;';
    const shadow = host.attachShadow({ mode: 'open' });

    shadow.innerHTML = `
      <style>
        .bar {
          display: flex;
          flex-direction: column;
          gap: 6px;
          background: rgba(255, 255, 255, 0.96);
          border: 1px solid #cbd5e1;
          border-radius: 14px;
          padding: 8px 10px;
          box-shadow: 0 10px 25px rgba(15, 23, 42, 0.16);
          backdrop-filter: blur(8px);
          color: #0f172a;
          font-size: 12px;
          max-width: 310px;
        }
        .row {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        button {
          border: none;
          border-radius: 8px;
          padding: 6px 10px;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          font-family: inherit;
        }
        .fill { background: #128c7e; color: #fff; }
        .fill:hover { background: #0e7065; }
        .cap { background: #f1f5f9; color: #1e293b; border: 1px solid #cbd5e1; }
        .cap:hover { background: #e2e8f0; }
        .mini { padding: 4px 7px; font-size: 11px; background: #f1f5f9; color: #334155; border: 1px solid #cbd5e1; }
        .close { background: transparent; color: #64748b; padding: 4px 6px; margin-left: auto; }
        .close:hover { color: #0f172a; background: #f1f5f9; }
        select {
          width: 100%;
          font-family: inherit;
          font-size: 11px;
          font-weight: 600;
          padding: 4px 6px;
          border-radius: 7px;
          border: 1px solid #cbd5e1;
          background: #f8fafc;
          color: #0f172a;
        }
        .record {
          font-size: 11px;
          font-weight: 600;
          color: #334155;
          flex: 1;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .note {
          font-size: 11px;
          color: #047857;
          font-weight: 600;
          display: none;
        }
        .note.err { color: #be123c; }
      </style>
      <div class="bar">
        <div class="row">
          <button class="fill" id="smFill">Autofill</button>
          <button class="cap" id="smCap">Capture</button>
          <button class="close" id="smHide" title="Hide floating bar">✕</button>
        </div>
        <div class="row" id="smProfileRow" style="display:none;">
          <select id="smProfileSelect"></select>
        </div>
        <div class="row" id="smRecordRow" style="display:none;">
          <button class="mini" id="smPrev">◀</button>
          <span class="record" id="smRecordName"></span>
          <button class="mini" id="smNext">▶</button>
        </div>
        <div class="note" id="smNote"></div>
      </div>
    `;

    document.body.appendChild(host);

    const noteEl = shadow.getElementById('smNote');
    const showNote = (text, isErr = false) => {
      noteEl.textContent = text;
      noteEl.className = isErr ? 'note err' : 'note';
      noteEl.style.display = 'block';
      clearTimeout(showNote._t);
      showNote._t = setTimeout(() => {
        noteEl.style.display = 'none';
      }, 3500);
    };

    shadow.getElementById('smFill').addEventListener('click', async () => {
      const res = await fillCurrentPage();
      showNote(res.message, !res.ok);
    });

    shadow.getElementById('smCap').addEventListener('click', async () => {
      const res = await captureCurrentPage();
      showNote(res.message);
    });

    shadow.getElementById('smHide').addEventListener('click', async () => {
      const { uiState } = await loadStorage();
      await chrome.storage.local.set({
        [STORAGE_KEYS.UI]: { ...uiState, showFloatingBar: false }
      });
    });

    shadow.getElementById('smProfileSelect').addEventListener('change', async (e) => {
      const { templates, uiState } = await loadStorage();
      const surveyKey = resolveSurveyKey(templates);
      const lang = getLang(uiState);
      const surveyTpl = normalizeSurveyTemplate(templates[surveyKey], surveyKey, lang);
      if (surveyTpl.profiles[e.target.value]) {
        surveyTpl.activeProfile = e.target.value;
        templates[surveyKey] = surveyTpl;
        await chrome.storage.local.set({ [STORAGE_KEYS.TEMPLATES]: templates });
      }
    });

    const stepRecord = async (delta) => {
      const { recordsState } = await loadStorage();
      const rows = parseRecordRows(recordsState.raw);
      if (rows.length === 0) return;
      const nextIdx = (recordsState.index + delta + rows.length) % rows.length;
      await chrome.storage.local.set({
        [STORAGE_KEYS.RECORDS]: { ...recordsState, index: nextIdx }
      });
    };

    shadow.getElementById('smPrev').addEventListener('click', () => stepRecord(-1));
    shadow.getElementById('smNext').addEventListener('click', () => stepRecord(1));

    barRefs = { host, shadow };
    return host;
  }

  async function refreshFloatingBar() {
    const { templates, recordsState, uiState } = await loadStorage();
    const shouldShow = uiState.showFloatingBar !== false;
    const existing = document.getElementById(BAR_HOST_ID);

    if (!shouldShow) {
      if (existing) existing.style.display = 'none';
      return;
    }

    const host = ensureFloatingBar();
    host.style.display = 'block';

    const lang = getLang(uiState);
    const t = I18N[lang];
    barRefs.shadow.getElementById('smFill').textContent = t.btnFill;
    barRefs.shadow.getElementById('smCap').textContent = t.btnCapture;
    barRefs.shadow.getElementById('smHide').title = t.hideTitle;

    const surveyKey = resolveSurveyKey(templates);
    const surveyTpl = normalizeSurveyTemplate(templates[surveyKey], surveyKey, lang);
    const profileList = Object.values(surveyTpl.profiles);
    const profileRow = barRefs.shadow.getElementById('smProfileRow');
    const profileSelect = barRefs.shadow.getElementById('smProfileSelect');

    if (profileList.length > 1) {
      profileRow.style.display = 'flex';
      profileSelect.innerHTML = '';
      for (const prof of profileList) {
        const opt = document.createElement('option');
        opt.value = prof.id;
        opt.textContent = prof.name;
        profileSelect.appendChild(opt);
      }
      profileSelect.value = surveyTpl.activeProfile;
    } else {
      profileRow.style.display = 'none';
    }

    const records = parseRecordRows(recordsState.raw);
    const recordRow = barRefs.shadow.getElementById('smRecordRow');
    const recordName = barRefs.shadow.getElementById('smRecordName');

    if (records.length > 0) {
      const idx = Math.min(Math.max(recordsState.index || 0, 0), records.length - 1);
      recordRow.style.display = 'flex';
      recordName.textContent = `${idx + 1}/${records.length} · ${records[idx][0] || ''}`;
    } else {
      recordRow.style.display = 'none';
    }
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === 'SM_GET_INFO') {
      loadStorage().then(({ templates }) => {
        sendResponse({
          ok: true,
          surveyKey: resolveSurveyKey(templates),
          title: document.title
        });
      });
      return true;
    }
    if (msg?.type === 'SM_CAPTURE') {
      captureCurrentPage().then(sendResponse);
      return true;
    }
    if (msg?.type === 'SM_FILL') {
      fillCurrentPage().then(sendResponse);
      return true;
    }
    return false;
  });

  chrome.storage.onChanged.addListener(() => {
    refreshFloatingBar();
  });

  window.addEventListener('popstate', refreshFloatingBar);
  window.addEventListener('hashchange', refreshFloatingBar);

  refreshFloatingBar();
})();
