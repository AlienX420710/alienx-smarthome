import assert from 'node:assert/strict';
import { createPublicKey, verify } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import { softPushBrowser, softPushKeys } from './soft-push.mjs';

function engine(answer = () => new Response(null, { status: 201 })) {
  const calls = [];
  const logs = [];
  const exports = {};
  const source = readFileSync(
    new URL('../src/web-push-engine.ts', import.meta.url),
    'utf8',
  );
  vm.runInNewContext(
    ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    {
      exports,
      crypto,
      URL,
      TextEncoder,
      AbortSignal,
      Uint8Array,
      ArrayBuffer,
      DataView,
      atob,
      btoa,
      console: { error: (...line) => logs.push(line) },
      fetch: async (url, init) => {
        calls.push({ url, init });
        return answer(url);
      },
    },
  );
  return { ...exports, calls, logs };
}
const message = { title: 'Hello', body: 'A test', url: '/', tag: 'one two' };

// RFC 8291 Appendix A: the worked example of an encrypted push message.
const RFC = {
  plaintext: 'When I grow up, I want to be a watermelon',
  asPrivate: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  asPublic:
    'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  uaPublic:
    'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  auth: 'BTBZMqHH6r4Tts7J_aSIgg',
  salt: 'DGv6ra1nlYgDCS1FRnbzlw',
  body: 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
};
const bytes = (value) => new Uint8Array(Buffer.from(value, 'base64url'));

test('encryption matches the published example byte for byte', async () => {
  const push = engine();
  const point = bytes(RFC.asPublic);
  const privateKey = await crypto.subtle.importKey(
    'jwk',
    {
      kty: 'EC',
      crv: 'P-256',
      x: push.toBase64Url(point.slice(1, 33)),
      y: push.toBase64Url(point.slice(33)),
      d: RFC.asPrivate,
    },
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    ['deriveBits'],
  );
  const body = await push.encryptPush(
    new TextEncoder().encode(RFC.plaintext),
    { p256dh: RFC.uaPublic, auth: RFC.auth },
    { privateKey, publicKey: point },
    bytes(RFC.salt),
  );
  assert.equal(push.toBase64Url(body), RFC.body);
});

test('each browser gets a message only it can read, signed by this site', async () => {
  const push = engine();
  const setting = softPushKeys();
  const keys = await push.importPushKeys(setting);
  const browsers = [softPushBrowser(), softPushBrowser()];
  const results = await push.sendPushes(
    browsers.map(({ json }) => push.readSubscription(json)),
    message,
    keys,
    'https://example.com',
  );
  assert.deepEqual([...results], ['sent', 'sent']);
  browsers.forEach((browser, index) => {
    // Messages go out together, so they can leave in any order.
    const { init } = push.calls.find(({ url }) => url === browser.endpoint);
    // Apple refuses a malformed Topic with the whole message, so none is sent.
    assert.equal('Topic' in init.headers, false);
    assert.equal(init.redirect, 'manual');
    assert.deepEqual(browser.read(init.body), message);
    assert.throws(() => browsers[1 - index].read(init.body));
  });
  const [, head, claims, signature, key] =
    /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(
      push.calls[0].init.headers.Authorization,
    );
  const read = (part) => JSON.parse(Buffer.from(part, 'base64url'));
  assert.equal(key, push.publicPushKey(setting));
  assert.deepEqual(read(head), { typ: 'JWT', alg: 'ES256' });
  const { aud, sub, exp } = read(claims);
  assert.equal(aud, 'https://web.push.apple.com');
  assert.equal(sub, 'https://example.com');
  assert.ok(exp - Date.now() / 1000 < 86_400);
  const point = Buffer.from(key, 'base64url');
  const publicKey = createPublicKey({
    format: 'jwk',
    key: {
      kty: 'EC',
      crv: 'P-256',
      x: point.subarray(1, 33).toString('base64url'),
      y: point.subarray(33).toString('base64url'),
    },
  });
  assert.ok(
    verify(
      'sha256',
      Buffer.from(`${head}.${claims}`),
      { key: publicKey, dsaEncoding: 'ieee-p1363' },
      Buffer.from(signature, 'base64url'),
    ),
  );
});

test('dropped, refused and unreachable browsers are told apart and logged privately', async () => {
  const answers = { a: 410, b: 404, c: 500, d: 302 };
  const push = engine((url) => {
    const status = answers[url.at(-1)];
    if (!status) throw new Error(`secret ${url}`);
    return new Response(null, { status });
  });
  const rows = ['a', 'b', 'c', 'd', 'e'].map((name) =>
    push.readSubscription(
      softPushBrowser(`https://fcm.googleapis.com/fcm/send/${name}`).json,
    ),
  );
  const keys = await push.importPushKeys(softPushKeys());
  const results = await push.sendPushes(rows, message, keys, 'https://a.test');
  assert.deepEqual(
    [...results],
    ['gone', 'gone', 'failed', 'failed', 'failed'],
  );
  assert.doesNotMatch(JSON.stringify(push.logs), /fcm|secret|A test/);
});

