import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

// TypeScript 7 (the native compiler) has no classic JavaScript compiler API, which
// `astro check` and the transpiling tests still need. `typescript` therefore stays
// on 6.x while the `typescript7` alias runs the repository type check.
const require = createRequire(import.meta.url);
const readJson = (path) =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const major = (name) =>
  Number(require(`${name}/package.json`).version.split('.')[0]);

test('typescript keeps the 6.x compiler API for astro check and tests', () => {
  assert.equal(major('typescript'), 6);
  assert.equal(typeof require('typescript').transpileModule, 'function');
});

test('the repository type check runs the TypeScript 7 compiler', () => {
  assert.equal(major('typescript7'), 7);
  const { scripts } = readJson('../package.json');
  assert.match(
    scripts.typecheck,
    /&& astro check && node node_modules\/typescript7\/bin\/tsc --noEmit$/,
  );
});
