import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { addHours, startOfHour } from "date-fns";
import { Briefcase, Coffee, LogIn, LogOut, TriangleAlert } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import {
  formatDate,
  formatDurationShort,
  formatTime,
  parseDate,
} from "@/shared/utils/format";
import { openKind, openSegmentIndex } from "../utils/timeline";

const compactDuration = (seconds) => {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${Math.max(m, 1)}m`;
};

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/** Live pixel width of an element, so inline labels only render where they fit */
function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return undefined;
    const ro = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

/**
 * Day timeline on a real clock (local time).
 * Working = green, break = red (with a hatch + coffee icon so it doesn't rely on colour alone).
 * Pass `summary` so a still-open session (checked in now, or a missing check-out) is never shown as a check-out.
 */
export function DayTimeline({ timeline = [], summary }) {
  const [hovered, setHovered] = useState(null);
  const [barRef, barWidth] = useWidth();

  const model = useMemo(() => {
    const now = new Date();
    const openIdx = openSegmentIndex(timeline, summary);
    const segs = timeline
      .map((s, i) => ({
        ...s,
        start: parseDate(s.startTime),
        end: parseDate(s.endTime) ?? now,
        open: i === openIdx,
      }))
      .filter((s) => s.start && s.end && s.end >= s.start);
    if (!segs.length) return null;

    const dayStart = segs[0].start;
    const dayEnd = segs[segs.length - 1].end;
    const span = Math.max(dayEnd - dayStart, 60_000);
    const pct = (d) => ((d - dayStart) / span) * 100;

    const hours = span / 3_600_000;
    const step = hours > 10 ? 2 : 1;
    const ticks = [];
    for (
      let t = addHours(startOfHour(dayStart), 1);
      t < dayEnd;
      t = addHours(t, step)
    ) {
      const p = pct(t);
      if (p > 5 && p < 95) ticks.push({ at: t, p });
    }

    const placed = segs.map((s) => {
      const left = pct(s.start);
      return { ...s, left, width: Math.max(pct(s.end) - left, 0.6) };
    });

    const totals = segs.reduce(
      (acc, s) => {
        const secs = Number(s.durationSeconds) || (s.end - s.start) / 1000;
        acc[s.type === "WORKING" ? "work" : "break"] += secs;
        return acc;
      },
      { work: 0, break: 0 },
    );

    const lastOpen = placed[placed.length - 1]?.open;
    return { placed, ticks, dayStart, dayEnd, totals, lastOpen };
  }, [timeline, summary]);

  if (!model) return null;
  const { placed, ticks, dayStart, dayEnd, totals, lastOpen } = model;
  const active = hovered != null ? placed[hovered] : null;
  const endKind = lastOpen ? openKind(summary) : "finished";

  return (
    <div className="select-none">
      {/* Legend with totals */}
      <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <span className="flex items-center gap-2">
          <span className="size-3 rounded bg-emerald-600" aria-hidden="true" />
          <span className="text-ink-muted">Working</span>
          <span className="tabular font-semibold text-ink">
            {formatDurationShort(totals.work)}
          </span>
        </span>
        <span className="flex items-center gap-2">
          <span
            className="size-3 rounded bg-red-500 bg-[repeating-linear-gradient(135deg,transparent_0_3px,rgb(255_255_255/0.25)_3px_5px)]"
            aria-hidden="true"
          />
          <span className="text-ink-muted">Break</span>
          <span className="tabular font-semibold text-ink">
            {formatDurationShort(totals.break)}
          </span>
        </span>
      </div>

      {/* Start / end labels */}
      <div className="mb-2 flex items-end justify-between gap-4 text-xs">
        <span className="flex items-center gap-1.5">
          <span className="grid size-5 place-items-center rounded-full bg-series-in/15 text-series-in">
            <LogIn className="size-3" aria-hidden="true" />
          </span>
          <span className="text-ink-muted">Start</span>
          <span className="tabular font-semibold text-ink">
            {formatTime(dayStart)}
          </span>
        </span>

        {endKind === "working" && (
          <span className="flex items-center gap-1.5">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
            </span>
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
              Still checked in
            </span>
            <span className="tabular text-ink-muted">
              · now {formatTime(dayEnd)}
            </span>
          </span>
        )}
        {endKind === "missing" && (
          <span className="flex items-center gap-1.5">
            <TriangleAlert
              className="size-3.5 text-amber-500"
              aria-hidden="true"
            />
            <span className="font-semibold text-amber-700 dark:text-amber-400">
              No check-out recorded
            </span>
          </span>
        )}
        {endKind === "finished" && (
          <span className="flex items-center gap-1.5">
            <span className="tabular font-semibold text-ink">
              {formatTime(dayEnd)}
            </span>
            <span className="text-ink-muted">Finish</span>
            <span className="grid size-5 place-items-center rounded-full bg-series-out/15 text-series-out">
              <LogOut className="size-3" aria-hidden="true" />
            </span>
          </span>
        )}
      </div>

      {/* Bar */}
      <div className="relative">
        <AnimatePresence>
          {active && (
            <motion.div
              key={hovered}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.12 }}
              className="pointer-events-none absolute bottom-full z-10 mb-2 -translate-x-1/2"
              style={{
                left: `${clamp(active.left + active.width / 2, 10, 90)}%`,
              }}
            >
              <div className="rounded-xl border border-line bg-surface px-3 py-2 text-xs whitespace-nowrap shadow-xl">
                <p className="flex items-center gap-1.5 font-semibold text-ink">
                  {active.type === "WORKING" ? (
                    <Briefcase
                      className="size-3.5 text-emerald-600"
                      aria-hidden="true"
                    />
                  ) : (
                    <Coffee
                      className="size-3.5 text-red-500"
                      aria-hidden="true"
                    />
                  )}
                  {active.type === "WORKING" ? "Working" : "Break"}
                  <span className="tabular font-normal text-ink-muted">
                    · {formatDurationShort(active.durationSeconds)}
                    {active.open && (endKind === "working" ? " so far" : "")}
                  </span>
                </p>
                <p className="tabular mt-0.5 text-ink-muted">
                  {formatTime(active.start)} →{" "}
                  {active.open
                    ? endKind === "working"
                      ? "still checked in"
                      : "no check-out"
                    : formatTime(active.end)}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div
          ref={barRef}
          className="relative h-14"
          role="list"
          aria-label={`Timeline from ${formatTime(dayStart)} to ${lastOpen ? "now" : formatTime(dayEnd)}`}
        >
          {ticks.map((t) => (
            <span
              key={+t.at}
              className="absolute -inset-y-1 w-px bg-line"
              style={{ left: `${t.p}%` }}
              aria-hidden="true"
            />
          ))}

          {placed.map((s, i) => {
            const working = s.type === "WORKING";
            const px = (s.width / 100) * barWidth;
            const label = compactDuration(s.durationSeconds);
            const textPx = label.length * 7 + 16;
            const showIcon = !working && px >= 22;
            const showText = px >= (showIcon ? textPx + 20 : textPx);
            return (
              <motion.button
                type="button"
                role="listitem"
                key={`${s.startTime}-${i}`}
                initial={{ opacity: 0, scaleX: 0.6 }}
                animate={{ opacity: 1, scaleX: 1 }}
                transition={{
                  delay: i * 0.04,
                  duration: 0.35,
                  ease: "easeOut",
                }}
                style={{
                  left: `calc(${s.left}% + 1px)`,
                  width: `calc(${s.width}% - 2px)`,
                  transformOrigin: "left",
                }}
                onMouseEnter={() => setHovered(i)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(i)}
                onBlur={() => setHovered(null)}
                aria-label={`${working ? "Working" : "Break"} from ${formatTime(s.start)} to ${s.open ? "now" : formatTime(s.end)}, ${formatDurationShort(s.durationSeconds)}`}
                className={cn(
                  "absolute inset-y-0 flex items-center justify-center overflow-hidden rounded-lg text-xs font-semibold text-white transition-all",
                  "focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface focus-visible:outline-none",
                  working
                    ? "bg-emerald-600 shadow-sm shadow-emerald-600/30 hover:bg-emerald-500"
                    : "bg-red-500 bg-[repeating-linear-gradient(135deg,transparent_0_6px,rgb(255_255_255/0.12)_6px_10px)] shadow-sm shadow-red-500/25 hover:bg-red-400",
                  hovered != null && hovered !== i && "opacity-60",
                  s.open && "rounded-r-none",
                  s.open && working && endKind === "working" && "animate-pulse",
                )}
              >
                {showIcon && (
                  <Coffee
                    className={cn("size-3.5 shrink-0", showText && "mr-1")}
                    aria-hidden="true"
                  />
                )}
                {showText && (
                  <span className="tabular px-1 whitespace-nowrap">
                    {label}
                    {s.open && endKind === "working" ? "+" : ""}
                  </span>
                )}
              </motion.button>
            );
          })}

          {/* Open end: fading edge instead of a hard check-out edge */}
          {lastOpen && (
            <span
              className={cn(
                "absolute inset-y-0 right-0 w-1 rounded-r-lg",
                endKind === "working"
                  ? "bg-emerald-300 dark:bg-emerald-400"
                  : "bg-amber-400",
              )}
              aria-hidden="true"
            />
          )}
        </div>

        <div className="relative mt-2 h-4" aria-hidden="true">
          {ticks.map((t) => (
            <span
              key={+t.at}
              className="tabular absolute -translate-x-1/2 text-[11px] font-medium whitespace-nowrap text-ink-faint"
              style={{ left: `${t.p}%` }}
            >
              {formatDate(t.at, "h a")}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
