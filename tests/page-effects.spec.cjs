const { test, expect } = require('@playwright/test');
const axe = require('axe-core');
const base = 'http://127.0.0.1:4321';

const run = async (page, query) => {
  await page.getByRole('button', { name: 'Open command palette' }).click();
  const input = page.getByRole('searchbox', { name: 'Search AlienX commands' });
  await input.fill(query);
  await input.press('Enter');
};
// Everything an effect could leave behind on the page it borrowed.
const page$ = (page) =>
  page.evaluate(() => ({
    styles: [
      ...document.querySelectorAll('header *, main *:not(canvas), footer *'),
    ].map((element) => element.getAttribute('style') ?? ''),
    count: document.querySelectorAll('body > *').length,
    html: document.documentElement.getAttributeNames().sort(),
    scroll: scrollY,
  }));

for (const [name, says] of [
  ['beam', /aboard/],
  ['gravity', /throw/],
  ['xray', /parts/],
  ['trace', /answered in/],
  ['matrix', /letters/],
  ['konami', /ship/],
  ['hood', /live/],
]) {
  test(`/${name} runs, then leaves the page exactly as it was`, async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route('**/cdn-cgi/trace', (route) =>
      route.fulfill({ body: 'colo=ORD\n' }),
    );
    await page.goto(base + '/about/');
    await page.evaluate(() => document.fonts.ready);
    const trigger = page.getByRole('button', { name: 'Open command palette' });
    await trigger.click();
    await page.keyboard.press('Escape');
    const before = await page$(page);
    await run(page, `/${name}`);
    const bar = page.locator('.effect-bar');
    await expect(bar.getByRole('status')).toHaveText(says, { timeout: 15000 });
    await expect(bar.getByRole('button')).toBeFocused();
    // The first request puts things back; a second skips the way back.
    await page.keyboard.press('Escape');
    if (await bar.isVisible()) await page.keyboard.press('Escape');
    await expect(page.locator('.effect-layer, .effect-bar')).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await expect.poll(() => page$(page)).toEqual(before);
    expect(errors).toEqual([]);
  });
}

test('gravity drops the heading and puts it back', async ({ page }) => {
  await page.goto(base + '/about/');
  await run(page, '/gravity');
  const word = page.locator('.effect-layer').getByText('Jordan').first();
  const top = (await word.boundingBox()).y;
  await expect
    .poll(async () => (await word.boundingBox()).y, { timeout: 10000 })
    .toBeGreaterThan(top + 40);
  await page.getByRole('button', { name: 'Put it back' }).click();
  await expect(page.locator('.effect-layer')).toHaveCount(0);
  await expect(page.locator('h1')).toBeVisible();
});

test('the hood scrolls by wheel and keys while the page stays put', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto(base + '/about/');
  await run(page, '/hood');
  const hood = page.locator('.effect-hood');
  const top = () => hood.evaluate((element) => element.scrollTop);
  await expect(page.locator('.effect-bar button')).toBeFocused();
  await expect(hood).toBeVisible();
  await page.keyboard.press('PageDown');
  await expect.poll(top).toBeGreaterThan(300);
  await page.keyboard.press('Home');
  await expect.poll(top).toBe(0);
  await hood.hover({ position: { x: 100, y: 200 } });
  await page.mouse.wheel(0, 400);
  await expect.poll(top).toBeGreaterThan(200);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test('leaving the page stops an effect', async ({ page }) => {
  await page.goto(base + '/about/');
  await run(page, '/xray');
  await expect(page.locator('.effect-layer')).toBeVisible();
  await page.evaluate(() =>
    document.dispatchEvent(new Event('astro:before-swap')),
  );
  await expect(page.locator('.effect-layer, .effect-bar')).toHaveCount(0);
});

test('with motion off, moving effects explain and still ones hold still', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(base + '/about/');
  for (const name of ['beam', 'gravity', 'matrix', 'konami']) {
    await run(page, `/${name}`);
    await expect(page.locator('#alienx-command-toast')).toContainText(
      'motion is off',
    );
    await expect(page.locator('.effect-layer, .effect-bar')).toHaveCount(0);
  }
  await run(page, '/xray');
  const plate = page.locator('.effect-plate').last();
  const at = await plate.boundingBox();
  await page.waitForTimeout(300);
  expect(await plate.boundingBox()).toEqual(at);
});

