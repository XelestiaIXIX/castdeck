(function startOptions() {
  'use strict';

  const i18n = globalThis.CastDeckI18n;
  const storage = globalThis.CastDeckStorage;
  if (!i18n || !storage) return;

  let state = storage.defaultState();
  let lang = i18n.resolveLang('auto');
  let activeCharId = null;
  let mode = 'welcome'; // 'char' | 'settings' | 'welcome'

  const tr = (key, vars = {}) => i18n.t(key, vars, lang);
  const el = (id) => document.getElementById(id);

  function notify(msg, isError = false) {
    const bar = el('status-bar');
    bar.textContent = msg;
    bar.classList.toggle('error', Boolean(isError));
    bar.classList.remove('hidden');
    clearTimeout(notify._timer);
    notify._timer = setTimeout(() => bar.classList.add('hidden'), isError ? 6000 : 3200);
  }

  function applyI18n() {
    for (const node of document.querySelectorAll('[data-i18n]')) {
      node.textContent = tr(node.dataset.i18n);
    }
    const topLang = el('lang-top-select');
    if (topLang) topLang.value = lang;
  }

  function renderSidebar() {
    const list = el('char-list');
    list.innerHTML = '';
    for (const char of state.characters) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `char-item${mode === 'char' && char.id === activeCharId ? ' active' : ''}`;
      const nameSpan = document.createElement('span');
      nameSpan.textContent = char.name;
      const metaSpan = document.createElement('span');
      metaSpan.className = 'meta';
      metaSpan.textContent = `${(char.assets || []).length} img`;
      btn.appendChild(nameSpan);
      btn.appendChild(metaSpan);
      btn.addEventListener('click', () => {
        activeCharId = char.id;
        mode = 'char';
        render();
      });
      list.appendChild(btn);
    }
  }

  function currentChar() {
    return state.characters.find((c) => c.id === activeCharId) || null;
  }

  function renderTraits(char) {
    const wrap = el('traits-list');
    wrap.innerHTML = '';
    (char.traits || []).forEach((trait, idx) => {
      const row = document.createElement('div');
      row.className = 'trait-row';

      const makeField = (labelText, value, onInput) => {
        const lab = document.createElement('label');
        const sp = document.createElement('span');
        sp.textContent = labelText;
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.value = value || '';
        inp.addEventListener('input', () => onInput(inp.value));
        lab.appendChild(sp);
        lab.appendChild(inp);
        return lab;
      };

      row.appendChild(makeField(tr('traitLabelCol'), i18n.pickText(trait.label, lang), (v) => {
        trait.label = { ...trait.label, [lang]: v };
      }));
      row.appendChild(makeField(tr('traitDefaultCol'), i18n.pickText(trait.defaultText, lang), (v) => {
        trait.defaultText = { ...trait.defaultText, [lang]: v };
      }));
      row.appendChild(makeField(tr('traitKeywordsCol'), (trait.conflictKeywords || []).join(', '), (v) => {
        trait.conflictKeywords = storage.normalizeKeywords(v);
      }));

      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'danger-btn';
      rm.textContent = '×';
      rm.addEventListener('click', () => {
        char.traits.splice(idx, 1);
        renderTraits(char);
      });
      row.appendChild(rm);
      wrap.appendChild(row);
    });
  }

  async function renderAssets(char) {
    const grid = el('assets-grid');
    grid.innerHTML = '';
    for (const asset of char.assets || []) {
      const card = document.createElement('div');
      card.className = 'asset-card';

      const img = document.createElement('img');
      img.className = 'asset-thumb';
      img.alt = asset.label || asset.filename;
      const blobUrl = await storage.getAssetBlob(asset.id);
      if (blobUrl) img.src = blobUrl;
      card.appendChild(img);

      const body = document.createElement('div');
      body.className = 'asset-body';

      const slotSel = document.createElement('select');
      for (const [val, key] of [['face', 'slotFace'], ['profile', 'slotProfile'], ['body', 'slotBody'], ['combo', 'slotCombo'], ['extra', 'slotExtra']]) {
        slotSel.add(new Option(tr(key), val));
      }
      slotSel.value = asset.slot;
      slotSel.addEventListener('change', () => { asset.slot = slotSel.value; });
      body.appendChild(slotSel);

      const ruleSel = document.createElement('select');
      for (const [val, key] of [['always', 'ruleAlways'], ['on_framing', 'ruleFraming'], ['on_keyword', 'ruleKeyword'], ['manual', 'ruleManual']]) {
        ruleSel.add(new Option(tr(key), val));
      }
      ruleSel.value = asset.defaultRule;
      ruleSel.addEventListener('change', () => { asset.defaultRule = ruleSel.value; });
      body.appendChild(ruleSel);

      const tagInput = document.createElement('input');
      tagInput.type = 'text';
      tagInput.placeholder = tr('variantTagPlaceholder');
      tagInput.value = asset.variantTag || '';
      tagInput.addEventListener('input', () => { asset.variantTag = tagInput.value.trim() || 'default'; });
      body.appendChild(tagInput);

      const kwInput = document.createElement('input');
      kwInput.type = 'text';
      kwInput.placeholder = tr('triggerKwPlaceholder');
      kwInput.value = (asset.triggerKeywords || []).join(', ');
      kwInput.addEventListener('input', () => { asset.triggerKeywords = storage.normalizeKeywords(kwInput.value); });
      body.appendChild(kwInput);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'danger-btn';
      delBtn.textContent = tr('btnDelete');
      delBtn.addEventListener('click', async () => {
        char.assets = char.assets.filter((a) => a.id !== asset.id);
        await storage.deleteAssetBlob(asset.id);
        await storage.saveState(state);
        renderAssets(char);
        renderSidebar();
      });
      body.appendChild(delBtn);

      card.appendChild(body);
      grid.appendChild(card);
    }
  }

  function renderCharEditor() {
    const char = currentChar();
    if (!char) {
      mode = state.characters.length ? 'char' : 'welcome';
      return;
    }
    el('editor-heading').textContent = char.name;
    el('char-name').value = char.name || '';
    el('char-aliases').value = (char.aliases || []).join(', ');
    el('char-default').checked = Boolean(char.isDefault);
    el('char-brief-en').value = char.identityBrief?.en || '';
    el('char-brief-zh').value = char.identityBrief?.zh || '';
    el('char-brief-ja').value = char.identityBrief?.ja || '';
    el('char-brief-ko').value = char.identityBrief?.ko || '';
    renderTraits(char);
    renderAssets(char);
  }

  function renderSettings() {
    const s = state.settings;
    el('set-lang').value = s.lang || 'auto';
    el('set-gpt-en').checked = s.chatgptEnglish !== false;
    el('set-gpt-lib').checked = Boolean(s.chatgptLibrary);
    el('set-keep-paste').checked = s.keepLongPaste !== false;
    el('set-cr-outfit').checked = s.creative?.outfit !== false;
    el('set-cr-pose').checked = s.creative?.pose !== false;
    el('set-cr-scene').checked = s.creative?.scene !== false;
    el('set-ai-enabled').checked = Boolean(s.ai?.enabled);
    el('set-ai-provider').value = s.ai?.provider || 'openai';
    el('set-ai-model').value = s.ai?.model || '';
    el('set-ai-base-url').value = s.ai?.baseUrl || '';
    el('set-ai-timeout').value = String(s.ai?.timeoutMs || 10000);
    el('set-ai-key').value = s.ai?.apiKey || '';
  }

  function render() {
    applyI18n();
    renderSidebar();
    el('empty-welcome').classList.toggle('hidden', mode !== 'welcome');
    el('char-editor').classList.toggle('hidden', mode !== 'char');
    el('settings-panel').classList.toggle('hidden', mode !== 'settings');
    if (mode === 'char') renderCharEditor();
    if (mode === 'settings') renderSettings();
  }

  async function compressImage(file) {
    if (file.type === 'image/svg+xml') {
      const svgDataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });
      if (typeof Image === 'function') {
        try {
          const pngDataUrl = await new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
              try {
                const maxEdge = 2048;
                const w = img.naturalWidth || 512;
                const h = img.naturalHeight || 640;
                const scale = Math.min(1, maxEdge / Math.max(w, h));
                const canvas = document.createElement('canvas');
                canvas.width = Math.max(1, Math.round(w * scale));
                canvas.height = Math.max(1, Math.round(h * scale));
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL('image/png'));
              } catch (err) {
                reject(err);
              }
            };
            img.onerror = () => reject(new Error('SVG decode failed'));
            img.src = svgDataUrl;
          });
          return { dataUrl: pngDataUrl, mimeType: 'image/png', filename: file.name.replace(/\.svg$/i, '.png') };
        } catch { /* fall back to original SVG data URL */ }
      }
      return { dataUrl: svgDataUrl, mimeType: 'image/svg+xml', filename: file.name };
    }
    const bitmap = await createImageBitmap(file);
    const maxEdge = 2048;
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const mimeType = file.type === 'image/png' && scale === 1 ? 'image/png' : 'image/jpeg';
    return { dataUrl: canvas.toDataURL(mimeType, 0.9), mimeType, filename: file.name };
  }

  async function handleFiles(fileList) {
    const char = currentChar();
    if (!char) return;
    for (const file of [...fileList]) {
      const { dataUrl, mimeType, filename } = await compressImage(file);
      const hash = await storage.sha256Prefix(dataUrl);
      const asset = storage.normalizeAsset({
        id: `asset_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        slot: char.assets.length === 0 ? 'face' : 'extra',
        label: filename || file.name,
        variantTag: 'default',
        defaultRule: char.assets.length === 0 ? 'always' : 'on_keyword',
        role: {
          en: `${char.name} reference image`,
          zh: `${char.name} 参考图`,
          ja: `${char.name} 参照画像`,
          ko: `${char.name} 참조 이미지`
        },
        filename: filename || file.name,
        mimeType,
        sha256Prefix: hash
      });
      await storage.saveAssetBlob(asset.id, dataUrl);
      char.assets.push(asset);
    }
    await storage.saveState(state);
    renderAssets(char);
    renderSidebar();
    notify(tr('savedOk'));
  }

  async function createNewCharacter() {
    const id = `char_${Date.now().toString(36)}`;
    const char = storage.normalizeCharacter({
      id,
      name: `Character ${state.characters.length + 1}`,
      aliases: [],
      identityBrief: { en: '', zh: '', ja: '', ko: '' },
      traits: [],
      assets: []
    });
    state.characters.push(char);
    await storage.saveState(state);
    activeCharId = id;
    mode = 'char';
    render();
  }

  function readAiForm() {
    return {
      enabled: el('set-ai-enabled').checked,
      provider: el('set-ai-provider').value,
      model: el('set-ai-model').value.trim(),
      baseUrl: el('set-ai-base-url').value.trim(),
      timeoutMs: Number(el('set-ai-timeout').value) || 10000,
      apiKey: el('set-ai-key').value.trim()
    };
  }

  async function ensureOriginPermission(baseUrl) {
    if (!chrome.permissions?.request) return true;
    try {
      const origin = new URL(baseUrl).origin + '/*';
      return await chrome.permissions.request({ origins: [origin] });
    } catch {
      return false;
    }
  }

  el('btn-new-char').addEventListener('click', createNewCharacter);
  el('btn-welcome-new').addEventListener('click', createNewCharacter);

  const installDemo = async () => {
    const res = await storage.installDemoCast();
    state = res.state;
    activeCharId = state.characters[0]?.id || null;
    mode = activeCharId ? 'char' : 'welcome';
    render();
    notify(tr('errDemoLoaded'));
  };
  el('btn-load-demo').addEventListener('click', installDemo);
  el('btn-welcome-demo').addEventListener('click', installDemo);

  el('btn-open-settings').addEventListener('click', () => {
    mode = 'settings';
    render();
  });

  el('lang-top-select').addEventListener('change', async (e) => {
    lang = i18n.resolveLang(e.target.value);
    state.settings.lang = lang;
    await storage.saveState(state);
    render();
  });

  el('btn-save-char').addEventListener('click', async () => {
    const char = currentChar();
    if (!char) return;
    char.name = el('char-name').value.trim() || char.name;
    char.aliases = storage.normalizeKeywords([char.name, ...storage.normalizeKeywords(el('char-aliases').value)]);
    char.isDefault = el('char-default').checked;
    char.identityBrief = {
      en: el('char-brief-en').value.trim(),
      zh: el('char-brief-zh').value.trim(),
      ja: el('char-brief-ja').value.trim(),
      ko: el('char-brief-ko').value.trim()
    };
    await storage.saveState(state);
    render();
    notify(tr('savedOk'));
  });

  el('btn-delete-char').addEventListener('click', async () => {
    const char = currentChar();
    if (!char) return;
    for (const asset of char.assets || []) await storage.deleteAssetBlob(asset.id);
    state.characters = state.characters.filter((c) => c.id !== char.id);
    await storage.saveState(state);
    activeCharId = state.characters[0]?.id || null;
    mode = activeCharId ? 'char' : 'welcome';
    render();
  });

  el('btn-add-trait').addEventListener('click', () => {
    const char = currentChar();
    if (!char) return;
    char.traits.push(storage.normalizeTrait({
      id: `trait_${Date.now().toString(36)}`,
      label: { en: 'Trait', zh: '特征', ja: '特徴', ko: '특징' },
      defaultText: { en: '', zh: '', ja: '', ko: '' },
      conflictKeywords: []
    }));
    renderTraits(char);
  });

  const dropzone = el('dropzone');
  const fileInput = el('ref-upload-input');
  dropzone.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    if (fileInput.files?.length) handleFiles(fileInput.files);
    fileInput.value = '';
  });
  dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('dragover'); });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    if (e.dataTransfer?.files?.length) handleFiles(e.dataTransfer.files);
  });

  el('btn-save-settings').addEventListener('click', async () => {
    const ai = readAiForm();
    if (ai.enabled && ai.baseUrl) await ensureOriginPermission(ai.baseUrl);
    state.settings = storage.normalizeSettings({
      lang: el('set-lang').value,
      chatgptEnglish: el('set-gpt-en').checked,
      chatgptLibrary: el('set-gpt-lib').checked,
      keepLongPaste: el('set-keep-paste').checked,
      creative: {
        outfit: el('set-cr-outfit').checked,
        pose: el('set-cr-pose').checked,
        scene: el('set-cr-scene').checked
      },
      ai
    });
    await storage.saveState(state);
    lang = i18n.resolveLang(state.settings.lang);
    render();
    notify(tr('savedOk'));
  });

  el('btn-test-ai').addEventListener('click', async () => {
    const ai = readAiForm();
    if (ai.baseUrl) await ensureOriginPermission(ai.baseUrl);
    const out = el('ai-test-result');
    out.textContent = '...';
    const res = await chrome.runtime.sendMessage({ type: 'castdeck-test-ai', aiConfig: ai });
    out.textContent = res && res.ok
      ? tr('aiTestOk', { model: res.model || ai.model })
      : tr('aiTestFail', { error: (res && res.error) || 'error' });
  });

  el('btn-export').addEventListener('click', async () => {
    const backup = await storage.exportBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `castdeck-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  el('btn-import').addEventListener('click', () => el('import-file').click());
  el('import-file').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      state = await storage.importBackup(parsed);
      activeCharId = state.characters[0]?.id || null;
      mode = activeCharId ? 'char' : 'welcome';
      render();
      notify(tr('savedOk'));
    } catch (err) {
      notify(err?.message || String(err), true);
    }
    e.target.value = '';
  });

  storage.loadState().then((loaded) => {
    state = loaded;
    lang = i18n.resolveLang(state.settings?.lang);
    if (state.characters.length) {
      activeCharId = state.characters[0].id;
      mode = 'char';
    } else {
      mode = 'welcome';
    }
    render();
  });
})();
