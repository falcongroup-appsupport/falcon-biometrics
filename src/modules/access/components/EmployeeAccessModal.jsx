import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Ban, ExternalLink, MapPin, MapPinned, MonitorSmartphone, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { Modal } from '@/shared/ui/Modal';
import { Tabs } from '@/shared/ui/Tabs';
import { Button } from '@/shared/ui/Button';
import { Badge } from '@/shared/ui/Badge';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { EmptyState, ErrorBanner } from '@/shared/ui/Feedback';
import { Skeleton } from '@/shared/ui/Spinner';
import { Checkbox, Input, Segmented, Select } from '@/shared/forms/Fields';
import { cn } from '@/shared/utils/cn';
import { formatDate } from '@/shared/utils/format';
import { employeeName } from '@/shared/utils/entity';
import {
  useBlocks,
  useDevices,
  useDirectLocations,
  useDisableDirectLocation,
  usePermissions,
  useSaveDirectLocation,
  useSavePermissions,
  useSaveProfile,
} from '../hooks/useAccess';
import { ACCESS_MODE_META, SHIFT_META, blockCode, blockName, coordsOf, deviceBlockId, deviceName, isEnabled, normalizePermissions, radiusOf } from '../utils/accessUtils';
import { GeoFields, geoSchema } from './BlockDeviceModals';

const MODE_OPTIONS = Object.entries(ACCESS_MODE_META).map(([value, m]) => ({ value, label: m.label }));
const notFound = (e) => e?.response?.status === 404;
const validity = (from, until) => (from || until ? `${from ? formatDate(from) : 'Now'} → ${until ? formatDate(until) : 'No end'}` : 'Always');

/* ───────────────────────── blocks & devices ───────────────────────── */

