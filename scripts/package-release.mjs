/**
 * Builds release/iren-belt-storefront.zip from the current production build.
 *
 * The package has two destinations:
 *   iren-store/   → the app folder on the host
 *   domain-root/  → the domain root (robots.txt and sitemap.xml)
 *
 * Only the bundles that index.html actually references are packed, so a stale
 * bundle from an earlier build never reaches the server.
 */
import { createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const releaseDir = join(root, 'release');
const stage = join(root, '.cache', 'release-stage');
const zipPath = join(releaseDir, 'iren-belt-storefront.zip');

if (!existsSync(join(dist, 'index.html'))) {
  console.error('dist/index.html is missing — run "npm run build" first.');
  process.exit(1);
}

const html = readFileSync(join(dist, 'index.html'), 'utf8');

/* --------------------------------------------------------------- staging */
rmSync(stage, { recursive: true, force: true });
mkdirSync(join(stage, 'iren-store'), { recursive: true });
mkdirSync(join(stage, 'domain-root'), { recursive: true });

// Every bundle in dist/assets is needed: the entry bundles are referenced by
// index.html and the lazy chunks (admin, support, payment) are requested by
// the router when the visitor opens those routes.
const referenced = [...new Set([...html.matchAll(/(?:src|href)="\.?\/?(assets\/[^"]+)"/g)].map((match) => match[1]))];
for (const bundle of referenced) {
  if (!existsSync(join(dist, bundle))) {
    console.error(`index.html references a missing bundle: ${bundle}`);
    process.exit(1);
  }
}
const bundles = readdirSync(join(dist, 'assets')).map((name) => `assets/${name}`);
for (const bundle of bundles) {
  const source = join(dist, bundle);
  mkdirSync(dirname(join(stage, 'iren-store', bundle)), { recursive: true });
  writeFileSync(join(stage, 'iren-store', bundle), readFileSync(source));
}

// Static files that ship with the app folder.
const folders = ['fonts', 'images', 'icons'];
for (const folder of folders) {
  const source = join(dist, folder);
  if (!existsSync(source)) continue;
  mkdirSync(join(stage, 'iren-store', folder), { recursive: true });
  for (const name of readdirSync(source)) {
    const file = join(source, name);
    if (!statSync(file).isFile()) continue;
    writeFileSync(join(stage, 'iren-store', folder, name), readFileSync(file));
  }
}

const rootFiles = ['index.html', 'favicon.svg', 'og-image.png', 'apple-touch-icon.png', 'manifest.webmanifest', '.htaccess', '_headers'];
for (const name of rootFiles) {
  const source = join(dist, name);
  if (!existsSync(source)) continue;
  writeFileSync(join(stage, 'iren-store', name), readFileSync(source));
}

// The domain root only needs the crawler files.
for (const name of ['robots.txt', 'sitemap.xml']) {
  const source = join(dist, name);
  if (!existsSync(source)) continue;
  writeFileSync(join(stage, 'domain-root', name), readFileSync(source));
}

/* ----------------------------------------------------------- instructions */
const readme = `بستهٔ آپلود فروشگاه ایرن (React/Vite build)
===========================================

این بسته خروجی build فعلی است و دو مقصد جدا دارد. قبل از آپلود، از فایل‌ها و
دیتابیس بکاپ بگیرید (cPanel → Backup → Full Backup + خروجی SQL).

۱) محتویات پوشهٔ iren-store/  →  مسیر app روی هاست
   مثال: public_html/~kiyaco24/iren-store/
   فایل‌ها: index.html، assets/ (همهٔ bundleها، شامل chunkهای lazy)،
   images/، fonts/، icons/، favicon.svg، og-image.png، manifest.webmanifest،
   .htaccess و _headers

۲) محتویات پوشهٔ domain-root/  →  ریشهٔ دامنه (public_html/)
   فایل‌ها: robots.txt و sitemap.xml
   این دو فایل باید در ریشهٔ دامنه باشند؛ قرار دادن آن‌ها داخل iren-store کافی نیست.

قبل از انتشار این موارد را در فایل‌های متنی تغییر دهید:
- domain-root/robots.txt و domain-root/sitemap.xml: دامنهٔ نهایی HTTPS
- iren-store/index.html: مقدار canonical/og:url و og:image/twitter:image

نشانی‌ها:
- بیلد پیش‌فرض (npm run build) با hash router کار می‌کند:
  https://example.com/~kiyaco24/iren-store/#/shop
  فایل .htaccess داخل بسته، لینک‌های تمیز مثل
  /~kiyaco24/iren-store/product/classic-brown را به فرم hash تبدیل می‌کند.

- اگر آدرس تمیز می‌خواهید (برای canonical و sitemap مناسب‌تر است):
  ۱) بیلد را با «npm run build:root» بگیرید (مسیرهای دارایی مطلق می‌شوند).
  ۲) در iren-store/index.html قبل از اسکریپت module اضافه کنید
     (siteUrl را با دامنهٔ واقعی جایگزین کنید):

      <script>
        window.IREN_WOO = Object.assign(window.IREN_WOO || {}, {
          siteUrl: 'https://example.com/~kiyaco24/iren-store/',
          router: 'browser'
        });
      </script>

  ۳) قانون rewrite موجود در .htaccess را نگه دارید تا درخواست‌های تمیز به
     index.html برسند.

بعد از آپلود این مسیرها را در مرورگر باز کنید و خروجی را بررسی کنید:
- /wp-json/wc/store/v1/products
- /wp-json/wc/store/v1/products/categories
- /wp-json/wc/store/v1/cart
- /wp-json/iren/v1/me
- /wp-json/iren/v1/settings
- /wp-json/iren/v1/orders (با کاربر لاگین‌شده)

همچنین قوانین راهنمای کامل در DEPLOY-WOOCOMMERCE.md آمده است.
`;
writeFileSync(join(stage, 'README-UPLOAD.txt'), readme);

/* ---------------------------------------------------------------- archive */
mkdirSync(releaseDir, { recursive: true });
rmSync(zipPath, { force: true });
execFileSync('zip', ['-r', '-q', '-X', zipPath, 'README-UPLOAD.txt', 'iren-store', 'domain-root'], { cwd: stage });

const size = statSync(zipPath).size;
const entries = execFileSync('unzip', ['-l', zipPath], { encoding: 'utf8' })
  .split('\n')
  .filter((line) => /^\s+\d+/.test(line)).length;
console.log(`release/iren-belt-storefront.zip — ${size.toLocaleString('en-US')} bytes, ${entries} entries`);
console.log(`bundles packed: ${bundles.length} (${referenced.length} referenced by index.html)`);
rmSync(stage, { recursive: true, force: true });
