import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const { outputText } = ts.transpileModule(
  readFileSync('src/worker.ts', 'utf8'),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  },
);
function worker({ upkeep, health }) {
  const exports = {};
  const modules = {
    '@astrojs/cloudflare/handler': { handle: () => {} },
    './daily-upkeep': { dailyUpkeep: upkeep },
    './email-health': { sendDailyHealth: health },
  };
  new Function('exports', 'require', outputText)(
    exports,
    (name) => modules[name] ?? assert.fail(`Unexpected import ${name}`),
  );
  return exports.default;
}

test('the daily schedule cleans up, then sends the health email', async () => {
  const env = { synthetic: true };
  const calls = [];
  await worker({
    upkeep: async (...args) => calls.push(['upkeep', ...args]),
    health: async (...args) => calls.push(['health', ...args]),
  }).scheduled({ scheduledTime: 5 }, env);
  assert.deepEqual(calls, [
    ['upkeep', env],
    ['health', 5, env],
  ]);
});

test('a clean-up fault never skips the health email, and is still reported', async () => {
  let sent = 0;
  const site = worker({
    upkeep: async () => {
      throw Error('private detail');
    },
    health: async () => sent++,
  });
  await assert.rejects(site.scheduled({ scheduledTime: 5 }, {}), {
    message: 'Daily upkeep failed',
  });
  assert.equal(sent, 1);
});
