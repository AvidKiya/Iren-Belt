/**
 * Browser smoke test for the Iren Belt storefront.
 *
 * It loads the running preview in a real Chromium instance and verifies the
 * Persian typography, the responsive layout and the accessibility basics that
 * a static analysis cannot see.
 *
 * Usage:  node scripts/browser-check.mjs [baseUrl]
 */
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const baseUrl = process.argv[2] || 'http://127.0.0.1:4173/';
const shotDir = join(root, '.cache', 'screenshots');
mkdirSync(shotDir, { recursive: true });

/**
 * The browser dependencies live in .cache/browser so the repository stays
 * clean. They are installed on the first run.
 */
const cache = join(root, '.cache', 'browser');
if (!existsSync(join(cache, 'node_modules', 'playwright-core'))) {
  console.log('Installing the browser dependencies…');
  mkdirSync(cache, { recursive: true });
  execFileSync('npm', ['install', '--prefix', cache, '--no-audit', '--no-fund', 'playwright-core', '@sparticuz/chromium'], { stdio: 'inherit' });
}
const cacheRequire = createRequire(join(cache, 'package.json'));
const { chromium } = cacheRequire('playwright-core');

/** A headless Chromium binary that works without a desktop environment. */
async function resolveChromium() {
  if (process.env.IREN_CHROMIUM_PATH) return process.env.IREN_CHROMIUM_PATH;
  const sparticuz = cacheRequire('@sparticuz/chromium');
  const chromiumModule = sparticuz.default || sparticuz;
  // executablePath() reuses /tmp/chromium when it exists, so a truncated file
  // from an interrupted run has to be discarded first.
  const cached = join(tmpdir(), 'chromium');
  if (existsSync(cached) && statSync(cached).size === 0) rmSync(cached, { force: true });
  const executablePath = await chromiumModule.executablePath();
  // Amazon Linux 2023 ships its own libraries; elsewhere the packaged set is
  // needed for libnspr4 and friends.
  const libDir = join('/tmp', 'al2023', 'lib');
  if (!existsSync(libDir) && typeof sparticuz.inflate === 'function') {
    const binDir = join(cache, 'node_modules', '@sparticuz', 'chromium', 'bin');
    await sparticuz.inflate(join(binDir, 'al2023.tar.br'));
  }
  if (existsSync(libDir)) {
    process.env.LD_LIBRARY_PATH = [libDir, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
  return executablePath;
}

const failures = [];
let passes = 0;
function check(label, condition, detail = '') {
  if (condition) {
    passes += 1;
    console.log(`  \x1b[32m✓\x1b[0m ${label}`);
  } else {
    failures.push(`${label}${detail ? ` — ${detail}` : ''}`);
    console.log(`  \x1b[31m✗\x1b[0m ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

const launchOptions = {
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
};
// Allow an explicit Chromium binary (useful in restricted sandboxes).
launchOptions.executablePath = await resolveChromium();
const browser = await chromium.launch(launchOptions);
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
const page = await context.newPage();

const consoleErrors = [];
const failedRequests = [];
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text());
});
page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`));
page.on('requestfailed', (request) => failedRequests.push(`${request.url()} (${request.failure()?.errorText})`));
page.on('response', (response) => {
  if (response.status() >= 400) failedRequests.push(`${response.url()} (HTTP ${response.status()})`);
});

console.log(`\n\x1b[1mBrowser check — ${baseUrl}\x1b[0m`);

await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 45000 });
await page.waitForTimeout(700);

console.log('\n\x1b[1mTypography\x1b[0m');
{
  const fontData = await page.evaluate(async () => {
    await document.fonts.ready;
    const heading = document.querySelector('.nx-hero-content h1');
    const body = document.body;
    return {
      headingFont: heading ? getComputedStyle(heading).fontFamily : '',
      bodyFont: getComputedStyle(body).fontFamily,
      loaded: [...document.fonts].map((font) => `${font.family} ${font.status} ${font.weight}`),
      check: document.fonts.check('700 16px Vazirmatn'),
      headingSize: heading ? getComputedStyle(heading).fontSize : '',
      headingTracking: heading ? getComputedStyle(heading).letterSpacing : '',
      bodySize: getComputedStyle(body).fontSize,
    };
  });
  check('Vazirmatn is actually loaded in the browser', fontData.check, JSON.stringify(fontData.loaded));
  check('the heading uses the Vazirmatn stack', /Vazirmatn/i.test(fontData.headingFont), fontData.headingFont);
  check('the body uses the Vazirmatn stack', /Vazirmatn/i.test(fontData.bodyFont), fontData.bodyFont);
  check('the hero heading has no negative letter-spacing', !fontData.headingTracking.startsWith('-'), fontData.headingTracking);
  check('the hero heading is large enough', parseFloat(fontData.headingSize) >= 32, fontData.headingSize);

  // Every visible text node must be at least 12px.
  const tiny = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('body *').forEach((element) => {
      if (!element.textContent?.trim()) return;
      if (element.children.length) return;
      const style = getComputedStyle(element);
      if (style.display === 'none' || style.visibility === 'hidden') return;
      const size = parseFloat(style.fontSize);
      if (size && size < 12) out.push(`${element.tagName}.${element.className || '-'} ${size}px`);
    });
    return out.slice(0, 8);
  });
  check('no rendered text is below 12px', tiny.length === 0, tiny.join('; '));

  const joined = await page.evaluate(() => {
    const heading = document.querySelector('.nx-hero-content h1');
    if (!heading) return 0;
    return heading.textContent.replace(/\s+/g, '').length;
  });
  check('the hero heading renders Persian text', joined > 10, String(joined));
}

