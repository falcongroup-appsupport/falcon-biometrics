import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { AnimatePresence, motion } from 'framer-motion';
import { Card } from '@/shared/ui/Card';
import { Skeleton } from '@/shared/ui/Spinner';
import { ErrorBanner } from '@/shared/ui/Feedback';
import { cn } from '@/shared/utils/cn';
import { formatDate, formatDuration, formatNumber, formatTime } from '@/shared/utils/format';
import { useEmployeeActivity } from '@/modules/attendance/hooks/useEmployeeActivity';

const VIEWS = [
  { key: 'weekly', label: 'Weekly', weeks: 12, hint: 'Last 12 weeks', cellMax: 40 },
  { key: 'monthly', label: 'Monthly', weeks: 26, hint: 'Last 6 months', cellMax: 30 },
  { key: 'yearly', label: 'Yearly', weeks: 53, hint: 'Last 12 months', cellMax: 22 },
];

/**
 * Hours worked → one green ramp, light → dark — the same in light and dark mode.
 * Over 10h is overtime: the strongest green with a gold border.
 * (Missing check-out uses a red border so the two never look alike.)
 */
const OVERTIME_AFTER_HOURS = 10;
const OVERTIME = 6;
const LEVELS = [
  { label: 'No attendance', short: '0', cls: 'bg-surface-2 dark:bg-zinc-800/80' },
  { label: 'Under 2h', short: '<2h', cls: 'bg-emerald-100' },
  { label: '2-4h', short: '2-4', cls: 'bg-emerald-300' },
  { label: '4-8h', short: '4-8', cls: 'bg-emerald-500' },
  { label: '8-9h', short: '8-9', cls: 'bg-emerald-600' },
  { label: '9-10h', short: '9-10', cls: 'bg-emerald-700' },
  { label: 'Overtime · over 10h', short: '>10h', cls: 'bg-emerald-800 ring-2 ring-red-900 ring-inset' },
];
const levelOf = (d) => {
  if (!d.present) return 0;
  const h = d.seconds / 3600;
  if (h < 2) return 1;
  if (h < 4) return 2;
  if (h < 8) return 3;
  if (h < 9) return 4;
  if (h <= OVERTIME_AFTER_HOURS) return 5;
  return OVERTIME;
};

const ROW_LABELS = ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'];

/** Totals over 100h read better as whole hours: "1,162 h" instead of "1161h 39m" */
const formatTotal = (seconds) => (seconds >= 100 * 3600 ? `${formatNumber(Math.round(seconds / 3600))} h` : formatDuration(seconds));

const describe = (d) => {
  const day = formatDate(d.date, 'EEE, dd MMM yyyy');
  if (!d.present) return { title: `No attendance on ${day}`, sub: d.weekend ? 'Week off' : null };
  const worked = d.seconds >= 60 ? formatDuration(d.seconds) : 'Under a minute';
  const parts = [`${d.checkIns} check-in${d.checkIns === 1 ? '' : 's'}`, d.first && `first ${formatTime(d.first)}`];
  if (d.incomplete) parts.push('missing check-out');
  if (d.live) parts.push('still checked in');
  const extra = d.seconds - OVERTIME_AFTER_HOURS * 3600;
  if (extra > 0) parts.push(`${formatDuration(extra)} overtime`);
  return { title: `${worked} worked on ${day}`, sub: parts.filter(Boolean).join(' · ') };
};

function StatTile({ label, value, sub }) {
  return (
    <div className="min-w-0 rounded-xl bg-surface-2/70 px-4 py-3">
      <p className="truncate text-xs font-medium text-ink-muted">{label}</p>
      <p className="tabular mt-1 truncate font-display text-xl font-semibold tracking-tight text-ink">{value}</p>
      {sub && <p className="truncate text-[11px] text-ink-faint">{sub}</p>}
    </div>
  );
}

/**
 * GitHub-style attendance heatmap for an employee profile.
 * One square per day (Mon-Sun rows, week columns); shade = hours worked; click a day → its day page.
 */
