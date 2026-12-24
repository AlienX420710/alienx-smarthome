const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
// Load the actual handlers with provider bindings replaced; no network or email.
function load(file, extra = {}) {
  if (
    file === 'src/form-request-engine.ts' ||
    file === 'src/form-schema.ts' ||
    file === 'src/pages/api/inquiry.ts'
  )
    extra = { ...extra, ...load('src/form-engine.ts', extra) };

  if (file === 'src/security.ts')
    extra = { ...extra, site: require('../engineering.config.json') };
  if (file === 'src/form-request-engine.ts')
    extra = { ...extra, secure: load('src/security.ts', extra).secure };
  if (file === 'src/middleware.ts')
    extra = { ...extra, ...load('src/form-request-engine.ts', extra) };
  if (file === 'src/pages/api/inquiry.ts') {
    extra = {
      ...extra,
      sendProductionMail: load('src/mail.ts', extra).sendProductionMail,
      ...load('src/form-delivery.ts', extra),
      ...load('src/form-schema.ts', extra),
      ...load('src/form-response.ts', extra),
      json: load('src/form-response.ts', extra).jsonFormResponse,
    };
  }
  const source = fs
    .readFileSync(file, 'utf8')
    .replace(/^import [\s\S]*?;\n/gm, '')
    // Without its import, this re-export would hide the real email rule.
    .replace('export { isValidEmail };', '')
    .replace("await import('cloudflare:workers')", '({env:mockBindings})');
  const code = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const context = {
    exports: {},
    site: require('../engineering.config.json'),
    Response,
    Request,
    Headers,
    URL,
    URLSearchParams,
    TextDecoder,
    TextEncoder,
    Uint8Array,
    AbortSignal,
    crypto,
    console,
    defineMiddleware: (f) => f,
    ...extra,
  };
  vm.runInNewContext(code, context);
  return context.exports;
}
const valid = {
  name: 'Test Person',
  email: 'test@example.test',
  contactMethod: 'email',
  projectType: 'other',
  message: 'A local regression test.',
  website: 'test-token',
};
function harness(
  provider = { id: 'mock-id' },
  bindings = {},
  verification = { success: true, action: 'contact', hostname: 'example.test' },
) {
  let verifies = 0,
    emails = 0;
  const sent = [];
  const logs = [];
  const waiting = [];
  const logger = Object.fromEntries(
    ['info', 'warn', 'error'].map((name) => [
      name,
      (...args) => logs.push(args),
    ]),
  );
  const middleware = load('src/middleware.ts', {
    console: logger,
    mockBindings: {
      TURNSTILE_SECRET: 'test',
      TURNSTILE_HOSTNAMES: 'example.test',
      INQUIRY_RATE_LIMITER: { limit: async () => ({ success: true }) },
      ...bindings,
    },
    fetch: async () => {
      verifies++;
      return Response.json(verification);
    },
  }).onRequest;
  const endpoint = load('src/pages/api/inquiry.ts', {
    console: logger,
    env: { RESEND_API_KEY: 'test', SITE_ALERTS: bindings.SITE_ALERTS },
    fetch: async (_url, options) => {
      emails++;
      sent.push(options);
      if (provider instanceof Error) throw provider;
      return Response.json(provider);
    },
  }).POST;
  return {
    counts: () => ({ verifies, emails }),
    sent,
    logs,
    waiting,
    endpoint,
    async send(body, path = '/api/inquiry', headers = {}) {
      const request = new Request('https://example.test' + path, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body: typeof body === 'string' ? body : JSON.stringify(body),
      });
      const locals = {
        cfContext: { waitUntil: (work) => waiting.push(work) },
      };
      return middleware({ request, locals }, () =>
        endpoint({ request, locals }),
      );
    },
  };
}
for (const path of ['/api/inquiry', '/api/inquiry/']) {
  test(`${path} rejects missing verification and accepts verified inquiries`, async () => {
    const h = harness();
    assert.equal((await h.send({ ...valid, website: '' }, path)).status, 403);
    assert.equal((await h.send(valid, path)).status, 200);
    assert.deepEqual(h.counts(), { verifies: 1, emails: 1 });
  });
}
for (const body of ['null', '[]', 'true', '"string"', '{']) {
  test(`invalid JSON shape ${body} fails before provider calls`, async () => {
    const h = harness();
    assert.equal((await h.send(body)).status, 400);
    assert.deepEqual(h.counts(), { verifies: 0, emails: 0 });
  });
}
test('reported inquiry rejection identifies a populated trap before Turnstile', async () => {
  const h = harness();
  const response = await h.send({ ...valid, faxNumber: '+1 202 555 0100' });
  const body = await response.json();
  assert.equal(response.status, 403);
  assert.equal(body.code, 'inquiry-rejected');
  assert.equal(
    body.error,
    'We could not verify this inquiry. Please try again.',
  );
  assert.deepEqual(h.counts(), { verifies: 0, emails: 0 });
});

