/** Persian-friendly formatting helpers. */

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

/** Convert Latin digits inside a string to Persian digits. */
export function toFa(value) {
  return String(value).replace(/\d/g, (digit) => FA_DIGITS[Number(digit)]);
}

/** Format a Toman amount with thousands separators. */
export function money(value) {
  const number = Number(value) || 0;
  return toFa(number.toLocaleString('en-US'));
}

/** A short relative date in Persian. */
export function dateFa(value) {
  if (!value) return '';
  const raw = String(value).includes('T') ? value : `${String(value).replace(' ', 'T')}Z`;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return '';
  const diff = Date.now() - date.getTime();
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (diff < minute) return 'همین الان';
  if (diff < hour) return `${toFa(Math.floor(diff / minute))} دقیقه پیش`;
  if (diff < day) return `${toFa(Math.floor(diff / hour))} ساعت پیش`;
  if (diff < 7 * day) return `${toFa(Math.floor(diff / day))} روز پیش`;
  return date.toLocaleDateString('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' });
}

export function dateTimeFa(value) {
  if (!value) return '';
  const raw = String(value).includes('T') ? value : `${String(value).replace(' ', 'T')}Z`;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('fa-IR', {
    year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

/** The Persian digits of a number, without separators. */
export function digits(value) {
  return toFa(value);
}

/** Percentage saved on a product. */
export function discountPercent(price, oldPrice) {
  if (!oldPrice || oldPrice <= price) return 0;
  return Math.round(((oldPrice - price) / oldPrice) * 100);
}
