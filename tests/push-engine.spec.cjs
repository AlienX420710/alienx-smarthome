const { test, expect } = require('@playwright/test');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const origin = 'http://127.0.0.1:4321';
const engine = readFileSync(
  join(__dirname, '../public/push-engine.js'),
  'utf8',
);
const config = {
  key: Buffer.from([4, ...Array(64).fill(7)]).toString('base64url'),
  worker: '/push-worker.js',
  save: '/account/push-save',
  remove: '/account/push-remove',
  test: '/account/push-test',
};
const section = (
  hidden = false,
) => `<!doctype html><meta charset="utf-8"><title>Push</title>
  <section data-push='${JSON.stringify(config)}'${hidden ? ' hidden' : ''}>
  <button data-push-on hidden>On</button><button data-push-test hidden>Test</button>
  <button data-push-off hidden>Off</button><ol data-push-install hidden><li>Add</li></ol>
  <p role="status"></p></section><script src="/engine.js"></script>`;

// The browser's push service, permission question and server are all stand-ins.
async function open(page, options = {}) {
  const posts = [];
  const settings = { permission: 'default', answer: 'granted', ...options };
  await page.addInitScript((given) => {
    if (given.none) {
      delete window.PushManager;
      delete window.Notification;
      return;
    }
    const kept = () => localStorage.getItem('mock-subscription');
    const permission = () =>
      localStorage.getItem('mock-permission') ?? given.permission;
    window.Notification = {
      get permission() {
        return permission();
      },
      requestPermission: async () => {
        localStorage.setItem('mock-permission', given.answer);
        return given.answer;
      },
    };
    window.PushManager = class {};
    const made = (key) => ({
      endpoint: 'https://web.push.apple.com/test',
      options: { applicationServerKey: Uint8Array.from(key).buffer },
      toJSON: () => ({ endpoint: 'https://web.push.apple.com/test' }),
      unsubscribe: async () => localStorage.removeItem('mock-subscription'),
    });
    const registration = {
      pushManager: {
        getSubscription: async () => (kept() ? made(JSON.parse(kept())) : null),
        subscribe: async ({ applicationServerKey }) => {
          const key = [...applicationServerKey];
          localStorage.setItem('mock-subscription', JSON.stringify(key));
          return made(key);
        },
      },
    };
    Object.defineProperty(navigator, 'serviceWorker', {
      value: {
        register: async (url) => {
          window.registered = url;
          return registration;
        },
        ready: Promise.resolve(registration),
      },
    });
  }, settings);
  await page.route('**/push-page', (route) =>
    route.fulfill({ contentType: 'text/html', body: section(options.hidden) }),
  );
  await page.route('**/engine.js', (route) =>
    route.fulfill({
      contentType: 'text/javascript; charset=utf-8',
      body: engine,
    }),
  );
  await page.route('**/account/push-*', (route) => {
    const fields = new URLSearchParams(route.request().postData());
    posts.push([route.request().url().split('push-').at(-1), fields]);
    return route.fulfill(
      settings.refuse ? { status: 500 } : { json: { ok: true, sent: 1 } },
    );
  });
  await page.goto(`${origin}/push-page`);
  const button = (name) => page.getByRole('button', { name, exact: true });
  return { posts, button, status: page.getByRole('status') };
}

test('one tap turns notifications on, and a new visit keeps them on', async ({
  page,
}) => {
  const { posts, button, status } = await open(page);
  await expect(status).toHaveText('Off for this device.');
  expect(posts).toEqual([]);
  await button('On').click();
  await expect(status).toHaveText('On for this device.');
  await expect(button('Off')).toBeFocused();
  expect(await page.evaluate(() => window.registered)).toBe('/push-worker.js');
  expect(JSON.parse(posts[0][1].get('subscription')).endpoint).toContain(
    'web.push.apple.com',
  );
  await button('Test').click();
  await expect(status).toContainText('Sent.');
  await page.reload();
  await expect(status).toHaveText('On for this device.');
  expect(posts.map(([name]) => name)).toEqual(['save', 'test', 'save']);
});

test('turned off on purpose, they stay off', async ({ page }) => {
  const { posts, button, status } = await open(page, { permission: 'granted' });
  await expect(status).toHaveText('On for this device.');
  await button('Off').click();
  await expect(status).toHaveText('Off for this device.');
  await expect(button('On')).toBeFocused();
  await page.reload();
  await expect(status).toHaveText('Off for this device.');
  expect(posts.map(([name]) => name)).toEqual(['save', 'remove']);
});

test('a subscription made with an older key is replaced', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('mock-subscription'))
      localStorage.setItem('mock-subscription', '[1,2,3]');
  });
  const { status } = await open(page, { permission: 'granted' });
  await expect(status).toHaveText('On for this device.');
  const key = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('mock-subscription')),
  );
  expect(key).toHaveLength(65);
});

test('blocked, refused and failed are each explained', async ({ page }) => {
  const { button, status } = await open(page, { answer: 'denied' });
  await button('On').click();
  await expect(status).toContainText('blocked for this site');
  await expect(button('On')).toBeHidden();
  await page.evaluate(() => localStorage.clear());
  const failed = await page.context().newPage();
  const second = await open(failed, { refuse: true });
  await second.button('On').click();
  await expect(second.status).toContainText('That didn’t work');
  await expect(second.button('On')).toBeEnabled();
});

test('an iPhone browser is shown the Home Screen steps', async ({
  browser,
}) => {
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)',
  });
  const page = await context.newPage();
  const { button } = await open(page, { none: true });
  await expect(page.locator('[data-push-install]')).toBeVisible();
  await expect(button('On')).toBeHidden();
  await context.close();
});

test('a hidden section waits until it is shown', async ({ page }) => {
  const { status } = await open(page, { hidden: true });
  expect(await page.evaluate(() => window.registered)).toBeUndefined();
  await page.evaluate(() => {
    document.querySelector('[data-push]').hidden = false;
    document.dispatchEvent(new Event('push:check'));
    document.dispatchEvent(new Event('push:check'));
  });
  await expect(status).toHaveText('Off for this device.');
});
