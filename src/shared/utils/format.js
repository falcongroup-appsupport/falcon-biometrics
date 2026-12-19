import { format, isValid, parseISO } from 'date-fns';
import { inTz, nowInTz, tzDate } from '@/shared/time/timezone';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const LOCAL_INPUT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

/**
 * Anything date-like → a TZDate in the display time zone (header picker), or null.
 * - "2026-12-14" (a calendar day) → midnight of that day in the display zone
 * - "2026-12-14T08:30" (datetime-local input) → that wall-clock time in the display zone
 * - ISO instants / Date / ms → the same instant, read in the display zone
 */
const toDate = (value) => {
  if (value == null || value === '') return null;
  if (typeof value === 'string') {
    if (DATE_ONLY.test(value)) {
      const [y, m, d] = value.split('-').map(Number);
      return tzDate(y, m - 1, d);
    }
    const local = LOCAL_INPUT.exec(value);
    if (local) {
      const [, y, mo, d, h, mi, sec] = local.map(Number);
      return tzDate(y, mo - 1, d, h, mi, sec || 0);
    }
    const parsed = parseISO(value);
    return isValid(parsed) ? inTz(parsed) : null;
  }
  const d = value instanceof Date ? value : new Date(value);
  return isValid(d) ? inTz(d) : null;
};

export const formatDate = (value, pattern = 'dd MMM yyyy') => {
  const d = toDate(value);
  return d ? format(d, pattern) : '—';
};

export const formatTime = (value) => formatDate(value, 'hh:mm a');

export const formatDateTime = (value) => formatDate(value, 'dd MMM yyyy, hh:mm a');

/** A plain clock time with no date/zone (e.g. a cutoff or an average start) — minutes since midnight */
export const formatClock = (minutes) => {
  if (minutes == null || Number.isNaN(Number(minutes))) return '—';
  const m = Math.round(Number(minutes));
  return format(new Date(2000, 0, 1, Math.floor(m / 60) % 24, m % 60), 'hh:mm a');
};

/** Minutes since midnight of an instant, in the display zone */
export const minutesOfDay = (value) => {
  const d = toDate(value);
  return d ? d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60 : null;
};

/** yyyy-MM-dd of "today" in the display time zone */
export const todayISO = () => format(nowInTz(), 'yyyy-MM-dd');

export const currentMonthISO = () => format(nowInTz(), 'yyyy-MM');

/** Calendar day (yyyy-MM-dd) of an instant in the display zone */
export const dayKey = (value) => {
  const d = toDate(value);
  return d ? format(d, 'yyyy-MM-dd') : null;
};

/** Value for <input type="datetime-local">, in the display zone */
export const toDateTimeLocal = (date = new Date()) => format(toDate(date) ?? nowInTz(), "yyyy-MM-dd'T'HH:mm");

/** datetime-local string (display zone) → ISO-8601 with that zone's offset, e.g. 2026-12-12T08:00:00+04:00 */
export const toOffsetISO = (localValue) => {
  const d = toDate(localValue);
  return d ? format(d, "yyyy-MM-dd'T'HH:mm:ssXXX") : null;
};

export const formatDuration = (seconds) => {
  if (seconds == null || Number.isNaN(Number(seconds))) return '—';
  const total = Math.max(0, Math.round(Number(seconds)));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  return `${h}h ${String(m).padStart(2, '0')}m`;
};

/**
 * Backend may send hours as a number (8.0) or a preformatted string ("3h 42m").
 * Strings pass through; numbers become "8.0 h"; otherwise fall back to seconds.
 */
export const formatHours = (hours, fallbackSeconds) => {
  if (typeof hours === 'string' && hours.trim() && Number.isNaN(Number(hours))) return hours;
  if (hours != null && hours !== '' && !Number.isNaN(Number(hours))) return `${Number(hours).toFixed(1)} h`;
  return fallbackSeconds != null ? formatDuration(fallbackSeconds) : '—';
};

/** Seconds → "3h 42m" or "9m 21s" for short spans */
export const formatDurationShort = (seconds) => {
  if (seconds == null || Number.isNaN(Number(seconds))) return '—';
  const s = Math.max(0, Math.round(Number(seconds)));
  if (s < 3600) return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`;
  return formatDuration(s);
};

export const parseDate = toDate;

export const formatNumber = (n) =>
  n == null || Number.isNaN(Number(n)) ? '—' : new Intl.NumberFormat('en-US').format(Number(n));

/** camelCase / SNAKE_CASE → "Sentence case" */
export const humanize = (key = '') => {
  const spaced = String(key)
    .replace(/_/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
};

export const initials = (name = '') =>
  String(name)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || '?';

export const isPrimitive = (v) => v == null || ['string', 'number', 'boolean'].includes(typeof v);

/** Renders any primitive API value for display */
export const displayValue = (key, value) => {
  if (value == null || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return formatNumber(value);
  const str = String(value);
  if (/(At|Time|Date|On)$/.test(key) && /^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.length > 10 ? formatDateTime(str) : formatDate(str);
  }
  if (/^[A-Z][A-Z_]+$/.test(str)) return humanize(str);
  return str;
};

/** 0.8552 → "85.5%" (face similarity scores) */
export const formatSimilarity = (v) => (v == null || Number.isNaN(Number(v)) ? '—' : `${(Number(v) * 100).toFixed(1)}%`);
