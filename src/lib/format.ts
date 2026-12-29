/**
 * IST date/time and Indian Rupee (INR) formatting utilities.
 */

const IST_TIMEZONE = 'Asia/Kolkata';

/**
 * Returns today's date in YYYY-MM-DD format in IST (Asia/Kolkata).
 */
export function getTodayIST(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/**
 * Returns current ISO-like timestamp with +05:30 IST offset (millisecond precision for deterministic sorting).
 */
export function nowISTISO(now: Date = new Date()): string {
  const datePart = getTodayIST(now);
  const timeParts = new Intl.DateTimeFormat('en-GB', {
    timeZone: IST_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(now);
  const ms = String(now.getMilliseconds()).padStart(3, '0');
  return `${datePart}T${timeParts}.${ms}+05:30`;
}

/**
 * Formats an ISO timestamp into a readable IST date-time string.
 */
export function formatISTTimestamp(iso: string, locale: 'en' | 'te' = 'en'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale === 'te' ? 'te-IN' : 'en-IN', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

/**
 * Formats a number in Indian Rupee format (e.g. ₹1,20,000 or -₹5,000).
 */
export function formatINR(amount: number): string {
  const rounded = Math.round(amount);
  const absFormatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(Math.abs(rounded));
  return rounded < 0 ? `-₹${absFormatted}` : `₹${absFormatted}`;
}

/**
 * Formats actor attribution as "username (Owner)" / "username (Helper)" when username is available,
 * otherwise falls back to localized "Owner" / "Helper".
 */
export function formatActor(
  role: 'Owner' | 'Helper',
  username: string | null | undefined,
  roleLabels: { owner: string; helper: string }
): string {
  const roleLabel = role === 'Owner' ? roleLabels.owner : roleLabels.helper;
  const cleanName = username?.trim();
  return cleanName ? `${cleanName} (${roleLabel})` : roleLabel;
}