test('the Konami code starts the game', async ({ page }) => {
  await page.goto(base);
  for (const key of 'ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a'.split(
    ' ',
  ))
    await page.keyboard.press(key);
  await expect(page.locator('.effect-layer--level')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute(
    'data-alienx-konami',
    'true',
  );
  await page.getByRole('button', { name: 'Quit' }).click();
  await expect(page.locator('html')).not.toHaveAttribute('data-alienx-konami');
});

test('the game can be finished on a phone', async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + '/privacy/');
  await run(page, '/konami');
  await expect(page.locator('.effect-layer--level')).toBeVisible();
  // The way down is through every platform, then right to the ship.
  await page.keyboard.down('ArrowDown');
  await page.keyboard.down('ArrowRight');
  const story = page.locator('#alienx-command-overlay');
  await expect(story).toContainText('You beat the page.', { timeout: 45000 });
  await page.keyboard.up('ArrowDown');
  await page.keyboard.up('ArrowRight');
  await expect(page.locator('.effect-layer, .effect-bar')).toHaveCount(0);
  await expect(
    story.getByRole('link', { name: 'Read the real levels' }),
  ).toHaveAttribute('href', '/about');
  await story.getByRole('button', { name: 'Close' }).click();
  await expect(story).toBeHidden();
});

test('what you need becomes a started project, and nothing is sent', async ({
  page,
}) => {
  let sent = 0;
  await page.route('**/api/inquiry', (route) => {
    sent++;
    return route.abort();
  });
  await page.route('https://challenges.cloudflare.com/**', (route) =>
    route.abort(),
  );
  for (const [words, type] of [
    ['I need a website for my bakery', 'website-design'],
    ['we want to sell candles online', 'ecommerce'],
  ]) {
    await page.goto(base);
    await run(page, words);
    await expect(page).toHaveURL(/\/contact\/$/);
    await expect(page.locator('#message')).toHaveValue(words);
    await expect(page.locator('[name=projectType]:checked')).toHaveValue(type);
  }
  await page.reload();
  await expect(page.locator('#message')).not.toHaveValue(/candles/);
  expect(sent).toBe(0);
});

for (const colorScheme of ['light', 'dark'])
  for (const width of [320, 1280])
    test(`palette and hood are accessible at ${width}px in ${colorScheme}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.addInitScript({ content: axe.source });
      await page.goto(base);
      const check = async (selector) =>
        expect(
          await page.evaluate(
            async (target) =>
              (
                await axe.run(target, {
                  runOnly: {
                    type: 'tag',
                    values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
                  },
                })
              ).violations.map(({ id, nodes }) => [
                id,
                nodes.map(({ html }) => html.slice(0, 160)),
              ]),
            selector,
          ),
        ).toEqual([]);
      const input = page.locator('#palette-input');
      await page.getByRole('button', { name: 'Open command palette' }).click();
      await check('#alienx-palette');
      for (const query of ['burrito', 'I need a website']) {
        await input.fill(query);
        await check('#alienx-palette');
      }
      const list = page.locator('#palette-results');
      expect(
        await list.evaluate((el) => el.scrollWidth <= el.clientWidth),
      ).toBe(true);
      await input.fill('/hood');
      await input.press('Enter');
      await expect(page.locator('.effect-hood')).toBeVisible();
      await check('.effect-hood');
      await check('.effect-bar');
      expect(
        await page
          .locator('.effect-hood')
          .evaluate((el) => el.scrollWidth <= el.clientWidth),
      ).toBe(true);
    });
