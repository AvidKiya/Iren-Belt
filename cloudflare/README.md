# پوشهٔ Cloudflare

این پوشه فقط شامل نمونهٔ Worker مسیریابی است. راهنمای کامل و تصمیم‌ها در `../DEPLOY-CLOUDFLARE.md` آمده است.

| فایل | کاربرد |
|---|---|
| `iren-store-worker.js` | جایگزین Origin Rules: نگاشت `/iren-store/*` و بقیهٔ مسیرها به `~kiyaco24` روی هاست، با حفظ همهٔ هدرها و `Set-Cookie` |

اگر Origin Rules در پلن Cloudflare شما فعال است، Worker لازم نیست و جدول نگاشت مسیر در بخش ۱ راهنما کافی است.

> Worker در این repository اجرا نمی‌شود؛ آن را در پنل Cloudflare (`Workers & Pages → Workers → Create → Edit code`) بسازید و به دامنهٔ نهایی وصل کنید. قبل از فعال‌سازی، بخش ۲ راهنما (کوکی نشست) و بخش ۱۱ (تست) را کامل بخوانید.
