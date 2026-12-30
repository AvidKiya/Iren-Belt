# راهنمای استقرار فروشگاه ایرن روی هاست WooCommerce

این سند برای انتشار React/Vite در کنار WordPress/WooCommerce روی هاست self-hosted (از جمله میزبان فا/cPanel) است. پیش‌نمایش فعلی `/iren-store/` هنوز از `localStorage` دمو استفاده می‌کند؛ آپلود فایل‌ها به‌تنهایی احراز هویت، سفارش و پرداخت واقعی را فعال نمی‌کند.

> **بلوکرهای قبل از لانچ**
> - محصولات، موجودی و سفارش فقط زمانی واقعی‌اند که WooCommerce و endpointهای سرور فعال باشند. قفل موجودی در React جایگزین transaction/stock validation سرور نیست.
> - در منبع checked-in افزونه `iren-belt-wholesale` ثبت `iren/v1` دیده نمی‌شود. React برای `login`, `register`, `me`, `settings` و `orders` از `/wp-json/iren/v1/` استفاده می‌کند. اگر افزونه deployشده روی هاست این routeها را ثبت نکند، باید افزونه/bridge سرور مناسب اضافه یا فعال شود؛ نباید route فرضی ساخت یا React را به‌عنوان نسخه تولیدی منتشر کرد.
> - محدودسازی تلاش ورود در React فقط برای UX است. محدودسازی واقعی brute-force، secure cookie و nonce validation باید در WordPress/server انجام شود.
> - هیچ تغییر واقعی روی هاست، دیتابیس، درگاه یا DNS در این repository انجام نشده است.

## ۰. کدام هاست؟ (قبل از هر کاری مشخص کنید)

دو محیط متفاوت وجود دارد و قرارداد یکسانی ندارند:

| محیط | وضعیت فعلی | چه چیزی ممکن است |
|---|---|---|
| **HostIran (cPanel, self-hosted)** | WordPress 7.2 + WooCommerce 11.4.2 در `public_html`، مسیر app `…/~kiyaco24/iren-store/` | تنها گزینه‌ای که Store API و افزونه Iren را دارد؛ این راهنما برای همین محیط است |
| **WordPress.com (`irenbelt.wordpress.com`)** | سایت تازه و خالی (فقط «Hello World!» و صفحه About، بدون محصول و بدون رسانه) | افزونه دلخواه و WooCommerce قابل نصب نیست؛ فقط محتوا/میان‌بر/تغییر ظاهر. برای فروشگاه React باید روی هاست جدا ساخته و اینجا فقط لینک/معرفی شود |

اگر قرار است فروشگاه روی WordPress.com باشد، مسیر کار عوض می‌شود: باید محصولات، موجودی و پرداخت در یک WooCommerce self-hosted (یا سرویس فروشگاهی دیگر) بماند و این سایت صرفا ویترین/landing باشد. تا وقتی این تصمیم قطعی نشده، آپلود فایل‌های React روی هاست HostIran انجام نشود.

اگر دامنهٔ نهایی قرار است از پشت **Cloudflare** سرو شود (پراکسی، WAF، کش، Access)، تنظیمات DNS/SSL/کش/Rate limit و نگاشت مسیر در `DEPLOY-CLOUDFLARE.md` آمده است. آن سند مکمل این راهنماست و باید کنار هم خوانده شود.

## ۱. قبل از آپلود: بکاپ و rollback

1. در cPanel از **Backup → Full Backup** و همچنین از دیتابیس WordPress خروجی SQL بگیرید. فایل‌های `wp-content` و `.htaccess` فعلی را در یک پوشه موقت کپی کنید.
2. نسخه WooCommerce، WordPress، PHP و افزونه‌های پرداخت را یادداشت کنید و بروزرسانی‌ها را ابتدا روی staging تست کنید.
3. آدرس فعلی `https://linux522.centraldnserver.com/~kiyaco24/` و مسیر app را یادداشت کنید. دامنه نهایی و HTTPS را قبل از انتشار مشخص کنید.
4. اگر سایت فعال است، انتشار را در ساعات کم‌ترافیک و با صفحه maintenance انجام دهید؛ promise zero-downtime بدون staging و rollback وجود ندارد.

