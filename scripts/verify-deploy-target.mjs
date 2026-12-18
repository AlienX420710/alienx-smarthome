import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const productionWorker = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
).name;

export const forbiddenProductionArtifacts = [
  'ops/recovery-drill.enabled',
  'ops/recovery-drill-worker.mjs',
  'scripts/recovery-drill.mjs',
  'wrangler.recovery-drill.json',
];

// cf only reads cloudflare.config.ts; a leftover Wrangler file would be ignored
// at deploy time and must not silently diverge from the deployed Worker.
export const legacyWranglerConfigs = [
  'wrangler.json',
  'wrangler.jsonc',
  'wrangler.toml',
];

export const sourceConfig = 'cloudflare.config.ts';

// `cf deploy --prebuilt` uploads the default Worker from this build output.
export const builtWorkerConfig =
  '.cloudflare/output/v1/workers/default/worker.config.json';

function readJson(path, label) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new Error(`${label} is not valid JSON: ${error.message}`);
  }
}

function assertWorkerName(value, label) {
  if (value !== productionWorker) {
    throw new Error(
      `${label} targets ${JSON.stringify(value)}; expected ${productionWorker}`,
    );
  }
}

export function verifyDeployTarget(root = process.cwd(), env = process.env) {
  for (const artifact of forbiddenProductionArtifacts) {
    if (existsSync(resolve(root, artifact))) {
      throw new Error(
        `Production deployment blocked: forbidden recovery-drill artifact exists: ${artifact}`,
      );
    }
  }

  for (const legacy of legacyWranglerConfigs) {
    if (existsSync(resolve(root, legacy))) {
      throw new Error(
        `Production deployment blocked: ${legacy} is ignored by cf; keep Worker configuration in ${sourceConfig}`,
      );
    }
  }

  if (!existsSync(resolve(root, sourceConfig))) {
    throw new Error(`Production deployment requires ${sourceConfig}`);
  }

  const overrideName = env.WRANGLER_CI_OVERRIDE_NAME;
  if (overrideName !== undefined) {
    assertWorkerName(overrideName, 'WRANGLER_CI_OVERRIDE_NAME');
  }

  const builtPath = resolve(root, builtWorkerConfig);
  if (!existsSync(builtPath)) {
    throw new Error(
      `Production deployment requires the built Worker configuration ${builtWorkerConfig}; run the build first`,
    );
  }

  const built = readJson(builtPath, builtWorkerConfig);
  if (!built || typeof built !== 'object' || Array.isArray(built)) {
    throw new Error(`${builtWorkerConfig} must contain a configuration object`);
  }
  assertWorkerName(built.name, builtWorkerConfig);

  console.log(
    `Verified production deploy target: ${productionWorker} via ${builtWorkerConfig}`,
  );
  return { worker: productionWorker, configPath: builtPath };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    verifyDeployTarget();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
