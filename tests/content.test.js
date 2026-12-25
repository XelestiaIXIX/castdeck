'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const CONTENT_CODE = fs.readFileSync(path.join(__dirname, '..', 'src', 'content.js'), 'utf8');

function createHarness(hostname, opts = {}) {
  const listeners = [];
  const observers = [];
  const byId = new Map();
  let insertCalls = 0;

  function makeNode(tag, id = '') {
    const evts = {};
    const node = {
      tagName: tag.toUpperCase(),
      style: {},
      dataset: {},
      attrs: {},
      children: [],
      parentElement: null,
      textContent: '',
      value: '',
      isConnected: true,
      _id: '',
      get id() { return this._id; },
      set id(v) {
        if (this._id && byId.get(this._id) === this) byId.delete(this._id);
        this._id = String(v);
        if (this._id) byId.set(this._id, this);
      },
      get previousElementSibling() {
        if (!this.parentElement) return null;
        const idx = this.parentElement.children.indexOf(this);
        return idx > 0 ? this.parentElement.children[idx - 1] : null;
      },
      get nextElementSibling() {
        if (!this.parentElement) return null;
        const idx = this.parentElement.children.indexOf(this);
        return idx >= 0 && idx < this.parentElement.children.length - 1
          ? this.parentElement.children[idx + 1] : null;
      },
      getClientRects: () => [{}],
      setAttribute(k, v) {
        this.attrs[k] = String(v);
        if (k === 'id') this.id = v;
      },
      getAttribute(k) { return this.attrs[k] || null; },
      hasAttribute(k) { return k in this.attrs; },
      appendChild(child) {
        if (child.parentElement) child.remove();
        child.parentElement = this;
        this.children.push(child);
        if (child._id) byId.set(child._id, child);
        return child;
      },
      insertBefore(child, ref) {
        this.appendChild(child);
        return child;
      },
      insertAdjacentElement(pos, child) {
        insertCalls += 1;
        if (pos === 'afterend' && this.parentElement) {
          if (child.parentElement) child.remove();
          const idx = this.parentElement.children.indexOf(this);
          child.parentElement = this.parentElement;
          this.parentElement.children.splice(idx + 1, 0, child);
          if (child._id) byId.set(child._id, child);
          return child;
        }
        return child;
      },
      remove() {
        if (this.parentElement) {
          const idx = this.parentElement.children.indexOf(this);
          if (idx >= 0) this.parentElement.children.splice(idx, 1);
          this.parentElement = null;
        }
        const clear = (n) => {
          if (n._id && byId.get(n._id) === n) byId.delete(n._id);
          n.children.forEach(clear);
        };
        clear(this);
      },
      addEventListener(name, fn) { (evts[name] ||= []).push(fn); },
      dispatchEvent(evt) { (evts[evt.type] || []).forEach((fn) => fn(evt)); return true; },
      click() { this.dispatchEvent({ type: 'click', stopPropagation() {} }); },
      focus() {},
      contains(target) {
        if (target === this) return true;
        return this.children.some((c) => c.contains(target));
      },
      closest() { return opts.form || null; },
      querySelectorAll(sel) {
        const out = [];
        const match = (n) => {
          if (sel === '[contenteditable="false"]') return false;
          if (sel.includes('[aria-label]') && n.attrs['aria-label']) return true;
          return false;
        };
        const walk = (n) => {
          for (const c of n.children) {
            if (match(c)) out.push(c);
            walk(c);
          }
        };
        walk(this);
        return out;
      }
    };
    if (id) node.id = id;
    return node;
  }

  const body = makeNode('body');
  if (opts.setup) opts.setup({ body, makeNode, byId });

  const doc = {
    body,
    documentElement: body,
    querySelector: (sel) => {
      if (sel === '#prompt-textarea') return byId.get('prompt-textarea') || null;
      if (sel === '#upload-photos') return byId.get('upload-photos') || null;
      if (sel === '[data-testid="composer-plus-btn"]') return byId.get('plus-btn') || null;
      return null;
    },
    querySelectorAll: (sel) => {
      if (sel === '#prompt-textarea') return byId.has('prompt-textarea') ? [byId.get('prompt-textarea')] : [];
      if (sel === '[data-testid="composer-plus-btn"]') return byId.has('plus-btn') ? [byId.get('plus-btn')] : [];
      return [];
    },
    getElementById: (id) => byId.get(id) || null,
    createElement: (tag) => makeNode(tag),
    addEventListener: () => {},
    execCommand: () => true
  };

  class FakeDataTransfer {
    constructor() {
      const list = [];
      this.items = { add: (file) => list.push(file) };
      this.files = list;
    }
  }

  const storageMod = require('../src/storage.js');
  const demo = storageMod.createDemoCast();
  const stateData = opts.withDemo
    ? { ...storageMod.defaultState(), characters: demo.characters }
    : storageMod.defaultState();

  const sandbox = {
    console,
    setTimeout: (fn, ms) => { if (ms === 0 || ms <= 200) fn(); return 1; },
    clearTimeout: () => {},
    requestAnimationFrame: (fn) => fn(),
    location: { hostname, href: `https://${hostname}/chat` },
    document: doc,
    window: { getSelection: () => ({ removeAllRanges() {}, addRange() {} }) },
    HTMLTextAreaElement: function HTMLTextAreaElement() {},
    Event: class Event { constructor(type) { this.type = type; } },
    DataTransfer: FakeDataTransfer,
    Blob,
    File,
    TextEncoder,
    atob,
    fetch: opts.fetch || (() => { throw new Error('CSP blocked fetch(data:)'); }),
    MutationObserver: class {
      constructor(cb) { this.cb = cb; observers.push(cb); }
      observe() {}
      disconnect() {}
    },
    chrome: {
      runtime: {
        id: 'test-ext-id',
        onMessage: { addListener: (fn) => listeners.push(fn) }
      }
    },
    CastDeckI18n: require('../src/i18n.js'),
    CastDeckPresets: require('../src/presets.js'),
    CastDeckStorage: {
      ...storageMod,
      loadState: async () => stateData,
      getAssetBlob: async (id) => (opts.withDemo ? (demo.blobs[id] || '') : '')
    },
    CastDeckEngine: require('../src/engine.js'),
    CastDeckDirector: require('../src/director.js'),
    CastDeckConflictCard: require('../src/conflict-card.js')
  };
  sandbox.HTMLTextAreaElement.prototype = {};
  Object.defineProperty(sandbox.HTMLTextAreaElement.prototype, 'value', {
    configurable: true,
    set(v) { this._rawValue = v; },
    get() { return this._rawValue || ''; }
  });
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(CONTENT_CODE, sandbox);
  return {
    sandbox, listeners, observers, byId, makeNode,
    getInsertCalls: () => insertCalls
  };
}