## ۲. ساخت نسخه React

```bash
npm ci
npm run build
```

`dist/index.html` منبع حقیقت است. به‌دلیل `emptyOutDir:false`، bundleهای قدیمی ممکن است در `dist/assets` بمانند؛ فقط فایل‌هایی را آپلود کنید که در `index.html` فعلی مرجع شده‌اند. `node_modules`، `/tmp` و ZIPهای release را در پوشه app آپلود نکنید.

## ۳. دقیقا چه چیزی کجا آپلود شود

فرض می‌کنیم app در همان مسیر فعلی یعنی **`/~kiyaco24/iren-store/`** باشد. در File Manager پوشه‌ای را باز کنید که URL آن همین مسیر است؛ اگر مسیر واقعی filesystem شما متفاوت است، مقصد را بر اساس URL موجود انتخاب کنید و ریشه WordPress (`public_html`) را بازنویسی نکنید.

| فایل/پوشه محلی | مقصد روی هاست | توضیح |
|---|---|---|
| `dist/index.html` | `…/~kiyaco24/iren-store/index.html` | فقط پس از بکاپ، فایل index موجود app را جایگزین کنید |
| فایل‌های JS/CSS مرجع‌شده در `dist/index.html` | `…/~kiyaco24/iren-store/assets/` | نام hashed فعلی را از index بردارید؛ bundle قدیمی را حذف نکنید مگر با بکاپ |
| `dist/images/` (در صورت وجود) | `…/~kiyaco24/iren-store/images/` | تصاویر محصول/برند |
| `dist/favicon.svg` | `…/~kiyaco24/iren-store/favicon.svg` | favicon |
| `dist/og-image.png` | `…/~kiyaco24/iren-store/og-image.png` | تصویر پیش‌نمایش لینک، توصیه ۱۲۰۰×۶۳۰ |
| `dist/robots.txt` | ریشه دامنه، معمولاً `public_html/robots.txt` | بعد از جایگزینی دامنه و sitemap نهایی؛ روی robots موجود SEO plugin بازنویسی نکنید |
| `dist/sitemap.xml` | `public_html/sitemap.xml` یا مسیر اعلام‌شده در robots | فقط URLهای canonical و محصولات منتشرشده را نگه دارید |

### بستهٔ آمادهٔ آپلود

`release/iren-belt-storefront.zip` خروجی build فعلی را با دو مقصد جدا بسته‌بندی می‌کند و دستورالعمل داخل `README-UPLOAD.txt` قرار دارد:

```text
README-UPLOAD.txt        ← همین راهنما و چک‌لیست
iren-store/              ← محتوای app: index.html، assets/، images/، favicon.svg، og-image.png
domain-root/             ← robots.txt و sitemap.xml برای ریشه دامنه
```

در `iren-store/assets/` همهٔ bundleها قرار می‌گیرند — هم آن‌هایی که در `index.html` مرجع شده‌اند و هم chunkهای lazy (پنل مدیریت، پشتیبانی، پرداخت). بعد از آپلود، `README-UPLOAD.txt` را بخوانید و مسیرهای REST را تست کنید.

#### فایل‌هایی که باید هنگام جایگزینی دامنهٔ نهایی ویرایش شوند

بستهٔ فعلی با نشانی هاست آزمایشی ساخته شده است
(`https://linux522.centraldnserver.com/~kiyaco24/iren-store/`). پیش از انتشار نهایی
این فایل‌ها را ویرایش کنید — هم در مخزن (`npm run build` دوباره بگیرید) و هم در
فایل‌های داخل بسته:

| فایل | مقداری که باید عوض شود |
|---|---|
| `index.html` → `<link rel="canonical">` | نشانی پایهٔ دامنهٔ نهایی |
| `index.html` → `<meta property="og:url">` | نشانی پایهٔ دامنهٔ نهایی |
| `index.html` → `<meta property="og:image">` | نشانی `og-image.png` روی دامنهٔ نهایی |
| `index.html` → `<meta name="twitter:image">` | نشانی `og-image.png` روی دامنهٔ نهایی |
| `index.html` → بلوک `window.IREN_WOO` (اختیاری) | `siteUrl` دامنهٔ نهایی و در صورت نیاز `router: 'browser'` |
| `domain-root/robots.txt` | خط `Sitemap:` و مسیرهای `Disallow` |
| `domain-root/sitemap.xml` | همهٔ `<loc>`ها |

