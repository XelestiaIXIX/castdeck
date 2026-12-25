'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const storage = require('../src/storage.js');
const engine = require('../src/engine.js');
const director = require('../src/director.js');

const { characters } = storage.createDemoCast();

test('buildPrompt and stripDirectorBlock are idempotent on ChatGPT EN/ZH and Gemini', () => {
  const original = 'Aria reading beside a rainy cafe window.';
  const assets = engine.selectAssets(original, characters, { target: 'chatgpt' });

  const enOut = director.buildPrompt(original, {
    target: 'chatgpt',
    chatgptEnglish: true,
    castCharacters: [characters[0]],
    count: 3
  }, assets);
  assert.ok(enOut.includes('[CastDeck Director v0.2.0 — start]'));
  assert.ok(enOut.endsWith('\nn=3'));
  assert.equal(director.stripDirectorBlock(enOut), original);

  const zhOut = director.buildPrompt(original, {
    target: 'chatgpt',
    chatgptEnglish: false,
    lang: 'zh',
    castCharacters: [characters[0]]
  }, assets);
  assert.ok(zhOut.includes('【CastDeck 导演助手 v0.2.0｜规则开始】'));
  assert.equal(director.stripDirectorBlock(zhOut), original);

  const geminiOut = director.buildPrompt(original, {
    target: 'gemini',
    castCharacters: [characters[0]]
  }, assets);
  assert.ok(geminiOut.startsWith('[Image requirements v0.2.0 — start]\n'));
  assert.ok(geminiOut.includes('- Image 1:'));
  assert.equal(director.stripDirectorBlock(geminiOut), original);
});

test('suppressedTraits omits conflicting trait cleanly without negative phrasing', () => {
  const out = director.buildPrompt('Aria without glasses', {
    target: 'chatgpt',
    chatgptEnglish: true,
    castCharacters: [characters[0]],
    suppressedTraits: { char_aria: ['trait_aria_glasses'] }
  }, []);
  assert.ok(out.includes('silver-white hair'));
  assert.ok(!/round silver-rimmed glasses/i.test(out));
});

test('model choice and style recipes render cleanly with batch distinct instruction', () => {
  const out = director.buildPrompt('Aria on a balcony', {
    target: 'chatgpt',
    chatgptEnglish: true,
    style: 'anime2d',
    styleMood: 'neon_nocturne',
    shot: { lens: 'model', pose: 'model' },
    count: 2,
    castCharacters: [characters[0]]
  }, []);
  assert.ok(out.includes('pure 2D anime cel-shaded illustration'));
  assert.ok(out.includes('cyan and magenta neon'));
  assert.ok(out.includes('distinct option for each of the 2 images'));
});
