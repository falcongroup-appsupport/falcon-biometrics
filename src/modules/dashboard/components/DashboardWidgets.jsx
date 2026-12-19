import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  Building2,
  ArrowRight,
  CameraOff,
  ChevronRight,
  ClipboardCheck,
  ClipboardPen,
  LogOut,
  MapPinOff,
  ScanFace,
  Search,
  Sunrise,
  UserX,
} from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/shared/ui/Card';
import { Avatar } from '@/shared/ui/Avatar';
import { Skeleton } from '@/shared/ui/Spinner';
import { EmptyState } from '@/shared/ui/Feedback';
import { cn } from '@/shared/utils/cn';
import { formatNumber, formatSimilarity, formatTime } from '@/shared/utils/format';
import { attendanceTimeOf, departmentNameOf, employeeCode, employeeName } from '@/shared/utils/entity';
import { AttendancePhoto } from '@/modules/attendance/components/AttendancePhoto';

/* ───────────────────────── KPI ───────────────────────── */

const KPI_TONES = {
  emerald: { tile: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300', value: 'text-emerald-700 dark:text-emerald-300', bar: 'bg-emerald-500' },
  sky: { tile: 'bg-sky-500/12 text-sky-700 dark:text-sky-300', value: 'text-sky-700 dark:text-sky-300', bar: 'bg-sky-500' },
  zinc: { tile: 'bg-zinc-500/12 text-zinc-600 dark:text-zinc-300', value: 'text-ink', bar: 'bg-zinc-400' },
  amber: { tile: 'bg-amber-500/15 text-amber-700 dark:text-amber-300', value: 'text-amber-700 dark:text-amber-300', bar: 'bg-amber-500' },
  red: { tile: 'bg-red-500/10 text-red-600 dark:text-red-300', value: 'text-red-700 dark:text-red-300', bar: 'bg-red-500' },
  brand: { tile: 'bg-brand-600/10 text-brand-700 dark:text-brand-300', value: 'text-brand-700 dark:text-brand-300', bar: 'bg-brand-600' },
};

/** Snapshot card (icon tile · mono tag · big number · label · divider · hint) */
export function KpiCard({ icon: Icon, tone = 'zinc', label, value, sub, progress, to, pulse, loading, delay = 0, className, tag }) {
  const t = KPI_TONES[tone] ?? KPI_TONES.zinc;
  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className={cn('grid size-9 place-items-center rounded-lg', t.tile)}>
          {pulse ? (
            <span className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60" />
              <span className="relative inline-flex size-2.5 rounded-full bg-emerald-500" />
            </span>
          ) : (
            <Icon className="size-[18px]" aria-hidden="true" />
          )}
        </span>
        {to ? (
          <ArrowRight className="size-4 text-ink-faint transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        ) : (
          tag && <span className="font-mono text-[11px] font-semibold tracking-widest text-ink-faint uppercase">{tag}</span>
        )}
      </div>
      {loading ? (
        <Skeleton className="mt-4 h-8 w-20" />
      ) : (
        <p className={cn('tabular mt-3 font-display text-[28px] leading-none font-bold tracking-tight', t.value)}>{value}</p>
      )}
      <p className="mt-2 text-sm font-semibold text-ink">{label}</p>
      <div className="mt-3 border-t border-line pt-3">
        {sub && <p className="truncate text-xs text-ink-muted">{sub}</p>}
        {progress != null && !loading && (
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
            <motion.div
              className={cn('h-full rounded-full', t.bar)}
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, progress)}%` }}
              transition={{ duration: 0.7, ease: 'easeOut' }}
            />
          </div>
        )}
      </div>
    </>
  );
  const cls = 'group block h-full rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgb(23_35_31/0.04)]';
  return (
    <motion.div className={cn('h-full', className)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay, duration: 0.25 }}>
      {to ? (
        <Link to={to} className={cn(cls, 'transition-colors hover:border-brand-600/40')}>
          {content}
        </Link>
      ) : (
        <div className={cls}>{content}</div>
      )}
    </motion.div>
  );
}

/* ───────────────────────── presence split ───────────────────────── */

export function PresenceCard({ data, loading }) {
  const { working, checkedOut, notIn, expected, rate, checkIns, checkOuts, manual, isToday } = data;
  const segments = [
    { key: 'working', label: isToday ? 'Working now' : 'No check-out', count: working.length, cls: isToday ? 'bg-emerald-500' : 'bg-amber-500' },
    { key: 'out', label: 'Checked out', count: checkedOut.length, cls: 'bg-sky-500' },
    { key: 'not', label: 'Not checked in', count: notIn.length, cls: 'bg-zinc-300 dark:bg-zinc-700' },
  ];
  const total = Math.max(1, segments.reduce((s, x) => s + x.count, 0));

  return (
    <Card className="flex flex-col">
      <CardHeader icon={Activity} title={isToday ? 'Attendance today' : 'Attendance'} description={isToday ? 'Live · updates every minute' : 'End of the selected day'} chip={isToday ? 'Live' : undefined} />
      <CardBody className="flex flex-1 flex-col">
        {loading ? (
          <Skeleton className="h-48 w-full" />
        ) : (
          <>
            <div className="flex items-end gap-2">
              <span className="tabular font-display text-5xl font-semibold tracking-tight text-ink">{rate}%</span>
              <span className="mb-1.5 text-sm text-ink-muted">
                present · {formatNumber(expected - notIn.length)} of {formatNumber(expected)}
              </span>
            </div>

            <div className="mt-5 flex h-3 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={segments.map((s) => `${s.label} ${s.count}`).join(', ')}>
              {segments.map((s) =>
                s.count ? (
                  <motion.div
                    key={s.key}
                    className={cn('h-full first:rounded-l-full last:rounded-r-full', s.cls)}
                    initial={{ width: 0 }}
                    animate={{ width: `${(s.count / total) * 100}%` }}
                    transition={{ duration: 0.7, ease: 'easeOut' }}
                  />
                ) : null,
              )}
            </div>

            <ul className="mt-5 mb-5 space-y-2.5">
              {segments.map((s) => (
                <li key={s.key} className="flex items-center gap-2.5 text-sm">
                  <span className={cn('size-2.5 rounded-sm', s.cls)} aria-hidden="true" />
                  <span className="text-ink-muted">{s.label}</span>
                  <span className="tabular ml-auto font-semibold text-ink">{formatNumber(s.count)}</span>
                  <span className="tabular w-10 text-right text-xs text-ink-faint">{Math.round((s.count / total) * 100)}%</span>
                </li>
              ))}
            </ul>

            <div className="mt-auto grid grid-cols-3 gap-2 border-t border-line pt-4 text-center">
              {[
                ['Check-ins', checkIns],
                ['Check-outs', checkOuts],
                ['Manual', manual.length],
              ].map(([label, value]) => (
                <div key={label}>
                  <p className="tabular font-display text-lg font-semibold text-ink">{formatNumber(value)}</p>
                  <p className="text-[11px] text-ink-faint">{label}</p>
                </div>
              ))}
            </div>
          </>
        )}
      </CardBody>
    </Card>
  );
}

/* ───────────────────────── people ───────────────────────── */

function PersonRow({ to, avatar, name, sub, right, rightSub }) {
  return (
    <li>
      <Link to={to} className="flex items-center gap-3 px-5 py-2.5 transition-colors hover:bg-surface-2/70 focus-visible:bg-surface-2 focus-visible:outline-none">
        {avatar}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-ink">{name || '—'}</p>
          <p className="truncate text-xs text-ink-faint">{sub}</p>
        </div>
        <div className="text-right">
          <p className="tabular text-sm font-medium text-ink">{right}</p>
          {rightSub && <p className="text-[11px] text-ink-faint">{rightSub}</p>}
        </div>
        <ChevronRight className="size-4 shrink-0 text-ink-faint" aria-hidden="true" />
      </Link>
    </li>
  );
}

/** Who's working / checked out / not in — tabs, search, photos; rows open the day or employee page */
export function PeopleCard({ data, date, loading }) {
  const { working, checkedOut, notIn, isToday } = data;
  const [tab, setTab] = useState('working');
  const [q, setQ] = useState('');

  const tabs = [
    { key: 'working', label: isToday ? 'Working now' : 'No check-out', count: working.length, dot: isToday ? 'bg-emerald-500' : 'bg-amber-500' },
    { key: 'out', label: 'Checked out', count: checkedOut.length, dot: 'bg-sky-500' },
    { key: 'not', label: 'Not checked in', count: notIn.length, dot: 'bg-zinc-400' },
  ];

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    const match = (name, code) => !term || `${name ?? ''} ${code ?? ''}`.toLowerCase().includes(term);
    if (tab === 'not') return notIn.filter((e) => match(employeeName(e), employeeCode(e)));
    return (tab === 'working' ? working : checkedOut).filter((p) => match(p.name, p.code));
  }, [tab, q, working, checkedOut, notIn]);

  return (
    <Card className="flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <div role="tablist" className="flex flex-wrap gap-1">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                'inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
                tab === t.key ? 'bg-surface-2 text-ink' : 'text-ink-muted hover:text-ink',
              )}
            >
              <span className={cn('size-2 rounded-full', t.dot)} aria-hidden="true" />
              {t.label}
              <span className="tabular rounded-md bg-surface-2 px-1.5 text-[11px] text-ink-muted">{t.count}</span>
            </button>
          ))}
        </div>
        <label className="relative w-full sm:w-52">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Find someone"
            aria-label="Find someone"
            className="h-8 w-full rounded-lg border border-line bg-surface pr-2 pl-8 text-sm text-ink placeholder:text-ink-faint focus:border-brand-500 focus:outline-none"
          />
        </label>
      </div>

      <ul className="scrollbar-thin max-h-[420px] min-h-[220px] flex-1 divide-y divide-line overflow-y-auto">
        {loading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <li key={i} className="px-5 py-3">
              <Skeleton className="h-9 w-full" />
            </li>
          ))
        ) : rows.length === 0 ? (
          <li>
            <EmptyState
              icon={tab === 'not' ? UserX : tab === 'out' ? LogOut : ScanFace}
              title={q ? 'No match' : tab === 'not' ? 'Everyone has checked in' : tab === 'out' ? 'Nobody has checked out yet' : isToday ? 'Nobody is checked in right now' : 'Every check-in has a check-out'}
            />
          </li>
        ) : tab === 'not' ? (
          rows.map((e) => (
            <PersonRow
              key={e.id}
              to={`/employees/${e.id}`}
              avatar={<Avatar name={employeeName(e)} className="size-9" />}
              name={employeeName(e)}
              sub={[employeeCode(e), departmentNameOf(e)].filter(Boolean).join(' · ')}
              right="—"
              rightSub="No record"
            />
          ))
        ) : (
          rows.map((p) => (
            <PersonRow
              key={p.employeeId}
              to={`/employees/${p.employeeId}/day?date=${date}`}
              avatar={<AttendancePhoto record={p.state === 'in' ? p.lastIn ?? p.last : p.last} interactive={false} className="size-9" />}
              name={p.name}
              sub={[p.code, p.departmentName].filter(Boolean).join(' · ')}
              right={formatTime(attendanceTimeOf(p.state === 'in' ? p.lastIn ?? p.last : p.last))}
              rightSub={p.state === 'in' ? (isToday ? 'checked in' : 'last check-in') : `left · in ${formatTime(attendanceTimeOf(p.firstIn))}`}
            />
          ))
        )}
      </ul>
    </Card>
  );
}

/* ───────────────────────── breakdown ───────────────────────── */

export function BreakdownCard({ data, loading }) {
  const { breakdown, groupBy, isToday } = data;
  return (
    <Card>
      <CardHeader
        icon={Building2}
        title={groupBy === 'company' ? 'By company' : 'By department'}
        description="Present out of expected employees"
        actions={
          <div className="flex items-center gap-3 text-xs text-ink-muted">
            <span className="flex items-center gap-1.5">
              <span className={cn('size-2.5 rounded-sm', isToday ? 'bg-emerald-500' : 'bg-amber-500')} aria-hidden="true" />{' '}
              {isToday ? 'Working now' : 'No check-out'}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-sky-500" aria-hidden="true" /> Checked out
            </span>
          </div>
        }
      />
      <CardBody className="space-y-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)
        ) : breakdown.length === 0 ? (
          <p className="text-sm text-ink-muted">No employees in this scope.</p>
        ) : (
          breakdown.map((g) => {
            const out = g.present - g.working;
            return (
              <div key={g.key}>
                <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate font-medium text-ink">{g.name}</span>
                  <span className="tabular shrink-0 text-ink-muted">
                    <span className="font-semibold text-ink">{g.present}</span> / {g.expected}
                    <span className="ml-2 inline-block w-10 text-right text-xs">{g.rate}%</span>
                  </span>
                </div>
                <div className="flex h-2.5 overflow-hidden rounded-full bg-surface-2">
                  <motion.div
                    className={cn('h-full', isToday ? 'bg-emerald-500' : 'bg-amber-500')}
                    initial={{ width: 0 }}
                    animate={{ width: `${g.expected ? (g.working / g.expected) * 100 : 0}%` }}
                    transition={{ duration: 0.6 }}
                  />
                  <motion.div
                    className="h-full bg-sky-500"
                    initial={{ width: 0 }}
                    animate={{ width: `${g.expected ? (out / g.expected) * 100 : 0}%` }}
                    transition={{ duration: 0.6, delay: 0.1 }}
                  />
                </div>
              </div>
            );
          })
        )}
      </CardBody>
    </Card>
  );
}

/* ───────────────────────── attention ───────────────────────── */

function AttentionRow({ icon: Icon, tone, title, detail, count, to }) {
  const body = (
    <>
      <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl', KPI_TONES[tone])}>
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink">{title}</p>
        <p className="truncate text-xs text-ink-faint">{detail}</p>
      </div>
      <span className="tabular font-display text-lg font-semibold text-ink">{count}</span>
      {to && <ChevronRight className="size-4 shrink-0 text-ink-faint" aria-hidden="true" />}
    </>
  );
  return (
    <li>
      {to ? (
        <Link to={to} className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-surface-2/70">
          {body}
        </Link>
      ) : (
        <div className="flex items-center gap-3 px-2 py-2">{body}</div>
      )}
    </li>
  );
}

export function AttentionCard({ data, date, loading }) {
  const { pending, working, manual, noPhoto, mocked, mockReported, isToday } = data;
  const items = [
    pending.length > 0 && { key: 'pending', icon: ClipboardCheck, tone: 'brand', title: 'Pending approvals', detail: 'New registrations waiting for HR', count: pending.length, to: '/approvals' },
    !isToday && working.length > 0 && { key: 'missing', icon: AlertTriangle, tone: 'amber', title: 'Missing check-outs', detail: 'Checked in but never checked out', count: working.length },
    manual.length > 0 && { key: 'manual', icon: ClipboardPen, tone: 'amber', title: 'Manual entries', detail: 'Added by HR for this day', count: manual.length, to: '/attendance' },
    noPhoto.length > 0 && { key: 'photo', icon: CameraOff, tone: 'zinc', title: 'Records without photo', detail: 'Face check-ins with no capture image', count: noPhoto.length },
    mockReported && mocked.length > 0 && { key: 'gps', icon: MapPinOff, tone: 'brand', title: 'Fake GPS detected', detail: 'Device reported a mocked location', count: mocked.length },
  ].filter(Boolean);

  return (
    <Card className="flex flex-col">
      <CardHeader icon={AlertTriangle} title="Needs attention" description="Things HR should look at today" />
      <CardBody className="flex-1 pt-3">
        {loading ? (
          <Skeleton className="h-32 w-full" />
        ) : items.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center py-6 text-center">
            <span className="grid size-11 place-items-center rounded-2xl bg-emerald-500/12 text-emerald-600">
              <ClipboardCheck className="size-5" aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm font-medium text-ink">All clear</p>
            <p className="text-xs text-ink-faint">Nothing needs HR action right now.</p>
          </div>
        ) : (
          <ul className="-mx-2 space-y-1">
            {items.map(({ key, ...item }) => (
              <AttentionRow key={key} {...item} />
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}

/* ───────────────────────── arrivals & face quality ───────────────────────── */

export function EarliestArrivalsCard({ data, date, loading }) {
  return (
    <Card>
      <CardHeader title="First to arrive" icon={Sunrise} />
      <ul className="divide-y divide-line">
        {loading ? (
          <li className="p-5">
            <Skeleton className="h-32 w-full" />
          </li>
        ) : data.earliest.length === 0 ? (
          <li className="px-5 pb-5 text-sm text-ink-muted">No check-ins yet.</li>
        ) : (
          data.earliest.map((p, i) => (
            <li key={p.employeeId}>
              <Link to={`/employees/${p.employeeId}/day?date=${date}`} className="flex items-center gap-3 px-5 py-2.5 transition-colors hover:bg-surface-2/70">
                <span className="tabular w-4 text-xs font-semibold text-ink-faint">{i + 1}</span>
                <AttendancePhoto record={p.firstIn} interactive={false} />
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{p.name}</span>
                <span className="tabular text-sm text-ink-muted">{formatTime(attendanceTimeOf(p.firstIn))}</span>
              </Link>
            </li>
          ))
        )}
      </ul>
    </Card>
  );
}

export function FaceQualityCard({ data, loading }) {
  const { avgFace, lowestFaces } = data;
  return (
    <Card>
      <CardHeader title="Face match" description="Similarity scores of the day's face check-ins" icon={ScanFace} />
      <CardBody className="pt-1">
        {loading ? (
          <Skeleton className="h-32 w-full" />
        ) : avgFace == null ? (
          <p className="text-sm text-ink-muted">No face-verified records.</p>
        ) : (
          <>
            <div className="flex items-baseline gap-2">
              <span className="tabular font-display text-3xl font-semibold text-ink">{formatSimilarity(avgFace)}</span>
              <span className="text-sm text-ink-muted">average</span>
            </div>
            <p className="mt-4 mb-2 text-xs font-medium text-ink-muted">Lowest matches</p>
            <ul className="space-y-2">
              {lowestFaces.map((r) => (
                <li key={r.id}>
                  <Link to={`/attendance?record=${r.id}`} className="flex items-center gap-3 rounded-lg transition-colors hover:bg-surface-2/70">
                    <AttendancePhoto record={r} interactive={false} />
                    <span className="min-w-0 flex-1 truncate text-sm text-ink">{employeeName(r)}</span>
                    <span className="tabular text-xs text-ink-faint">{formatTime(attendanceTimeOf(r))}</span>
                    <span className="tabular w-14 text-right font-mono text-sm font-medium text-ink">{formatSimilarity(r.faceSimilarity)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </CardBody>
    </Card>
  );
}
