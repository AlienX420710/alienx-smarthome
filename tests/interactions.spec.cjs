const { test, expect } = require('@playwright/test');
const axe = require('axe-core');
const base = 'http://127.0.0.1:4321';

test('Why AlienX cards link to real sections and respect reduced motion', async ({
  page,
}) => {
  await page.goto(base);
  const cards = page.locator('.motion-card');
  await expect(cards).toHaveCount(4);
  await expect(cards.first()).toHaveAttribute('href', '#portfolio-title');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await cards.first().hover();
  expect(
    await cards
      .first()
      .evaluate((card) => getComputedStyle(card, '::after').animationName),
  ).toBe('none');
  await cards.first().focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/#portfolio-title$/);
});

test('cube fills every face with the holiday’s particles and holds still on request', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  // December 22 in Chicago: snow. February 10: hearts. June 1: brand sparks.
  await page.clock.setFixedTime(new Date('2026-12-22T18:00:00Z'));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(base);
  const faces = page.locator('.cube__face');
  const particles = page.locator('.cube__particle');
  await expect(faces).toHaveCount(6);
  await expect(particles).toHaveCount(48);
  expect(
    await faces.evaluateAll((all) => all.map((f) => f.dataset.particleTheme)),
  ).toEqual(Array(6).fill('snow'));
  expect(
    await particles.first().evaluate((p) => getComputedStyle(p).animationName),
  ).toBe('particle-fall');
  expect(
    await page
      .locator('.cube__spin')
      .evaluate((c) => getComputedStyle(c).animationName),
  ).toBe('cube-turn');
  await expect(page.locator('.system-core')).toHaveAttribute(
    'aria-hidden',
    'true',
  );
  for (const [iso, theme] of [
    ['2027-02-10T18:00:00Z', 'hearts'],
    ['2027-06-01T18:00:00Z', 'sparks'],
  ]) {
    await page.clock.setFixedTime(new Date(iso));
    await page.reload();
    await expect(faces.first()).toHaveAttribute('data-particle-theme', theme);
  }
  // Reduced motion, or motion off in the site's settings: nothing moves, and
  // the particles stay visible at their resting spots.
  // WebKit can report the previous position until its next style update after
  // a live preference change, so wait for the settled state.
  const still = () =>
    expect
      .poll(() =>
        page.evaluate(() => {
          const particle = getComputedStyle(
            document.querySelector('.cube__particle'),
          );
          const spin = getComputedStyle(document.querySelector('.cube__spin'));
          return {
            particle: particle.animationName,
            spin: spin.animationName,
            onFace: parseFloat(particle.top) >= 0,
          };
        }),
      )
      .toEqual({ particle: 'none', spin: 'none', onFace: true });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await still();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() =>
    document.documentElement.setAttribute('data-alienx-motion', 'off'),
  );
  await still();
  expect(errors).toEqual([]);
});

test('Why AlienX cards activate while scrolling on touch screens', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'no-preference',
  });
  const page = await context.newPage();
  await page.goto(base);
  const first = page.locator('.motion-card').first();
  await first.evaluate((card) => {
    document.documentElement.style.scrollBehavior = 'auto';
    const box = card.getBoundingClientRect();
    window.scrollTo(
      0,
      window.scrollY + box.top + box.height / 2 - window.innerHeight / 2,
    );
  });
  await expect(first).toHaveClass(/is-active/);
  await page.evaluate(() => window.__alienxSetMotion('off'));
  await expect(first).not.toHaveClass(/is-active/);
  await page.evaluate(() => window.__alienxSetMotion('on'));
  await expect(first).toHaveClass(/is-active/);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(first).not.toHaveClass(/is-active/);
  await context.close();
});

// Test browsers draw in software, which the scene refuses. Pretend otherwise.
const graphicsChip = (page) =>
  page.addInitScript(() => {
    const { getContext } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.getContext = function (kind, options) {
      return getContext.call(
        this,
        kind,
        kind === 'webgl2'
          ? { ...options, failIfMajorPerformanceCaveat: false }
          : options,
      );
    };
    const { getParameter } = WebGL2RenderingContext.prototype;
    WebGL2RenderingContext.prototype.getParameter = function (name) {
      return name === 0x9246 || name === this.RENDERER
        ? 'Test graphics chip'
        : getParameter.call(this, name);
    };
  });

