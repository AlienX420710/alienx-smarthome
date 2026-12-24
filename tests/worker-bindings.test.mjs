import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// worker-configuration.d.ts is maintained by hand since the Worker moved to
// cloudflare.config.ts: `cf workers types` infers some bindings as loosely typed,
// so the strict committed declarations must stay in step with the real config.
const { worker } = (await import('../cloudflare.config.ts')).default;
const types = readFileSync(
  new URL('../worker-configuration.d.ts', import.meta.url),
  'utf8',
);

const declared = new Map(
  [
    ...(types.match(/interface __BaseEnv_Env \{([^}]*)\}/)?.[1] ?? '').matchAll(
      /^\s*([A-Z0-9_]+): ([^;]+);/gm,
    ),
  ].map(([, name, type]) => [name, type.trim()]),
);

const expectedType = {
  text: (binding) => JSON.stringify(binding.value),
  'rate-limit': () => 'RateLimit',
  assets: () => 'Fetcher',
  kv: () => 'KVNamespace',
  images: () => 'ImagesBinding',
  d1: () => 'D1Database',
  ai: () => 'Ai',
  worker: () => 'AlertService',
};

test('committed Worker types declare exactly the configured bindings', () => {
  assert.ok(declared.size, 'worker-configuration.d.ts has no Env bindings');
  assert.deepEqual([...declared.keys()].sort(), Object.keys(worker.env).sort());
  for (const [name, binding] of Object.entries(worker.env)) {
    const type = expectedType[binding.type];
    assert.ok(type, `No type mapping for ${name} (${binding.type})`);
    assert.equal(declared.get(name), type(binding), name);
  }
});

test('committed Worker types match the configured runtime', () => {
  assert.match(
    types,
    new RegExp(
      `${worker.compatibilityDate} ${[...worker.compatibilityFlags].sort().join(',')}`,
    ),
  );
});
