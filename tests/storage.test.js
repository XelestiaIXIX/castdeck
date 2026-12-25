'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const storage = require('../src/storage.js');

function createMockStore() {
  const data = new Map();
  return {
    async get(key) {
      if (typeof key === 'string') return data.has(key) ? { [key]: data.get(key) } : {};
      const out = {};
      for (const k of key) if (data.has(k)) out[k] = data.get(k);
      return out;
    },
    async set(obj) {
      for (const [k, v] of Object.entries(obj)) data.set(k, v);
    },
    async remove(keys) {
      for (const k of Array.isArray(keys) ? keys : [keys]) data.delete(k);
    }
  };
}

test('normalizeState provides safe defaults with AI disabled', () => {
  const state = storage.normalizeState({});
  assert.equal(state.version, 1);
  assert.equal(state.settings.ai.enabled, false);
  assert.equal(state.settings.chatgptEnglish, true);
  assert.deepEqual(state.characters, []);
});

test('installDemoCast persists Aria & Kael PNG metadata and upgrades stale SVG entries', async () => {
  const store = createMockStore();
  const { state, added } = await storage.installDemoCast(store);
  assert.equal(added, 2);
  assert.equal(state.characters.length, 2);

  for (const char of state.characters) {
    for (const asset of char.assets) {
      assert.ok(asset.filename.endsWith('.png'), `${asset.id} should use .png filename`);
      assert.equal(asset.mimeType, 'image/png');
    }
  }

  const ariaBlob = await storage.getAssetBlob('asset_aria_face', store);
  assert.ok(ariaBlob.startsWith('data:image/png') || ariaBlob.startsWith('data:image/svg+xml'));

  // Simulate older stale .svg metadata and verify idempotent upgrade to .png
  const staleState = await storage.loadState(store);
  staleState.characters[0].assets[0].filename = 'aria-face-default.svg';
  staleState.characters[0].assets[0].mimeType = 'image/svg+xml';
  await storage.saveState(staleState, store);

  const second = await storage.installDemoCast(store);
  assert.equal(second.added, 0);
  assert.equal(second.state.characters.length, 2);
  assert.equal(second.state.characters[0].assets[0].filename, 'aria-face-default.png');
  assert.equal(second.state.characters[0].assets[0].mimeType, 'image/png');
});

test('exportBackup and importBackup round-trip characters and image blobs', async () => {
  const storeA = createMockStore();
  await storage.installDemoCast(storeA);
  const backup = await storage.exportBackup(storeA);
  assert.equal(backup.format, 'castdeck-backup-v1');
  assert.ok(backup.blobs.asset_kael_face);

  const storeB = createMockStore();
  await storage.importBackup(backup, storeB);
  const loaded = await storage.loadState(storeB);
  assert.equal(loaded.characters.length, 2);
  assert.equal(await storage.getAssetBlob('asset_kael_face', storeB), backup.blobs.asset_kael_face);
});

test('all demo SVG blobs are strict XML without unescaped ampersands and getAssetBlob auto-heals stale cache', async () => {
  const { blobs } = storage.createDemoCast();
  const badAmp = /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/;
  for (const [id, url] of Object.entries(blobs)) {
    const svg = decodeURIComponent(url.replace(/^data:image\/svg\+xml;charset=utf-8,/, ''));
    assert.equal(badAmp.test(svg), false, `${id} contains unescaped ampersand in SVG`);
  }
  assert.ok(decodeURIComponent(blobs.asset_aria_face).includes('Silver Hair &amp; Glasses'));

  const store = createMockStore();
  const broken = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg><text>Silver Hair & Glasses</text></svg>');
  await storage.saveAssetBlob('asset_aria_face', broken, store);
  const healed = await storage.getAssetBlob('asset_aria_face', store);
  assert.ok(!healed.includes('Silver%20Hair%20%26%20Glasses'));
  const healedSvg = decodeURIComponent(healed.replace(/^data:image\/svg\+xml;charset=utf-8,/, ''));
  assert.equal(badAmp.test(healedSvg), false);
});