test('home scene keeps its still pictures without a graphics chip or motion', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await graphicsChip(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(base);
  const canvas = page.locator('canvas[data-point-field]');
  const stills = page.locator('.stage .still');
  await expect(stills).toHaveCount(6);
  await expect(stills.first()).toBeVisible();
  await page.waitForTimeout(600);
  await expect(canvas).not.toHaveAttribute('data-state', 'live');
  await expect(page.locator('[data-point-burst]').first()).toBeHidden();
  await expect(
    page.getByRole('heading', { name: 'Now put your hands on it.' }),
  ).toBeVisible();
  // Every chapter reaches its own picture.
  for (const still of await stills.all()) {
    await still.scrollIntoViewIfNeeded();
    await expect
      .poll(() => still.evaluate((image) => image.naturalWidth))
      .toBeGreaterThan(0);
  }
  expect(errors).toEqual([]);
});

test('home scene comes alive and obeys the site’s motion setting', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Needs software WebGL 2');
  test.setTimeout(60000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await graphicsChip(page);
  await page.setViewportSize({ width: 390, height: 600 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(base);
  const canvas = page.locator('canvas[data-point-field]');
  await expect(canvas).toHaveAttribute('data-state', 'live', {
    timeout: 20000,
  });
  await expect(page.locator('.stage .still').first()).toBeHidden();
  await expect(page.locator('.hud [data-point-stat="points"]')).toHaveText(
    /^[\d,]+$/,
  );
  await page.locator('[data-point-burst]').first().click();
  await page.evaluate(() => window.__alienxSetMotion('off'));
  await expect(canvas).not.toHaveAttribute('data-state', 'live');
  await expect(page.locator('.stage .still').first()).toBeVisible();
  await page.evaluate(() => window.__alienxSetMotion('on'));
  await expect(canvas).toHaveAttribute('data-state', 'live', {
    timeout: 20000,
  });
  // Leaving the page through the client router ends the scene cleanly.
  await page.evaluate(() => window.__alienxSetMotion('off'));
  await page
    .getByRole('navigation', { name: 'Primary navigation' })
    .getByRole('link', { name: 'Status', exact: true })
    .click();
  await expect(page).toHaveURL(/\/status\/?$/);
  expect(errors).toEqual([]);
});

test('little website rearranges and tiles shuffle without losing any', async ({
  page,
}) => {
  await page.goto(base);
  await page.setViewportSize({ width: 1280, height: 800 });
  const columns = () =>
    page
      .locator('.fit__body')
      .evaluate(
        (body) => getComputedStyle(body).gridTemplateColumns.split(' ').length,
      );
  expect(await columns()).toBe(2);
  await page.getByRole('radio', { name: 'Phone', exact: true }).check();
  await expect.poll(columns).toBe(1);
  const tiles = page.locator('#tiles li');
  const before = await tiles.allTextContents();
  await page.getByRole('button', { name: 'Shuffle' }).click();
  await expect(tiles.first()).not.toHaveText(before[0]);
  expect((await tiles.allTextContents()).sort()).toEqual(before.sort());
  // Names that belong to the move must not outlive it.
  await expect
    .poll(() =>
      tiles.evaluateAll((all) =>
        all.every((tile) => !tile.style.viewTransitionName),
      ),
    )
    .toBe(true);
});

test('project choice changes the picture and its caption', async ({ page }) => {
  await page.route('https://challenges.cloudflare.com/**', (route) =>
    route.abort(),
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(base + '/contact/');
  await expect(page.locator('.view .still:visible')).toHaveCount(1);
  await expect(page.locator('.caption:visible')).toHaveText(
    'Tell me what to build.',
  );
  for (const input of await page.locator('[name=projectType]').all()) {
    const value = await input.getAttribute('value');
    await input.check();
    await expect(page.locator('.view .still:visible')).toHaveAttribute(
      'data-for',
      value,
    );
    // The picture is a real file from this site, not an empty box.
    const picture = await page
      .locator('.view .still:visible')
      .evaluate((still) =>
        getComputedStyle(still).backgroundImage.slice(5, -2),
      );
    expect((await page.request.get(picture)).headers()['content-type']).toBe(
      'image/webp',
    );
    await expect(page.locator('.caption:visible')).toHaveAttribute(
      'data-for',
      value,
    );
  }
  await expect(page.locator('[name=projectType]')).toHaveCount(8);
});

for (const width of [320, 768, 1280]) {
  for (const theme of ['light', 'dark']) {
    test(`contact form fits its column with aligned controls: ${width} ${theme}`, async ({
      page,
    }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript(
        (value) => localStorage.setItem('alienx-theme', value),
        theme,
      );
      await page.route('https://challenges.cloudflare.com/**', (route) =>
        route.abort(),
      );
      await page.goto(base + '/contact/');
      await page.evaluate(() => document.fonts.ready);
      const geometry = await page.evaluate(() => {
        const box = (element) => {
          const { x, y, width, height, right, bottom } =
            element.getBoundingClientRect();
          return { x, y, width, height, right, bottom };
        };
        return {
          view: box(document.querySelector('.view')),
          form: box(document.querySelector('#inquiry-form')),
          intro: box(document.querySelector('.intro')),
          background: getComputedStyle(document.body).backgroundImage,
          overflow: document.documentElement.scrollWidth > innerWidth,
          rows: [...document.querySelectorAll('.field-grid')].map((row) =>
            [...row.querySelectorAll('input, select')].map(box),
          ),
        };
      });
      expect(geometry.overflow).toBe(false);
      expect(geometry.background).toBe('none');
      expect(geometry.form.y).toBeGreaterThanOrEqual(geometry.intro.bottom);
      if (width > 820)
        expect(geometry.form.x).toBeGreaterThanOrEqual(geometry.view.right - 1);
      else {
        expect(geometry.view.y).toBeGreaterThanOrEqual(geometry.intro.bottom);
        expect(geometry.form.y).toBeGreaterThanOrEqual(geometry.view.bottom);
      }
      if (width > 560) {
        for (const row of geometry.rows) {
          for (const control of row) {
            expect(Math.abs(control.y - row[0].y)).toBeLessThan(2);
            expect(Math.abs(control.height - row[0].height)).toBeLessThan(2);
          }
        }
      }
      await page.screenshot({
        path: testInfo.outputPath('contact-full-page.png'),
        fullPage: true,
      });
    });
  }
}
test.use({ screenshot: 'only-on-failure', trace: 'retain-on-failure' });
const status = {
  status: 'operational',
  generatedAt: '2026-09-10T12:00:00Z',
  runtime: 'Cloudflare Workers',
  summary: 'Configured',
  requestId: 'test',
  checks: Object.fromEntries(
    ['worker', 'inquiry', 'turnstile', 'resend'].map((key) => [
      key,
      { status: 'configured', detail: 'Present' },
    ]),
  ),
};

test('skip link and command dialogs retain keyboard focus', async ({
  page,
}) => {
  await page.goto(base);
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: 'Skip to content' }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main-content')).toBeFocused();
  // Stay on the keyboard after skipping. A pointer click back at the header
  // races WebKit's still-running anchor scroll; pointer opening has its own test.
  await page.keyboard.press('ControlOrMeta+k');
  const input = page.getByRole('searchbox', { name: 'Search AlienX commands' });
  await input.fill('/help');
  await input.press('Enter');
  await expect(page.locator('#alienx-command-overlay')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Close', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Escape');
  await expect(page.locator('#alienx-command-overlay')).toBeHidden();
  await expect(page.locator('#main-content')).toBeFocused();
});

test('command button opens palette and clear keeps it usable', async ({
  page,
}) => {
  await page.goto(base);
  const trigger = page.getByRole('button', { name: 'Open command palette' });
  await trigger.click();
  const input = page.getByRole('searchbox', { name: 'Search AlienX commands' });
  await expect(input).toBeFocused();
  await input.fill('/clear');
  await input.press('Enter');
  await expect(input).toBeVisible();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('');
  const closeControl = page.getByRole('button', {
    name: 'Close command palette',
  });
  await closeControl.click();
  await expect(page.locator('#alienx-palette')).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('command palette Escape control closes by touch', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const page = await context.newPage();
  await page.goto(base);
  await page.getByRole('button', { name: 'Open command palette' }).tap();
  await expect(page.locator('#alienx-palette')).toBeVisible();
  await page.getByRole('button', { name: 'Close command palette' }).tap();
  await expect(page.locator('#alienx-palette')).toBeHidden();
  await context.close();
});
test('Matrix plays green code rain and stops after ten seconds', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install();
  await page.goto(base);
  await page.getByRole('button', { name: 'Open command palette' }).click();
  const input = page.getByRole('searchbox', { name: 'Search AlienX commands' });
  await input.fill('/matrix');
  await input.press('Enter');
  const dialog = page.locator('#alienx-command-overlay');
  await expect(dialog.locator('canvas.palette__matrix-rain')).toBeVisible();
  await expect(dialog).toContainText('10 seconds');
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();
  await page.clock.fastForward(10001);
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole('button', { name: 'Open command palette' }),
  ).toBeFocused();
  await expect(page).toHaveURL(/\/$/);
});

test('homepage chapter opens AlienX Orders, which links to sign-in', async ({
  page,
}) => {
  await page.goto(base + '/');
  await page.getByRole('link', { name: 'See AlienX Orders' }).click();
  await expect(page).toHaveURL(/\/orders\/?$/);
  await expect(page.locator('h1')).toHaveText('AlienX Orders');
  await expect(
    page.getByRole('link', { name: /^Sign in to order/ }),
  ).toHaveAttribute('href', 'https://orders.alienxsmarthome.com/');
  for (const image of await page.locator('.shots img').all()) {
    await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() => image.evaluate((img) => img.naturalWidth))
      .toBeGreaterThan(0);
  }
});

