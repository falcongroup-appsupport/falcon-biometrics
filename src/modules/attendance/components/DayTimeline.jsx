import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { addHours, startOfHour } from 'date-fns';
import { cn } from '@/shared/utils/cn';
import { formatDate, formatDurationShort, formatTime, parseDate } from '@/shared/utils/format';

const segEnd = (seg, now) => parseDate(seg.endTime) ?? now;

/**
 * Time-scaled day timeline: WORKING / BREAK segments placed on a real clock axis
 * (local time), hour ticks, and check-in / check-out markers.
 */
export function DayTimeline({ timeline = [], live = false, compact = false }) {
  const [hovered, setHovered] = useState(null);

  const model = useMemo(() => {
    const now = new Date();
    const segs = timeline
      .map((s) => ({ ...s, start: parseDate(s.startTime), end: segEnd(s, now) }))
      .filter((s) => s.start && s.end);
    if (!segs.length) return null;

    const first = segs[0].start;
    const last = segs[segs.length - 1].end;
    const axisStart = startOfHour(first);
    let axisEnd = startOfHour(last);
    if (axisEnd <= last) axisEnd = addHours(axisEnd, 1);
    const span = axisEnd - axisStart;
    const hours = Math.round(span / 3_600_000);
    const step = hours > 12 ? 2 : 1;

    const pct = (d) => ((d - axisStart) / span) * 100;
    const ticks = [];
    for (let i = 0; i <= hours; i += step) ticks.push(addHours(axisStart, i));

    const markers = [];
    segs.forEach((s, i) => {
      if (s.type !== 'WORKING') return;
      markers.push({ kind: 'in', at: s.start, key: `in-${i}` });
      if (s.endTime) markers.push({ kind: 'out', at: s.end, key: `out-${i}` });
    });

    return { segs, ticks, pct, markers, now, axisStart, axisEnd };
  }, [timeline]);

  if (!model) return null;
  const { segs, ticks, pct, markers, now, axisEnd } = model;
  const active = hovered != null ? segs[hovered] : null;

  return (
    <div>
      <div className={cn('mb-2 flex min-h-5 items-center justify-between gap-3 text-xs', compact && 'hidden')}>
        <div className="flex gap-4 text-ink-muted">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-brand-600" aria-hidden="true" /> Working
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-zinc-400 dark:bg-zinc-600" aria-hidden="true" /> Break
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-series-in" aria-hidden="true" /> Check-in
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-series-out" aria-hidden="true" /> Check-out
          </span>
        </div>
        {active && (
          <p className="tabular text-ink">
            <span className="font-medium">{active.type === 'WORKING' ? 'Working' : 'Break'}</span>
            <span className="text-ink-muted">
              {' '}
              · {formatTime(active.start)} – {active.endTime ? formatTime(active.end) : 'now'} ·{' '}
            </span>
            <span className="font-mono">{formatDurationShort(active.durationSeconds)}</span>
          </p>
        )}
      </div>

      <div className="relative">
        {/* Track */}
        <div
          className="relative h-12 overflow-hidden rounded-xl bg-surface-2"
          role="img"
          aria-label={`Timeline from ${formatTime(segs[0].start)} to ${formatTime(segs[segs.length - 1].end)}`}
        >
          {ticks.map((t) => (
            <span key={+t} className="absolute inset-y-0 w-px bg-line" style={{ left: `${pct(t)}%` }} aria-hidden="true" />
          ))}
          {segs.map((s, i) => {
            const working = s.type === 'WORKING';
            const left = pct(s.start);
            const width = Math.max(pct(s.end) - left, 0.4);
            return (
              <motion.button
                type="button"
                key={`${s.startTime}-${i}`}
                initial={{ opacity: 0, scaleY: 0.4 }}
                animate={{ opacity: 1, scaleY: 1 }}
                transition={{ delay: i * 0.05, duration: 0.3 }}
                onMouseEnter={() => setHovered(i)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(i)}
                onBlur={() => setHovered(null)}
                aria-label={`${working ? 'Working' : 'Break'} ${formatTime(s.start)} to ${s.endTime ? formatTime(s.end) : 'now'}, ${formatDurationShort(s.durationSeconds)}`}
                className={cn(
                  'absolute top-1.5 bottom-1.5 rounded-md transition-[filter] focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-none',
                  working
                    ? 'bg-brand-600 hover:brightness-110'
                    : 'bg-zinc-300 bg-[repeating-linear-gradient(135deg,transparent_0_4px,rgb(0_0_0/0.1)_4px_8px)] hover:brightness-95 dark:bg-zinc-700',
                  hovered === i && 'ring-2 ring-ink/60',
                  !s.endTime && working && 'animate-pulse',
                )}
                style={{ left: `${left}%`, width: `${width}%` }}
              />
            );
          })}
          {live && now <= axisEnd && (
            <span className="absolute inset-y-0 w-0.5 bg-emerald-500" style={{ left: `${pct(now)}%` }} aria-hidden="true" />
          )}
        </div>

        {/* Check-in / check-out markers */}
        {!compact && (
          <div className="relative mt-1 h-3" aria-hidden="true">
            {markers.map((m) => (
              <span
                key={m.key}
                title={`${m.kind === 'in' ? 'Check-in' : 'Check-out'} · ${formatTime(m.at)}`}
                className={cn(
                  'absolute top-0.5 size-2 -translate-x-1/2 rounded-full ring-2 ring-surface',
                  m.kind === 'in' ? 'bg-series-in' : 'bg-series-out',
                )}
                style={{ left: `${pct(m.at)}%` }}
              />
            ))}
          </div>
        )}

        {/* Hour axis */}
        <div className="relative mt-1 h-4">
          {ticks.map((t, i) => (
            <span
              key={+t}
              className={cn(
                'tabular absolute top-0 font-mono text-[10px] text-ink-faint',
                i === 0 ? 'translate-x-0' : i === ticks.length - 1 ? '-translate-x-full' : '-translate-x-1/2',
              )}
              style={{ left: `${pct(t)}%` }}
            >
              {formatDate(t, 'HH:mm')}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
