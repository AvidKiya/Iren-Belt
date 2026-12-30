# چک‌لیست لانچ فروشگاه ایرن

نسخهٔ بسته: **v2.1.0** · تاریخ: 2026-12-30

راهنمای کامل: `DEPLOY-WOOCOMMERCE.md` (وردپرس/ووکامرس) و `DEPLOY-CLOUDFLARE.md` (کلودفلر).
این فایل فقط ترتیب کارها و مقادیری است که باید کپی شوند.

---

## ۱. بسته‌ها

| فایل | مقصد |
|---|---|
| `iren-belt-storefront.zip` → `iren-store/` | پوشهٔ app روی هاست، مثلاً `public_html/~kiyaco24/iren-store/` |
| `iren-belt-storefront.zip` → `domain-root/` | ریشهٔ دامنه (`public_html/`) برای `robots.txt` و `sitemap.xml` |
| `iren-belt-theme.zip` | `wp-content/themes/iren-belt` |
| `iren-belt-wholesale.zip` | `wp-content/plugins/iren-belt-wholesale` |

نکته: در `iren-store/assets/` **همهٔ** bundleها هستند؛ هم آن‌هایی که در `index.html`
مرجع شده‌اند و هم chunkهای lazy (پنل مدیریت، پشتیبانی، پرداخت).

## ۲. قبل از آپلود

- [ ] از پوشهٔ app و فایل `.htaccess` فعلی بکاپ بگیرید.
- [ ] از دیتابیس وردپرس خروجی SQL بگیرید (`cPanel → Backup → Full Backup`).

## ۳. جایگزینی دامنهٔ نهایی

بستهٔ فعلی با نشانی هاست آزمایشی ساخته شده است:
`https://linux522.centraldnserver.com/~kiyaco24/iren-store/`

این فایل‌ها را ویرایش کنید (هم در مخزن و هم در فایل‌های داخل بسته):

| فایل | مقدار |
|---|---|
| `index.html` → `<link rel="canonical">` | `https://DOMAIN/` |
| `index.html` → `<meta property="og:url">` | `https://DOMAIN/` |
| `index.html` → `<meta property="og:image">` | `https://DOMAIN/og-image.png` |
| `index.html` → `<meta name="twitter:image">` | `https://DOMAIN/og-image.png` |
| `index.html` → بلوک `window.IREN_WOO` | `siteUrl: 'https://DOMAIN/'` و در صورت نیاز `router: 'browser'` |
| `domain-root/robots.txt` | خط `Sitemap:` و مسیرهای `Disallow` |
| `domain-root/sitemap.xml` | همهٔ `<loc>`ها |

اگر مسیر app روی دامنهٔ نهایی `/iren-store/` می‌ماند، فقط دامنه را عوض کنید؛ اگر به `/`
منتقل می‌شود، مسیرهای `Disallow` و همهٔ `<loc>`ها هم باید همان‌جا تغییر کنند.

## ۴. حالت نشانی (Routing)

**پیش‌فرض — hash router** (یک بیلد در هر زیرپوشه‌ای کار می‌کند):

```
https://example.com/iren-store/#/shop
```

قانون `.htaccess` داخل بسته لینک تمیز (مثل `/iren-store/product/classic-brown`) را به فرم
hash تبدیل می‌کند تا بازدیدکننده به صفحهٔ درست برسد و دارایی‌ها از پوشهٔ نصب بارگذاری شوند.

**آدرس تمیز** (برای canonical و sitemap مناسب‌تر است):

1. بیلد را با `npm run build:root` بگیرید (مسیرهای دارایی مطلق می‌شوند).
2. در `index.html` قبل از اسکریپت module:

```html
<script>
  window.IREN_WOO = Object.assign(window.IREN_WOO || {}, {
    siteUrl: 'https://example.com/iren-store/',
    router: 'browser'
  });
</script>
```

3. قانون rewrite موجود در `.htaccess` را نگه دارید.

## ۵. Cloudflare Workers Builds — تنظیمات دقیق

### ۵.۱ اتصال مخزن (فقط یک‌بار)

**Workers & Pages → `iren-belt` → Settings → Builds → Connect**

| فیلد | مقدار |
|---|---|
| Git account | `AvidKiya` |
| Git repository | `Iren-Belt` |
| Git branch | `main` |

نام Worker در پنل باید دقیقاً `iren-belt` باشد — همان نامی که در `name = "iren-belt"`
داخل `wrangler.toml` آمده. ناهماهنگی نام، خطای `7003` یا انتشار روی Worker اشتباه
می‌دهد.