test('About story ends with Cleaning By Cassi, then AlienX Orders', async ({
  page,
}) => {
  await page.goto(base + '/about/');
  const chapters = page.locator('.story-index__grid a');
  await expect(chapters).toHaveCount(8);
  await expect(chapters.nth(-2).locator('strong')).toHaveText(
    'Cleaning By Cassi',
  );
  await expect(chapters.last().locator('strong')).toHaveText('AlienX Orders');
  // Every chapter has a cover picture and opens its own story page.
  const hrefs = await chapters.evaluateAll((links) =>
    links.map((link) => link.getAttribute('href')),
  );
  for (const href of hrefs) {
    await page.goto(base + href);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const cover = page.locator('.cover img');
    await expect(cover).toHaveAttribute('alt', /\S/);
    await expect
      .poll(() => cover.evaluate((img) => img.naturalWidth))
      .toBeGreaterThan(0);
    for (const target of await page
      .getByRole('navigation', { name: 'In this chapter' })
      .getByRole('link')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href'))))
      await expect(page.locator(target)).toHaveCount(1);
  }
  await page.goto(base + '/about/cleaning-by-cassi/');
  await expect(
    page.getByRole('link', { name: /^Visit Cleaning By Cassi/ }),
  ).toHaveAttribute('href', 'https://cleaningbycassi.com/');
  await page.getByRole('link', { name: /^Next: AlienX Orders/ }).click();
  await expect(page).toHaveURL(/\/about\/alienx-orders\/?$/);
  await page
    .getByRole('link', { name: /^See how AlienX Orders works/ })
    .click();
  await expect(page).toHaveURL(/\/orders\/?$/);
});

test('About chapter menu opens the Home Assistant story', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + '/about/');
  const index = page.getByRole('navigation', {
    name: 'One chapter led to the next.',
  });
  await index
    .getByRole('link', { name: /Home Assistant, Docker and Unraid/ })
    .click();
  await expect(page).toHaveURL(/\/about\/home-assistant\/?$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'My Home Assistant journey',
  );
  await expect(
    page.getByRole('img', { name: 'Home Assistant logo' }),
  ).toHaveAttribute('src', /^data:image\/svg\+xml/);
  await page.getByRole('link', { name: 'All chapters' }).first().click();
  await expect(page).toHaveURL(/\/about\/?$/);
  await index.getByRole('link', { name: /Emulators and Windows 98/ }).click();
  await expect(page).toHaveURL(/\/about\/emulators\/?$/);
});

