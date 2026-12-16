import { motion } from 'framer-motion';
import { Briefcase, CheckCircle2, Coffee, Flag, LogIn, LogOut, MapPin, ScanFace, TimerReset, TriangleAlert } from 'lucide-react';
import { cn } from '@/shared/utils/cn';
import { formatDurationShort, formatHours, formatTime } from '@/shared/utils/format';
import { attendanceTimeOf, locationOf } from '@/shared/utils/entity';
import { formatSimilarity } from '@/shared/utils/format';
import { openKind, openSegmentIndex } from '../utils/timeline';
import { AttendancePhoto } from './AttendancePhoto';

/* ───────────────────────── helpers ───────────────────────── */

/** Match a timeline boundary to the record that created it (same type, within 2 min) */
export const findRecord = (records = [], type, iso) => {
  if (!iso || !records.length) return null;
  const t = new Date(iso).getTime();
  let best = null;
  let bestDiff = 120_000;
  records.forEach((r) => {
    if (r.attendanceType !== type || r.recordStatus === 'CANCELLED') return;
    const diff = Math.abs(new Date(attendanceTimeOf(r)).getTime() - t);
    if (diff <= bestDiff) {
      best = r;
      bestDiff = diff;
    }
  });
  return best;
};

export const shortAddress = (r) => {
  const a = locationOf(r)?.address ?? r?.reportedWorkLocation;
  return a ? a.split(' - ').slice(0, 2).join(' - ') : null;
};

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const dayStatus = (s) => {
  const hasActivity = !!(s?.totalCheckIns || s?.totalCheckOuts || s?.timeline?.length);
  if (!hasActivity) return { key: 'none', label: 'No attendance', tone: 'neutral' };
  if (s.currentlyCheckedIn) return { key: 'working', label: 'Working now', tone: 'success' };
  if (s.incompleteAttendance) return { key: 'incomplete', label: 'Incomplete', tone: 'warning' };
  return { key: 'complete', label: 'Day complete', tone: 'done' };
};

const STATUS_STYLES = {
  success: 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/30 dark:text-emerald-400',
  warning: 'bg-amber-500/10 text-amber-700 ring-amber-500/30 dark:text-amber-400',
  done: 'bg-zinc-500/10 text-ink ring-zinc-500/25',
  neutral: 'bg-zinc-500/10 text-ink-muted ring-zinc-500/20',
};

export function StatusPill({ status }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset',
        STATUS_STYLES[status.tone],
      )}
    >
      {status.key === 'working' ? (
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60" />
          <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
        </span>
      ) : status.key === 'complete' ? (
        <CheckCircle2 className="size-3.5" aria-hidden="true" />
      ) : (
        <span className="size-2 rounded-full bg-current opacity-70" aria-hidden="true" />
      )}
      {status.label}
    </span>
  );
}

/* ───────────────────────── ring ───────────────────────── */

