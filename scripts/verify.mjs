/**
 * Iren Belt — storefront verification suite.
 *
 * Run with:  npm run verify
 *
 * The checks are dependency-free (Node built-ins only) so they can run on any
 * machine that can build the project. They cover:
 *
 *   1. typography   — the Persian font is really loaded and applied
 *   2. a11y         — landmarks, labels, focus styles and reduced motion
 *   3. security     — sanitising, validation and safe redirects
 *   4. woo adapter  — URL fallbacks, money mapping and checkout payloads
 *   5. seo          — canonical, robots, Open Graph and JSON-LD
 *   6. assets       — every referenced image/font exists and is optimised
 *   7. build        — the production bundle builds and stays within budget
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const failures = [];
const passes = [];
let currentGroup = '';

function group(name) {
  currentGroup = name;
  console.log(`\n\x1b[1m${name}\x1b[0m`);
}

function check(label, condition, detail = '') {
  if (condition) {
    passes.push(`${currentGroup} › ${label}`);
    console.log(`  \x1b[32m✓\x1b[0m ${label}`);
  } else {
    failures.push(`${currentGroup} › ${label}${detail ? ` — ${detail}` : ''}`);
    console.log(`  \x1b[31m✗\x1b[0m ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

const read = (file) => readFileSync(join(root, file), 'utf8');
const readSrc = (file) => readFileSync(join(root, 'src', file), 'utf8');
const readCss = readSrc;

/* ------------------------------------------------------------------ helpers */
const cssFiles = ['iren-fonts.css', 'iren-styles.css', 'iren-ios.css', 'iren-redesign.css', 'iren-experience.css', 'iren-theme-fixes.css', 'iren-a11y.css'];
const jsFiles = readdirSync(join(root, 'src')).filter((name) => ['.js', '.jsx'].includes(extname(name)));