test('Konami code opens the origin story and toggles retro mode', async ({
  page,
}) => {
  await page.goto(base);
  const code = [
    'ArrowUp',
    'ArrowUp',
    'ArrowDown',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'ArrowLeft',
    'ArrowRight',
    'b',
    'a',
  ];
  for (const key of code) await page.keyboard.press(key);
  const dialog = page.locator('#alienx-command-overlay');
  await expect(dialog).toContainText('Windows 98 emulators');
  await expect(
    dialog.getByRole('link', { name: 'Read the full journey' }),
  ).toHaveAttribute('href', '/about');
  await expect(page.locator('html')).toHaveAttribute(
    'data-alienx-konami',
    'true',
  );
  await dialog.getByRole('link', { name: 'Read the full journey' }).click();
  await expect(page).toHaveURL(/\/about\/?$/);
  await expect(page.locator('html')).toHaveAttribute(
    'data-alienx-konami',
    'true',
  );
  for (const key of code) await page.keyboard.press(key);
  await expect(page.locator('html')).not.toHaveAttribute('data-alienx-konami');
});

test('Status refresh repeats and stops after navigation', async ({ page }) => {
  let requests = 0;
  await page.route('**/api/status', (route) => {
    requests++;
    return route.fulfill({ json: status });
  });
  await page.clock.install();
  await page.goto(base + '/status/');
  await expect(page.locator('#overall-label')).toHaveText('Operational');
  const initial = requests;
  await page.clock.runFor(31000);
  await expect.poll(() => requests).toBeGreaterThan(initial);
  await expect(page.locator('#overall-label')).toHaveText('Operational');
  const second = requests;
  await page.clock.runFor(31000);
  await expect.poll(() => requests).toBeGreaterThan(second);
  await page
    .getByRole('navigation', { name: 'Primary navigation' })
    .getByRole('link', { name: 'About Me', exact: true })
    .click();
  await expect(page).toHaveURL(/\/about\/?$/);
  const stopped = requests;
  await page.clock.runFor(65000);
  expect(requests).toBe(stopped);
  await page
    .getByRole('navigation', { name: 'Primary navigation' })
    .getByRole('link', { name: 'Status', exact: true })
    .first()
    .click();
  await expect(page.locator('#overall-label')).toHaveText('Operational');
  expect(requests).toBeGreaterThan(stopped);
});

