import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readRequest, searchCommands } from '../public/command-palette.js';
import { box, stepWorld } from '../public/page-effects.js';

const list = [
  { name: 'Home', description: 'Start', keywords: 'beginning' },
  { name: 'Orders', description: 'Breakfast', keywords: 'burrito food' },
  { name: 'Beam it up', alias: '/beam', description: 'Ship', keywords: 'ufo' },
  { name: 'Start a project', description: 'Tell me', keywords: 'hire' },
];
const names = (query) => searchCommands(list, query).map(({ name }) => name);

test('search ranks names over descriptions and needs every word', () => {
  assert.deepEqual(
    names(''),
    list.map(({ name }) => name),
  );
  assert.deepEqual(names('start'), ['Start a project', 'Home']);
  assert.deepEqual(names('/beam'), ['Beam it up']);
  assert.deepEqual(names('  BURRITO '), ['Orders']);
  assert.deepEqual(names('breakfast burrito'), ['Orders']);
  assert.deepEqual(names('breakfast ufo'), []);
});

test('a question finds what it is about', () => {
  assert.deepEqual(names('Do you have any burritos?'), ['Orders']);
  assert.deepEqual(names('how do I start'), ['Start a project', 'Home']);
  assert.deepEqual(names('is there a burrito ufo?'), []);
  // Filler alone is still a search, so typing the first letters works.
  assert.deepEqual(names('a'), names('a '));
  assert.ok(names('a').length > 0);
  assert.deepEqual(names('?'), names(''));
});

test('only sentences become requests', () => {
  const rules = {
    fallback: 'site',
    types: [
      ['shop', ['online store', 'sell']],
      ['app', ['app']],
    ],
  };
  const read = (text) => readRequest(text, rules);
  assert.equal(read('home'), null);
  assert.equal(read('/beam it up now please'), null);
  assert.equal(read('i need'), null);
  assert.deepEqual(read(' I need a website for my bakery '), {
    text: 'I need a website for my bakery',
    type: 'site',
  });
  assert.equal(read('we want an online store').type, 'shop');
  // Whole words only: "happy" is not an app.
  assert.equal(read('make my happy customers happier').type, 'site');
  assert.equal(read('I need help '.repeat(100)).text.length, 600);
  assert.equal(readRequest('I need a website', undefined), null);
});

test('fallen pieces settle, stay finite and stay on the page', () => {
  const [width, height] = [1280, 800];
  const walls = [
    box(width / 2, height + 200, width + 4000, 400, true),
    box(-200, -1600, 400, 6800, true),
    box(width + 200, -1600, 400, 6800, true),
  ];
  const pieces = Array.from({ length: 40 }, (_, i) =>
    box(
      60 + ((i * 137) % 1160),
      40 + ((i * 61) % 700),
      60 + ((i * 53) % 420),
      24 + ((i * 17) % 60),
    ),
  );
  for (let i = 0; i < 1200; i++) stepWorld([...pieces, ...walls], 1 / 120);
  for (const piece of pieces) {
    assert.ok(Number.isFinite(piece.x + piece.y + piece.turn));
    assert.ok(piece.x > 0 && piece.x < width && piece.y < height);
    assert.ok(Math.hypot(piece.vx, piece.vy) < 120);
  }
});
