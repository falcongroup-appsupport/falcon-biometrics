import { useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check, Copy, KeyRound, RefreshCw, Save, UsersRound } from 'lucide-react';
import { toast } from 'sonner';
import { Modal } from '@/shared/ui/Modal';
import { Button } from '@/shared/ui/Button';
import { Badge } from '@/shared/ui/Badge';
import { Avatar } from '@/shared/ui/Avatar';
import { Checkbox, Input, SearchInput, Segmented, Select } from '@/shared/forms/Fields';
import { ErrorBanner } from '@/shared/ui/Feedback';
import { Skeleton } from '@/shared/ui/Spinner';
import { cn } from '@/shared/utils/cn';
import { formatDateTime } from '@/shared/utils/format';
import { companyNameOf, departmentNameOf, employeeCode, employeeName } from '@/shared/utils/entity';
import { useApprovedEmployees } from '@/modules/employees/hooks/useEmployees';
import { useActivationCode, useAssignToBlock, useBlocks, useSaveBlock, useSaveDevice } from '../hooks/useAccess';
import { ACCESS_MODE_META, blockCode, blockName, coordsOf, deviceBlockId, deviceName, isEnabled, radiusOf } from '../utils/accessUtils';
import { GeoPicker } from './GeoPicker';

const num = (label, min, max) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .refine((v) => !Number.isNaN(Number(v)), `${label} must be a number`)
    .refine((v) => Number(v) >= min && Number(v) <= max, `${label} must be between ${min} and ${max}`);

export const geoSchema = {
  latitude: num('Latitude', -90, 90),
  longitude: num('Longitude', -180, 180),
  radiusM: num('Radius', 10, 5000),
};

const blockSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'Code is required')
    .max(30, 'Max 30 characters')
    .regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, - and _ only'),
  name: z.string().trim().min(2, 'Name is required').max(120, 'Max 120 characters'),
  ...geoSchema,
  active: z.boolean(),
});

/** Radius slider + number, shared by blocks and individual GPS locations */
export function RadiusField({ value, onChange, error }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-sm font-medium text-ink">
          Radius <span className="text-red-500">*</span>
        </span>
        <span className="tabular font-mono text-xs text-ink-muted">{value || 0} m</span>
      </div>
      <div className="flex items-center gap-3">
        <input
          type="range"
          min={25}
          max={1000}
          step={5}
          value={Math.min(1000, Number(value) || 25)}
          onChange={(e) => onChange(e.target.value)}
          className="h-2 flex-1 accent-brand-600"
          aria-label="Radius in metres"
        />
        <input
          type="number"
          min={10}
          max={5000}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="tabular h-9 w-24 rounded-lg border border-line bg-surface px-2 text-right text-sm text-ink focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 focus:outline-none"
          aria-label="Radius (m)"
        />
      </div>
      {error && <p className="mt-1 text-xs text-red-600 dark:text-red-400" role="alert">{error}</p>}
    </div>
  );
}

/** Map + lat/lng/radius fields bound to a react-hook-form instance */
export function GeoFields({ control, register, setValue, errors }) {
  const lat = useWatch({ control, name: 'latitude' });
  const lng = useWatch({ control, name: 'longitude' });
  const radius = useWatch({ control, name: 'radiusM' });
  const point = lat !== '' && lng !== '' && !Number.isNaN(Number(lat)) && !Number.isNaN(Number(lng)) ? { lat: Number(lat), lng: Number(lng) } : null;
  return (
    <div className="space-y-3">
      <GeoPicker
        value={point}
        radius={Number(radius) || 0}
        onChange={(p) => {
          setValue('latitude', String(p.lat), { shouldValidate: true, shouldDirty: true });
          setValue('longitude', String(p.lng), { shouldValidate: true, shouldDirty: true });
        }}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Latitude" required inputMode="decimal" placeholder="25.157918" className="tabular font-mono" error={errors.latitude?.message} {...register('latitude')} />
        <Input label="Longitude" required inputMode="decimal" placeholder="55.461858" className="tabular font-mono" error={errors.longitude?.message} {...register('longitude')} />
      </div>
      <RadiusField value={radius} onChange={(v) => setValue('radiusM', String(v), { shouldValidate: true, shouldDirty: true })} error={errors.radiusM?.message} />
    </div>
  );
}