test('Status renders degraded HTTP 503 and malformed responses honestly', async ({
  page,
}) => {
  await page.route('**/api/status', (route) =>
    route.fulfill({
      status: 503,
      json: {
        ...status,
        status: 'degraded',
        checks: {
          ...status.checks,
          resend: {
            status: 'degraded',
            detail: 'Email integration not configured',
          },
        },
      },
    }),
  );
  await page.goto(base + '/status/');
  await expect(page.locator('#overall-label')).toHaveText('Degraded');
  await expect(page.locator('.check')).toHaveCount(4);
  const cardText = await page
    .locator('.check-copy')
    .first()
    .evaluate((card) => {
      const name = card.querySelector('.check-name').getBoundingClientRect();
      const state = card.querySelector('strong').getBoundingClientRect();
      const detail = card.querySelector('small').getBoundingClientRect();
      return {
        nameBottom: name.bottom,
        stateTop: state.top,
        stateBottom: state.bottom,
        detailTop: detail.top,
      };
    });
  expect(cardText.nameBottom).toBeLessThanOrEqual(cardText.stateTop);
  expect(cardText.stateBottom).toBeLessThanOrEqual(cardText.detailTop);
  await expect(page.locator('.check--degraded')).toContainText(
    'Email integration not configured',
  );
  await page.unroute('**/api/status');
  await page.route('**/api/status', (route) =>
    route.fulfill({ status: 503, body: 'unavailable' }),
  );
  await page.reload();
  await expect(page.locator('.check--error')).toContainText('UNAVAILABLE');
});

test('Status measures real replies, reports a miss and stops on navigation', async ({
  page,
}) => {
  let replies = 0;
  let broken = false;
  await page.route('**/api/status', (route) => route.fulfill({ json: status }));
  await page.route('**/api/release', (route) => {
    replies++;
    return broken
      ? route.fulfill({ status: 500, body: 'unavailable' })
      : route.fulfill({
          headers: { 'cf-ray': 'a6e48a4a3f34563a-ORD' },
          json: { revision: 'a'.repeat(40) },
        });
  });
  await page.clock.install();
  await page.goto(base + '/status/');
  const live = page.locator('.live');
  await expect(live.locator('[data-live-latest]')).toHaveText(/^\d+ ms$/);
  await expect(live).toContainText('Chicago');
  await expect(live.locator('[data-live-revision]')).toHaveAttribute(
    'href',
    new RegExp(`/commit/${'a'.repeat(40)}$`),
  );
  broken = true;
  await page.clock.runFor(4500);
  await expect(live.locator('[data-live-latest]')).toHaveText('No answer');
  await expect(live.locator('[data-live-count]')).toHaveText('1 of 2');
  await expect(live.locator('[data-live-bars] > *')).toHaveCount(2);
  await page
    .getByRole('navigation', { name: 'Primary navigation' })
    .getByRole('link', { name: 'About Me', exact: true })
    .click();
  await expect(page).toHaveURL(/\/about\/?$/);
  const stopped = replies;
  await page.clock.runFor(20000);
  expect(replies).toBe(stopped);
});

test('Status scene answers in plain words for every live state', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  let release;
  const held = new Promise((resolve) => (release = resolve));
  let reply = async (route) => {
    await held;
    return route.fulfill({ json: status });
  };
  await page.route('**/api/status', (route) => reply(route));
  await page.goto(base + '/status/');
  const answer = page.locator('.answer:visible strong');
  await expect(answer).toHaveText('Checking right now…');
  release();
  await expect(answer).toHaveText('Yes. It’s up.');
  await expect(page.locator('.check-name')).toHaveText([
    'Website',
    'Spam check',
    'Contact form',
    'Email',
  ]);
  reply = (route) =>
    route.fulfill({
      status: 503,
      json: {
        ...status,
        status: 'degraded',
        checks: {
          ...status.checks,
          resend: { status: 'degraded', detail: 'Email is not set up' },
        },
      },
    });
  await page.locator('#refresh').click();
  await expect(answer).toHaveText('Mostly. Something needs a look.');
  reply = (route) => route.fulfill({ status: 500, body: 'unavailable' });
  await page.locator('#refresh').click();
  await expect(answer).toHaveText('Can’t tell right now.');
  // Reduced motion shortens transitions to 0.01ms rather than removing them, so a
  // snapshot may hold a few. Anything longer, looping or scroll-driven is motion.
  expect(
    await page.evaluate(() =>
      document
        .getAnimations()
        .filter(({ effect }) => !(effect.getComputedTiming().endTime <= 1))
        .map(({ animationName, transitionProperty }) =>
          String(animationName ?? transitionProperty),
        ),
    ),
  ).toEqual([]);
});

