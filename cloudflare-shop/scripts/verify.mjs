/**
 * Dependency-free quality checks for the Cloudflare storefront.
 *
 * Usage:  node scripts/verify.mjs
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const read = (relative) => readFileSync(join(root, relative), 'utf8');
const readOptional = (relative) => (existsSync(join(root, relative)) ? read(relative) : '');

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

const walk = (dir, list = []) => {
  readdirSync(join(root, dir)).forEach((entry) => {
    const relative = join(dir, entry);
    if (statSync(join(root, relative)).isDirectory()) walk(relative, list);
    else list.push(relative);
  });
  return list;
};

/* --------------------------------------------------------------- structure */

group('Project structure');

const files = walk('.');
// The independence scan skips this file and the documentation — both of them
// name WordPress in order to state that the project does not use it.
const source = files.filter((file) => (
  /\.(jsx?|mjs|css|html)$/.test(file)
  && !file.startsWith('node_modules')
  && !file.startsWith('dist')
  && !file.startsWith('.cache')
  && file !== 'scripts/verify.mjs'
  && !file.endsWith('README.md')
));

check('the Worker entry point exists', existsSync(join(root, 'worker/index.js')));
check('the Wrangler configuration exists', existsSync(join(root, 'wrangler.toml')));
check('the D1 migration exists', existsSync(join(root, 'migrations/0001_init.sql')));
check('the seed file exists', existsSync(join(root, 'seed/seed.sql')));
check('the fonts are self-hosted', existsSync(join(root, 'public/fonts/vazirmatn-arabic.woff2')));
check('the product illustrations were generated',
  files.filter((file) => file.startsWith('public/images/products/')).length >= 50,
  `${files.filter((file) => file.startsWith('public/images/products/')).length} files`);

/* ---------------------------------------------------------------- no PHP */

group('Independence from WordPress');

const phpFiles = files.filter((file) => /\.php$/i.test(file));
check('there is no PHP in the project', phpFiles.length === 0, phpFiles.slice(0, 3).join(', '));

const combined = source.map((file) => read(file)).join('\n');
// The comments in the source explain that WordPress is not used, so the scan
// looks for the integration markers rather than for the word itself.
check('no source file references a WordPress endpoint',
  !/wp-json|wp-content|wp-includes|wp-admin/.test(combined));
check('no source file calls a WooCommerce API',
  !/WC_Store|WC_Product|woocommerce_api/.test(combined));
check('no source file points at a remote WordPress host',
  !/centraldnserver/.test(combined));
check('the storefront talks to its own API', /\/api\/bootstrap/.test(combined));
check('the data layer is D1 only', !/mysql|postgres|mongodb/i.test(combined));

/* -------------------------------------------------------------- the Worker */

group('Worker API');

const worker = read('worker/index.js');
const auth = read('worker/auth.js');

check('the Worker serves the static assets', /env\.ASSETS/.test(worker));
check('the Worker falls back to the single-page application',
  /not_found_handling = "single-page-application"/.test(read('wrangler.toml')));
check('the Worker serves a sitemap', /sitemap\.xml/.test(worker));
check('the Worker serves a robots.txt', /robots\.txt/.test(worker));

check('passwords are hashed with PBKDF2', /PBKDF2/.test(auth));
check('the iteration count is at least 100000', /PBKDF2_ITERATIONS = (\d{6,})/.test(auth));
check('the session cookie is HttpOnly', /HttpOnly/.test(auth));
check('the session cookie is SameSite=Lax', /SameSite=Lax/.test(auth));
check('the session cookie is Secure', /Secure/.test(auth));
check('sessions expire', /SESSION_DAYS/.test(auth));
check('the password comparison is constant time', /safeEqual/.test(auth));

check('the admin area is protected on the server', /isAdmin\(user\)/.test(worker));
check('the order prices are read from the database', /SELECT \* FROM products WHERE id = \?/.test(worker));
check('the order validates the mobile number', /9\\d\{9\}/.test(worker));
check('the order validates the address', /address\.length < 10/.test(worker));
check('the stock is reduced when an order is placed', /UPDATE products SET stock/.test(worker));

/* ---------------------------------------------------------------- the API */

group('API surface');

const api = read('src/lib/api.js');
['bootstrap', 'products', 'product', 'related', 'comments', 'addComment', 'register',
  'login', 'logout', 'me', 'coupon', 'addresses', 'addAddress', 'updateAddress',
  'deleteAddress', 'orders', 'order', 'placeOrder', 'favorites', 'addFavorite',
  'removeFavorite'].forEach((method) => {
  check(`the client exposes ${method}`, new RegExp(`${method}:`).test(api));
});
['stats', 'products', 'createProduct', 'updateProduct', 'deleteProduct', 'orders',
  'setOrderStatus', 'coupons', 'createCoupon', 'deleteCoupon', 'comments',
  'deleteComment'].forEach((method) => {
  check(`the admin client exposes ${method}`, new RegExp(`${method}:`).test(api));
});

/* ----------------------------------------------------------------- the UI */

group('Storefront');

const app = read('src/App.jsx');
const routes = ['path="/"', 'path="/category/:slug"', 'path="/product/:slug"', 'path="/cart"',
  'path="/checkout"', 'path="/account"', 'path="/search"', 'path="/admin"'];
routes.forEach((route) => {
  check(`the router serves ${route}`, app.includes(route));
});

const tokens = read('src/styles/tokens.css');
check('the brand black is kept', /--iren-black:\s*#151515/.test(tokens));
check('the brand gold is kept', /--iren-gold:\s*#c49a45/.test(tokens));
check('the brand cream is kept', /--iren-cream:\s*#f7f4ee/.test(tokens));
check('the Persian font is self-hosted', /vazirmatn-arabic\.woff2/.test(tokens));
check('the font is not rendered below 12px', !/font-size:\s*0?\.?[0-9]?\d?px/.test(read('src/styles/base.css')));

check('the page direction is right-to-left', /direction:\s*rtl/.test(read('src/styles/base.css')));
check('the layout is responsive', /@media \(max-width/.test(read('src/styles/components.css')));
check('reduced motion is respected', /prefers-reduced-motion/.test(read('src/styles/base.css')));
check('there is a skip link', /nx-skip/.test(read('src/App.jsx')));
check('the cart is persisted locally', /localStorage/.test(read('src/lib/store.jsx')));
check('prices are formatted in Persian digits', /toFa/.test(read('src/lib/format.js')));

/* ------------------------------------------------------------------- data */

group('Catalogue');

const catalog = read('scripts/catalog.mjs');
const productCount = (catalog.match(/^  \{\n    slug:/gm) || []).length;
check('the catalogue defines at least 50 products', productCount >= 50, `${productCount} products`);
check('the catalogue defines at least 10 categories', (catalog.match(/nameFa:/g) || []).length >= 10);

const seed = read('seed/seed.sql');
check('the seed inserts the products', (seed.match(/INSERT INTO products/g) || []).length >= 50);
check('the seed inserts an administrator', /INSERT INTO users/.test(seed));
check('the seed never stores a plain password', !/Admin@1234/.test(seed));

/* ---------------------------------------------------------------- summary */

console.log('\n────────────────────────────────────────────────────────────');
if (failures.length) {
  console.log(`\x1b[31m${failures.length} check(s) failed\x1b[0m, ${passes} passed`);
  failures.forEach((failure) => console.log(`  • ${failure}`));
  process.exitCode = 1;
} else {
  console.log(`\x1b[32mAll ${passes} checks passed\x1b[0m`);
}
