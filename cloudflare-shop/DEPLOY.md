# استقرار روی Cloudflare — فروشگاه کمربند ایرن

این راهنما برای انتشار کامل فروشگاه روی زیرساخت Cloudflare است. هیچ بخشی از این
پروژه به وردپرس یا هر سرویس دیگری وابسته نیست.

---

## ۱. ساخت پایگاه‌دادهٔ D1

```bash
npx wrangler d1 create iren-belt-shop
```

این فرمان یک UUID می‌دهد. آن را در `wrangler.toml` جایگزین کنید:

```toml
[[d1_databases]]
binding = "DB"
database_name = "iren-belt-shop"
database_id = "این-UUID-را-بگذارید"
migrations_dir = "migrations"
```

سپس ساختار و داده‌ها را اعمال کنید:

```bash
npm run db:migrate:remote
npm run db:seed:remote
```

> دستور `db:seed` کاتالوگ را از نو می‌نویسد و کاربران، سفارش‌ها و نشانی‌ها را پاک
> می‌کند. پس از راه‌اندازی اولیه، آن را دوباره اجرا نکنید مگر اینکه عمداً داده‌ها را
> بازنشانی کنید.

## ۲. انتشار

```bash
npm install
npm run build
npx wrangler deploy
```

یا یک‌جا:

```bash
npm run deploy
```

خروجی نهایی روی `https://iren-belt-shop.<subdomain>.workers.dev` در دسترس است.

## ۳. دامنهٔ نهایی

**Workers & Pages → `iren-belt-shop` → Settings → Domains & Routes → Add → Custom domain**

دامنهٔ نهایی را وارد کنید. Cloudflare گواهی SSL را خودکار صادر می‌کند.

پس از اتصال دامنه، این موارد را در کد به‌روزرسانی کنید:

| فایل | مقدار |
|---|---|
| `index.html` → `rel="canonical"` | نشانی دامنهٔ نهایی |
| `index.html` → `og:url` و `og:image` | نشانی دامنهٔ نهایی |
| `wrangler.toml` → `[vars]` | شمارهٔ پشتیبانی و شبکه‌های اجتماعی واقعی |

## ۴. کاربر مدیر

رمز مدیر در فایل seed با الگوریتم PBKDF2 ذخیره شده است. **قبل از انتشار، رمز را
عوض کنید.** ساده‌ترین راه، ساخت یک مدیر جدید از طریق پایگاه‌داده است:

```bash
npx wrangler d1 execute iren-belt-shop --remote --command \
  "INSERT INTO users (name, email, phone, password_hash, salt, role)
   VALUES ('مدیر', 'you@example.com', '', '<HASH>', '<SALT>', 'admin')"
```

مقدار `HASH` و `SALT` را با یک اسکریپت کوچک بسازید:

```bash
node -e "
const { pbkdf2Sync, randomBytes } = require('node:crypto');
const salt = randomBytes(16).toString('hex');
const hash = pbkdf2Sync('YourNewPassword', Buffer.from(salt, 'hex'), 210000, 32, 'sha256').toString('hex');
console.log(hash, salt);
"
```

سپس کاربر قدیمی را حذف کنید:

```bash
npx wrangler d1 execute iren-belt-shop --remote --command \
  "DELETE FROM users WHERE email = 'admin@irenbelt.ir'"
```

## ۵. استقرار خودکار با Workers Builds

**Workers & Pages → `iren-belt-shop` → Settings → Builds**

| فیلد | مقدار |
|---|---|
| Git account | `AvidKiya` |
| Git repository | `Iren-Belt` |
| Git branch | `main` |
| **Build command** | `npm run build` |
| **Deploy command** | `npx wrangler deploy` |
| **Root directory** | `cloudflare-shop` |
| **Build variables and secrets** | `NODE_VERSION` = `22` |

نکته: چون `wrangler.toml` داخل پوشهٔ `cloudflare-shop` است، حتماً **Root directory**
را روی همین پوشه بگذارید؛ در غیر این صورت Wrangler فایل پیکربندی را پیدا نمی‌کند.

پس از هر merge روی `main`، بیلد به‌صورت خودکار اجرا و منتشر می‌شود. برای اینکه
migrationها هم خودکار اجرا شوند، یک workflow جداگانه بسازید یا از
[Cloudflare D1 migrations in CI](https://developers.cloudflare.com/d1/reference/migrations/)
استفاده کنید.

## ۶. تنظیم متغیرهای محیطی (اختیاری)

در **Workers & Pages → `iren-belt-shop` → Settings → Variables and Secrets**:

| متغیر | کاربرد |
|---|---|
| `SUPPORT_PHONE` | شمارهٔ پشتیبانی در هدر و فوتر |
| `SUPPORT_MOBILE` | شمارهٔ همراه پشتیبانی |
| `INSTAGRAM` / `TELEGRAM` / `WHATSAPP` | لینک شبکه‌های اجتماعی |
| `FREE_SHIPPING_THRESHOLD` | مبلغی که بالای آن ارسال رایگان است |
| `STANDARD_SHIPPING` | هزینهٔ عادی ارسال |

مقادیر `[vars]` در `wrangler.toml` جایگزین این‌ها می‌شوند؛ اگر متغیری را در پنل
تعریف کنید، مقدار فایل نادیده گرفته می‌شود.

## ۷. پیش از انتشار نهایی — چک‌لیست

- [ ] رمز مدیر عوض شده است.
- [ ] `ADMIN_EMAIL` در `wrangler.toml` به‌روز است.
- [ ] نشانی canonical و og:image با دامنهٔ نهایی هماهنگ است.
- [ ] `npm run verify` بدون خطا اجرا می‌شود.
- [ ] `node scripts/browser-check.mjs` همهٔ بررسی‌ها را پاس می‌کند.
- [ ] یک سفارش آزمایشی ثبت و رسید آن تأیید شده است.
- [ ] پرداخت آنلاین (در صورت فعال بودن) به درگاه متصل است.

## ۸. اجرای تست‌ها

```bash
npm run db:migrate:local
npm run db:seed:local
npx wrangler dev --port 8787    # در یک ترمینال
npm run build
node scripts/browser-check.mjs  # در ترمینال دیگر
npm run verify                  # بررسی‌های ایستا
```

## ۹. پشتیبان‌گیری

```bash
npx wrangler d1 export iren-belt-shop --remote --output backup.sql
```

این فایل را جایی امن نگه دارید؛ سفارش‌ها و کاربران داخل آن هستند.
