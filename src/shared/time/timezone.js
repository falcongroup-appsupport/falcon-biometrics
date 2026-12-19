import { useSyncExternalStore } from 'react';
import { TZDate } from '@date-fns/tz';

/**
 * Display time zone for the whole dashboard (header picker). Default: UAE.
 * Every date/time on screen, "today", the missed check-out cutoff, manual entries
 * and exports follow it. The backend still stores instants (UTC), so nothing changes server-side.
 */
export const TIMEZONES = [
  { id: 'Asia/Dubai', country: 'UAE', city: 'Dubai', code: 'AE' },
  { id: 'Asia/Riyadh', country: 'Saudi Arabia', city: 'Riyadh', code: 'SA' },
  { id: 'Asia/Kolkata', country: 'India', city: 'Kolkata', code: 'IN' },
  { id: 'Asia/Qatar', country: 'Qatar', city: 'Doha', code: 'QA' },
  { id: 'Asia/Muscat', country: 'Oman', city: 'Muscat', code: 'OM' },
  { id: 'Asia/Kuwait', country: 'Kuwait', city: 'Kuwait City', code: 'KW' },
  { id: 'Asia/Bahrain', country: 'Bahrain', city: 'Manama', code: 'BH' },
  { id: 'Asia/Karachi', country: 'Pakistan', city: 'Karachi', code: 'PK' },
  { id: 'Europe/London', country: 'United Kingdom', city: 'London', code: 'GB' },
];

export const DEFAULT_TZ = 'Asia/Dubai';
const KEY = 'fb-timezone';

const isValidTz = (tz) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

const read = () => {
  try {
    const v = localStorage.getItem(KEY);
    return v && isValidTz(v) ? v : DEFAULT_TZ;
  } catch {
    return DEFAULT_TZ;
  }
};

let current = read();
const listeners = new Set();

export const getTimeZone = () => current;

export function setTimeZone(tz) {
  if (!isValidTz(tz) || tz === current) return;
  current = tz;
  try {
    localStorage.setItem(KEY, tz);
  } catch {
    /* storage unavailable */
  }
  listeners.forEach((l) => l());
}

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Current display time zone (re-renders when it changes) */
export const useTimeZone = () => useSyncExternalStore(subscribe, getTimeZone, getTimeZone);

export const timeZoneInfo = (tz = current) => TIMEZONES.find((z) => z.id === tz) ?? { id: tz, country: tz, city: tz.split('/').pop(), code: '' };

/** "GMT+4", "GMT+5:30" for a zone right now */
export function offsetLabel(tz = current, at = new Date()) {
  try {
    const part = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' })
      .formatToParts(at)
      .find((p) => p.type === 'timeZoneName');
    return part?.value === 'GMT' ? 'GMT+0' : (part?.value ?? '');
  } catch {
    return '';
  }
}

/** Any instant (Date, ISO string, ms) as a TZDate in the display zone — getHours() etc. read that zone */
export const inTz = (value, tz = current) => new TZDate(value instanceof Date ? value.getTime() : value, tz);

/** Now, in the display zone */
export const nowInTz = (tz = current) => TZDate.tz(tz);

/** Wall-clock parts in the display zone → TZDate (e.g. 18:00 on 2026-12-14 in Dubai) */
export const tzDate = (y, monthIndex, d, h = 0, mi = 0, s = 0, tz = current) => new TZDate(y, monthIndex, d, h, mi, s, tz);
