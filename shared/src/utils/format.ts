/** Indian digit grouping without relying on Intl: 142650 -> "1,42,650". */
export function groupIN(n: number): string {
  const neg = n < 0;
  const [int, dec] = Math.abs(Math.round(n * 100) / 100).toString().split('.');
  const last3 = int.slice(-3);
  const rest = int.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  const body = rest ? `${rest},${last3}` : last3;
  return `${neg ? '-' : ''}${body}${dec ? `.${dec.padEnd(2, '0')}` : ''}`;
}

/** Rupees: 15000 -> "₹15,000". Money is integer rupees everywhere. */
export const formatINR = (n: number | null | undefined): string => `₹${groupIN(n ?? 0)}`;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** ISO / Date -> "Sat 17 Oct" (withWeekday) or "17 Oct". Local time. */
export function formatDate(value: string | Date | null | undefined, withWeekday = false): string {
  if (!value) return '';
  const d = typeof value === 'string' ? new Date(value) : value;
  if (isNaN(d.getTime())) return String(value);
  const core = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return withWeekday ? `${DAYS[d.getDay()]} ${core}` : core;
}

/** ISO / Date -> "10:24 am". */
export function formatTime(value: string | Date | null | undefined): string {
  if (!value) return '';
  const d = typeof value === 'string' ? new Date(value) : value;
  if (isNaN(d.getTime())) return '';
  const h = d.getHours();
  const m = d.getMinutes().toString().padStart(2, '0');
  return `${h % 12 || 12}:${m} ${h < 12 ? 'am' : 'pm'}`;
}

/** "98765 43210" style display for a 10-digit number. */
export const formatPhone = (digits: string): string =>
  digits.length === 10 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : digits;
