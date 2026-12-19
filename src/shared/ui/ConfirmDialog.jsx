import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';
import { Textarea } from '@/shared/forms/Fields';
import { REASON_MAX, REASON_MIN, reasonError as checkReason } from '@/shared/forms/validation';

/**
 * Confirmation pop-up used for every status change / destructive action.
 * With `reasonLabel`, a reason is collected (required, at least 5 characters) and passed to onConfirm(reason).
 */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  variant = 'danger',
  loading = false,
  reasonLabel,
  reasonPlaceholder,
  children,
}) {
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (open) {
      setReason('');
      setTouched(false);
    }
  }, [open]);

  const needsReason = Boolean(reasonLabel);
  const problem = needsReason ? checkReason(reason, reasonLabel) : undefined;
  const reasonError = touched ? problem : undefined;

  const submit = () => {
    setTouched(true);
    if (problem) return;
    onConfirm?.(reason.trim());
  };

  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button variant={variant} onClick={submit} loading={loading} data-autofocus={!needsReason || undefined}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex gap-3">
        <span
          className={
            variant === 'danger'
              ? 'grid size-9 shrink-0 place-items-center rounded-full bg-red-500/10 text-red-600 dark:text-red-400'
              : 'grid size-9 shrink-0 place-items-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
          }
        >
          <AlertTriangle className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 space-y-4">
          {description && <p className="text-sm text-ink-muted">{description}</p>}
          {children}
          {needsReason && (
            <Textarea
              label={reasonLabel}
              required
              rows={3}
              value={reason}
              placeholder={reasonPlaceholder}
              onChange={(e) => setReason(e.target.value)}
              onBlur={() => reason && setTouched(true)}
              error={reasonError}
              count={reason}
              minChars={REASON_MIN}
              maxChars={REASON_MAX}
            />
          )}
        </div>
      </div>
    </Modal>
  );
}
