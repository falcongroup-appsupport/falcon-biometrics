import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { addDays } from 'date-fns';
import { ArrowRight, Info, PencilLine } from 'lucide-react';
import { Modal } from '@/shared/ui/Modal';
import { Button } from '@/shared/ui/Button';
import { EnumBadge } from '@/shared/ui/Badge';
import { Input, Textarea } from '@/shared/forms/Fields';
import { ATTENDANCE_SOURCE, ATTENDANCE_TYPE, RECORD_STATUS } from '@/shared/utils/enums';
import { formatDate, formatTime, parseDate, toDateTimeLocal, toOffsetISO } from '@/shared/utils/format';
import { attendanceTimeOf, employeeCode, employeeName } from '@/shared/utils/entity';
import { useEditAttendanceTime } from '../hooks/useAttendance';
import { EDIT_REASONS } from '../constants/manualAttendance';
import { AttendancePhoto } from './AttendancePhoto';
import { QuickChips } from './QuickChips';
import { REASON_MAX, REASON_MIN, reasonSchema } from '@/shared/forms/validation';

const schema = z.object({
  attendanceTime: z
    .string()
    .min(1, 'Date and time are required')
    .refine((v) => (parseDate(v) ?? 0) <= new Date(), 'Attendance time cannot be in the future'),
  reason: reasonSchema('Reason'),
});

/** "yyyy-MM-ddTHH:mm" ± days, keeping the clock time */
const shiftDays = (local, days) => toDateTimeLocal(addDays(parseDate(local), days));

/**
 * Change a record's time — PATCH /attendance/records/{id}/time.
 * The record becomes EDITED and the reason is kept for audit; daily summaries and history follow the new time.
 *
 * `defaults` ({ attendanceTime: Date, reason, note }) prefills the form — e.g. moving a next-morning
 * check-out back to the day it belongs to.
 */
export function EditAttendanceTimeModal({ record, open, onClose, defaults }) {
  const mutation = useEditAttendanceTime();
  const current = attendanceTimeOf(record);

  const { register, control, handleSubmit, reset, setValue, getValues, setError, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: { attendanceTime: '', reason: '' },
  });
  const reason = useWatch({ control, name: 'reason' });
  const picked = useWatch({ control, name: 'attendanceTime' });

  useEffect(() => {
    if (open && record) {
      reset({
        attendanceTime: toDateTimeLocal(defaults?.attendanceTime ?? (current ? new Date(current) : new Date())),
        reason: defaults?.reason ?? '',
      });
    }
  }, [open, record, current, defaults, reset]);

  const set = (field, value) => setValue(field, value, { shouldValidate: true, shouldDirty: true });

  const onSubmit = (values) => {
    if (current && toDateTimeLocal(new Date(current)) === values.attendanceTime) {
      setError('attendanceTime', { message: 'Pick a different time from the current one' });
      return;
    }
    mutation.mutate(
      { id: record.id, attendanceTime: toOffsetISO(values.attendanceTime), reason: values.reason.trim() },
      { onSuccess: onClose },
    );
  };

  const pickedDate = picked ? parseDate(picked) : null;
  const validPick = !!pickedDate && !Number.isNaN(pickedDate.getTime());
  const unchanged = validPick && current && toDateTimeLocal(new Date(current)) === picked;

  return (
    <Modal
      open={open && !!record}
      onClose={mutation.isPending ? undefined : onClose}
      title="Edit attendance time"
      description="The record is marked Edited and your reason is kept for audit. Daily hours and history follow the new time."
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button icon={PencilLine} loading={mutation.isPending} onClick={handleSubmit(onSubmit)}>
            Save new time
          </Button>
        </>
      }
    >
      {record && (
        <form className="space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
          {/* The record being changed */}
          <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-2/50 p-3">
            <AttendancePhoto record={record} className="size-11" interactive={false} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">
                {employeeName(record) || '—'} <span className="font-mono text-xs font-normal text-ink-faint">{employeeCode(record)}</span>
              </p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                <EnumBadge map={ATTENDANCE_TYPE} value={record.attendanceType} />
                <EnumBadge map={ATTENDANCE_SOURCE} value={record.attendanceSource} dot={false} />
                {record.recordStatus !== 'VALID' && <EnumBadge map={RECORD_STATUS} value={record.recordStatus} />}
              </div>
            </div>
          </div>

          {defaults?.note && (
            <p className="flex gap-2 rounded-xl bg-sky-500/8 px-3.5 py-3 text-sm text-sky-800 dark:text-sky-300">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {defaults.note}
            </p>
          )}

          {/* Current → new */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-xl border border-line p-3 text-center">
            <div>
              <p className="text-[11px] font-medium tracking-wide text-ink-faint uppercase">Current</p>
              <p className="tabular mt-0.5 font-display text-lg font-semibold text-ink-muted line-through decoration-ink-faint/60">
                {formatTime(current)}
              </p>
              <p className="text-xs text-ink-faint">{formatDate(current, 'EEE, dd MMM yyyy')}</p>
            </div>
            <ArrowRight className="size-4 text-ink-faint" aria-hidden="true" />
            <div>
              <p className={`text-[11px] font-medium tracking-wide uppercase ${unchanged ? 'text-ink-faint' : 'text-brand-600'}`}>
                {unchanged ? 'No change yet' : 'New'}
              </p>
              <p className="tabular mt-0.5 font-display text-lg font-semibold text-ink">{validPick ? formatTime(pickedDate) : '—'}</p>
              <p className="text-xs text-ink-faint">{validPick ? formatDate(pickedDate, 'EEE, dd MMM yyyy') : ''}</p>
            </div>
          </div>

          <div className="space-y-2">
            <Input
              type="datetime-local"
              label="New date & time"
              required
              max={toDateTimeLocal()}
              hint="Sent with your local UTC offset"
              error={errors.attendanceTime?.message}
              {...register('attendanceTime')}
            />
            <div className="flex flex-wrap gap-1.5">
              <Button size="sm" variant="secondary" onClick={() => set('attendanceTime', shiftDays(getValues('attendanceTime'), -1))} disabled={!validPick}>
                − 1 day
              </Button>
              <Button size="sm" variant="secondary" onClick={() => set('attendanceTime', shiftDays(getValues('attendanceTime'), 1))} disabled={!validPick}>
                + 1 day
              </Button>
              {current && (
                <Button size="sm" variant="ghost" onClick={() => set('attendanceTime', toDateTimeLocal(new Date(current)))}>
                  Reset to current
                </Button>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Textarea
              label="Reason"
              required
              rows={2}
              placeholder="Pick a reason below or type one"
              error={errors.reason?.message}
              {...register('reason')}
              count={reason}
              minChars={REASON_MIN}
              maxChars={REASON_MAX}
            />
            <QuickChips label="Quick reasons" options={EDIT_REASONS} value={reason} onPick={(v) => set('reason', v)} />
          </div>
        </form>
      )}
    </Modal>
  );
}