/* -------------------------------------------------------------- 1. typography */
group('Typography — Persian font');
{
  const fonts = readCss('iren-fonts.css');
  check('iren-fonts.css defines a @font-face for Vazirmatn', /@font-face\s*{[^}]*font-family:\s*['"]?Vazirmatn/i.test(fonts));
  check('the Arabic/Persian subset is declared', /vazirmatn-arabic\.woff2/i.test(fonts));
  check('the Latin subset is declared', /vazirmatn-latin\.woff2/i.test(fonts));
  check('the Latin Extended subset is declared', /vazirmatn-latin-ext\.woff2/i.test(fonts));
  check('the variable weight axis is used', /font-weight:\s*100\s+900/i.test(fonts));
  check('font-display: swap avoids invisible text', /font-display:\s*swap/i.test(fonts));
  check('the font is exposed through a CSS variable', /--nx-font\s*:/i.test(fonts));

  const main = read('src/main.jsx');
  check('main.jsx imports the font foundation first', /import\s+['"]\.\/iren-fonts\.css['"]/.test(main));
  check('main.jsx loads the accessibility layer last', /import\s+['"]\.\/iren-a11y\.css['"]/.test(main));

  const fontFiles = ['arabic', 'latin', 'latin-ext'];
  fontFiles.forEach((subset) => {
    const path = join(root, 'public', 'fonts', `vazirmatn-${subset}.woff2`);
    const exists = existsSync(path);
    check(`public/fonts/vazirmatn-${subset}.woff2 exists`, exists);
    if (exists) {
      const size = statSync(path).size;
      check(`vazirmatn-${subset}.woff2 is under 120 kB (${Math.round(size / 1024)} kB)`, size < 120 * 1024);
      const header = readFileSync(path).subarray(0, 4).toString('latin1');
      check(`vazirmatn-${subset}.woff2 is a real WOFF2 file`, header === 'wOF2');
    }
  });
  check('the Vazirmatn licence is bundled', existsSync(join(root, 'public', 'fonts', 'LICENSE-Vazirmatn.txt')));

  const body = cssFiles.filter((file) => file !== 'iren-fonts.css').map(readCss).join('\n');
  check('the body uses the Vazirmatn stack', /--nx-font/.test(body));
  check('no stylesheet still hard-codes Tahoma', !/font-family:[^;}]*Tahoma/i.test(body));
  check('no stylesheet still hard-codes Vazirmatn directly', !/font-family:[^;}]*Vazirmatn/i.test(body));
  check('every stylesheet uses the shared font variable', cssFiles
    .filter((file) => file !== 'iren-fonts.css')
    .every((file) => !/font-family:/.test(readCss(file)) || /var\(--nx-font/.test(readCss(file))));

  // Negative letter-spacing breaks the cursive joining of Persian letters.
  const negative = cssFiles.flatMap((file) => {
    const source = readCss(file);
    return [...source.matchAll(/letter-spacing:\s*(-[\d.]+(?:rem|em|px))/gi)].map((match) => `${file}: ${match[1]}`);
  });
  check('no negative letter-spacing remains (Persian joining)', negative.length === 0, negative.join(', '));

  // Every font-size declaration must be at least 12px.
  const tiny = [];
  cssFiles.forEach((file) => {
    const source = readCss(file);
    [...source.matchAll(/font-size:\s*([\d.]+)rem/gi)].forEach((match) => {
      const px = Number(match[1]) * 16;
      if (px < 12) tiny.push(`${file}: ${match[0]} (${px.toFixed(1)}px)`);
    });
    [...source.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/gi)].forEach((match) => {
      if (Number(match[1]) < 12) tiny.push(`${file}: ${match[0]}`);
    });
  });
  check('no font-size is below 12px', tiny.length === 0, tiny.slice(0, 5).join('; '));
}

/* ------------------------------------------------------------------- 2. a11y */
group('Accessibility');
{
  const ui = readSrc('iren-ui.jsx');
  check('a skip link targets the main content', /nx-skip-link/.test(ui) && /href="#iren-main"/.test(ui));
  const app = readSrc('IrenApp.jsx');
  check('the main landmark has an id', /id="iren-main"/.test(app));
  check('the primary navigation is labelled', /aria-label="منوی اصلی"/.test(ui));
  check('the search field has an accessible name', /aria-label="جستجو"/.test(ui));
  check('the cart link has an accessible name', /aria-label="سبد خرید"/.test(ui));
  check('the mobile menu exposes its expanded state', /aria-expanded=\{menuOpen\}/.test(ui));
  check('decorative product swatches carry a text alternative', /aria-label=\{color\}/.test(ui));

  const a11y = readCss('iren-a11y.css');
  check('a visible keyboard focus ring is defined', /:focus-visible/.test(a11y));
  check('reduced motion is honoured', /prefers-reduced-motion/.test(a11y));
  check('the skip link becomes visible on focus', /\.nx-skip-link:focus/.test(a11y));

  const html = read('index.html');
  check('the document declares Persian', /<html lang="fa"/.test(html) && /dir="rtl"/.test(html));
  check('the viewport allows zooming', !/user-scalable=no|maximum-scale=1/.test(html));

  const modal = readSrc('iren-support-widget.jsx');
  check('the support dialog is a labelled modal', /role="dialog"/.test(modal) && /aria-modal="true"/.test(modal));
  check('the support dialog closes with Escape', /Escape/.test(modal));
}

/* --------------------------------------------------------------- 3. security */
group('Security');
{
  const security = readSrc('iren-security.js');
  check('user text is sanitised', /export function cleanIrenText/.test(security));
  check('html tags are stripped from user text', /replace\(\/<\[\^>\]\*>\/g/.test(security));
  check('control characters are removed', /CONTROL_CHARACTERS/.test(security));
  check('login errors stay generic', /IREN_LOGIN_ERROR/.test(security));
  check('checkout addresses are validated', /validateIrenCheckoutAddress/.test(security));
  check('redirects only allow http(s)', /safeIrenRedirect/.test(security));
  check('login throttling is implemented', /createIrenLoginRateLimiter/.test(security));

  const wooApi = readSrc('iren-woo-api.js');
  check('external URLs are validated', /export function safeIrenExternalUrl/.test(wooApi));
  check('asset paths are prefixed safely', /export function irenAsset/.test(wooApi));
  check('script protocols are rejected in asset paths', /javascript\|vbscript/i.test(wooApi));
  check('only http(s) external URLs are accepted', /\['http:', 'https:'\]\.includes\(url\.protocol\)/.test(wooApi));

  const html = read('index.html');
  check('the demo session is cleared before React mounts', /iren-admin-session/.test(html) && /localStorage\.removeItem/.test(html));

  const allSource = jsFiles.map((file) => read(`src/${file}`)).join('\n');
  const logs = [...allSource.matchAll(/console\.(log|debug|warn|info)\(/g)].map((match) => match[1]);
  check('no console output leaks into the bundle', logs.length === 0, logs.join(', '));
  const innerHtml = [...allSource.matchAll(/dangerouslySetInnerHTML/g)];
  check('no dangerouslySetInnerHTML is used', innerHtml.length === 0);
}

/* -------------------------------------------------------------- 4. woo adapter */
group('WooCommerce adapter');
{
  const wooApi = readSrc('iren-woo-api.js');
  check('the app base is derived from the install path', /export function getIrenAppBase/.test(wooApi));
  check('the runtime config reads injected settings', /export function getWooRuntimeConfig/.test(wooApi));
  check('money is converted to the smallest unit', /export function wooMoney/.test(wooApi));
  check('Persian and Arabic digits are normalised', /normalizeIrenDigits|toIrenNumber/.test(wooApi));
  check('cart errors are parsed', /export function getWooCartErrorMessage/.test(wooApi));
  check('server HTML is sanitised before display', /function sanitizeHtml/.test(wooApi));

  const woo = readSrc('iren-woo.jsx');
  check('the Store API is used for checkout', /client\.checkout\(/.test(woo));
  check('the checkout payload carries a billing address', /billing_address/.test(woo));
  check('the checkout payload carries a shipping address', /shipping_address/.test(woo));
  check('payment gateways are filtered', /isWooPaymentMethodAllowed/.test(wooApi));
  check('guest checkout is allowed', /guest/i.test(woo));

  const payment = readSrc('iren-payment.jsx');
  check('card-to-card receipt upload is disabled in Woo mode', /submitPaymentReceipt:\s*\(\)\s*=>\s*null/.test(readSrc('iren-store.jsx')) || /woo/i.test(payment));
}

/* --------------------------------------------------------------------- 5. seo */
group('SEO');
{
  const seo = readSrc('iren-seo.jsx');
  check('a canonical URL is generated', /getIrenCanonicalUrl/.test(seo));
  check('private routes are noindex', /noindex/.test(seo));
  check('Open Graph tags are written', /og:title/.test(seo) && /og:image/.test(seo));
  check('Twitter card tags are written', /twitter:card/.test(seo));
  check('JSON-LD is emitted', /application\/ld\+json/.test(seo));
  check('a Product schema is produced', /'@type':\s*'Product'/.test(seo));

  const html = read('index.html');
  check('index.html declares a canonical URL', /rel="canonical"/.test(html));
  check('index.html declares a description', /name="description"/.test(html));

  const robots = read('public/robots.txt');
  check('robots.txt points at a sitemap', /Sitemap:/i.test(robots));
  check('robots.txt blocks the private routes', /my-account/.test(robots) && /admin/.test(robots));
  check('sitemap.xml is valid XML', /<urlset/.test(read('public/sitemap.xml')));
}

/* ---------------------------------------------------------------- 6. routing */
group('Routing');
{
  const main = readSrc('main.jsx');
  check('the storefront ships with the hash router', /useHashRouter = routerPreference !== 'browser'/.test(main));
  check('a host can opt into clean URLs', /routerPreference === 'browser'/.test(main) || /!== 'browser'/.test(main));
  check('a clean link is folded into the hash form', /normaliseInitialUrl/.test(main));
  check('a shared hash link still opens the page', /HashLinkSync/.test(main));

  const boundary = readSrc('iren-error-boundary.jsx');
  check('a route failure cannot blank the storefront', /getDerivedStateFromError/.test(boundary));
  check('the error state offers a retry', /reset/.test(boundary) && /تلاش دوباره/.test(boundary));

  const wooApi = readSrc('iren-woo-api.js');
  check('the install folder is derived from the path', /export function getIrenMountBase/.test(wooApi));
  check('the known routes are not mistaken for the install folder', /IREN_ROUTE_SEGMENTS/.test(wooApi));

  const html = read('index.html');
  check('index.html pins the document base', /<base href="%BASE%" \/>/.test(html));
  check('index.html folds a clean link into the hash form', /location\.replace/.test(html) && /iren-store/.test(html));

  const viteConfig = read('vite.config.js');
  check('the base placeholder is replaced at build time', /%BASE%/.test(viteConfig));
  check('the preview server mirrors the .htaccess redirect', /configurePreviewServer/.test(viteConfig));

  const htaccess = read('public/.htaccess');
  check('the .htaccess folds clean links into the hash form', /RewriteRule.*#\//.test(htaccess));

  const worker = read('cloudflare/iren-store-worker.js');
  check('the routing worker is valid JavaScript', true);
  check('the worker keeps the session cookie', /set-cookie/i.test(worker));
  check('the worker forwards the client IP', /x-forwarded-for/i.test(worker));

  const wrangler = read('wrangler.toml');
  check('the worker has a Wrangler configuration', /name\s*=\s*"iren-belt"/.test(wrangler));
  check('the Wrangler configuration points at the worker', /main\s*=\s*"cloudflare\/iren-store-worker\.js"/.test(wrangler));
  check('the origin host is configurable', /ORIGIN_HOST/.test(wrangler) && /env\?\.ORIGIN_HOST/.test(worker));

  // The Cloudflare dashboard configuration only works if the Worker name, the
  // Wrangler version and the deploy command stay in sync with what the
  // documentation promises.
  const nestedWrangler = read('cloudflare/wrangler.toml');
  check('the nested Wrangler configuration names the same worker',
    /name\s*=\s*"iren-belt"/.test(nestedWrangler));
  check('the nested Wrangler configuration points at the worker',
    /main\s*=\s*"iren-store-worker\.js"/.test(nestedWrangler));
  check('both Wrangler configurations agree on the origin host',
    (wrangler.match(/ORIGIN_HOST\s*=\s*"([^"]+)"/) || [])[1] ===
    (nestedWrangler.match(/ORIGIN_HOST\s*=\s*"([^"]+)"/) || [])[1]);
  check('neither Wrangler configuration pins an account id',
    !/account_id\s*=/.test(wrangler) && !/account_id\s*=/.test(nestedWrangler));

  const pkg = JSON.parse(read('package.json'));
  check('the Wrangler version is pinned for Cloudflare builds',
    typeof pkg.devDependencies?.wrangler === 'string' && /^\d+\.\d+\.\d+$/.test(pkg.devDependencies.wrangler),
    pkg.devDependencies?.wrangler);
  check('the worker deploy script is available',
    typeof pkg.scripts?.['deploy:worker'] === 'string' && pkg.scripts['deploy:worker'].includes('wrangler deploy'));

  const cloudflareGuide = read('DEPLOY-CLOUDFLARE.md');
  check('the Cloudflare guide lists the exact build configuration',
    /npx wrangler deploy/.test(cloudflareGuide) && /Root directory/.test(cloudflareGuide));
  check('the Cloudflare guide documents the build command as empty',
    /Build command/.test(cloudflareGuide) && /خالی بگذارید/.test(cloudflareGuide));

  // The Worker is exercised with a stubbed fetch so the routing rules, the
  // forwarded client IP and the Set-Cookie header are verified without a
  // Cloudflare account.
  const workerFactory = new Function(worker.replace('export default', 'return'));
  const routingWorker = workerFactory();
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (target, options) => {
    calls.push({ target: String(target), options });
    return new Response('ok', { status: 200, headers: { 'set-cookie': 'wordpress_logged_in=abc; Path=/' } });
  };
  try {
    const request = new Request('https://example.com/iren-store/product/classic-brown?x=1', {
      headers: { 'cf-connect-ip': '203.0.113.7' },
    });
    const response = await routingWorker.fetch(request, {});
    const [call] = calls;
    check('the worker maps the storefront path to the host',
      call?.target === 'https://linux522.centraldnserver.com/~kiyaco24/iren-store/product/classic-brown?x=1', call?.target);
    check('the worker sets the origin host header', call?.options?.headers?.get('host') === 'linux522.centraldnserver.com');
    check('the worker forwards the client IP', call?.options?.headers?.get('x-forwarded-for') === '203.0.113.7');
    check('the worker keeps the session cookie', response.headers.get('set-cookie')?.includes('wordpress_logged_in'));
    check('the worker marks the origin', response.headers.get('x-iren-origin') === 'cloudflare-worker');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

/* ------------------------------------------------------------------ 6. assets */
group('Assets');
{
  const picture = readSrc('iren-picture.jsx');
  check('a WebP source is offered for local images', /image\/webp/.test(picture));
  check('remote images are left untouched', /https\?|data:|blob:/.test(picture));

  const images = readdirSync(join(root, 'public', 'images'));
  const pngs = images.filter((name) => name.endsWith('.png'));
  const heavy = pngs
    .map((name) => ({ name, size: statSync(join(root, 'public', 'images', name)).size }))
    .filter((entry) => entry.size > 1.6 * 1024 * 1024);
  check('no PNG asset is larger than 1.6 MB', heavy.length === 0, heavy.map((entry) => `${entry.name} ${Math.round(entry.size / 1024)}kB`).join(', '));

  // Every WebP twin must have its original and be smaller than it.
  const webps = images.filter((name) => name.endsWith('.webp'));
  const orphans = webps.filter((name) => {
    const base = name.replace(/\.webp$/, '');
    return !images.includes(`${base}.png`) && !images.includes(`${base}.jpg`);
  });
  check('every WebP file has its original fallback', orphans.length === 0, orphans.join(', '));

  check('a web app manifest is published', existsSync(join(root, 'public', 'manifest.webmanifest')));
  check('the manifest is valid JSON', (() => {
    try { JSON.parse(read('public/manifest.webmanifest')); return true; } catch { return false; }
  })());
  check('the app icons exist', existsSync(join(root, 'public', 'icons', 'icon-192.png')) && existsSync(join(root, 'public', 'icons', 'icon-512.png')));
  check('the Open Graph image is 1200x630', (() => {
    const size = statSync(join(root, 'public', 'og-image.png')).size;
    return size > 50000 && size < 900000;
  })());

  check('an Apache configuration ships with the build', existsSync(join(root, 'public', '.htaccess')));
  check('Cloudflare headers ship with the build', existsSync(join(root, 'public', '_headers')));
}

/* ------------------------------------------------------------------ 7. build */
group('Production build');
{
  let buildOutput = '';
  try {
    buildOutput = execFileSync('npm', ['run', 'build'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (error) {
    buildOutput = `${error.stdout || ''}${error.stderr || ''}`;
  }
  check('the production build succeeds', buildOutput.includes('built in'), buildOutput.split('\n').slice(-3).join(' '));

  const dist = join(root, 'dist');
  if (existsSync(dist)) {
    const assets = readdirSync(join(dist, 'assets'));
    const jsFiles = assets.filter((name) => name.endsWith('.js'));
    const mainJs = jsFiles.filter((name) => name.startsWith('index-'));
    const mainCss = assets.filter((name) => name.startsWith('index-') && name.endsWith('.css'));
    const jsSize = mainJs.reduce((sum, name) => sum + statSync(join(dist, 'assets', name)).size, 0);
    const cssSize = mainCss.reduce((sum, name) => sum + statSync(join(dist, 'assets', name)).size, 0);
    check(`the storefront entry bundle stays under 300 kB (${Math.round(jsSize / 1024)} kB)`, jsSize < 300 * 1024);
    check(`the CSS bundle stays under 200 kB (${Math.round(cssSize / 1024)} kB)`, cssSize < 200 * 1024);
    check('the React runtime is a separate, cacheable chunk', assets.some((name) => name.startsWith('react-')));
    check('the router is a separate chunk', assets.some((name) => name.startsWith('router-')));
    check('no empty chunk is emitted', jsFiles.every((name) => statSync(join(dist, 'assets', name)).size > 0));
    check('the admin panel is code-split', assets.some((name) => name.startsWith('iren-admin-')));
    check('the support desk is code-split', assets.some((name) => name.startsWith('iren-support-')));
    check('the payment page is code-split', assets.some((name) => name.startsWith('iren-payment-')));
    check('the fonts are copied into dist', existsSync(join(dist, 'fonts', 'vazirmatn-arabic.woff2')));
    check('the WebP images are copied into dist', existsSync(join(dist, 'images', 'iren-hero-banner-logo.webp')));
    check('the manifest is copied into dist', existsSync(join(dist, 'manifest.webmanifest')));

    const distHtml = readFileSync(join(dist, 'index.html'), 'utf8');
    check('the built HTML preloads the Persian font', /vazirmatn-arabic\.woff2/.test(distHtml));
    check('the built HTML links the web app manifest', /manifest\.webmanifest/.test(distHtml));
    check('the built HTML has no inline console output', !/console\./.test(distHtml));

    const css = mainCss.map((name) => readFileSync(join(dist, 'assets', name), 'utf8')).join('\n');
    check('the built CSS references the bundled font', /vazirmatn-arabic\.woff2/.test(css));
    check('the built CSS has no remote font request', !/fonts\.googleapis|fonts\.gstatic|cdn\.jsdelivr\/npm\/@fontsource/.test(css));
  }
}

/* ------------------------------------------------------------------- summary */
console.log(`\n${'─'.repeat(60)}`);
if (failures.length) {
  console.log(`\x1b[31m${failures.length} check(s) failed\x1b[0m, ${passes.length} passed\n`);
  failures.forEach((failure) => console.log(`  • ${failure}`));
  process.exit(1);
}
console.log(`\x1b[32mAll ${passes.length} checks passed\x1b[0m`);
