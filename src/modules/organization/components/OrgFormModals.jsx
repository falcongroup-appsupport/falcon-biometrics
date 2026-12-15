import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Save } from 'lucide-react';
import { Modal } from '@/shared/ui/Modal';
import { Button } from '@/shared/ui/Button';
import { Input, Select } from '@/shared/forms/Fields';
import { companyIdOf, companyNameOf, departmentNameOf } from '@/shared/utils/entity';
import { useCompanyOptions, useSaveCompany, useSaveDepartment } from '../hooks/useOrganization';

const companySchema = z.object({
  companyCode: z.string().trim().min(1, 'Company code is required').max(20, 'Max 20 characters'),
  companyName: z.string().trim().min(1, 'Company name is required'),
});

/** company: null = closed, {} = create, entity = edit */
export function CompanyFormModal({ company, onClose }) {
  const mutation = useSaveCompany();
  const isEdit = !!company?.id;
  const { register, handleSubmit, reset, formState: { errors } } = useForm({ resolver: zodResolver(companySchema) });

  useEffect(() => {
    if (company) reset({ companyCode: company.companyCode ?? '', companyName: companyNameOf(company) });
  }, [company, reset]);

  const onSubmit = (v) =>
    mutation.mutate(
      { id: company?.id, companyCode: v.companyCode.trim().toUpperCase(), companyName: v.companyName.trim() },
      { onSuccess: onClose },
    );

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
          <Button icon={Save} loading={mutation.isPending} onClick={handleSubmit(onSubmit)}>
            {isEdit ? 'Save changes' : 'Create company'}
          </Button>
        </>
      }
    >
      <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        <Input label="Company code" required placeholder="e.g. FSEC" className="font-mono uppercase" error={errors.companyCode?.message} {...register('companyCode')} />
        <Input label="Company name" required placeholder="e.g. Falcon Survey Engineering Consultants" error={errors.companyName?.message} {...register('companyName')} />
      </form>
    </Modal>
  );
}

const departmentSchema = z.object({
  companyId: z.string().min(1, 'Select a company'),
  departmentName: z.string().trim().min(1, 'Department name is required'),
});

export function DepartmentFormModal({ department, onClose }) {
  const mutation = useSaveDepartment();
  const companies = useCompanyOptions();
  const isEdit = !!department?.id;
  const { register, handleSubmit, reset, formState: { errors } } = useForm({ resolver: zodResolver(departmentSchema) });

  useEffect(() => {
    if (department)
      reset({
        companyId: companyIdOf(department) ? String(companyIdOf(department)) : department.presetCompanyId ?? '',
        departmentName: departmentNameOf(department),
      });
  }, [department, reset]);

  const onSubmit = (v) =>
    mutation.mutate(
      { id: department?.id, companyId: Number(v.companyId), departmentName: v.departmentName.trim() },
      { onSuccess: onClose },
    );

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
          <Button icon={Save} loading={mutation.isPending} onClick={handleSubmit(onSubmit)}>
            {isEdit ? 'Save changes' : 'Create department'}
          </Button>
        </>
      }
    >
      <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        <Select label="Company" required placeholder="Select company" options={companies.options} error={errors.companyId?.message} {...register('companyId')} />
        <Input label="Department name" required placeholder="e.g. Information Technology" error={errors.departmentName?.message} {...register('departmentName')} />
      </form>
    </Modal>
  );
}
