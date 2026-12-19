import { useState } from 'react';
import { Camera, CameraOff, Lock, Maximize2, RotateCw } from 'lucide-react';
import { Modal } from '@/shared/ui/Modal';
import { Avatar } from '@/shared/ui/Avatar';
import { Skeleton } from '@/shared/ui/Spinner';
import { EnumBadge } from '@/shared/ui/Badge';
import { cn } from '@/shared/utils/cn';
import { ATTENDANCE_TYPE } from '@/shared/utils/enums';
import { formatDateTime, formatSimilarity, humanize } from '@/shared/utils/format';
import { attendanceTimeOf, employeeCode, employeeName } from '@/shared/utils/entity';
import { useAttendanceImage } from '../hooks/useAttendanceImage';

const kb = (bytes) => (bytes ? `${(bytes / 1024).toFixed(1)} KB` : null);

/**
 * Capture photos are portrait — 288 × 512 (9:16) from the mobile app. Use the record's real
 * width/height when the API sends them, otherwise 9:16, so photos are never squashed or squared off.
 */
export const PHOTO_RATIO = 288 / 512;
const ratioOf = (meta) => (meta?.width && meta?.height ? meta.width / meta.height : PHOTO_RATIO);

/** Faces sit in the upper part of the portrait — crop small round/square previews around them */
const FACE_FOCUS = 'object-[50%_32%]';

/** Full-size view of a capture photo */
export function PhotoLightbox({ record, url, meta, open, onClose }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title="Capture photo"
      description={record ? `${employeeName(record)} · ${employeeCode(record)}` : undefined}
    >
      {record && url && (
        <div className="space-y-4">
          <div className="flex justify-center rounded-xl bg-surface-2 p-2">
            <img
              src={url}
              alt={`Face captured at ${ATTENDANCE_TYPE[record.attendanceType]?.label?.toLowerCase() ?? 'attendance'} for ${employeeName(record)}`}
              style={{ aspectRatio: ratioOf(meta) }}
              className="h-[min(62vh,512px)] w-auto max-w-full rounded-lg object-contain"
            />
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <EnumBadge map={ATTENDANCE_TYPE} value={record.attendanceType} />
            <span className="tabular text-ink">{formatDateTime(attendanceTimeOf(record))}</span>
            {record.faceSimilarity != null && (
              <span className="text-ink-muted">
                Face match <span className="tabular font-semibold text-ink">{formatSimilarity(record.faceSimilarity)}</span>
                {record.matchedPose && ` · ${humanize(record.matchedPose)}`}
              </span>
            )}
          </div>
          <p className="font-mono text-[11px] text-ink-faint">
            {[meta?.width && meta?.height && `${meta.width} × ${meta.height}`, kb(meta?.size), meta?.capturedAt && `captured ${formatDateTime(meta.capturedAt)}`]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
      )}
    </Modal>
  );
}

/**
 * Attendance capture photo.
 * variant 'thumb' — avatar-sized; falls back to initials. Click opens the full photo (unless interactive=false).
 * variant 'card'  — large preview with size / resolution, used in the record detail panel.
 */
export function AttendancePhoto({ record, variant = 'thumb', interactive = true, className, fallbackName, square = false }) {
  const { state, url, meta, retry } = useAttendanceImage(record);
  const [open, setOpen] = useState(false);
  const name = employeeName(record) || fallbackName;

  if (variant === 'thumb') {
    if (!record) return <Avatar name={name} className={className} />;
    if (state === 'loading') return <Skeleton className={cn('size-8 shrink-0 rounded-full', className)} />;
    if (state !== 'ready') return <Avatar name={name} className={className} />;
    const img = (
      <img
        src={url}
        alt={`Capture photo of ${name}`}
        className={cn('size-8 shrink-0 rounded-full object-cover ring-2 ring-emerald-500/40', FACE_FOCUS, className)}
        loading="lazy"
      />
    );
    if (!interactive) return img;
    return (
      <>
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setOpen(true);
          }}
          className={cn(
            'shrink-0 transition-transform focus-visible:ring-2 focus-visible:ring-brand-500/50 focus-visible:outline-none',
            square ? 'rounded-2xl hover:scale-[1.03]' : 'rounded-full hover:scale-110',
          )}
          aria-label={`View capture photo of ${name}`}
        >
          {img}
        </button>
        <PhotoLightbox record={record} url={url} meta={meta} open={open} onClose={() => setOpen(false)} />
      </>
    );
  }

  // card — keeps the photo's own portrait shape (9:16)
  const box = cn('relative w-40 shrink-0 overflow-hidden rounded-2xl border border-line bg-surface-2', className);
  const boxStyle = { aspectRatio: ratioOf(meta) };

  if (state === 'loading') return <Skeleton className={box} style={boxStyle} />;

  if (state !== 'ready') {
    const content = {
      none: { icon: CameraOff, title: 'No photo', text: 'No capture photo for this record' },
      forbidden: { icon: Lock, title: 'HR only', text: 'Capture photos are visible to HR users' },
      error: { icon: Camera, title: 'Could not load', text: 'The photo failed to load' },
    }[state];
    const Icon = content.icon;
    return (
      <div className={cn(box, 'grid place-items-center p-3 text-center')} style={boxStyle}>
        <div>
          <Icon className="mx-auto size-6 text-ink-faint" aria-hidden="true" />
          <p className="mt-2 text-xs font-medium text-ink">{content.title}</p>
          <p className="mt-0.5 text-[11px] text-ink-faint">{content.text}</p>
          {state === 'error' && (
            <button type="button" onClick={retry} className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-brand-600 hover:underline">
              <RotateCw className="size-3" aria-hidden="true" /> Retry
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(box, 'group focus-visible:ring-2 focus-visible:ring-brand-500/50 focus-visible:outline-none')}
        style={boxStyle}
        aria-label={`View capture photo of ${name}`}
      >
        <img src={url} alt={`Capture photo of ${name}`} className="size-full object-cover transition-transform duration-300 group-hover:scale-105" />
        <span className="absolute right-2 bottom-2 grid size-7 place-items-center rounded-lg bg-black/55 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          <Maximize2 className="size-3.5" aria-hidden="true" />
        </span>
      </button>
      <PhotoLightbox record={record} url={url} meta={meta} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** Small metadata line for a capture photo */
export function PhotoMeta({ record }) {
  const { state, meta } = useAttendanceImage(record);
  if (state !== 'ready') return null;
  return (
    <p className="font-mono text-[11px] text-ink-faint">
      {[meta.width && meta.height && `${meta.width} × ${meta.height}`, kb(meta.size)].filter(Boolean).join(' · ')}
    </p>
  );
}
