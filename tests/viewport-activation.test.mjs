import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const source = readFileSync(
  new URL('../public/viewport-activation.js', import.meta.url),
  'utf8',
);
const config = {
  selector: '.card',
  activeClass: 'is-active',
  media: '(hover: none)',
  inset: 0.4,
  motion: { attribute: 'data-motion', event: 'site:motion-change' },
};
function events() {
  const listeners = new Map();
  return {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    dispatch(type) {
      for (const fn of listeners.get(type) ?? []) fn({ type });
    },
    count(type) {
      return listeners.get(type)?.size ?? 0;
    },
  };
}
function element() {
  const classes = new Set(['is-active']);
  return {
    classes,
    classList: {
      remove: (name) => classes.delete(name),
      toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)),
    },
  };
}
function fixture({ matches = true, motion = null, activation = config } = {}) {
  const observers = [];
  const cards = [element(), element()];
  const media = { ...events(), matches };
  const attributes = { 'data-motion': motion };
  const document = {
    ...events(),
    currentScript: {
      dataset: {
        activation:
          typeof activation === 'string'
            ? activation
            : JSON.stringify(activation),
      },
    },
    documentElement: { getAttribute: (name) => attributes[name] ?? null },
    querySelectorAll: (selector) => (selector === '.card' ? cards : []),
  };
  const window = {
    ...events(),
    innerHeight: 1000,
    matchMedia: (query) => {
      window.query = query;
      return media;
    },
  };
  const context = vm.createContext({
    document,
    window,
    IntersectionObserver: class {
      constructor(callback, options) {
        Object.assign(this, { callback, options, observed: [], off: 0 });
        observers.push(this);
      }
      observe(target) {
        this.observed.push(target);
      }
      disconnect() {
        this.off++;
      }
    },
  });
  const run = () => vm.runInContext(source, context);
  return { run, cards, media, observers, document, window, attributes };
}

test('observes configured elements with a centred viewport band', () => {
  const f = fixture();
  f.run();
  assert.equal(f.window.query, '(hover: none)');
  assert.equal(f.observers.length, 1);
  assert.equal(f.observers[0].options.rootMargin, '-400px 0px -400px 0px');
  assert.deepEqual(f.observers[0].observed, f.cards);
  assert.ok(f.cards.every((card) => !card.classes.has('is-active')));
  f.observers[0].callback([
    { target: f.cards[0], isIntersecting: true },
    { target: f.cards[1], isIntersecting: false },
  ]);
  assert.ok(f.cards[0].classes.has('is-active'));
  assert.ok(!f.cards[1].classes.has('is-active'));
});

test('stays inactive without touch motion or when motion is off', () => {
  const noTouch = fixture({ matches: false });
  noTouch.run();
  assert.equal(noTouch.observers.length, 0);
  const off = fixture({ motion: 'off' });
  off.run();
  assert.equal(off.observers.length, 0);
  assert.ok(off.cards.every((card) => !card.classes.has('is-active')));
});

test('re-evaluates on preference, media, resize and page lifecycle', () => {
  const f = fixture();
  f.run();
  f.attributes['data-motion'] = 'off';
  f.document.dispatch('site:motion-change');
  assert.equal(f.observers[0].off, 1);
  assert.equal(f.observers.length, 1);
  f.attributes['data-motion'] = 'on';
  f.media.dispatch('change');
  assert.equal(f.observers.length, 2);
  f.window.dispatch('resize');
  f.document.dispatch('astro:page-load');
  assert.equal(f.observers.length, 4);
  f.document.dispatch('astro:before-swap');
  assert.equal(f.observers[3].off, 1);
});

test('binds once per selector and rejects malformed configuration', () => {
  const f = fixture();
  f.run();
  f.run();
  assert.equal(f.media.count('change'), 1);
  assert.equal(f.window.count('resize'), 1);
  for (const activation of [
    'not json',
    null,
    { ...config, selector: 1 },
    { ...config, inset: 0.5 },
    { ...config, inset: -1 },
  ]) {
    const bad = fixture({ activation });
    bad.run();
    assert.equal(bad.window.count('resize'), 0);
    assert.equal(bad.observers.length, 0);
  }
});