function BlocksAndDevices({ employeeId, permissions, blocks, devices, onSaved }) {
  const save = useSavePermissions();
  const [rows, setRows] = useState([]);
  const [allDevices, setAllDevices] = useState(true);
  const [deviceIds, setDeviceIds] = useState(() => new Set());
  const [error, setError] = useState(null);

  useEffect(() => {
    setRows(permissions.locations.map((l) => ({ ...l, locationId: String(l.locationId ?? ''), validFrom: l.validFrom ?? '', validUntil: l.validUntil ?? '' })));
    setAllDevices(permissions.deviceIds.length === 0);
    setDeviceIds(new Set(permissions.deviceIds.map(String)));
    setError(null);
  }, [permissions]);

  const blockById = Object.fromEntries(blocks.map((b) => [String(b.id), b]));
  const used = new Set(rows.map((r) => r.locationId));
  const blockOptions = (current) =>
    blocks
      .filter((b) => (isEnabled(b) && !used.has(String(b.id))) || String(b.id) === current)
      .map((b) => ({ value: String(b.id), label: `${blockName(b)}${blockCode(b) ? ` · ${blockCode(b)}` : ''}${isEnabled(b) ? '' : ' (inactive)'}` }));

  const update = (i, patch) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const add = () => setRows((rs) => [...rs, { locationId: '', mode: 'BOTH', validFrom: '', validUntil: '' }]);
  const remove = (i) => setRows((rs) => rs.filter((_, j) => j !== i));

  // Devices that sit in one of the allowed blocks
  const allowedBlockIds = new Set(rows.map((r) => r.locationId).filter(Boolean));
  const deviceChoices = devices.filter((d) => allowedBlockIds.has(String(deviceBlockId(d))));

  const submit = () => {
    if (rows.some((r) => !r.locationId)) return setError('Pick a block on every row, or remove the empty row');
    const bad = rows.find((r) => r.validFrom && r.validUntil && r.validUntil < r.validFrom);
    if (bad) return setError(`${blockName(blockById[bad.locationId])}: "Valid until" must be on or after "Valid from"`);
    if (!allDevices && deviceIds.size === 0) return setError('Pick at least one device, or allow all paired devices');
    setError(null);
    save.mutate(
      {
        employeeId,
        payload: {
          locations: rows.map((r) => ({ locationId: Number(r.locationId), mode: r.mode, validFrom: r.validFrom || null, validUntil: r.validUntil || null })),
          deviceIds: allDevices ? [] : [...deviceIds].filter((id) => deviceChoices.some((d) => String(d.id) === id)).map(Number),
          // Tracking isn't managed here yet — send back exactly what the server has
          trackingEnabled: permissions.trackingEnabled,
          trackingIntervalSeconds: permissions.trackingIntervalSeconds,
        },
      },
      { onSuccess: onSaved },
    );
  };

  return (
    <div className="space-y-6">
      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-semibold text-ink">Allowed blocks</h3>
            <p className="text-xs text-ink-muted">Where this employee may check in, and how.</p>
          </div>
          <Button size="sm" variant="secondary" icon={Plus} onClick={add} disabled={rows.length >= blocks.filter(isEnabled).length}>
            Add block
          </Button>
        </div>
        {rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-ink-muted">
            No blocks yet — this employee can only check in at their individual GPS locations.
          </div>
        ) : (
          <ul className="space-y-2">
            {rows.map((r, i) => (
              <li key={i} className="grid items-end gap-3 rounded-xl border border-line bg-surface-2/40 p-3 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_9.5rem_9.5rem_auto]">
                <Select label="Block" placeholder="Select block" options={blockOptions(r.locationId)} value={r.locationId} onChange={(e) => update(i, { locationId: e.target.value })} />
                <Select label="Check-in by" options={MODE_OPTIONS} value={r.mode} onChange={(e) => update(i, { mode: e.target.value })} />
                <Input label="Valid from" type="date" value={r.validFrom} onChange={(e) => update(i, { validFrom: e.target.value })} />
                <Input label="Valid until" type="date" value={r.validUntil} min={r.validFrom || undefined} onChange={(e) => update(i, { validUntil: e.target.value })} />
                <Button size="icon" variant="ghost" aria-label="Remove block" className="mb-0.5 hover:bg-red-500/10 hover:text-red-600" onClick={() => remove(i)}>
                  <Trash2 className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-[11px] text-ink-faint">Empty dates mean always. Saving replaces all block and device assignments; individual GPS locations stay as they are.</p>
      </section>

      <section>
        <h3 className="font-display text-sm font-semibold text-ink">Devices</h3>
        <p className="mb-3 text-xs text-ink-muted">Tablets this employee may use in their allowed blocks.</p>
        <Checkbox label="All paired devices in the allowed blocks" checked={allDevices} onChange={(e) => setAllDevices(e.target.checked)} />
        {!allDevices && (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {deviceChoices.map((d) => {
              const id = String(d.id);
              const on = deviceIds.has(id);
              return (
                <label key={id} className={cn('flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors', on ? 'border-brand-600/50 bg-brand-600/[0.06]' : 'border-line hover:bg-surface-2/60')}>
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() =>
                      setDeviceIds((s) => {
                        const n = new Set(s);
                        if (n.has(id)) n.delete(id);
                        else n.add(id);
                        return n;
                      })
                    }
                    className="size-4 accent-brand-600"
                  />
                  <MonitorSmartphone className="size-4 text-ink-faint" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-ink">{deviceName(d)}</span>
                    <span className="block truncate text-xs text-ink-muted">
                      {blockName(blockById[String(deviceBlockId(d))])} {isEnabled(d) ? '' : '· inactive'}
                    </span>
                  </span>
                </label>
              );
            })}
            {!deviceChoices.length && <p className="text-sm text-ink-muted sm:col-span-2">The allowed blocks have no devices yet.</p>}
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-4">
        {error && (
          <p className="mr-auto text-sm text-red-600 dark:text-red-400" role="alert">
            {error}
          </p>
        )}
        <Button icon={Save} loading={save.isPending} onClick={submit}>
          Save blocks & devices
        </Button>
      </div>
    </div>
  );
}

/* ───────────────────────── attendance profile ───────────────────────── */

const profileSchema = z.object({
  employeeId: z.string().trim().max(40, 'Max 40 characters'),
  divisionId: z.string(),
  shiftType: z.string(),
});

function ProfileForm({ employeeId, permissions, employee, blocks }) {
  const save = useSaveProfile();
  const { register, handleSubmit, reset, setValue, watch, formState: { errors, isDirty } } = useForm({ resolver: zodResolver(profileSchema), defaultValues: { employeeId: '', divisionId: '', shiftType: '' } });

  useEffect(() => {
    reset({
      employeeId: permissions.staffId ?? employee?.staffId ?? '',
      divisionId: String(permissions.divisionId ?? employee?.divisionId ?? ''),
      shiftType: permissions.shiftType ?? employee?.shiftType ?? '',
    });
  }, [permissions, employee, reset]);

  const shift = watch('shiftType');
  const onSubmit = (v) =>
    save.mutate({
      employeeId,
      payload: { employeeId: v.employeeId.trim() || null, divisionId: v.divisionId ? Number(v.divisionId) : null, shiftType: v.shiftType || null },
    });

  return (
    <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Staff ID" placeholder="FAL-0035" className="font-mono uppercase" hint="Your HR staff number — separate from the app's employee code" error={errors.employeeId?.message} {...register('employeeId')} />
        <Select
          label="Home block / division"
          placeholder="None"
          options={blocks.map((b) => ({ value: String(b.id), label: `${blockName(b)}${isEnabled(b) ? '' : ' (inactive)'}` }))}
          {...register('divisionId')}
        />
      </div>
      <Segmented
        label="Shift"
        options={[{ value: '', label: 'Not set' }, ...Object.entries(SHIFT_META).map(([value, s]) => ({ value, label: s.label }))]}
        value={shift}
        onChange={(v) => setValue('shiftType', v, { shouldDirty: true })}
      />
      <p className="text-[11px] text-ink-faint">Shift-based attendance rules aren't switched on in the backend yet — the shift is stored for later.</p>
      <div className="flex justify-end border-t border-line pt-4">
        <Button type="submit" icon={Save} loading={save.isPending} disabled={!isDirty}>
          Save profile
        </Button>
      </div>
    </form>
  );
}

/* ───────────────────────── individual GPS ───────────────────────── */

const directSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(120, 'Max 120 characters'),
  ...geoSchema,
  validFrom: z.string(),
  validUntil: z.string(),
  active: z.boolean(),
}).refine((v) => !v.validFrom || !v.validUntil || v.validUntil >= v.validFrom, { path: ['validUntil'], message: 'Must be on or after "Valid from"' });

function DirectLocationModal({ employeeId, location, onClose }) {
  const save = useSaveDirectLocation();
  const isEdit = !!location?.id;
  const { register, handleSubmit, reset, control, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(directSchema),
    mode: 'onTouched',
    defaultValues: { name: '', latitude: '', longitude: '', radiusM: '150', validFrom: '', validUntil: '', active: true },
  });
  useEffect(() => {
    if (!location) return;
    const c = coordsOf(location);
    reset({
      name: location.name ?? '',
      latitude: c ? String(c.lat) : '',
      longitude: c ? String(c.lng) : '',
      radiusM: String(radiusOf(location) ?? 150),
      validFrom: location.validFrom ?? '',
      validUntil: location.validUntil ?? '',
      active: isEdit ? isEnabled(location) : true,
    });
  }, [location, isEdit, reset]);

  const onSubmit = (v) =>
    save.mutate(
      {
        employeeId,
        id: location?.id,
        payload: { name: v.name.trim(), latitude: Number(v.latitude), longitude: Number(v.longitude), radiusM: Number(v.radiusM), validFrom: v.validFrom || null, validUntil: v.validUntil || null, active: v.active },
      },
      { onSuccess: onClose },
    );

  return (
    <Modal
      open={!!location}
      onClose={save.isPending ? undefined : onClose}
      title={isEdit ? `Edit ${location.name}` : 'New individual location'}
      description="A place only this employee may check in at by GPS — a project site, a client office."
      size="xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            Cancel
          </Button>
          <Button icon={Save} loading={save.isPending} onClick={handleSubmit(onSubmit)}>
            {isEdit ? 'Save location' : 'Add location'}
          </Button>
        </>
      }
    >
      <form className="grid gap-5 md:grid-cols-[16rem_minmax(0,1fr)]" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="space-y-4">
          <Input label="Name" required placeholder="Project Site A" error={errors.name?.message} {...register('name')} />
          <Input label="Valid from" type="date" hint="Empty = from now" {...register('validFrom')} />
          <Input label="Valid until" type="date" hint="Empty = no end date" error={errors.validUntil?.message} {...register('validUntil')} />
          <Checkbox label="Active" {...register('active')} />
        </div>
        <GeoFields control={control} register={register} setValue={setValue} errors={errors} />
      </form>
    </Modal>
  );
}

function DirectLocations({ employeeId, canWrite }) {
  const list = useDirectLocations(employeeId);
  const disable = useDisableDirectLocation();
  const [editing, setEditing] = useState(null);
  const [target, setTarget] = useState(null);
  const items = list.error && notFound(list.error) ? [] : (list.data ?? []);

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-sm font-semibold text-ink">Individual GPS locations</h3>
          <p className="text-xs text-ink-muted">Extra places for this employee only. Not shared with anyone else.</p>
        </div>
        <Button size="sm" variant="secondary" icon={Plus} disabled={!canWrite} onClick={() => setEditing({})}>
          Add location
        </Button>
      </div>
      {list.isLoading ? (
        <Skeleton className="h-24 rounded-xl" />
      ) : list.error && !notFound(list.error) ? (
        <ErrorBanner error={list.error} onRetry={list.refetch} title="Could not load locations" />
      ) : !items.length ? (
        <EmptyState icon={MapPin} title="No individual locations" description="Add a project site or client office this employee may check in at." className="rounded-xl border border-dashed border-line py-8" />
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {items.map((l) => {
            const c = coordsOf(l);
            return (
              <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                <span className={cn('grid size-9 place-items-center rounded-lg', isEnabled(l) ? 'bg-brand-600/10 text-brand-700 dark:text-brand-300' : 'bg-surface-2 text-ink-faint')}>
                  <MapPin className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-sm font-medium text-ink">
                    {l.name}
                    {!isEnabled(l) && <Badge tone="neutral">Disabled</Badge>}
                  </p>
                  <p className="tabular text-xs text-ink-muted">
                    {c ? (
                      <a href={`https://www.google.com/maps?q=${c.lat},${c.lng}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono hover:text-brand-700 dark:hover:text-brand-300">
                        {c.lat.toFixed(5)}, {c.lng.toFixed(5)}
                        <ExternalLink className="size-3" aria-hidden="true" />
                      </a>
                    ) : (
                      '—'
                    )}{' '}
                    · {radiusOf(l) ?? '—'} m · {validity(l.validFrom, l.validUntil)}
                  </p>
                </div>
                <Button size="icon" variant="ghost" aria-label={`Edit ${l.name}`} disabled={!canWrite} onClick={() => setEditing(l)}>
                  <Pencil className="size-4" />
                </Button>
                {isEnabled(l) && (
                  <Button size="icon" variant="ghost" aria-label={`Disable ${l.name}`} disabled={!canWrite} className="hover:bg-red-500/10 hover:text-red-600" onClick={() => setTarget(l)}>
                    <Ban className="size-4" />
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <DirectLocationModal employeeId={employeeId} location={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog
        open={!!target}
        onClose={() => setTarget(null)}
        loading={disable.isPending}
        variant="danger"
        title={`Disable ${target?.name ?? 'location'}?`}
        description="The employee can no longer check in here. The location is kept and can be edited back to active."
        confirmLabel="Disable"
        onConfirm={() => disable.mutate({ employeeId, id: target.id }, { onSuccess: () => setTarget(null) })}
      />
    </div>
  );
}

/* ───────────────────────── pop-up ───────────────────────── */

const TABS = [
  { value: 'blocks', label: 'Blocks & devices' },
  { value: 'gps', label: 'Individual GPS' },
  { value: 'profile', label: 'Profile & shift' },
];

/** Access pop-up — opened from the Access tile on the employee page */
export function EmployeeAccessModal({ open, onClose, employee, canWrite }) {
  const [tab, setTab] = useState('blocks');
  const employeeId = employee?.id;
  const perms = usePermissions(open ? employeeId : null);
  const blocks = useBlocks();
  const devices = useDevices();
  // No access record yet (404) → start from empty
  const permissions = useMemo(() => (perms.data ? perms.data : notFound(perms.error) ? normalizePermissions({}) : null), [perms.data, perms.error]);

  useEffect(() => {
    if (open) setTab('blocks');
  }, [open]);

  const loading = perms.isLoading || blocks.isLoading || devices.isLoading;
  const loadError = (perms.error && !notFound(perms.error) && perms.error) || blocks.error || devices.error;

  return (
    <Modal open={open} onClose={onClose} title="Attendance access" description={`Where and how ${employeeName(employee ?? {}) || 'this employee'} may check in`} size="xl">
      <Tabs tabs={TABS} value={tab} onChange={setTab} className="mb-5 w-fit max-w-full" />
      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 rounded-xl" />
          <Skeleton className="h-20 rounded-xl" />
        </div>
      ) : loadError ? (
        <ErrorBanner
          error={loadError}
          onRetry={() => {
            perms.refetch();
            blocks.refetch();
            devices.refetch();
          }}
          title="Could not load access settings"
        />
      ) : tab === 'blocks' ? (
        canWrite ? (
          <BlocksAndDevices employeeId={employeeId} permissions={permissions} blocks={blocks.data ?? []} devices={devices.data ?? []} />
        ) : (
          <ReadOnlyBlocks permissions={permissions} blocks={blocks.data ?? []} />
        )
      ) : tab === 'gps' ? (
        <DirectLocations employeeId={employeeId} canWrite={canWrite} />
      ) : (
        <ProfileForm employeeId={employeeId} permissions={permissions} employee={employee} blocks={blocks.data ?? []} />
      )}
    </Modal>
  );
}

function ReadOnlyBlocks({ permissions, blocks }) {
  const byId = Object.fromEntries(blocks.map((b) => [String(b.id), b]));
  if (!permissions.locations.length) return <EmptyState icon={MapPinned} title="No blocks assigned" className="py-8" />;
  return (
    <ul className="divide-y divide-line rounded-xl border border-line">
      {permissions.locations.map((l) => (
        <li key={l.locationId} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
          <MapPinned className="size-4 text-ink-faint" aria-hidden="true" />
          <span className="font-medium text-ink">{l.locationName ?? blockName(byId[String(l.locationId)])}</span>
          <Badge tone="brand">{ACCESS_MODE_META[l.mode]?.label ?? l.mode}</Badge>
          <span className="ml-auto text-xs text-ink-muted">{validity(l.validFrom, l.validUntil)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Short summary for the Access tile in the employee header */
export function useAccessSummary(employeeId) {
  const perms = usePermissions(employeeId);
  const blocks = useBlocks();
  const p = perms.data ?? (notFound(perms.error) ? normalizePermissions({}) : null);
  if (perms.isLoading) return { loading: true };
  if (!p) return { value: 'Not available', hint: 'Could not load access', tone: 'neutral' };
  const byId = Object.fromEntries((blocks.data ?? []).map((b) => [String(b.id), b]));
  const names = p.locations.map((l) => l.locationName ?? blockName(byId[String(l.locationId)])).filter(Boolean);
  const home = p.divisionId ? blockName(byId[String(p.divisionId)]) : null;
  const shift = p.shiftType ? SHIFT_META[p.shiftType]?.label : null;
  return {
    value: names.length ? `${names.length} block${names.length === 1 ? '' : 's'}` : 'No blocks',
    hint: [names.slice(0, 2).join(', ') + (names.length > 2 ? ` +${names.length - 2}` : ''), shift, !names.length && home ? `Home: ${home}` : null].filter(Boolean).join(' · ') || 'Set where they can check in',
    tone: names.length ? 'sky' : 'amber',
    staffId: p.staffId,
    shift,
    home,
  };
}

