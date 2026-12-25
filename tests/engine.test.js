'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const storage = require('../src/storage.js');
const engine = require('../src/engine.js');

const { characters } = storage.createDemoCast();

test('detectCast matches English and Chinese aliases and respects explicit order', () => {
  const matched = engine.detectCast('Draw 艾莉亚 and Kael at a cafe', characters);
  assert.deepEqual(matched.map((c) => c.id), ['char_aria', 'char_kael']);

  const explicit = engine.detectCast('Draw Aria', characters, ['char_kael', 'char_aria']);
  assert.deepEqual(explicit.map((c) => c.id), ['char_kael', 'char_aria']);
});

test('selectAssets attaches body on full-body prompts and orders body first on Gemini', () => {
  const gptAssets = engine.selectAssets('Aria full body standing in rain', characters, { target: 'chatgpt' });
  assert.deepEqual(gptAssets.map((a) => a.slot), ['face', 'body']);

  const geminiAssets = engine.selectAssets('Aria full body standing in rain', characters, { target: 'gemini' });
  assert.deepEqual(geminiAssets.map((a) => a.slot), ['body', 'face']);
});

test('selectAssets skips profile on Gemini unless forced', () => {
  const autoGemini = engine.selectAssets('Kael side profile portrait', characters, { target: 'gemini' });
  assert.deepEqual(autoGemini.map((a) => a.slot), ['face']);

  const forcedGemini = engine.selectAssets('Kael side profile portrait', characters, { target: 'gemini', profile: 'on' });
  assert.deepEqual(forcedGemini.map((a) => a.slot), ['face', 'profile']);
});

test('libraryAttachName creates deterministic fingerprinted identifier', () => {
  const name = engine.libraryAttachName({ charName: 'Aria', slot: 'face', variantTag: 'default', sha256Prefix: 'aa1021' });
  assert.equal(name, 'CastDeck_Aria_face_default_aa1021');
});

test('pixaiSlotPlan enforces 6-slot limit and supports slot reuse', () => {
  const plan = engine.pixaiSlotPlan(1, 2);
  assert.deepEqual(plan.slots, [2, 3]);
  assert.equal(plan.upload, true);

  const reused = engine.pixaiSlotPlan(3, 2, [2, 3]);
  assert.equal(reused.upload, false);

  const overflow = engine.pixaiSlotPlan(5, 2);
  assert.equal(overflow.error, 'errPixaiSlotsFull');
});

test('findLocalConflicts detects trait keywords and resolveConflicts splits original vs default', () => {
  const cast = engine.detectCast('Aria with blonde hair and no glasses', characters);
  const conflicts = engine.findLocalConflicts('Aria with blonde hair and no glasses', cast, 'en');
  assert.equal(conflicts.length, 2);

  const choices = {
    [conflicts[0].id]: 'default',  // remove blonde
    [conflicts[1].id]: 'original'  // keep no glasses, suppress default glasses trait
  };
  const resolved = engine.resolveConflicts('Aria with blonde hair and no glasses', conflicts, choices);
  assert.ok(!/blonde/i.test(resolved.prompt));
  assert.ok(/no glasses/i.test(resolved.prompt));
  assert.deepEqual(resolved.suppressedTraits.char_aria, ['trait_aria_glasses']);
});
