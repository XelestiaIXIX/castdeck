(function exposeBackground(root, factory) {
  if (typeof importScripts === 'function' && !root.CastDeckStorage) {
    try { importScripts('storage.js'); } catch { /* ignore in non-worker contexts */ }
  }
  const storage = (root && root.CastDeckStorage)
    || (typeof require === 'function' ? require('./storage.js') : null);
  const api = factory(root, storage);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.CastDeckBackground = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function createBackground(root, storage) {
  'use strict';

  function extractJsonObject(rawText) {
    const text = String(rawText || '').trim();
    if (!text) throw new Error('Empty AI response');
    const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const candidate = fenced ? fenced[1].trim() : text;
    try {
      return JSON.parse(candidate);
    } catch {
      const start = candidate.indexOf('{');
      const end = candidate.lastIndexOf('}');
      if (start >= 0 && end > start) {
        return JSON.parse(candidate.slice(start, end + 1));
      }
      throw new Error('Could not parse JSON from AI response');
    }
  }

  function buildSystemPrompt() {
    return [
      'You analyze an image-generation prompt against a list of character reference sheets.',
      'Your job is to find genuine trait conflicts (isolating subjects carefully in multi-character scenes!).',
      'For example, if Aria has silver hair and Kael has espresso hair, the prompt "Aria wears glasses, Kael has blonde hair" is ONLY a hair conflict for Kael, NOT Aria.',
      'Respond with strict JSON only matching this schema:',
      '{',
      '  "conflicts": [',
      '    {',
      '      "charId": "string",',
      '      "traitId": "string",',
      '      "match": "exact substring from user prompt that conflicts",',
      '      "reason": "short explanation"',
      '    }',
      '  ],',
      '  "framing": "auto" | "portrait" | "upper_body" | "full_body" | "profile",',
      '  "suggestedVariants": { "<charId>": "<variantTag>" }',
      '}',
      'If there are no conflicts, return "conflicts": []. Do not hallucinate substrings that are not present verbatim in the prompt.'
    ].join('\n');
  }

  function normalizeAiConflicts(rawList, prompt, characters) {
    const text = String(prompt || '');
    const byId = new Map((characters || []).map((c) => [c.id, c]));
    const out = [];
    for (const item of Array.isArray(rawList) ? rawList : []) {
      if (!item || typeof item !== 'object') continue;
      const char = byId.get(item.charId);
      const matchText = String(item.match || '').trim();
      if (!char || !matchText) continue;
      const idx = text.indexOf(matchText);
      if (idx < 0) continue;
      const trait = (char.traits || []).find((t) => t.id === item.traitId) || null;
      const label = trait ? ((trait.label && (trait.label.en || trait.label.zh)) || trait.id) : (item.reason || 'Conflict');
      const against = trait ? ((trait.defaultText && (trait.defaultText.en || trait.defaultText.zh)) || '') : '';
      out.push({
        id: `${char.id}:${trait ? trait.id : 'ai'}:${matchText.toLowerCase()}`,
        rule: `${char.id}:${trait ? trait.id : 'ai'}`,
        charId: char.id,
        charName: char.name,
        traitId: trait ? trait.id : '',
        label: `${char.name} · ${label}`,
        match: matchText,
        against,
        others: [],
        removal: { start: idx, end: idx + matchText.length, text: matchText }
      });
    }
    return out;
  }

  async function callAiProvider(aiConfig, userContent, deps = {}) {
    const fetchFn = deps.fetch || root.fetch;
    if (typeof fetchFn !== 'function') throw new Error('fetch is unavailable');
    const AbortCtrl = deps.AbortController || root.AbortController;
    const timeoutMs = Math.max(1000, Math.min(60000, Number(aiConfig.timeoutMs) || 10000));
    const controller = typeof AbortCtrl === 'function' ? new AbortCtrl() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

    try {
      const provider = aiConfig.provider === 'gemini' ? 'gemini' : 'openai';
      const baseUrl = String(aiConfig.baseUrl || '').replace(/\/+$/, '');
      const model = String(aiConfig.model || (provider === 'gemini' ? 'gemini-2.0-flash' : 'gpt-4o-mini')).trim();
      const apiKey = String(aiConfig.apiKey || '').trim();
      if (!apiKey) throw new Error('Missing API key');

      if (provider === 'gemini') {
        const rootUrl = baseUrl || 'https://generativelanguage.googleapis.com/v1beta';
        const endpoint = `${rootUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const response = await fetchFn(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: buildSystemPrompt() }] },
            contents: [{ role: 'user', parts: [{ text: userContent }] }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0 }
          }),
          signal: controller ? controller.signal : undefined
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error((data.error && data.error.message) || `HTTP ${response.status}`);
        }
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
        return { parsed: extractJsonObject(text), model };
      }

      const rootUrl = baseUrl || 'https://api.openai.com/v1';
      const endpoint = /\/chat\/completions$/i.test(rootUrl) ? rootUrl : `${rootUrl}/chat/completions`;
      const response = await fetchFn(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model,
          temperature: 0,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: buildSystemPrompt() },
            { role: 'user', content: userContent }
          ]
        }),
        signal: controller ? controller.signal : undefined
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error((data.error && data.error.message) || `HTTP ${response.status}`);
      }
      const text = data.choices?.[0]?.message?.content || '';
      return { parsed: extractJsonObject(text), model };
    } catch (error) {
      if (error && error.name === 'AbortError') {
        throw new Error('Request timed out');
      }
      throw error;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function analyzeConflictsWithAi(payload = {}, deps = {}) {
    const state = deps.settings
      ? { settings: deps.settings }
      : (storage ? await storage.loadState(deps.store) : { settings: { ai: { enabled: false } } });
    const ai = (state.settings && state.settings.ai) || {};
    if (!ai.enabled || !String(ai.apiKey || '').trim()) {
      return { ok: false, skipped: true, reason: 'AI check disabled' };
    }

    const prompt = String(payload.prompt || '');
    const characters = Array.isArray(payload.characters) ? payload.characters : [];
    if (!prompt.trim() || !characters.length) {
      return { ok: true, source: 'ai', model: ai.model || '', conflicts: [], framing: 'auto', suggestedVariants: {} };
    }

    const summary = characters.map((c) => ({
      id: c.id,
      name: c.name,
      aliases: c.aliases || [],
      traits: (c.traits || []).map((t) => ({
        id: t.id,
        label: t.label,
        defaultText: t.defaultText,
        conflictKeywords: t.conflictKeywords || []
      })),
      variants: [...new Set((c.assets || []).filter((a) => a.slot === 'face' || a.slot === 'combo').map((a) => a.variantTag).filter(Boolean))]
    }));

    const userContent = JSON.stringify({ prompt, characters: summary, locked: payload.locked || {} });
    try {
      const { parsed, model } = await callAiProvider(ai, userContent, deps);
      return {
        ok: true,
        source: 'ai',
        model,
        conflicts: normalizeAiConflicts(parsed.conflicts, prompt, characters),
        framing: ['portrait', 'upper_body', 'full_body', 'profile'].includes(parsed.framing) ? parsed.framing : 'auto',
        suggestedVariants: (parsed.suggestedVariants && typeof parsed.suggestedVariants === 'object') ? parsed.suggestedVariants : {}
      };
    } catch (error) {
      return { ok: false, skipped: false, error: (error && error.message) || String(error) };
    }
  }

  async function testAiConnection(aiConfig, deps = {}) {
    const ai = aiConfig || {};
    try {
      const { model } = await callAiProvider(ai, JSON.stringify({ prompt: 'Aria smiling', characters: [] }), deps);
      return { ok: true, model };
    } catch (error) {
      return { ok: false, error: (error && error.message) || String(error) };
    }
  }

  if (root && root.chrome && root.chrome.runtime && root.chrome.runtime.onMessage) {
    root.chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (!message || !message.type) return false;
      if (message.type === 'castdeck-check-conflicts') {
        analyzeConflictsWithAi(message).then(sendResponse);
        return true;
      }
      if (message.type === 'castdeck-test-ai') {
        testAiConnection(message.aiConfig).then(sendResponse);
        return true;
      }
      return false;
    });
  }

  return {
    extractJsonObject,
    normalizeAiConflicts,
    analyzeConflictsWithAi,
    testAiConnection
  };
});
