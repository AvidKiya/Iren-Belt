# پوشهٔ Cloudflare

این پوشه فقط شامل نمونهٔ Worker مسیریابی است. راهنمای کامل و تصمیم‌ها در `../DEPLOY-CLOUDFLARE.md` آمده است.

| فایل | کاربرد |
|---|---|
| `iren-store-worker.js` | جایگزین Origin Rules: نگاشت `/iren-store/*` و بقیهٔ مسیرها به `~kiyaco24` روی هاست، با حفظ همهٔ هدرها و `Set-Cookie` |
| `wrangler.toml` | تنظیم Wrangler برای همین Worker (نام `iren-belt` و متغیرهای `ORIGIN_HOST` / `ORIGIN_PATH_PREFIX`) |

نصب با Wrangler از ریشهٔ مخزن:

```bash
npx wrangler deploy --config cloudflare/wrangler.toml
```

در Cloudflare Workers Builds (اتصال GitHub) فرمان deploy را روی همین دستور بگذارید و
فرمان build را خالی بگذارید؛ این Worker مرحلهٔ build ندارد. برای تغییر هاست مبدأ فقط
مقدار `ORIGIN_HOST` را در `cloudflare/wrangler.toml` عوض کنید.

اگر Origin Rules در پلن Cloudflare شما فعال است، Worker لازم نیست و جدول نگاشت مسیر در بخش ۱ راهنما کافی است.

> Worker در این repository اجرا نمی‌شود؛ آن را در پنل Cloudflare (`Workers & Pages → Workers → Create → Edit code`) بسازید و به دامنهٔ نهایی وصل کنید. قبل از فعال‌سازی، بخش ۲ راهنما (کوکی نشست) و بخش ۱۱ (تست) را کامل بخوانید.
