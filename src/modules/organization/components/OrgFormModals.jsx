import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Save } from 'lucide-react';
import { Modal } from '@/shared/ui/Modal';
import { Button } from '@/shared/ui/Button';
import { Input, Select } from '@/shared/forms/Fields';
import { Skeleton } from '@/shared/ui/Spinner';
import { ErrorBanner } from '@/shared/ui/Feedback';
import { companyIdOf, companyNameOf, departmentNameOf } from '@/shared/utils/entity';
import { useCompany, useCompanyOptions, useDepartment, useSaveCompany, useSaveDepartment } from '../hooks/useOrganization';

const companySchema = z.object({
  companyCode: z.string().trim().min(1, 'Company code is required').max(20, 'Max 20 characters'),
  companyName: z.string().trim().min(1, 'Company name is required'),
});

const FormSkeleton = () => (
  <div className="space-y-4">
    <Skeleton className="h-16 w-full" />
    <Skeleton className="h-16 w-full" />
  </div>
);

/**
 * company: null = closed, {} = create, entity = edit.
 * Edit loads the latest record with GET /companies/{id} (3.4) so a stale row is never saved back.
 */
export function CompanyFormModal({ company, onClose }) {
  const mutation = useSaveCompany();
  const isEdit = !!company?.id;
  const fresh = useCompany(isEdit ? company.id : null);
  const source = isEdit ? (fresh.data ?? null) : company;
  const { register, handleSubmit, reset, formState: { errors } } = useForm({ resolver: zodResolver(companySchema) });

  useEffect(() => {
    if (source) reset({ companyCode: source.companyCode ?? '', companyName: companyNameOf(source) });
  }, [source, reset]);

  const onSubmit = (v) =>
    mutation.mutate(
      { id: company?.id, companyCode: v.companyCode.trim().toUpperCase(), companyName: v.companyName.trim() },
      { onSuccess: onClose },
    );

  const loading = isEdit && fresh.isLoading;

  return (
    <Modal
      open={!!company}
      onClose={mutation.isPending ? undefined : onClose}
      title={isEdit ? 'Edit company' : 'New company'}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button icon={Save} loading={mutation.isPending} disabled={loading || (isEdit && !!fresh.error)} onClick={handleSubmit(onSubmit)}>
            {isEdit ? 'Save changes' : 'Create company'}
          </Button>
        </>
      }
    >
      {loading ? (
        <FormSkeleton />
      ) : isEdit && fresh.error ? (
        <ErrorBanner error={fresh.error} onRetry={fresh.refetch} title="Could not load company" />
      ) : (
        <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          <Input label="Company code" required placeholder="e.g. FSEC" className="font-mono uppercase" error={errors.companyCode?.message} {...register('companyCode')} />
          <Input label="Company name" required placeholder="e.g. Falcon Survey Engineering Consultants" error={errors.companyName?.message} {...register('companyName')} />
        </form>
      )}
    </Modal>
  );
}

const departmentSchema = z.object({
  companyId: z.string().min(1, 'Select a company'),
  departmentName: z.string().trim().min(1, 'Department name is required'),
});

/**
 * department: null = closed, { presetCompanyId? } = create, entity = edit.
 * Edit loads GET /departments/{id} (4.4). New departments can only go under active companies.
 */
export function DepartmentFormModal({ department, onClose }) {
  const mutation = useSaveDepartment();
  const isEdit = !!department?.id;
  const companies = useCompanyOptions({ activeOnly: !isEdit });
  const fresh = useDepartment(isEdit ? department.id : null);
  const source = isEdit ? (fresh.data ?? null) : department;
  const { register, handleSubmit, reset, formState: { errors } } = useForm({ resolver: zodResolver(departmentSchema) });

  useEffect(() => {
    if (source)
      reset({
        companyId: companyIdOf(source) ? String(companyIdOf(source)) : (source.presetCompanyId ?? ''),
        departmentName: departmentNameOf(source),
      });
  }, [source, reset]);

  const onSubmit = (v) =>
    mutation.mutate(
      { id: department?.id, companyId: Number(v.companyId), departmentName: v.departmentName.trim() },
      { onSuccess: onClose },
    );

  const loading = (isEdit && fresh.isLoading) || companies.isLoading;

  return (
    <Modal
      open={!!department}
      onClose={mutation.isPending ? undefined : onClose}
      title={isEdit ? 'Edit department' : 'New department'}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button icon={Save} loading={mutation.isPending} disabled={loading || (isEdit && !!fresh.error)} onClick={handleSubmit(onSubmit)}>
            {isEdit ? 'Save changes' : 'Create department'}
          </Button>
        </>
      }
    >
      {loading ? (
        <FormSkeleton />
      ) : isEdit && fresh.error ? (
        <ErrorBanner error={fresh.error} onRetry={fresh.refetch} title="Could not load department" />
      ) : (
        <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          <Select
            label="Company"
            required
            placeholder="Select company"
            options={companies.options}
            hint={!isEdit ? 'Only active companies are listed' : undefined}
            error={errors.companyId?.message}
            {...register('companyId')}
          />
          <Input label="Department name" required placeholder="e.g. Information Technology" error={errors.departmentName?.message} {...register('departmentName')} />
        </form>
      )}
    </Modal>
  );
}