`robots.txt` و `sitemap.xml` در ریشه دامنه برای موتورهای جستجو خوانده می‌شوند؛ قرار دادن آن‌ها فقط داخل `iren-store` کافی نیست. اگر نشانی پوشهٔ app روی دامنهٔ نهایی عوض شود (مثلاً از `/iren-store/` به `/`)، مسیرهای `Disallow` و همهٔ `<loc>`ها هم باید همان‌جا تغییر کنند.

## ۴. تنظیمات لازم در WordPress و WooCommerce

این مراحل در **wp-admin همان هاست** انجام می‌شود، نه در React:

1. **SSL و آدرس‌ها:** HTTPS را فعال کنید؛ در **Settings → General**، `WordPress Address` و `Site Address` را HTTPS و دامنه نهایی قرار دهید. mixed content و redirect HTTP→HTTPS را تست کنید.
2. **Permalinks:** **Settings → Permalinks → Post name** را انتخاب و ذخیره کنید. برای clean URLs React، rewrite به `iren-store/index.html` نیاز است؛ دستور نمونه در بخش SEO آمده است.
3. **WooCommerce pages:** صفحات Shop، Cart، Checkout و My Account را در **WooCommerce → Settings → Advanced** بررسی کنید.
4. **Currency:** واحد پول را Iranian Toman (`IRT`) و format قیمت را با React هماهنگ کنید.
5. **Stock:** **WooCommerce → Settings → Products → Inventory** را فعال کنید؛ Manage stock، stock status، low-stock threshold و backorders را مطابق سیاست فروشگاه تنظیم کنید. برای هر product و variation، SKU، quantity و Manage stock را در **Products** وارد کنید. React نباید quantity یا قیمت را از localStorage بگیرد.
6. **Orders:** وضعیت‌های order و stock reduction را در WooCommerce بررسی کنید. کسر موجودی و قفل/validation نهایی باید توسط WooCommerce انجام شود، نه با شمارش React.
7. **Users/roles:** ثبت‌نام چندکاربری و نقش‌های `customer`، `iren_pending`، `iren_colleague` و مدیران را در افزونه Iren/WordPress فعال کنید. فقط همکار `approved` قیمت عمده ببیند. حساب‌های demo را برای تولید استفاده نکنید.
8. **Theme/plugins:** قالب و افزونه Iren را از **Appearance → Themes** و **Plugins → Add New → Upload Plugin** نصب/فعال کنید. ZIPهای release فعلی ممکن است قدیمی باشند؛ قبل از آپلود تاریخ/محتوا را بررسی کنید.

## ۵. قرارداد REST که هاست باید ارائه دهد

قبل از لانچ این GETها را در مرورگر/curl تست کنید:

- `/wp-json/wc/store/v1/products`
- `/wp-json/wc/store/v1/products/categories`
- `/wp-json/wc/store/v1/cart`
- `/wp-json/iren/v1/me`
- `/wp-json/iren/v1/settings`
- `/wp-json/iren/v1/orders` (برای کاربر لاگین‌شده)

و POSTهای `cart/add-item`، `cart/update-item`، `cart/remove-item`، `checkout` و `iren/v1/login`، `register`، `logout` را فقط در محیط تست با داده غیرحقیقی آزمایش کنید. Store API باید `Nonce` و `Cart-Token` را از طریق response headers برگرداند و cookie session را بپذیرد. `/iren/v1/orders` باید فقط سفارش‌های کاربر لاگین‌شده را برگرداند.

اگر هر route `404` است، مشکل را در افزونه/bridge سرور حل کنید؛ React fallback نباید سفارش یا پرداخت دمو بسازد. CORS فقط برای same-origin یا دامنه‌های Explicit مجاز با `credentials: include` تنظیم شود؛ `Access-Control-Allow-Origin: *` با credential session مناسب نیست.