const flush = () => new Promise((r) => setImmediate(r));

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

test('ensureButtons coexists peacefully with another extension without MutationObserver tug-of-war', async () => {
  const harness = createHarness('chatgpt.com', {
    setup({ body, makeNode }) {
      const bar = makeNode('div', 'toolbar');
      const plus = makeNode('button', 'plus-btn');
      const otherBtn = makeNode('button', 'xelestia-master-bridge-button');
      bar.appendChild(plus);
      bar.appendChild(otherBtn);
      body.appendChild(bar);
    }
  });
  await flush();

  const bar = harness.byId.get('castdeck-inline-bar');
  const plus = harness.byId.get('plus-btn');
  const otherBtn = harness.byId.get('xelestia-master-bridge-button');
  assert.ok(bar, 'CastDeck inline bar should be mounted');
  assert.equal(bar.parentElement, plus.parentElement);
  // Inserted after the sibling extension button
  assert.equal(bar.previousElementSibling, otherBtn);

  // Simulate another extension moving its button immediately after plus on mutations
  plus.insertAdjacentElement('afterend', otherBtn);
  const callsAfterOtherMove = harness.getInsertCalls();
  harness.observers.forEach((cb) => cb());
  harness.observers.forEach((cb) => cb());
  assert.equal(harness.getInsertCalls(), callsAfterOtherMove, 'CastDeck must perform 0 DOM writes when already in active parent');
});

test('stale zombie inline bar from prior instance is replaced cleanly', async () => {
  const harness = createHarness('chatgpt.com', {
    setup({ body, makeNode }) {
      const toolbar = makeNode('div', 'toolbar');
      const plus = makeNode('button', 'plus-btn');
      const stale = makeNode('span', 'castdeck-inline-bar');
      stale.dataset.castdeckInstance = 'old-zombie-id';
      toolbar.appendChild(plus);
      toolbar.appendChild(stale);
      body.appendChild(toolbar);
    }
  });
  await flush();
  const currentBar = harness.byId.get('castdeck-inline-bar');
  assert.ok(currentBar);
  assert.notEqual(currentBar.dataset.castdeckInstance, 'old-zombie-id');
  assert.ok(harness.byId.get('castdeck-btn-director-refs'));
});

test('quick button click works end-to-end without calling fetch(data:) under strict CSP', async () => {
  let uploadedFiles = [];
  const harness = createHarness('chatgpt.com', {
    withDemo: true,
    setup({ body, makeNode }) {
      const form = makeNode('form', 'chat-form');
      const plus = makeNode('button', 'plus-btn');
      const composer = makeNode('textarea', 'prompt-textarea');
      composer._rawValue = 'Aria smiling';
      Object.defineProperty(composer, 'value', {
        get() { return this._rawValue || ''; },
        set(v) { this._rawValue = v; }
      });
      const upload = makeNode('input', 'upload-photos');
      Object.defineProperty(upload, 'files', {
        get: () => uploadedFiles,
        set: (v) => { uploadedFiles = [...v]; }
      });
      form.appendChild(plus);
      form.appendChild(composer);
      form.appendChild(upload);
      body.appendChild(form);
    }
  });
  await flush();

  // Check exact error via message listener if button flow failed
  const btn = harness.byId.get('castdeck-btn-director-refs');
  assert.ok(btn);
  btn.click();
  for (let i = 0; i < 20; i += 1) await flush();

  const toast = harness.byId.get('castdeck-toast');
  const composer = harness.byId.get('prompt-textarea');
  assert.ok(composer.value.includes('[CastDeck Director v0.1.0 — start]'), `Director block missing. Toast=${toast?.textContent || ''} composer=${composer.value}`);
  assert.equal(uploadedFiles.length, 1, 'Aria face reference file should be attached without fetch()');
  assert.equal(uploadedFiles[0].name, 'aria-face-default.png');
});
