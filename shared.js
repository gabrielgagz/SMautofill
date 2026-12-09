(() => {
  const BASE_PROFILE_ID = 'base';

  const STORAGE_KEYS = {
    TEMPLATES: 'sm_autofill_templates_v1',
    RECORDS: 'sm_autofill_records_v1',
    UI: 'sm_autofill_ui_v1'
  };

  const I18N = {
    en: {
      baseProfileName: 'Base (Shared)',
      noSurveySubtitle: 'No active SurveyMonkey tab — viewing saved templates',
      surveyPrefix: (key) => `Survey: ${key}`,
      savedSurveyPrefix: 'Saved survey:',
      noSavedSurveys: 'Open a surveymonkey.com form to capture or fill',
      btnExport: 'Export',
      btnImport: 'Import',
      exportedOk: 'Backup JSON exported.',
      importedOk: (n) => `Imported ${n} survey template(s) successfully.`,
      invalidJson: 'Invalid backup JSON file.',
      openSurveyFirst: 'Open a SurveyMonkey form first.',
      reloadTab: 'Reload the survey tab to activate the extension.',
      secTemplateTitle: '1. Profile & current page template',
      profilePlaceholder: 'New profile name (e.g. Variant B)',
      btnAddProfile: '+ Profile',
      btnCreateProfile: 'Create',
      btnCancelProfile: 'Cancel',
      btnDeleteProfile: 'Delete profile',
      btnCapture: 'Capture',
      btnFill: 'Autofill',
      templateHelper: 'Save shared pages or fields in <strong>Base</strong>, then create profiles only for pages or answers that vary. Active profiles inherit Base automatically across any number of pages.',
      secRecordsTitle: '2. Batch values list (optional)',
      recordsPlaceholder: 'One entry per line. Separate multiple values per row with semicolons (;). E.g.:\nEntry A;Value 1\nEntry B;Value 2',
      btnSave: 'Save',
      noListLoaded: 'No list loaded',
      recordCounter: (idx, total, label) => `Item ${idx}/${total}: ${label}`,
      secFieldsLabel: '3. Active fields',
      btnToggleBar: 'Floating bar',
      btnClear: 'Clear profile',
      noFieldsYet: 'No captured fields for this profile yet.',
      checkedText: (opt) => `☑ ${opt || 'Checked'}`,
      uncheckedText: '☐ Unchecked',
      colValueText: (col) => `[List column ${col}]`,
      inheritedTag: 'Base',
      optFixed: 'Fixed',
      optCol: (n) => `Col ${n}`,
      capturedOk: (n, profileName, total) => `Saved ${n} field(s) to "${profileName}" (active total: ${total}).`,
      profileCreated: (name) => `Profile "${name}" created and selected.`,
      profileDeleted: (name) => `Profile "${name}" deleted.`,
      profileNameRequired: 'Enter a profile name first.',
      recordsSaved: 'Values list saved.',
      barOn: 'Floating bar enabled.',
      barOff: 'Floating bar hidden.',
      templateCleared: (profileName) => `Cleared fields in "${profileName}".`,
      hideTitle: 'Hide floating bar',
      noTemplate: 'No saved fields for this survey yet. Fill out the page and click "Capture".',
      filledMsg: (n, profileName) => `Filled ${n} field(s) [${profileName}]. Review and advance manually.`,
      capturedBarMsg: (n, profileName) => `Captured ${n} field(s) in "${profileName}".`,
      defaultRadio: 'Single choice',
      defaultCheckbox: 'Checkbox',
      defaultSelect: (i) => `Dropdown ${i}`,
      defaultText: (i) => `Text ${i}`
    },
    es: {
      baseProfileName: 'Base (Compartido)',
      noSurveySubtitle: 'Sin pestaña de SurveyMonkey activa — viendo guardadas',
      surveyPrefix: (key) => `Encuesta: ${key}`,
      savedSurveyPrefix: 'Encuesta guardada:',
      noSavedSurveys: 'Abrí surveymonkey.com para capturar o llenar',
      btnExport: 'Exportar',
      btnImport: 'Importar',
      exportedOk: 'Respaldo JSON exportado.',
      importedOk: (n) => `Se importaron ${n} encuesta(s) correctamente.`,
      invalidJson: 'Archivo de respaldo JSON inválido.',
      openSurveyFirst: 'Abrí una encuesta de SurveyMonkey primero.',
      reloadTab: 'Recargá la pestaña de la encuesta para activar la extensión.',
      secTemplateTitle: '1. Perfil y plantilla actual',
      profilePlaceholder: 'Nombre del perfil (ej. Variante B)',
      btnAddProfile: '+ Perfil',
      btnCreateProfile: 'Crear',
      btnCancelProfile: 'Cancelar',
      btnDeleteProfile: 'Borrar perfil',
      btnCapture: 'Capturar',
      btnFill: 'Autocompletar',
      templateHelper: 'Guardá las páginas o campos comunes en <strong>Base</strong> y creá perfiles solo para las páginas o respuestas que cambian. Funciona en encuestas de cualquier cantidad de páginas.',
      secRecordsTitle: '2. Lista de valores variables (opcional)',
      recordsPlaceholder: 'Un registro por línea. Si hay más de un dato por fila, separalos con punto y coma (;). Ej:\nRegistro A;Valor 1\nRegistro B;Valor 2',
      btnSave: 'Guardar',
      noListLoaded: 'Sin lista cargada',
      recordCounter: (idx, total, label) => `Registro ${idx}/${total}: ${label}`,
      secFieldsLabel: '3. Campos activos',
      btnToggleBar: 'Barra flotante',
      btnClear: 'Limpiar perfil',
      noFieldsYet: 'Todavía no hay campos capturados en este perfil.',
      checkedText: (opt) => `☑ ${opt || 'Marcado'}`,
      uncheckedText: '☐ Sin marcar',
      colValueText: (col) => `[Columna ${col} de lista]`,
      inheritedTag: 'Base',
      optFixed: 'Fijo',
      optCol: (n) => `Col ${n}`,
      capturedOk: (n, profileName, total) => `Guardados ${n} campo(s) en "${profileName}" (total activo: ${total}).`,
      profileCreated: (name) => `Perfil "${name}" creado y seleccionado.`,
      profileDeleted: (name) => `Perfil "${name}" eliminado.`,
      profileNameRequired: 'Escribí un nombre para el perfil.',
      recordsSaved: 'Lista de valores guardada.',
      barOn: 'Barra flotante activada.',
      barOff: 'Barra flotante oculta.',
      templateCleared: (profileName) => `Campos limpiados en "${profileName}".`,
      hideTitle: 'Ocultar barra',
      noTemplate: 'Todavía no hay campos guardados para esta encuesta. Completá la página y tocá "Capturar".',
      filledMsg: (n, profileName) => `Completados ${n} campo(s) [${profileName}]. Revisá y avanzá manualmente.`,
      capturedBarMsg: (n, profileName) => `Capturados ${n} campo(s) en "${profileName}".`,
      defaultRadio: 'Opción única',
      defaultCheckbox: 'Casilla',
      defaultSelect: (i) => `Desplegable ${i}`,
      defaultText: (i) => `Texto ${i}`
    }
  };

  function extractSurveyKeyFromUrl(urlStr) {
    try {
      const parsed = new URL(urlStr, 'https://www.surveymonkey.com');
      const parts = parsed.pathname.split('/').filter(Boolean);
      const markerIdx = parts.findIndex((p) => p === 'r' || p === 's');
      if (markerIdx !== -1 && parts[markerIdx + 1]) {
        return `${parts[markerIdx]}/${parts[markerIdx + 1]}`;
      }
      if (parts.length >= 2) {
        return `${parts[0]}/${parts[1]}`;
      }
      return null;
    } catch {
      return null;
    }
  }

  function cleanSurveyTitle(title) {
    return String(title || '')
      .replace(/\s*\|\s*SurveyMonkey.*$/i, '')
      .replace(/\s*-\s*SurveyMonkey.*$/i, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function getLang(uiState) {
    if (uiState?.lang === 'es' || uiState?.lang === 'en') return uiState.lang;
    return navigator.language?.toLowerCase().startsWith('es') ? 'es' : 'en';
  }

  function parseRecordRows(raw) {
    return String(raw || '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => line.split(';').map((col) => col.trim()));
  }

  function slugifyProfileId(name) {
    const clean = String(name || '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    return clean || `profile_${Date.now()}`;
  }

  function normalizeSurveyTemplate(rawTpl, surveyKey, lang = 'en') {
    const t = I18N[lang] || I18N.en;
    if (!rawTpl) {
      return {
        surveyKey,
        activeProfile: BASE_PROFILE_ID,
        profiles: {
          [BASE_PROFILE_ID]: {
            id: BASE_PROFILE_ID,
            name: t.baseProfileName,
            updatedAt: null,
            fields: {}
          }
        }
      };
    }

    // Migrate legacy single-template structure ({ fields: {...} }) cleanly to Base profile
    if (!rawTpl.profiles && rawTpl.fields) {
      return {
        surveyKey: rawTpl.surveyKey || surveyKey,
        activeProfile: BASE_PROFILE_ID,
        profiles: {
          [BASE_PROFILE_ID]: {
            id: BASE_PROFILE_ID,
            name: t.baseProfileName,
            updatedAt: rawTpl.updatedAt || null,
            fields: { ...(rawTpl.fields || {}) }
          }
        }
      };
    }

    const profiles = { ...(rawTpl.profiles || {}) };
    if (!profiles[BASE_PROFILE_ID]) {
      profiles[BASE_PROFILE_ID] = {
        id: BASE_PROFILE_ID,
        name: t.baseProfileName,
        updatedAt: null,
        fields: {}
      };
    } else {
      profiles[BASE_PROFILE_ID] = {
        ...profiles[BASE_PROFILE_ID],
        id: BASE_PROFILE_ID,
        name: t.baseProfileName,
        fields: { ...(profiles[BASE_PROFILE_ID].fields || {}) }
      };
    }

    const activeProfile = profiles[rawTpl.activeProfile] ? rawTpl.activeProfile : BASE_PROFILE_ID;
    return {
      surveyKey: rawTpl.surveyKey || surveyKey,
      activeProfile,
      profiles
    };
  }

  function getMergedFields(surveyTpl, profileId) {
    const baseFields = surveyTpl?.profiles?.[BASE_PROFILE_ID]?.fields || {};
    const targetId = surveyTpl?.profiles?.[profileId] ? profileId : BASE_PROFILE_ID;
    const merged = {};

    for (const [k, field] of Object.entries(baseFields)) {
      merged[k] = { ...field, _ownerProfile: BASE_PROFILE_ID, _inherited: targetId !== BASE_PROFILE_ID };
    }

    if (targetId !== BASE_PROFILE_ID) {
      const ownFields = surveyTpl.profiles[targetId]?.fields || {};
      for (const [k, field] of Object.entries(ownFields)) {
        merged[k] = { ...field, _ownerProfile: targetId, _inherited: false };
      }
    }

    return merged;
  }

  window.SMAutofillShared = {
    BASE_PROFILE_ID,
    STORAGE_KEYS,
    I18N,
    getLang,
    parseRecordRows,
    slugifyProfileId,
    extractSurveyKeyFromUrl,
    cleanSurveyTitle,
    normalizeSurveyTemplate,
    getMergedFields
  };
})();