for (const scheme of ['light', 'dark']) {
  for (const theme of ['light', 'dark', 'system']) {
    test(`Status card palette and layout: ${theme} theme on ${scheme} OS`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await page.addInitScript(
        (value) => localStorage.setItem('alienx-theme', value),
        theme,
      );
      await page.addInitScript({ content: axe.source });
      let malformed = false;
      await page.route('**/api/status', (route) =>
        malformed
          ? route.fulfill({ status: 503, body: 'unavailable' })
          : route.fulfill({
              status: 503,
              json: {
                ...status,
                status: 'degraded',
                checks: {
                  worker: {
                    status: 'operational',
                    detail: 'The local mock Worker is responding.',
                  },
                  inquiry: {
                    status: 'configured',
                    detail: 'Inquiry configuration is present.',
                  },
                  turnstile: {
                    status: 'degraded',
                    detail: 'Verification configuration is incomplete.',
                  },
                  resend: {
                    status: 'degraded',
                    detail: 'Delivery configuration is incomplete.',
                  },
                },
              },
            }),
      );
      await page.goto(base + '/status/');
      await expect(page.locator('#checks')).toHaveAttribute(
        'aria-busy',
        'false',
      );
      await expect(page.locator('.check')).toHaveCount(4);
      const light =
        theme === 'light' || (theme === 'system' && scheme === 'light');
      const labelColor = light ? 'rgb(37, 48, 71)' : 'rgb(126, 139, 163)';
      for (const card of await page.locator('.check').all()) {
        await expect(card.locator('.check-name')).toHaveCSS(
          'color',
          labelColor,
        );
        const geometry = await card.evaluate((element) => {
          const name = element
            .querySelector('.check-name')
            .getBoundingClientRect();
          const state = element.querySelector('strong').getBoundingClientRect();
          const detail = element.querySelector('small').getBoundingClientRect();
          return {
            nameBottom: name.bottom,
            stateTop: state.top,
            stateBottom: state.bottom,
            detailTop: detail.top,
          };
        });
        expect(geometry.nameBottom).toBeLessThanOrEqual(geometry.stateTop);
        expect(geometry.stateBottom).toBeLessThanOrEqual(geometry.detailTop);
      }
      const audit = () =>
        page.evaluate(() =>
          window.axe.run(document, {
            runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
          }),
        );
      expect((await audit()).violations).toEqual([]);
      malformed = true;
      await page.locator('#refresh').click();
      await expect(page.locator('.check--error')).toBeVisible();
      await expect(page.locator('.check--error .check-name')).toHaveCSS(
        'color',
        labelColor,
      );
      expect((await audit()).violations).toEqual([]);
    });
  }
}

