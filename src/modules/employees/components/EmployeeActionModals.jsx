import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { BadgeCheck } from 'lucide-react';
import { Modal } from '@/shared/ui/Modal';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { Checkbox, Input, Select, Textarea } from '@/shared/forms/Fields';
import { PersonCell } from '@/shared/ui/Avatar';
import { Skeleton } from '@/shared/ui/Spinner';
import { companyIdOf, departmentIdOf, employeeCode, employeeName } from '@/shared/utils/entity';
import { useCompanyOptions, useDepartmentOptions } from '@/modules/organization/hooks/useOrganization';
import { useApproveEmployee, useBiometricStatus, useRejectEmployee, useResetBiometrics } from '../hooks/useEmployees';
import { BiometricChecks, migrationState } from './BiometricStatusCard';
import { REASON_MAX, REASON_MIN, reasonSchema } from '@/shared/forms/validation';
import { useBlocks } from '@/modules/access/hooks/useAccess';
import { SHIFT_META, blockName, isEnabled } from '@/modules/access/utils/accessUtils';

const approveSchema = z.object({
  companyId: z.string().min(1, 'Select a company'),
  departmentId: z.string().min(1, 'Select a department'),
  designation: z.string().trim().min(1, 'Designation is required'),
  remarks: reasonSchema('Remarks'),
  identityVerified: z.literal(true, { error: 'Confirm the identity has been verified' }),
  // Optional attendance profile (sent with the approval)
  staffId: z.string().trim().max(40, 'Max 40 characters'),
  divisionId: z.string(),
  shiftType: z.string(),
});

