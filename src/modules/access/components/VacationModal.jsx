import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CalendarOff, CalendarPlus, Palmtree, PlayCircle } from 'lucide-react';
import { Modal } from '@/shared/ui/Modal';
import { Button } from '@/shared/ui/Button';
import { Badge } from '@/shared/ui/Badge';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { EmptyState, ErrorBanner } from '@/shared/ui/Feedback';
import { Skeleton } from '@/shared/ui/Spinner';
import { Input, Textarea } from '@/shared/forms/Fields';
import { REASON_MAX, REASON_MIN, reasonSchema } from '@/shared/forms/validation';
import { cn } from '@/shared/utils/cn';
import { formatDate, formatDateTime, todayISO } from '@/shared/utils/format';
import { employeeName } from '@/shared/utils/entity';
import { useResume, useSuspend, useSuspensions } from '../hooks/useAccess';
import { SUSPENSION_STATUS, coversDay, currentSuspension } from '../utils/accessUtils';

const notFound = (e) => e?.response?.status === 404;

const suspendSchema = z
  .object({ startDate: z.string().min(1, 'Start date is required'), endDate: z.string().min(1, 'End date is required'), reason: reasonSchema('Reason') })
  .refine((v) => v.endDate >= v.startDate, { path: ['endDate'], message: 'End date must be on or after the start date' });

const range = (s) => (s.startDate === s.lastDay ? formatDate(s.startDate) : `${formatDate(s.startDate)} → ${formatDate(s.lastDay)}`);