/** Worked vs break share of the elapsed day */
function SummaryRing({ working = 0, breaks = 0, center, sub }) {
  const size = 176;
  const stroke = 16;
  const r = (size - stroke) / 2;
  const C = 2 * Math.PI * r;
  const total = working + breaks || 1;
  const gap = working && breaks ? 6 : 0;
  const workLen = Math.max(0, (working / total) * C - gap);
  const breakLen = Math.max(0, (breaks / total) * C - gap);

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" role="img" aria-label={`${Math.round((working / total) * 100)}% worked, ${Math.round((breaks / total) * 100)}% break`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          className="stroke-emerald-600"
          strokeDasharray={`${workLen} ${C}`}
          initial={{ strokeDashoffset: workLen }}
          animate={{ strokeDashoffset: 0 }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
        />
        {breakLen > 0 && (
          <g transform={`rotate(${((working / total) * 360).toFixed(2)} ${size / 2} ${size / 2})`}>
            <motion.circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              strokeWidth={stroke}
              strokeLinecap="round"
              className="stroke-red-500"
              strokeDasharray={`${breakLen} ${C}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.6, duration: 0.4 }}
            />
          </g>
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="tabular font-display text-3xl font-semibold tracking-tight text-ink">{center}</span>
        <span className="mt-0.5 text-xs text-ink-muted">{sub}</span>
      </div>
    </div>
  );
}

/* ───────────────────────── hero ───────────────────────── */

function Metric({ swatch, icon: Icon, label, value, hint }) {
  return (
    <div className="min-w-0 rounded-xl bg-surface-2/60 p-3.5">
      <p className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
        {swatch ? <span className={cn('size-2.5 rounded-sm', swatch)} aria-hidden="true" /> : <Icon className="size-3.5" aria-hidden="true" />}
        {label}
      </p>
      <p className="tabular mt-1 font-display text-xl font-semibold tracking-tight text-ink">{value}</p>
      {hint && <p className="mt-0.5 truncate text-xs text-ink-faint">{hint}</p>}
    </div>
  );
}

/**
 * The top of the daily summary: ring + plain-language summary + key numbers.
 * name (optional) personalises the sentence; extras renders extra chips (e.g. face match, GPS).
 */
export function DaySummaryHero({ summary: s = {}, name, extras, sessionsCount }) {
  const status = dayStatus(s);
  const sessions = sessionsCount ?? (s.timeline ?? []).filter((t) => t.type === 'WORKING').length;
  const breaks = (s.timeline ?? []).filter((t) => t.type === 'BREAK').length;
  const workPct = s.totalElapsedSeconds ? Math.round((s.totalWorkingSeconds / s.totalElapsedSeconds) * 100) : 0;
  const who = name || 'The employee';

  const worked = formatHours(s.totalWorkingHours, s.totalWorkingSeconds);
  const breakTime = formatHours(s.totalBreakHours, s.totalBreakSeconds);
  const elapsed = formatHours(s.totalElapsedHours, s.totalElapsedSeconds);

  let headline;
  if (status.key === 'working') headline = `${who} has been at work since ${formatTime(s.firstCheckIn)} and is checked in right now.`;
  else if (status.key === 'incomplete') headline = `${who} checked in at ${formatTime(s.firstCheckIn)}, but a check-out is missing for this day.`;
  else headline = `${who} started at ${formatTime(s.firstCheckIn)} and finished at ${formatTime(s.lastCheckOut)}.`;

  const openIdx = openSegmentIndex(s.timeline ?? [], s);
  const finish =
    openIdx === -1 ? formatTime(s.lastCheckOut) : openKind(s) === 'working' ? 'Still checked in' : 'No check-out';

  const detail = `Worked ${worked} across ${plural(sessions, 'session')}${breaks ? `, with ${plural(breaks, 'break')} totalling ${breakTime}` : ' with no breaks'}.`;

  // Container queries: lays out by the space it's given (full day page vs. narrower employee tab)
  return (
    <div className="@container">
    <div className="flex flex-col gap-6 @xl:flex-row @xl:items-center">
      <div className="flex justify-center @xl:block">
        <SummaryRing working={s.totalWorkingSeconds} breaks={s.totalBreakSeconds} center={worked} sub={`worked · ${workPct}% of day`} />
      </div>

      <div className="min-w-0 flex-1">
        <StatusPill status={status} />
        <p className="mt-3 font-display text-lg leading-snug font-semibold text-ink text-balance">{headline}</p>
        <p className="mt-1 text-sm text-ink-muted">{detail}</p>

        <div className="mt-5 grid grid-cols-2 gap-2.5 @4xl:grid-cols-4">
          <Metric swatch="bg-emerald-600" label="Worked" value={worked} hint={`${workPct}% of the day`} />
          <Metric swatch="bg-red-500" label="Breaks" value={breakTime} hint={breaks ? plural(breaks, 'break') : 'No breaks'} />
          <Metric icon={TimerReset} label="Total time" value={elapsed} hint="Start to finish" />
          <Metric icon={Briefcase} label="Sessions" value={sessions} hint={`${s.totalCheckIns ?? 0} in · ${s.totalCheckOuts ?? 0} out`} />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-1.5">
            <LogIn className="size-3.5 text-series-in" aria-hidden="true" />
            <span className="text-ink-muted">Start</span>
            <span className="tabular font-semibold text-ink">{formatTime(s.firstCheckIn)}</span>
          </span>
          <span className="h-px w-6 bg-line" aria-hidden="true" />
          <span className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-1.5">
            <LogOut className="size-3.5 text-series-out" aria-hidden="true" />
            <span className="text-ink-muted">Finish</span>
            <span
              className={cn(
                'tabular font-semibold',
                openIdx === -1 ? 'text-ink' : openKind(s) === 'working' ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400',
              )}
            >
              {finish}
            </span>
          </span>
          {extras}
        </div>
      </div>
    </div>
    </div>
  );
}

export function InfoChip({ icon: Icon, children }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm text-ink-muted">
      <Icon className="size-3.5" aria-hidden="true" />
      {children}
    </span>
  );
}

/* ───────────────────────── story ───────────────────────── */

const buildStory = (timeline = [], records = [], summary) => {
  const items = [];
  const lastIdx = timeline.length - 1;
  const openIdx = openSegmentIndex(timeline, summary);
  let firstIn = true;
  timeline.forEach((seg, i) => {
    const open = i === openIdx;
    if (seg.type === 'WORKING') {
      items.push({ kind: 'in', at: seg.startTime, record: findRecord(records, 'CHECK_IN', seg.startTime), first: firstIn });
      firstIn = false;
      items.push({ kind: 'work', duration: seg.durationSeconds, open, openKind: openKind(summary), key: `w-${i}` });
      if (open) items.push({ kind: 'open', openKind: openKind(summary), key: `o-${i}` });
      else items.push({ kind: 'out', at: seg.endTime, record: findRecord(records, 'CHECK_OUT', seg.endTime), last: i === lastIdx });
    } else {
      items.push({ kind: 'break', duration: seg.durationSeconds, open, key: `b-${i}` });
    }
  });
  return items;
};

/**
 * "How the day went" — a vertical step list.
 * records (optional) add location / face match to each step; onSelect(record) / onOpen(record) make steps interactive.
 */
export function DayStory({ timeline, records, summary, pointNumbers = {}, selectedId, onSelect, onOpen }) {
  const items = buildStory(timeline, records, summary);
  if (!items.length) return null;

  return (
    <ol className="relative">
      {items.map((it, idx) => {
        if (it.kind === 'work' || it.kind === 'break') {
          const work = it.kind === 'work';
          return (
            <li key={it.key} className="flex gap-4">
              <div className="flex w-8 shrink-0 justify-center">
                <span
                  className={cn(
                    'min-h-11 w-0 border-l-[3px]',
                    work ? 'border-emerald-600' : 'border-dashed border-red-500',
                  )}
                  aria-hidden="true"
                />
              </div>
              <div className="flex items-center py-2">
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm font-medium',
                    work ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-red-500/10 text-red-600 dark:text-red-400',
                  )}
                >
                  {work ? <Briefcase className="size-3.5" aria-hidden="true" /> : <Coffee className="size-3.5" aria-hidden="true" />}
                  {work ? 'Worked' : 'Break'}
                  <span className="tabular font-semibold">{formatDurationShort(it.duration)}</span>
                  {it.open && work && (
                    <span className="text-xs font-normal opacity-80">{it.openKind === 'working' ? '· so far' : '· no check-out'}</span>
                  )}
                </span>
              </div>
            </li>
          );
        }

        if (it.kind === 'open') {
          const working = it.openKind === 'working';
          return (
            <li key={it.key} className="flex gap-4">
              <div className="flex w-8 shrink-0 justify-center pt-2.5">
                <span
                  className={cn(
                    'grid size-8 place-items-center rounded-full ring-4 ring-surface',
                    working ? 'bg-emerald-500/15 text-emerald-600' : 'bg-amber-500/15 text-amber-600',
                  )}
                  aria-hidden="true"
                >
                  {working ? (
                    <span className="relative flex size-2.5">
                      <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60" />
                      <span className="relative inline-flex size-2.5 rounded-full bg-emerald-500" />
                    </span>
                  ) : (
                    <TriangleAlert className="size-3.5" />
                  )}
                </span>
              </div>
              <div className="my-1 flex-1 px-3 py-2">
                <p className={cn('text-sm font-semibold', working ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400')}>
                  {working ? 'Still checked in' : 'No check-out recorded'}
                </p>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {working ? 'Working right now — the day ends at their next check-out.' : 'The employee never checked out. HR can add a manual check-out.'}
                </p>
              </div>
            </li>
          );
        }

        const isIn = it.kind === 'in';
        const r = it.record;
        const n = r ? pointNumbers[r.id] : null;
        const clickable = !!(r && (onSelect || onOpen));
        const Row = clickable ? 'button' : 'div';

        return (
          <li key={`${it.kind}-${it.at}-${idx}`} className="flex gap-4">
            <div className="flex w-8 shrink-0 justify-center pt-2.5">
              <span
                className={cn(
                  'tabular grid size-8 place-items-center rounded-full text-xs font-semibold text-white ring-4 ring-surface',
                  isIn ? 'bg-series-in' : 'bg-series-out',
                )}
                aria-hidden="true"
              >
                {n ?? (isIn ? <LogIn className="size-3.5" /> : <LogOut className="size-3.5" />)}
              </span>
            </div>
            <Row
              {...(clickable ? { type: 'button', onClick: () => (onSelect ? onSelect(r) : onOpen(r)) } : {})}
              className={cn(
                'my-1 min-w-0 flex-1 rounded-xl px-3 py-2 text-left',
                clickable && 'transition-colors hover:bg-surface-2/70 focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:outline-none',
                r && selectedId === r.id && 'bg-brand-600/5 ring-1 ring-brand-600/30',
              )}
            >
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="tabular text-base font-semibold text-ink">{formatTime(it.at)}</span>
                <span className="text-sm font-medium text-ink-muted">{isIn ? 'Checked in' : 'Checked out'}</span>
                {it.first && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-series-in/10 px-1.5 py-0.5 text-[11px] font-semibold text-ink">
                    <Flag className="size-3" aria-hidden="true" /> Start of day
                  </span>
                )}
                {it.last && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-series-out/10 px-1.5 py-0.5 text-[11px] font-semibold text-ink">
                    <Flag className="size-3" aria-hidden="true" /> End of day
                  </span>
                )}
                {r?.attendanceSource === 'HR_MANUAL' && (
                  <span className="rounded-md bg-amber-500/10 px-1.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                    Added by HR
                  </span>
                )}
                {onOpen && r && (
                  <span
                    role="link"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpen(r);
                    }}
                    className="ml-auto text-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
                  >
                    Details
                  </span>
                )}
              </div>
              {r && (
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
                  {shortAddress(r) && (
                    <span className="inline-flex min-w-0 items-center gap-1" title={locationOf(r)?.address}>
                      <MapPin className="size-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">{shortAddress(r)}</span>
                    </span>
                  )}
                  {r.faceSimilarity != null && (
                    <span className="tabular inline-flex items-center gap-1">
                      <ScanFace className="size-3" aria-hidden="true" />
                      Face {formatSimilarity(r.faceSimilarity)}
                    </span>
                  )}
                </div>
              )}
            </Row>
            {r && (
              <div className="shrink-0 pt-2">
                <AttendancePhoto record={r} className="size-10" />
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
