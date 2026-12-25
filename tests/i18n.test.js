'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const i18n = require('../src/i18n.js');
const presets = require('../src/presets.js');
const storage = require('../src/storage.js');
const engine = require('../src/engine.js');
const director = require('../src/director.js');

test('i18n dictionaries have identical keys across en, zh, ja, ko', () => {
  const enKeys = Object.keys(i18n.MESSAGES.en).sort();
  for (const code of ['zh', 'ja', 'ko']) {
    const keys = Object.keys(i18n.MESSAGES[code]).sort();
    assert.deepEqual(keys, enKeys, `Key mismatch in ${code} dictionary`);
  }
});

test('all presets include non-empty en, zh, ja, ko labels and descriptions', () => {
  for (const axis of ['medium', 'mood']) {
    for (const item of presets.STYLES[axis]) {
      for (const code of i18n.SUPPORTED_LANGS) {
        assert.ok(item.label[code], `Missing label.${code} for style ${item.key}`);
        assert.ok(item[code], `Missing text.${code} for style ${item.key}`);
      }
    }
  }
  for (const [dim, spec] of Object.entries(presets.SHOTS)) {
    for (const code of i18n.SUPPORTED_LANGS) {
      assert.ok(spec.label[code], `Missing label.${code} for shot ${dim}`);
      assert.ok(spec.prefix[code], `Missing prefix.${code} for shot ${dim}`);
      if (spec.model) assert.ok(spec.model[code], `Missing model.${code} for shot ${dim}`);
    }
    for (const item of spec.items) {
      for (const code of i18n.SUPPORTED_LANGS) {
        assert.ok(item.label[code], `Missing label.${code} for ${dim}.${item.key}`);
        assert.ok(item[code], `Missing text.${code} for ${dim}.${item.key}`);
      }
    }
  }
});

test('resolveLang supports explicit and browser-detected ja/ko/zh/en', () => {
  assert.equal(i18n.resolveLang('ja'), 'ja');
  assert.equal(i18n.resolveLang('ko'), 'ko');
  const prevNav = globalThis.navigator;
  try {
    Object.defineProperty(globalThis, 'navigator', { value: { language: 'ja-JP' }, configurable: true });
    assert.equal(i18n.resolveLang('auto'), 'ja');
    Object.defineProperty(globalThis, 'navigator', { value: { language: 'ko-KR' }, configurable: true });
    assert.equal(i18n.resolveLang('auto'), 'ko');
    Object.defineProperty(globalThis, 'navigator', { value: { language: 'zh-CN' }, configurable: true });
    assert.equal(i18n.resolveLang('auto'), 'zh');
    Object.defineProperty(globalThis, 'navigator', { value: { language: 'en-US' }, configurable: true });
    assert.equal(i18n.resolveLang('auto'), 'en');
  } finally {
    if (prevNav !== undefined) Object.defineProperty(globalThis, 'navigator', { value: prevNav, configurable: true });
  }
});

test('director builds and strips Japanese and Korean blocks idempotently', () => {
  const { characters } = storage.createDemoCast();
  const assets = engine.selectAssets('アリア 全身', characters, { target: 'chatgpt' });

  const jaPrompt = '雨のカフェ窓辺のアリア、全身。';
  const jaOut = director.buildPrompt(jaPrompt, {
    target: 'chatgpt',
    chatgptEnglish: false,
    lang: 'ja',
    style: 'anime2d',
    shot: { lens: 'low' },
    castCharacters: [characters[0]]
  }, assets);
  assert.ok(jaOut.includes(director.JA_START.trim()));
  assert.ok(jaOut.includes('2Dアニメ'));
  assert.equal(director.stripDirectorBlock(jaOut), jaPrompt);

  const koPrompt = '비 오는 카페 창가의 아리아, 전신.';
  const koOut = director.buildPrompt(koPrompt, {
    target: 'chatgpt',
    chatgptEnglish: false,
    lang: 'ko',
    style: 'anime2d',
    shot: { lens: 'low' },
    castCharacters: [characters[0]]
  }, assets);
  assert.ok(koOut.includes(director.KO_START.trim()));
  assert.ok(koOut.includes('2D 애니메이션'));
  assert.equal(director.stripDirectorBlock(koOut), koPrompt);
});

test('engine detects Japanese and Korean aliases, framing, PixAI placeholders, and conflicts', () => {
  const { characters } = storage.createDemoCast();
  assert.deepEqual(engine.detectCast('アリアとカエル', characters).map((c) => c.id), ['char_aria', 'char_kael']);
  assert.deepEqual(engine.detectCast('아리아와 카엘', characters).map((c) => c.id), ['char_aria', 'char_kael']);
  assert.equal(engine.detectFraming('アリアの横顔'), 'profile');
  assert.equal(engine.detectFraming('아리아 전신샷'), 'full_body');
  assert.equal(engine.pixaiPlaceholder(2, 'ja'), '@画像2');
  assert.equal(engine.pixaiPlaceholder(3, 'ko'), '@이미지3');
  assert.equal(engine.findLocalConflicts('アリアは金髪でメガネなし', [characters[0]], 'ja').length, 2);
  assert.equal(engine.findLocalConflicts('아리아 금발 안경 벗고', [characters[0]], 'ko').length, 2);
});
