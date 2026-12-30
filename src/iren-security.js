export const IREN_LOGIN_ERROR = 'نام کاربری یا گذرواژه صحیح نیست یا نوع حساب انتخاب‌شده درست نیست.';
export const IREN_LOGIN_RATE_LIMIT = 'تعداد تلاش‌های ورود بیش از حد است. لطفاً چند دقیقه بعد دوباره تلاش کنید.';

const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/g;

/** Keep user-provided text inert before it is rendered or sent to WordPress. */
export function cleanIrenText(value, maxLength = 240) {
  return String(value ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(CONTROL_CHARACTERS, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function cleanIrenUsername(value) {
  return cleanIrenText(value, 100).replace(/\s+/g, '');
}

export function normalizeIrenDigits(value) {
  return String(value ?? '')
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
}

export function validateIrenLogin(username, password) {
  if (!username || username.length > 100 || !password || password.length < 8 || password.length > 128) {
    return IREN_LOGIN_ERROR;
  }
  return '';
}

export function validateIrenRegistration(data = {}) {
  const name = cleanIrenText(data.name, 120);
  const username = cleanIrenUsername(data.username);
  const email = cleanIrenText(data.email, 254).toLowerCase();
  const phone = cleanIrenText(data.phone, 40);
  const password = String(data.password || '');
  if (!name || !username || !email || !phone || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'نام، نام کاربری، ایمیل معتبر و شماره موبایل را کامل کنید.';
  }
  if (!/^[A-Za-z0-9_.@-]+$/.test(username)) {
    return 'نام کاربری فقط می‌تواند شامل حروف لاتین، عدد و . _ @ - باشد.';
  }
  const digits = normalizeIrenDigits(phone).replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) return 'شماره موبایل معتبر نیست.';
  if (password.length < 8 || password.length > 128) return 'گذرواژه باید بین ۸ تا ۱۲۸ کاراکتر باشد.';
  if (password !== data.confirmPassword) return 'تکرار گذرواژه یکسان نیست.';
  return '';
}

/** Do not expose whether a username exists or which server field failed. */
/** Validate the fields required by the React checkout before sending them. */
export function validateIrenCheckoutAddress(address = {}, { shipping = false } = {}) {
  const email = cleanIrenText(address.email, 254).toLowerCase();
  const phoneDigits = normalizeIrenDigits(cleanIrenText(address.phone, 40)).replace(/\D/g, '');
  if (!cleanIrenText(address.first_name, 100) || !cleanIrenText(address.last_name, 100)
    || !cleanIrenText(address.address_1, 240) || !cleanIrenText(address.city, 120)
    || !cleanIrenText(address.state, 120) || !cleanIrenText(address.postcode, 20)
    || !cleanIrenText(address.country, 10)) {
    return 'نام، آدرس، شهر، استان و کد پستی را کامل کنید.';
  }
  if (!shipping && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'ایمیل معتبر وارد کنید.';
  }
  if (phoneDigits.length < 8 || phoneDigits.length > 15) {
    return 'شماره موبایل معتبر نیست.';
  }
  return '';
}

export function publicIrenAuthError(error) {
  if (Number(error?.status) === 429) return IREN_LOGIN_RATE_LIMIT;
  if ([400, 401, 403, 404, 422].includes(Number(error?.status))) return IREN_LOGIN_ERROR;
  return 'اتصال به سرور احراز هویت برقرار نشد. لطفاً دوباره تلاش کنید.';
}

export function publicIrenError(error, fallback = 'عملیات روی سرور انجام نشد. لطفاً دوباره تلاش کنید.', { exposeMessage = false } = {}) {
  const status = Number(error?.status);
  const serverMessage = String(error?.message || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 240);
  // Cart/checkout callers explicitly opt in to a safe server message. Auth,
  // registration and order endpoints keep the generic/public error policy.
  if (exposeMessage && serverMessage && [400, 409, 412, 422].includes(status)) return serverMessage;
  if (status === 404) return 'بخشی از سرویس WooCommerce در سرور در دسترس نیست. تنظیمات افزونه را بررسی کنید.';
  if (status === 409 || status === 412) return 'سبد خرید یا موجودی تغییر کرده است. سبد را بازبینی کنید.';
  if (status === 422) return 'اطلاعات ارسال‌شده معتبر نیست. فرم را بررسی و دوباره تلاش کنید.';
  if (status >= 500) return 'سرور موقتاً در دسترس نیست. لطفاً چند لحظه بعد دوباره تلاش کنید.';
  return fallback;
}

/** Payment gateways may redirect off-site, but never to a script/data URL. */
export function safeIrenRedirect(value) {
  try {
    const url = new URL(String(value || ''));
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

/**
 * A small browser-side backoff for UX. This is not a substitute for the
 * server-side login throttling required in DEPLOY-WOOCOMMERCE.md.
 */
export function createIrenLoginRateLimiter({ maxFailures = 5, windowMs = 5 * 60 * 1000, lockMs = 60 * 1000 } = {}) {
  const attempts = new Map();
  const keyFor = (username) => cleanIrenUsername(username).toLowerCase();
  const entryFor = (username, now) => {
    const key = keyFor(username);
    if (!attempts.has(key)) attempts.set(key, { startedAt: now, failures: [], lockedUntil: 0 });
    return attempts.get(key);
  };
  return {
    check(username, now = Date.now()) {
      const entry = entryFor(username, now);
      if (entry.lockedUntil > now) return { allowed: false, message: IREN_LOGIN_RATE_LIMIT };
      if (entry.lockedUntil) {
        entry.failures = [];
        entry.lockedUntil = 0;
        entry.startedAt = now;
      }
      if (now - entry.startedAt > windowMs) {
        entry.startedAt = now;
        entry.failures = [];
      }
      if (entry.failures.length >= maxFailures) {
        entry.lockedUntil = now + lockMs;
        return { allowed: false, message: IREN_LOGIN_RATE_LIMIT };
      }
      return { allowed: true, message: '' };
    },
    fail(username, now = Date.now()) {
      const entry = entryFor(username, now);
      if (entry.lockedUntil > now) return true;
      if (entry.lockedUntil || now - entry.startedAt > windowMs) {
        entry.failures = [];
        entry.lockedUntil = 0;
        entry.startedAt = now;
      }
      entry.failures.push(now);
      if (entry.failures.length >= maxFailures) entry.lockedUntil = now + lockMs;
      return entry.lockedUntil > now;
    },
    reset(username) { attempts.delete(keyFor(username)); },
  };
}
