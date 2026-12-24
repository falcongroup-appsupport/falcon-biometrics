import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { CheckCircle2, CircleOff, KeyRound, MapPinned, MonitorSmartphone, Pencil, Plus, Power, RotateCcw } from 'lucide-react';
import { usePersistentState } from '@/shared/hooks/usePersistentState';
import { PageHeader } from '@/shared/ui/PageHeader';
import { StatCard } from '@/shared/ui/StatCard';
import { Card, CardHeader } from '@/shared/ui/Card';
import { Tabs } from '@/shared/ui/Tabs';
import { Button } from '@/shared/ui/Button';
import { Badge } from '@/shared/ui/Badge';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { EmptyState } from '@/shared/ui/Feedback';
import { DataTable } from '@/shared/tables/DataTable';
import { SearchInput, Select } from '@/shared/forms/Fields';
import { useAuth } from '@/shared/auth/AuthContext';
import { can } from '@/shared/auth/roles';
import { formatDateTime } from '@/shared/utils/format';
import { useBlocks, useDevices, useSaveDevice } from '../hooks/useAccess';
import { blockName, deviceBlockId, deviceName, isEnabled } from '../utils/accessUtils';
import { ActivationCodeModal, DeviceFormModal } from '../components/BlockDeviceModals';

const TABS = [
  { value: 'ALL', label: 'All' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
];

/** Attendance tablets — create, pair with a one-time activation code, disable */
export default function DevicesPage() {
  const { user } = useAuth();
  const canWrite = can(user, 'accessWrite');
  const [tab, setTab] = usePersistentState('devices.tab', 'ALL');
  const [keyword, setKeyword] = usePersistentState('devices.keyword', '');
  const [blockId, setBlockId] = usePersistentState('devices.blockId', '');
  const [editing, setEditing] = useState(null);
  const [pairing, setPairing] = useState(null);
  const [toggleTarget, setToggleTarget] = useState(null);

  const { data: devices = [], isLoading, error, refetch } = useDevices();
  const blocks = useBlocks();
  const save = useSaveDevice();
  const blockById = useMemo(() => Object.fromEntries((blocks.data ?? []).map((b) => [String(b.id), b])), [blocks.data]);
  const blockLabel = (d) => d.locationName ?? blockName(blockById[String(deviceBlockId(d))]) ?? '';

  const q = keyword.trim().toLowerCase();
  const scoped = devices.filter(
    (d) => (!blockId || String(deviceBlockId(d)) === blockId) && (!q || [deviceName(d), d.code, blockLabel(d)].some((v) => String(v ?? '').toLowerCase().includes(q))),
  );
  const counts = { ALL: scoped.length, ACTIVE: scoped.filter(isEnabled).length, INACTIVE: scoped.filter((d) => !isEnabled(d)).length };
  const rows = scoped.filter((d) => tab === 'ALL' || (tab === 'ACTIVE' ? isEnabled(d) : !isEnabled(d)));

  const columns = [
    {
      key: 'name',
      header: 'Device',
      cell: (d) => (
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-lg bg-sky-500/10 text-sky-700 dark:text-sky-300">
            <MonitorSmartphone className="size-4" aria-hidden="true" />
          </span>
          <span>
            <span className="block font-medium text-ink">{deviceName(d)}</span>
            <span className="block font-mono text-[11px] text-ink-muted">{d.code}</span>
          </span>
        </div>
      ),
    },
    {
      key: 'block',
      header: 'Block',
      cell: (d) => {
        const b = blockById[String(deviceBlockId(d))];
        return (
          <span className="inline-flex items-center gap-1.5">
            <MapPinned className="size-3.5 text-ink-faint" aria-hidden="true" />
            {blockLabel(d) || '—'}
            {b && !isEnabled(b) && <Badge tone="neutral">Block inactive</Badge>}
          </span>
        );
      },
    },
    { key: 'paired', header: 'Last paired', cell: (d) => <span className="tabular text-ink-muted">{formatDateTime(d.pairedAt ?? d.lastPairedAt) || '—'}</span> },
    { key: 'status', header: 'Status', cell: (d) => <Badge tone={isEnabled(d) ? 'success' : 'neutral'} dot>{isEnabled(d) ? 'Active' : 'Inactive'}</Badge> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      cell: (d) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="secondary" icon={KeyRound} disabled={!canWrite || !isEnabled(d)} onClick={() => setPairing(d)}>
            Pair
          </Button>
          <Button size="icon" variant="ghost" aria-label={`Edit ${deviceName(d)}`} disabled={!canWrite} onClick={() => setEditing(d)}>
            <Pencil className="size-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label={isEnabled(d) ? `Disable ${deviceName(d)}` : `Enable ${deviceName(d)}`}
            disabled={!canWrite}
            className={isEnabled(d) ? 'hover:bg-red-500/10 hover:text-red-600' : 'hover:bg-emerald-500/10 hover:text-emerald-600'}
            onClick={() => setToggleTarget(d)}
          >
            <Power className="size-4" />
          </Button>
        </div>
      ),
    },
  ];

  const disabling = toggleTarget && isEnabled(toggleTarget);

  // Quick Add (?new=1) opens the create form
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    if (searchParams.get('new') !== '1') return;
    if (canWrite) setEditing({ presetLocationId: blockId });
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('new');
      return next;
    }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  return (
    <>
      <PageHeader
        eyebrow="Organization"
        title="Devices"
        description="Attendance tablets. Create a device in a block, then pair the tablet with a one-time activation code."
        icon={MonitorSmartphone}
        actions={
          <Button icon={Plus} disabled={!canWrite} onClick={() => setEditing({ presetLocationId: blockId })}>
            New device
          </Button>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={MonitorSmartphone} tone="brand" label="Devices" value={isLoading ? '—' : devices.length} hint="Attendance tablets" loading={isLoading} />
        <StatCard icon={CheckCircle2} tone="success" label="Active" value={isLoading ? '—' : devices.filter(isEnabled).length} hint="Can record attendance" loading={isLoading} delay={0.03} />
        <StatCard icon={CircleOff} tone="neutral" label="Inactive" value={isLoading ? '—' : devices.filter((d) => !isEnabled(d)).length} hint="Blocked from recording" loading={isLoading} delay={0.06} />
        <StatCard icon={MapPinned} tone="info" label="Blocks covered" value={isLoading ? '—' : new Set(devices.map((d) => String(deviceBlockId(d)))).size} hint={`of ${blocks.data?.length ?? '—'} blocks`} loading={isLoading} delay={0.09} />
      </div>

      <Card className="mb-6 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Tabs tabs={TABS.map((t) => ({ ...t, count: isLoading ? undefined : counts[t.value] }))} value={tab} onChange={setTab} className="w-fit max-w-full" />
          <SearchInput value={keyword} onChange={setKeyword} placeholder="Search devices" className="min-w-48 flex-1" />
          <Select
            aria-label="Block"
            placeholder="All blocks"
            options={(blocks.data ?? []).map((b) => ({ value: String(b.id), label: blockName(b) }))}
            value={blockId}
            onChange={(e) => setBlockId(e.target.value)}
            wrapperClassName="min-w-48"
          />
          <Button variant="secondary" icon={RotateCcw} disabled={!(tab !== 'ALL' || keyword || blockId)} onClick={() => { setTab('ALL'); setKeyword(''); setBlockId(''); }}>
            Reset
          </Button>
        </div>
      </Card>

      <Card>
        <CardHeader icon={MonitorSmartphone} title="Device register" description="Pairing codes last 10 minutes and work once." chip={`${rows.length} devices`} />
        <DataTable
          columns={columns}
          rows={rows}
          loading={isLoading}
          error={error}
          onRetry={refetch}
          minWidth={760}
          empty={<EmptyState icon={MonitorSmartphone} title="No devices" description="Add a tablet to a block, then pair it with an activation code." action={canWrite ? <Button icon={Plus} onClick={() => setEditing({ presetLocationId: blockId })}>New device</Button> : null} />}
        />
      </Card>

      <DeviceFormModal device={editing} onClose={() => setEditing(null)} />
      <ActivationCodeModal device={pairing} onClose={() => setPairing(null)} />
      <ConfirmDialog
        open={!!toggleTarget}
        onClose={() => setToggleTarget(null)}
        loading={save.isPending}
        variant={disabling ? 'danger' : 'success'}
        title={`${disabling ? 'Disable' : 'Enable'} ${deviceName(toggleTarget ?? {})}?`}
        description={disabling ? 'This tablet stops recording attendance straight away.' : 'This tablet can record attendance again.'}
        confirmLabel={disabling ? 'Disable' : 'Enable'}
        onConfirm={() => {
          const d = toggleTarget;
          save.mutate(
            { id: d.id, payload: { code: d.code, name: deviceName(d), locationId: Number(deviceBlockId(d)), active: !disabling } },
            { onSuccess: () => setToggleTarget(null) },
          );
        }}
      />
    </>
  );
}
