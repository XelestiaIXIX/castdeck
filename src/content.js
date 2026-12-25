(function startCastDeckContent() {
  'use strict';

  const i18n = globalThis.CastDeckI18n;
  const presets = globalThis.CastDeckPresets;
  const storage = globalThis.CastDeckStorage;
  const engine = globalThis.CastDeckEngine;
  const director = globalThis.CastDeckDirector;
  const conflictCard = globalThis.CastDeckConflictCard;

  if (!engine || !director || !storage || globalThis.__castDeckLoaded) return;
  globalThis.__castDeckLoaded = true;

  const INLINE_BAR_ID = 'castdeck-inline-bar';
  const BTN_DIRECTOR_REFS = 'castdeck-btn-director-refs';
  const BTN_REFS_ONLY = 'castdeck-btn-refs-only';
  const BTN_DIRECTOR_ONLY = 'castdeck-btn-director-only';
  const TOAST_ID = 'castdeck-toast';
  const INSTANCE_ID = Math.random().toString(36).slice(2, 10);
  const LONG_PASTE_MIN = 1000;
  const LOOK_THRESHOLD = 10;

  let busy = false;
  let draftSelection = null;
  let keepLongPaste = true;
  let currentLang = i18n ? i18n.resolveLang('auto') : 'en';

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const pageKey = () => globalThis.location?.href || '';
  const tr = (key, vars = {}, lang = currentLang) => (i18n ? i18n.t(key, vars, lang) : key);

  function isShown(el) {
    if (!el || typeof el.getClientRects !== 'function') return Boolean(el);
    return el.isConnected !== false && el.getClientRects().length > 0;
  }

  function pickShown(selector) {
    const all = [...document.querySelectorAll(selector)];
    return all.find(isShown) || document.querySelector(selector);
  }

  function geminiComposer() {
    const editors = document.querySelectorAll(
      '[data-test-id="prompt-input"][contenteditable="true"][role="textbox"], ' +
      '[data-chat-composer-dock] [data-lexical-editor="true"][contenteditable="true"][role="textbox"], ' +
      '.ql-editor[contenteditable="true"][role="textbox"]'
    );
    return [...editors].find(isShown) || null;
  }

  function geminiAttachmentCount(scope) {
    if (!scope) return 0;
    const cards = 'uploader-file-preview, gem-media-attachment, [data-test-id="file-preview"], [data-testid="attachment-preview"]';
    const visible = (selector) => [...scope.querySelectorAll(selector)].filter(isShown);
    const previews = visible(cards).filter((el) => !el.querySelector(cards));
    const remove = visible('button, [role="button"]').filter((el) => {
      const label = el.getAttribute('aria-label') || el.getAttribute('title') || '';
      return /^(?:移除|删除|刪除|削除|삭제|제거|移除已上传的|移除已上傳的|remove|delete)\s*(?:此|该|這個|the |this )?(?:图片|圖片|相片|照片|图像|圖像|附件|文件|檔案|画像|写真|添付|이미지|사진|파일|첨부|image|photo|attachment|file|.+\.(?:png|jpe?g|webp|svg)\b)/i.test(label);
    });
    const thumbs = visible('img[src^="blob:"], img[src^="data:image/"]').filter((img) =>
      !img.closest('[contenteditable="true"]') && !img.src.startsWith('data:image/svg'));
    return Math.max(previews.length, remove.length, thumbs.length);
  }

  function geminiUploadButton() {
    let legacy = null;
    for (const button of document.querySelectorAll('button')) {
      const label = button.getAttribute('aria-label') || '';
      if (/打开输入菜单|開啟輸入選單|Open input menu|上传和工具|Upload and tools|入力メニューを開く|アップロードとツール|입력 메뉴 열기|업로드 및 도구/i.test(label) && isShown(button)) return button;
      if (!legacy && /上传文件|Add files|ファイルをアップロード|ファイルを追加|파일 업로드|파일 추가/i.test(label) && isShown(button)) legacy = button;
    }
    return legacy;
  }

  function geminiFileInput() {
    const inputs = [...document.querySelectorAll('input[type="file"]')];
    return inputs.find((el) => el.parentElement?.tagName === 'IMAGES-FILES-UPLOADER') || inputs[0] || null;
  }

  async function geminiUploadInput() {
    const ready = geminiFileInput();
    if (ready) return ready;

    const button = geminiUploadButton();
    if (!button) throw new Error(tr('errGeminiMenu'));
    if (button.getAttribute('aria-expanded') !== 'true') {
      const box = button.getBoundingClientRect();
      const base = {
        bubbles: true, cancelable: true, composed: true, view: window,
        clientX: box.x + box.width / 2, clientY: box.y + box.height / 2,
        button: 0, isPrimary: true, pointerId: 1
      };
      button.dispatchEvent(new PointerEvent('pointerdown', { ...base, buttons: 1 }));
      button.dispatchEvent(new MouseEvent('mousedown', { ...base, buttons: 1 }));
      button.dispatchEvent(new PointerEvent('pointerup', base));
      button.dispatchEvent(new MouseEvent('mouseup', base));
      button.dispatchEvent(new MouseEvent('click', base));
    }

    const deadline = Date.now() + 10000;
    let previous = null;
    while (Date.now() < deadline) {
      await sleep(200);
      const input = geminiFileInput();
      if (input && input === previous && document.contains(input)) return input;
      previous = input;
    }
    throw new Error(tr('errGeminiMenu'));
  }

  const PIXAI_REF_BUTTON_RE = /新增參考圖片|新增参考图片|Add reference image|参照画像を追加|参考画像を追加|참조 이미지 추가|레퍼런스 이미지 추가/i;
  const pixaiDialogInput = () => {
    const input = document.querySelector('[role="dialog"] input[type="file"]');
    return input && document.contains(input) ? input : null;
  };

  async function poll(check, rounds, gap = 100) {
    for (let attempt = 0; attempt < rounds; attempt += 1) {
      const value = check();
      if (value) return value;
      await sleep(gap);
    }
    return check();
  }

  async function pixaiUploadInput() {
    const ready = pixaiDialogInput();
    if (ready) return ready;
    const button = [...document.querySelectorAll('button')]
      .find((item) => PIXAI_REF_BUTTON_RE.test(item.getAttribute('aria-label') || ''));
    if (!button) throw new Error(tr('errPixaiButton'));
    button.click();
    const input = await poll(pixaiDialogInput, 80);
    if (!input) throw new Error(tr('errPixaiDialog'));
    return input;
  }

  async function pixaiAfterUpload() {
    if (await poll(() => !pixaiDialogInput(), 50)) return;
    throw new Error(tr('errPixaiClose'));
  }

  const SITES = [
    {
      key: 'gemini',
      name: 'Gemini',
      match: (host) => /(^|\.)gemini\.google\.com$/.test(host),
      findComposer: geminiComposer,
      buttonAnchor: geminiUploadButton,
      attachmentScope: (composer) => composer.closest('[data-chat-composer-dock]')
        || composer.closest('.text-input-field') || composer.closest('form'),
      namesAttachments: false,
      countAttachments: geminiAttachmentCount,
      lazyUpload: true,
      ensureUploadInput: geminiUploadInput,
      library: false,
      keepLongPaste: false
    },
    {
      key: 'pixai',
      name: 'PixAI',
      match: (host) => /(^|\.)pixai\.art$/.test(host),
      findComposer: () => document.querySelector('.tiptap.ProseMirror[contenteditable="true"]')
        || document.querySelector('.tiptap.ProseMirror'),
      buttonAnchor: () => document.querySelector('button[data-role="add-image"]'),
      attachmentScope: (composer) => composer.closest('[class*="group/prompt-box"]'),
      namesAttachments: false,
      countAttachments: (scope) => (scope
        ? [...scope.querySelectorAll('button[aria-label]')]
          .filter((btn) => /移除圖片|移除图片|Remove image|画像を削除|이미지 제거|이미지 삭제/i.test(btn.getAttribute('aria-label') || '')).length
        : 0),
      lazyUpload: true,
      ensureUploadInput: pixaiUploadInput,
      afterUpload: pixaiAfterUpload,
      library: false,
      keepLongPaste: false,
      mentions: true,
      mentionToken: (node) => {
        if (node?.nodeType !== 1 || !node.classList?.contains('node-contextImageMention')) return null;
        const slot = (node.textContent || '').match(/\d+/);
        return slot ? engine.pixaiPlaceholder(Number(slot[0]), currentLang) : '@Image?';
      },
      readPrice: (composer) => {
        const scope = composer && composer.closest('[class*="group/prompt-box"]');
        if (!scope) return null;
        const leaf = [...scope.querySelectorAll('span')]
          .find((el) => el.children.length === 0 && /^\d{1,3}(,\d{3})*$/.test((el.textContent || '').trim()));
        return leaf ? leaf.textContent.trim() : null;
      }
    },
    {
      key: 'chatgpt',
      name: 'ChatGPT',
      match: (host) => /(^|\.)chatgpt\.com$|(^|\.)chat\.openai\.com$/.test(host),
      findComposer: () => pickShown('#prompt-textarea')
        || pickShown('[contenteditable="true"][role="textbox"]')
        || pickShown('textarea'),
      buttonAnchor: () => pickShown('[data-testid="composer-plus-btn"]')
        || pickShown('button[aria-label*="Add files"]')
        || pickShown('button[aria-label*="添加文件"]')
        || pickShown('button[aria-label*="新增檔案"]')
        || pickShown('button[aria-label*="ファイル"]')
        || pickShown('button[aria-label*="파일"]'),
      attachmentScope: (composer) => composer.closest('form') || composer.parentElement,
      namesAttachments: true,
      countAttachments: (scope) => (scope ? scope.querySelectorAll('[aria-label], [data-filename], [title], img[alt]').length : 0),
      lazyUpload: false,
      ensureUploadInput: async () => findPhotoInput(),
      library: true,
      keepLongPaste: true
    }
  ];

  function currentSite() {
    const host = (globalThis.location && globalThis.location.hostname) || '';
    return SITES.find((entry) => entry.match(host)) || SITES[SITES.length - 1];
  }

  const site = currentSite();

  function findComposer() {
    return site.findComposer();
  }

  function draftMatches(read, written) {
    const comparable = (value) => String(value || '').replace(/\r\n/g, '\n').replace(/[*_]/g, '');
    return comparable(read) === comparable(written);
  }

  function readComposerText() {
    const composer = findComposer();
    if (!composer) return '';
    if ('value' in composer) return composer.value || '';

    const blocks = [...(composer.childNodes || [])];
    const BLOCK_RE = /^(P|DIV|H[1-6]|UL|OL|HR|BLOCKQUOTE|PRE)$/;
    if (blocks.length && blocks.every((node) => node.nodeType === 1 && BLOCK_RE.test(node.nodeName))) {
      const readInline = (node, parent) => {
        if (node.nodeType === 3) return node.nodeValue || '';
        if (node.nodeName === 'BR') {
          if (node.classList?.contains('ProseMirror-trailingBreak')) return '';
          if (parent && parent.childNodes?.length === 1) return '';
          return '\n';
        }
        let inner = '';
        let eatSpace = false;
        for (const child of [...(node.childNodes || [])]) {
          const token = site.mentionToken ? site.mentionToken(child) : null;
          if (token) {
            inner += token;
            eatSpace = true;
            continue;
          }
          let piece = readInline(child, node);
          if (eatSpace && child.nodeType === 3) piece = piece.replace(/^[ \u00a0]/, '');
          eatSpace = false;
          inner += piece;
        }
        if (/^(STRONG|B)$/.test(node.nodeName)) return `**${inner}**`;
        if (/^(EM|I)$/.test(node.nodeName)) return `*${inner}*`;
        if (node.nodeName === 'CODE') return `\`${inner}\``;
        return inner;
      };
      const readBlock = (block) => {
        const name = block.nodeName;
        if (name === 'HR') return '---';
        if (/^H[1-6]$/.test(name)) return `${'#'.repeat(Number(name[1]))} ${readInline(block, null)}`;
        if (name === 'UL' || name === 'OL') {
          return [...(block.childNodes || [])].filter((li) => li.nodeName === 'LI').map((li, index) => {
            const marker = name === 'OL' ? `${index + 1}. ` : '- ';
            const kids = [...(li.childNodes || [])];
            const body = kids.length && kids.every((kid) => kid.nodeType === 1 && BLOCK_RE.test(kid.nodeName))
              ? kids.map(readBlock).join('\n')
              : readInline(li, null);
            return marker + body;
          }).join('\n');
        }
        if (name === 'BLOCKQUOTE') {
          const kids = [...(block.childNodes || [])];
          const body = kids.length && kids.every((kid) => kid.nodeType === 1 && BLOCK_RE.test(kid.nodeName))
            ? kids.map(readBlock).join('\n')
            : readInline(block, null);
          return body.split('\n').map((line) => `> ${line}`).join('\n');
        }
        if (name === 'PRE') return `\`\`\`\n${block.textContent || ''}\n\`\`\``;
        return readInline(block, null);
      };
      return blocks.map(readBlock).join('\n');
    }
    return composer.innerText || composer.textContent || '';
  }

  function assertWritable(composer) {
    const locked = !('value' in composer)
      && [...composer.querySelectorAll('[contenteditable="false"]')]
        .some((el) => el.nodeName !== 'HR' && !(site.mentionToken && site.mentionToken(el)));
    if (locked) throw new Error(tr('errRichTextLocked'));
  }

  const PASTED_TEXT_RE = /粘贴的文本|Pasted text|貼り付けられたテキスト|붙여넣은 텍스트/i;
  function hasPastedTextCard(composer) {
    if (!site.keepLongPaste) return false;
    const scope = site.attachmentScope(composer);
    if (!scope) return false;
    const labelled = [...scope.querySelectorAll('[aria-label], [data-filename], [title], img[alt]')]
      .some((el) => ['aria-label', 'data-filename', 'title', 'alt']
        .some((key) => PASTED_TEXT_RE.test(el.getAttribute(key) || '')));
    return labelled || PASTED_TEXT_RE.test(scope.textContent || '');
  }

  async function writeComposerText(composer, text) {
    composer.focus();
    if ('value' in composer) {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
      if (!setter) throw new Error(tr('errWriteFailed', { site: site.name }));
      setter.call(composer, text);
      composer.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    } else {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(composer);
      selection.removeAllRanges();
      selection.addRange(range);
      if (site.key === 'gemini' && composer.getAttribute?.('data-lexical-editor') === 'true') {
        const before = readComposerText();
        await sleep(0);
        if (findComposer() !== composer || readComposerText() !== before
            || document.activeElement !== composer || !selection.containsNode(composer, true)) {
          throw new Error(tr('errChangedDuring'));
        }
        const clipboardData = new DataTransfer();
        clipboardData.setData('text/plain', text);
        composer.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true, composed: true }));
      } else if (!document.execCommand('insertText', false, text)) {
        throw new Error(tr('errWriteFailed', { site: site.name }));
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 0));
    for (let attempt = 0; attempt < 40; attempt += 1) {
      if (findComposer() !== composer) break;
      if (draftMatches(readComposerText(), text)) return;
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    if (!readComposerText().trim() && hasPastedTextCard(composer)) {
      throw new Error(tr('errPastedText'));
    }
    throw new Error(tr('errReadbackMismatch'));
  }

  const MENTION_PLACEHOLDER_RE = /@(?:图片|圖片|画像|이미지|Image)(\d+)/gi;
  const mentionChips = (composer) => composer.querySelectorAll('.node-contextImageMention').length;

  function nextPlaceholder(composer, available) {
    const walker = document.createTreeWalker(composer, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (node.parentElement?.closest('.node-contextImageMention')) continue;
      MENTION_PLACEHOLDER_RE.lastIndex = 0;
      let match;
      while ((match = MENTION_PLACEHOLDER_RE.exec(node.nodeValue || ''))) {
        const slot = Number(match[1]);
        if (slot >= 1 && slot <= available) return { node, index: match.index, length: match[0].length, slot };
      }
    }
    return null;
  }

  async function convertMentions(composer) {
    const done = [];
    if (!site.mentions) return { done, unmatched: [] };
    const available = site.countAttachments(site.attachmentScope(composer));
    for (let guard = 0; guard < 12; guard += 1) {
      const hit = nextPlaceholder(composer, available);
      if (!hit) break;
      const before = mentionChips(composer);
      composer.focus();
      const range = document.createRange();
      range.setStart(hit.node, hit.index);
      range.setEnd(hit.node, hit.index + hit.length);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      document.execCommand('insertText', false, '@');
      const optionRe = new RegExp(`^@\\s*(?:圖片|图片|画像|이미지|image)\\s*${hit.slot}$`, 'i');
      const option = await poll(() => [...document.querySelectorAll('button[role="option"]')]
        .find((button) => optionRe.test((button.textContent || '').trim())), 30);
      if (!option) {
        document.execCommand('insertText', false, `Image${hit.slot}`);
        throw new Error(tr('errPixaiMention', { placeholder: engine.pixaiPlaceholder(hit.slot, currentLang) }));
      }
      option.click();
      if (!await poll(() => mentionChips(composer) > before, 20)) {
        throw new Error(tr('errPixaiMention', { placeholder: engine.pixaiPlaceholder(hit.slot, currentLang) }));
      }
      done.push(hit.slot);
    }
    MENTION_PLACEHOLDER_RE.lastIndex = 0;
    const unmatched = [...new Set([...readComposerText().matchAll(MENTION_PLACEHOLDER_RE)]
      .map((m) => Number(m[1])).filter((slot) => slot > available))];
    return { done, unmatched };
  }

  function findPhotoInput() {
    const preferred = document.querySelector('#upload-photos')
      || document.querySelector('[data-testid="upload-photos-input"]');
    if (preferred) return preferred;
    const all = [...document.querySelectorAll('input[type="file"]')];
    const composer = findComposer();
    const beside = all.filter((input) => composer && input.parentElement?.contains(composer));
    const shown = all.filter((input) => input.parentElement && isShown(input.parentElement));
    const candidates = beside.length ? beside : (shown.length ? shown : all);
    const takesImages = (input) => (input.accept || '').includes('image');
    return candidates.find((input) => takesImages(input) && input.multiple && !input.hasAttribute('capture'))
      || candidates.find((input) => takesImages(input) && !input.hasAttribute('capture'))
      || candidates.find(takesImages)
      || candidates.find((input) => input.multiple)
      || candidates[0]
      || null;
  }

  const nameOf = (asset) => asset.attachName || asset.filename || `${asset.id}.png`;

  function attachedNames(composer, assets) {
    if (!site.namesAttachments) return new Set();
    const scope = site.attachmentScope(composer);
    if (!scope) return new Set();
    const labels = [...scope.querySelectorAll('[aria-label], [data-filename], [title], img[alt]')]
      .filter((el) => el.getClientRects().length > 0)
      .map((el) => ['aria-label', 'data-filename', 'title', 'alt'].map((k) => el.getAttribute(k) || '').join('\n'));
    return new Set(assets.map(nameOf).filter((name) => labels.some((label) => label.includes(name))));
  }

  async function waitForAttachments(composer, assets, baseline, added) {
    const expected = baseline + added;
    const check = () => {
      if (site.namesAttachments) {
        const names = attachedNames(composer, assets);
        return { confirmed: names.size === assets.length, names };
      }
      const count = site.countAttachments(site.attachmentScope(composer));
      return { confirmed: added === 0 ? true : count >= expected, names: new Set(), count };
    };
    const attempts = site.key === 'gemini' ? 50 : 25;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      const result = check();
      if (result.confirmed) return result;
      await sleep(200);
    }
    return check();
  }

  // Optional ChatGPT Library reuse with perceptual dHash guard
  const LIBRARY_SEARCH = 'input#library-file-picker-search, input[placeholder*="library" i], input[placeholder*="资料库"], input[placeholder*="资料空间"], input[placeholder*="ライブラリ"], input[placeholder*="スペース"], input[placeholder*="라이브러리"], input[placeholder*="스페이스"], input[placeholder*="search space" i]';
  const libraryDialog = () => {
    const inputs = document.querySelectorAll(`[role="dialog"]:not([data-state="closed"]) :is(${LIBRARY_SEARCH})`);
    return [...inputs].find(isShown)?.closest('[role="dialog"]') || null;
  };
  const libraryEntry = () => [...document.querySelectorAll('button')]
    .find((btn) => isShown(btn) && /Add from (?:library|space)|从资料(?:库|空间)添加|添加资料(?:库|空间)文件|(?:ライブラリ|スペース)から追加|(?:라이브러리|스페이스)에서 추가/i.test(btn.textContent || '')) || null;
  const libraryRow = (dialog, name) => [...dialog.querySelectorAll('button[aria-label]')]
    .find((btn) => (btn.getAttribute('aria-label') || '').includes(name)) || null;
  const libraryAddButton = (dialog) => [...dialog.querySelectorAll('button')]
    .find((btn) => /Add to chat|添加到聊天|チャットに追加|채팅에 추가/i.test(`${btn.textContent || ''} ${btn.getAttribute('aria-label') || ''}`)) || null;

  function lookPrint(source, crop) {
    const canvas = document.createElement('canvas');
    canvas.width = 9;
    canvas.height = 8;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const w = source.width;
    const h = source.height;
    const side = Math.min(w, h);
    const [sx, sy, sw, sh] = crop ? [(w - side) / 2, (h - side) / 2, side, side] : [0, 0, w, h];
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 9, 8);
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, 9, 8);
    const px = ctx.getImageData(0, 0, 9, 8).data;
    const gray = [];
    for (let i = 0; i < 72; i += 1) gray.push(px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114);
    const bits = [];
    for (let y = 0; y < 8; y += 1) {
      for (let x = 0; x < 8; x += 1) bits.push(gray[y * 9 + x] > gray[y * 9 + x + 1] ? 1 : 0);
    }
    return bits;
  }

  async function dismissLibrary(dialog) {
    if (!dialog || libraryDialog() !== dialog) return true;
    const close = [...dialog.querySelectorAll('button')].find((btn) =>
      isShown(btn) && /^(Close|关闭|閉じる|닫기)$/i.test((btn.getAttribute('aria-label') || btn.textContent || '').trim()));
    close?.click();
    if (await poll(() => libraryDialog() !== dialog, 6)) return true;
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true, cancelable: true }));
    return poll(() => libraryDialog() !== dialog, 10);
  }

  async function tryLibraryReuse(composer, fileEntries) {
    const picked = [];
    const remaining = [];
    let broken = null;
    let dialog = null;

    try {
      for (const entry of fileEntries) {
        if (broken) {
          remaining.push(entry);
          continue;
        }
        const name = entry.asset.attachName;
        if (!dialog) {
          const plus = site.buttonAnchor();
          if (!plus) { broken = 'plus button missing'; remaining.push(entry); continue; }
          plus.click();
          const item = await poll(libraryEntry, 20);
          if (!item) {
            document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
            broken = 'library menu entry missing';
            remaining.push(entry);
            continue;
          }
          item.click();
          dialog = await poll(libraryDialog, 30);
          if (!dialog) { broken = 'library dialog did not open'; remaining.push(entry); continue; }
        }
        const search = dialog.querySelector(LIBRARY_SEARCH);
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
        if (!search || !setter) { broken = 'search input missing'; remaining.push(entry); continue; }
        setter.call(search, name);
        search.dispatchEvent(new Event('input', { bubbles: true }));
        const row = await poll(() => libraryRow(dialog, name), 40);
        if (!row) { remaining.push(entry); continue; }

        // Optional thumbnail perceptual check
        const img = row.parentElement?.querySelector('img');
        if (img && img.complete && img.naturalWidth > 0 && typeof createImageBitmap === 'function') {
          try {
            const thumb = await createImageBitmap(img);
            const master = await createImageBitmap(entry.file);
            const p1 = lookPrint(thumb, false);
            const dist = Math.min(
              lookPrint(master, false).reduce((s, b, i) => s + (b === p1[i] ? 0 : 1), 0),
              lookPrint(master, true).reduce((s, b, i) => s + (b === p1[i] ? 0 : 1), 0)
            );
            if (dist > LOOK_THRESHOLD) { remaining.push(entry); continue; }
          } catch { /* fall through on hash decode error */ }
        }

        const beforeImgs = site.attachmentScope(composer)?.querySelectorAll('img').length || 0;
        row.click();
        const addBtn = await poll(() => libraryAddButton(dialog), 20);
        if (!addBtn) { broken = 'add button missing'; remaining.push(entry); continue; }
        addBtn.click();
        const landed = await poll(() => (site.attachmentScope(composer)?.querySelectorAll('img').length || 0) > beforeImgs, 100);
        if (landed) picked.push(name);
        else remaining.push(entry);
      }
    } finally {
      if (dialog) await dismissLibrary(dialog);
    }
    return { picked, remaining, broken };
  }

  function isContextInvalidated(error) {
    const msg = String(error?.message || error || '');
    return /Extension context invalidated/i.test(msg);
  }

  function hasValidExtensionContext() {
    if (!globalThis.chrome?.runtime) return true; // non-extension sandbox/test
    if (!('id' in globalThis.chrome.runtime)) return true; // minimal test mock without runtime.id
    return Boolean(globalThis.chrome.runtime.id);
  }

  function dataUrlToBlob(dataUrl, mimeFallback = 'image/png') {
    const str = String(dataUrl || '');
    const match = str.match(/^data:([^;,]*)(?:;[^,]*)?(;base64)?,(.*)$/is);
    if (!match) throw new Error('Invalid reference image data URL');
    const type = match[1] || mimeFallback || 'image/png';
    const isBase64 = Boolean(match[2]) || /^data:[^,]*;base64,/i.test(str);
    const raw = match[3] || '';
    if (isBase64) {
      const binary = atob(raw);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
      return new Blob([bytes], { type });
    }
    const decoded = decodeURIComponent(raw);
    const bytes = new TextEncoder().encode(decoded);
    return new Blob([bytes], { type });
  }

  async function dataUrlToFile(dataUrl, filename, mimeFallback) {
    const str = String(dataUrl || '');
    if (str.startsWith('data:image/svg+xml') && typeof document !== 'undefined' && typeof Image === 'function') {
      try {
        const pngBlob = await new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => {
            try {
              const canvas = document.createElement('canvas');
              canvas.width = img.naturalWidth || 512;
              canvas.height = img.naturalHeight || 640;
              const ctx = canvas.getContext('2d');
              if (!ctx) return reject(new Error('canvas unavailable'));
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
              canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('toBlob failed'))), 'image/png');
            } catch (err) {
              reject(err);
            }
          };
          img.onerror = () => reject(new Error('SVG decode failed'));
          img.src = str;
        });
        const pngName = String(filename || 'reference.png').replace(/\.svg$/i, '.png');
        return new File([pngBlob], pngName, { type: 'image/png', lastModified: Date.now() });
      } catch { /* fall through to pure in-memory data URL decode */ }
    }
    const blob = dataUrlToBlob(str, mimeFallback);
    const type = blob.type || mimeFallback || 'image/png';
    return new File([blob], filename, { type, lastModified: Date.now() });
  }

  function showToast(message, kind = 'success', sticky = false) {
    document.getElementById(TOAST_ID)?.remove();
    const toast = document.createElement('div');
    toast.id = TOAST_ID;
    toast.setAttribute('role', 'status');
    toast.textContent = message;
    toast.style.cssText = [
      'position:fixed', 'right:20px', 'bottom:104px', 'z-index:2147483647',
      'max-width:380px', 'padding:10px 14px', 'border-radius:12px',
      'font:13px/1.5 system-ui,-apple-system,sans-serif',
      'white-space:pre-line', 'user-select:text',
      'box-shadow:0 10px 32px rgba(0,0,0,.28)',
      kind === 'error'
        ? 'background:#7f1d1d;color:#fef2f2;border:1px solid rgba(252,165,165,.35)'
        : 'background:#0f172a;color:#f8fafc;border:1px solid rgba(148,163,184,.3)'
    ].join(';');
    if (sticky) {
      const close = document.createElement('button');
      close.type = 'button';
      close.textContent = '×';
      close.style.cssText = 'float:right;margin:-3px -4px 0 8px;border:0;background:transparent;color:inherit;font:600 16px/1 system-ui;cursor:pointer';
      close.addEventListener('click', () => toast.remove());
      toast.insertBefore(close, toast.firstChild);
    }
    (document.body || document.documentElement).appendChild(toast);
    if (!sticky) setTimeout(() => toast.remove(), kind === 'error' ? 7500 : 4800);
  }

  function sendExtensionMessage(payload) {
    const fn = globalThis.chrome?.runtime?.sendMessage;
    if (typeof fn !== 'function') return Promise.resolve(null);
    return new Promise((resolve) => {
      try {
        const res = fn(payload, resolve);
        if (res && typeof res.then === 'function') res.then(resolve, (err) => resolve({ ok: false, error: err?.message || String(err) }));
      } catch (err) {
        resolve({ ok: false, error: err?.message || String(err) });
      }
    });
  }

  async function runConflictCheck(original, castCharacters, settings, onChecking) {
    const aiEnabled = Boolean(settings.ai && settings.ai.enabled && settings.ai.apiKey);
    if (!aiEnabled) {
      return {
        conflicts: engine.findLocalConflicts(original, castCharacters, currentLang),
        source: 'local',
        model: '',
        showFallbackBanner: false,
        fallbackReason: '',
        framing: 'auto',
        suggestedVariants: {}
      };
    }
    if (typeof onChecking === 'function') onChecking();
    const res = await sendExtensionMessage({
      type: 'castdeck-check-conflicts',
      prompt: original,
      characters: castCharacters
    });
    if (res && res.ok && res.source === 'ai') {
      return {
        conflicts: res.conflicts || [],
        source: 'ai',
        model: res.model || settings.ai.model || 'AI',
        showFallbackBanner: false,
        fallbackReason: '',
        framing: res.framing || 'auto',
        suggestedVariants: res.suggestedVariants || {}
      };
    }
    return {
      conflicts: engine.findLocalConflicts(original, castCharacters, currentLang),
      source: 'local',
      model: '',
      showFallbackBanner: Boolean(res && !res.skipped),
      fallbackReason: (res && (res.error || res.reason)) || 'unreachable',
      framing: 'auto',
      suggestedVariants: {}
    };
  }

  async function executeAttach(overrides = {}, mode = 'director', hooks = {}) {
    const includeDirector = mode === 'director' || mode === 'director-only';
    const includeRefs = mode !== 'director-only';
    const state = await storage.loadState();
    const settings = state.settings || storage.defaultSettings();
    currentLang = i18n ? i18n.resolveLang(settings.lang) : 'en';
    keepLongPaste = settings.keepLongPaste !== false;

    if (mode === 'masters-only' && overrides.refMode === 'none') {
      throw new Error(tr('errMasterNone'));
    }

    const composer = findComposer();
    if (!composer) throw new Error(tr('errNoComposer', { site: site.name }));
    if (includeDirector) assertWritable(composer);

    const initialText = readComposerText();
    if (!initialText.trim() && hasPastedTextCard(composer)) {
      throw new Error(tr('errPastedText'));
    }

    let original = director.stripDirectorBlock(initialText);
    const initialPage = pageKey();
    const castCharacters = engine.detectCast(original, state.characters, overrides.cast);
    if (!castCharacters.length && overrides.refMode !== 'none') {
      throw new Error(tr('errNoCharacters'));
    }

    const options = {
      target: site.key,
      lang: currentLang,
      chatgptEnglish: settings.chatgptEnglish !== false,
      refMode: overrides.refMode || 'auto',
      framing: overrides.framing || 'auto',
      body: overrides.body || 'auto',
      profile: overrides.profile || 'auto',
      variants: { ...(overrides.variants || {}) },
      style: overrides.style || '',
      styleMood: overrides.styleMood || '',
      shot: overrides.shot || {},
      count: overrides.count || 1,
      creative: overrides.creative || settings.creative || { outfit: true, pose: true, scene: true },
      cast: castCharacters.map((c) => c.id),
      castCharacters,
      suppressedTraits: {}
    };

    let removedItems = [];
    let conflictMeta = null;
    if (includeDirector && castCharacters.length) {
      const check = await runConflictCheck(original, castCharacters, settings, hooks.onCheckingConflicts);
      if (pageKey() !== initialPage || composer !== findComposer() || readComposerText() !== initialText) {
        throw new Error(tr('errChangedDuring'));
      }
      if (check.framing && check.framing !== 'auto' && options.framing === 'auto') options.framing = check.framing;
      if (check.suggestedVariants) {
        for (const [cid, vtag] of Object.entries(check.suggestedVariants)) {
          if (!options.variants[cid] && vtag) options.variants[cid] = vtag;
        }
      }
      conflictMeta = check;
      if (check.conflicts.length) {
        if (hooks.onPending) hooks.onPending(check.conflicts.length, check.source);
        const picked = await conflictCard.open(check.conflicts, undefined, {
          lang: currentLang,
          source: check.source,
          model: check.model,
          showFallbackBanner: check.showFallbackBanner,
          fallbackReason: check.fallbackReason
        });
        if (pageKey() !== initialPage || composer !== findComposer() || readComposerText() !== initialText) {
          throw new Error(tr('errChangedDuring'));
        }
        if (!picked) return { cancelled: true };
        const resolved = engine.resolveConflicts(original, check.conflicts, picked);
        original = resolved.prompt;
        removedItems = resolved.removals.map((r) => r.removal.text);
        options.suppressedTraits = resolved.suppressedTraits;
      }
    }

    let assets = engine.selectAssets(original, state.characters, options);
    if (includeRefs && options.refMode !== 'none' && !assets.length) {
      throw new Error(tr('errNoAssets'));
    }

    const useLibrary = Boolean(site.library && settings.chatgptLibrary);
    if (useLibrary) {
      assets = assets.map((asset) => ({ ...asset, attachName: engine.libraryAttachName(asset) }));
    }

    let pixaiPlan = null;
    if (site.mentions) {
      const baseline = site.countAttachments(site.attachmentScope(composer));
      const sameDraft = draftSelection && draftSelection.composer === composer && draftSelection.page === initialPage && draftSelection.text === initialText;
      const reuse = sameDraft && draftSelection.pixaiSlots ? draftSelection.pixaiSlots : null;
      pixaiPlan = engine.pixaiSlotPlan(baseline, assets.length, reuse);
      if (pixaiPlan.error) throw new Error(tr(pixaiPlan.error, { available: pixaiPlan.available, needed: pixaiPlan.needed }));
      assets = assets.map((asset, i) => ({ ...asset, attachName: engine.pixaiPlaceholder(pixaiPlan.slots[i], currentLang) }));
    }

    const prompt = includeDirector ? director.buildPrompt(original, options, assets) : initialText;
    const priceBefore = site.readPrice ? site.readPrice(composer) : null;

    if (includeRefs && assets.length && !site.lazyUpload && !findPhotoInput()) {
      throw new Error(tr('errNoUploadInput', { site: site.name }));
    }

    const existing = includeRefs && assets.length ? attachedNames(composer, assets) : new Set();
    const missing = includeRefs && (!pixaiPlan || pixaiPlan.upload)
      ? assets.filter((asset) => !existing.has(nameOf(asset)))
      : [];

    const fileEntries = [];
    for (const asset of missing) {
      const dataUrl = await storage.getAssetBlob(asset.id);
      if (!dataUrl) continue;
      const extMatch = String(asset.filename || '').match(/\.[a-z0-9]+$/i);
      const ext = extMatch ? extMatch[0] : '.png';
      const uploadName = useLibrary ? `${asset.attachName}${ext}` : (asset.filename || `${asset.id}${ext}`);
      const file = await dataUrlToFile(dataUrl, uploadName, asset.mimeType);
      fileEntries.push({ asset, file });
    }

    if (pageKey() !== initialPage || composer !== findComposer() || readComposerText() !== initialText) {
      throw new Error(tr('errChangedDuring'));
    }

    if (includeDirector) await writeComposerText(composer, prompt);
    draftSelection = {
      composer,
      page: initialPage,
      text: prompt,
      pixaiSlots: pixaiPlan ? pixaiPlan.slots : null
    };

    let libraryStats = null;
    let toUpload = fileEntries;
    if (useLibrary && includeRefs && fileEntries.length) {
      const reuseResult = await tryLibraryReuse(composer, fileEntries);
      libraryStats = { picked: reuseResult.picked.length, uploaded: reuseResult.remaining.length, broken: reuseResult.broken };
      toUpload = reuseResult.remaining;
    }

    let baseline = 0;
    if (toUpload.length) {
      const uploadInput = await site.ensureUploadInput();
      if (!uploadInput) throw new Error(tr('errNoUploadInput', { site: site.name }));
      if (pageKey() !== initialPage || composer !== findComposer() || !draftMatches(readComposerText(), prompt)) {
        draftSelection = null;
        throw new Error(tr('errChangedDuring'));
      }
      const transfer = new DataTransfer();
      toUpload.forEach((entry) => transfer.items.add(entry.file));
      if (!site.namesAttachments) baseline = site.countAttachments(site.attachmentScope(composer));
      uploadInput.files = transfer.files;
      uploadInput.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      uploadInput.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
    }

    const visible = includeRefs && assets.length
      ? await waitForAttachments(composer, assets, baseline, toUpload.length)
      : { confirmed: true };

    let mentions = null;
    if (site.mentions) {
      if (toUpload.length && site.afterUpload) await site.afterUpload();
      mentions = await convertMentions(composer);
    }

    const priceAfter = site.readPrice ? site.readPrice(composer) : null;
    return {
      count: assets.length,
      added: toUpload.length,
      attachmentsVisible: visible.confirmed,
      removedItems,
      conflictMeta,
      libraryStats,
      refMode: options.refMode,
      creative: options.creative,
      pixai: pixaiPlan ? { slots: pixaiPlan.slots, reused: !pixaiPlan.upload, mentions, priceBefore, priceAfter } : null
    };
  }

  function allPageButtons() {
    return [BTN_DIRECTOR_REFS, BTN_REFS_ONLY, BTN_DIRECTOR_ONLY]
      .map((id) => document.getElementById(id))
      .filter(Boolean);
  }

  function idleLabel(mode) {
    if (mode === 'masters-only') return tr('btnRefsOnly');
    if (mode === 'director-only') return tr('btnDirectorOnly');
    return tr('btnDirectorAndRefs');
  }

  async function handleAction(button, overrides = {}, mode = 'director', hooks = {}) {
    if (!hasValidExtensionContext()) {
      const msg = tr('errContextInvalidated');
      showToast(msg, 'error', true);
      return { ok: false, error: msg };
    }
    if (busy) return { ok: false, error: tr('errBusy') };
    busy = true;
    const onlyRefs = mode === 'masters-only';
    const onlyDirector = mode === 'director-only';
    const targetBtn = button || document.getElementById(onlyRefs ? BTN_REFS_ONLY : (onlyDirector ? BTN_DIRECTOR_ONLY : BTN_DIRECTOR_REFS));
    allPageButtons().forEach((b) => { b.disabled = true; });
    if (targetBtn) targetBtn.textContent = tr('btnWorking');

    try {
      const result = await executeAttach(overrides, mode, {
        ...hooks,
        onCheckingConflicts: () => {
          if (targetBtn) targetBtn.textContent = tr('btnCheckingAi');
        }
      });
      if (result.cancelled) {
        if (targetBtn) targetBtn.textContent = idleLabel(mode);
        showToast(tr('cancelledMsg'), 'success');
        return { ok: true, cancelled: true };
      }

      if (targetBtn) {
        targetBtn.textContent = !result.attachmentsVisible
          ? tr('btnCheckAttachments')
          : (onlyRefs ? tr('btnDoneRefs') : (onlyDirector ? tr('btnDoneDirector') : tr('btnDoneDirectorAndRefs')));
      }

      const lines = [];
      if (onlyRefs) lines.push(tr('toastRefsOnly'));
      if (result.refMode === 'none') lines.push(tr('toastNoRefs'));
      else if (onlyDirector) lines.push(tr('toastDirectorOnlyDone'));
      else if (result.attachmentsVisible) lines.push(tr('toastAttachedOk', { count: result.count }));
      else lines.push(tr('toastAttachedWarn', { count: result.count }));

      if (result.removedItems?.length) lines.push(tr('toastRemoved', { items: result.removedItems.join(', ') }));
      if (result.conflictMeta?.source === 'ai') lines.push(tr('toastAiUsed', { model: result.conflictMeta.model }));
      if (result.conflictMeta?.showFallbackBanner) lines.push(tr('toastAiFallback', { reason: result.conflictMeta.fallbackReason }));
      if (result.libraryStats) {
        lines.push(tr('toastLibStats', { picked: result.libraryStats.picked, uploaded: result.libraryStats.uploaded }));
        if (result.libraryStats.broken) lines.push(tr('toastLibBroken', { reason: result.libraryStats.broken }));
      }
      if (result.pixai) {
        const slotNames = result.pixai.slots.map((s) => engine.pixaiPlaceholder(s, currentLang)).join(', ');
        if (!onlyDirector) lines.push(tr(result.pixai.reused ? 'toastPixaiReused' : 'toastPixaiSlots', { slots: slotNames }));
        if (result.pixai.priceBefore && result.pixai.priceAfter && result.pixai.priceBefore !== result.pixai.priceAfter) {
          lines.push(tr('toastPixaiPriceDiff', { before: result.pixai.priceBefore, after: result.pixai.priceAfter }));
        } else if (result.pixai.priceAfter) {
          lines.push(tr('toastPixaiPrice', { price: result.pixai.priceAfter }));
        }
        const unmatched = result.pixai.mentions?.unmatched || [];
        if (unmatched.length) {
          lines.push(tr('toastPixaiUnmatched', { slots: unmatched.map((s) => engine.pixaiPlaceholder(s, currentLang)).join(', ') }));
        }
      }

      showToast(lines.join('\n'), result.attachmentsVisible ? 'success' : 'error', Boolean(result.conflictMeta?.showFallbackBanner));
      return { ok: true, ...result };
    } catch (error) {
      const msg = isContextInvalidated(error) ? tr('errContextInvalidated') : (error?.message || String(error));
      if (targetBtn) {
        targetBtn.textContent = tr(onlyRefs ? 'btnRetryRefsOnly' : (onlyDirector ? 'btnRetryDirectorOnly' : 'btnRetryDirectorAndRefs'));
      }
      showToast(msg, 'error', isContextInvalidated(error));
      return { ok: false, error: msg };
    } finally {
      busy = false;
      allPageButtons().forEach((b) => { b.disabled = false; });
    }
  }

  function findBarAnchor(plus) {
    // Walk past any adjacent third-party injected buttons so we never fight for plus.nextElementSibling
    let anchor = plus;
    let guard = 0;
    while (anchor.nextElementSibling && guard < 12) {
      const sib = anchor.nextElementSibling;
      const sibId = String(sib.id || '');
      if (sib.tagName === 'BUTTON' && sibId && sibId !== INLINE_BAR_ID) {
        anchor = sib;
        guard += 1;
        continue;
      }
      break;
    }
    return anchor;
  }

  function ensureButtons() {
    const plus = site.buttonAnchor();
    if (!plus?.parentElement) return;

    let bar = document.getElementById(INLINE_BAR_ID);
    if (bar && bar.dataset?.castdeckInstance !== INSTANCE_ID) {
      bar.remove();
      bar = null;
    }

    if (bar) {
      // Zero DOM writes when already mounted in the active composer parent — breaks MutationObserver tug-of-war!
      if (bar.parentElement === plus.parentElement) return;
      findBarAnchor(plus).insertAdjacentElement('afterend', bar);
      return;
    }

    bar = document.createElement('span');
    bar.id = INLINE_BAR_ID;
    bar.dataset.castdeckInstance = INSTANCE_ID;
    bar.style.cssText = [
      'display:inline-flex', 'align-items:center', 'gap:4px',
      'margin-left:4px', 'flex-shrink:0', 'position:relative',
      'z-index:2', 'pointer-events:auto'
    ].join(';');

    const specs = [
      { id: BTN_DIRECTOR_REFS, mode: 'director', label: tr('btnDirectorAndRefs') },
      { id: BTN_REFS_ONLY, mode: 'masters-only', label: tr('btnRefsOnly') },
      { id: BTN_DIRECTOR_ONLY, mode: 'director-only', label: tr('btnDirectorOnly') }
    ];
    for (const spec of specs) {
      const btn = document.createElement('button');
      btn.id = spec.id;
      btn.type = 'button';
      btn.disabled = busy;
      btn.textContent = spec.label;
      btn.title = `CastDeck v${director.VERSION}`;
      btn.style.cssText = [
        'height:30px', 'padding:0 10px',
        'border:1px solid rgba(127,127,127,.3)', 'border-radius:999px',
        'background:transparent', 'color:inherit',
        'font:600 12px/1 system-ui,-apple-system,sans-serif',
        'cursor:pointer', 'white-space:nowrap', 'pointer-events:auto'
      ].join(';');
      btn.addEventListener('mouseenter', () => { btn.style.background = 'rgba(127,127,127,.14)'; });
      btn.addEventListener('mouseleave', () => { btn.style.background = 'transparent'; });
      btn.addEventListener('click', (event) => {
        if (event && typeof event.stopPropagation === 'function') event.stopPropagation();
        handleAction(btn, {}, spec.mode);
      });
      bar.appendChild(btn);
    }

    findBarAnchor(plus).insertAdjacentElement('afterend', bar);
  }

  if (globalThis.chrome?.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (!['castdeck-director-refs', 'castdeck-refs-only', 'castdeck-director-only'].includes(message?.type)) return false;
      const mode = message.type === 'castdeck-refs-only' ? 'masters-only'
        : (message.type === 'castdeck-director-only' ? 'director-only' : 'director');
      let answered = false;
      const reply = (payload) => {
        if (answered) return;
        answered = true;
        sendResponse(payload);
      };
      handleAction(null, message.overrides || {}, mode, {
        onPending: (count, conflictSource) => reply({ ok: true, pending: 'conflicts', count, conflictSource })
      }).then(reply);
      return true;
    });
  }

  document.addEventListener('input', (event) => {
    if (busy || !findComposer()?.contains(event.target)) return;
    const b1 = document.getElementById(BTN_DIRECTOR_REFS);
    const b2 = document.getElementById(BTN_REFS_ONLY);
    const b3 = document.getElementById(BTN_DIRECTOR_ONLY);
    if (b1) b1.textContent = tr('btnDirectorAndRefs');
    if (b2) b2.textContent = tr('btnRefsOnly');
    if (b3) b3.textContent = tr('btnDirectorOnly');
  }, true);

  document.addEventListener('paste', (event) => {
    if (!site.keepLongPaste || !keepLongPaste) return;
    const composer = findComposer();
    if (!composer || !composer.contains(event.target)) return;
    const data = event.clipboardData;
    if (!data || data.files?.length) return;
    const text = (data.getData('text/plain') || '').replace(/\r\n?/g, '\n');
    if (text.length < LONG_PASTE_MIN) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    document.execCommand('insertText', false, text);
  }, true);

  storage.loadState().then((state) => {
    currentLang = i18n ? i18n.resolveLang(state.settings?.lang) : 'en';
    keepLongPaste = state.settings?.keepLongPaste !== false;
    ensureButtons();
  }).catch(() => ensureButtons());

  let scheduled = false;
  const observer = new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      ensureButtons();
    });
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
})();