/* ───────────────────────── block form ───────────────────────── */

/** block: null = closed, {} = create, entity = edit */
export function BlockFormModal({ block, onClose }) {
  const mutation = useSaveBlock();
  const isEdit = !!block?.id;
  const { register, handleSubmit, reset, control, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(blockSchema),
    mode: 'onTouched',
    defaultValues: { code: '', name: '', latitude: '', longitude: '', radiusM: '150', active: true },
  });

  useEffect(() => {
    if (!block) return;
    const c = coordsOf(block);
    reset({
      code: blockCode(block),
      name: block.name ?? '',
      latitude: c ? String(c.lat) : '',
      longitude: c ? String(c.lng) : '',
      radiusM: String(radiusOf(block) ?? 150),
      active: isEdit ? isEnabled(block) : true,
    });
  }, [block, isEdit, reset]);

  const onSubmit = (v) =>
    mutation.mutate(
      {
        id: block?.id,
        payload: { code: v.code.trim().toUpperCase(), name: v.name.trim(), latitude: Number(v.latitude), longitude: Number(v.longitude), radiusM: Number(v.radiusM), active: v.active },
      },
      { onSuccess: onClose },
    );

  return (
    <Modal
      open={!!block}
      onClose={mutation.isPending ? undefined : onClose}
      title={isEdit ? `Edit ${blockName(block)}` : 'New block'}
      description="A block is a site or division. Employees check in on its tablets or by GPS inside its radius."
      size="xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button icon={Save} loading={mutation.isPending} onClick={handleSubmit(onSubmit)}>
            {isEdit ? 'Save block' : 'Create block'}
          </Button>
        </>
      }
    >
      <form className="grid gap-5 md:grid-cols-[16rem_minmax(0,1fr)]" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="space-y-4">
          <Input label="Code" required placeholder="BLOCK-A" className="font-mono uppercase" error={errors.code?.message} {...register('code')} />
          <Input label="Name" required placeholder="Block A Main Office" error={errors.name?.message} {...register('name')} />
          <Checkbox label="Active" description="Inactive blocks can't be used to check in." {...register('active')} />
        </div>
        <GeoFields control={control} register={register} setValue={setValue} errors={errors} />
      </form>
    </Modal>
  );
}

/* ───────────────────────── assign employees ───────────────────────── */

const MODE_OPTIONS = Object.entries(ACCESS_MODE_META).map(([value, m]) => ({ value, label: m.label }));

