# راهنمای اختصاصی Cloudflare برای فروشگاه ایرن

این سند مکمل `DEPLOY-WOOCOMMERCE.md` است و فقط قرارداد **Cloudflare** را توضیح می‌دهد: DNS پراکسی، SSL، نگاشت مسیر، قوانین کش، WAF/Rate Limit، Cloudflare Access و تست انتشار. بقیهٔ پیش‌نیازهای وردپرس/ووکامرس (محصول، موجودی، درگاه، امنیت سرور، کرون و چک‌لیست) در `DEPLOY-WOOCOMMERCE.md` آمده و اینجا تکرار نمی‌شود.

> **خلاصهٔ تصمیم‌ها**
> - مقصد تولید: هاست self-hosted فعلی HostIran (`linux522.centraldnserver.com` / `213.176.126.152`) با مسیر `~kiyaco24`.
> - Cloudflare نقش **لایهٔ جلویی** (CDN + WAF + TLS) را می‌گیرد؛ وردپرس و ووکامرس روی هاست می‌مانند.
> - سایت `irenbelt.wordpress.com` که به آن وصل شده‌ایم سایت دیگری است (خالی، بدون ووکامرس) و در این مسیر نقشی ندارد.
> - تا وقتی دامنهٔ نهایی و دامنهٔ اصلی وردپرس مشخص نشده، هیچ DNS/رولی در Cloudflare ساخته نشده است.

---

## ۱. معماری پیشنهادی

```text
مرورگر کاربر
   │  HTTPS (Cloudflare edge: TLS، WAF، Rate limit، Cache)
   ▼
Cloudflare  ──►  Origin: linux522.centraldnserver.com (213.176.126.152)
                     ├── /iren-store/*   →  /~kiyaco24/iren-store/*   (React SPA)
                     └── /*              →  /~kiyaco24/*              (WordPress + WooCommerce)
```

### چرا مسیر SPA باید به `/iren-store/` ختم شود

تشخیص حالت WooCommerce در کد به مسیر URL وابسته است، نه به یک فایل تنظیمات:

- `getIrenAppBase()` در `src/iren-woo-api.js` فقط مسیرهایی را می‌پذیرد که شامل `iren-store` باشند و پوشهٔ base را از همان می‌سازد.
- `getWooRuntimeConfig()` حالت Woo را وقتی فعال می‌کند که `window.IREN_WOO` تعریف شده باشد **یا** مسیر شامل `iren-store` باشد.
- `irenAsset()` مسیر تصاویر/آیکون‌ها را با همان base می‌سازد؛ اگر base ریشهٔ دامنه شود ولی فایل‌ها در `iren-store/` باشند، تصاویر ۴۰۴ می‌شوند.

بنابراین روی دامنهٔ نهایی این‌طور مسیر بدهید:

| آدرس روی دامنهٔ نهایی | معادل روی origin | نتیجه |
|---|---|---|
| `https://example.com/iren-store/` | `/~kiyaco24/iren-store/` | حالت Woo خودکار فعال می‌شود، `homeUrl` می‌شود `https://example.com/` |
| `https://example.com/iren-store/shop` | `/~kiyaco24/iren-store/shop` | فقط با `router: 'browser'` + قوانین rewrite (بخش ۵) |
| `https://example.com/wp-json/...` | `/~kiyaco24/wp-json/...` | Store API و REST افزونه، same-origin |
| `https://example.com/wp-admin/...` | `/~kiyaco24/wp-admin/...` | پنل مدیریت |
| `https://example.com/iren-login/` | `/~kiyaco24/iren-login/` | فرم ورود افزونهٔ مدیریت (مسیر اختصاصی افزونه) |

اگر اصرار دارید خود SPA ریشهٔ دامنه باشد (`https://example.com/`)، دو راه دارید: یا کد `getIrenAppBase` را برای دامنهٔ نهایی تغییر دهید (نیازمند تست دوباره)، یا در `index.html` تنظیم دستی بگذارید و مطمئن شوید `assets/` در ریشهٔ دامنه سرو می‌شود. **مسیر `/iren-store/` کم‌ریسک‌تر است.**

### نقشهٔ دقیق مسیرها (Origin Rule)

اولویت‌ها را دقیق رعایت کنید؛ قاعدهٔ عمومی نباید قبل از قاعدهٔ `iren-store` اعمال شود:

| اولویت | شرط | مسیر مقصد | Host مقصد |
|---|---|---|---|
| ۱ | `http.request.uri.path contains "/iren-store"` | `/~kiyaco24{uri.path}` | `linux522.centraldnserver.com` |
| ۲ | بقیهٔ درخواست‌ها | `/~kiyaco24{uri.path}` | `linux522.centraldnserver.com` |

