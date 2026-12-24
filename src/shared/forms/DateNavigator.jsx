import { useEffect, useState } from 'react';
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isSameYear,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/shared/utils/cn';
import { currentMonthISO, todayISO } from '@/shared/utils/format';

/*
 * Date controls with ‹ › steppers and quick picks. All values are plain calendar strings
 * (yyyy-MM-dd / yyyy-MM); "today" comes from the display time zone (header picker).
 * Future dates are blocked.
 */

const ISO = 'yyyy-MM-dd';
const iso = (d) => format(d, ISO);
const WEEK = { weekStartsOn: 1 }; // Mon–Sun

const stepBtn =
  'grid h-10 w-9 shrink-0 place-items-center text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent focus-visible:bg-surface-2 focus-visible:outline-none';
const group = 'flex h-10 items-stretch overflow-hidden rounded-lg border border-line bg-surface shadow-[0_1px_2px_rgb(23_35_31/0.04)]';

/** Shows `label`, with the native picker laid over it (so clicking anywhere opens the calendar) */
function PickerField({ type, value, min, max, onChange, label, ariaLabel, className }) {
  return (
    <label className={cn('relative flex min-w-0 cursor-pointer items-center gap-2 border-x border-line px-3 text-sm font-semibold text-ink hover:bg-surface-2/60', className)}>
      <CalendarDays className="size-4 shrink-0 text-brand-600 dark:text-brand-400" aria-hidden="true" />
      <span className="tabular truncate">{label}</span>
      <input
        type={type}
        value={value}
        min={min}
        max={max}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        aria-label={ariaLabel}
        className="absolute inset-0 cursor-pointer opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:size-full [&::-webkit-calendar-picker-indicator]:cursor-pointer"
      />
    </label>
  );
}

function QuickChip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'h-10 rounded-lg border px-3 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:outline-none',
        active ? 'border-brand-600 bg-brand-600 text-white' : 'border-line bg-surface text-ink-muted hover:bg-surface-2 hover:text-ink',
      )}
    >
      {children}
    </button>
  );
}

/* ───────────────────────── single day ───────────────────────── */

