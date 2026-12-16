import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/shared/auth/AuthContext';
import { can } from '@/shared/auth/roles';
import { attendanceApi } from '../api/attendanceApi';

/** Object URL for a Blob, revoked when the blob changes or the component unmounts */
function useObjectUrl(blob) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!blob) {
      setUrl(null);
      return undefined;
    }
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url;
}

const statusOf = (err) => err?.response?.status;

/**
 * Capture photo for an attendance record.
 *
 * - Uses the record's `imageAvailable` flag when present (records list / record by ID include it);
 *   otherwise asks GET /records/{id}/image/status first.
 * - Downloads GET /records/{id}/image (or the record's `imageUrl`) as a Blob — cached per record, never refetched.
 *
 * state: 'loading' | 'ready' | 'none' | 'forbidden' | 'error'
 */
export function useAttendanceImage(record, { enabled = true } = {}) {
  const { user } = useAuth();
  const allowed = can(user, 'attendanceImage');
  const id = record?.id;
  const flag = record?.imageAvailable;
  const active = allowed && enabled && id != null;

  const statusQ = useQuery({
    queryKey: ['attendance-image-status', String(id)],
    queryFn: () => attendanceApi.imageStatus(id),
    enabled: active && flag === undefined,
    staleTime: 5 * 60_000,
    retry: false,
  });

  const statusData = statusQ.data;
  const available =
    flag !== undefined
      ? !!flag
      : statusData
        ? !!(statusData.imageAvailable ?? statusData.available ?? statusData.exists ?? statusData.hasImage)
        : undefined;

  const imageQ = useQuery({
    queryKey: ['attendance-image', String(id)],
    queryFn: () => attendanceApi.image(id, record?.imageUrl),
    enabled: active && available === true,
    staleTime: Infinity,
    gcTime: 15 * 60_000,
    retry: (count, err) => count < 1 && ![401, 403, 404].includes(statusOf(err)),
  });

  const url = useObjectUrl(imageQ.data);

  let state;
  if (!allowed || statusOf(statusQ.error) === 403 || statusOf(imageQ.error) === 403) state = 'forbidden';
  else if (statusQ.isLoading || imageQ.isLoading) state = 'loading';
  else if (url) state = 'ready';
  else if (available === false || statusOf(statusQ.error) === 404 || statusOf(imageQ.error) === 404) state = 'none';
  else if (statusQ.error || imageQ.error) state = 'error';
  else state = available === undefined && !active ? 'none' : 'loading';

  const meta = {
    size: record?.imageSize ?? statusData?.imageSize ?? imageQ.data?.size ?? null,
    width: record?.imageWidth ?? statusData?.imageWidth ?? null,
    height: record?.imageHeight ?? statusData?.imageHeight ?? null,
    capturedAt: record?.imageCapturedAt ?? statusData?.imageCapturedAt ?? null,
  };

  return {
    state,
    url,
    meta,
    retry: () => (statusQ.error ? statusQ.refetch() : imageQ.refetch()),
  };
}
