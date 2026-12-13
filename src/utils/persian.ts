const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

/**
 * Converts all Latin (0-9) and Eastern Arabic-Indic digits to standard Persian digits (۰-۹).
 */
export function toPersianDigits(input: string | number): string {
  return String(input)
    .replace(/[0-9]/g, (d) => PERSIAN_DIGITS[Number(d)])
    .replace(/[٠-٩]/g, (d) => PERSIAN_DIGITS[d.charCodeAt(0) - 0x0660]);
}

/**
 * Formats seconds as MM:SS (or H:MM:SS if >= 1 hour) in Persian digits.
 */
export function formatPersianTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '۰۰:۰۰';
  }
  const totalSec = Math.floor(seconds);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  const formatted =
    hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;

  return toPersianDigits(formatted);
}

/**
 * Formats playback rate (e.g. 1.25 -> ۱٫۲۵×).
 */
export function formatPlaybackRate(rate: number): string {
  const formatted = Number.isInteger(rate)
    ? String(rate)
    : rate.toFixed(2).replace(/0$/, '').replace('.', '٫');
  return `${toPersianDigits(formatted)}×`;
}

/**
 * Formats millisecond sync offset in Persian (e.g. +50ms -> +۵۰ میلی‌ثانیه).
 */
export function formatSyncOffset(ms: number): string {
  if (ms === 0) return '۰ میلی‌ثانیه';
  const sign = ms > 0 ? '+' : '−';
  return `${sign}${toPersianDigits(Math.abs(ms))} میلی‌ثانیه`;
}

/**
 * Normalizes Persian/Arabic characters and numerals for reliable search matching.
 */
export function normalizePersianSearch(text: string): string {
  return text
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/أ|إ|آ/g, 'ا')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // strip Arabic diacritics & tatweel
    .replace(/\u200C/g, ' ') // normalize ZWNJ to space for loose matching
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}
