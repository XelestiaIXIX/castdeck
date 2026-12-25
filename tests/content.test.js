'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const CONTENT_CODE = fs.readFileSync(path.join(__dirname, '..', 'src', 'content.js'), 'utf8');

function createHarness(hostname) {
  const listeners = [];
  const doc = {
    body: { appendChild() {}, dispatchEvent() {} },
    documentElement: { appendChild() {} },
    querySelector: () => null,
    querySelectorAll: () => [],
    getElementById: () => null,
    createElement: () => ({
      style: {}, setAttribute() {}, addEventListener() {}, appendChild() {}, insertBefore() {}, remove() {}
    }),
    addEventListener: () => {},
    execCommand: () => true
  };
  const sandbox = {
    console,
    setTimeout: () => 1,
    clearTimeout: () => {},
    requestAnimationFrame: (fn) => fn(),
    location: { hostname, href: `https://${hostname}/chat` },
    document: doc,
    window: { getSelection: () => ({ removeAllRanges() {}, addRange() {} }) },
    MutationObserver: class { observe() {} disconnect() {} },
    chrome: {
      runtime: {
        onMessage: { addListener: (fn) => listeners.push(fn) }
      }
    },
    CastDeckI18n: require('../src/i18n.js'),
    CastDeckPresets: require('../src/presets.js'),
    CastDeckStorage: {
      ...require('../src/storage.js'),
      loadState: async () => require('../src/storage.js').defaultState()
    },
    CastDeckEngine: require('../src/engine.js'),
    CastDeckDirector: require('../src/director.js'),
    CastDeckConflictCard: require('../src/conflict-card.js')
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(CONTENT_CODE, sandbox);
  return { sandbox, listeners };
}

test('content script boots cleanly on ChatGPT, Gemini, and PixAI hosts', () => {
  for (const host of ['chatgpt.com', 'gemini.google.com', 'pixai.art']) {
    const { sandbox, listeners } = createHarness(host);
    assert.equal(sandbox.__castDeckLoaded, true);
    assert.equal(listeners.length, 1);
  }
});

test('content script ignores unrelated messages and handles missing composer safely', async () => {
  const { listeners } = createHarness('chatgpt.com');
  const listener = listeners[0];
  assert.equal(listener({ type: 'unrelated' }, {}, () => {}), false);

  const response = await new Promise((resolve) => {
    const asyncHandled = listener({ type: 'castdeck-director-refs', overrides: {} }, {}, resolve);
    assert.equal(asyncHandled, true);
  });
  assert.equal(response.ok, false);
  assert.match(response.error, /ChatGPT/i);
});
