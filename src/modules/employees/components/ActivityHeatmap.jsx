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
  { key: 'weekly', label: 'Weekly', weeks: 12, hint: 'Last 12 weeks', cellMax: 30 },
  { key: 'monthly', label: 'Monthly', weeks: 26, hint: 'Last 6 months', cellMax: 22 },
  { key: 'yearly', label: 'Yearly', weeks: 53, hint: 'Last 12 months', cellMax: 16 },
];

/** Hours worked → shade 0–4 (single hue, light → dark) */
const LEVELS = [
  { max: 0, label: 'No attendance' },
  { max: 2, label: 'Under 2h' },
  { max: 4, label: '2–4h' },
  { max: 7, label: '4–7h' },
  { max: Infinity, label: '7h or more' },
];
const levelOf = (d) => {
  if (!d.present) return 0;
  const h = d.seconds / 3600;
  return LEVELS.findIndex((l, i) => i > 0 && h < l.max);
};

const LEVEL_CLASS = [
  'bg-surface-2 dark:bg-zinc-800/80',
  'bg-emerald-200 dark:bg-emerald-950',
  'bg-emerald-300 dark:bg-emerald-800',
  'bg-emerald-500 dark:bg-emerald-600',
  'bg-emerald-700 dark:bg-emerald-400',
];

const ROW_LABELS = ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'];

/** Totals over 100h read better as whole hours: "1,162 h" instead of "1161h 39m" */
const formatTotal = (seconds) => (seconds >= 100 * 3600 ? `${formatNumber(Math.round(seconds / 3600))} h` : formatDuration(seconds));

const describe = (d) => {
  const day = formatDate(d.date, 'EEE, dd MMM yyyy');
  if (!d.present) return { title: `No attendance on ${day}`, sub: d.weekend ? 'Weekend' : null };
  const worked = d.seconds >= 60 ? formatDuration(d.seconds) : 'Under a minute';
  const parts = [`${d.checkIns} check-in${d.checkIns === 1 ? '' : 's'}`, d.first && `first ${formatTime(d.first)}`];
  if (d.incomplete) parts.push('missing check-out');
  if (d.live) parts.push('still checked in');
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
 * One square per day (Mon–Sun rows, week columns); shade = hours worked; click a day → its day page.
 */
export function ActivityHeatmap({ employee }) {
  const navigate = useNavigate();
  const [viewKey, setViewKey] = useState('yearly');
  const view = VIEWS.find((v) => v.key === viewKey);
  const { days, months, stats, isLoading, error, refetch } = useEmployeeActivity(employee, view.weeks);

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
              <StatTile label="Longest streak" value={`${stats.longest} day${stats.longest === 1 ? '' : 's'}`} sub="Weekends don't break it" />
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
                              LEVEL_CLASS[levelOf(d)],
                              d.present ? cn('cursor-pointer', view.weeks > 26 ? 'hover:scale-125' : 'hover:scale-110') : 'cursor-default',
                              d.incomplete && 'ring-2 ring-amber-500 ring-inset',
                              d.live && 'ring-2 ring-emerald-400 ring-offset-1 ring-offset-surface',
                            )}
                          />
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
                  <span className="size-3 rounded-[3px] bg-surface-2 ring-2 ring-amber-500 ring-inset" aria-hidden="true" />
                  Missing check-out
                </span>
              )}
              <span className="flex items-center gap-1">
                Less
                {LEVEL_CLASS.map((c, i) => (
                  <span key={i} className={cn('size-3 rounded-[3px]', c)} title={LEVELS[i].label} />
                ))}
                More
              </span>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}
