import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Building2, CheckCircle2, CircleOff, ExternalLink, MapPinned, MonitorSmartphone, Pencil, Plus, Power, RotateCcw, UsersRound } from 'lucide-react';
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
import { SearchInput } from '@/shared/forms/Fields';
import { useAuth } from '@/shared/auth/AuthContext';
import { can } from '@/shared/auth/roles';
import { cn } from '@/shared/utils/cn';
import { useBlocks, useDevices, useSaveBlock } from '../hooks/useAccess';
import { blockCode, blockName, coordsOf, deviceBlockId, isEnabled, radiusOf } from '../utils/accessUtils';
import { AreasMap } from '../components/GeoPicker';
import { AssignEmployeesModal, BlockFormModal, DeviceFormModal } from '../components/BlockDeviceModals';

const TABS = [
  { value: 'ALL', label: 'All' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
];

const mapsLink = (c) => `https://www.google.com/maps?q=${c.lat},${c.lng}`;

/** Blocks / divisions: sites with a GPS radius; tablets belong to a block; employees are allowed per block */
export default function BlocksPage() {
  const { user } = useAuth();
  const canWrite = can(user, 'accessWrite');
  const [tab, setTab] = usePersistentState('blocks.tab', 'ALL');
  const [keyword, setKeyword] = usePersistentState('blocks.keyword', '');
  const [selectedId, setSelectedId] = useState(null);
  const [editing, setEditing] = useState(null);
  const [assigning, setAssigning] = useState(null);
  const [newDevice, setNewDevice] = useState(null);
  const [toggleTarget, setToggleTarget] = useState(null);

  const { data: blocks = [], isLoading, error, refetch } = useBlocks();
  const devices = useDevices();
  const save = useSaveBlock();

  const deviceCount = useMemo(() => {
    const m = {};
    for (const d of devices.data ?? []) {
      const k = String(deviceBlockId(d));
      m[k] = (m[k] ?? 0) + 1;
    }
    return m;
  }, [devices.data]);

  const q = keyword.trim().toLowerCase();
  const searched = blocks.filter((b) => !q || [blockName(b), blockCode(b)].some((v) => v.toLowerCase().includes(q)));
  const counts = { ALL: searched.length, ACTIVE: searched.filter(isEnabled).length, INACTIVE: searched.filter((b) => !isEnabled(b)).length };
  const rows = searched.filter((b) => tab === 'ALL' || (tab === 'ACTIVE' ? isEnabled(b) : !isEnabled(b)));
  const areas = rows.map((b) => ({ id: b.id, point: coordsOf(b), radius: radiusOf(b), active: isEnabled(b) }));

  const columns = [
    {
      key: 'name',
      header: 'Block',
      cell: (b) => (
        <button type="button" onClick={() => setSelectedId(b.id)} className="flex items-center gap-3 text-left">
          <span className={cn('grid size-9 place-items-center rounded-lg', String(selectedId) === String(b.id) ? 'bg-brand-600 text-white' : 'bg-brand-600/10 text-brand-700 dark:text-brand-300')}>
            <MapPinned className="size-4" aria-hidden="true" />
          </span>
          <span>
            <span className="block font-medium whitespace-nowrap text-ink">{blockName(b)}</span>
            <span className="block font-mono text-[11px] whitespace-nowrap text-ink-muted">{blockCode(b)}</span>
          </span>
        </button>
      ),
    },
    {
      key: 'location',
      header: 'Location',
      cell: (b) => {
        const c = coordsOf(b);
        return c ? (
          <a href={mapsLink(c)} target="_blank" rel="noreferrer" className="tabular inline-flex items-center gap-1 font-mono text-xs whitespace-nowrap text-ink-muted hover:text-brand-700 dark:hover:text-brand-300">
            {c.lat.toFixed(5)}, {c.lng.toFixed(5)}
            <ExternalLink className="size-3" aria-hidden="true" />
          </a>
        ) : (
          <span className="text-ink-faint">—</span>
        );
      },
    },
    { key: 'radius', header: 'Radius', align: 'right', cell: (b) => <span className="tabular">{radiusOf(b) != null ? `${radiusOf(b)} m` : '—'}</span> },
    { key: 'devices', header: 'Devices', align: 'right', cell: (b) => <span className="tabular">{devices.isLoading ? '…' : (deviceCount[String(b.id)] ?? 0)}</span> },
    { key: 'status', header: 'Status', cell: (b) => <Badge tone={isEnabled(b) ? 'success' : 'neutral'} dot>{isEnabled(b) ? 'Active' : 'Inactive'}</Badge> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      cell: (b) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" icon={UsersRound} disabled={!canWrite || !isEnabled(b)} onClick={() => setAssigning(b)}>
            Assign
          </Button>
          <Button size="icon" variant="ghost" aria-label={`Add a device to ${blockName(b)}`} title="Add device" disabled={!canWrite || !isEnabled(b)} onClick={() => setNewDevice({ presetLocationId: b.id })}>
            <MonitorSmartphone className="size-4" />
          </Button>
          <Button size="icon" variant="ghost" aria-label={`Edit ${blockName(b)}`} disabled={!canWrite} onClick={() => setEditing(b)}>
            <Pencil className="size-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label={isEnabled(b) ? `Disable ${blockName(b)}` : `Enable ${blockName(b)}`}
            disabled={!canWrite}
            className={isEnabled(b) ? 'hover:bg-red-500/10 hover:text-red-600' : 'hover:bg-emerald-500/10 hover:text-emerald-600'}
            onClick={() => setToggleTarget(b)}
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
    if (canWrite) setEditing({});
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
        title="Blocks"
        description="Sites and divisions with a GPS radius. Tablets belong to a block, and each employee is allowed into specific blocks."
        icon={Building2}
        actions={
          <Button icon={Plus} disabled={!canWrite} onClick={() => setEditing({})}>
            New block
          </Button>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Building2} tone="brand" label="Blocks" value={isLoading ? '—' : blocks.length} hint="Sites and divisions" loading={isLoading} />
        <StatCard icon={CheckCircle2} tone="success" label="Active" value={isLoading ? '—' : blocks.filter(isEnabled).length} hint="Open for check-in" loading={isLoading} delay={0.03} />
        <StatCard icon={CircleOff} tone="neutral" label="Inactive" value={isLoading ? '—' : blocks.filter((b) => !isEnabled(b)).length} hint="Check-in blocked" loading={isLoading} delay={0.06} />
        <StatCard icon={MonitorSmartphone} tone="info" label="Devices" value={devices.isLoading ? '—' : (devices.data?.length ?? 0)} hint="Tablets across all blocks" loading={devices.isLoading} delay={0.09} />
      </div>

      <div className="space-y-6">
        <Card className="overflow-hidden">
          <CardHeader icon={MapPinned} title="Map" description={selectedId ? 'Showing the selected block — click another row or circle' : 'Every block and its radius. Dashed = inactive.'} actions={selectedId ? <Button size="sm" variant="ghost" onClick={() => setSelectedId(null)}>Show all</Button> : null} />
          <div className="p-4 pt-0">
            <AreasMap areas={areas} selectedId={selectedId} onSelect={setSelectedId} className="h-80 lg:h-96" />
          </div>
        </Card>

        <Card>
          <CardHeader icon={Building2} title="Block register" chip={`${rows.length} blocks`} />
          <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 pb-4">
            <Tabs tabs={TABS.map((t) => ({ ...t, count: isLoading ? undefined : counts[t.value] }))} value={tab} onChange={setTab} className="w-fit max-w-full" />
            <SearchInput value={keyword} onChange={setKeyword} placeholder="Search blocks" className="min-w-48 flex-1" />
            <Button variant="secondary" icon={RotateCcw} disabled={!(tab !== 'ALL' || keyword)} onClick={() => { setTab('ALL'); setKeyword(''); }}>
              Reset
            </Button>
          </div>
          <DataTable
            columns={columns}
            rows={rows}
            loading={isLoading}
            error={error}
            onRetry={refetch}
            minWidth={760}
            empty={<EmptyState icon={MapPinned} title="No blocks yet" description="Create a block for each site, then add its tablets and assign employees." action={canWrite ? <Button icon={Plus} onClick={() => setEditing({})}>New block</Button> : null} />}
          />
        </Card>
      </div>

      <BlockFormModal block={editing} onClose={() => setEditing(null)} />
      <AssignEmployeesModal block={assigning} onClose={() => setAssigning(null)} />
      <DeviceFormModal device={newDevice} onClose={() => setNewDevice(null)} />
      <ConfirmDialog
        open={!!toggleTarget}
        onClose={() => setToggleTarget(null)}
        loading={save.isPending}
        variant={disabling ? 'danger' : 'success'}
        title={`${disabling ? 'Disable' : 'Enable'} ${blockName(toggleTarget ?? {})}?`}
        description={disabling ? 'Nobody can check in at this block until it is enabled again. Its devices and assignments are kept.' : 'Check-in at this block is allowed again.'}
        confirmLabel={disabling ? 'Disable' : 'Enable'}
        onConfirm={() => {
          const b = toggleTarget;
          const c = coordsOf(b);
          save.mutate(
            { id: b.id, payload: { code: blockCode(b), name: blockName(b), latitude: c?.lat ?? null, longitude: c?.lng ?? null, radiusM: radiusOf(b), active: !disabling } },
            { onSuccess: () => setToggleTarget(null) },
          );
        }}
      />
    </>
  );
}