test('Contact retries preserve input and submit the honeypot after navigation', async ({
  page,
}) => {
  let submissions = [];
  await page.route(
    'https://challenges.cloudflare.com/turnstile/v0/api.js*',
    (route) =>
      route.fulfill({
        contentType: 'application/javascript',
        body: `window.turnstile={render(el){const i=document.createElement('input');i.type='hidden';i.name='website';i.value='mock-token';el.appendChild(i);return 'mock-widget'},remove(){},reset(){document.querySelector('[name=website]').value='reset-token'}};window.alienxTurnstileLoad();`,
      }),
  );
  await page.route('**/api/inquiry', (route) => {
    submissions.push(route.request().postDataJSON());
    return route.fulfill({
      status: 502,
      json: { error: 'Mock provider unavailable' },
    });
  });
  await page.goto(base + '/contact/');
  await page
    .getByRole('navigation', { name: 'Primary navigation' })
    .getByRole('link', { name: 'About Me', exact: true })
    .click();
  await expect(page).toHaveURL(/\/about\/?$/);
  await expect(page.locator('main h1')).toHaveText('Hi, I’m Jordan.');
  await page
    .getByRole('navigation', { name: 'Primary navigation' })
    .getByRole('link', { name: 'Start a project', exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/\/contact\/?$/);
  await expect(page.locator('main h1')).toHaveText('Let’s build it.');
  await expect(page.locator('#inquiry-form')).toHaveAttribute(
    'data-bound',
    'true',
  );
  await page.locator('#name').fill('Test Person');
  await expect(page.locator('[name=faxNumber]')).toHaveCount(0);
  const trap = page.locator('[name=inquiryReference]');
  await expect(trap).toHaveAttribute('readonly', '');
  await expect(trap).toHaveAttribute('autocomplete', 'off');
  await expect(trap).toHaveValue('');
  await page.locator('#email').fill('test@example.test');
  await page.locator('#phone').fill('+44 20 7946 0958');
  await page.locator('#contact-method').selectOption('email');
  await page.locator('#project-type-other').check();
  await page.locator('#message').fill('This is a mocked inquiry test.');
  await expect(page.locator('[name=website]')).toHaveValue('mock-token');
  await expect(page.locator('#name')).toHaveValue('Test Person');
  await page.locator('#submit-button').click();
  await expect(page.locator('#form-status')).toHaveText(
    'Mock provider unavailable',
  );
  await expect(page.locator('[name=website]')).toHaveValue('reset-token');
  await page.locator('#submit-button').click();
  await expect.poll(() => submissions.length).toBe(2);
  expect(submissions[0]).not.toHaveProperty('consent');
  expect(submissions[0].faxNumber).toBe('');
  expect(submissions[0].phone).toBe('+44 20 7946 0958');
  expect(submissions[1].website).toBe('reset-token');
  // Readonly prevents ordinary editing/autofill, not hostile script writes.
  // Such values must still reach server-side spam rejection, never be cleared.
  await trap.evaluate((input) => {
    input.value = 'injected-spam-value';
  });
  await page.locator('#submit-button').click();
  await expect.poll(() => submissions.length).toBe(3);
  expect(submissions[2].faxNumber).toBe('injected-spam-value');
});

test('theme commands persist across client navigation and reload', async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('alienx-theme'))
      localStorage.setItem('alienx-theme', 'dark');
  });
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.goto(base + '/contact/');
  await expect(page.locator('html')).toHaveAttribute(
    'data-alienx-theme',
    'dark',
  );
  await page
    .getByRole('navigation', { name: 'Primary navigation' })
    .getByRole('link', { name: 'Home', exact: true })
    .click();
  await expect(page.locator('html')).toHaveAttribute(
    'data-alienx-theme',
    'dark',
  );
  // Shared theme state cannot prove navigation finished. Wait for the actual
  // destination before its transition closes the old page's command dialog.
  await expect(page).toHaveURL(base + '/');
  await expect(page.locator('main h1')).toContainText(
    'A website should make choosing you easier.',
  );
  for (const next of ['system', 'light']) {
    await page.getByRole('button', { name: 'Open command palette' }).click();
    const input = page.getByRole('searchbox', {
      name: 'Search AlienX commands',
    });
    await input.fill('/theme');
    await input.press('Enter');
    if (next === 'system')
      await expect(page.locator('html')).not.toHaveAttribute(
        'data-alienx-theme',
      );
    else
      await expect(page.locator('html')).toHaveAttribute(
        'data-alienx-theme',
        next,
      );
  }
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute(
    'data-alienx-theme',
    'light',
  );
});

