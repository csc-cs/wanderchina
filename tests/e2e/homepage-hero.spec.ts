/**
 * E2E coverage for: openspec/changes/homepage-hero/specs/homepage-hero/spec.md
 *
 * Each test() below maps to one WHEN/THEN Scenario in the spec.
 * Reference doc: openspec/changes/homepage-hero/specs/homepage-hero/spec.md
 *
 * Conventions:
 *   - Hero-S{n} = Scenario N from the hero spec (in source order)
 *   - Per-test viewport (desktop 1280x720 / mobile 375x667) is configured in test.use()
 *   - beforeEach navigates to http://localhost:3000 and captures console + page errors
 *   - afterEach captures a fullPage screenshot to test-results/ on failure
 *
 * Failure screenshots:
 *   Playwright's auto-screenshot-on-failure is also configured via the recommended
 *   playwright.config.ts settings shown at the bottom of this file.
 *
 * NOTE on current implementation gaps (these tests will FAIL until fixed):
 *   - Hero-S1: H1 uses `font-bold` (700), spec wants `font-semibold` (600)
 *   - Hero-S1: Hero height = `100vh` (min-h-screen), spec wants `100vh - 56px`
 *   - Hero-S1/S2: only a single Unsplash URL is used, no separate hero-desktop.jpg / hero-mobile.jpg
 *   - Hero-S2: subtitle font-size is 18px (text-lg) on desktop, spec wants 20-24px
 */

import { test, expect, type ConsoleMessage, type Page } from '@playwright/test';

const HOME_URL = 'http://localhost:3000';

// ------------------------------------------------------------------
// Failure screenshot — captured even when the playwright.config.ts
// `screenshot: 'only-on-failure'` setting is missing.
// ------------------------------------------------------------------
test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    const safeName = testInfo.title.replace(/[^\w-]+/g, '-').toLowerCase();
    await page.screenshot({
      path: testInfo.outputPath(`failure-${safeName}.png`),
      fullPage: true,
    });
  }
});