export function ActivityHeatmap({ employee }) {
  const navigate = useNavigate();
  const [viewKey, setViewKey] = useState('yearly');
  const view = VIEWS.find((v) => v.key === viewKey);
  const { days, months, stats, isLoading, error, refetch } = useEmployeeActivity(employee, view.weeks);
  const overtimeDays = days.filter((d) => !d.future && levelOf(d) === OVERTIME).length;

  const wrapRef = useRef(null);
  const scrollRef = useRef(null);
  const [tip, setTip] = useState(null);

  // On narrow screens the grid scrolls sideways — start at the most recent weeks
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [viewKey, isLoading]);

  const showTip = (d, el) => {
    const box = wrapRef.current?.getBoundingClientRect();
    if (!box) return;
    const cell = el.getBoundingClientRect();
    setTip({ day: d, x: cell.left - box.left + cell.width / 2, y: cell.top - box.top, width: box.width });
  };

  const tipText = tip ? describe(tip.day) : null;

  return (
    <Card>
      <div className="p-5">
        {/* Stats */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[74px] rounded-xl" />)
          ) : (
            <>
              <StatTile label="Days present" value={formatNumber(stats.daysPresent)} sub={`of ${formatNumber(stats.workingDays)} working days`} />
              <StatTile label="Hours worked" value={formatTotal(stats.totalSeconds)} sub={`avg ${formatDuration(stats.avgSeconds)} / day`} />
              <StatTile
                label="Best day"
                value={stats.best ? formatDuration(stats.best.seconds) : '—'}
                sub={stats.best ? formatDate(stats.best.date, 'EEE, dd MMM') : 'No attendance yet'}
              />
              <StatTile label="Longest streak" value={`${stats.longest} day${stats.longest === 1 ? '' : 's'}`} sub="Sundays don't break it" />
            </>
          )}
        </div>

        {/* Header */}
        <div className="mt-6 mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-medium text-ink-muted">Activity</h2>
            <p className="text-[11px] text-ink-faint">{view.hint} · shade shows hours worked</p>
          </div>
          <div role="tablist" aria-label="Activity range" className="flex items-center gap-1">
            {VIEWS.map((v) => (
              <button
                key={v.key}
                type="button"
                role="tab"
                aria-selected={viewKey === v.key}
                onClick={() => {
                  setTip(null);
                  setViewKey(v.key);
                }}
                className={cn('rounded-lg px-2.5 py-1 text-sm transition-colors', viewKey === v.key ? 'font-semibold text-ink' : 'text-ink-muted hover:text-ink')}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        {error ? (
          <ErrorBanner error={error} onRetry={refetch} title="Could not load activity" />
        ) : isLoading ? (
          <Skeleton className="h-36 w-full rounded-xl" />
        ) : (
          <>
            {/* Non-scrolling wrapper: the tooltip lives here so the scroll area never clips it */}
            <div ref={wrapRef} className="relative" onMouseLeave={() => setTip(null)}>
              <div ref={scrollRef} className="scrollbar-thin overflow-x-auto pb-1" onScroll={() => setTip(null)}>
                {/* Cells grow up to cellMax; below ~9px the grid scrolls sideways instead of shrinking */}
                <div
                  className="flex gap-2"
                  style={{ maxWidth: `${view.weeks * (view.cellMax + 4) + 36}px`, minWidth: `${view.weeks * 12 + 40}px` }}
                >
                  {/* Day labels — rows stretch to match the grid rows */}
                  <div className="flex shrink-0 flex-col pt-5 text-[10px] text-ink-faint">
                    <div className="grid flex-1 grid-rows-7 gap-[3px]">
                      {ROW_LABELS.map((l, i) => (
                        <span key={i} className="flex items-center leading-none">
                          {l}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    {/* Month labels */}
                    <div className="relative mb-1 h-4 text-[10px] text-ink-faint">
                      {months.map((m) => (
                        <span key={`${m.col}-${m.label}`} className="absolute top-0" style={{ left: `${(m.col / view.weeks) * 100}%` }}>
                          {m.label}
                        </span>
                      ))}
                    </div>

                    {/* Grid: columns = weeks, rows = Mon..Sun */}
                    <motion.div
                      key={viewKey}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.25 }}
                      className="grid grid-flow-col grid-rows-7 gap-[3px]"
                      style={{ gridTemplateColumns: `repeat(${view.weeks}, minmax(0, 1fr))` }}
                      role="grid"
                      aria-label={`Attendance activity, ${view.hint.toLowerCase()}`}
                    >
                      {days.map((d) => {
                        if (d.future) return <span key={d.key} className="aspect-square" aria-hidden="true" />;
                        const text = describe(d);
                        return (
                          <button
                            key={d.key}
                            type="button"
                            role="gridcell"
                            aria-label={text.sub ? `${text.title}, ${text.sub}` : text.title}
                            onMouseEnter={(e) => showTip(d, e.currentTarget)}
                            onFocus={(e) => showTip(d, e.currentTarget)}
                            onBlur={() => setTip(null)}
                            onClick={() => d.present && navigate(`/employees/${employee.id}/day?date=${d.key}`)}
                            className={cn(
                              'aspect-square rounded-[4px] transition-transform focus-visible:ring-2 focus-visible:ring-brand-500/60 focus-visible:outline-none',
                              LEVELS[levelOf(d)].cls,
                              d.present ? cn('cursor-pointer', view.weeks > 26 ? 'hover:scale-125' : 'hover:scale-110') : 'cursor-default',
                              d.incomplete && 'ring-2 ring-red-500 ring-inset',
                              d.live && 'relative grid place-items-center overflow-hidden',
                            )}
                          >
                            {/* Still checked in today: a pulsing dot, kept inside the square */}
                            {d.live && (
                              <span className="pointer-events-none relative grid size-full place-items-center" aria-hidden="true">
                                <span className="absolute size-1/2 animate-ping rounded-xs bg-white/80" />
                                {/* <span className="relative size-[38%] max-w-2.5 rounded-full bg-white shadow-sm ring-[1.5px] ring-emerald-600" /> */}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </motion.div>
                  </div>
                </div>
              </div>

              {/* Tooltip — centred above the hovered cell, kept inside the card */}
              <AnimatePresence>
                {tip && (
                  <div
                    key={tip.day.key}
                    className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full pb-2"
                    style={{ left: Math.min(Math.max(tip.x, 120), tip.width - 120), top: tip.y }}
                  >
                    <motion.div
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.1 }}
                      className="rounded-lg border border-line bg-surface px-3 py-2 text-xs whitespace-nowrap shadow-lg"
                    >
                      <p className="font-medium text-ink">{tipText.title}</p>
                      {tipText.sub && <p className="mt-0.5 text-ink-faint">{tipText.sub}</p>}
                    </motion.div>
                  </div>
                )}
              </AnimatePresence>
            </div>

            {/* Legend */}
            <div className="mt-3 flex flex-wrap items-center justify-end gap-x-4 gap-y-2 text-[11px] text-ink-faint">
              {stats.incomplete > 0 && (
                <span className="flex items-center gap-1.5">
                  <span className="size-3 rounded-[3px] bg-surface-2 ring-2 ring-red-500 ring-inset" aria-hidden="true" />
                  Missing check-out
                </span>
              )}
              <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5" aria-label="Hours worked per day">
                {LEVELS.slice(0, OVERTIME).map((l) => (
                  <span key={l.short} className="flex items-center gap-1" title={l.label}>
                    <span className={cn('size-3 rounded-[3px]', l.cls)} aria-hidden="true" />
                    <span className="tabular">{l.short}</span>
                  </span>
                ))}
              </span>
              <span className="flex items-center gap-1.5 font-medium text-yellow-700 dark:text-yellow-300" title={LEVELS[OVERTIME].label}>
                <span className={cn('size-3 rounded-[3px]', LEVELS[OVERTIME].cls)} aria-hidden="true" />
                Overtime &gt;10h{overtimeDays > 0 && ` · ${overtimeDays} day${overtimeDays === 1 ? '' : 's'}`}
              </span>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}
