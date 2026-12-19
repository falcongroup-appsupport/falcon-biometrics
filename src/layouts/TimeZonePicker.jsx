import { useEffect, useState } from 'react';
import { Check, ChevronDown, Globe2, Laptop } from 'lucide-react';
import { AE, BH, GB, IN, KW, OM, PK, QA, SA } from 'country-flag-icons/react/3x2';
import { toast } from 'sonner';
import { Menu, MenuLabel } from '@/shared/ui/Menu';
import { cn } from '@/shared/utils/cn';
import { DEFAULT_TZ, TIMEZONES, offsetLabel, setTimeZone, timeZoneInfo, useTimeZone } from '@/shared/time/timezone';

/**
 * SVG flags — emoji flags don't render on Windows (they show as "AE", "IN"), so draw real ones.
 * Only the countries in the list are imported.
 */
const FLAGS = { AE, SA, IN, QA, OM, KW, BH, PK, GB };

function Flag({ code, className }) {
  const Svg = FLAGS[code];
  if (!Svg) return <Globe2 className={cn('text-ink-faint', className)} aria-hidden="true" />;
  return (
    <span className={cn('inline-flex shrink-0 overflow-hidden rounded-[3px] shadow-[0_0_0_1px_rgb(0_0_0/0.12)]', className)} aria-hidden="true">
      <Svg className="size-full object-cover" />
    </span>
  );
}

/** Current time, re-rendered at the start of every minute (and when the tab comes back into view) */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer;
    const tick = () => {
      setNow(new Date());
      timer = setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
    };
    timer = setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
    const onVisible = () => document.visibilityState === 'visible' && setNow(new Date());
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);
  return now;
}

const clock = (zone, date) => new Intl.DateTimeFormat('en-US', { timeZone: zone, hour: '2-digit', minute: '2-digit' }).format(date);
const DEVICE_TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * Header control: which time zone every date and time in the dashboard is shown in.
 * Default UAE (Asia/Dubai). Saved in this browser.
 */
export function TimeZonePicker() {
  const tz = useTimeZone();
  const info = timeZoneInfo(tz);
  const now = useNow();
  const deviceInfo = TIMEZONES.find((z) => z.id === DEVICE_TZ);

  return (
    <Menu
      panelClassName="w-80"
      trigger={({ toggle, props }) => (
        <button
          type="button"
          onClick={toggle}
          {...props}
          className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-line bg-surface px-2 sm:gap-2 sm:px-2.5 text-sm text-ink transition-colors hover:border-brand-500/40 focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:outline-none"
          aria-label={`Time zone: ${info.country} (${offsetLabel(tz)}), local time ${clock(tz, now)}. Change time zone`}
          title="Time zone used for every date and time"
        >
          <Flag code={info.code} className="h-3.5 w-[21px] max-sm:hidden" />
          <span className="hidden font-semibold xl:inline">{info.country}</span>
          <span className="tabular rounded-md whitespace-nowrap bg-surface-2 px-1.5 py-0.5 font-mono text-xs font-semibold text-ink">{clock(tz, now)}</span>
          <span className="hidden font-mono text-[11px] text-ink-faint 2xl:inline">{offsetLabel(tz)}</span>
          <ChevronDown className="size-3.5 text-ink-faint max-sm:hidden" aria-hidden="true" />
        </button>
      )}
    >
      {(close) => (
        <>
          <MenuLabel>
            <span className="flex items-center gap-1.5">
              <Globe2 className="size-3" aria-hidden="true" /> Show times in
            </span>
          </MenuLabel>
          <div className="scrollbar-thin max-h-[60vh] overflow-y-auto">
            {TIMEZONES.map((z) => {
              const active = z.id === tz;
              return (
                <button
                  key={z.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  onClick={() => {
                    close();
                    if (z.id !== tz) {
                      setTimeZone(z.id);
                      toast.success(`Times now shown in ${z.country} time (${offsetLabel(z.id)})`);
                    }
                  }}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm transition-colors',
                    active ? 'bg-brand-600/10' : 'hover:bg-surface-2',
                  )}
                >
                  <Flag code={z.code} className="h-4 w-6" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-ink">
                      {z.country}
                      {z.id === DEFAULT_TZ && <span className="ml-1.5 text-xs font-normal text-ink-faint">default</span>}
                    </span>
                    <span className="block font-mono text-[11px] text-ink-faint">
                      {z.city} · {offsetLabel(z.id, now)}
                    </span>
                  </span>
                  <span className={cn('tabular font-mono text-xs', active ? 'font-semibold text-ink' : 'text-ink-muted')}>{clock(z.id, now)}</span>
                  {active ? <Check className="size-4 text-brand-600" aria-hidden="true" /> : <span className="size-4" />}
                </button>
              );
            })}
          </div>
          <div className="mt-1 flex items-center gap-2 border-t border-line px-2.5 pt-2.5 pb-1 text-xs text-ink-muted">
            <Laptop className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">
              This device · {deviceInfo ? `${deviceInfo.country}${deviceInfo.id === 'Asia/Kolkata' ? ' (Kerala)' : ''}` : DEVICE_TZ.replace(/_/g, ' ')}
            </span>
            <span className="tabular font-mono font-semibold text-ink">{clock(DEVICE_TZ, now)}</span>
          </div>
          <p className="px-2.5 pt-1 pb-1 text-[11px] text-ink-faint">
            Every date and time, “today”, manual entries and exports use this zone.
          </p>
        </>
      )}
    </Menu>
  );
}