test('a refusal logs only a one-word reason', async () => {
  const bodies = [
    '{"reason":"BadWebPushTopic"}',
    '{"reason":"secret 1"}',
    '<p>',
  ];
  const push = engine(
    (url) => new Response(bodies[url.at(-1)], { status: 400 }),
  );
  const rows = [0, 1, 2].map((name) =>
    push.readSubscription(
      softPushBrowser(`https://fcm.googleapis.com/fcm/send/${name}`).json,
    ),
  );
  const keys = await push.importPushKeys(softPushKeys());
  await push.sendPushes(rows, message, keys, 'https://a.test');
  const logs = JSON.stringify(push.logs);
  assert.match(logs, /BadWebPushTopic/);
  assert.doesNotMatch(logs, /secret|<p>|fcm/);
});

test('only real push services and well-formed keys are accepted', async () => {
  const push = engine();
  for (const url of [
    'https://fcm.googleapis.com/fcm/send/abc',
    'https://updates.push.services.mozilla.com/wpush/v2/abc',
    'https://web.push.apple.com/QAbc',
    'https://wns2-par02p.notify.windows.com/w/?token=abc',
  ])
    assert.equal(push.allowedEndpoint(url), true, url);
  for (const url of [
    'http://fcm.googleapis.com/x',
    'https://fcm.googleapis.com:8443/x',
    'https://user:pw@fcm.googleapis.com/x',
    'https://evil.example/fcm.googleapis.com',
    'https://fcm.googleapis.com.evil.example/x',
    'https://push.apple.com.evil.example/x',
    'https://127.0.0.1/x',
    'javascript:alert(1)',
    `https://fcm.googleapis.com/${'a'.repeat(1100)}`,
  ])
    assert.equal(push.allowedEndpoint(url), false, url);
  const good = JSON.parse(softPushBrowser().json);
  assert.ok(push.readSubscription(JSON.stringify(good)));
  for (const bad of [
    '',
    'null',
    '[]',
    JSON.stringify({ ...good, keys: undefined }),
    JSON.stringify({ ...good, endpoint: 'https://evil.example/x' }),
    JSON.stringify({ ...good, keys: { ...good.keys, auth: 'AAAA' } }),
    JSON.stringify({ ...good, keys: { ...good.keys, p256dh: 'AAAA' } }),
  ])
    assert.equal(push.readSubscription(bad), null, bad);
  const setting = softPushKeys();
  for (const bad of [
    undefined,
    '',
    setting.split('.')[0],
    `${setting}.x`,
    `${setting.split('.')[0]}.short`,
    `not+base64.${setting.split('.')[1]}`,
  ]) {
    assert.equal(push.publicPushKey(bad), null);
    assert.equal(await push.importPushKeys(bad), null);
  }
});

test('the worker always shows something and opens only this site', async () => {
  const handlers = {};
  const shown = [];
  const opened = [];
  const self = {
    location: { origin: 'https://example.com', hostname: 'example.com' },
    addEventListener: (name, run) => (handlers[name] = run),
    skipWaiting() {},
    clients: {
      claim() {},
      matchAll: async () => [],
      openWindow: async (url) => opened.push(url),
    },
    registration: {
      showNotification: async (...values) => shown.push(values),
    },
  };
  vm.runInNewContext(
    readFileSync(new URL('../public/push-worker.js', import.meta.url), 'utf8'),
    { self, URL },
  );
  const deliver = async (json) => {
    let work;
    handlers.push({
      data: json && { json: () => JSON.parse(json) },
      waitUntil: (promise) => (work = promise),
    });
    await work;
    const [title, options] = shown.at(-1);
    handlers.notificationclick({
      notification: { data: options.data, close() {} },
      waitUntil: (promise) => (work = promise),
    });
    await work;
    return { title, body: options.body, url: opened.at(-1) };
  };
  assert.deepEqual(
    await deliver(JSON.stringify({ ...message, url: '/a?b=1' })),
    {
      title: 'Hello',
      body: 'A test',
      url: 'https://example.com/a?b=1',
    },
  );
  for (const bad of [undefined, 'not json', '{"title":5}'])
    assert.equal((await deliver(bad)).title, 'example.com');
  for (const url of [
    'https://evil.example/',
    '//evil.example/',
    '/\\evil.example',
  ])
    assert.equal(
      (await deliver(JSON.stringify({ ...message, url }))).url,
      'https://example.com/',
    );
});
