'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const popup = require('../src/popup.js');

test('collectOverrides resolves random shots deterministically once per click and preserves cast order', () => {
  const { overrides, rolled, modelPicked } = popup.collectOverrides(
    {
      refMode: 'combo',
      framing: 'full_body',
      style: 'random',
      lens: 'random',
      pose: 'model',
      count: '2',
      creativeOutfit: false,
      creativePose: true,
      creativeScene: true
    },
    ['char_kael', 'char_aria'],
    { char_aria: 'winter' },
    'en',
    () => 0
  );

  assert.deepEqual(overrides.cast, ['char_kael', 'char_aria']);
  assert.deepEqual(overrides.variants, { char_aria: 'winter' });
  assert.equal(overrides.refMode, 'combo');
  assert.equal(overrides.style, 'photo');
  assert.equal(overrides.shot.lens, 'wide');
  assert.equal(overrides.shot.pose, 'model');
  assert.equal(overrides.count, 2);
  assert.equal(overrides.creative.outfit, false);
  assert.equal(rolled.length, 2);
  assert.equal(modelPicked.length, 1);
});

test('TARGET_URLS matches ChatGPT, Gemini, and PixAI only', () => {
  assert.ok(popup.TARGET_URLS.test('https://chatgpt.com/c/123'));
  assert.ok(popup.TARGET_URLS.test('https://gemini.google.com/app'));
  assert.ok(popup.TARGET_URLS.test('https://pixai.art/generator/image'));
  assert.ok(!popup.TARGET_URLS.test('https://example.com/'));
});
