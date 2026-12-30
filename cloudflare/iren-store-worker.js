/**
 * Cloudflare Worker — مسیریابی فروشگاه ایرن (مدل A)
 *
 * جایگزین Origin Rules برای نگاشت مسیرهای دامنهٔ نهایی به هاست WordPress:
 *   /iren-store/*  →  /~kiyaco24/iren-store/*
 *   /*             →  /~kiyaco24/*
 *
 * راهنمای کامل: DEPLOY-CLOUDFLARE.md (بخش ۴)
 * قبل از استفاده: بخش ۲ همان راهنما را بخوانید؛ اگر دامنهٔ اصلی وردپرس با
 * دامنهٔ نهایی فرق داشته باشد، کوکی نشست از بین می‌رود و باید COOKIE_DOMAIN
 * در wp-config.php تنظیم شود.
 */
const DEFAULT_ORIGIN_HOST = 'linux522.centraldnserver.com';
const DEFAULT_ORIGIN_PATH_PREFIX = '/~kiyaco24';

function resolvePath(pathname, prefix) {
  if (pathname === '/iren-store' || pathname === '/iren-store/') return `${prefix}/iren-store/`;
  if (pathname.startsWith('/iren-store/')) return `${prefix}${pathname}`;
  return `${prefix}${pathname}`;
}

export default {
  async fetch(request, env) {
    // The origin can be changed from wrangler.toml without touching the code.
    const originHost = env?.ORIGIN_HOST || DEFAULT_ORIGIN_HOST;
    const originPathPrefix = env?.ORIGIN_PATH_PREFIX || DEFAULT_ORIGIN_PATH_PREFIX;
    const url = new URL(request.url);
    const target = new URL(`https://${originHost}${resolvePath(url.pathname, originPathPrefix)}${url.search}`);

    const headers = new Headers(request.headers);
    headers.set('host', originHost);
    // Cloudflare the real client IP for WordPress/rate-limit logs.
    const clientIp = request.headers.get('cf-connect-ip');
    if (clientIp) headers.set('x-forwarded-for', clientIp);

    const hasBody = !['GET', 'HEAD'].includes(request.method);
    const response = await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
      redirect: 'manual',
    });

    const outHeaders = new Headers();
    for (const [key, value] of response.headers.entries()) {
      if (key.toLowerCase() === 'set-cookie') outHeaders.append(key, value);
      else outHeaders.set(key, value);
    }
    outHeaders.set('x-iren-origin', 'cloudflare-worker');

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: outHeaders,
    });
  },
};
