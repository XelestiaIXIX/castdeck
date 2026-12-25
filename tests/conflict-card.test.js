'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const conflictCard = require('../src/conflict-card.js');

function createFakeDom() {
  const byId = new Map();
  function makeNode(tag) {
    const listeners = {};
    const node = {
      tagName: tag.toUpperCase(),
      style: {},
      dataset: {},
      children: [],
      textContent: '',
      _id: '',
      attrs: {},
      get id() { return this._id; },
      set id(v) { this._id = v; byId.set(v, this); },
      setAttribute(k, v) { this.attrs[k] = String(v); },
      getAttribute(k) { return this.attrs[k] || null; },
      appendChild(child) { this.children.push(child); return child; },
      remove() { if (this._id) byId.delete(this._id); },
      addEventListener(evt, fn) { (listeners[evt] ||= []).push(fn); },
      click() { (listeners.click || []).forEach((fn) => fn()); },
      find(pred) {
        if (pred(this)) return this;
        for (const c of this.children) {
          const hit = c.find(pred);
          if (hit) return hit;
        }
        return null;
      }
    };
    return node;
  }
  const body = makeNode('body');
  return {
    body,
    documentElement: body,
    createElement: makeNode,
    getElementById: (id) => byId.get(id) || null
  };
}

const SAMPLE_CONFLICTS = [
  {
    id: 'c1',
    label: 'Aria · Hair',
    match: 'blonde',
    against: 'silver-white hair',
    removal: { start: 0, end: 6, text: 'blonde' }
  },
  {
    id: 'c2',
    label: 'Aria · Eyewear',
    match: 'no glasses',
    against: 'round glasses',
    removal: { start: 11, end: 21, text: 'no glasses' }
  }
];

test('conflict card resolves All Default and hides fallback banner when not requested', async () => {
  const doc = createFakeDom();
  const promise = conflictCard.open(SAMPLE_CONFLICTS, doc, { lang: 'en', source: 'local', showFallbackBanner: false });
  const card = doc.getElementById(conflictCard.CARD_ID);
  assert.ok(card);
  assert.equal(card.find((n) => n.dataset && n.dataset.conflictSource === 'local'), null);

  card.find((n) => n.dataset && n.dataset.action === 'all-default').click();
  const result = await promise;
  assert.deepEqual(result, { c1: 'default', c2: 'default' });
});

test('conflict card renders AI badge and returns mixed choices', async () => {
  const doc = createFakeDom();
  const promise = conflictCard.open(SAMPLE_CONFLICTS, doc, { lang: 'en', source: 'ai', model: 'gpt-4o-mini' });
  const card = doc.getElementById(conflictCard.CARD_ID);
  assert.ok(card.find((n) => n.dataset && n.dataset.conflictSource === 'ai'));

  card.find((n) => n.dataset && n.dataset.conflict === 'c1' && n.dataset.choice === 'default').click();
  card.find((n) => n.dataset && n.dataset.action === 'continue').click();
  const result = await promise;
  assert.deepEqual(result, { c1: 'default', c2: 'original' });
});

test('conflict card cancel resolves null', async () => {
  const doc = createFakeDom();
  const promise = conflictCard.open(SAMPLE_CONFLICTS, doc, { lang: 'zh', source: 'local', showFallbackBanner: true, fallbackReason: 'timeout' });
  const card = doc.getElementById(conflictCard.CARD_ID);
  assert.ok(card.find((n) => n.dataset && n.dataset.conflictSource === 'local'));
  card.find((n) => n.dataset && n.dataset.action === 'cancel').click();
  assert.equal(await promise, null);
});
