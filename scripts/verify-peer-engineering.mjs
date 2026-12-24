import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkEngineeringInventory } from './engineering-inventory.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const peer = process.argv[2];
if (!peer)
  throw new Error('Usage: npm run verify:peer -- /path/to/peer-checkout');
const read = (directory, file) =>
  readFileSync(resolve(directory, file), 'utf8');
const files = [
  '.gitignore',
  'public/.assetsignore',
  'src/styles/accessibility.css',
  'tests/static-asset-policy.test.mjs',
  'src/form-response.ts',
  'public/form-client-engine.js',
  'tests/form-client-engine.test.mjs',
  'scripts/reference-history.mjs',
  'tests/reference-history.test.cjs',
  'scripts/engineering-inventory.mjs',
  'tests/engineering-inventory.test.mjs',
  'public/site-preferences.js',
  'public/status-response.js',
  'public/status-dashboard.js',
  'public/command-palette.js',
  'public/page-effects.js',
  'public/page-level.js',
  'public/page-scenes.js',
  'tests/command-search.test.mjs',
  'tests/status-response.test.mjs',
  'tests/site-preferences.test.mjs',
  'tests/shared-ui-engines.spec.cjs',
  'tests/document-metadata.spec.cjs',
  'src/components/DocumentMetadata.astro',
  'src/navigation-link.ts',
  'tests/navigation-link.test.mjs',
  'src/form-request-engine.ts',
  'tests/form-request-engine.test.mjs',
  'src/form-schema.ts',
  'src/form-delivery.ts',
  'tests/form-schema-delivery.test.mjs',
  'public/canvas-ready.js',
  'public/confirmation-engine.js',
  'tests/confirmation-engine.test.mjs',
  'tests/confirmation.spec.cjs',
  'scripts/prepare-change.mjs',
  'tests/prepare-change.test.mjs',
  'src/styles/site-canvas.css',
  'tests/site-canvas.spec.cjs',
  'public/turnstile-engine.js',
  'tests/turnstile-engine.test.mjs',
  'tests/turnstile-engine.spec.cjs',
  'public/navigation.js',
  'tests/navigation-engine.test.mjs',
  'tests/navigation-engine.spec.cjs',
  'public/point-field.js',
  'public/tile-shuffle.js',
  'public/viewport-activation.js',
  'tests/point-field.test.mjs',
  'tests/viewport-activation.test.mjs',
  'public/particle-field.js',
  'tests/particle-field.test.mjs',
  'scripts/webkit-diagnostics.cjs',
  'tests/webkit-diagnostics.test.cjs',
  '.github/workflows/browser-diagnostics.yml',
  'astro.config.mjs',
  'src/security.ts',
  'src/email-health-engine.ts',
  'src/email-health.ts',
  'src/mail.ts',
  'src/worker.ts',
  'src/status.ts',
  'src/form-engine.ts',
  'src/pages/api/status.ts',
  'src/pages/api/release.ts',
  'public/_headers',
  'scripts/write-release.mjs',
  'scripts/verify-release.mjs',
  'scripts/verify-smoke.mjs',
  'tests/smoke-freshness.test.mjs',
  'tests/release-canvas-contract.test.mjs',
  'scripts/verify-integrity.mjs',
  'scripts/integrity-contract.mjs',
  'scripts/verify-tls-posture.sh',
  'scripts/optimize-images.mjs',
  'tests/image-generation.test.mjs',
  'tests/email-health-cleanup.test.mjs',
  'tests/application-engine.test.mjs',
  'tests/tls-posture-script.test.cjs',
  'scripts/site-config.mjs',
  'scripts/verify-ci.mjs',
  'scripts/publish-ci-approval.mjs',
  'scripts/verify-code-scanning.mjs',
  'scripts/security-audit.mjs',
  'scripts/workflow-policy.mjs',
  'tests/release-gate.test.mjs',
  'tests/release-refs.test.cjs',
  'tests/deployment-rehearsal.test.cjs',
  '.github/dependabot.yml',
  'scripts/test-browser.mjs',
  'scripts/lighthouse.mjs',
  'scripts/lighthouse-runner.mjs',
  'scripts/lighthouse-assessment.mjs',
  'scripts/verify-contact-form-health.mjs',
  'scripts/verify-email-health.mjs',
  'lighthouse.config.cjs',
  'tests/accessibility.spec.cjs',
  'tests/heading-contrast.cjs',
  'tests/heading-contrast.test.cjs',
  'tests/heading-contrast.spec.cjs',
  'tests/engineering-config.test.mjs',
  'tests/responsive.spec.cjs',
  'tests/safari.cjs',
  'AGENTS.md',
  '.github/pull_request_template.md',
  '.github/copilot-instructions.md',
  '.prettierrc.json',
  '.prettierignore',
  'cloudflare.config.ts',
  'scripts/verify-deploy-target.mjs',
  'scripts/security-history-audit.mjs',
  'scripts/verify-peer-engineering.mjs',
  'tests/deploy-target.test.cjs',
  'tests/worker-bindings.test.mjs',
  'tests/typescript-toolchain.test.mjs',
  'tests/preflight-contract.test.cjs',
];
for (const file of files) {
  assert.equal(
    read(root, file),
    read(peer, file),
    `Shared engineering drift: ${file}`,
  );
}
const localPackage = JSON.parse(read(root, 'package.json'));
const peerPackage = JSON.parse(read(peer, 'package.json'));
for (const field of [
  'dependencies',
  'devDependencies',
  'overrides',
  'engines',
]) {
  assert.deepEqual(
    localPackage[field],
    peerPackage[field],
    `Shared engineering drift: ${field}`,
  );
}
for (const command of [
  'build',
  'dev',
  'preview',
  'typecheck',
  'format',
  'format:check',
  'check',
  'preflight',
  'prepare:pr',
  'verify:prepared',
  'audit',
  'security:audit',
  'security:history',
  'verify:target',
  'verify:peer',
  'test',
]) {
  assert.equal(
    localPackage.scripts[command],
    peerPackage.scripts[command],
    `Shared engineering drift: ${command}`,
  );
}
const normalizeLock = (directory) => {
  const lock = JSON.parse(read(directory, 'package-lock.json'));
  delete lock.name;
  delete lock.packages[''].name;
  return lock;
};
assert.deepEqual(
  normalizeLock(root),
  normalizeLock(peer),
  'Shared engineering drift: dependency lock',
);
// Normalize only declared workflow display names/references, never script bodies.
const workflowNames = (directory) =>
  Object.fromEntries(
    [
      'quality.yml',
      'responsive.yml',
      'accessibility.yml',
      'safari.yml',
      'lighthouse.yml',
      'contact-form-health.yml',
      'production-smoke.yml',
      'production-integrity.yml',
      'operator-alert.yml',
      'operator-alert-canary.yml',
      'release-approval.yml',
    ].map((file) => [
      read(directory, '.github/workflows/' + file).match(/^name: (.*)$/m)[1],
      file,
    ]),
  );
