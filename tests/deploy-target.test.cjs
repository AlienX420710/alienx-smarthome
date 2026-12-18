const productionWorker = require('../package.json').name;
const test = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { dirname, join } = require('node:path');
const { pathToFileURL } = require('node:url');

const builtConfig = '.cloudflare/output/v1/workers/default/worker.config.json';

async function loadGuard() {
  return import(
    `${pathToFileURL(join(__dirname, '../scripts/verify-deploy-target.mjs')).href}?test=${Date.now()}-${Math.random()}`
  );
}

function writeBuilt(root, config) {
  const path = join(root, builtConfig);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(
    path,
    typeof config === 'string' ? config : JSON.stringify(config),
  );
  return path;
}

function fixture({ built = { name: productionWorker } } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'site-deploy-target-'));
  writeFileSync(join(root, 'cloudflare.config.ts'), 'export default {};\n');
  if (built) writeBuilt(root, built);
  return root;
}

async function withFixture(options, run) {
  const root = fixture(options);
  try {
    await run(root, (await loadGuard()).verifyDeployTarget);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test('accepts the built production Worker target', () =>
  withFixture({}, (root, verify) => {
    assert.deepEqual(
      verify(root, { WRANGLER_CI_OVERRIDE_NAME: productionWorker }),
      { worker: productionWorker, configPath: join(root, builtConfig) },
    );
  }));

test('rejects a Workers Build name override to another Worker', () =>
  withFixture({}, (root, verify) => {
    assert.throws(
      () =>
        verify(root, {
          WRANGLER_CI_OVERRIDE_NAME: `${productionWorker}-recovery-drill`,
        }),
      /WRANGLER_CI_OVERRIDE_NAME targets/,
    );
  }));

test('rejects built output that declares another Worker', () =>
  withFixture(
    { built: { name: `${productionWorker}-recovery-drill` } },
    (root, verify) => {
      assert.throws(() => verify(root, {}), /worker\.config\.json targets/);
    },
  ));

test('rejects built output without a Worker name', () =>
  withFixture(
    { built: { compatibilityDate: '2025-10-08' } },
    (root, verify) => {
      assert.throws(() => verify(root, {}), /worker\.config\.json targets/);
    },
  ));

test('rejects malformed or non-object built output', async () => {
  for (const built of ['{', '[]', 'null']) {
    await withFixture({ built }, (root, verify) => {
      assert.throws(
        () => verify(root, {}),
        /not valid JSON|must contain a configuration object/,
      );
    });
  }
});

test('requires the build output before deploying', () =>
  withFixture({ built: false }, (root, verify) => {
    assert.throws(() => verify(root, {}), /run the build first/);
  }));

test('requires cloudflare.config.ts', () =>
  withFixture({}, (root, verify) => {
    rmSync(join(root, 'cloudflare.config.ts'));
    assert.throws(() => verify(root, {}), /requires cloudflare\.config\.ts/);
  }));

test('rejects legacy Wrangler configuration that cf would ignore', async () => {
  for (const legacy of ['wrangler.json', 'wrangler.jsonc', 'wrangler.toml']) {
    await withFixture({}, (root, verify) => {
      writeFileSync(join(root, legacy), '{}');
      assert.throws(() => verify(root, {}), /is ignored by cf/);
    });
  }
});

test('rejects the retired recovery drill artifacts in a production checkout', () =>
  withFixture({}, (root, verify) => {
    mkdirSync(join(root, 'ops'), { recursive: true });
    writeFileSync(join(root, 'ops', 'recovery-drill.enabled'), 'enabled\n');
    assert.throws(
      () => verify(root, {}),
      /forbidden recovery-drill artifact exists/,
    );
  }));