test('size, origin, content type and honeypot checks precede providers', async () => {
  const h = harness();
  assert.equal(
    (await h.send({ ...valid, message: 'x'.repeat(17000) })).status,
    413,
  );
  assert.equal(
    (await h.send(valid, undefined, { origin: 'https://other.test' })).status,
    403,
  );
  assert.equal(
    (await h.send(valid, undefined, { 'content-type': 'text/plain' })).status,
    415,
  );
  assert.equal((await h.send({ ...valid, faxNumber: 'bot' })).status, 403);
  assert.deepEqual(h.counts(), { verifies: 0, emails: 0 });
});
test('provider retry key and email body stay stable across retries', async () => {
  const h = harness();
  const headers = { 'Idempotency-Key': '12345678-1234-4123-8123-123456789abc' };
  await h.send(valid, undefined, headers);
  await h.send({ ...valid, website: 'fresh-token' }, undefined, headers);
  assert.equal(
    h.sent[0].headers['Idempotency-Key'],
    h.sent[1].headers['Idempotency-Key'],
  );
  assert.equal(h.sent[0].body, h.sent[1].body);
  await h.send(
    { ...valid, message: 'A different valid inquiry.' },
    undefined,
    headers,
  );
  assert.notEqual(
    h.sent[0].headers['Idempotency-Key'],
    h.sent[2].headers['Idempotency-Key'],
  );
});
test('edge limiter rejection and outage fail closed before providers', async () => {
  for (const [limit, expected] of [
    [async () => ({ success: false }), 429],
    [
      async () => {
        throw Error('Unavailable');
      },
      503,
    ],
  ]) {
    const h = harness(undefined, { INQUIRY_RATE_LIMITER: { limit } });
    assert.equal((await h.send(valid)).status, expected);
    assert.deepEqual(h.counts(), { verifies: 0, emails: 0 });
  }
});
test('missing edge binding fails closed before either provider', async () => {
  const h = harness(undefined, { INQUIRY_RATE_LIMITER: undefined });
  assert.equal((await h.send(valid)).status, 503);
  assert.deepEqual(h.counts(), { verifies: 0, emails: 0 });
});
for (const faxNumber of [' ', '\t', null, false, 0, [], {}]) {
  test(`malformed honeypot ${JSON.stringify(faxNumber)} rejects before providers`, async () => {
    const h = harness();
    assert.equal((await h.send({ ...valid, faxNumber })).status, 403);
    assert.deepEqual(h.counts(), { verifies: 0, emails: 0 });
  });
}
test('empty honeypot permits otherwise verified inquiries', async () => {
  assert.equal((await harness().send({ ...valid, faxNumber: '' })).status, 200);
});
test('verified inquiry without a contact-permission checkbox reaches mail', async () => {
  const h = harness();
  assert.equal((await h.send(valid)).status, 200);
  assert.equal(h.counts().emails, 1);
});
for (const success of ['true', 1, {}, false, null]) {
  test(`non-boolean verification ${JSON.stringify(success)} never sends email`, async () => {
    const h = harness(
      undefined,
      {},
      { success, action: 'contact', hostname: 'example.test' },
    );
    assert.equal((await h.send(valid)).status, 403);
    assert.deepEqual(h.counts(), { verifies: 1, emails: 0 });
  });
}
test('truthy malformed edge response never reaches providers', async () => {
  const h = harness(undefined, {
    INQUIRY_RATE_LIMITER: { limit: async () => ({ success: 'true' }) },
  });
  assert.equal((await h.send(valid)).status, 429);
  assert.deepEqual(h.counts(), { verifies: 0, emails: 0 });
});
test('retry key shape is bounded and validated', async () => {
  const h = harness();
  assert.equal(
    (await h.send(valid, undefined, { 'Idempotency-Key': 'bad' })).status,
    400,
  );
  assert.deepEqual(h.counts(), { verifies: 0, emails: 0 });
});
test('endpoint fails closed without middleware locals', async () => {
  const h = harness();
  assert.equal((await h.endpoint({ locals: {} })).status, 403);
  assert.equal(h.counts().emails, 0);
});
test('punctuation-only phone rejected without sending email', async () => {
  const h = harness();
  assert.equal(
    (await h.send({ ...valid, phone: '---', contactMethod: 'phone' })).status,
    400,
  );
  assert.equal(h.counts().emails, 0);
});
test('null provider response is a controlled failure', async () => {
  assert.equal((await harness(null).send(valid)).status, 502);
});
test('rate limit blocks the ninth attempt', async () => {
  const h = harness();
  for (let i = 0; i < 8; i++)
    assert.equal((await h.send({ ...valid, website: '' })).status, 403);
  assert.equal((await h.send(valid)).status, 429);
  assert.deepEqual(h.counts(), { verifies: 0, emails: 0 });
});
test('mail transport exception details are excluded from logs and responses', async () => {
  const h = harness(Error('private-provider-token'));
  const response = await h.send(valid);
  assert.equal(response.status, 502);
  assert.equal(
    JSON.stringify(h.logs).includes('private-provider-token'),
    false,
  );
  assert.equal(
    (await response.text()).includes('private-provider-token'),
    false,
  );
});
test('middleware applies full headers to accepted and rejected inquiries', async () => {
  const { assertSecurityHeaders } =
    await import('../scripts/integrity-contract.mjs');
  const h = harness();
  assertSecurityHeaders((await h.send(valid)).headers);
  assertSecurityHeaders((await h.send({ ...valid, faxNumber: 'bot' })).headers);
});
test('rate-limited inquiries provide bounded retry guidance', async () => {
  const h = harness(undefined, {
    INQUIRY_RATE_LIMITER: { limit: async () => ({ success: false }) },
  });
  const response = await h.send(valid);
  assert.equal(response.status, 429);
  assert.equal(response.headers.get('retry-after'), '600');
  assert.deepEqual(h.counts(), { verifies: 0, emails: 0 });
});