برای `/iren-store` بدون اسلش انتهایی، قاعدهٔ جداگانه بگذارید که به `/~kiyaco24/iren-store/` برود. اگر Origin Rules در پلن شما فعال نیست، همین منطق را با یک Worker (نمونه در بخش ۴) پیاده کنید.

---

## ۲. کوکی نشست و دامنهٔ اصلی وردپرس (مهم‌ترین ریسک)

وقتی مرورگر `https://example.com` را صدا می‌زند و Cloudflare درخواست را به `linux522.centraldnserver.com` می‌فرستد، کوکی‌های نشست وردپرس همچنان برای دامنهٔ مبدأ تنظیم می‌شوند. اگر دامنهٔ اصلی وردپرس با دامنهٔ نهایی فرق داشته باشد:

- مرورگر کوکی را برای `example.com` ارسال نمی‌کند → کاربر بعد از ورود دوباره به صفحهٔ ورود برمی‌گردد؛
- سبد خرید و نشست Store API (`wp_woocommerce_session_*`) هم از بین می‌رود.

**راه‌حل (پیش‌نیاز سمت سرور):** در `wp-config.php` دامنهٔ کوکی را روی دامنهٔ نهایی تنظیم کنید:

```php
define('COOKIE_DOMAIN', '');        // کوکی host-only برای دامنهٔ فعلی
define('COOKIEPATH', '/');
define('SITECOOKIEPATH', '/');
define('ADMIN_COOKIE_PATH', '/');
```

اگر وردپرس باید روی دامنهٔ دیگری (مثلاً `example.com/admin`) بماند و فقط SPA روی دامنهٔ نهایی سرو شود، آن‌وقت دو origin خواهید داشت؛ در آن حالت `Set-Cookie` باید در Worker بازنویسی شود که ریسک بالایی دارد و توصیه نمی‌شود.

قبل از هر تنظیم Cloudflare این را روی origin تست کنید: با کوکی `wordpress_logged_in` روی دامنهٔ نهایی، پاسخ `/wp-json/iren/v1/me` باید کاربر لاگین‌شده را برگرداند.

---

## ۳. DNS و نام‌سرورها

1. در Cloudflare **Add a site** → دامنهٔ نهایی را اضافه کنید (پلن Free هم برای این کار کافی است).
2. Cloudflare دو nameserver می‌دهد؛ آن‌ها را در رجیسترکار دامنه (یا پنل HostIran اگر دامنه از همان‌جا مدیریت می‌شود) ثبت کنید. تا قبل از تغییر NS، سایت روی IP اصلی می‌ماند.
3. رکورد `A` برای دامنه (یا `CNAME` به `linux522.centraldnserver.com`) با IP `213.176.126.152` و حالت **Proxied (نارنجی)** بسازید.
4. IP هاست اشتراکی ممکن است تغییر کند؛ بعد از هر جابه‌جایی هاست، رکورد DNS را به‌روز کنید.
5. اگر هاست اشتراکی، IPهای Cloudflare را مسدود کند یا پینگ را بی‌کیفیت کند، با یک تست واقعی از اینترنت ایران تأیید بگیرید (بخش ۱۱).

> **نکتهٔ صادقانه:** سرویس رایگان Cloudflare برای کاربران داخل ایران گاهی کند یا ناپایدار است. اگر بعد از انتشار latency یا خطای 522/523 دیدید، گزینهٔ جایگزین این است: Cloudflare را فقط برای DNS (خاکستری/DNS-only) نگه دارید و کش/کمپرس را با افزونهٔ کش وردپرس (WP Super Cache یا LiteSpeed Cache) روی خود هاست انجام دهید. WAF و Rate limit در این حالت باید سمت سرور (افزونهٔ Limit Login Attempts) انجام شود.

---

## ۴. SSL/TLS و اتصال به origin

| بخش | مقدار پیشنهادی | دلیل |
|---|---|---|
| Encryption mode | **Full (strict)** اگر گواهی origin برای `linux522.centraldnserver.com` معتبر است؛ در غیر این صورت Full و سپس نصب Let's Encrypt در cPanel | حالت Flexible بین کاربر و Cloudflare رمزنگاری ندارد و چرخهٔ redirect و کوکی را خراب می‌کند |
| Always Use HTTPS | روشن | |
| HSTS | `max-age=31536000; includeSubDomains` (بعد از اطمینان از همهٔ زیردامنه‌ها) | |
| Minimum TLS | TLS 1.2 | |
| Client certificates | خاموش | |
| Edge Certificates → Origin Server | در صورت نیاز override برای origin | |