/** Vacation pop-up — suspend and resume attendance, and the employee's vacation history */
export function VacationModal({ open, onClose, employee, canWrite }) {
  const employeeId = employee?.id;
  const list = useSuspensions(open ? employeeId : null);
  const suspend = useSuspend();
  const resume = useResume();
  const [adding, setAdding] = useState(false);
  const [resuming, setResuming] = useState(null);

  const items = list.error && notFound(list.error) ? [] : (list.data ?? []);
  const current = currentSuspension(items);

  const { register, handleSubmit, reset, control, formState: { errors } } = useForm({
    resolver: zodResolver(suspendSchema),
    mode: 'onTouched',
    defaultValues: { startDate: todayISO(), endDate: todayISO(), reason: '' },
  });
  const reason = useWatch({ control, name: 'reason' });
  const start = useWatch({ control, name: 'startDate' });

  useEffect(() => {
    if (open) {
      setAdding(false);
      reset({ startDate: todayISO(), endDate: todayISO(), reason: '' });
    }
  }, [open, reset]);

  const onSubmit = (v) => {
    const overlap = items.find((s) => s.status !== 'CANCELLED' && s.status !== 'RESUMED' && s.startDate <= v.endDate && v.startDate <= s.lastDay);
    if (overlap && !window.confirm(`This overlaps the vacation ${range(overlap)}. Add it anyway?`)) return;
    suspend.mutate(
      { employeeId, payload: { startDate: v.startDate, endDate: v.endDate, reason: v.reason.trim() } },
      {
        onSuccess: () => {
          setAdding(false);
          reset({ startDate: todayISO(), endDate: todayISO(), reason: '' });
        },
      },
    );
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Vacation & attendance suspension"
      description={`${employeeName(employee ?? {}) || 'This employee'} can't check in while suspended. A check-out for an open check-in still works.`}
      size="lg"
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      {/* Now */}
      <div className={cn('mb-5 flex flex-wrap items-center gap-4 rounded-2xl border p-4', current ? 'border-amber-500/30 bg-amber-500/[0.07]' : 'border-line bg-surface-2/50')}>
        <span className={cn('grid size-11 place-items-center rounded-xl', current ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300' : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400')}>
          {current ? <Palmtree className="size-5" aria-hidden="true" /> : <PlayCircle className="size-5" aria-hidden="true" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-base font-semibold text-ink">{current ? 'On vacation — check-in blocked' : 'Attendance active'}</p>
          <p className="text-sm text-ink-muted">{current ? `${range(current)} · ${current.reason}` : 'No suspension today.'}</p>
        </div>
        {current && canWrite && (
          <Button variant="success" icon={PlayCircle} onClick={() => setResuming(current)}>
            Resume now
          </Button>
        )}
        {!current && canWrite && !adding && (
          <Button icon={CalendarPlus} onClick={() => setAdding(true)}>
            Suspend attendance
          </Button>
        )}
      </div>

      {/* New suspension */}
      {adding && (
        <form className="mb-6 space-y-4 rounded-2xl border border-line p-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          <h3 className="font-display text-sm font-semibold text-ink">New vacation / suspension</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="From" type="date" required error={errors.startDate?.message} {...register('startDate')} />
            <Input label="To" type="date" required min={start || undefined} error={errors.endDate?.message} {...register('endDate')} />
          </div>
          <Textarea label="Reason" required rows={2} placeholder="e.g. Annual vacation" count={reason} minChars={REASON_MIN} maxChars={REASON_MAX} error={errors.reason?.message} {...register('reason')} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAdding(false)} disabled={suspend.isPending}>
              Cancel
            </Button>
            <Button type="submit" icon={CalendarOff} loading={suspend.isPending}>
              Suspend
            </Button>
          </div>
        </form>
      )}

      {/* History */}
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-display text-sm font-semibold text-ink">History</h3>
        {!adding && canWrite && current && (
          <Button size="sm" variant="ghost" icon={CalendarPlus} onClick={() => setAdding(true)}>
            Add another
          </Button>
        )}
      </div>
      {list.isLoading ? (
        <Skeleton className="h-24 rounded-xl" />
      ) : list.error && !notFound(list.error) ? (
        <ErrorBanner error={list.error} onRetry={list.refetch} title="Could not load vacations" />
      ) : !items.length ? (
        <EmptyState icon={Palmtree} title="No vacations" description="Nothing in the last year or the year ahead." className="rounded-xl border border-dashed border-line py-8" />
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {items.map((s) => {
            const meta = SUSPENSION_STATUS[s.status];
            return (
              <li key={s.id ?? `${s.startDate}-${s.endDate}`} className="flex flex-wrap items-start gap-x-4 gap-y-1 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="tabular text-sm font-semibold text-ink">
                    {range(s)} <span className="font-normal text-ink-muted">· {s.days} day{s.days === 1 ? '' : 's'}</span>
                  </p>
                  <p className="text-sm text-ink-muted">{s.reason || '—'}</p>
                  {s.resumedAt && (
                    <p className="mt-0.5 text-xs text-ink-faint">
                      Resumed {formatDateTime(s.resumedAt)}
                      {s.resumeReason ? ` — “${s.resumeReason}”` : ''}
                      {s.lastDay < s.endDate ? ` (planned until ${formatDate(s.endDate)})` : ''}
                    </p>
                  )}
                </div>
                <Badge tone={meta.tone} dot>
                  {meta.label}
                </Badge>
                {canWrite && coversDay(s, todayISO()) && (
                  <Button size="sm" variant="ghost" icon={PlayCircle} onClick={() => setResuming(s)}>
                    Resume
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={!!resuming}
        onClose={() => setResuming(null)}
        loading={resume.isPending}
        variant="success"
        title="Resume attendance now?"
        description={resuming ? `${range(resuming)} · ${resuming.reason}. The employee can check in again straight away.` : ''}
        confirmLabel="Resume"
        reasonLabel="Reason"
        reasonPlaceholder="e.g. Employee returned from vacation"
        onConfirm={(r) => resume.mutate({ employeeId, id: resuming.id, reason: r }, { onSuccess: () => setResuming(null) })}
      />
    </Modal>
  );
}

/** Short summary for the Vacation tile in the employee header */
export function useVacationSummary(employeeId) {
  const list = useSuspensions(employeeId);
  if (list.isLoading) return { loading: true };
  const items = list.error && notFound(list.error) ? [] : list.data;
  if (!items) return { value: 'Not available', hint: 'Could not load vacations', tone: 'neutral' };
  const current = currentSuspension(items);
  if (current) return { value: 'On vacation', hint: `Until ${formatDate(current.lastDay)} · ${current.reason}`, tone: 'amber', suspended: true };
  const next = items.filter((s) => s.status === 'UPCOMING').sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
  if (next) return { value: 'Upcoming', hint: `From ${formatDate(next.startDate)} · ${next.days} days`, tone: 'sky' };
  return { value: 'None planned', hint: items.length ? `${items.length} in the last year` : 'Suspend for vacation or leave', tone: 'neutral' };
}
