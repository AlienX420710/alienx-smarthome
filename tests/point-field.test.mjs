import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  chapterProgress,
  emulated,
  fewerPoints,
  samplePoints,
  seeded,
  shapeTools,
} from '../public/point-field.js';
import { shuffled } from '../public/tile-shuffle.js';

const sample = (name, shape, total, size) => {
  const target = {
    positions: new Float32Array(total * 3),
    colors: new Uint8Array(total * 4),
  };
  const tools = shapeTools(seeded(name));
  for (let start = 0; start < total; start += size)
    samplePoints(shape, tools, target, start, Math.min(total, start + size));
  return target;
};
const sphere = (put, u, { ball, lit }) => {
  const at = ball();
  put(at[0] + u * 0, at[1], at[2], lit([0.2, 0.9, 0.4], at));
};

test('a shape has the same points however it is split up', () => {
  const whole = sample('sphere', sphere, 500, 500);
  assert.deepEqual(sample('sphere', sphere, 500, 37), whole);
  assert.notDeepEqual(sample('other', sphere, 500, 500), whole);
  for (let i = 0; i < 1500; i += 3) {
    const [x, y, z] = whole.positions.subarray(i, i + 3);
    assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 1e-5);
  }
});

test('seeded numbers stay in range and spread out', () => {
  const random = seeded('range');
  let sum = 0;
  for (let i = 0; i < 4000; i++) {
    const value = random();
    assert.ok(value >= 0 && value < 1);
    sum += value;
  }
  assert.ok(Math.abs(sum / 4000 - 0.5) < 0.03);
});

test('scrolling through chapters moves from the first shape to the last', () => {
  const boxes = (scroll) =>
    [0, 1, 2].map((i) => ({ top: i * 1000 - scroll, height: 1000 }));
  assert.equal(chapterProgress(boxes(0), 400), 0);
  assert.equal(chapterProgress(boxes(600), 400), 0.5);
  assert.equal(chapterProgress(boxes(1100), 400), 1);
  assert.equal(chapterProgress(boxes(9000), 400), 2);
  assert.equal(chapterProgress([], 400), 0);
});

test('software drawing is told apart from a real graphics chip', () => {
  for (const name of [
    'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)',
    'llvmpipe (LLVM 15.0.7, 256 bits)',
    'Microsoft Basic Render Driver',
  ])
    assert.equal(emulated(name), true);
  for (const name of ['Apple GPU', 'Adreno (TM) 740', '', null])
    assert.equal(emulated(name), false);
});

test('points are dropped only while that makes the picture faster', () => {
  assert.equal(fewerPoints(60, 0), false);
  assert.equal(fewerPoints(20, 0), true);
  assert.equal(fewerPoints(28, 20), true);
  assert.equal(fewerPoints(30, 30), false);
});

test('shuffling keeps every tile and always changes the first', () => {
  const items = ['a', 'b', 'c', 'd', 'e', 'f'];
  for (const random of [() => 0, () => 0.999, Math.random]) {
    const result = shuffled(items, random);
    assert.notEqual(result[0], 'a');
    assert.deepEqual([...result].sort(), items);
  }
  assert.deepEqual(shuffled(['a']), ['a']);
  assert.deepEqual(shuffled([]), []);
});