for (const width of [320, 393]) {
  test(`current page stays visible in the mobile navigation at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 852 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route('**/api/status', (route) =>
      route.fulfill({ json: status }),
    );
    const rail = page.locator('.internal-links');
    const current = rail.locator('[aria-current="page"]');
    async function expectCurrentVisible(name) {
      await expect(current).toHaveText(name);
      // toBeVisible alone accepts a link clipped by its scroll container.
      await expect
        .poll(async () => {
          const outer = await rail.boundingBox();
          const link = await current.boundingBox();
          return (
            !!outer &&
            !!link &&
            link.x >= outer.x - 1 &&
            link.x + link.width <= outer.x + outer.width + 1
          );
        })
        .toBe(true);
    }
    for (const [route, name] of [
      ['status', 'Status'],
      ['contact', 'Start a project'],
    ]) {
      await page.goto(`${base}/${route}/`);
      await expectCurrentVisible(name);
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      await expect(current).not.toBeFocused();
      await page.reload();
      await expectCurrentVisible(name);
    }
    // Use the footer so Playwright does not reveal the header link for us.
    await page
      .getByRole('navigation', { name: 'Footer navigation' })
      .getByRole('link', { name: 'About Me', exact: true })
      .click();
    await expect(page).toHaveURL(/\/about\/?$/);
    await expectCurrentVisible('About Me');
    await page.goBack();
    await expect(page).toHaveURL(/\/contact\/?$/);
    await expectCurrentVisible('Start a project');
    await page.setViewportSize({ width: 1280, height: 852 });
    await page.setViewportSize({ width, height: 852 });
    await expectCurrentVisible('Start a project');
  });
}

test('Status help opens the problem report form, which sends a report', async ({
  page,
}) => {
  const submissions = [];
  await page.route('https://challenges.cloudflare.com/**', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `window.turnstile={render(el){const i=document.createElement('input');i.type='hidden';i.name='website';i.value='mock-token';el.appendChild(i);return 'mock-widget'},remove(){},reset(){}};window.alienxTurnstileLoad();`,
    }),
  );
  await page.route('**/api/inquiry', (route) => {
    submissions.push(route.request().postDataJSON());
    return submissions.length === 1
      ? route.fulfill({ status: 502, json: { error: 'Mock unavailable' } })
      : route.fulfill({ json: { ok: true } });
  });
  await page.goto(base + '/status/');
  await page
    .locator('main')
    .getByRole('link', { name: 'Report a problem' })
    .click();
  await expect(page).toHaveURL(/\/status\/report\/?$/);
  await expect(page.locator('h1')).toHaveText('What went wrong?');
  const send = page.getByRole('button', { name: 'Send the report' });
  await expect(page.locator('[name=website]')).toHaveValue('mock-token');
  await send.click();
  await expect(page.getByLabel('What happened?')).toBeFocused();
  await expect(page.locator('[data-error=email]')).not.toBeEmpty();
  expect(submissions).toEqual([]);
  await page.getByLabel('What happened?').fill('The menu did not open.');
  await page.getByLabel('Which page were you on?').fill('Home');
  await page.getByLabel('Your name').fill('Test Person');
  await page.getByLabel('Your email').fill('test@example.test');
  await send.click();
  await expect(page.locator('#form-status')).toHaveText('Mock unavailable');
  await expect(page.getByLabel('What happened?')).toHaveValue(
    'The menu did not open.',
  );
  await send.click();
  await expect(page).toHaveURL(/\/status\/report\/sent\/?$/);
  await expect(page.locator('h1')).toHaveText('Thank you, Test!');
  expect(submissions[1]).toEqual({
    kind: 'report',
    name: 'Test Person',
    email: 'test@example.test',
    page: 'Home',
    device: '',
    message: 'The menu did not open.',
    faxNumber: '',
    website: 'mock-token',
  });
});

for (const [route, name] of [
  ['/contact/', 'Start a project'],
  ['/status/report/', 'Report a problem'],
])
  test(`${route} starts when its engines arrive last after a click`, async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('https://challenges.cloudflare.com/**', (request) =>
      request.fulfill({
        contentType: 'application/javascript',
        body: `window.turnstile={render(el){el.dataset.rendered='true';return 'mock-widget'},remove(){},reset(){}};window.alienxTurnstileLoad();`,
      }),
    );
    await page.route(
      /\/(?:form-client|confirmation|turnstile)-engine\.js$/,
      async (request) => {
        await new Promise((resolve) => setTimeout(resolve, 300));
        await request.continue();
      },
    );
    await page.goto(base + '/privacy/');
    await page.getByRole('link', { name, exact: true }).first().click();
    await expect(page.locator('form[method=post]')).toHaveAttribute(
      'data-bound',
      'true',
    );
    await expect(page.locator('#alienx-turnstile')).toHaveAttribute(
      'data-rendered',
      'true',
    );
    expect(errors).toEqual([]);
  });

test('The report form cannot be sent before its script is ready', async ({
  page,
}) => {
  let release;
  const held = new Promise((resolve) => (release = resolve));
  await page.route('**/report-form.js', async (route) => {
    await held;
    await route.continue();
  });
  await page.goto(base + '/status/report/', { waitUntil: 'commit' });
  const send = page.getByRole('button', { name: 'Send the report' });
  await expect(send).toBeDisabled();
  release();
  await expect(send).toBeEnabled();
});

test('Uptime history shows recorded days, misses and gaps honestly', async ({
  page,
}) => {
  let reply = {
    json: {
      today: '2027-01-02',
      lastCheckAt: Date.parse('2027-01-02T18:00:00Z'),
      days: [
        { day: '2026-12-31', checks: 288, answered: 288 },
        { day: '2027-01-01', checks: 288, answered: 286 },
        { day: '2027-01-02', checks: 144, answered: 144 },
      ],
    },
  };
  await page.route('**/api/uptime', (route) => route.fulfill(reply));
  await page.goto(base + '/status/');
  const history = page.locator('.history');
  await expect(history.locator('[data-uptime-percent]')).toHaveText('99.72%');
  await expect(history.locator('[data-uptime-summary]')).toHaveText(
    'Missed checks: January 1 (2 of 288).',
  );
  await expect(history.locator('[data-uptime-checks]')).toHaveText('720');
  await expect(history.locator('i')).toHaveCount(90);
  await expect(history.locator('[data-day=unchecked]')).toHaveCount(87);
  await expect(history.locator('i').last()).toHaveAttribute(
    'title',
    'January 2: 144 of 144 checks answered',
  );
  reply = { status: 503, json: { error: 'unavailable' } };
  await page.reload();
  await expect(history.locator('[data-uptime-summary]')).toContainText(
    'couldn’t be loaded',
  );
  await expect(history.locator('[data-uptime-percent]')).toHaveText('—');
  await expect(history.locator('[data-day]')).toHaveCount(0);
});