const normalizeWorkflow = (text, directory) => {
  const names = workflowNames(directory);
  return text
    .split('\n')
    .map((line) => {
      if (line.startsWith('name: ')) return 'name: SITE Workflow';
      const match = line.match(/^(\s+- )(.*)$/);
      return match && names[match[2]] ? match[1] + names[match[2]] : line;
    })
    .join('\n');
};
for (const workflow of [
  'quality.yml',
  'responsive.yml',
  'accessibility.yml',
  'safari.yml',
  'lighthouse.yml',
  'contact-form-health.yml',
  'production-smoke.yml',
  'production-integrity.yml',
  'operator-alert.yml',
  'operator-alert-canary.yml',
  'release-approval.yml',
]) {
  assert.equal(
    normalizeWorkflow(read(root, '.github/workflows/' + workflow), root),
    normalizeWorkflow(read(peer, '.github/workflows/' + workflow), peer),
    'Shared workflow drift: ' + workflow,
  );
}
const localInventory = checkEngineeringInventory(root, resolve(peer), true);
const peerInventory = checkEngineeringInventory(resolve(peer), root, true);
console.log(
  `Complete engineering inventories: ${localInventory.files} local and ${peerInventory.files} peer files; no pending extraction.`,
);
console.log(
  'Shared framework, revision, security, integrity, release, monitoring, image, browser and preflight implementations match; site configuration and application-specific content are separate. This source comparison does not certify deployment or private acceptance.',
);