/** POST /access/locations/{id}/employees — add many employees to one block at once */
export function AssignEmployeesModal({ block, onClose }) {
  const mutation = useAssignToBlock();
  const employees = useApprovedEmployees();
  const [keyword, setKeyword] = useState('');
  const [picked, setPicked] = useState(() => new Set());
  const [mode, setMode] = useState('BOTH');
  const [validFrom, setValidFrom] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!block) return;
    setKeyword('');
    setPicked(new Set());
    setMode('BOTH');
    setValidFrom('');
    setValidUntil('');
    setError(null);
  }, [block]);

  const list = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return (employees.data ?? []).filter((e) => !q || [employeeName(e), employeeCode(e), companyNameOf(e), departmentNameOf(e)].some((v) => String(v).toLowerCase().includes(q)));
  }, [employees.data, keyword]);

  const toggle = (id) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const allShown = list.length > 0 && list.every((e) => picked.has(e.id));
  const toggleAll = () =>
    setPicked((s) => {
      const n = new Set(s);
      for (const e of list) (allShown ? n.delete(e.id) : n.add(e.id));
      return n;
    });

  const submit = () => {
    if (!picked.size) return setError('Pick at least one employee');
    if (validFrom && validUntil && validUntil < validFrom) return setError('"Valid until" must be on or after "Valid from"');
    setError(null);
    mutation.mutate(
      { id: block.id, payload: { employeeIds: [...picked].map(Number), mode, validFrom: validFrom || null, validUntil: validUntil || null } },
      { onSuccess: onClose },
    );
  };

  return (
    <Modal
      open={!!block}
      onClose={mutation.isPending ? undefined : onClose}
      title={`Assign employees to ${blockName(block)}`}
      description="Adds this block to each selected employee. Their other blocks stay as they are."
      size="xl"
      footer={
        <>
          <span className="mr-auto text-sm text-ink-muted">{picked.size} selected</span>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button icon={UsersRound} loading={mutation.isPending} onClick={submit}>
            Assign {picked.size || ''}
          </Button>
        </>
      }
    >
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="min-w-0">
          <div className="mb-3 flex items-center gap-3">
            <SearchInput value={keyword} onChange={setKeyword} placeholder="Search name, code, company…" className="flex-1" />
            <Button size="sm" variant="secondary" onClick={toggleAll} disabled={!list.length}>
              {allShown ? 'Clear shown' : `Select shown (${list.length})`}
            </Button>
          </div>
          {employees.error ? (
            <ErrorBanner error={employees.error} onRetry={employees.refetch} title="Could not load employees" />
          ) : employees.isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-12 rounded-lg" />
              ))}
            </div>
          ) : (
            <ul className="scrollbar-thin max-h-80 divide-y divide-line overflow-y-auto rounded-xl border border-line">
              {list.map((e) => {
                const on = picked.has(e.id);
                return (
                  <li key={e.id}>
                    <label className={cn('flex cursor-pointer items-center gap-3 px-3 py-2.5 transition-colors hover:bg-surface-2/60', on && 'bg-brand-600/[0.06]')}>
                      <input type="checkbox" checked={on} onChange={() => toggle(e.id)} className="size-4 accent-brand-600" />
                      <Avatar name={employeeName(e)} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-ink">{employeeName(e)}</span>
                        <span className="block truncate text-xs text-ink-muted">
                          {[employeeCode(e), departmentNameOf(e), companyNameOf(e)].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                    </label>
                  </li>
                );
              })}
              {!list.length && <li className="px-3 py-8 text-center text-sm text-ink-muted">No employees match</li>}
            </ul>
          )}
        </div>
        <aside className="space-y-4">
          <Segmented label="Check-in by" options={MODE_OPTIONS.map((o) => ({ ...o, label: ACCESS_MODE_META[o.value].short }))} value={mode} onChange={setMode} />
          <p className="-mt-2 text-xs text-ink-muted">{ACCESS_MODE_META[mode].hint}</p>
          <Input label="Valid from" type="date" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} hint="Empty = from now" />
          <Input label="Valid until" type="date" value={validUntil} min={validFrom || undefined} onChange={(e) => setValidUntil(e.target.value)} hint="Empty = no end date" />
          {error && (
            <p className="text-sm text-red-600 dark:text-red-400" role="alert">
              {error}
            </p>
          )}
        </aside>
      </div>
    </Modal>
  );
}

/* ───────────────────────── device form ───────────────────────── */

const deviceSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'Code is required')
    .max(40, 'Max 40 characters')
    .regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, - and _ only'),
  name: z.string().trim().min(2, 'Name is required').max(120, 'Max 120 characters'),
  locationId: z.string().min(1, 'Select a block'),
  active: z.boolean(),
});

/** device: null = closed, {} or { presetLocationId } = create, entity = edit */
export function DeviceFormModal({ device, onClose }) {
  const mutation = useSaveDevice();
  const blocks = useBlocks();
  const isEdit = !!device?.id;
  const options = (blocks.data ?? [])
    .filter((b) => isEnabled(b) || String(b.id) === String(deviceBlockId(device)))
    .map((b) => ({ value: String(b.id), label: `${blockName(b)}${blockCode(b) ? ` · ${blockCode(b)}` : ''}${isEnabled(b) ? '' : ' (inactive)'}` }));
  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(deviceSchema),
    mode: 'onTouched',
    defaultValues: { code: '', name: '', locationId: '', active: true },
  });

  useEffect(() => {
    if (!device) return;
    reset({
      code: device.code ?? '',
      name: device.name ?? '',
      locationId: String(deviceBlockId(device) ?? device.presetLocationId ?? ''),
      active: isEdit ? isEnabled(device) : true,
    });
  }, [device, isEdit, reset]);

  const onSubmit = (v) =>
    mutation.mutate(
      { id: device?.id, payload: { code: v.code.trim().toUpperCase(), name: v.name.trim(), locationId: Number(v.locationId), active: v.active } },
      { onSuccess: onClose },
    );

  return (
    <Modal
      open={!!device}
      onClose={mutation.isPending ? undefined : onClose}
      title={isEdit ? `Edit ${deviceName(device)}` : 'New device'}
      description="A tablet placed in a block. After saving, generate an activation code to pair it."
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button icon={Save} loading={mutation.isPending} onClick={handleSubmit(onSubmit)}>
            {isEdit ? 'Save device' : 'Create device'}
          </Button>
        </>
      }
    >
      <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        <Input label="Code" required placeholder="BLOCK-A-TAB-01" className="font-mono uppercase" error={errors.code?.message} {...register('code')} />
        <Input label="Name" required placeholder="Block A Reception Tablet" error={errors.name?.message} {...register('name')} />
        <Select label="Block" required placeholder={blocks.isLoading ? 'Loading blocks…' : 'Select block'} options={options} error={errors.locationId?.message} {...register('locationId')} />
        <Checkbox label="Active" description="Inactive devices can't record attendance." {...register('active')} />
      </form>
    </Modal>
  );
}