console.log('\n\x1b[1mLayout and assets\x1b[0m');
{
  const images = await page.evaluate(() => [...document.images].map((image) => ({
    src: image.currentSrc || image.src,
    complete: image.complete,
    width: image.naturalWidth,
  })));
  const broken = images.filter((image) => !image.complete || image.width === 0);
  check(`every image loads (${images.length} images)`, broken.length === 0, broken.map((image) => image.src).join(', '));

  const webp = await page.evaluate(() => [...document.querySelectorAll('picture source[type="image/webp"]')].length);
  check('WebP sources are offered for the local images', webp > 0, String(webp));

  const horizontal = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check('there is no horizontal overflow on desktop', horizontal <= 1, `${horizontal}px`);

  const heroBox = await page.locator('.nx-hero').boundingBox();
  check('the hero banner has a real height', (heroBox?.height || 0) > 300, `${heroBox?.height}px`);
}

console.log('\n\x1b[1mAccessibility\x1b[0m');
{
  const skip = await page.locator('.nx-skip-link').count();
  check('the skip link exists', skip === 1);
  const mainId = await page.locator('#iren-main').count();
  check('the main landmark exists', mainId === 1);
  const navLabel = await page.locator('nav[aria-label="منوی اصلی"]').count();
  check('the primary navigation is labelled', navLabel === 1);
  const unlabelled = await page.evaluate(() => [...document.querySelectorAll('button, a')].filter((element) => {
    if (element.getAttribute('aria-label') || element.getAttribute('aria-labelledby')) return false;
    if (element.textContent?.trim()) return false;
    if (element.querySelector('img[alt]:not([alt=""])')) return false;
    return true;
  }).length);
  check('every button and link has an accessible name', unlabelled === 0, `${unlabelled} unnamed`);
  const h1 = await page.locator('h1').count();
  check('the page has exactly one h1', h1 === 1, String(h1));
}

console.log('\n\x1b[1mRoutes\x1b[0m');
{
  const routes = [
    ['#/', 'خانه'],
    ['#/shop', 'فروشگاه'],
    ['#/cart', 'سبد'],
    ['#/support', 'پشتیبانی'],
    ['#/login', 'ورود'],
    ['#/register', 'ثبت‌نام'],
    ['#/my-account', 'حساب'],
    ['#/product/classic-brown', 'کمربند'],
  ];
  for (const [route, expected] of routes) {
    await page.goto(`${baseUrl}${route}`, { waitUntil: 'domcontentloaded' });
    // Wait for the expected copy instead of a fixed delay.
    await page.waitForFunction(
      (needle) => document.body.innerText.includes(needle),
      expected,
      { timeout: 8000 },
    ).catch(() => {});
    const state = await page.evaluate(() => ({
      children: document.getElementById('root')?.children.length || 0,
      text: document.body.innerText,
      hash: window.location.hash,
      heading: document.querySelector('h1')?.innerText || '',
      h1Count: document.querySelectorAll('h1').length,
      error: Boolean(document.querySelector('.nx-error-state')),
    }));
    check(`${route} renders content`, state.children > 0 && state.text.includes(expected), `${state.children} nodes · ${state.hash} · ${state.heading}`);
    check(`${route} shows no error state`, !state.error);
    check(`${route} has exactly one h1`, state.h1Count === 1, `${state.h1Count} h1`);
  }

  // A clean link such as "/product/classic-brown" must open the same page.
  await page.goto(`${baseUrl}product/classic-brown`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(900);
  const deepLink = await page.evaluate(() => ({
    hash: window.location.hash,
    heading: document.querySelector('h1')?.innerText || '',
    children: document.getElementById('root')?.children.length || 0,
  }));
  check('a clean deep link opens the product page', deepLink.children > 0 && deepLink.heading.includes('کمربند'), deepLink.hash);

  // A broken lazy chunk must not blank the storefront.
  await page.goto(`${baseUrl}#/support`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(600);
  const headerAlive = await page.locator('.nx-header').count();
  check('the header survives a route change', headerAlive === 1);
}

console.log('\n\x1b[1mResponsive\x1b[0m');
{
  for (const [label, size] of [['mobile', { width: 390, height: 844 }], ['tablet', { width: 820, height: 1180 }]]) {
    await page.setViewportSize(size);
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(`there is no horizontal overflow on ${label}`, overflow <= 1, `${overflow}px`);
    await page.screenshot({ path: join(shotDir, `${label}.png`), fullPage: false });
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(shotDir, 'desktop.png'), fullPage: false });
}

console.log('\n\x1b[1mConsole and network\x1b[0m');
{
  check('no console errors were logged', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  const relevant = failedRequests.filter((entry) => !entry.includes('favicon'));
  check('no request failed', relevant.length === 0, relevant.slice(0, 3).join(' | '));
}

await browser.close();

console.log(`\n${'─'.repeat(60)}`);
writeFileSync(join(shotDir, 'report.json'), JSON.stringify({ passes, failures }, null, 2));
if (failures.length) {
  console.log(`\x1b[31m${failures.length} browser check(s) failed\x1b[0m, ${passes} passed\n`);
  failures.forEach((failure) => console.log(`  • ${failure}`));
  process.exit(1);
}
console.log(`\x1b[32mAll ${passes} browser checks passed\x1b[0m`);