اگر HostIran گواهی معتبر ندارد، از cPanel بخواهید گواهی Let's Encrypt برای `linux522.centraldnserver.com` صادر کند؛ Cloudflare در حالت Full (strict) همان گواهی را اعتبارسنجی می‌کند.

### نمونهٔ Worker برای نگاشت مسیر (جایگزین Origin Rules)

اگر Origin Rules در پلن شما نیست یا به کنترل بیشتری نیاز دارید، این Worker را در `Workers & Pages → Workers` بسازید و به دامنهٔ نهایی وصل کنید.

یا همان Worker را از ریشهٔ مخزن منتشر کنید؛ فایل `wrangler.toml` نام Worker
(`iren-belt`)، مسیر اسکریپت و مبدأ هاست را مشخص کرده است:

```bash
npx wrangler deploy
```

در Cloudflare Workers Builds (اتصال GitHub) فرمان deploy را روی `npx wrangler deploy`
بگذارید و فرمان build را خالی بگذارید؛ این Worker مرحلهٔ build ندارد. برای تغییر
هاست مبدأ فقط `ORIGIN_HOST` را در `wrangler.toml` عوض کنید.

#### گام ۱ — اتصال مخزن (فقط یک‌بار)

در پنل Cloudflare: **Workers & Pages → `iren-belt` → Settings → Builds → Connect**

| فیلد | مقدار |
|---|---|
| **Git account** | `AvidKiya` (همان حسابی که مخزن در آن است) |
| **Git repository** | `Iren-Belt` |
| **Git branch** | `main` |

> نام Worker در پنل باید دقیقاً `iren-belt` باشد؛ همین نام در `name = "iren-belt"`
> داخل `wrangler.toml` هم آمده. اگر نام‌ها فرق کند، Wrangler Worker اشتباه را
> آپلود می‌کند یا خطای `7003` می‌دهد.

#### گام ۲ — Build Configuration (کپی-کردنی)

**Workers & Pages → `iren-belt` → Settings → Builds → Build Configuration**

| فیلد | مقدار |
|---|---|
| **Build command** | *خالی بگذارید* — این Worker هیچ مرحلهٔ build ندارد |
| **Deploy command** | `npx wrangler deploy` |
| **Preview command** | `npx wrangler preview` (پیش‌فرض؛ یا خالی اگر Preview نمی‌خواهید) |
| **Root directory** | `/` (ریشهٔ مخزن — فایل `wrangler.toml` آنجاست) |
| **Git branch** | `main` |
| **Build variables and secrets** | `NODE_VERSION` = `22` |
| **API token** | پیش‌فرض Cloudflare (خودکار ساخته می‌شود) |
| **Environment variables (runtime)** | خالی — `ORIGIN_HOST` و `ORIGIN_PATH_PREFIX` در `wrangler.toml` تعریف شده‌اند |

نکته‌های مهم این جدول:

- **Build command خالی می‌ماند.** برخلاف پروژه‌های static، این Worker فایل
  `dist/` نمی‌سازد؛ فقط یک اسکریپت جاوااسکریپت را آپلود می‌کند. اگر اینجا
  `npm run build` بگذارید، بیلد Vite اجرا می‌شود ولی Worker از آن استفاده نمی‌کند.
- **Root directory خالی یا `/` باشد.** اگر `/` باشد، `wrangler.toml` ریشه پیدا
  می‌شود و `main = "cloudflare/iren-store-worker.js"` به‌درستی resolve می‌شود.
  اگر `/cloudflare` بگذارید، `wrangler.toml` دوم آنجا کار می‌کند و همان فرمان deploy
  می‌ماند — ولی `/` ساده‌تر است.
- **نسخهٔ Wrangler در `package.json` پین شده است** (`wrangler@4.177.0`). Cloudflare
  از نسخهٔ داخل `package.json` استفاده می‌کند، پس بیلد و محیط محلی یکی می‌مانند.
- **متغیرهای runtime را دست نزنید.** اگر در پنل `ORIGIN_HOST` را اضافه کنید، مقدار
  `wrangler.toml` بی‌اثر می‌شود؛ هاست مبدأ را در `wrangler.toml` عوض کنید.

#### گام ۳ — ذخیره و اجرا

1. **Save** را بزنید (تغییرات از بیلد بعدی اعمال می‌شوند).
2. به **Deployments → View build history** بروید، کنار آخرین بیلد **⋯ → Retry build**.
3. لاگ را کامل بخوانید. جدول زیر خطاهای رایج را پوشش می‌دهد:

