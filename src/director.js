(function exposeDirector(root, factory) {
  const presets = (root && root.CastDeckPresets)
    || (typeof require === 'function' ? require('./presets.js') : null);
  const i18n = (root && root.CastDeckI18n)
    || (typeof require === 'function' ? require('./i18n.js') : null);
  const api = factory(presets, i18n);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.CastDeckDirector = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function createDirector(presets, i18n) {
  'use strict';

  const VERSION = '0.1.0';
  const EN_START = `\n\n[CastDeck Director v${VERSION} — start]\n`;
  const EN_END = '\n[CastDeck Director — end]';
  const ZH_START = `\n\n【CastDeck 导演助手 v${VERSION}｜规则开始】\n`;
  const ZH_END = '\n【CastDeck 导演助手｜规则结束】';
  const GEMINI_START = `[Image requirements v${VERSION} — start]\n`;
  const GEMINI_END = '\n[Image requirements — end]';
  const GEMINI_GAP = '\n\n';

  const BLOCKS = [
    { start: /\n\n\[CastDeck Director v\d+\.\d+\.\d+ — start\]\n/u, end: EN_END, gap: /^\n+n=\d+(?=\r?\n|$)/ },
    { start: /\n\n【CastDeck 导演助手 v\d+\.\d+\.\d+｜规则开始】\n/u, end: ZH_END, gap: /^\n+n=\d+(?=\r?\n|$)/ },
    { start: /^\[Image requirements v\d+\.\d+\.\d+ — start\]\n/u, end: GEMINI_END, gap: /^\n{0,2}/ }
  ];

  function pick(localized, lang) {
    if (i18n) return i18n.pickText(localized, lang);
    if (typeof localized === 'string') return localized;
    return (localized && (localized[lang] || localized.en || localized.zh)) || '';
  }

  function stripDirectorBlock(value) {
    const text = String(value || '');
    for (const block of BLOCKS) {
      const match = block.start.exec(text);
      if (!match) continue;
      const start = match.index;
      const end = text.indexOf(block.end, start + match[0].length);
      if (end < 0) {
        throw new Error('Incomplete CastDeck director block. Please undo your edit or remove the block before retrying.');
      }
      let rest = text.slice(end + block.end.length);
      if (block.gap) rest = rest.replace(block.gap, '');
      return text.slice(0, start) + rest;
    }
    return text;
  }

  function buildReferenceLines(assets, options, lang) {
    const target = options.target || 'chatgpt';
    const lines = [];
    assets.forEach((asset, index) => {
      const refTag = target === 'gemini'
        ? `Image ${index + 1}`
        : (target === 'pixai' && asset.attachName
          ? asset.attachName
          : (asset.attachName || asset.filename || `ref-${index + 1}.png`));
      const role = pick(asset.role, lang) || `${asset.charName || ''} ${asset.slot} reference`.trim();
      const scope = pick(asset.scope, lang);
      const sep = lang === 'zh' ? '：' : ': ';
      const join = lang === 'zh' ? '。' : '. ';
      lines.push(`- ${refTag}${sep}${role}${scope ? join + scope : ''}`);
    });
    return lines;
  }

  function buildCharacterLines(characters, suppressedTraits, lang) {
    const lines = [];
    for (const char of characters || []) {
      const brief = pick(char.identityBrief, lang);
      const suppressed = new Set((suppressedTraits && suppressedTraits[char.id]) || []);
      const activeTraits = (char.traits || [])
        .filter((trait) => !suppressed.has(trait.id))
        .map((trait) => pick(trait.defaultText, lang))
        .filter(Boolean);
      const parts = [];
      if (brief) parts.push(brief);
      if (activeTraits.length) {
        const sep = lang === 'zh' ? '，' : ', ';
        const prefix = lang === 'zh' ? '默认特征：' : 'Default traits: ';
        parts.push(prefix + activeTraits.join(sep) + (lang === 'zh' ? '。' : '.'));
      }
      if (parts.length) {
        const sep = lang === 'zh' ? '：' : ': ';
        lines.push(`- ${char.name}${sep}${parts.join(' ')}`);
      }
    }
    return lines;
  }

  function buildStyleLines(options, lang) {
    if (!presets) return [];
    const lines = [];
    for (const axis of ['medium', 'mood']) {
      const key = axis === 'medium' ? options.style : options.styleMood;
      if (!key || key === 'auto' || key === 'none') continue;
      const recipe = presets.findStyle(axis, key);
      if (recipe) lines.push(recipe[lang] || recipe.en);
    }
    return lines;
  }

  function buildShotLines(options, lang) {
    if (!presets || !options.shot || typeof options.shot !== 'object') return { lines: [], hasModelChoice: false };
    const lines = [];
    let hasModelChoice = false;
    for (const dim of presets.SHOT_ORDER) {
      const val = options.shot[dim];
      if (!val || val === 'auto' || val === 'none') continue;
      const spec = presets.SHOTS[dim];
      const item = presets.findShotItem(dim, val);
      if (!spec || !item) continue;
      if (item.isModel) hasModelChoice = true;
      lines.push((spec.prefix[lang] || spec.prefix.en) + (item[lang] || item.en));
    }
    return { lines, hasModelChoice };
  }

  function buildCreativeLine(creative, hasRefs, lang) {
    if (!hasRefs) return '';
    const c = creative || {};
    const rules = [];
    if (c.outfit !== false) {
      rules.push(lang === 'zh'
        ? '服装：若原文未指定服装，请按场景与画风自行设计并画出来，不要照抄参考图的纯色贴身衣'
        : 'Outfit: if unspecified, design an outfit suited to the scene instead of copying plain reference-sheet clothing');
    }
    if (c.pose !== false) {
      rules.push(lang === 'zh'
        ? '姿势：若原文未指定动作，请设计自然生动的姿势，不要照抄僵硬的立正站姿'
        : 'Pose: if unspecified, create a natural pose suited to the moment instead of stiff standing reference poses');
    }
    if (c.scene !== false) {
      rules.push(lang === 'zh'
        ? '场景：若原文未指定背景，请生成有呼吸感的真实环境，不要保留参考图的纯色棚拍底'
        : 'Scene: if unspecified, build an atmospheric environment instead of copying blank studio backdrops');
    }
    return rules.join(lang === 'zh' ? '；' : '; ') + (rules.length ? (lang === 'zh' ? '。' : '.') : '');
  }

  function buildPrompt(userPrompt, options = {}, assets = []) {
    const cleanPrompt = stripDirectorBlock(userPrompt).trim();
    const target = options.target || 'chatgpt';
    const lang = target === 'gemini'
      ? 'en'
      : (target === 'chatgpt' && options.chatgptEnglish !== false
        ? 'en'
        : (options.lang === 'zh' ? 'zh' : 'en'));
    const hasRefs = Array.isArray(assets) && assets.length > 0;
    const bodyLines = [];

    // Priority header
    bodyLines.push(lang === 'zh'
      ? '请直接生成图片。原文明确指定的变化优先于下方全部默认项；未提及的身份特征严格沿用参考图。'
      : 'Generate the image directly. Explicit changes requested in the user prompt override defaults below; unspecified identity details strictly follow the attached references.');

    // Anti-summoning note when user kept prompt overrides
    const refLines = buildReferenceLines(assets, options, lang);
    if (refLines.length) {
      bodyLines.push(lang === 'zh' ? '参考图职责：' : 'Reference sheets:');
      bodyLines.push(...refLines);
    }

    const charLines = buildCharacterLines(options.castCharacters, options.suppressedTraits, lang);
    if (charLines.length) {
      bodyLines.push(lang === 'zh' ? '角色锁定：' : 'Character identity:');
      bodyLines.push(...charLines);
    }

    const styleLines = buildStyleLines(options, lang);
    if (styleLines.length) bodyLines.push(...styleLines);

    const shot = buildShotLines(options, lang);
    if (shot.lines.length) bodyLines.push(...shot.lines);

    const creativeLine = buildCreativeLine(options.creative, hasRefs, lang);
    if (creativeLine) bodyLines.push(creativeLine);

    const count = Math.max(1, Math.min(8, Number(options.count) || 1));
    if (shot.hasModelChoice && count > 1) {
      bodyLines.push(lang === 'zh'
        ? `标着「由你来挑」的几项，这 ${count} 张每张各挑一个不一样的。`
        : `For items marked "your choice", pick a distinct option for each of the ${count} images.`);
    }

    if (target === 'gemini' && count > 1) {
      bodyLines.push(`Generate ${count} distinct variations matching these requirements.`);
    }

    const blockText = bodyLines.join('\n');

    if (target === 'gemini') {
      return `${GEMINI_START}${blockText}${GEMINI_END}${cleanPrompt ? GEMINI_GAP + cleanPrompt : ''}`;
    }

    const start = lang === 'zh' ? ZH_START : EN_START;
    const end = lang === 'zh' ? ZH_END : EN_END;
    const countTail = (target === 'chatgpt' && count > 1) ? `\nn=${count}` : '';
    return `${cleanPrompt}${start}${blockText}${end}${countTail}`;
  }

  return {
    VERSION,
    EN_START,
    EN_END,
    ZH_START,
    ZH_END,
    GEMINI_START,
    GEMINI_END,
    stripDirectorBlock,
    buildPrompt
  };
});
