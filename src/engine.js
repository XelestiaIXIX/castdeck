(function exposeEngine(root, factory) {
  const presets = (root && root.CastDeckPresets)
    || (typeof require === 'function' ? require('./presets.js') : null);
  const i18n = (root && root.CastDeckI18n)
    || (typeof require === 'function' ? require('./i18n.js') : null);
  const api = factory(presets, i18n);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.CastDeckEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function createEngine(presets, i18n) {
  'use strict';

  const PIXAI_MAX_SLOTS = 6;
  const BODY_RE = /\b(full[\s-]?body|head[\s-]?to[\s-]?toe|upper[\s-]?body|half[\s-]?body|waist[\s-]?up|thigh[\s-]?up|standing|sitting|seated|walking|running|pose|outfit|dress|coat|suit|shoes|boots|back view|rear view)\b|全身|半身|立绘|站姿|坐姿|走姿|动作|姿势|换装|穿着|礼服|长裙|外套|西装|背影|背面|过膝|从头到脚|上半身|立ち絵|立ち姿|座り姿|後ろ姿|衣装|전신|상반신|반신|스탠딩|전신샷|앉은|뒷모습|의상/i;
  const PROFILE_RE = /\b(side[\s-]?profile|profile view|strict profile|90[\s-]?degree|from the side|looking sideways)\b|侧脸|侧面|正侧|侧颜|侧影|侧身看|横顔|側面|옆모습|옆얼굴|측면/i;
  const PORTRAIT_RE = /\b(close[\s-]?up|headshot|portrait|avatar|bust shot)\b|头像|特写|大头|近景|证件照|顔アップ|バストアップ|클로즈업|두상|증명사진/i;

  function escapeRegExp(value) {
    return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function keywordMatches(text, keyword) {
    const src = String(text || '');
    const kw = String(keyword || '').trim();
    if (!kw) return false;
    if (/^[a-z0-9 _-]+$/i.test(kw)) {
      const re = new RegExp(`(?<![a-z0-9])${escapeRegExp(kw)}(?![a-z0-9])`, 'i');
      return re.test(src);
    }
    return src.toLowerCase().includes(kw.toLowerCase());
  }

  function keywordRange(text, keyword) {
    const src = String(text || '');
    const kw = String(keyword || '').trim();
    if (!kw) return null;
    if (/^[a-z0-9 _-]+$/i.test(kw)) {
      const re = new RegExp(`(?<![a-z0-9])${escapeRegExp(kw)}(?![a-z0-9])`, 'i');
      const m = re.exec(src);
      return m ? { start: m.index, end: m.index + m[0].length, text: m[0] } : null;
    }
    const idx = src.toLowerCase().indexOf(kw.toLowerCase());
    if (idx < 0) return null;
    return { start: idx, end: idx + kw.length, text: src.slice(idx, idx + kw.length) };
  }

  function detectCast(prompt, characters, explicitCastIds) {
    const list = Array.isArray(characters) ? characters : [];
    if (!list.length) return [];
    const byId = new Map(list.map((c) => [c.id, c]));

    if (Array.isArray(explicitCastIds) && explicitCastIds.length) {
      const picked = [];
      for (const id of explicitCastIds) {
        const char = byId.get(id);
        if (char && !picked.includes(char)) picked.push(char);
      }
      if (picked.length) return picked;
    }

    const found = [];
    for (const char of list) {
      const terms = [char.name, ...(Array.isArray(char.aliases) ? char.aliases : [])].filter(Boolean);
      if (terms.some((term) => keywordMatches(prompt, term))) {
        found.push(char);
      }
    }
    if (found.length) return found;

    const defaults = list.filter((c) => c.isDefault);
    if (defaults.length) return [defaults[0]];
    if (list.length === 1) return [list[0]];
    return [];
  }

  function detectFraming(prompt, requestedFraming = 'auto') {
    if (requestedFraming && requestedFraming !== 'auto') return requestedFraming;
    const text = String(prompt || '');
    if (PROFILE_RE.test(text)) return 'profile';
    if (BODY_RE.test(text)) return 'full_body';
    if (PORTRAIT_RE.test(text)) return 'portrait';
    return 'auto';
  }

  function pickBestAsset(assets, prompt, variantTag) {
    if (!assets.length) return null;
    if (variantTag && variantTag !== 'auto') {
      const exact = assets.find((a) => a.variantTag === variantTag || a.id === variantTag);
      if (exact) return exact;
    }
    const keywordHit = assets.find((a) =>
      Array.isArray(a.triggerKeywords) && a.triggerKeywords.some((kw) => keywordMatches(prompt, kw))
    );
    if (keywordHit) return keywordHit;
    return assets.find((a) => a.defaultRule === 'always')
      || assets.find((a) => a.variantTag === 'default')
      || assets[0];
  }

  function selectAssets(prompt, characters, options = {}) {
    if (options.refMode === 'none') return [];
    const cast = detectCast(prompt, characters, options.cast);
    if (!cast.length) return [];

    const framing = detectFraming(prompt, options.framing);
    const shotWantsBody = Boolean(presets && presets.shotWantsBody && presets.shotWantsBody(options.shot));
    const wantsBody = options.body === 'on'
      || (options.body !== 'off' && (framing === 'full_body' || framing === 'upper_body' || shotWantsBody));
    const wantsProfile = options.profile === 'on'
      || (options.profile !== 'off' && (framing === 'profile' || PROFILE_RE.test(String(prompt || ''))));
    const isGemini = options.target === 'gemini';
    const variants = options.variants && typeof options.variants === 'object' ? options.variants : {};

    const selected = [];
    for (const char of cast) {
      const assets = Array.isArray(char.assets) ? char.assets : [];
      if (!assets.length) continue;

      const wrap = (asset) => ({
        ...asset,
        charId: char.id,
        charName: char.name
      });

      const combos = assets.filter((a) => a.slot === 'combo');
      const faces = assets.filter((a) => a.slot === 'face');
      const profiles = assets.filter((a) => a.slot === 'profile');
      const bodies = assets.filter((a) => a.slot === 'body');
      const extras = assets.filter((a) => a.slot === 'extra');

      const comboKeywordHit = combos.find((a) =>
        Array.isArray(a.triggerKeywords) && a.triggerKeywords.some((kw) => keywordMatches(prompt, kw))
      );
      const useCombo = combos.length > 0 && (options.refMode === 'combo' || Boolean(comboKeywordHit));

      if (useCombo) {
        const chosenCombo = pickBestAsset(combos, prompt, variants[char.id]);
        if (chosenCombo) selected.push(wrap(chosenCombo));
      } else {
        const face = pickBestAsset(faces, prompt, variants[char.id]);
        const body = wantsBody ? pickBestAsset(bodies, prompt) : null;
        // Gemini anti-shrinking: put body reference before face reference and skip profile unless forced
        const includeProfile = isGemini
          ? (options.profile === 'on')
          : wantsProfile;
        const profile = includeProfile ? pickBestAsset(profiles, prompt) : null;

        if (isGemini && body && face) {
          selected.push(wrap(body));
          selected.push(wrap(face));
        } else {
          if (face) selected.push(wrap(face));
          if (profile) selected.push(wrap(profile));
          if (body) selected.push(wrap(body));
        }
      }

      for (const extra of extras) {
        const hit = Array.isArray(extra.triggerKeywords)
          && extra.triggerKeywords.some((kw) => keywordMatches(prompt, kw));
        if (extra.defaultRule === 'always' || (extra.defaultRule === 'on_keyword' && hit)) {
          selected.push(wrap(extra));
        }
      }
    }

    return selected;
  }

  function sanitizeToken(value) {
    return String(value || 'item')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 24) || 'item';
  }

  function libraryAttachName(asset) {
    const owner = sanitizeToken(asset.charName || asset.charId || 'char');
    const slot = sanitizeToken(asset.slot || 'ref');
    const variant = sanitizeToken(asset.variantTag || 'base');
    const hash = sanitizeToken(asset.sha256Prefix || '000000').slice(0, 6);
    return `CastDeck_${owner}_${slot}_${variant}_${hash}`;
  }

  function pixaiPlaceholder(slotNumber, lang = 'en') {
    if (lang === 'zh') return `@图片${slotNumber}`;
    if (lang === 'ja') return `@画像${slotNumber}`;
    if (lang === 'ko') return `@이미지${slotNumber}`;
    return `@Image${slotNumber}`;
  }

  function pixaiSlotPlan(existingCount, neededCount, reusedSlots) {
    const used = Math.max(0, Number(existingCount) || 0);
    const need = Math.max(0, Number(neededCount) || 0);
    if (Array.isArray(reusedSlots) && reusedSlots.length === need && reusedSlots.every((n) => n >= 1 && n <= used)) {
      return { slots: reusedSlots.slice(), upload: false, error: null };
    }
    const available = Math.max(0, PIXAI_MAX_SLOTS - used);
    if (need > available) {
      return { slots: [], upload: false, error: 'errPixaiSlotsFull', available, needed: need };
    }
    const slots = [];
    for (let i = 0; i < need; i += 1) slots.push(used + i + 1);
    return { slots, upload: true, error: null };
  }

  function findLocalConflicts(prompt, selectedCharacters, lang = 'en') {
    const text = String(prompt || '');
    const cast = Array.isArray(selectedCharacters) ? selectedCharacters : [];
    const conflicts = [];
    const tr = (key, vars) => (i18n ? i18n.t(key, vars, lang) : key);
    const pick = (loc) => (i18n ? i18n.pickText(loc, lang) : (typeof loc === 'string' ? loc : ''));

    for (const char of cast) {
      const traits = Array.isArray(char.traits) ? char.traits : [];
      const others = cast.filter((c) => c.id !== char.id).map((c) => c.name);
      for (const trait of traits) {
        const keywords = Array.isArray(trait.conflictKeywords) ? trait.conflictKeywords : [];
        for (const kw of keywords) {
          const hit = keywordRange(text, kw);
          if (!hit) continue;
          const label = pick(trait.label) || trait.id;
          const against = pick(trait.defaultText);
          conflicts.push({
            id: `${char.id}:${trait.id}:${hit.text.toLowerCase()}`,
            rule: `${char.id}:${trait.id}`,
            charId: char.id,
            charName: char.name,
            traitId: trait.id,
            label: `${char.name} · ${label}`,
            match: hit.text,
            against,
            others: others.length ? others : [],
            originalEffect: tr('conflictOriginalEffect'),
            defaultEffect: tr('conflictDefaultEffect'),
            removal: {
              start: hit.start,
              end: hit.end,
              text: hit.text
            }
          });
          break;
        }
      }
    }
    return conflicts;
  }

  function applyConflictRemovals(prompt, removals) {
    const text = String(prompt || '');
    if (!Array.isArray(removals) || !removals.length) return text;
    const sorted = removals
      .map((item) => item.removal || item)
      .filter((r) => r && Number.isFinite(r.start) && Number.isFinite(r.end) && r.end > r.start)
      .sort((a, b) => b.start - a.start);
    let out = text;
    for (const r of sorted) {
      if (out.slice(r.start, r.end) !== r.text) {
        const fallbackIdx = out.indexOf(r.text);
        if (fallbackIdx < 0) continue;
        out = out.slice(0, fallbackIdx) + out.slice(fallbackIdx + r.text.length);
      } else {
        out = out.slice(0, r.start) + out.slice(r.end);
      }
    }
    return out
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\s+([,.;:!?，。；：！？])/g, '$1')
      .replace(/([,，、;；])\s*([,，、;；])+/g, '$1')
      .replace(/^\s*[,，、;；]\s*/gm, '')
      .trim();
  }

  function resolveConflicts(prompt, conflicts, choices = {}) {
    const removals = [];
    const suppressedTraits = {};
    for (const conflict of Array.isArray(conflicts) ? conflicts : []) {
      const choice = choices[conflict.id] === 'default' ? 'default' : 'original';
      if (choice === 'default') {
        removals.push(conflict);
      } else {
        if (!suppressedTraits[conflict.charId]) suppressedTraits[conflict.charId] = [];
        if (conflict.traitId && !suppressedTraits[conflict.charId].includes(conflict.traitId)) {
          suppressedTraits[conflict.charId].push(conflict.traitId);
        }
      }
    }
    return {
      prompt: applyConflictRemovals(prompt, removals),
      removals,
      suppressedTraits
    };
  }

  return {
    PIXAI_MAX_SLOTS,
    keywordMatches,
    keywordRange,
    detectCast,
    detectFraming,
    selectAssets,
    libraryAttachName,
    pixaiPlaceholder,
    pixaiSlotPlan,
    findLocalConflicts,
    applyConflictRemovals,
    resolveConflicts
  };
});
