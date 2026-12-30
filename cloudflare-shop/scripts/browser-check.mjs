/**
 * Browser checks for the Cloudflare storefront.
 *
 * The suite drives a real Chromium against a running `wrangler dev` instance
 * and verifies the storefront behaves like a shop: the catalogue loads, the
 * search works, a product can be added to the cart, the checkout is reachable
 * and the admin panel is protected.
 *
 * Usage:  node scripts/browser-check.mjs [baseUrl]
 */
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const baseUrl = process.argv[2] || 'http://127.0.0.1:8787';
const shotDir = join(root, '.cache', 'screenshots');
mkdirSync(shotDir, { recursive: true });

/* --------------------------------------------------- browser dependencies */

const cache = join(root, '.cache', 'browser');
if (!existsSync(join(cache, 'node_modules', 'playwright-core'))) {
  console.log('Installing the browser dependencies…');
  mkdirSync(cache, { recursive: true });
  execFileSync(
    'npm',
    ['install', '--prefix', cache, '--no-audit', '--no-fund', 'playwright-core', '@sparticuz/chromium'],
    { stdio: 'inherit' },
  );
}
const cacheRequire = createRequire(join(cache, 'package.json'));
const { chromium } = cacheRequire('playwright-core');

async function resolveChromium() {
  if (process.env.IREN_CHROMIUM_PATH) return process.env.IREN_CHROMIUM_PATH;
  const sparticuz = cacheRequire('@sparticuz/chromium');
  const chromiumModule = sparticuz.default || sparticuz;
  const cached = join(tmpdir(), 'chromium');
  if (existsSync(cached) && statSync(cached).size === 0) rmSync(cached, { force: true });
  const executablePath = await chromiumModule.executablePath();
  const libDir = join(tmpdir(), 'al2023', 'lib');
  if (!existsSync(libDir) && typeof sparticuz.inflate === 'function') {
    const binDir = join(cache, 'node_modules', '@sparticuz', 'chromium', 'bin');
    await sparticuz.inflate(join(binDir, 'al2023.tar.br'));
  }
  if (existsSync(libDir)) {
    process.env.LD_LIBRARY_PATH = [libDir, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
  return executablePath;
}

/* ------------------------------------------------------------------ runner */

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

function group(title) {
  console.log(`\n\x1b[1m${title}\x1b[0m`);
}

const browser = await chromium.launch({
  executablePath: await resolveChromium(),
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
});
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
const page = await context.newPage();

const consoleErrors = [];
const failedRequests = [];
page.on('console', (message) => {
  if (message.type() !== 'error') return;
  // "Failed to load resource" is the browser reporting an HTTP status, not a
  // script error. The suite deliberately triggers a rejected sign-in, so those
  // are reported by the API checks rather than here.
  if (message.text().startsWith('Failed to load resource')) return;
  consoleErrors.push(message.text());
});
page.on('requestfailed', (request) => {
  // An aborted request is the intended cleanup of the search debounce.
  if (request.failure()?.errorText === 'net::ERR_ABORTED') return;
  failedRequests.push(`${request.method()} ${request.url()} — ${request.failure()?.errorText}`);
});

const shot = async (name) => {
  await page.screenshot({ path: join(shotDir, `${name}.png`), fullPage: false });
};

try {
  /* ------------------------------------------------------------- home */
  group('Home page');
  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await page.waitForSelector('.nx-hero', { timeout: 15000 });

  check('the page direction is right-to-left',
    await page.evaluate(() => document.documentElement.dir === 'rtl'));
  check('the store name is visible',
    (await page.locator('.nx-logo-text strong').first().innerText()).includes('ایرن'));
  check('the hero banner renders',
    await page.locator('.nx-hero h2').first().isVisible());
  check('the category tiles render',
    await page.locator('.nx-tile').count() >= 8,
    `${await page.locator('.nx-tile').count()} tiles`);
  check('the product rails render',
    await page.locator('.nx-rail').count() >= 3,
    `${await page.locator('.nx-rail').count()} rails`);
  check('the product cards have images',
    await page.locator('.nx-product-media img').count() >= 12);
  check('the footer is present',
    await page.locator('.nx-footer').isVisible());
  await shot('home');

  /* ---------------------------------------------------------- listing */
  group('Category listing');
  await page.locator('.nx-tile').first().click();
  await page.waitForURL(/\/category\//, { timeout: 15000 });
  await page.waitForSelector('.nx-product', { timeout: 15000 });
  check('the listing shows products',
    await page.locator('.nx-product').count() >= 3,
    `${await page.locator('.nx-product').count()} products`);
  check('the filter panel is present',
    await page.locator('.nx-filters').isVisible());
  check('the sort control is present',
    await page.locator('.nx-sort select').isVisible());

  const before = await page.locator('.nx-product').count();
  await page.locator('.nx-sort select').selectOption('cheapest');
  await page.waitForTimeout(1200);
  const after = await page.locator('.nx-product').count();
  check('changing the sort keeps the grid populated', after > 0 && before > 0);

  const url = page.url();
  check('the sort is reflected in the URL', url.includes('sort=cheapest'), url);
  await shot('listing');

  /* ----------------------------------------------------------- search */
  group('Search');
  await page.locator('.nx-search input').first().fill('کیف');
  await page.waitForTimeout(700);
  const suggestions = await page.locator('.nx-suggest-item').count();
  check('the search suggests products', suggestions > 0, `${suggestions} suggestions`);
  await page.keyboard.press('Enter');
  await page.waitForURL(/\/search\?/, { timeout: 15000 });
  await page.locator('h1', { hasText: 'نتایج' }).waitFor({ timeout: 15000 });
  check('the search results page loads',
    (await page.locator('h1').first().innerText()).includes('نتایج'));

  /* ------------------------------------------------------------- cart */
  group('Cart');
  await page.goto(`${baseUrl}/product/classic-brown-leather-belt`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.nx-buybox', { timeout: 15000 });
  check('the product page shows the title',
    (await page.locator('.nx-product-info h1').innerText()).length > 5);
  check('the product page shows the price',
    (await page.locator('.nx-buybox-price strong').innerText()).length > 3);
  check('the specifications tab is present',
    await page.locator('.nx-tabs-head button').count() >= 3);
  check('the related products are listed',
    await page.locator('.nx-grid .nx-product').count() >= 3);
  await shot('product');

  await page.locator('.nx-buybox .nx-button').first().click();
  await page.waitForTimeout(700);
  check('adding to the cart shows a toast',
    await page.locator('.nx-toast').count() >= 1);

  await page.goto(`${baseUrl}/cart`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.nx-line', { timeout: 15000 });
  check('the cart lists the product',
    await page.locator('.nx-line').count() >= 1);
  check('the cart shows the total',
    (await page.locator('.nx-summary-row.is-total').innerText()).includes('تومان'));

  await page.locator('.nx-qty button').last().click();
  await page.waitForTimeout(400);
  check('the quantity can be increased',
    (await page.locator('.nx-qty span').first().innerText()).trim() !== '۱');
  await shot('cart');

  /* --------------------------------------------------------- checkout */
  group('Checkout');
  await page.goto(`${baseUrl}/auth/login`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.nx-input[type="email"]', { timeout: 15000 });

  // Sign in first; if the account does not exist yet, register it instead.
  await page.locator('.nx-input[type="email"]').fill('shop-test@irenbelt.ir');
  await page.locator('.nx-input[type="password"]').fill('ShopTest1234');
  await page.locator('.nx-auth-card button[type="submit"]').click();
  await page.waitForTimeout(1500);

  if (await page.locator('.nx-form-error').count()) {
    await page.locator('.nx-auth-card button.nx-link').click();
    await page.waitForSelector('.nx-input[autocomplete="name"]', { timeout: 15000 });
    await page.locator('.nx-input[autocomplete="name"]').fill('کاربر آزمایشی');
    await page.locator('.nx-input[type="email"]').fill('shop-test@irenbelt.ir');
    await page.locator('.nx-input[type="password"]').fill('ShopTest1234');
    await page.locator('.nx-auth-card button[type="submit"]').click();
  }
  await page.waitForURL(/account/, { timeout: 15000 });
  check('the session reaches the account page', page.url().includes('/account'), page.url());

  await page.goto(`${baseUrl}/cart`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.nx-summary', { timeout: 15000 });
  await page.locator('.nx-summary .nx-button--gold').click();
  await page.waitForURL(/checkout/, { timeout: 15000 });
  await page.waitForSelector('.nx-panel', { timeout: 15000 });
  check('the checkout form renders',
    await page.locator('.nx-checkout').isVisible());
  check('the payment options are listed',
    await page.locator('.nx-pay-option').count() >= 2);
  check('the summary stays on the checkout page',
    await page.locator('.nx-summary').isVisible());
  await shot('checkout');

  /* ------------------------------------------------------------- auth */
  group('Authentication');
  await page.goto(`${baseUrl}/auth/login`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.nx-auth-card', { timeout: 15000 });
  check('the sign-in form renders',
    await page.locator('.nx-input[type="email"]').isVisible());
  check('the sign-in form has a password field',
    await page.locator('.nx-input[type="password"]').isVisible());
  await shot('auth');

  /* ------------------------------------------------------------ admin */
  group('Admin protection');
  await page.goto(`${baseUrl}/admin`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  const adminPath = new URL(page.url()).pathname;
  check('an anonymous visitor is sent away from the admin panel',
    adminPath !== '/admin', adminPath);

  /* -------------------------------------------------------- responsive */
  group('Responsive');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await page.waitForSelector('.nx-hero', { timeout: 15000 });
  const overflow = await page.evaluate(() =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check('there is no horizontal overflow on mobile', overflow <= 1, `${overflow}px`);
  check('the mobile menu button is visible',
    await page.locator('.nx-burger').isVisible());
  await shot('mobile');

  /* ---------------------------------------------------------- console */
  group('Console and network');
  check('no console errors were logged', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  check('no request failed', failedRequests.length === 0, failedRequests.slice(0, 3).join(' | '));
} finally {
  await browser.close();
}

console.log('\n────────────────────────────────────────────────────────────');
if (failures.length) {
  console.log(`\x1b[31m${failures.length} check(s) failed\x1b[0m, ${passes} passed`);
  failures.forEach((failure) => console.log(`  • ${failure}`));
  process.exitCode = 1;
} else {
  console.log(`\x1b[32mAll ${passes} browser checks passed\x1b[0m`);
}
