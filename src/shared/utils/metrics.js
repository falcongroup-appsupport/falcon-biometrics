import { formatDuration, formatHours, formatNumber, humanize } from './format';

/**
 * Turns a summary object (monthly summary, dashboard) into display tiles
 * without knowing its exact shape. Rules, based on the confirmed daily-summary format:
 *  - `xHours` (string "3h 42m" or number) is shown as-is, with `xSeconds` as fallback
 *  - `xSeconds` alone becomes "3h 42m"; skipped when a matching `xHours` exists
 *  - percentages/rates get a % sign; other numbers are formatted
 *  - ids, dates, arrays and plain strings are skipped
 *  - nested plain objects are flattened one level (their key becomes the hint)
 */
const SKIP_KEY = /(^id$|Id$|^employeeId$|Date$|Time$|At$|^month$|^date$)/;
const PERCENT_KEY = /(percent|percentage|rate|ratio)$/i;

const tileFor = (key, value, obj) => {
  if (SKIP_KEY.test(key)) return null;

  if (/Hours$/.test(key)) {
    const base = key.slice(0, -5);
    const display = formatHours(value, obj[`${base}Seconds`]);
    return display === '—' ? null : { key, label: humanize(base) || 'Hours', value: display };
  }
  if (/Seconds$/.test(key) && typeof value === 'number') {
    const base = key.slice(0, -7);
    if (`${base}Hours` in obj) return null;
    return { key, label: humanize(base), value: formatDuration(value) };
  }
  if (typeof value === 'number') {
    if (PERCENT_KEY.test(key)) return { key, label: humanize(key), value: `${Math.round(value * (value <= 1 ? 100 : 1))}%` };
    return { key, label: humanize(key), value: formatNumber(Math.round(value * 10) / 10) };
  }
  if (typeof value === 'boolean') return { key, label: humanize(key), value: value ? 'Yes' : 'No', boolean: true };
  return null;
};

export function extractMetrics(obj, { includeBooleans = false } = {}) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return [];
  const tiles = [];
  Object.entries(obj).forEach(([key, value]) => {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.entries(value).forEach(([k, v]) => {
        const t = tileFor(k, v, value);
        if (t && (includeBooleans || !t.boolean)) tiles.push({ ...t, key: `${key}.${k}`, group: humanize(key) });
      });
      return;
    }
    const t = tileFor(key, value, obj);
    if (t && (includeBooleans || !t.boolean)) tiles.push(t);
  });
  return tiles;
}

/** First array of objects in a response — per-day rows, per-company rows, etc. */
export function extractTables(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return [];
  return Object.entries(obj)
    .filter(([, v]) => Array.isArray(v) && v.length && v[0] && typeof v[0] === 'object')
    .map(([key, rows]) => ({ key, rows }));
}