| خطای لاگ | معنی | راه‌حل |
|---|---|---|
| `Missing entry-point: The entry-point should be specified via the command line (e.g. wrangler deploy path/to/script) or the main config field` | فایل `wrangler.toml` در Root directory پیدا نشده | Root directory را `/` کنید |
| `No such file or directory: wrangler.toml` | فایل پیکربندی در مسیر build نیست | Root directory را اصلاح کنید |
| `Could not route to /client/v4/accounts/<ID>/workers/services/<name> [code: 7003]` | نام Worker یا `account_id` اشتباه است | نام Worker در پنل را `iren-belt` کنید؛ `account_id` را از `wrangler.toml` حذف کنید |
| `Workers deployments require a Workers plan` / `Subscription required` | پلن اکانت اجازهٔ deploy ندارد | Workers Paid لازم است یا از Origin Rules (بخش ۱) استفاده کنید |
| `npm ERR! command not found: wrangler` | npx در محیط build در دسترس نیست | Deploy command: `npx --yes wrangler@latest deploy` |
| `Authentication error [code: 10000]` | توکن build منقضی یا بی‌دسترسی شده | در Build Configuration روی **Create new token** بزنید تا توکن تازه ساخته شود |
| `Failed: The build token selected for this build has been deleted or rolled` | توکن قبلی چرخش یا حذف شده | همان‌جا یک **API token** تازه بسازید و ذخیره کنید |

#### گام ۴ — انتشار بدون پنل (اختیاری)

اگر بیلد از پنل جواب نداد، از ترمینال خودتان منتشر کنید. توکن از
**My Profile → API Tokens → Create Token** با دسترسی
**Workers Scripts: Edit** و **Workers Routes: Edit** بسازید:

```bash
export CLOUDFLARE_API_TOKEN="<token>"
npm run deploy:worker          # یا: npx wrangler deploy
unset CLOUDFLARE_API_TOKEN
```

قبل از انتشار واقعی، بدون دست زدن به Worker زنده صحت را ببینید:

```bash
npm run deploy:worker:dry      # فقط bundle می‌سازد و چیزی آپلود نمی‌کند
```

اگر این فرمان روی کامپیوتر شما موفق شد ولی بیلد Cloudflare شکست خورد، مشکل از
توکن یا دسترسی حساب است، نه از کد Worker.

```js
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const originHost = 'linux522.centraldnserver.com';
    let path = url.pathname;

    if (path === '/iren-store' || path === '/iren-store/') path = '/~kiyaco24/iren-store/';
    else if (path.startsWith('/iren-store/')) path = `/~kiyaco24${path}`;
    else path = `/~kiyaco24${path}`;

    const target = new URL(`https://${originHost}${path}${url.search}`);
    const headers = new Headers(request.headers);
    headers.set('host', originHost);
    headers.set('cf-connect-ip', request.headers.get('cf-connect-ip') || '');

    const response = await fetch(target, { method: request.method, headers, body: request.body, redirect: 'manual' });
    const out = new Headers(response.headers);
    out.set('x-iren-origin', 'cloudflare-worker');
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers: out });
  },
};
```

نکات این Worker:

- `redirect: 'manual'` لازم است تا ریدایرکت‌های وردپرس (`/wp-login.php` و ...) به مسیر داخلی مبدأ اشاره نکنند.
- هدرهای `Set-Cookie` باید **همه** کپی شوند؛ اگر چند کوکی دارید، `append` کنید.
- اگر کوکی‌ها `Domain=linux522.centraldnserver.com` دارند، باید `Domain` حذف شود تا برای دامنهٔ نهایی پذیرفته شود — این همان ریسک بخش ۲ است و ترجیحاً با `COOKIE_DOMAIN` حل شود، نه با بازنویسی در Worker.
- Worker روی پلن Free هم در دسترس است، ولی روی ترافیک بالا محدودیت اجرا دارد؛ در آن صورت Origin Rules یا Worker روی پلن پولی بهتر است.

---

## ۵. حالت Router و آدرس‌های تمیز

پیش‌فرض اپ hash router است (`https://example.com/iren-store/#/shop`) که برای SEO مناسب نیست. برای آدرس تمیز:

۱. در cPanel، داخل پوشهٔ `~kiyaco24/iren-store/` فایل `.htaccess` را بسازید (اول از فایل فعلی بکاپ بگیرید):

```apache
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase /~kiyaco24/iren-store/
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteCond %{REQUEST_FILENAME} !-d
  RewriteRule ^ index.html [L]
</IfModule>
```

۲. بیلد را با base مطلق بگیرید تا مسیر دارایی‌ها در آدرس‌های تمیز عمیق (مثل `/product/classic-brown`) پیدا شوند:

