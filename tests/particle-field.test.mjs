import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(
  new URL('../public/particle-field.js', import.meta.url),
  'utf8',
);
const config = {
  selector: '.face',
  particleClass: 'field__particle',
  perContainer: 3,
  timeZone: 'America/Chicago',
  themes: [
    {
      name: 'snow',
      symbols: ['flake'],
      colors: ['#ffffff'],
      from: '12-01',
      to: '12-31',
    },
    {
      name: 'fireworks',
      symbols: ['spark'],
      colors: ['#ffd700'],
      from: '12-31',
      to: '01-02',
    },
    {
      name: 'harvest',
      symbols: ['leaf'],
      colors: ['#c2410c'],
      nth: { month: 11, weekday: 4, n: 4 },
      daysBefore: 6,
    },
  ],
  fallback: {
    name: 'sparks',
    symbols: ['spark', 'dot'],
    colors: ['#39ff5a', '#7dd3fc'],
  },
};

function node(tag) {
  const attributes = {};
  const vars = {};
  return {
    tag,
    attributes,
    vars,
    dataset: {},
    children: [],
    className: '',
    style: { setProperty: (name, value) => (vars[name] = value) },
    setAttribute: (name, value) => (attributes[name] = value),
    append(...items) {
      this.children.push(...items);
    },
  };
}
function run(now, particles = config, faces = [node('div'), node('div')]) {
  const listeners = new Map();
  const RealDate = Date;
  class FixedDate extends RealDate {
    constructor(...args) {
      super(...(args.length ? args : [now]));
    }
    static now() {
      return new RealDate(now).getTime();
    }
  }
  const document = {
    currentScript: {
      dataset: {
        particles:
          typeof particles === 'string' ? particles : JSON.stringify(particles),
      },
    },
    querySelectorAll: (selector) => (selector === '.face' ? faces : []),
    createElement: (tag) => node(tag),
    createElementNS: (_ns, tag) => node(tag),
    addEventListener(type, fn) {
      listeners.set(type, fn);
    },
  };
  const context = vm.createContext({ document, window: {}, Date: FixedDate });
  vm.runInContext(source, context);
  return { faces, listeners, context, document };
}
const themeOf = ({ faces }) => faces.map((f) => f.dataset.particleTheme);

test('fills every container with styled, hidden particles from today’s theme', () => {
  const { faces } = run('2026-12-22T15:00:00Z');
  assert.deepEqual(themeOf({ faces }), ['snow', 'snow']);
  for (const face of faces) {
    assert.equal(face.children.length, 3);
    for (const particle of face.children) {
      assert.equal(particle.className, 'field__particle');
      assert.equal(particle.attributes['aria-hidden'], 'true');
      assert.equal(particle.vars['--particle-color'], '#ffffff');
      assert.match(particle.vars['--particle-x'], /^\d+(\.\d)?%$/);
      assert.match(particle.vars['--particle-y'], /^\d+(\.\d)?%$/);
      assert.match(particle.vars['--particle-delay'], /^-\d+\.\d{2}s$/);
      const [art] = particle.children;
      assert.equal(art.tag, 'svg');
      assert.equal(art.children[0].attributes.href, '#flake');
    }
  }
});

test('reads the date in the configured time zone, not UTC', () => {
  // 03:00 UTC on January 1 is still December 31 in Chicago: the fireworks
  // range starts that day, but the snow range is listed first and wins.
  assert.deepEqual(themeOf(run('2027-01-01T03:00:00Z')), ['snow', 'snow']);
  // A range that wraps the new year: January 2 in Chicago.
  assert.deepEqual(themeOf(run('2027-01-02T20:00:00Z')), [
    'fireworks',
    'fireworks',
  ]);
  assert.deepEqual(themeOf(run('2027-01-03T20:00:00Z')), ['sparks', 'sparks']);
});

test('works out a moving holiday from the nth weekday of the month', () => {
  // Thanksgiving 2026 is Thursday, November 26; the theme starts 6 days before.
  assert.deepEqual(themeOf(run('2026-11-20T18:00:00Z')), [
    'harvest',
    'harvest',
  ]);
  assert.deepEqual(themeOf(run('2026-11-26T18:00:00Z')), [
    'harvest',
    'harvest',
  ]);
  assert.deepEqual(themeOf(run('2026-11-19T18:00:00Z')), ['sparks', 'sparks']);
  assert.deepEqual(themeOf(run('2026-11-27T18:00:00Z')), ['sparks', 'sparks']);
  // 2027: Thursday, November 25.
  assert.deepEqual(themeOf(run('2027-11-25T18:00:00Z')), [
    'harvest',
    'harvest',
  ]);
});

test('does nothing with a broken or unsafe configuration', () => {
  for (const bad of [
    'not json',
    { ...config, particleClass: 'bad class" onclick="x' },
    { ...config, perContainer: 500 },
    {
      ...config,
      fallback: { ...config.fallback, colors: ['red;background:url(x)'] },
    },
    {
      ...config,
      themes: [{ ...config.themes[0], symbols: ['x" href="javascript:'] }],
    },
  ]) {
    const { faces } = run('2026-12-22T15:00:00Z', bad);
    assert.deepEqual(
      faces.map((f) => f.children.length),
      [0, 0],
      JSON.stringify(bad),
    );
  }
});

test('fills only new containers after a page swap, never twice', () => {
  const faces = [node('div')];
  const { listeners } = run('2026-06-10T15:00:00Z', config, faces);
  assert.equal(faces[0].children.length, 3);
  faces.push(node('div'));
  listeners.get('astro:page-load')();
  listeners.get('astro:page-load')();
  assert.deepEqual(
    faces.map((f) => f.children.length),
    [3, 3],
  );
  assert.deepEqual(
    faces.map((f) => f.dataset.particleTheme),
    ['sparks', 'sparks'],
  );
});