### ۵.۲ Build Configuration (کپی-کردنی)

**Workers & Pages → `iren-belt` → Settings → Builds → Build Configuration**

| فیلد | مقدار |
|---|---|
| Build command | *خالی بگذارید* |
| Deploy command | `npx wrangler deploy` |
| Preview command | `npx wrangler preview` (پیش‌فرض) |
| Root directory | `/` |
| Git branch | `main` |
| Build variables and secrets | `NODE_VERSION` = `22` |
| API token | پیش‌فرض Cloudflare |
| Environment variables (runtime) | *خالی* |

- **Build command خالی:** این Worker فایل `dist/` نمی‌سازد؛ فقط اسکریپت Worker را
  آپلود می‌کند. گذاشتن `npm run build` بی‌فایده است.
- **Root directory = `/`:** فایل `wrangler.toml` ریشه است و
  `main = "cloudflare/iren-store-worker.js"` از همان‌جا resolve می‌شود.
- **Wrangler پین شده:** `wrangler@4.177.0` در `package.json` است و Cloudflare از
  همین نسخه استفاده می‌کند.
- **متغیرهای runtime را دست نزنید:** `ORIGIN_HOST` و `ORIGIN_PATH_PREFIX` در
  `wrangler.toml` هستند؛ افزودنشان در پنل مقدار فایل را بی‌اثر می‌کند.

### ۵.۳ ذخیره و اجرا

1. **Save** را بزنید.
2. **Deployments → View build history** → کنار بیلد **⋯ → Retry build**.
3. لاگ را کامل بخوانید.

| خطای لاگ | راه‌حل |
|---|---|
| `Missing entry-point: The entry-point should be specified via the command line ... or the main config field` | Root directory را `/` کنید |
| `No such file or directory: wrangler.toml` | Root directory را اصلاح کنید |
| `Could not route to .../workers/services/<name> [code: 7003]` | نام Worker در پنل = `iren-belt`؛ `account_id` را از `wrangler.toml` حذف کنید |
| `Workers deployments require a Workers plan` | Workers Paid لازم است یا از Origin Rules استفاده کنید |
| `npm ERR! command not found: wrangler` | deploy command: `npx --yes wrangler@latest deploy` |
| `Authentication error [code: 10000]` | در Build Configuration روی **Create new token** بزنید |
| `Failed: The build token selected for this build has been deleted or rolled` | یک API token تازه بسازید و ذخیره کنید |

### ۵.۴ انتشار بدون پنل (اختیاری)

```bash
export CLOUDFLARE_API_TOKEN="<token>"
npm run deploy:worker:dry      # صحت bundle بدون آپلود
npm run deploy:worker          # انتشار واقعی
unset CLOUDFLARE_API_TOKEN
```

## ۶. آپلود

- [ ] محتوای `iren-store/` → پوشهٔ app روی هاست.
- [ ] محتوای `domain-root/` → ریشهٔ دامنه.
- [ ] قالب و افزونه را در مسیرهای وردپرس باز کنید و از پنل فعال کنید.
- [ ] **Settings → Permalinks** را یک‌بار ذخیره کنید تا `/iren-login/` فعال شود.

## ۷. تست بعد از انتشار

در مرورگر باز کنید و خروجی را بررسی کنید:

- [ ] `/wp-json/wc/store/v1/products`
- [ ] `/wp-json/wc/store/v1/products/categories`
- [ ] `/wp-json/wc/store/v1/cart`
- [ ] `/wp-json/iren/v1/me`
- [ ] `/wp-json/iren/v1/settings`
- [ ] `/wp-json/iren/v1/orders` (با کاربر لاگین‌شده)
- [ ] صفحهٔ محصول، سبد، تسویه و پشتیبانی در مرورگر واقعی
- [ ] یک لینک تمیز مثل `/iren-store/product/classic-brown`
- [ ] ورود با حساب واقعی وردپرس و ثبت یک سفارش آزمایشی

## ۸. پس از انتشار

- [ ] SSL، دامنه، آدرس‌های وردپرس و canonicalها درست‌اند.
- [ ] `robots.txt` و `sitemap.xml` از ریشهٔ دامنه با دامنهٔ نهایی سرو می‌شوند.
- [ ] OG/Twitter/favicon و JSON-LD با یک crawler تست شده‌اند.
- [ ] Cloudflare: کش `assets/` یک‌ساله و `index.html` بدون کش.
- [ ] نسخهٔ پشتیبان قبل از هر انتشار بعدی نگه داشته شده باشد.