```bash
npm run build:root   # به‌جای npm run build
```

۳. در `iren-store/index.html` قبل از اسکریپت module این تنظیم را بگذارید و `siteUrl` را با دامنهٔ نهایی جایگزین کنید:

```html
<script>
  window.IREN_WOO = Object.assign(window.IREN_WOO || {}, {
    siteUrl: 'https://example.com/iren-store/',
    router: 'browser'
  });
</script>
```

> اگر اپ در پوشهٔ زیر‌فولدری وردپرس می‌ماند و `router: 'browser'` را فعال نمی‌کنید، از بیلد پیش‌فرض (`npm run build`) و hash router استفاده کنید. قانون `.htaccess` لینک‌های تمیز را به فرم hash تبدیل می‌کند تا بازدیدکننده به صفحهٔ درست برسد.

۳. در Cloudflare، `example.com/iren-store/shop` باید به همان origin و مسیر برسد (قاعدهٔ مسیر بخش ۱ این را پوشش می‌دهد).

۴. `siteUrl` تعیین می‌کند canonical و OG همین دامنه باشند. اگر `siteUrl` را ندهید، اپ آن را از `origin + appBase` می‌سازد که روی دامنهٔ نهایی درست است؛ ولی برای `router: 'browser'` باید صریح باشد.

۵. در `domain-root/robots.txt` و `domain-root/sitemap.xml` دامنهٔ نهایی را جایگزین کنید (فایل‌ها داخل بستهٔ `release/iren-belt-storefront.zip` هستند) و `canonical`/`og:url`/`og:image`/`twitter:image` را در `index.html` هم به‌روز کنید.

---

## ۶. قوانین کش (Cache Rules)

پیش‌فرض Cloudflare برای HTML وردپرس کش نمی‌گذارد مگر origin هدر مناسب بدهد؛ پس کش را خودتان و دقیق تنظیم کنید. **هر پاسخی که به کوکی نشست وابسته است نباید cache شود.**

| قاعده | شرط | Cache eligibility | Edge TTL | Browser TTL |
|---|---|---|---|---|
| استاتیک اپ | `uri.path starts_with "/iren-store/assets/"` | Eligible | 1 year | 1 year (`immutable`) |
| تصاویر اپ | `uri.path starts_with "/iren-store/images/"` | Eligible | 30 days | 30 days |
| رسانهٔ وردپرس | `uri.path starts_with "/wp-content/uploads/"` | Eligible | 30 days | 30 days |
| HTML اپ | `uri.path eq "/iren-store"` یا `eq "/iren-store/"` | **Bypass** | — | — |
| SPA fallback | `uri.path starts_with "/iren-store/"` و فایل موجود نیست | **Bypass** | — | — |
| REST و AJAX | `uri.path starts_with "/wp-json/"` یا `contains "rest_route"` یا `contains "wc-ajax"` | **Bypass** | — | — |
| مدیریت و ورود | `uri.path starts_with "/wp-admin"` یا `eq "/wp-login.php"` یا `eq "/wp-cron.php"` یا `eq "/iren-login/"` | **Bypass** | — | — |
| مسیرهای نشست‌دار اپ | `uri.path contains "/iren-store/cart"` یا `"/checkout"` یا `"/my-account"` یا `"/payment"` | **Bypass** | — | — |
| پرداخت و سبد | `uri.path contains "order-received"` یا `contains "add-to-cart"` یا `contains "remove_item"` | **Bypass** | — | — |
| نشست کاربر | `http.cookie contains "wordpress_logged_in"` یا `contains "wp_woocommerce_session_"` یا `contains "woocommerce_cart_hash"` یا `contains "woocommerce_items_in_cart"` یا `contains "wp_postpass"` | **Bypass** | — | — |

نکته‌ها:

- فایل‌های `assets/` نام hashed دارند؛ کش یک‌ساله امن است. `index.html` را bypass کنید تا بعد از هر انتشار، نسخهٔ جدید بلافاصله سرو شود (وگرنه `Age` بالا می‌رود و SPA قدیمی به کاربر نشان داده می‌شود).
- در وردپرس، گزینهٔ «کش نکردن صفحات برای کاربران واردشده» را فعال و `Origin Cache Control` را روشن کنید.
- اگر می‌خواهید HTML کاتالوگ وردپرس هم cache شود، این کار را جدا و با TTL کوتاه (۵ دقیقه) انجام دهید؛ قاعدهٔ نشست بالا همچنان باید بالاتر از آن بماند.
- Cloudflare Brotli را روشن کنید. `Rocket Loader`، `Auto Minify`، `Mirage`، `Polish`، `Always Online`، `Email Obfuscation` و `Hotlink Protection` را برای `/iren-store/*` خاموش یا استثنا کنید؛ این‌ها می‌توانند باندل React را خراب کنند یا تصویر OG را مسدود کنند.

