import { parseDate } from '@/shared/utils/format';

/**
 * Index of the last WORKING segment that has no real check-out, or -1.
 *
 * While an employee is checked in, the backend still sends an `endTime` on the current
 * WORKING segment (it's "now", so the duration keeps growing). That endTime is not a
 * check-out. The segment is open when:
 *  - it has no endTime, or
 *  - it is the last segment, is WORKING, and either the employee is currently checked in,
 *    or there is no lastCheckOut matching its endTime (missing check-out on an incomplete day).
 */
export function openSegmentIndex(timeline = [], summary) {
  const last = timeline.length - 1;
  if (last < 0) return -1;
  const openNoEnd = timeline.findIndex((s) => !s.endTime);
  if (openNoEnd !== -1) return openNoEnd;

  const seg = timeline[last];
  if (seg.type !== 'WORKING' || !summary) return -1;
  if (summary.currentlyCheckedIn) return last;

  const lastOut = parseDate(summary.lastCheckOut);
  const segEnd = parseDate(seg.endTime);
  if (!lastOut || !segEnd) return summary.incompleteAttendance ? last : -1;
  return Math.abs(lastOut - segEnd) > 60_000 ? last : -1;
}

/** How the open end should read: still at work right now, or a check-out that never happened */
export const openKind = (summary) => (summary?.currentlyCheckedIn ? 'working' : 'missing');