const report = {
  kind: 'report',
  name: 'Test Person',
  email: 'test@example.test',
  page: 'Contact <page>',
  message: 'The button did nothing.',
  website: 'test-token',
};
test('verified problem report sends its own email without project questions', async () => {
  const h = harness();
  assert.equal((await h.send(report)).status, 200);
  const mail = JSON.parse(h.sent[0].body);
  assert.equal(mail.subject, 'AlienX problem report — Test Person');
  assert.equal(mail.reply_to, 'test@example.test');
  assert.deepEqual(mail.to, ['alienx@alienxsmarthome.com']);
  assert.match(mail.text, /PROBLEM REPORT[\s\S]*Page: Contact <page>/);
  assert.match(mail.html, /Contact &lt;page&gt;/);
  assert.doesNotMatch(mail.text, /Budget|Timeline|Project/);
});
test('problem reports keep every protection and validate their own fields', async () => {
  for (const [change, status] of [
    [{ website: '' }, 403],
    [{ faxNumber: 'bot' }, 403],
    [{ name: 'x' }, 400],
    [{ email: 'nope' }, 400],
    [{ message: 'short' }, 400],
    [{ page: 'x'.repeat(201) }, 400],
    [{ device: 'x'.repeat(121) }, 400],
    [{ kind: 'other' }, 400],
  ]) {
    const h = harness();
    assert.equal(
      (await h.send({ ...report, ...change })).status,
      status,
      JSON.stringify(change).slice(0, 60),
    );
    assert.equal(h.counts().emails, 0);
  }
});
test('ordinary inquiries keep their subject and project details', async () => {
  const h = harness();
  await h.send(valid);
  const mail = JSON.parse(h.sent[0].body);
  assert.equal(mail.subject, 'New AlienX inquiry — Test Person');
  assert.match(mail.text, /^ALIENX SMARTHOME — NEW INQUIRY/);
  assert.match(mail.text, /Budget: Not sure/);
  assert.match(mail.text, /PROJECT DETAILS/);
});
test('the owner is told that a message arrived, never who wrote or what', async () => {
  const told = [];
  const SITE_ALERTS = { announce: async (...given) => void told.push(given) };
  const h = harness(undefined, { SITE_ALERTS });
  await h.send(valid);
  await h.send(report);
  assert.deepEqual(told, [['inquiry'], ['report']]);
  assert.equal(h.waiting.length, 2);
  for (const refused of [
    { ...valid, name: 'x' },
    { ...report, website: '' },
    { ...valid, faxNumber: 'bot' },
  ])
    await h.send(refused);
  const failed = harness(new Error('Mail is down'), { SITE_ALERTS });
  assert.equal((await failed.send(valid)).status, 502);
  assert.equal(told.length, 2);
});
test('a broken alert never costs a message', async () => {
  for (const SITE_ALERTS of [
    undefined,
    { announce: () => Promise.reject(new Error('person@example.test')) },
    {
      announce: () => {
        throw new Error('person@example.test');
      },
    },
  ]) {
    const h = harness(undefined, { SITE_ALERTS });
    assert.equal((await h.send(valid)).status, 200);
    await Promise.all(h.waiting);
    assert.match(JSON.stringify(h.logs), /Site alert failed/);
    assert.doesNotMatch(JSON.stringify(h.logs), /person@example/);
  }
});