## ۶. درگاه‌های ایرانی پرداخت

1. افزونه معتبر زرین‌پال، IDPay یا درگاه موردنظر را در **Plugins** نصب و فعال کنید. Merchant ID/API key را فقط در تنظیمات همان افزونه WooCommerce وارد کنید؛ هرگز در React، `localStorage` یا repository قرار ندهید.
2. در **WooCommerce → Settings → Payments** درگاه را فعال و webhook/return URL را مطابق مستندات همان افزونه تنظیم کنید. ابتدا sandbox/test و سپس live credential را تست کنید.
3. `GET /wp-json/wc/store/v1/cart` باید `payment_methods` فعال را برگرداند. React فقط همان IDs را استفاده می‌کند و gateway جدیدی invent نمی‌کند.
4. درگاه‌های demo، کارت‌به‌کارت، رسید دستی و روش‌های manual را در حالت WooCommerce غیرفعال کنید. COD فقط در صورتی بماند که واقعاً قصد پرداخت در محل دارید.
5. اگر `payment_methods` خالی است، React پیام «درگاه فعال نیست» می‌دهد و دکمه checkout را غیرفعال می‌کند. یک تست خرید واقعی با مبلغ کم و refund/test mode انجام دهید.

## ۷. امنیت سرور (الزامی قبل از لانچ)

- cookieهای auth را با `Secure`، `HttpOnly` و `SameSite` مناسب فعال کنید؛ nonce را در سرور verify کنید.
- محدودسازی تلاش ورود را روی سرور با افزونه Limit Login Attempts یا hook `wp_login_failed` فعال کنید؛ lockout را طوری تنظیم کنید که مدیر را قفل نکند.
- 2FA برای مدیران، گذرواژه قوی، least privilege و غیرفعال‌سازی XML-RPC در صورت عدم نیاز را لحاظ کنید.
- ورودی‌ها را با `sanitize_text_field`، `sanitize_email`، `sanitize_user` و validation مناسب در سرور پاک‌سازی کنید. خطای ورود را generic نگه دارید و logهای حساس/رمز را فعال نکنید.
- WordPress، WooCommerce، قالب و افزونه‌ها را بروز نگه دارید و backup خودکار داشته باشید.

## ۸. SEO و clean URLs

- `IrenSeo` title/description، canonical، Open Graph، Twitter card و JSON-LD Organization/WebSite/Product را پویا می‌سازد. برای product، price/availability از داده WooCommerce می‌آید.
- `public/favicon.svg` و `public/og-image.png` را آپلود کنید؛ تصویر OG نهایی را با برند و ابعاد ۱۲۰۰×۶۳۰ جایگزین/بهینه کنید.
- `robots.txt` و `sitemap.xml` را با دامنه نهایی به‌روز کنید و product URLs منتشرشده را به sitemap اضافه کنید. صفحات cart/checkout/account/payment را noindex کنید.
- برای محصولات، sitemap وردپرس (`/wp-sitemap.xml` و `wp-sitemap-posts-product-1.xml`) خودکار است؛ آن را در `robots.txt` با خط `Sitemap:` معرفی کنید یا فایل `sitemap.xml` را بعد از انتشار محصولات با URLهای canonical بازسازی کنید.
- برای canonical و sitemap، clean URLs توصیه می‌شود. نمونه rewrite برای app (پس از بکاپ `.htaccess` و در صورت اجازه `AllowOverride`):

```apache
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase /~kiyaco24/iren-store/
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteCond %{REQUEST_FILENAME} !-d
  RewriteRule ^ index.html [L]
</IfModule>
```

قانون rewrite بالا صفحه را به `index.html` می‌رساند. چون اپ به‌صورت پیش‌فرض با hash router اجرا می‌شود، یک لینک تمیز مثل `/iren-store/product/classic-brown` باید قبل از سرو شدن صفحه به فرم hash تبدیل شود؛ این کار در `public/.htaccess` انجام می‌شود:

```apache
RewriteRule ^(shop|product|cart|checkout|support|login|register|my-account|colleague-request|payment|admin)(/.*)?$ ./#/$1$2 [R=302,L]
```

