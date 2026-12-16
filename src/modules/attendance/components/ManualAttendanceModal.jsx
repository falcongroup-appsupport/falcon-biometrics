import { useEffect, useMemo, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check, ClipboardPen, MapPin } from 'lucide-react';
import { Modal } from '@/shared/ui/Modal';
import { Button } from '@/shared/ui/Button';
import { Input, Segmented, Select, Textarea } from '@/shared/forms/Fields';
import { newRequestId } from '@/shared/api/apiUtils';
import { cn } from '@/shared/utils/cn';
import { toDateTimeLocal, toOffsetISO } from '@/shared/utils/format';
import { employeeCode, employeeName } from '@/shared/utils/entity';
import { useApprovedEmployees } from '@/modules/employees/hooks/useEmployees';
import { useCreateManualAttendance } from '../hooks/useAttendance';
import { MISSED_PUNCH, REASON_OPTIONS, WORK_LOCATIONS } from '../constants/manualAttendance';

const schema = z.object({
  employeeId: z.string().min(1, 'Select an employee'),
  attendanceType: z.enum(['CHECK_IN', 'CHECK_OUT']),
  attendanceTime: z
    .string()
    .min(1, 'Date and time are required')
    .refine((v) => new Date(v) <= new Date(), 'Attendance time cannot be in the future'),
  reason: z.string().trim().min(1, 'Reason is required').max(255, 'Keep the reason under 255 characters'),
  reportedWorkLocation: z.string().trim().max(150, 'Keep the location under 150 characters').optional(),
});

/** Single-select chip row that fills a text field; clicking the selected chip clears it */
function QuickChips({ label, options, value, onPick, icon: Icon }) {
  const current = (value ?? '').trim().toLowerCase();
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((option) => {
        const selected = current === option.toLowerCase();
        return (
          <button
            key={option}
            type="button"
            aria-pressed={selected}
            onClick={() => onPick(selected ? '' : option)}
            className={cn(
              'inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
              'focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:outline-none',
              selected
                ? 'border-brand-600 bg-brand-600 text-white'
                : 'border-line bg-surface text-ink-muted hover:border-ink-faint hover:text-ink',
            )}
          >
            {selected ? <Check className="size-3" aria-hidden="true" /> : Icon && <Icon className="size-3" aria-hidden="true" />}
            {option}
          </button>
        );
      })}
    </div>
  );
}

/**
 * HR manual check-in / check-out (section 13).
 * Pass `employee` to lock the employee (e.g. from the employee detail page).
 */
export function ManualAttendanceModal({ open, onClose, employee }) {
  const mutation = useCreateManualAttendance();
  const { data: employees = [], isLoading } = useApprovedEmployees();
  const [filter, setFilter] = useState('');
  // Stable per attempt so a retry after a network error stays idempotent
  const requestIdRef = useRef(newRequestId());

  const { register, control, handleSubmit, reset, setValue, getValues, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      employeeId: '',
      attendanceType: 'CHECK_IN',
      attendanceTime: toDateTimeLocal(),
      reason: '',
      reportedWorkLocation: '',
    },
  });

  const attendanceType = useWatch({ control, name: 'attendanceType' });
  const reason = useWatch({ control, name: 'reason' });
  const location = useWatch({ control, name: 'reportedWorkLocation' });

  useEffect(() => {
    if (open) {
      requestIdRef.current = newRequestId();
      setFilter('');
      reset({
        employeeId: employee?.id ? String(employee.id) : '',
        attendanceType: 'CHECK_IN',
        attendanceTime: toDateTimeLocal(),
        reason: '',
        reportedWorkLocation: '',
      });
    }
  }, [open, employee, reset]);

  // "Missed punch in" ↔ "Missed punch out" follows the selected type
  const reasonOptions = useMemo(() => [MISSED_PUNCH[attendanceType] ?? MISSED_PUNCH.CHECK_IN, ...REASON_OPTIONS], [attendanceType]);

  const onTypeChange = (next) => {
    const currentReason = (getValues('reason') ?? '').trim();
    if (Object.values(MISSED_PUNCH).includes(currentReason)) {
      setValue('reason', MISSED_PUNCH[next], { shouldValidate: true });
    }
    setValue('attendanceType', next);
  };

  const pick = (field) => (value) => setValue(field, value, { shouldValidate: true, shouldDirty: true });

  const employeeOptions = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return employees
      .filter((e) => !q || `${employeeName(e)} ${employeeCode(e)}`.toLowerCase().includes(q))
      .map((e) => ({ value: String(e.id), label: `${employeeName(e)}${employeeCode(e) ? ` · ${employeeCode(e)}` : ''}` }));
  }, [employees, filter]);

  const onSubmit = (values) => {
    mutation.mutate(
      {
        requestId: requestIdRef.current,
        employeeId: Number(values.employeeId),
        attendanceType: values.attendanceType,
        attendanceTime: toOffsetISO(values.attendanceTime),
        reason: values.reason.trim(),
        ...(values.reportedWorkLocation?.trim() ? { reportedWorkLocation: values.reportedWorkLocation.trim() } : {}),
      },
      { onSuccess: onClose },
    );
  };

  return (
    <Modal
      open={open}
      onClose={mutation.isPending ? undefined : onClose}
      title="Manual attendance"
      description="Record a missed biometric check-in or check-out. Your user is logged for audit."
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button icon={ClipboardPen} loading={mutation.isPending} onClick={handleSubmit(onSubmit)}>
            Save attendance
          </Button>
        </>
      }
    >
      <form className="space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
        {employee ? (
          <Input label="Employee" value={[employeeName(employee), employeeCode(employee)].filter(Boolean).join(' · ')} disabled readOnly />
        ) : (
          <div className="space-y-2">
            <Input
              label="Find employee"
              placeholder="Type a name or employee code"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
            <Select
              label="Employee"
              required
              placeholder={isLoading ? 'Loading employees…' : `Select employee (${employeeOptions.length})`}
              options={employeeOptions}
              error={errors.employeeId?.message}
              {...register('employeeId')}
            />
          </div>
        )}

        <Controller
          name="attendanceType"
          control={control}
          render={({ field }) => (
            <Segmented
              label="Attendance type"
              required
              value={field.value}
              onChange={onTypeChange}
              options={[
                { value: 'CHECK_IN', label: 'Check-in' },
                { value: 'CHECK_OUT', label: 'Check-out' },
              ]}
            />
          )}
        />

        <Input
          type="datetime-local"
          label="Actual date & time"
          required
          max={toDateTimeLocal()}
          hint="Sent with your local UTC offset"
          error={errors.attendanceTime?.message}
          {...register('attendanceTime')}
        />

        <div className="space-y-2">
          <Textarea
            label="Reason"
            required
            rows={2}
            placeholder="Pick a reason below or type one"
            error={errors.reason?.message}
            {...register('reason')}
          />
          <QuickChips label="Quick reasons" options={reasonOptions} value={reason} onPick={pick('reason')} />
        </div>

        <div className="space-y-2">
          <Input
            label="Reported work location"
            placeholder="Pick a location below or type one"
            error={errors.reportedWorkLocation?.message}
            {...register('reportedWorkLocation')}
          />
          <QuickChips label="Work locations" options={WORK_LOCATIONS} value={location} onPick={pick('reportedWorkLocation')} icon={MapPin} />
        </div>
      </form>
    </Modal>
  );
}
