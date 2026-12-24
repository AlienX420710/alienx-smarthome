const { test, expect } = require('@playwright/test');
const origin = 'http://127.0.0.1:4321';
const attribute = (value) =>
  JSON.stringify(value).replace(
    /[&<>']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;' })[char],
  );
const status = {
  status: 'operational',
  generatedAt: '2026-10-14T12:00:00Z',
  runtime: 'Mock runtime',
  summary: 'Configured',
  requestId: 'mock',
  checks: {
    worker: { status: 'operational', detail: '<img src=x onerror=alert(1)>' },
  },
};
async function fixture(page, html) {
  await page.route('**/__shared-ui-fixture', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><html><head><meta charset="utf-8"></head><body>${html}</body></html>`,
    }),
  );
  await page.goto(origin + '/__shared-ui-fixture');
}

test('shared dashboard renders safe text, refreshes and stops on navigation', async ({
  page,
}) => {
  let requests = 0;
  await page.route('**/__mock-status', (route) => {
    requests++;
    return route.fulfill({
      status: 503,
      json: { ...status, status: 'degraded' },
    });
  });
  await page.clock.install();
  const config = {
    endpoint: '/__mock-status',
    checks: [['worker', 'WORKER', 'Fallback']],
    states: {
      checking: 'Checking',
      operational: 'Operational',
      configured: 'Configured',
      degraded: 'Degraded',
    },
    updatedPrefix: 'Last checked',
    error: {
      label: 'ENDPOINT',
      state: 'UNAVAILABLE',
      detail: 'Signal unavailable',
      updated: 'Unavailable',
    },
  };
  await fixture(
    page,
    `<main data-status-dashboard='${attribute(config)}'><div data-status-overall><span data-status-label></span></div><div data-status-checks></div><span data-status-updated></span><button data-status-refresh>Refresh</button><span data-status-progress></span><input></main><script type="module" src="/status-dashboard.js"></script>`,
  );
  await expect(page.locator('[data-status-label]')).toHaveText('Degraded');
  await expect(page.locator('small')).toHaveText(status.checks.worker.detail);
  await expect(page.locator('img')).toHaveCount(0);
  const initial = requests;
  await page.clock.runFor(31000);
  await expect.poll(() => requests).toBeGreaterThan(initial);
  await expect(page.locator('[data-status-refresh]')).toBeEnabled();
  await page.locator('input').focus();
  const typed = requests;
  await page.keyboard.press('r');
  expect(requests).toBe(typed);
  await page.evaluate(() =>
    document.dispatchEvent(new Event('astro:before-swap')),
  );
  const stopped = requests;
  await page.clock.runFor(65000);
  expect(requests).toBe(stopped);
});

const commands = {
  inputId: 'sample-input',
  resultsId: 'sample-results',
  toastId: 'sample-toast',
  overlayId: 'sample-overlay',
  themeAttribute: 'data-sample-theme',
  motionAttribute: 'data-sample-motion',
  themeSetter: 'setSampleTheme',
  effects: {},
  request: {
    key: 'sample-request',
    href: '/__shared-ui-fixture?request',
    name: 'Ask for this',
    fallback: 'other',
    types: [['shop', ['store', 'sell']]],
  },
  commands: [
    {
      name: 'First page',
      description: 'Opens the first page',
      keywords: 'burrito',
      action: 'navigate',
      href: '/__shared-ui-fixture?first',
      group: 'Pages',
    },
    {
      name: 'Match my device',
      alias: '/theme',
      description: 'Light or dark',
      keywords: 'system',
      action: 'theme',
      stay: true,
      group: 'More',
    },
    {
      name: 'Drop everything',
      alias: '/gravity',
      description: 'Falls down',
      keywords: 'physics',
      action: 'effect',
      effect: 'gravity',
      group: 'More',
    },
    {
      name: '<img src=x>',
      description: '<script>unsafe()</script>',
      keywords: 'literal',
      action: 'theme',
      stay: true,
      group: 'More',
    },
  ],
};
const palette = () =>
  `<button id="previous">Previous focus</button><h1>Sample heading</h1><dialog data-command-palette='${attribute(commands)}' hidden><button data-palette-close>Close</button><input id="sample-input"><div id="sample-results" role="listbox" aria-label="Results"></div><span data-palette-status role="status"></span></dialog><script type="module" src="/command-palette.js"></script>`;

test('shared palette groups, searches, activates natively and restores focus', async ({
  page,
}) => {
  await fixture(page, palette());
  const results = page.locator('#sample-results button');
  await expect(results).toHaveCount(4);
  await expect(page.getByRole('group', { name: 'Pages' })).toHaveCount(0);
  await expect(
    page.locator('#sample-results img, #sample-results script'),
  ).toHaveCount(0);
  await page.locator('#previous').focus();
  await page.keyboard.press('Control+k');
  const input = page.locator('#sample-input');
  await expect(input).toBeFocused();
  await expect(page.getByRole('group', { name: 'Pages' })).toBeVisible();
  await page.keyboard.press('ArrowUp');
  await expect(results.last()).toHaveAttribute('aria-selected', 'true');
  await input.fill('/theme');
  await expect(results).toHaveCount(1);
  await page.keyboard.press('Enter');
  // A command that stays reports inside the dialog it stays in.
  await expect(page.locator('[data-palette-status]')).toHaveText(
    'Following your device.',
  );
  await expect(input).toBeFocused();
  await input.fill('nothing like this');
  await expect(page.locator('.palette__empty')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#previous')).toBeFocused();
  await page.keyboard.press('Control+k');
  await input.fill('');
  await page.keyboard.press('Tab');
  await expect(results.first()).toBeFocused();
  await input.fill('burrito');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\?first$/);
});

test('a sentence becomes a request that the next page reads once', async ({
  page,
}) => {
  await fixture(page, palette());
  await page.keyboard.press('Control+k');
  await page.locator('#sample-input').fill('I want to sell <b>cakes</b>');
  await expect(page.locator('#sample-results button').first()).toContainText(
    '“I want to sell <b>cakes</b>”',
  );
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\?request$/);
  await page.setContent('<p>Next page</p>');
  const read = () =>
    page.evaluate(async () =>
      (await import('/command-palette.js')).takeRequest('sample-request'),
    );
  expect(await read()).toEqual({
    text: 'I want to sell <b>cakes</b>',
    type: 'shop',
  });
  expect(await read()).toBeNull();
});

test('a late effect cannot start after an Astro swap', async ({ page }) => {
  // Safari may ask twice for a module that is still loading, so hold them all.
  const held = [];
  let released = false;
  await fixture(page, palette());
  await page.route('**/page-effects.js', (route) =>
    released ? route.continue() : void held.push(route),
  );
  await page.keyboard.press('Control+k');
  await page.locator('#sample-input').fill('/gravity');
  await page.keyboard.press('Enter');
  await expect.poll(() => held.length).toBeGreaterThan(0);
  await page.evaluate(() =>
    document.dispatchEvent(new Event('astro:before-swap')),
  );
  released = true;
  await Promise.all(held.map((route) => route.continue()));
  await page.evaluate(async () => {
    await import('/page-effects.js');
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
  await expect(page.locator('.effect-layer, .effect-bar')).toHaveCount(0);
});

test('unconfigured copies add no controls or keyboard interception', async ({
  page,
}) => {
  await fixture(
    page,
    '<input id="ordinary"><script src="/site-preferences.js"></script><script type="module" src="/status-dashboard.js"></script><script type="module" src="/command-palette.js"></script>',
  );
  await page.locator('#ordinary').focus();
  await page.keyboard.press('Escape');
  await expect(page.locator('#ordinary')).toBeFocused();
  await expect(page.locator('dialog, [data-status-dashboard]')).toHaveCount(0);
});
