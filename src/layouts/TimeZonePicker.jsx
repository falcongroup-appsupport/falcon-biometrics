import { Check, ChevronDown, Globe2 } from 'lucide-react';
import { toast } from 'sonner';
import { Menu, MenuLabel } from '@/shared/ui/Menu';
import { cn } from '@/shared/utils/cn';
import { DEFAULT_TZ, TIMEZONES, offsetLabel, setTimeZone, timeZoneInfo, useTimeZone } from '@/shared/time/timezone';

/** Country code → flag emoji (regional indicator letters) */
const flag = (code) => (code ? String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : '🌐');

/**
 * Header control: which time zone every date and time in the dashboard is shown in.
 * Default UAE (Asia/Dubai). Saved in this browser.
 */
export function TimeZonePicker() {
  const tz = useTimeZone();
  const info = timeZoneInfo(tz);
  const now = new Date();

  return (
    <Menu
      panelClassName="w-80"
      trigger={({ toggle, props }) => (
        <button
          type="button"
          onClick={toggle}
          {...props}
          className="flex h-10 items-center gap-2 rounded-xl border border-line bg-surface px-2.5 text-sm text-ink transition-colors hover:border-brand-500/40 focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:outline-none"
          aria-label={`Time zone: ${info.country} (${offsetLabel(tz)}). Change time zone`}
          title="Time zone used for every date and time"
        >
          <span className="text-base leading-none" aria-hidden="true">
            {flag(info.code)}
          </span>
          <span className="hidden font-semibold xl:inline">{info.country}</span>
          <span className="hidden font-mono text-[11px] text-ink-faint sm:inline">{offsetLabel(tz)}</span>
          <ChevronDown className="size-3.5 text-ink-faint" aria-hidden="true" />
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
                  <span className="text-lg leading-none" aria-hidden="true">
                    {flag(z.code)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-ink">
                      {z.country}
                      {z.id === DEFAULT_TZ && <span className="ml-1.5 text-xs font-normal text-ink-faint">default</span>}
                    </span>
                    <span className="block font-mono text-[11px] text-ink-faint">
                      {z.city} · {offsetLabel(z.id, now)}
                    </span>
                  </span>
                  <span className="tabular font-mono text-xs text-ink-muted">{new Intl.DateTimeFormat('en-US', { timeZone: z.id, hour: '2-digit', minute: '2-digit' }).format(now)}</span>
                  {active ? <Check className="size-4 text-brand-600" aria-hidden="true" /> : <span className="size-4" />}
                </button>
              );
            })}
          </div>
          <p className="border-t border-line px-2.5 pt-2 pb-1 text-[11px] text-ink-faint">
            Every date and time, “today”, manual entries and exports use this zone.
          </p>
        </>
      )}
    </Menu>
  );
}