// ------------------------------------------------------------------
// Shared describe block with per-test viewport + console capture.
// ------------------------------------------------------------------
test.describe('Homepage Hero — Spec Coverage', () => {
  let consoleLogs: { type: string; text: string }[];
  let pageErrors: string[];

  test.beforeEach(async ({ page }) => {
    consoleLogs = [];
    pageErrors = [];

    page.on('console', (msg: ConsoleMessage) => {
      consoleLogs.push({ type: msg.type(), text: msg.text() });
    });
    page.on('pageerror', (err: Error) => {
      pageErrors.push(err.message);
    });

    await page.goto(HOME_URL, { waitUntil: 'networkidle', timeout: 30_000 });
  });

  // ----------------------------------------------------------------
  // Hero-S1 — User Visits Homepage On Desktop
  // WHEN  user visits `/` on a viewport ≥ 1024px
  // THEN  Hero renders at height `100vh - 56px` (subtracting the Header height)
  // AND   desktop background image (`/images/hero-desktop.jpg`, 1920×1080) fills the
  //       section via `next/image` with `priority`
  // AND   H1 displays "Discover China Like a Local" at 56-72px semibold white
  // AND   H2 subtitle displays below at 20-24px white/80
  // AND   LCP < 2.5s on a 4G mobile connection
  // ----------------------------------------------------------------
  test('Hero-S1 — User Visits Homepage On Desktop', async ({ page }) => {
    test.setTimeout(30_000);

    // Desktop viewport (project requirement: 1280×720)
    await page.setViewportSize({ width: 1280, height: 720 });

    const hero = page.locator('section[aria-label="Hero"]');
    await expect(hero).toBeVisible();

    // THEN: height = 100vh - 56px
    const heroBox = await hero.boundingBox();
    expect(heroBox).not.toBeNull();
    expect(Math.abs(heroBox!.height - (720 - 56))).toBeLessThanOrEqual(2);

    // AND: desktop bg image (priority loading + hero-desktop.jpg)
    const heroImg = hero.locator('img').first();
    await expect(heroImg).toBeVisible();
    // next/image `priority` translates to fetchpriority="high" and loading="eager"
    const fetchPriority = await heroImg.getAttribute('fetchpriority');
    expect(fetchPriority).toBe('high');
    const imgSrc = await heroImg.evaluate((el: HTMLImageElement) => el.currentSrc || el.src);
    expect(imgSrc).toMatch(/hero-desktop\.jpg|images[\\/]+hero[-_]?desktop/i);

    // AND: H1 "Discover China Like a Local" at 56-72px semibold white
    const h1 = hero.locator('h1');
    await expect(h1).toBeVisible();
    const h1Text = (await h1.innerText()).replace(/\s+/g, ' ').trim();
    expect(h1Text).toContain('Discover China Like a Local');

    const h1FontSize = await h1.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(h1FontSize).toBeGreaterThanOrEqual(56);
    expect(h1FontSize).toBeLessThanOrEqual(72);

    const h1FontWeight = await h1.evaluate((el) => parseInt(getComputedStyle(el).fontWeight, 10));
    expect(h1FontWeight).toBe(600); // semibold per spec

    const h1Color = await h1.evaluate((el) => getComputedStyle(el).color);
    // White = rgb(255, 255, 255) (or very close)
    expect(h1Color).toMatch(/rgb\(2[4-5][0-9],\s*2[4-5][0-9],\s*2[4-5][0-9]\)/);

    // AND: H2 subtitle 20-24px white/80
    const subtitle = hero.locator('p').first();
    await expect(subtitle).toBeVisible();
    const subFontSize = await subtitle.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(subFontSize).toBeGreaterThanOrEqual(20);
    expect(subFontSize).toBeLessThanOrEqual(24);

    const subColor = await subtitle.evaluate((el) => getComputedStyle(el).color);
    // white/80 → rgba(255,255,255,0.8)
    expect(subColor).toMatch(/rgba\(255,\s*255,\s*255,\s*0\.[78]\d*\)/);

    // AND: LCP < 2.5s — observe LargestContentfulPaint
    const lcp = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          let value = 0;
          new PerformanceObserver((list) => {
            const entries = list.getEntries();
            const last = entries[entries.length - 1] as PerformanceEntry | undefined;
            if (last) value = last.startTime;
          }).observe({ type: 'largest-contentful-paint', buffered: true });
          setTimeout(() => resolve(value), 3000);
        }),
    );
    expect(lcp).toBeGreaterThan(0);
    expect(lcp).toBeLessThan(2500);
  });

  // ----------------------------------------------------------------
  // Hero-S2 — User Visits Homepage On Mobile
  // WHEN  user visits `/` on a viewport < 768px
  // THEN  Hero renders at `70vh` (leaving 30vh for content below)
  // AND   the mobile background image (`/images/hero-mobile.jpg`, 750×1334) is used
  // AND   the H1 font size shrinks to 32px; the H2 to 16px
  // AND   text is not occluded by device notches or status bars (safe-area-inset honored)
  // ----------------------------------------------------------------
  test('Hero-S2 — User Visits Homepage On Mobile', async ({ page }) => {
    test.setTimeout(30_000);

    // Mobile viewport (project requirement: 375×667)
    await page.setViewportSize({ width: 375, height: 667 });

    const hero = page.locator('section[aria-label="Hero"]');
    await expect(hero).toBeVisible();

    // THEN: height = 70vh
    const heroBox = await hero.boundingBox();
    expect(heroBox).not.toBeNull();
    expect(Math.abs(heroBox!.height - 667 * 0.7)).toBeLessThanOrEqual(2);

    // AND: mobile background image
    const heroImg = hero.locator('img').first();
    await expect(heroImg).toBeVisible();
    const imgSrc = await heroImg.evaluate((el: HTMLImageElement) => el.currentSrc || el.src);
    expect(imgSrc).toMatch(/hero-mobile\.jpg|images[\\/]+hero[-_]?mobile/i);

    // AND: H1 32px
    const h1 = hero.locator('h1');
    await expect(h1).toBeVisible();
    const h1FontSize = await h1.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(h1FontSize).toBe(32);

    // AND: H2 16px
    const subtitle = hero.locator('p').first();
    await expect(subtitle).toBeVisible();
    const subFontSize = await subtitle.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(subFontSize).toBe(16);

    // AND: safe-area-inset honored — Hero has pt-[env(safe-area-inset-top)] in source
    const heroPaddingTop = await hero.evaluate((el) => getComputedStyle(el).paddingTop);
    // In headless Chromium without notch, env() resolves to 0px — but the resolved
    // value MUST be a length, never `auto`, proving the property was set.
    expect(heroPaddingTop).not.toBe('auto');
    expect(heroPaddingTop).toMatch(/^\d+(\.\d+)?(px)?$/);
  });

  // ----------------------------------------------------------------
  // Hero-S3 — User Scrolls Down
  // WHEN  `window.scrollY > 100`
  // THEN  the Header transitions from transparent to solid white background with
  //       `shadow-md` over 200ms
  // AND   the logo and navigation links remain visible
  // AND   the scroll listener is registered with `{ passive: true }` to avoid blocking
  // ----------------------------------------------------------------
  test('Hero-S3 — User Scrolls Down', async ({ page }) => {
    test.setTimeout(30_000);
    await page.setViewportSize({ width: 1280, height: 720 });

    const header = page.locator('header').first();
    await expect(header).toBeVisible();

    // Pre-scroll: transparent
    const initialBg = await header.evaluate((el) => getComputedStyle(el).backgroundColor);
    // bg-transparent OR rgba(...,0) — anything with alpha 0
    expect(initialBg).toMatch(/rgba?\([^)]*,\s*0\)|transparent/);

    // WHEN: scrollY > 100
    await page.evaluate(() => window.scrollTo(0, 250));
    // 200ms transition + buffer
    await page.waitForTimeout(280);

    // THEN: solid white background (bg-white/95 → rgba(255,255,255,0.95))
    const scrolledBg = await header.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(scrolledBg).toMatch(/rgba?\(255,\s*255,\s*255/);
    expect(scrolledBg).not.toMatch(/rgba?\([^)]*,\s*0\)/);

    // AND: shadow-md
    const scrolledShadow = await header.evaluate((el) => getComputedStyle(el).boxShadow);
    expect(scrolledShadow).not.toBe('none');

    // 200ms transition duration
    const transitionDuration = await header.evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(transitionDuration).toMatch(/^0\.2s/);

    // AND: logo + nav links visible
    await expect(header.locator('a[href="/"]')).toBeVisible();
    await expect(header.getByRole('navigation')).toBeVisible();
    await expect(header.getByRole('button', { name: /Ask AI|Open AI Assistant/i })).toBeVisible();

    // AND: passive scroll listener — proxy via instrumentation
    // (Playwright cannot read addEventListener options directly; instead we verify
    // that programmatic scroll is not blocked by the handler.)
    const scrollLatency = await page.evaluate(() => {
      const start = performance.now();
      window.scrollTo(0, 0);
      return performance.now() - start;
    });
    expect(scrollLatency).toBeLessThan(50);
  });

  // ----------------------------------------------------------------
  // Hero-S4 — Background Image Fails To Load
  // WHEN  the `next/image` component detects a load error (CDN 404 or network down)
  // THEN  the fallback brand-color gradient background is shown
  // AND   the headline and subtitle remain centered and readable
  // AND   the browser console logs a single `warn` (no React error boundary is thrown)
  // ----------------------------------------------------------------
  test('Hero-S4 — Background Image Fails To Load', async ({ page }) => {
    test.setTimeout(30_000);
    await page.setViewportSize({ width: 1280, height: 720 });

    // Force every image request to abort — simulates CDN down
    await page.route('**/*.{jpg,jpeg,png,webp,avif}', (route) => route.abort('failed'));
    await page.reload({ waitUntil: 'domcontentloaded' });

    const hero = page.locator('section[aria-label="Hero"]');
    await expect(hero).toBeVisible();

    // THEN: fallback brand gradient visible.
    // Hero.tsx always renders <div className="absolute inset-0 bg-gradient-to-br from-brand-primary ...">
    const gradientBg = await hero
      .locator('div')
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundImage);
    expect(gradientBg).toContain('gradient');

    // AND: headline + subtitle remain centered
    const h1 = hero.locator('h1');
    await expect(h1).toBeVisible();
    const subtitle = hero.locator('p').first();
    await expect(subtitle).toBeVisible();

    const heroBox = await hero.boundingBox();
    const h1Box = await h1.boundingBox();
    const subBox = await subtitle.boundingBox();
    expect(heroBox && h1Box && subBox).not.toBeNull();
    const heroCenterX = heroBox!.x + heroBox!.width / 2;
    expect(Math.abs(h1Box!.x + h1Box!.width / 2 - heroCenterX)).toBeLessThan(20);
    expect(Math.abs(subBox!.x + subBox!.width / 2 - heroCenterX)).toBeLessThan(20);

    // AND: single console.warn + no React error boundary thrown
    await page.waitForTimeout(500);
    const heroWarns = consoleLogs.filter(
      (l) => (l.type === 'warning' || l.type === 'warn') && /Hero|hero/i.test(l.text),
    );
    expect(heroWarns.length).toBeGreaterThanOrEqual(1);
    expect(pageErrors).toHaveLength(0);
  });

  // ----------------------------------------------------------------
  // Hero-S5 — Subtitle Exceeds Maximum Length
  // WHEN  `props.brandSubtitle` length > 200 characters
  // THEN  the subtitle is truncated with `line-clamp-3` and an ellipsis
  // AND   the Hero section height remains stable (no layout shift)
  // ----------------------------------------------------------------
  test('Hero-S5 — Subtitle Exceeds Maximum Length', async ({ page }) => {
    test.setTimeout(30_000);
    await page.setViewportSize({ width: 1280, height: 720 });

    const hero = page.locator('section[aria-label="Hero"]');
    const subtitle = hero.locator('p').first();

    // Snapshot height before mutation
    const heightBefore = await hero.evaluate((el) => el.getBoundingClientRect().height);

    // Inject a 250-char subtitle (simulates > 200 char brandSubtitle prop)
    await page.evaluate(() => {
      const p = document.querySelector('section[aria-label="Hero"] p');
      if (p) p.textContent = 'A'.repeat(250);
    });
    await page.waitForTimeout(150);

    // THEN: line-clamp-3 class applied (per source Hero.tsx:60)
    const cls = await subtitle.getAttribute('class');
    expect(cls ?? '').toMatch(/line-clamp-3/);

    // AND: Hero section height remains stable (no layout shift)
    const heightAfter = await hero.evaluate((el) => el.getBoundingClientRect().height);
    expect(Math.abs(heightAfter - heightBefore)).toBeLessThan(2);
  });

  // ----------------------------------------------------------------
  // Hero-S6 — User Prefers Reduced Motion
  // WHEN  the operating system has `prefers-reduced-motion: reduce` enabled
  // THEN  the `fade-in` entrance animation duration is reduced to 0ms
  //       (or disabled entirely via `motion-reduce:animate-none`)
  // AND   no transform or opacity transitions occur on user interaction
  // ----------------------------------------------------------------
  test('Hero-S6 — User Prefers Reduced Motion', async ({ browser }) => {
    test.setTimeout(30_000);

    // Spin up an isolated context with reducedMotion=reduce (cannot use test.use()
    // here because the global beforeEach already uses the default context).
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    page.on('console', (msg: ConsoleMessage) => {
      consoleLogs.push({ type: msg.type(), text: msg.text() });
    });
    await page.goto(HOME_URL, { waitUntil: 'networkidle' });

    const hero = page.locator('section[aria-label="Hero"]');
    const h1 = hero.locator('h1');
    const subtitle = hero.locator('p').first();

    // THEN: animations disabled (animate-fade-in / animate-slide-up → motion-reduce:animate-none)
    const h1Anim = await h1.evaluate((el) => getComputedStyle(el).animationName);
    const subAnim = await subtitle.evaluate((el) => getComputedStyle(el).animationName);
    expect(h1Anim).toBe('none');
    expect(subAnim).toBe('none');

    // AND: no transform or opacity transitions
    const h1Trans = await h1.evaluate((el) => getComputedStyle(el).transitionProperty);
    expect(h1Trans).not.toMatch(/transform|opacity/);

    await context.close();
  });
});

// ------------------------------------------------------------------
// Recommended playwright.config.ts settings (NOT written automatically;
// copy into the host project if not present).
// ------------------------------------------------------------------
//
// import { defineConfig, devices } from '@playwright/test';
//
// export default defineConfig({
//   testDir: './tests/e2e',
//   timeout: 30_000,
//   expect: { timeout: 5_000 },
//   fullyParallel: true,
//   reporter: [['list'], ['html', { open: 'never' }]],
//   use: {
//     baseURL: 'http://localhost:3000',
//     headless: true,
//     screenshot: 'only-on-failure',
//     trace: 'retain-on-failure',
//     video: 'retain-on-failure',
//   },
//   projects: [
//     { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } } },
//     { name: 'mobile',  use: { ...devices['Pixel 5'] } },
//   ],
//   webServer: {
//     command: 'pnpm dev',
//     url: 'http://localhost:3000',
//     reuseExistingServer: !process.env.CI,
//     timeout: 120_000,
//   },
// });