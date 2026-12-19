import { Link } from 'react-router';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import {
  BadgeCheck,
  Briefcase,
  Building2,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardPen,
  Copy,
  Fingerprint,
  Hash,
  IdCard,
  Network,
  RotateCcw,
  ScanFace,
  ShieldCheck,
  Timer,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { EnumBadge } from '@/shared/ui/Badge';
import { Skeleton } from '@/shared/ui/Spinner';
import { ObjectDetails } from '@/shared/ui/KeyValueGrid';
import { REGISTRATION_STATUS, FACE_POSES } from '@/shared/utils/enums';
import { cn } from '@/shared/utils/cn';
import { formatDate, formatDateTime, formatHours, formatTime, humanize } from '@/shared/utils/format';
import { companyNameOf, departmentNameOf, employeeCode, employeeName } from '@/shared/utils/entity';
import { AttendancePhoto } from '@/modules/attendance/components/AttendancePhoto';
import { dayStatus } from '@/modules/attendance/components/DaySummary';
import { EXPECTED_BIOMETRICS, MigrationNotice, migrationState } from './BiometricStatusCard';
import { USER_ID_FIELDS, useUserName } from '@/modules/users/hooks/useUserName';

/* ───────────────────────── helpers ───────────────────────── */

const pick = (obj, keys) => {
  if (!obj) return null;
  for (const k of keys) if (obj[k] != null && obj[k] !== '') return obj[k];
  return null;
};

function CopyButton({ value, label }) {
  if (!value) return null;
  return (
    <button
      type="button"
      onClick={() =>
        navigator.clipboard
          ?.writeText(String(value))
          .then(() => toast.success(`${label} copied`), () => toast.error('Clipboard is not available'))
      }
      className="rounded-md p-1 text-ink-faint transition-colors hover:bg-surface-2 hover:text-ink"
      aria-label={`Copy ${label}`}
      title={`Copy ${label}`}
    >
      <Copy className="size-3.5" />
    </button>
  );
}

/** Face ID readiness from the biometric status (spec §8.1 / §16.4) */
export function faceReadiness(status, error) {
  if (error || !status) return { key: 'none', label: 'Not registered', tone: 'sky', hint: 'Register in the mobile app' };
  const state = migrationState(status);
  if (state === 'legacy') return { key: 'legacy', label: 'Needs reset', tone: 'amber', hint: 'Old templates' };
  if (state === 'awaiting') {
    const n = status.registeredPoses?.length ?? Number(status.totalTemplates ?? 0);
    return { key: 'awaiting', label: 'Incomplete', tone: 'sky', hint: `${n}/3 poses registered` };
  }
  return { key: 'ready', label: 'Ready', tone: 'emerald', hint: '3/3 poses · V2 model' };
}

const TONE = {
  emerald: { chip: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400', text: 'text-emerald-700 dark:text-emerald-400' },
  amber: { chip: 'bg-amber-500/12 text-amber-600 dark:text-amber-400', text: 'text-amber-700 dark:text-amber-400' },
  sky: { chip: 'bg-sky-500/12 text-sky-600 dark:text-sky-400', text: 'text-sky-700 dark:text-sky-400' },
  red: { chip: 'bg-red-500/12 text-red-600 dark:text-red-400', text: 'text-red-700 dark:text-red-400' },
  neutral: { chip: 'bg-surface-2 text-ink-muted', text: 'text-ink' },
};

/* ───────────────────────── hero ───────────────────────── */

function QuickTile({ icon: Icon, tone = 'neutral', label, value, hint, to, pulse }) {
  const body = (
    <>
      <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', TONE[tone].chip)}>
        {pulse ? (
          <span className="relative flex size-2.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60" />
            <span className="relative inline-flex size-2.5 rounded-full bg-emerald-500" />
          </span>
        ) : (
          <Icon className="size-5" aria-hidden="true" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-ink-muted">{label}</p>
        <p className={cn('truncate font-display text-base font-semibold', TONE[tone].text)}>{value}</p>
        {hint && <p className="truncate text-xs text-ink-faint">{hint}</p>}
      </div>
      {to && <ChevronRight className="size-4 shrink-0 text-ink-faint transition-transform group-hover:translate-x-0.5" aria-hidden="true" />}
    </>
  );
  const cls = 'group flex items-center gap-3 rounded-2xl border border-line bg-surface-2/40 p-3.5';
  return to ? (
    <Link to={to} className={cn(cls, 'transition-colors hover:border-brand-600/40 hover:bg-surface-2/70')}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/**
 * Profile header: banner, latest capture photo (or initials), identity, actions and today's quick stats.
 */
export function ProfileHero({ employee, latestRecord, today, todayLoading, biometrics, actions, todayHref }) {
  const name = employeeName(employee);
  const status = dayStatus(today ?? {});
  const face = faceReadiness(biometrics.data, biometrics.error);

  const todayTile = {
    working: { value: 'Working now', hint: `Since ${formatTime(today?.firstCheckIn)}`, tone: 'emerald', pulse: true },
    complete: { value: 'Checked out', hint: `At ${formatTime(today?.lastCheckOut)}`, tone: 'neutral' },
    incomplete: { value: 'Missing check-out', hint: `In at ${formatTime(today?.firstCheckIn)}`, tone: 'amber' },
    none: { value: 'Not checked in', hint: 'No attendance yet today', tone: 'neutral' },
  }[status.key];

  const sessions = (today?.timeline ?? []).filter((t) => t.type === 'WORKING').length;

  return (
    <Card className="overflow-hidden">
      {/* Banner */}
      <div className="relative h-32 overflow-hidden bg-sidebar">
        <div className="pointer-events-none absolute -top-24 -right-16 size-80 rounded-full bg-brand-600/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 size-72 rounded-full bg-emerald-500/10 blur-3xl" aria-hidden="true" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.06] [background-image:linear-gradient(to_right,white_1px,transparent_1px),linear-gradient(to_bottom,white_1px,transparent_1px)] [background-size:32px_32px]"
          aria-hidden="true"
        />
        <Link
          to="/employees"
          className="absolute top-4 left-5 inline-flex items-center gap-1 rounded-lg bg-white/5 px-2.5 py-1.5 text-xs font-medium text-zinc-300 backdrop-blur transition-colors hover:bg-white/10 hover:text-white"
        >
          <ChevronLeft className="size-3.5" aria-hidden="true" /> Employees
        </Link>
      </div>

      <div className="px-5 pb-5 sm:px-6 sm:pb-6">
        {/* Identity row */}
        <div className="flex flex-wrap items-end gap-x-5 gap-y-4">
          {/* Only the photo overlaps the banner; the name stays on the card surface */}
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.3 }}
            className="relative z-10 -mt-12"
          >
            <AttendancePhoto
              record={latestRecord}
              fallbackName={name}
              square
              className="size-24 rounded-2xl text-2xl ring-4 ring-surface"
            />
            {latestRecord && (
              <span className="absolute -right-1.5 -bottom-1.5 grid size-7 place-items-center rounded-lg bg-surface text-ink-muted shadow ring-1 ring-line" title="Latest capture photo">
                <ScanFace className="size-3.5" aria-hidden="true" />
              </span>
            )}
          </motion.div>

          <div className="min-w-0 flex-1 pb-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="truncate font-display text-2xl font-semibold tracking-tight text-ink">{name || 'Employee'}</h1>
              <EnumBadge map={REGISTRATION_STATUS} value={employee.registrationStatus} />
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-muted">
              <span className="inline-flex items-center gap-1 font-mono text-xs text-ink">
                {employeeCode(employee) || '—'}
                <CopyButton value={employeeCode(employee)} label="Employee code" />
              </span>
              {employee.designation && (
                <span className="inline-flex items-center gap-1.5">
                  <Briefcase className="size-3.5 text-ink-faint" aria-hidden="true" />
                  {employee.designation}
                </span>
              )}
              {companyNameOf(employee) && (
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="size-3.5 text-ink-faint" aria-hidden="true" />
                  {companyNameOf(employee)}
                </span>
              )}
              {departmentNameOf(employee) && (
                <span className="inline-flex items-center gap-1.5">
                  <Network className="size-3.5 text-ink-faint" aria-hidden="true" />
                  {departmentNameOf(employee)}
                </span>
              )}
            </div>
          </div>

          {actions && <div className="flex flex-wrap items-center gap-2 pb-1">{actions}</div>}
        </div>

        {/* Quick stats */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {todayLoading ? (
            Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-[74px] rounded-2xl" />)
          ) : (
            <>
              <QuickTile
                icon={CalendarClock}
                label="Today"
                value={todayTile.value}
                hint={todayTile.hint}
                tone={todayTile.tone}
                pulse={todayTile.pulse}
                to={status.key !== 'none' ? todayHref : undefined}
              />
              <QuickTile
                icon={Timer}
                label="Worked today"
                value={status.key === 'none' ? '—' : formatHours(today?.totalWorkingHours, today?.totalWorkingSeconds)}
                hint={status.key === 'none' ? undefined : `${sessions} session${sessions === 1 ? '' : 's'} · break ${formatHours(today?.totalBreakHours, today?.totalBreakSeconds)}`}
                tone={status.key === 'none' ? 'neutral' : 'emerald'}
              />
            </>
          )}
          {biometrics.isLoading ? (
            <Skeleton className="h-[74px] rounded-2xl" />
          ) : (
            <QuickTile icon={ScanFace} label="Face ID" value={face.label} hint={face.hint} tone={face.tone} />
          )}
          <QuickTile
            icon={employee.attendanceEnabled ? UserCheck : ShieldCheck}
            label="Attendance"
            value={employee.attendanceEnabled ? 'Enabled' : 'Disabled'}
            hint={employee.attendanceEnabled ? 'Can check in from the app' : employee.registrationStatus === 'PENDING_APPROVAL' ? 'Enabled after approval' : 'Cannot check in'}
            tone={employee.attendanceEnabled ? 'emerald' : 'neutral'}
          />
        </div>
      </div>
    </Card>
  );
}

/* ───────────────────────── sidebar cards ───────────────────────── */

function SideCard({ title, icon: Icon, action, children }) {
  return (
    <Card>
      <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
        <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-ink">
          <Icon className="size-4 text-ink-faint" aria-hidden="true" />
          {title}
        </h2>
        {action}
      </div>
      <div className="px-5 pb-5">{children}</div>
    </Card>
  );
}

function InfoRow({ icon: Icon, label, children }) {
  return (
    <li className="flex items-start gap-3 py-2.5">
      <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-surface-2 text-ink-faint">
        <Icon className="size-3.5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium tracking-wide text-ink-faint uppercase">{label}</p>
        <div className="mt-0.5 text-sm break-words text-ink">{children}</div>
      </div>
    </li>
  );
}

export function DetailsCard({ employee }) {
  return (
    <SideCard title="Details" icon={IdCard}>
      <ul className="divide-y divide-line">
        <InfoRow icon={Hash} label="Employee code">
          <span className="inline-flex items-center gap-1 font-mono text-xs">
            {employeeCode(employee) || '—'}
            <CopyButton value={employeeCode(employee)} label="Employee code" />
          </span>
        </InfoRow>
        <InfoRow icon={Building2} label="Company">
          {companyNameOf(employee) || '—'}
        </InfoRow>
        <InfoRow icon={Network} label="Department">
          {departmentNameOf(employee) || '—'}
        </InfoRow>
        <InfoRow icon={Briefcase} label="Designation">
          {employee.designation || '—'}
        </InfoRow>
        <InfoRow icon={CalendarPlus} label="Registered">
          {formatDate(employee.createdAt ?? employee.registeredAt)}
        </InfoRow>
        <InfoRow icon={Fingerprint} label="Registration ID">
          {employee.registrationId ? (
            <span className="flex items-center gap-1">
              <span className="truncate font-mono text-[11px] text-ink-muted" title={employee.registrationId}>
                {employee.registrationId}
              </span>
              <CopyButton value={employee.registrationId} label="Registration ID" />
            </span>
          ) : (
            '—'
          )}
        </InfoRow>
      </ul>
    </SideCard>
  );
}

export function FaceIdCard({ biometrics, canReset, onReset }) {
  const { data, isLoading, error } = biometrics;
  const face = faceReadiness(data, error);
  const poses = data?.registeredPoses ?? [];
  const checks = data
    ? [
        { label: 'Templates', value: `${data.totalTemplates ?? 0}/${EXPECTED_BIOMETRICS.totalTemplates}`, ok: data.totalTemplates === EXPECTED_BIOMETRICS.totalTemplates },
        { label: 'Embedding', value: data.embeddingDimension ?? '—', ok: data.embeddingDimension === EXPECTED_BIOMETRICS.embeddingDimension },
        { label: 'Model', value: data.modelVersion === EXPECTED_BIOMETRICS.modelVersion ? 'V2 aligned' : data.modelVersion || '—', ok: data.modelVersion === EXPECTED_BIOMETRICS.modelVersion },
      ]
    : [];

  return (
    <SideCard
      title="Face ID"
      icon={ScanFace}
      action={
        canReset && data ? (
          <Button size="sm" variant="ghost" icon={RotateCcw} onClick={onReset} className="-mr-2">
            Reset
          </Button>
        ) : null
      }
    >
      {isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <div className="space-y-4">
          <div className={cn('flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium', TONE[face.tone].chip)}>
            {face.key === 'ready' ? <CheckCircle2 className="size-4" aria-hidden="true" /> : <ScanFace className="size-4" aria-hidden="true" />}
            {face.label}
            <span className="ml-auto text-xs font-normal opacity-80">{face.hint}</span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {FACE_POSES.map((pose) => {
              const ok = poses.includes(pose);
              return (
                <div
                  key={pose}
                  className={cn(
                    'flex flex-col items-center gap-1.5 rounded-xl border py-3 text-xs font-medium',
                    ok ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-400' : 'border-dashed border-line text-ink-faint',
                  )}
                >
                  <ScanFace
                    className={cn('size-5', pose === 'LEFT' && '-scale-x-100', pose !== 'FRONT' && 'opacity-80')}
                    aria-hidden="true"
                  />
                  {humanize(pose)}
                </div>
              );
            })}
          </div>

          {checks.length > 0 && (
            <dl className="grid grid-cols-3 gap-2 text-center">
              {checks.map((c) => (
                <div key={c.label} className="rounded-lg bg-surface-2/60 px-2 py-2">
                  <dt className="text-[10px] font-medium tracking-wide text-ink-faint uppercase">{c.label}</dt>
                  <dd className={cn('mt-0.5 truncate text-xs font-semibold', c.ok ? 'text-ink' : 'text-amber-600 dark:text-amber-400')} title={String(c.value)}>
                    {c.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          {data && <MigrationNotice status={data} canReset={canReset} onReset={onReset} />}
          {error && !data && (
            <p className="text-sm text-ink-muted">No face templates yet. The employee registers their face (front, right, left) in the mobile app.</p>
          )}
        </div>
      )}
    </SideCard>
  );
}

/** Registration → review timeline, built from the employee + GET /employees/{id}/approval-details */
export function ApprovalCard({ employee, approval, canReview, onApprove, onReject }) {
  const status = employee.registrationStatus;
  const d = approval.data ?? {};
  const nameOf = useUserName();
  // Prefer a name the API sends; otherwise turn the user id (approvedBy: 2) into a name
  const byRaw = pick(d, ['approvedByName', 'reviewedByName', 'rejectedByName', 'approvedBy', 'reviewedBy', 'rejectedBy']);
  const by = byRaw != null ? nameOf(byRaw, { fallback: null }) : null;
  const userFields = Object.fromEntries(USER_ID_FIELDS.map((k) => [k, (v) => nameOf(v)]));
  const at = pick(d, ['approvedAt', 'reviewedAt', 'rejectedAt']) ?? pick(employee, ['approvedAt', 'reviewedAt', 'rejectedAt']);
  const remarks = pick(d, ['remarks', 'approvalRemarks']) ?? employee.remarks;
  const rejection = pick(d, ['rejectionReason']) ?? employee.rejectionReason;
  const verified = d.identityVerified ?? employee.identityVerified;

  const steps = [
    {
      key: 'registered',
      icon: Fingerprint,
      tone: 'neutral',
      title: 'Registered from the mobile app',
      when: formatDateTime(employee.createdAt ?? employee.registeredAt),
    },
  ];
  if (status === 'PENDING_APPROVAL') {
    steps.push({ key: 'pending', icon: CalendarClock, tone: 'amber', title: 'Waiting for HR review', pending: true });
  } else if (status === 'REJECTED') {
    steps.push({ key: 'rejected', icon: XCircle, tone: 'red', title: by ? `Rejected by ${by}` : 'Rejected', when: at && formatDateTime(at), note: rejection });
  } else {
    steps.push({
      key: 'approved',
      icon: BadgeCheck,
      tone: 'emerald',
      title: by ? `Approved by ${by}` : 'Approved',
      when: at && formatDateTime(at),
      note: remarks,
      verified,
    });
    if (status === 'INACTIVE') steps.push({ key: 'inactive', icon: ShieldCheck, tone: 'neutral', title: 'Marked inactive' });
  }

  const extra = approval.data && typeof approval.data === 'object';

  return (
    <SideCard title="Approval" icon={ClipboardPen}>
      {approval.isLoading ? (
        <Skeleton className="h-28 w-full" />
      ) : (
        <>
          <ol className="relative space-y-5 before:absolute before:top-2 before:bottom-2 before:left-[13px] before:w-px before:bg-line">
            {steps.map((s) => (
              <li key={s.key} className="relative flex gap-3">
                <span className={cn('relative z-10 grid size-7 shrink-0 place-items-center rounded-full ring-4 ring-surface', TONE[s.tone].chip)}>
                  <s.icon className="size-3.5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <p className={cn('text-sm font-semibold', s.tone === 'neutral' ? 'text-ink' : TONE[s.tone].text)}>{s.title}</p>
                  {s.when && <p className="tabular text-xs text-ink-faint">{s.when}</p>}
                  {s.verified && (
                    <p className="mt-1 inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="size-3" aria-hidden="true" /> Identity verified
                    </p>
                  )}
                  {s.note && <p className="mt-2 rounded-lg bg-surface-2/70 px-3 py-2 text-sm text-ink-muted">“{s.note}”</p>}
                  {s.pending && canReview && (
                    <div className="mt-3 flex gap-2">
                      <Button size="sm" variant="success" icon={BadgeCheck} onClick={onApprove}>
                        Review & approve
                      </Button>
                      <Button size="sm" variant="secondary" icon={XCircle} onClick={onReject}>
                        Reject
                      </Button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
          {extra && (
            <details className="group mt-4 rounded-xl border border-line px-3 py-2 text-sm">
              <summary className="cursor-pointer list-none text-xs font-medium text-ink-muted marker:hidden group-open:mb-3">
                <span className="inline-flex items-center gap-1">
                  <ChevronRight className="size-3 transition-transform group-open:rotate-90" aria-hidden="true" /> All approval details
                </span>
              </summary>
              <ObjectDetails data={approval.data} exclude={['id', 'employeeId', 'approvedByName', 'reviewedByName', 'rejectedByName']} columns={1} format={userFields} />
            </details>
          )}
        </>
      )}
    </SideCard>
  );
}
