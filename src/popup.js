(function exposePopup(root, factory) {
  const i18n = (root && root.CastDeckI18n)
    || (typeof require === 'function' ? require('./i18n.js') : null);
  const presets = (root && root.CastDeckPresets)
    || (typeof require === 'function' ? require('./presets.js') : null);
  const storage = (root && root.CastDeckStorage)
    || (typeof require === 'function' ? require('./storage.js') : null);
  const api = factory(root, i18n, presets, storage);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.CastDeckPopup = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function createPopup(root, i18n, presets, storage) {
  'use strict';

  const SHOT_DIMS = ['lens', 'camera', 'composition', 'pose', 'expression', 'space', 'ratio'];
  const TARGET_URLS = /^https:\/\/(chatgpt\.com|chat\.openai\.com|gemini\.google\.com|pixai\.art)\//i;

  function collectOverrides(values, castOrder, variants, lang = 'en', rand = Math.random) {
    const shot = {};
    const rolled = [];
    const modelPicked = [];
    const overrides = {
      refMode: values.refMode || 'auto',
      framing: values.framing || 'auto',
      profile: values.profile || 'auto',
      body: values.body || 'auto',
      count: Math.max(1, Math.min(8, Number(values.count) || 1)),
      creative: {
        outfit: values.creativeOutfit !== false,
        pose: values.creativePose !== false,
        scene: values.creativeScene !== false
      }
    };

    if (Array.isArray(castOrder) && castOrder.length) overrides.cast = castOrder.slice();
    if (variants && Object.keys(variants).length) overrides.variants = { ...variants };

    for (const [axis, field] of [['medium', 'style'], ['mood', 'styleMood']]) {
      const val = values[field];
      if (!val || val === 'auto' || val === 'none') continue;
      if (val === presets.RANDOM_KEY) {
        const picked = presets.roll(axis, rand);
        overrides[field] = picked;
        const found = presets.findStyle(axis, picked);
        if (found) rolled.push(found.label[lang] || found.label.en);
      } else {
        overrides[field] = val;
      }
    }

    for (const dim of SHOT_DIMS) {
      const val = values[dim];
      if (!val || val === 'auto' || val === 'none') continue;
      const spec = presets.SHOTS[dim];
      if (val === presets.RANDOM_KEY) {
        const picked = presets.roll(dim, rand);
        shot[dim] = picked;
        const item = presets.findShotItem(dim, picked);
        if (item) rolled.push(item.label[lang] || item.label.en);
      } else if (val === presets.MODEL_KEY) {
        shot[dim] = presets.MODEL_KEY;
        if (spec) modelPicked.push(spec.label[lang] || spec.label.en);
      } else {
        shot[dim] = val;
      }
    }

    if (Object.keys(shot).length) overrides.shot = shot;
    return { overrides, rolled, modelPicked };
  }

  function initDom() {
    const doc = root.document;
    if (!doc || !doc.getElementById('popup-body')) return;

    let state = storage.defaultState();
    let lang = i18n.resolveLang('auto');
    const castOrder = [];
    const variants = {};

    const tr = (key, vars = {}) => i18n.t(key, vars, lang);
    const setStatus = (msg, isError = false) => {
      const el = doc.getElementById('status');
      if (!el) return;
      el.textContent = msg;
      el.classList.toggle('error', Boolean(isError));
    };

    function applyStaticI18n() {
      for (const el of doc.querySelectorAll('[data-i18n]')) {
        el.textContent = tr(el.dataset.i18n);
      }
      const langBtn = doc.getElementById('btn-lang');
      if (langBtn) langBtn.textContent = lang === 'zh' ? 'EN' : '中文';
    }

    function fillStyleSelect(id, axis) {
      const sel = doc.getElementById(id);
      if (!sel) return;
      const prev = sel.value;
      sel.innerHTML = '';
      sel.add(new Option(tr('noneOpt'), ''));
      sel.add(new Option(tr('randomOpt'), presets.RANDOM_KEY));
      for (const item of presets.STYLES[axis] || []) {
        sel.add(new Option(item.label[lang] || item.label.en, item.key));
      }
      sel.value = prev || '';
    }

    function fillShotSelect(dim) {
      const sel = doc.getElementById(dim);
      const spec = presets.SHOTS[dim];
      if (!sel || !spec) return;
      const prev = sel.value;
      sel.innerHTML = '';
      sel.add(new Option(tr('autoOpt'), ''));
      if (presets.RANDOMIZABLE_DIMS.includes(dim)) {
        sel.add(new Option(tr('randomOpt'), presets.RANDOM_KEY));
      }
      if (presets.MODEL_CHOICE_DIMS.includes(dim)) {
        sel.add(new Option(tr('modelChoiceOpt'), presets.MODEL_KEY));
      }
      for (const item of spec.items) {
        sel.add(new Option(item.label[lang] || item.label.en, item.key));
      }
      sel.value = prev || '';
    }

    function renderSelects() {
      fillStyleSelect('style', 'medium');
      fillStyleSelect('styleMood', 'mood');
      for (const dim of SHOT_DIMS) fillShotSelect(dim);
    }

    function renderVariantRows() {
      const wrap = doc.getElementById('variant-rows');
      if (!wrap) return;
      wrap.innerHTML = '';
      const activeIds = castOrder.length ? castOrder : state.characters.map((c) => c.id);
      for (const id of activeIds) {
        const char = state.characters.find((c) => c.id === id);
        if (!char) continue;
        const faceVariants = (char.assets || []).filter((a) => a.slot === 'face' || a.slot === 'combo');
        const tags = [...new Set(faceVariants.map((a) => a.variantTag).filter(Boolean))];
        if (tags.length <= 1) continue;
        const label = doc.createElement('label');
        const span = doc.createElement('span');
        span.textContent = tr('variantLabel', { name: char.name });
        const sel = doc.createElement('select');
        sel.add(new Option(tr('variantAuto'), 'auto'));
        for (const tag of tags) sel.add(new Option(tag, tag));
        sel.value = variants[char.id] || 'auto';
        sel.addEventListener('change', () => {
          if (sel.value === 'auto') delete variants[char.id];
          else variants[char.id] = sel.value;
        });
        label.appendChild(span);
        label.appendChild(sel);
        wrap.appendChild(label);
      }
    }

    function renderCast() {
      const emptyEl = doc.getElementById('empty-state');
      const controlsEl = doc.getElementById('controls-wrap');
      const chipsEl = doc.getElementById('cast-chips');
      const orderEl = doc.getElementById('cast-order');
      const hasChars = state.characters.length > 0;
      emptyEl.classList.toggle('hidden', hasChars);
      controlsEl.classList.toggle('hidden', !hasChars);
      if (!hasChars) return;

      chipsEl.innerHTML = '';
      for (const char of state.characters) {
        const orderIdx = castOrder.indexOf(char.id);
        const btn = doc.createElement('button');
        btn.type = 'button';
        btn.className = `cast-chip${orderIdx >= 0 ? ' active' : ''}`;
        if (orderIdx >= 0) {
          const badge = doc.createElement('span');
          badge.className = 'badge';
          badge.textContent = String(orderIdx + 1);
          btn.appendChild(badge);
        }
        btn.appendChild(doc.createTextNode(char.name));
        btn.addEventListener('click', () => {
          const idx = castOrder.indexOf(char.id);
          if (idx >= 0) castOrder.splice(idx, 1);
          else castOrder.push(char.id);
          renderCast();
        });
        chipsEl.appendChild(btn);
      }

      if (castOrder.length) {
        const names = castOrder.map((id) => state.characters.find((c) => c.id === id)?.name || id);
        orderEl.textContent = tr('loadOrder', { order: names.join(' → ') });
      } else {
        orderEl.textContent = tr('loadOrderEmpty');
      }
      renderVariantRows();
    }

    function readFormValues() {
      return {
        refMode: doc.getElementById('refMode').value,
        framing: doc.getElementById('framing').value,
        profile: doc.getElementById('profile').value,
        body: doc.getElementById('body').value,
        style: doc.getElementById('style').value,
        styleMood: doc.getElementById('styleMood').value,
        lens: doc.getElementById('lens').value,
        camera: doc.getElementById('camera').value,
        composition: doc.getElementById('composition').value,
        pose: doc.getElementById('pose').value,
        expression: doc.getElementById('expression').value,
        space: doc.getElementById('space').value,
        ratio: doc.getElementById('ratio').value,
        count: doc.getElementById('count').value,
        creativeOutfit: doc.getElementById('creativeOutfit').checked,
        creativePose: doc.getElementById('creativePose').checked,
        creativeScene: doc.getElementById('creativeScene').checked
      };
    }

    async function sendAction(msgType) {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab || !tab.id || !TARGET_URLS.test(tab.url || '')) {
        setStatus(tr('errPopupNoTab'), true);
        return;
      }
      const { overrides, rolled, modelPicked } = collectOverrides(readFormValues(), castOrder, variants, lang);
      const buttons = ['btn-run-all', 'btn-run-refs', 'btn-run-text'].map((id) => doc.getElementById(id));
      buttons.forEach((b) => { if (b) b.disabled = true; });
      setStatus(tr('btnWorking'));
      try {
        const res = await chrome.tabs.sendMessage(tab.id, { type: msgType, overrides });
        if (!res) {
          setStatus(tr('errPopupReload'), true);
          return;
        }
        if (res.pending === 'conflicts') {
          setStatus(tr('statusPendingConflicts', { count: res.count }));
          return;
        }
        if (!res.ok) {
          setStatus(res.error || tr('errPopupReload'), true);
          return;
        }
        const notes = [tr('statusReady')];
        if (rolled.length) notes.push(tr('statusRolled', { items: rolled.join(', ') }));
        if (modelPicked.length) notes.push(tr('statusModelChoice', { items: modelPicked.join(', ') }));
        setStatus(notes.join(' · '));
      } catch {
        setStatus(tr('errPopupReload'), true);
      } finally {
        buttons.forEach((b) => { if (b) b.disabled = false; });
      }
    }

    function openOptions() {
      if (chrome.runtime.openOptionsPage) chrome.runtime.openOptionsPage();
      else chrome.tabs.create({ url: chrome.runtime.getURL('src/options.html') });
    }

    async function loadAndRender() {
      state = await storage.loadState();
      lang = i18n.resolveLang(state.settings?.lang);
      doc.getElementById('creativeOutfit').checked = state.settings?.creative?.outfit !== false;
      doc.getElementById('creativePose').checked = state.settings?.creative?.pose !== false;
      doc.getElementById('creativeScene').checked = state.settings?.creative?.scene !== false;
      applyStaticI18n();
      renderSelects();
      renderCast();
      setStatus(tr('statusReady'));
    }

    doc.getElementById('btn-manage').addEventListener('click', openOptions);
    doc.getElementById('btn-add-first').addEventListener('click', openOptions);
    doc.getElementById('btn-load-demo').addEventListener('click', async () => {
      await storage.installDemoCast();
      await loadAndRender();
      setStatus(tr('errDemoLoaded'));
    });
    doc.getElementById('btn-lang').addEventListener('click', async () => {
      const next = lang === 'zh' ? 'en' : 'zh';
      state.settings.lang = next;
      await storage.saveState(state);
      lang = next;
      applyStaticI18n();
      renderSelects();
      renderCast();
    });
    doc.getElementById('btn-all-model').addEventListener('click', () => {
      for (const dim of ['lens', 'camera', 'composition', 'pose', 'expression']) {
        const el = doc.getElementById(dim);
        if (el) el.value = presets.MODEL_KEY;
      }
    });
    doc.getElementById('btn-reset-shots').addEventListener('click', () => {
      for (const dim of SHOT_DIMS) {
        const el = doc.getElementById(dim);
        if (el) el.value = '';
      }
    });
    doc.getElementById('btn-run-all').addEventListener('click', () => sendAction('castdeck-director-refs'));
    doc.getElementById('btn-run-refs').addEventListener('click', () => sendAction('castdeck-refs-only'));
    doc.getElementById('btn-run-text').addEventListener('click', () => sendAction('castdeck-director-only'));

    loadAndRender().catch((err) => setStatus(err?.message || String(err), true));
  }

  if (root && root.document && typeof root.document.addEventListener === 'function') {
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', initDom);
    else initDom();
  }

  return { collectOverrides, SHOT_DIMS, TARGET_URLS };
});
