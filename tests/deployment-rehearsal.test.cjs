const test = require('node:test');
const assert = require('node:assert/strict');
const {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  rmSync,
} = require('node:fs');
const { tmpdir } = require('node:os');
const { join, delimiter } = require('node:path');
const { pathToFileURL } = require('node:url');
const site = require('../engineering.config.json');
const { execFileSync, spawnSync } = require('node:child_process');

test('actual npm deploy command stops before cf deploy on rejected, missing, stale, unavailable or wrong-target evidence', () => {
  const root = mkdtempSync(join(tmpdir(), 'alienx-deploy-rehearsal-'));
  try {
    const git = (args) =>
      execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
    git(['init', '-q']);
    git(['config', 'user.name', 'Offline rehearsal']);
    git(['config', 'user.email', 'rehearsal@example.invalid']);
    mkdirSync(join(root, 'scripts'));
    for (const file of ['engineering.config.json', 'scripts/site-config.mjs'])
      writeFileSync(
        join(root, file),
        readFileSync(join(__dirname, '..', file)),
      );
    writeFileSync(
      join(root, 'scripts/verify-ci.mjs'),
      readFileSync(join(__dirname, '../scripts/verify-ci.mjs')),
    );
    writeFileSync(
      join(root, 'scripts/verify-deploy-target.mjs'),
      readFileSync(join(__dirname, '../scripts/verify-deploy-target.mjs')),
    );
    writeFileSync(join(root, 'cloudflare.config.ts'), 'export default {};\n');
    const built = join(root, '.cloudflare/output/v1/workers/default');
    mkdirSync(built, { recursive: true });
    writeFileSync(
      join(built, 'worker.config.json'),
      JSON.stringify({ name: site.repository.split('/')[1] }),
    );
    const {
      scripts: { deploy },
    } = JSON.parse(readFileSync(join(__dirname, '../package.json')));
    assert.equal(
      deploy,
      'node scripts/verify-ci.mjs && node scripts/verify-deploy-target.mjs && cf deploy --prebuilt',
    );
    writeFileSync(
      join(root, 'package.json'),
      JSON.stringify({
        name: site.repository.split('/')[1],
        type: 'module',
        scripts: { deploy },
      }),
    );
    writeFileSync(
      join(root, process.platform === 'win32' ? 'cf.cmd' : 'cf'),
      process.platform === 'win32'
        ? '@echo OFFLINE_DEPLOY_SENTINEL\r\n'
        : '#!/bin/sh\necho OFFLINE_DEPLOY_SENTINEL\n',
      { mode: 0o755 },
    );
    // Only Git remote evidence is replaced. The real verifier, checkout checks,
    // deploy-target guard, npm command and shell short-circuit execute. No
    // network/deployment occurs.
    writeFileSync(
      join(root, 'evidence.mjs'),
      `
      import childProcess from 'node:child_process';
      import { syncBuiltinESMExports } from 'node:module';
      if (process.argv[1]?.replaceAll('\\\\', '/').endsWith('/scripts/verify-ci.mjs')) {
      const original = childProcess.execFileSync;
      const sha = original('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
      const scenario = process.env.REHEARSAL_CASE.replace('hook-', '');
      let clock = 0;
      Date.now = () => clock;
      globalThis.setTimeout = callback => { clock += 13 * 60 * 1000; callback(); };
      childProcess.execFileSync = (file, args, options) => {
        if (file !== 'git' || args[0] !== 'ls-remote') return original(file, args, options);
        if (args[2] !== 'https://github.com/${site.repository}.git') throw Error('Unexpected remote');
        if (scenario === 'unavailable') throw Error('Offline transport failure');
        if (args.includes('refs/heads/main')) return (scenario === 'stale' ? 'b'.repeat(40) : sha) + '\\trefs/heads/main\\n';
        if (scenario === 'rejected') return sha + '\\trefs/tags/${site.releaseRefPrefix}-ci-rejected-main\\n' + sha + '\\trefs/tags/${site.releaseRefPrefix}-ci-approved-main\\n';
        if (scenario === 'missing') return '';
        return sha + '\\trefs/tags/${site.releaseRefPrefix}-ci-approved-main\\n';
      };
      syncBuiltinESMExports();
      }
    `,
    );
    git(['add', '.']);
    git(['commit', '-qm', 'Offline deployment fixture']);
    const sha = git(['rev-parse', 'HEAD']);
    for (const scenario of [
      'rejected',
      'missing',
      'stale',
      'unavailable',
      'wrong-branch',
      'wrong-sha',
      'wrong-worker-override',
      'hook-missing',
      'hook-stale',
      'hook-wrong-branch',
      'hook-approved',
      'approved',
    ]) {
      assert.ok(
        process.env.npm_execpath,
        'Run this rehearsal through npm test',
      );
      const result = spawnSync(
        process.execPath,
        [process.env.npm_execpath, 'run', 'deploy'],
        {
          cwd: root,
          encoding: 'utf8',
          timeout: 20000,
          env: {
            ...process.env,
            PATH: `${root}${delimiter}${process.env.PATH}`,
            NODE_OPTIONS: `--import=${pathToFileURL(join(root, 'evidence.mjs')).href}`,
            REHEARSAL_CASE: scenario,
            WORKERS_CI: '1',
            WORKERS_CI_BRANCH: scenario.endsWith('wrong-branch')
              ? 'feature'
              : 'main',
            // A Deploy Hook build names no commit.
            WORKERS_CI_COMMIT_SHA:
              scenario === 'wrong-sha'
                ? 'b'.repeat(40)
                : scenario.startsWith('hook-')
                  ? 'main'
                  : sha,
            WRANGLER_CI_OVERRIDE_NAME:
              scenario === 'wrong-worker-override'
                ? 'wrong-production-target'
                : site.repository.split('/')[1],
          },
        },
      );
      const output = result.stdout + result.stderr;
      assert.equal(result.error, undefined, scenario);
      if (scenario.endsWith('approved')) {
        assert.equal(result.status, 0, output);
        assert.match(output, /Verified production deploy target/);
        assert.match(output, /OFFLINE_DEPLOY_SENTINEL/);
      } else {
        assert.notEqual(result.status, 0, scenario);
        assert.doesNotMatch(output, /OFFLINE_DEPLOY_SENTINEL/, scenario);
      }
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
