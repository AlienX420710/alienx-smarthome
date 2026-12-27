import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  BUILD_STILL_WAITING_MS,
  startReleaseBuild,
} from '../scripts/release-build.mjs';
import { buildRevision } from '../scripts/verify-ci.mjs';

const hook =
  'https://api.cloudflare.com/client/v4/workers/builds/deploy_hooks/synthetic-hook';
const late = { hook, pushedAt: 0, now: BUILD_STILL_WAITING_MS };
const answer = (body, status = 200) => {
  const calls = [];
  return {
    calls,
    fetchImpl: async (...args) => {
      calls.push(args);
      return Response.json(body, { status });
    },
  };
};
const built = (extra) => ({
  success: true,
  result: { build_uuid: 'synthetic', ...extra },
});

test('a late approval starts one build and never prints the hook', async () => {
  const { calls, fetchImpl } = answer(built({ branch: 'main' }));
  const message = await startReleaseBuild({ ...late, fetchImpl });
  assert.equal(message, 'Started a new build of main');
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], hook);
  assert.equal(calls[0][1].method, 'POST');
  assert.equal(calls[0][1].redirect, 'error');
  assert.match(
    await startReleaseBuild({
      ...late,
      fetchImpl: answer(built({ already_exists: true })).fetchImpl,
    }),
    /already queued/,
  );
});

test('nothing is sent without a hook or while the push build still waits', async () => {
  const { calls, fetchImpl } = answer(built());
  for (const missing of [undefined, '', '  '])
    assert.match(
      await startReleaseBuild({ ...late, hook: missing, fetchImpl }),
      /No deploy hook/,
    );
  assert.match(
    await startReleaseBuild({ ...late, now: late.now - 1, fetchImpl }),
    /still waiting/,
  );
  assert.equal(calls.length, 0);
});

test('a wrong hook, branch or answer fails without revealing the hook', async () => {
  const fails = async (options, pattern) =>
    assert.rejects(startReleaseBuild({ ...late, ...options }), (error) => {
      assert.match(error.message, pattern);
      assert.doesNotMatch(error.message, /synthetic|deploy_hooks/);
      return true;
    });
  const never = async () => assert.fail('must not be called');
  for (const wrong of [
    'http://api.cloudflare.com/client/v4/workers/builds/deploy_hooks/synthetic',
    'https://example.com/client/v4/workers/builds/deploy_hooks/synthetic',
    `${hook}/../other`,
    `${hook}?synthetic`,
  ])
    await fails({ hook: wrong, fetchImpl: never }, /not valid/);
  await fails({ pushedAt: NaN, fetchImpl: never }, /push time/);
  await fails(answer({}, 404), /HTTP 404/);
  await fails(answer({ success: false }), /did not confirm/);
  await fails(answer(built({ branch: 'synthetic' })), /other than main/);
  await fails(
    {
      fetchImpl: async () => {
        throw Error(`failed to reach ${hook}`);
      },
    },
    /details suppressed/,
  );
});

test('only a published approval may start a build', () => {
  const source = readFileSync('scripts/publish-ci-approval.mjs', 'utf8');
  assert.equal(source.match(/startReleaseBuild\(/g).length, 1);
  assert.ok(
    source.indexOf('startReleaseBuild({') >
      source.indexOf('await setRef(approvalRefs.approved, sha)'),
  );
  const workflows = ['release-approval', 'quality', 'production-smoke'].map(
    (name) => readFileSync(`.github/workflows/${name}.yml`, 'utf8'),
  );
  assert.deepEqual(
    workflows.map((text) => text.includes('secrets.CLOUDFLARE_DEPLOY_HOOK')),
    [true, false, false],
  );
});

test('a push waits long enough for a slow Safari queue; other checks do not', () => {
  const source = readFileSync('scripts/verify-release.mjs', 'utf8');
  assert.match(source, /RELEASE_WAIT_MINUTES \|\| 15/);
  const smoke = readFileSync('.github/workflows/production-smoke.yml', 'utf8');
  assert.match(
    smoke,
    /RELEASE_WAIT_MINUTES: \$\{\{ github\.event_name == 'push' && '45' \|\| '15' \}\}/,
  );
  assert.match(smoke, /timeout-minutes: 55/);
});

test('only a Cloudflare build without a commit may use its checkout', () => {
  const head = 'a'.repeat(40);
  const other = 'b'.repeat(40);
  for (const WORKERS_CI_COMMIT_SHA of ['main', 'HEAD', '', undefined])
    assert.equal(
      buildRevision(head, { WORKERS_CI: '1', WORKERS_CI_COMMIT_SHA }),
      head,
    );
  assert.equal(buildRevision(head, {}), head);
  for (const name of [
    'WORKERS_CI_COMMIT_SHA',
    'CF_BUILD_COMMIT_SHA',
    'GITHUB_SHA',
  ]) {
    assert.equal(buildRevision(head, { [name]: other }), other);
    assert.throws(() => buildRevision(head, { [name]: 'main' }), /full Git/);
  }
});