/** ‹ Sat, 19 Dec 2026 › · Today · Yesterday */
export function DateNavigator({ date, onChange, className, quick = true }) {
  const today = todayISO();
  const yesterday = iso(addDays(parseISO(today), -1));
  const shift = (n) => onChange(iso(addDays(parseISO(date), n)));

  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <div className={group}>
        <button type="button" className={stepBtn} aria-label="Previous day" title="Previous day" onClick={() => shift(-1)}>
          <ChevronLeft className="size-4" />
        </button>
        <PickerField type="date" value={date} max={today} onChange={onChange} label={format(parseISO(date), 'EEE, dd MMM yyyy')} ariaLabel="Date" className="w-48" />
        <button type="button" className={stepBtn} aria-label="Next day" title="Next day" disabled={date >= today} onClick={() => shift(1)}>
          <ChevronRight className="size-4" />
        </button>
      </div>
      {quick && (
        <div className="flex gap-1.5">
          <QuickChip active={date === today} onClick={() => onChange(today)}>
            Today
          </QuickChip>
          <QuickChip active={date === yesterday} onClick={() => onChange(yesterday)}>
            Yesterday
          </QuickChip>
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── month ───────────────────────── */

/** ‹ December 2026 › · This month · Last month */
export function MonthNavigator({ month, onChange, className, quick = true }) {
  const current = currentMonthISO();
  const last = format(addMonths(parseISO(`${current}-01`), -1), 'yyyy-MM');
  const shift = (n) => onChange(format(addMonths(parseISO(`${month}-01`), n), 'yyyy-MM'));

  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <div className={group}>
        <button type="button" className={stepBtn} aria-label="Previous month" title="Previous month" onClick={() => shift(-1)}>
          <ChevronLeft className="size-4" />
        </button>
        <PickerField type="month" value={month} max={current} onChange={onChange} label={format(parseISO(`${month}-01`), 'MMMM yyyy')} ariaLabel="Month" className="w-44" />
        <button type="button" className={stepBtn} aria-label="Next month" title="Next month" disabled={month >= current} onClick={() => shift(1)}>
          <ChevronRight className="size-4" />
        </button>
      </div>
      {quick && (
        <div className="flex gap-1.5">
          <QuickChip active={month === current} onClick={() => onChange(current)}>
            This month
          </QuickChip>
          <QuickChip active={month === last} onClick={() => onChange(last)}>
            Last month
          </QuickChip>
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── range ───────────────────────── */

const MODES = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'custom', label: 'Custom' },
];

/** Which mode a from/to pair looks like */
export function rangeMode(from, to) {
  if (!from || !to) return 'custom';
  const f = parseISO(from);
  const t = parseISO(to);
  if (from === to) return 'day';
  if (iso(startOfWeek(f, WEEK)) === from && iso(endOfWeek(f, WEEK)) === to) return 'week';
  if (iso(startOfMonth(f)) === from && iso(endOfMonth(t)) === to && isSameMonth(f, t)) return 'month';
  return 'custom';
}

/** The period of `mode` containing `anchor` */
export function rangeFor(mode, anchor) {
  const a = parseISO(anchor);
  if (mode === 'week') return { from: iso(startOfWeek(a, WEEK)), to: iso(endOfWeek(a, WEEK)) };
  if (mode === 'month') return { from: iso(startOfMonth(a)), to: iso(endOfMonth(a)) };
  return { from: anchor, to: anchor };
}

const rangeLabel = (mode, from, to) => {
  const f = parseISO(from);
  const t = parseISO(to);
  if (mode === 'day') return format(f, 'EEE, dd MMM yyyy');
  if (mode === 'month') return format(f, 'MMMM yyyy');
  if (isSameMonth(f, t)) return `${format(f, 'dd')} – ${format(t, 'dd MMM yyyy')}`;
  if (isSameYear(f, t)) return `${format(f, 'dd MMM')} – ${format(t, 'dd MMM yyyy')}`;
  return `${format(f, 'dd MMM yyyy')} – ${format(t, 'dd MMM yyyy')}`;
};

/**
 * Day | Week | Month | Custom  ·  ‹ 14 – 20 Dec 2026 ›  ·  (This week) · Today · Yesterday
 * onChange({ from, to }). In Custom mode the two dates are picked separately.
 */
export function DateRangeNavigator({ from, to, onChange, className }) {
  const today = todayISO();
  const yesterday = iso(addDays(parseISO(today), -1));
  const [mode, setMode] = useState(() => rangeMode(from, to));

  // Follow outside changes (e.g. "Reset filters" back to today) when they match a preset
  useEffect(() => {
    const detected = rangeMode(from, to);
    if (detected !== 'custom') setMode((m) => (m === 'custom' ? m : detected));
  }, [from, to]);

  const pickMode = (m) => {
    setMode(m);
    if (m !== 'custom') onChange(rangeFor(m, from && from <= today ? from : today));
  };

  const shift = (dir) => {
    const f = parseISO(from);
    const next =
      mode === 'day' ? addDays(f, dir) : mode === 'week' ? addDays(f, dir * 7) : addMonths(startOfMonth(f), dir);
    onChange(rangeFor(mode, iso(next)));
  };

  const nextStart = mode === 'custom' ? null : rangeFor(mode, iso(mode === 'day' ? addDays(parseISO(from), 1) : mode === 'week' ? addDays(parseISO(from), 7) : addMonths(startOfMonth(parseISO(from)), 1))).from;
  const current = mode !== 'custom' && from <= today && today <= to;

  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      {/* Mode */}
      <div role="radiogroup" aria-label="Period" className="flex h-10 items-center gap-0.5 rounded-lg border border-line bg-surface-2/70 p-1">
        {MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            role="radio"
            aria-checked={mode === m.value}
            onClick={() => pickMode(m.value)}
            className={cn(
              'h-full rounded-md px-3 font-mono text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:outline-none',
              mode === m.value ? 'bg-surface text-brand-700 shadow-sm dark:text-brand-300' : 'text-ink-muted hover:text-ink',
            )}
          >
            {m.label}
          </button>
        ))}
      </div>

      {mode === 'custom' ? (
        <div className={group}>
          <PickerField type="date" value={from} max={to || today} onChange={(v) => onChange({ from: v, to })} label={format(parseISO(from), 'dd MMM yyyy')} ariaLabel="From date" className="w-40 border-l-0" />
          <span className="grid place-items-center px-1 text-xs text-ink-faint">to</span>
          <PickerField type="date" value={to} min={from} max={today} onChange={(v) => onChange({ from, to: v })} label={format(parseISO(to), 'dd MMM yyyy')} ariaLabel="To date" className="w-40 border-r-0" />
        </div>
      ) : (
        <div className={group}>
          <button type="button" className={stepBtn} aria-label={`Previous ${mode}`} title={`Previous ${mode}`} onClick={() => shift(-1)}>
            <ChevronLeft className="size-4" />
          </button>
          <PickerField
            type="date"
            value={from}
            max={today}
            onChange={(v) => onChange(rangeFor(mode, v))}
            label={rangeLabel(mode, from, to)}
            ariaLabel={mode === 'day' ? 'Date' : `Pick a day in the ${mode}`}
            className="w-52"
          />
          <button type="button" className={stepBtn} aria-label={`Next ${mode}`} title={`Next ${mode}`} disabled={!nextStart || nextStart > today} onClick={() => shift(1)}>
            <ChevronRight className="size-4" />
          </button>
        </div>
      )}

      {/* Quick picks — Today / Yesterday always (they switch to Day), plus This week / This month in those modes */}
      <div className="flex flex-wrap gap-1.5">
        {(mode === 'week' || mode === 'month') && (
          <QuickChip active={current} onClick={() => onChange(rangeFor(mode, today))}>
            {mode === 'week' ? 'This week' : 'This month'}
          </QuickChip>
        )}
        {[
          ['Today', today],
          ['Yesterday', yesterday],
        ].map(([label, day]) => (
          <QuickChip
            key={label}
            active={from === day && to === day}
            onClick={() => {
              setMode('day');
              onChange({ from: day, to: day });
            }}
          >
            {label}
          </QuickChip>
        ))}
      </div>
    </div>
  );
}

/* ───────────────────────── from / to ───────────────────────── */

/**
 * ‹ From → To › with quick picks (Last 7 days, Last 30 days, This month, Last month).
 * The arrows move the whole range back or forward by its own length. Future dates are blocked.
 */
export function FromToNavigator({ from, to, onChange, className, maxDate, quick: quickOverride }) {
  const today = todayISO();
  const t = parseISO(today);
  const max = maxDate ?? today; // future dates allowed only when maxDate is given
  const length = Math.max(1, Math.round((parseISO(to) - parseISO(from)) / 86_400_000) + 1);
  const shift = (dir) => {
    const next = { from: iso(addDays(parseISO(from), dir * length)), to: iso(addDays(parseISO(to), dir * length)) };
    onChange(next.to > max ? { from: next.from > max ? max : next.from, to: max } : next);
  };
  const label = (v) => format(parseISO(v), isSameYear(parseISO(v), t) ? 'dd MMM' : 'dd MMM yyyy');

  const quick = quickOverride ?? [
    { label: 'Last 7 days', from: iso(addDays(t, -6)), to: today },
    { label: 'Last 30 days', from: iso(addDays(t, -29)), to: today },
    { label: 'This month', from: iso(startOfMonth(t)), to: today },
    { label: 'Last month', from: iso(startOfMonth(addMonths(t, -1))), to: iso(endOfMonth(addMonths(t, -1))) },
  ];

  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <div className={group}>
        <button type="button" className={stepBtn} aria-label="Previous period" title={`Back ${length} day${length === 1 ? '' : 's'}`} onClick={() => shift(-1)}>
          <ChevronLeft className="size-4" />
        </button>
        <PickerField
          type="date"
          value={from}
          max={max}
          onChange={(v) => onChange({ from: v, to: v > to ? v : to })}
          label={label(from)}
          ariaLabel="From date"
          className="w-36"
        />
        <span className="grid place-items-center px-1 text-xs text-ink-faint" aria-hidden="true">
          →
        </span>
        <PickerField
          type="date"
          value={to}
          min={from}
          max={max}
          onChange={(v) => onChange({ from: v < from ? v : from, to: v })}
          label={label(to)}
          ariaLabel="To date"
          className="w-36 border-l"
        />
        <button type="button" className={stepBtn} aria-label="Next period" title={`Forward ${length} day${length === 1 ? '' : 's'}`} disabled={to >= max} onClick={() => shift(1)}>
          <ChevronRight className="size-4" />
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {quick.map((q) => (
          <QuickChip key={q.label} active={from === q.from && to === q.to} onClick={() => onChange({ from: q.from, to: q.to })}>
            {q.label}
          </QuickChip>
        ))}
      </div>
    </div>
  );
}
