import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { Eye, EyeOff, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { Modal } from '@/shared/ui/Modal';
import { Button } from '@/shared/ui/Button';
import { Input, Select } from '@/shared/forms/Fields';
import { getErrorMessage } from '@/shared/api/apiUtils';
import { USER_ROLES } from '@/shared/utils/enums';
import { humanize } from '@/shared/utils/format';
import { employeeCode, employeeName } from '@/shared/utils/entity';
import { useApprovedEmployees } from '@/modules/employees/hooks/useEmployees';
import { usersApi } from '../api/usersApi';

const schema = z
  .object({
    username: z.string().trim().min(3, 'At least 3 characters').regex(/^\S+$/, 'No spaces allowed'),
    fullName: z.string().trim().min(1, 'Full name is required'),
    password: z.string().min(1, 'Password is required'),
    role: z.enum(USER_ROLES),
    employeeId: z.string().optional(),
  })
  .refine((v) => v.role !== 'EMPLOYEE' || !!v.employeeId, { path: ['employeeId'], message: 'Link an employee record' });

const DEFAULTS = { username: '', fullName: '', password: '', role: 'HR', employeeId: '' };

export function CreateUserModal({ open, onClose }) {
  const qc = useQueryClient();
  const [showPassword, setShowPassword] = useState(false);
  const { register, handleSubmit, reset, control, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: DEFAULTS,
  });
  const role = useWatch({ control, name: 'role' });
  const employees = useApprovedEmployees();

  useEffect(() => {
    if (open) reset(DEFAULTS);
  }, [open, reset]);

  const mutation = useMutation({
    mutationFn: usersApi.create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
      toast.success('User created');
      onClose();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const onSubmit = (v) =>
    mutation.mutate({
      username: v.username.trim(),
      password: v.password,
      fullName: v.fullName.trim(),
      role: v.role,
      ...(v.role === 'EMPLOYEE' ? { employeeId: Number(v.employeeId) } : {}),
    });

  const employeeOptions = (employees.data ?? []).map((e) => ({
    value: String(e.id),
    label: `${employeeName(e)}${employeeCode(e) ? ` · ${employeeCode(e)}` : ''}`,
  }));

  return (
    <Modal
      open={open}
      onClose={mutation.isPending ? undefined : onClose}
      title="New user"
      description="HR users manage attendance; employee users sign in to the mobile app."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button icon={UserPlus} loading={mutation.isPending} onClick={handleSubmit(onSubmit)}>
            Create user
          </Button>
        </>
      }
    >
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit(onSubmit)} noValidate autoComplete="off">
        <Select
          label="Role"
          required
          options={USER_ROLES.map((r) => ({ value: r, label: humanize(r) }))}
          {...register('role', { onChange: () => setValue('employeeId', '') })}
        />
        {role === 'EMPLOYEE' ? (
          <Select
            label="Employee record"
            required
            placeholder={employees.isLoading ? 'Loading…' : 'Select approved employee'}
            options={employeeOptions}
            error={errors.employeeId?.message}
            {...register('employeeId')}
          />
        ) : (
          <div className="hidden sm:block" />
        )}
        <Input label="Full name" required placeholder="e.g. HR Administrator" error={errors.fullName?.message} wrapperClassName="sm:col-span-2" {...register('fullName')} />
        <Input label="Username" required autoComplete="off" placeholder="e.g. hr" error={errors.username?.message} {...register('username')} />
        <div className="relative">
          <Input
            label="Password"
            required
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            className="pr-10"
            error={errors.password?.message}
            {...register('password')}
          />
          <button
            type="button"
            onClick={() => setShowPassword((s) => !s)}
            className="absolute top-[30px] right-2 rounded p-1.5 text-ink-faint hover:text-ink"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </form>
    </Modal>
  );
}
