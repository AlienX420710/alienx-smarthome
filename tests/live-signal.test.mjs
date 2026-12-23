import assert from 'node:assert/strict';
import { test } from 'node:test';
import { edgeLocation, median } from '../public/live-signal.js';

test('median ignores order and reports nothing without a reply', () => {
  assert.equal(median([]), null);
  assert.equal(median([90, 10, 30]), 30);
  assert.equal(median([10, 40, 20, 30]), 25);
});

test('edge location comes only from a well-formed request ID', () => {
  assert.equal(edgeLocation('a6e48a4a3f34563a-ORD'), 'ORD');
  for (const value of [null, '', 'a6e48a4a3f34563a', 'x-ORD', 'a1-<b>'])
    assert.equal(edgeLocation(value), null);
});