اگر هاست این قانون را اجرا نکند، خود اپ هم در `index.html` لینک تمیز را به فرم hash منتقل می‌کند؛ پس بازدیدکننده در هر دو حالت به صفحهٔ درست می‌رسد.

برای فعال‌کردن BrowserRouter در نسخه تولیدی، دو کار لازم است: اول بیلد با base مطلق گرفته شود و بعد تنظیم زیر قبل از script module در `iren-store/index.html` قرار گیرد (مقدار `siteUrl` را تغییر دهید):

```bash
npm run build:root   # به‌جای npm run build — مسیرهای دارایی را مطلق می‌سازد
```

```html
<script>
  window.IREN_WOO = Object.assign(window.IREN_WOO || {}, {
    siteUrl: 'https://example.com/~kiyaco24/iren-store/',
    router: 'browser'
  });
</script>
```

بدون این تنظیم، رفتار hash برای سازگاری حفظ می‌شود. اگر از hash استفاده می‌کنید، آن را فقط برای تست در نظر بگیرید؛ hash برای canonical/sitemap مناسب نیست و باید clean URLs را قبل از لانچ فعال کنید.

> نکته: در حالت `router: 'browser'` حتماً `npm run build:root` را استفاده کنید. در بیلد نسبی (پیش‌فرض) مسیر دارایی‌ها نسبی به پوشهٔ نصب هستند و در آدرس‌های تمیز عمیق مثل `/product/classic-brown` پیدا نمی‌شوند.

## ۹. دامنه، ایمیل و cron

- DNS دامنه نهایی را A/CNAME کنید و SSL را دوباره تست کنید؛ redirectهای قدیمی و canonicalها را بررسی کنید.
- ایمیل مدیر WordPress و ایمیل سفارش/ریست گذرواژه را تنظیم کنید. برای delivery مطمئن از SMTP authenticated plugin استفاده کنید و یک ایمیل تست دریافت کنید؛ صرف `wp_mail` تضمین delivery نیست.
- WP-Cron را بررسی کنید. اگر WP-CLI در هاست فعال است، scheduled actions را با دستور زیر تست کنید و مسیر را با مسیر واقعی WordPress جایگزین کنید:

```bash
wp cron event run --due-now --path=/home/USER/public_html
```

اگر WP-CLI ندارید، از پشتیبانی میزبان فا برای اجرای cron سیستم/سرویس scheduled actions درخواست کنید؛ دستور را حدس نزنید. cron برای payment callbacks، ارسال ایمیل و cleanup مهم است.

## ۱۰. چک‌لیست قبل از لانچ

- [ ] بکاپ فایل+دیتابیس و rollback تست شده است.
- [ ] SSL، دامنه، WordPress/Site Address و canonicalها درست‌اند.
- [ ] محصولات، variations، SKU، price و stock در WooCommerce وارد شده‌اند.
- [ ] دو کاربر هم‌زمان سبد می‌سازند؛ خرید آخرین موجودی توسط کاربر دوم رد می‌شود و پیام واضح نشان می‌دهد.
- [ ] چند حساب customer/colleague/pending/admin به‌درستی جدا شده‌اند و سفارش هر کاربر فقط برای خودش است.
- [ ] رمز در `localStorage` حالت WooCommerce وجود ندارد؛ ورود ناموفق generic است و rate limit سرور تست شده است.
- [ ] درگاه واقعی در `payment_methods` هست؛ کارت‌به‌کارت/demo غیرفعال است و پرداخت test/live + refund تست شده است.
- [ ] ایمیل سفارش، ریست گذرواژه و cron تست شده‌اند.
- [ ] robots/sitemap/OG/Twitter/favicon و JSON-LD با crawler تست شده‌اند.
- [ ] موبایل، مرورگرها، cache، performance و uptime monitoring بررسی شده‌اند.
- [ ] یک خرید واقعی با مبلغ کم انجام و سفارش/موجودی/ایمیل/refund تایید شده است.

تا وقتی موارد server-side بالا تایید نشده‌اند، سایت را «آماده لانچ» نکنید.