/* ───────────────────────── activation code ───────────────────────── */

function useCountdown(until) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!until) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [until]);
  return until ? Math.max(0, Math.round((until - now) / 1000)) : 0;
}

/**
 * POST /access/devices/{id}/activation — a one-time code, valid 10 minutes.
 * Type it into the tablet app to pair it. Generating a new one replaces the old code.
 */
export function ActivationCodeModal({ device, onClose }) {
  const mutation = useActivationCode();
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);

  const generate = () => {
    setCopied(false);
    mutation.mutate(device.id, {
      onSuccess: (data) => {
        const exp = data?.expiresAt ? new Date(data.expiresAt).getTime() : NaN;
        setResult({ code: data?.activationCode ?? data?.code ?? '', expiresAt: Number.isFinite(exp) ? exp : Date.now() + 10 * 60_000 });
      },
    });
  };

  useEffect(() => {
    if (device) generate();
    else setResult(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [device?.id]);

  const left = useCountdown(result?.expiresAt);
  const expired = !!result && left === 0;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result.code);
      setCopied(true);
      toast.success('Activation code copied');
    } catch {
      toast.error('Clipboard is not available');
    }
  };

  return (
    <Modal
      open={!!device}
      onClose={onClose}
      title={`Pair ${deviceName(device)}`}
      description="Open the Falcon Biometrics app on the tablet and enter this code."
      size="sm"
      footer={
        <>
          <Button variant="secondary" icon={RefreshCw} onClick={generate} loading={mutation.isPending}>
            New code
          </Button>
          <Button onClick={onClose}>Done</Button>
        </>
      }
    >
      {mutation.isPending && !result ? (
        <Skeleton className="h-28 rounded-2xl" />
      ) : mutation.error && !result ? (
        <ErrorBanner error={mutation.error} onRetry={generate} title="Could not generate a code" />
      ) : result ? (
        <div className="text-center">
          <div className={cn('rounded-2xl border border-line bg-surface-2/60 px-4 py-5', expired && 'opacity-50')}>
            <KeyRound className="mx-auto size-6 text-brand-600 dark:text-brand-400" aria-hidden="true" />
            <p className="mt-3 font-mono text-3xl font-bold tracking-[0.25em] break-all text-ink select-all" aria-label="Activation code">
              {result.code || '—'}
            </p>
            <Button size="sm" variant="ghost" icon={copied ? Check : Copy} onClick={copy} disabled={expired || !result.code} className="mt-2">
              {copied ? 'Copied' : 'Copy code'}
            </Button>
          </div>
          <p className="mt-3 text-sm">
            {expired ? (
              <Badge tone="danger" dot>
                Expired — generate a new code
              </Badge>
            ) : (
              <span className="text-ink-muted">
                Expires in{' '}
                <span className="tabular font-mono font-semibold text-ink">
                  {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
                </span>{' '}
                · {formatDateTime(result.expiresAt)}
              </span>
            )}
          </p>
          <p className="mt-2 text-xs text-ink-faint">Single use. The tablet keeps its own sign-in after pairing.</p>
        </div>
      ) : null}
    </Modal>
  );
}
