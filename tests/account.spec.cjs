const { test, expect } = require('@playwright/test');

const base = 'http://127.0.0.1:4321';
const service = 'https://orders.alienxsmarthome.com';
// A service worker would take the page's requests past the stand-in below.
test.use({
  screenshot: 'only-on-failure',
  reducedMotion: 'reduce',
  serviceWorkers: 'block',
});

// Stands in for AlienX Orders, which answers only the production origin.
async function serve(page, state) {
  const calls = [];
  await page.route(`${service}/account/**`, async (route) => {
    const request = route.request();
    calls.push(`${request.method()} ${new URL(request.url()).pathname}`);
    if (state.down) return route.abort();
    if (request.url().endsWith('/account/alerts'))
      return state.alertsDown
        ? route.fulfill({ status: 503, headers, body: 'down' })
        : route.fulfill({
            headers,
            json: state.alerts ?? { available: false },
          });
    if (request.method() === 'POST') {
      if (state.stuck) return route.fulfill({ status: 503, headers });
      state.name = undefined;
    }
    return route.fulfill({
      headers,
      json:
        state.name === undefined
          ? { signedIn: false }
          : { signedIn: true, name: state.name },
    });
  });
  return calls;
}
const headers = {
  'Access-Control-Allow-Origin': base,
  'Access-Control-Allow-Credentials': 'true',
};

test('signed out: offers one sign-in that comes back here', async ({
  page,
}) => {
  await serve(page, {});
  await page.goto(`${base}/account/`);
  await expect(page.locator('[data-account]')).toHaveAttribute(
    'data-state',
    'out',
  );
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sign in');
  await expect(
    page.locator('main').getByRole('link', { name: 'Sign in', exact: true }),
  ).toHaveAttribute('href', `${service}/?return=alienx`);
  await expect(
    page.getByRole('link', { name: 'Create an account' }),
  ).toHaveAttribute('href', `${service}/signup?return=alienx`);
});

test('signed in: greets by name as text, and signs out everywhere', async ({
  page,
}) => {
  const calls = await serve(page, { name: '<b>Pat</b>' });
  await page.goto(`${base}/account/`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Hi, <b>Pat</b>',
  );
  await expect(
    page.getByRole('link', { name: /Order burritos/ }),
  ).toHaveAttribute('href', `${service}/order`);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('status')).toContainText('signed out here');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sign in');
  expect(calls[0]).toBe('GET /account/session');
  expect(calls.filter((call) => call.startsWith('POST'))).toEqual([
    'POST /account/session/end',
  ]);
});

test('says so when it cannot check or cannot sign out', async ({ page }) => {
  const state = { down: true };
  await serve(page, state);
  await page.goto(`${base}/account/`);
  await expect(page.getByRole('status')).toContainText('couldn’t check');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sign in');
  Object.assign(state, { down: false, name: 'Pat', stuck: true });
  await page.reload();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('status')).toContainText('still signed in');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hi, Pat');
});

test('works when opened from the header of another page', async ({ page }) => {
  const refused = [];
  page.on('console', (message) => {
    if (/Content Security Policy/i.test(message.text()))
      refused.push(message.text());
  });
  await serve(page, { name: 'Pat' });
  await page.goto(`${base}/privacy/`);
  await page.getByRole('link', { name: 'Account', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hi, Pat');
  await expect(page.getByRole('button', { name: 'Sign out' })).toHaveCSS(
    'border-top-left-radius',
    '999px',
  );
  expect(refused).toEqual([]);
});

test('site alerts are shown to the owner only, and leave with the sign-in', async ({
  page,
}) => {
  const alerts = page.locator('[data-account] [data-push]');
  const state = { name: 'Pat' };
  await serve(page, state);
  for (const change of [{}, { alertsDown: true }]) {
    Object.assign(state, change);
    const asked = page.waitForResponse(`${service}/account/alerts`);
    await page.goto(`${base}/account/`);
    await asked;
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hi, Pat');
    await expect(alerts).toHaveCount(0);
  }
  Object.assign(state, {
    alertsDown: false,
    alerts: { available: true, key: 'BA' },
  });
  await page.goto(`${base}/account/`);
  await expect(
    page.getByRole('heading', { name: 'Site alerts' }),
  ).toBeVisible();
  // It started; what it can then do is covered by the push engine's own tests.
  await expect(alerts).toHaveAttribute('data-state', /./);
  expect(JSON.parse(await alerts.getAttribute('data-push'))).toEqual({
    key: 'BA',
    worker: '/push-worker.js',
    save: `${service}/account/alerts/save`,
    remove: `${service}/account/alerts/remove`,
    test: `${service}/account/alerts/test`,
  });
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(alerts).toHaveCount(0);
});