---

## ۷. WAF، محدودیت نرخ و احراز هویت

### ۷.۱ Rate limiting روی endpointهای حساس

مسیرهای احراز هویت که SPA استفاده می‌کند: `/wp-json/iren/v1/login`، `/wp-json/iren/v1/register`، `/wp-json/iren/v1/logout`، `/wp-json/iren/v1/me`.

| قاعده | شرط | آستانه | مدت ban |
|---|---|---|---|
| ورود API | `uri.path eq "/wp-json/iren/v1/login"` | ۵ درخواست در دقیقه per IP | ۱۰ دقیقه |
| ثبت‌نام API | `uri.path eq "/wp-json/iren/v1/register"` | ۳ درخواست در دقیقه per IP | ۳۰ دقیقه |
| ورود وردپرس | `uri.path eq "/wp-login.php"` یا `eq "/iren-login/"` | ۱۰ درخواست در دقیقه per IP | ۱۵ دقیقه |

هشدار: محدودیت Cloudflare بر اساس IP است. کاربران موبایلی پشت NAT ممکن است IP مشترک داشته باشند؛ آستانه را بالا بگذارید و بعد از چند روز با لاگ‌های ۵۲۲/۱۰۱۰ تنظیم کنید. این محدودیت جایگزین محدودسازی سمت سرور نیست.

### ۷.۲ Cloudflare Access (Zero Trust) برای مدیریت

قوی‌ترین دفاع برای پنل مدیریت:

1. `Zero Trust → Access → Applications` → Add an application → Self-hosted.
2. دامنه‌ها: `example.com/wp-admin*`، `example.com/wp-login.php`، `example.com/iren-login/`.
3. Policy: `Emails` با allowlist ایمیل مدیر (یا `One-time PIN` برای همهٔ ایمیل‌های دامنه).
4. گزینهٔ `Bypass for Service Token` را فقط اگر خودکارسازی لازم دارید فعال کنید.

با این کار حتی اگر گذرواژهٔ مدیر لو برود، ورود از اینترنت بدون OTP ممکن نیست.

### ۷.۳ Turnstile

اگر می‌خواهید captcha هم روی فرم‌ها باشد، Turnstile (به‌جای reCAPTCHA) را در فرم ورود افزونه و endpointهای REST اضافه کنید و توکن را **سمت سرور** اعتبارسنجی کنید. این تغییر در افزونهٔ سمت سرور است و در React نیست؛ در حال حاضر در کد React توکنی ارسال نمی‌شود.

### ۷.۴ WAF عمومی

- Managed Ruleset را روشن نگه دارید.
- مسیرهای `/wp-json/iren/v1/*` را مسدود نکنید؛ SPA برای کاتالوگ و سبد به آن‌ها نیاز دارد.
- قاعدهٔ ساده برای پنهان‌کردن مسیرهای مدیریتی از ربات‌ها: مسدودسازی درخواست‌هایی که `user-agent` خالی است یا مسیر `/wp-config` را هدف گرفته‌اند.

---

## ۸. هدرهای امنیتی (Transform Rules)

در `Rules → Transform Rules → Modify Response Header` یک قاعده برای کل دامنه بسازید:

| هدر | مقدار |
|---|---|
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `X-Frame-Options` | `SAMEORIGIN` |
| `Permissions-Policy` | `camera=(), geolocation=(), microphone=(self)` |

**CSP سخت نگذارید.** `index.html` دو اسکریپت inline دارد (تنظیم تم و پاک‌سازی storage) و ووکامرس/درگاه‌ها هم اسکریپت داخلی دارند. اگر CSP لازم است، اول در حالت `Content-Security-Policy-Report-Only` اجرا کنید، گزارش را ببینید و بعد سخت کنید.

---

## ۹. ایمیل و دامنه

- **Email Routing** در Cloudflare فقط برای دریافت است. برای ایمیل سفارش و بازیابی گذرواژه همچنان به افزونهٔ SMTP در وردپرس نیاز دارید (مثلاً Post SMTP)؛ `wp_mail` به‌تنهایی delivery را تضمین نمی‌کند.
- اگر MXهای دامنه را به Cloudflare تغییر دهید، ایمیل‌های فعلی دامنه (مثلاً پشتیبانی) را به یک inbox واقعی forward کنید و یک تست دریافت انجام دهید.
- پس از تغییر NS، رکوردهای DKIM/DMARC رکوردشده در پنل دامنه را به‌روز کنید.

