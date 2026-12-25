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

  const VERSION = '0.2.0';
  const EN_START = `\n\n[CastDeck Director v${VERSION} — start]\n`;
  const EN_END = '\n[CastDeck Director — end]';
  const ZH_START = `\n\n【CastDeck 导演助手 v${VERSION}｜规则开始】\n`;
  const ZH_END = '\n【CastDeck 导演助手｜规则结束】';
  const JA_START = `\n\n【CastDeck ディレクター v${VERSION}｜ルール開始】\n`;
  const JA_END = '\n【CastDeck ディレクター｜ルール終了】';
  const KO_START = `\n\n[CastDeck 디렉터 v${VERSION}｜규칙 시작]\n`;
  const KO_END = '\n[CastDeck 디렉터｜규칙 종료]';
  const GEMINI_START = `[Image requirements v${VERSION} — start]\n`;
  const GEMINI_END = '\n[Image requirements — end]';
  const GEMINI_GAP = '\n\n';

  const BLOCKS = [
    { start: /\n\n\[CastDeck Director v\d+\.\d+\.\d+ — start\]\n/u, end: EN_END, gap: /^\n+n=\d+(?=\r?\n|$)/ },
    { start: /\n\n【CastDeck 导演助手 v\d+\.\d+\.\d+｜规则开始】\n/u, end: ZH_END, gap: /^\n+n=\d+(?=\r?\n|$)/ },
    { start: /\n\n【CastDeck ディレクター v\d+\.\d+\.\d+｜ルール開始】\n/u, end: JA_END, gap: /^\n+n=\d+(?=\r?\n|$)/ },
    { start: /\n\n\[CastDeck 디렉터 v\d+\.\d+\.\d+｜규칙 시작\]\n/u, end: KO_END, gap: /^\n+n=\d+(?=\r?\n|$)/ },
    { start: /^\[Image requirements v\d+\.\d+\.\d+ — start\]\n/u, end: GEMINI_END, gap: /^\n{0,2}/ }
  ];

  const DIRECTOR_COPY = {
    en: {
      start: EN_START,
      end: EN_END,
      sep: ': ',
      join: '. ',
      listSep: ', ',
      ruleSep: '; ',
      period: '.',
      header: 'Generate the image directly. Explicit changes requested in the user prompt override defaults below; unspecified identity details strictly follow the attached references.',
      refsTitle: 'Reference sheets:',
      charsTitle: 'Character identity:',
      traitsPrefix: 'Default traits: ',
      outfit: 'Outfit: if unspecified, design an outfit suited to the scene instead of copying plain reference-sheet clothing',
      pose: 'Pose: if unspecified, create a natural pose suited to the moment instead of stiff standing reference poses',
      scene: 'Scene: if unspecified, build an atmospheric environment instead of copying blank studio backdrops',
      manyModel: (n) => `For items marked "your choice", pick a distinct option for each of the ${n} images.`
    },
    zh: {
      start: ZH_START,
      end: ZH_END,
      sep: '：',
      join: '。',
      listSep: '，',
      ruleSep: '；',
      period: '。',
      header: '请直接生成图片。原文明确指定的变化优先于下方全部默认项；未提及的身份特征严格沿用参考图。',
      refsTitle: '参考图职责：',
      charsTitle: '角色锁定：',
      traitsPrefix: '默认特征：',
      outfit: '服装：若原文未指定服装，请按场景与画风自行设计并画出来，不要照抄参考图的纯色贴身衣',
      pose: '姿势：若原文未指定动作，请设计自然生动的姿势，不要照抄僵硬的立正站姿',
      scene: '场景：若原文未指定背景，请生成有呼吸感的真实环境，不要保留参考图的纯色棚拍底',
      manyModel: (n) => `标着「由你来挑」的几项，这 ${n} 张每张各挑一个不一样的。`
    },
    ja: {
      start: JA_START,
      end: JA_END,
      sep: '：',
      join: '。',
      listSep: '、',
      ruleSep: '；',
      period: '。',
      header: '直接画像を生成してください。ユーザー本文で明示された変更が以下のデフォルトより優先されます。未指定の特徴は添付の参照画像に厳密に従ってください。',
      refsTitle: '参照シートの役割：',
      charsTitle: 'キャラクター固定：',
      traitsPrefix: 'デフォルト特徴：',
      outfit: '衣装：本文で未指定の場合は参照画像の無地インナーをコピーせず、シーンに合う衣装をデザインしてください',
      pose: 'ポーズ：本文で未指定の場合は硬い立ち姿をコピーせず、場面に合う自然なポーズを作ってください',
      scene: '背景：本文で未指定の場合は無地のスタジオ背景を残さず、空気感ある環境を描いてください',
      manyModel: (n) => `「お任せ」と記された項目は、${n}枚それぞれ異なる案を選んでください。`
    },
    ko: {
      start: KO_START,
      end: KO_END,
      sep: ': ',
      join: '. ',
      listSep: ', ',
      ruleSep: '; ',
      period: '.',
      header: '이미지를 바로 생성하세요. 사용자 프롬프트에 명시된 변경 사항이 아래 기본 설정보다 우선하며, 언급되지 않은 외형 특징은 첨부된 참조 이미지를 엄격히 따릅니다.',
      refsTitle: '참조 시트 역할:',
      charsTitle: '캐릭터 고정:',
      traitsPrefix: '기본 특징: ',
      outfit: '의상: 원문에 지정되지 않았다면 참조 시트의 단색 옷을 복사하지 말고 장면에 어울리는 의상을 디자인하세요',
      pose: '포즈: 원문에 지정되지 않았다면 딱딱한 정자세를 복사하지 말고 자연스러운 포즈를 연출하세요',
      scene: '배경: 원문에 지정되지 않았다면 단색 스튜디오 배경 대신 분위기 있는 실제 공간을 구성하세요',
      manyModel: (n) => `"모델 선택"으로 표시된 항목은 ${n}장마다 서로 다른 구성을 선택하세요.`
    }
  };

  function pick(localized, lang) {
    if (i18n) return i18n.pickText(localized, lang);
    if (typeof localized === 'string') return localized;
    return (localized && (localized[lang] || localized.en || localized.zh || localized.ja || localized.ko)) || '';
  }

  function copyFor(lang) {
    return DIRECTOR_COPY[lang] || DIRECTOR_COPY.en;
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
    const cp = copyFor(lang);
    const lines = [];
    assets.forEach((asset, index) => {
      const refTag = target === 'gemini'
        ? `Image ${index + 1}`
        : (target === 'pixai' && asset.attachName
          ? asset.attachName
          : (asset.attachName || asset.filename || `ref-${index + 1}.png`));
      const role = pick(asset.role, lang) || `${asset.charName || ''} ${asset.slot} reference`.trim();
      const scope = pick(asset.scope, lang);
      lines.push(`- ${refTag}${cp.sep}${role}${scope ? cp.join + scope : ''}`);
    });
    return lines;
  }

  function buildCharacterLines(characters, suppressedTraits, lang) {
    const cp = copyFor(lang);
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
        parts.push(cp.traitsPrefix + activeTraits.join(cp.listSep) + cp.period);
      }
      if (parts.length) {
        lines.push(`- ${char.name}${cp.sep}${parts.join(' ')}`);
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
    const cp = copyFor(lang);
    const c = creative || {};
    const rules = [];
    if (c.outfit !== false) rules.push(cp.outfit);
    if (c.pose !== false) rules.push(cp.pose);
    if (c.scene !== false) rules.push(cp.scene);
    return rules.join(cp.ruleSep) + (rules.length ? cp.period : '');
  }

  function buildPrompt(userPrompt, options = {}, assets = []) {
    const cleanPrompt = stripDirectorBlock(userPrompt).trim();
    const target = options.target || 'chatgpt';
    const uiLang = ['en', 'zh', 'ja', 'ko'].includes(options.lang) ? options.lang : 'en';
    const lang = target === 'gemini'
      ? 'en'
      : (target === 'chatgpt' && options.chatgptEnglish !== false ? 'en' : uiLang);
    const cp = copyFor(lang);
    const hasRefs = Array.isArray(assets) && assets.length > 0;
    const bodyLines = [];

    bodyLines.push(cp.header);

    const refLines = buildReferenceLines(assets, options, lang);
    if (refLines.length) {
      bodyLines.push(cp.refsTitle);
      bodyLines.push(...refLines);
    }

    const charLines = buildCharacterLines(options.castCharacters, options.suppressedTraits, lang);
    if (charLines.length) {
      bodyLines.push(cp.charsTitle);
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
      bodyLines.push(cp.manyModel(count));
    }

    if (target === 'gemini' && count > 1) {
      bodyLines.push(`Generate ${count} distinct variations matching these requirements.`);
    }

    const blockText = bodyLines.join('\n');

    if (target === 'gemini') {
      return `${GEMINI_START}${blockText}${GEMINI_END}${cleanPrompt ? GEMINI_GAP + cleanPrompt : ''}`;
    }

    const countTail = (target === 'chatgpt' && count > 1) ? `\nn=${count}` : '';
    return `${cleanPrompt}${cp.start}${blockText}${cp.end}${countTail}`;
  }

  return {
    VERSION,
    EN_START,
    EN_END,
    ZH_START,
    ZH_END,
    JA_START,
    JA_END,
    KO_START,
    KO_END,
    GEMINI_START,
    GEMINI_END,
    stripDirectorBlock,
    buildPrompt
  };
});
