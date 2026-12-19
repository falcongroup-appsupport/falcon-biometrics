import { useEffect, useMemo, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ClipboardPen, MapPin } from 'lucide-react';
import { Modal } from '@/shared/ui/Modal';
import { Button } from '@/shared/ui/Button';
import { Input, Segmented, Select, Textarea } from '@/shared/forms/Fields';
import { newRequestId } from '@/shared/api/apiUtils';
import { parseDate, toDateTimeLocal, toOffsetISO } from '@/shared/utils/format';
import { employeeCode, employeeName } from '@/shared/utils/entity';
import { useApprovedEmployees } from '@/modules/employees/hooks/useEmployees';
import { useCreateManualAttendance } from '../hooks/useAttendance';
import { QuickChips } from './QuickChips';
import { MISSED_PUNCH, REASON_OPTIONS, WORK_LOCATIONS } from '../constants/manualAttendance';
import { REASON_MAX, REASON_MIN, reasonSchema } from '@/shared/forms/validation';

const schema = z.object({
  employeeId: z.string().min(1, 'Select an employee'),
  attendanceType: z.enum(['CHECK_IN', 'CHECK_OUT']),
  attendanceTime: z
    .string()
    .min(1, 'Date and time are required')
    .refine((v) => (parseDate(v) ?? 0) <= new Date(), 'Attendance time cannot be in the future'),
  reason: reasonSchema('Reason'),
  reportedWorkLocation: z.string().trim().max(150, 'Keep the location under 150 characters').optional(),
});

/**
 * HR manual check-in / check-out (section 13).
 * Pass `employee` to lock the employee (e.g. from the employee detail page).
 * Pass `defaults` ({ attendanceType, attendanceTime: Date, reason, reportedWorkLocation }) to prefill —
 * e.g. a missed check-out.
 */
export function ManualAttendanceModal({ open, onClose, employee, defaults, title = 'Manual attendance' }) {
  const mutation = useCreateManualAttendance();
  const { data: employees = [], isLoading } = useApprovedEmployees();
  const [filter, setFilter] = useState('');
  // Stable per attempt so a retry after a network error stays idempotent
  const requestIdRef = useRef(newRequestId());

  const { register, control, handleSubmit, reset, setValue, getValues, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    mode: 'onTouched',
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
        attendanceType: defaults?.attendanceType ?? 'CHECK_IN',
        attendanceTime: toDateTimeLocal(defaults?.attendanceTime ?? new Date()),
        reason: defaults?.reason ?? '',
        reportedWorkLocation: defaults?.reportedWorkLocation ?? '',
      });
    }
  }, [open, employee, defaults, reset]);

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
      title={title}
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
            count={reason}
            minChars={REASON_MIN}
            maxChars={REASON_MAX}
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