---

## ۱۰. Cloudflare Access برای تست: ترتیب پیشنهادی راه‌اندازی

۱. دامنه را به Cloudflare اضافه کنید و NS را تغییر دهید؛ رکورد `A` را روی `213.176.126.152` با نارنجی بسازید.
۲. SSL/TLS = Full (strict) (اگر گواهی origin معتبر نیست، موقتاً Full و بعد گواهی).
۳. قاعدهٔ مسیر (بخش ۱) را بسازید و `/iren-store/` و `/wp-json/wc/store/v1/products` را تست کنید.
۴. در وردپرس `COOKIE_DOMAIN` را تنظیم کن و `/wp-json/iren/v1/me` را با کوکی تست کن.
۵. قوانین کش (بخش ۶) را اضافه کن.
۶. Rate limit و Access (بخش ۷) را اضافه کن.
۷. `router: 'browser'` و `.htaccess` را فعال کن و آدرس تمیز را تست کن.
۸. سپس بستهٔ `release/iren-belt-storefront.zip` را در cPanel آپلود کن و از Cloudflare پاک‌سازی cache انجام بده.

---

## ۱۱. تست و چک‌لیست Cloudflare

```bash
# 1) SPA باید از edge سرو شود و HTML نباید cache شود
curl -sI https://example.com/iren-store/ | grep -Ei 'cf-cache-status|cf-ray|server|cache-control'

# 2) bundleهای hashed باید HIT و یک‌ساله cache شوند
curl -sI https://example.com/iren-store/assets/index-XXXX.js | grep -Ei 'cf-cache-status|cache-control|age'

# 3) Store API باید JSON بدهد (از edge هم می‌تواند کش شود، اما nonce/token ندارد)
curl -s https://example.com/wp-json/wc/store/v1/products | head -c 200

# 4) سبد باید Cart-Token و Set-Cookie بدهد و نباید cache شود
curl -si https://example.com/wp-json/wc/store/v1/cart | grep -Ei 'cf-cache-status|cart-token|set-cookie'

# 5) نشست: ورود، سپس me با همان کوکی
curl -s -c /tmp/jar.txt -H 'Content-Type: application/json' \
  -d '{"username":"test","password":"...","accountType":"customer"}' \
  https://example.com/wp-json/iren/v1/login | head -c 200
curl -s -b /tmp/jar.txt https://example.com/wp-json/iren/v1/me | head -c 200

# 6) مسیرهای مدیریتی باید به Access بروند، نه به صفحهٔ اصلی
curl -sI https://example.com/wp-admin/ | grep -Ei 'location|cf-mitigated'
```

چک‌لیست:

- [ ] `https://example.com/iren-store/` حالت Woo را نشان می‌دهد (نه دمو) و «خرید» واقعی است.
- [ ] `https://example.com/iren-store/shop` (آدرس تمیز) باز می‌شود و canonical درست دارد.
- [ ] ورود کاربر، ماندگاری نشست و صفحهٔ «سفارش‌های من» کار می‌کند.
- [ ] سبد خرید بعد از refresh باقی می‌ماند و `cf-cache-status` برای پاسخ‌های cart همیشه `DYNAMIC`/`BYPASS` است.
- [ ] پاسخ کاربر لاگین‌شده هرگز `HIT` نمی‌شود (با کوکی تست کنید).
- [ ] `index.html` بعد از انتشار نسخهٔ جدید را نشان می‌دهد (نه نسخهٔ کش‌شده).
- [ ] `/wp-admin` و `/iren-login/` فقط با OTP قابل دسترسی است.
- [ ] تلاش‌های ناموفق ورود بعد از ۵ بار محدود می‌شوند و پیام عمومی می‌بینند.
- [ ] `robots.txt` و `sitemap.xml` از ریشهٔ دامنه سرو می‌شوند و دامنهٔ نهایی را دارند.
- [ ] هدرهای امنیتی در پاسخ دیده می‌شوند و CSP هنوز Report-Only است.
- [ ] یک خرید واقعی با مبلغ کم انجام شد: سفارش، کسر موجودی، ایمیل و refund تأیید شد.
- [ ] از اینترنت داخل ایران سرعت و پایداری edge اندازه‌گیری شد؛ در صورت نارضایتی، سناریوی DNS-only (بخش ۳) آماده است.

---

## ۱۲. انتشار و rollback