export function ApproveEmployeeModal({ employee, onClose }) {
  const open = !!employee;
  const mutation = useApproveEmployee();
  const biometrics = useBiometricStatus(employee?.id);
  const companies = useCompanyOptions({ activeOnly: true });

  const { register, handleSubmit, reset, control, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(approveSchema),
    mode: 'onTouched',
    defaultValues: { companyId: '', departmentId: '', designation: '', remarks: '', identityVerified: false, staffId: '', divisionId: '', shiftType: '' },
  });

  const companyId = useWatch({ control, name: 'companyId' });
  const remarks = useWatch({ control, name: 'remarks' });
  const departments = useDepartmentOptions(companyId, { activeOnly: true });
  const blocks = useBlocks();
  const blockOptions = (blocks.data ?? []).filter(isEnabled).map((b) => ({ value: String(b.id), label: blockName(b) }));

  useEffect(() => {
    if (employee) {
      reset({
        companyId: companyIdOf(employee) ? String(companyIdOf(employee)) : '',
        departmentId: departmentIdOf(employee) ? String(departmentIdOf(employee)) : '',
        designation: employee.designation ?? '',
        remarks: '',
        identityVerified: false,
        staffId: '',
        divisionId: employee.divisionId ? String(employee.divisionId) : '',
        shiftType: employee.shiftType ?? '',
      });
    }
  }, [employee, reset]);

  const onSubmit = (v) =>
    mutation.mutate(
      {
        id: employee.id,
        payload: {
          companyId: Number(v.companyId),
          departmentId: Number(v.departmentId),
          designation: v.designation.trim(),
          remarks: v.remarks.trim(),
          identityVerified: true,
          ...(v.staffId.trim() && { employeeId: v.staffId.trim().toUpperCase() }),
          ...(v.divisionId && { divisionId: Number(v.divisionId) }),
          ...(v.shiftType && { shiftType: v.shiftType }),
        },
      },
      { onSuccess: onClose },
    );

  return (
    <Modal
      open={open}
      onClose={mutation.isPending ? undefined : onClose}
      title="Approve employee"
      description="Assign the employee and enable biometric attendance."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button variant="success" icon={BadgeCheck} loading={mutation.isPending} onClick={handleSubmit(onSubmit)}>
            Approve
          </Button>
        </>
      }
    >
      {employee && (
        <div className="grid gap-6 md:grid-cols-[1fr_15rem]">
          <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
            <PersonCell name={employeeName(employee)} sub={employeeCode(employee) || employee.registrationId} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="Company"
                required
                placeholder="Select company"
                options={companies.options}
                error={errors.companyId?.message}
                {...register('companyId', { onChange: () => setValue('departmentId', '') })}
              />
              <Select
                label="Department"
                required
                placeholder={companyId ? 'Select department' : 'Select a company first'}
                disabled={!companyId}
                options={departments.options}
                error={errors.departmentId?.message}
                {...register('departmentId')}
              />
            </div>
            <Input label="Designation" required placeholder="e.g. Application Support Engineer" error={errors.designation?.message} {...register('designation')} />
            <div className="grid gap-4 sm:grid-cols-3">
              <Input label="Staff ID" placeholder="FAL-0035" className="font-mono uppercase" error={errors.staffId?.message} {...register('staffId')} />
              <Select
                label="Block"
                placeholder={blocks.isLoading ? 'Loading…' : blocks.error ? 'Not available' : 'None'}
                disabled={!!blocks.error}
                options={blockOptions}
                {...register('divisionId')}
              />
              <Select label="Shift" placeholder="Not set" options={Object.entries(SHIFT_META).map(([value, m]) => ({ value, label: m.label }))} {...register('shiftType')} />
            </div>
            <p className="-mt-2 text-[11px] text-ink-faint">Optional — staff ID, home block and shift can also be set later from the employee's Access pop-up.</p>
            <Textarea
              label="Remarks"
              required
              rows={2}
              placeholder="e.g. Employee identity verified"
              error={errors.remarks?.message}
              count={remarks}
              minChars={REASON_MIN}
              maxChars={REASON_MAX}
              {...register('remarks')}
            />
            <Checkbox
              label="Identity verified"
              description="I have verified this person's identity against the registered face templates."
              error={errors.identityVerified?.message}
              {...register('identityVerified')}
            />
          </form>

          <aside className="rounded-xl border border-line bg-surface-2/50 p-4">
            <p className="mb-3 text-xs font-medium text-ink-muted">Biometric registration</p>
            {biometrics.isLoading ? (
              <Skeleton className="h-32 w-full" />
            ) : biometrics.error ? (
              <p className="text-sm text-ink-muted">No biometric templates found for this employee.</p>
            ) : (
              <>
                <BiometricChecks status={biometrics.data} />
                {migrationState(biometrics.data) && (
                  <p className="mt-3 rounded-lg bg-amber-500/10 p-2.5 text-xs text-amber-700 dark:text-amber-400">
                    {migrationState(biometrics.data) === 'legacy'
                      ? 'Templates are from an old model. Reset them and have the employee re-register before approving.'
                      : 'Face registration is not complete yet. Attendance will not work until all three poses are saved.'}
                  </p>
                )}
              </>
            )}
          </aside>
        </div>
      )}
    </Modal>
  );
}

export function RejectEmployeeDialog({ employee, onClose }) {
  const mutation = useRejectEmployee();
  return (
    <ConfirmDialog
      open={!!employee}
      onClose={onClose}
      loading={mutation.isPending}
      title={`Reject ${employeeName(employee) || 'employee'}?`}
      description="The registration will be marked as rejected and attendance stays disabled."
      confirmLabel="Reject"
      reasonLabel="Rejection reason"
      reasonPlaceholder="e.g. Employee identity verification failed"
      onConfirm={(reason) => mutation.mutate({ id: employee.id, reason }, { onSuccess: onClose })}
    />
  );
}

export function ResetBiometricsDialog({ employee, onClose }) {
  const mutation = useResetBiometrics();
  return (
    <ConfirmDialog
      open={!!employee}
      onClose={onClose}
      loading={mutation.isPending}
      title="Reset biometric templates?"
      description={`All face templates for ${employeeName(employee) || 'this employee'} will be deleted. They must re-register their face before they can record attendance again.`}
      confirmLabel="Reset templates"
      reasonLabel="Reason"
      reasonPlaceholder="e.g. Migration from V1 to aligned biometric V2"
      onConfirm={(reason) => mutation.mutate({ id: employee.id, reason }, { onSuccess: onClose })}
    />
  );
}
