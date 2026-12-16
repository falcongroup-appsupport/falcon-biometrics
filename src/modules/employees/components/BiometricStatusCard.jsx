import { CheckCircle2, Circle, Fingerprint, RotateCcw } from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/shared/ui/Card';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { ErrorBanner } from '@/shared/ui/Feedback';
import { Skeleton } from '@/shared/ui/Spinner';
import { FACE_POSES } from '@/shared/utils/enums';
import { humanize } from '@/shared/utils/format';
import { cn } from '@/shared/utils/cn';
import { useBiometricStatus } from '../hooks/useEmployees';

/** Expected values after the V2 migration (spec section 16.4) */
export const EXPECTED_BIOMETRICS = {
  totalTemplates: 3,
  embeddingDimension: 128,
  modelVersion: 'qualcomm-mobilefacenet-aligned-v2',
};

export function BiometricChecks({ status, compact = false }) {
  const poses = status?.registeredPoses ?? [];
  const checks = [
    { label: `Templates (${status?.totalTemplates ?? 0}/${EXPECTED_BIOMETRICS.totalTemplates})`, ok: status?.totalTemplates === EXPECTED_BIOMETRICS.totalTemplates },
    { label: `Embedding dimension ${status?.embeddingDimension ?? '—'}`, ok: status?.embeddingDimension === EXPECTED_BIOMETRICS.embeddingDimension },
    { label: 'Aligned V2 model', ok: status?.modelVersion === EXPECTED_BIOMETRICS.modelVersion },
    { label: 'Biometric completed', ok: !!status?.biometricCompleted },
  ];

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {FACE_POSES.map((pose) => {
          const ok = poses.includes(pose);
          return (
            <div
              key={pose}
              className={cn(
                'flex flex-1 flex-col items-center gap-1 rounded-xl border px-2 py-3 text-xs font-medium',
                ok ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-400' : 'border-line text-ink-faint',
              )}
            >
              {ok ? <CheckCircle2 className="size-4" aria-hidden="true" /> : <Circle className="size-4" aria-hidden="true" />}
              {humanize(pose)}
            </div>
          );
        })}
      </div>
      {!compact && (
        <ul className="space-y-1.5">
          {checks.map((c) => (
            <li key={c.label} className="flex items-center gap-2 text-sm">
              {c.ok ? (
                <CheckCircle2 className="size-4 text-emerald-500" aria-label="Pass" />
              ) : (
                <Circle className="size-4 text-amber-500" aria-label="Not met" />
              )}
              <span className={c.ok ? 'text-ink' : 'text-ink-muted'}>{c.label}</span>
            </li>
          ))}
        </ul>
      )}
      {status?.modelVersion && (
        <p className="font-mono text-[11px] break-all text-ink-faint">{status.modelVersion}</p>
      )}
    </div>
  );
}

/**
 * V2 migration guidance (spec §16):
 * legacy model → reset templates → employee re-registers in the app → verify → (re)approve.
 */
export function migrationState(status) {
  if (!status) return null;
  const templates = Number(status.totalTemplates ?? 0);
  if (status.modelVersion && status.modelVersion !== EXPECTED_BIOMETRICS.modelVersion && templates > 0) return 'legacy';
  if (templates === 0 || !status.biometricCompleted) return 'awaiting';
  return null;
}

export function MigrationNotice({ status, canReset, onReset }) {
  const state = migrationState(status);
  if (!state) return null;
  if (state === 'legacy') {
    return (
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-sm">
        <p className="font-medium text-amber-700 dark:text-amber-400">Old face templates</p>
        <p className="mt-0.5 text-ink-muted">
          These templates use an older model and won't match the V2 app. Reset them, then ask the employee to register their face again in
          the mobile app (front, right and left).
        </p>
        {canReset && (
          <Button size="sm" variant="secondary" icon={RotateCcw} onClick={onReset} className="mt-2.5">
            Reset templates
          </Button>
        )}
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-sky-500/30 bg-sky-500/5 p-3 text-sm">
      <p className="font-medium text-sky-700 dark:text-sky-400">Waiting for face registration</p>
      <p className="mt-0.5 text-ink-muted">
        The employee needs to register their face in the mobile app (front, right and left). This card updates once all three poses are saved.
      </p>
    </div>
  );
}

export function BiometricStatusCard({ employeeId, onReset, canReset }) {
  const { data, isLoading, error, refetch } = useBiometricStatus(employeeId);

  return (
    <Card>
      <CardHeader
        title="Biometric templates"
        icon={Fingerprint}
        actions={
          <>
            {data && (
              <Badge tone={data.attendanceEnabled ? 'success' : 'neutral'} dot>
                {data.attendanceEnabled ? 'Attendance enabled' : 'Attendance disabled'}
              </Badge>
            )}
            {canReset && (
              <Button size="sm" variant="secondary" icon={RotateCcw} onClick={onReset}>
                Reset
              </Button>
            )}
          </>
        }
      />
      <CardBody>
        {error ? (
          <ErrorBanner error={error} onRetry={refetch} title="No biometric data" />
        ) : isLoading ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <div className="space-y-4">
            <MigrationNotice status={data} canReset={canReset} onReset={onReset} />
            <BiometricChecks status={data} />
          </div>
        )}
      </CardBody>
    </Card>
  );
}