1. **بکاپ**: Full Backup در cPanel + خروجی SQL + کپی `.htaccess` و `index.html` فعلی.
2. **آپلود**: `release/iren-belt-storefront.zip` را باز کنید؛ محتویات `iren-store/` را در `~kiyaco24/iren-store/` و محتویات `domain-root/` را در `public_html/` بریزید. (محتوای `iren-store/assets/` فقط همان دو bundle مرجع‌شده در `index.html` است؛ فایل‌های قدیمی assets را بدون بکاپ پاک نکنید.)
3. **پاک‌سازی cache**: `Caching → Configuration → Purge by URL` برای `https://example.com/iren-store/` و `https://example.com/iren-store/index.html` (و اگر `robots.txt`/`sitemap.xml` عوض شده، همان دو). از «Purge Everything» فقط در شرایط اضطراری استفاده کنید.
4. **تست**: بخش ۱۱ را کامل اجرا کنید؛ دست‌کم ورود، سبد، تسویهٔ آزمایشی و صفحهٔ سفارش‌ها.
5. **Rollback**: فایل `index.html` و bundleهای قبلی را برگردانید و دوباره purge کنید. اگر Origin Rule یا DNS خراب شد، آن‌ها را حذف کنید تا سایت به origin برگردد.

---

## ۱۳. عیب‌یابی

| نشانه | علت محتمل | راه‌حل |
|---|---|---|
| سایت به‌جای فروشگاه، حالت دمو را نشان می‌دهد | مسیر شامل `/iren-store` نیست یا `window.IREN_WOO` تعریف نشده | مسیر را اصلاح کنید یا تنظیم `window.IREN_WOO` را در `index.html` بگذارید |
| بعد از ورود، کاربر دوباره به صفحهٔ ورود برمی‌گردد | کوکی نشست برای دامنهٔ origin تنظیم شده | `COOKIE_DOMAIN` را در `wp-config.php` تنظیم کنید (بخش ۲) |
| سبد خرید بعد از refresh خالی می‌شود | پاسخ cart cache شده یا `Cart-Token` از دست رفته | قاعدهٔ bypass برای `/wp-json/` و کوکی `wp_woocommerce_session_` را بررسی کنید |
| `404` روی `/iren-store/shop` | rewrite وردپرس یا `router: 'browser'` فعال نیست | `.htaccess` (بخش ۵) و تنظیم router را بررسی کنید |
| خطای CORS در کنسول | SPA و API روی دو origin مختلف هستند | نگاشت مسیر را اصلاح کنید تا `wp-json` همان دامنه باشد |
| `Age` بالا روی `index.html` و نسخهٔ قدیمی اپ | HTML کش شده | `index.html` را bypass کنید و purge by URL بزنید |
| باندل React خراب می‌شود | Rocket Loader / Auto Minify / Mirage | این گزینه‌ها را خاموش یا برای `/iren-store/*` استثنا کنید |
| خطای 522 / 523 | origin پاسخ نمی‌دهد یا SSL origin ناسازگار است | سلامت هاست، محدودیت منابع cPanel و حالت SSL را بررسی کنید |
| `cf-mitigated: challenge` روی API | WAF/Rate limit بیش از حد سخت‌گیرانه | آستانهٔ rate limit را بالا ببرید و مسیرهای API را از challenge مستثنا کنید |
| کاربر ایرانی سایت را کند می‌بیند | مسیر edge یا تحریم شبکه | سناریوی DNS-only + کش محلی وردپرس (بخش ۳) را اجرا کنید |

---

## ۱۴. محدودیت‌ها و ریسک‌های شناخته‌شده

- **Cloudflare روی هاست اشتراکی**: اگر هاست، IPهای Cloudflare یا ترافیک پراکسی را محدود کند، سایت از ایران کند یا قطع می‌شود. این ریسک باید قبل از DNS نهایی با یک دامنهٔ آزمایشی سنجیده شود.
- **دامنهٔ اصلی وردپرس**: اگر دامنهٔ اصلی روی Cloudflare نیاید ولی SPA پراکسی می‌شود، کوکی نشست مشکل‌ساز است (بخش ۲). یا دامنه را یکپارچه کنید، یا Cloudflare را فقط DNS نگه دارید.
- **Origin Rules / Rate limiting**: بسته به پلن Cloudflare در دسترس‌اند؛ اگر نبودند، Worker یا جایگزین سمت سرور لازم است.
- **Email Routing** تنها ایمیل دریافتی را پوشش می‌دهد.
- **این راهنما جای تست واقعی را نمی‌گیرد**: تا وقتی خرید واقعی، ورود، سبد و کسر موجودی روی دامنهٔ نهایی تست نشده، سایت «آمادهٔ لانچ» نیست.
- هیچ تغییری در DNS، Cloudflare یا هاست در این repository انجام نشده است؛ تمام دستورالعمل‌ها باید روی پنل واقعی اجرا و بکاپ شوند.
