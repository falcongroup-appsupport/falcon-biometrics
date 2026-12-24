import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { addDays, format } from 'date-fns';
import { asList, getErrorMessage } from '@/shared/api/apiUtils';
import { nowInTz } from '@/shared/time/timezone';
import { accessApi } from '../api/accessApi';
import { normalizePermissions, normalizeSuspension } from '../utils/accessUtils';

export const accessKeys = {
  blocks: ['access', 'blocks'],
  devices: ['access', 'devices'],
  permissions: (id) => ['access', 'permissions', String(id)],
  directLocations: (id) => ['access', 'direct', String(id)],
  suspensions: (id, from, to) => ['access', 'suspensions', String(id), from, to],
  suspensionReport: (params) => ['access', 'suspension-report', params],
};

/** Toast on success / error, then refresh everything access-related (and employees, whose profile may change) */
function useAccessMutation(fn, success, extraKeys = []) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (_, vars) => {
      const msg = typeof success === 'function' ? success(vars) : success;
      if (msg) toast.success(msg);
      qc.invalidateQueries({ queryKey: ['access'] });
      for (const k of extraKeys) qc.invalidateQueries({ queryKey: k });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });
}

/* Blocks */
export const useBlocks = () => useQuery({ queryKey: accessKeys.blocks, queryFn: () => accessApi.locations().then(asList), staleTime: 60_000 });
export const useSaveBlock = () =>
  useAccessMutation(({ id, payload }) => (id ? accessApi.updateLocation(id, payload) : accessApi.createLocation(payload)), (v) =>
    v.id ? (v.payload.active === false ? 'Block disabled' : 'Block saved') : 'Block created',
  );
export const useAssignToBlock = () =>
  useAccessMutation(({ id, payload }) => accessApi.assignEmployeesToLocation(id, payload), (v) => `${v.payload.employeeIds.length} employee${v.payload.employeeIds.length === 1 ? '' : 's'} assigned`);

/* Devices */
export const useDevices = () => useQuery({ queryKey: accessKeys.devices, queryFn: () => accessApi.devices().then(asList), staleTime: 60_000 });
export const useSaveDevice = () =>
  useAccessMutation(({ id, payload }) => (id ? accessApi.updateDevice(id, payload) : accessApi.createDevice(payload)), (v) =>
    v.id ? (v.payload.active === false ? 'Device disabled' : 'Device saved') : 'Device created',
  );
/** Activation codes are shown once — no success toast, the modal displays it */
export const useActivationCode = () => useAccessMutation((id) => accessApi.activationCode(id), null);

/* Employee access */
export const usePermissions = (employeeId) =>
  useQuery({
    queryKey: accessKeys.permissions(employeeId),
    queryFn: () => accessApi.permissions(employeeId),
    select: normalizePermissions,
    enabled: !!employeeId,
    retry: false,
  });
export const useSavePermissions = () => useAccessMutation(({ employeeId, payload }) => accessApi.updatePermissions(employeeId, payload), 'Access saved');
export const useSaveProfile = () => useAccessMutation(({ employeeId, payload }) => accessApi.updateProfile(employeeId, payload), 'Attendance profile saved', [['employees']]);

/* Individual GPS locations */
export const useDirectLocations = (employeeId) =>
  useQuery({ queryKey: accessKeys.directLocations(employeeId), queryFn: () => accessApi.directLocations(employeeId).then(asList), enabled: !!employeeId, retry: false });
export const useSaveDirectLocation = () =>
  useAccessMutation(({ employeeId, id, payload }) => (id ? accessApi.updateDirectLocation(employeeId, id, payload) : accessApi.createDirectLocation(employeeId, payload)), (v) =>
    v.id ? 'Location saved' : 'Location added',
  );
export const useDisableDirectLocation = () => useAccessMutation(({ employeeId, id }) => accessApi.disableDirectLocation(employeeId, id), 'Location disabled');

/* Vacations / suspensions */

/** A wide window (a year back, a year ahead) so the employee page sees past and upcoming vacations */
export const suspensionWindow = () => {
  const now = nowInTz();
  return { from: format(addDays(now, -365), 'yyyy-MM-dd'), to: format(addDays(now, 365), 'yyyy-MM-dd') };
};

export const useSuspensions = (employeeId) => {
  const { from, to } = suspensionWindow();
  return useQuery({
    queryKey: accessKeys.suspensions(employeeId, from, to),
    queryFn: () => accessApi.suspensions(employeeId, { from, to }).then(asList),
    select: (list) => list.map(normalizeSuspension).sort((a, b) => String(b.startDate).localeCompare(String(a.startDate))),
    enabled: !!employeeId,
    retry: false,
  });
};

/** GET /access/suspensions/report — everyone (or one employee) in a date range */
export const useSuspensionReport = ({ from, to, employeeId, enabled = true }) => {
  const params = { from, to, employeeId: employeeId || undefined };
  return useQuery({
    queryKey: accessKeys.suspensionReport(params),
    queryFn: () => accessApi.suspensionReport(params).then(asList),
    select: (list) => list.map(normalizeSuspension),
    enabled: enabled && !!from && !!to,
    staleTime: 60_000,
    retry: false,
  });
};

export const useSuspend = () => useAccessMutation(({ employeeId, payload }) => accessApi.suspend(employeeId, payload), 'Attendance suspended', [['employees']]);
export const useResume = () => useAccessMutation(({ employeeId, id, reason }) => accessApi.resume(employeeId, id, reason), 'Attendance resumed', [['employees']]);
