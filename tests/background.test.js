'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const bg = require('../src/background.js');
const storage = require('../src/storage.js');

const { characters } = storage.createDemoCast();

test('analyzeConflictsWithAi skips cleanly when AI is disabled', async () => {
  const res = await bg.analyzeConflictsWithAi(
    { prompt: 'Aria with blonde hair', characters },
    { settings: storage.defaultSettings() }
  );
  assert.equal(res.ok, false);
  assert.equal(res.skipped, true);
});

test('analyzeConflictsWithAi parses OpenAI-compatible JSON response', async () => {
  let calledUrl = '';
  const mockFetch = async (url) => {
    calledUrl = url;
    return {
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              conflicts: [{ charId: 'char_kael', traitId: 'trait_kael_hair', match: 'blonde hair', reason: 'Hair mismatch' }],
              framing: 'full_body',
              suggestedVariants: {}
            })
          }
        }]
      })
    };
  };

  const settings = storage.normalizeSettings({
    ai: { enabled: true, provider: 'openai', baseUrl: 'https://example.invalid/v1', apiKey: 'test-key', model: 'mock-model' }
  });
  const res = await bg.analyzeConflictsWithAi(
    { prompt: 'Aria wears glasses, Kael has blonde hair', characters },
    { settings, fetch: mockFetch }
  );
  assert.equal(calledUrl, 'https://example.invalid/v1/chat/completions');
  assert.equal(res.ok, true);
  assert.equal(res.source, 'ai');
  assert.equal(res.framing, 'full_body');
  assert.equal(res.conflicts.length, 1);
  assert.equal(res.conflicts[0].charId, 'char_kael');
});

test('analyzeConflictsWithAi parses Gemini API response and handles network errors', async () => {
  const geminiSettings = storage.normalizeSettings({
    ai: { enabled: true, provider: 'gemini', apiKey: 'gem-key', model: 'gemini-2.0-flash' }
  });
  const okRes = await bg.analyzeConflictsWithAi(
    { prompt: 'Aria standing', characters },
    {
      settings: geminiSettings,
      fetch: async () => ({
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: '```json\n{"conflicts":[],"framing":"portrait"}\n```' }] } }]
        })
      })
    }
  );
  assert.equal(okRes.ok, true);
  assert.equal(okRes.framing, 'portrait');

  const failRes = await bg.analyzeConflictsWithAi(
    { prompt: 'Aria standing', characters },
    {
      settings: geminiSettings,
      fetch: async () => { throw new Error('offline'); }
    }
  );
  assert.equal(failRes.ok, false);
  assert.equal(failRes.skipped, false);
  assert.equal(failRes.error, 'offline');
});
