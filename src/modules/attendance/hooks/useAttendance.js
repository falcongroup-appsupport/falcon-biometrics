import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { fetchAllPages, getErrorMessage } from '@/shared/api/apiUtils';
import { PAGE_SIZE, isCountedRecord } from '@/shared/utils/enums';
import { attendanceApi } from '../api/attendanceApi';
import { normalizeAttendance, toAttendancePage } from '../utils/normalizeAttendance';

export const attendanceKeys = {
  all: ['attendance'],
  records: (params) => ['attendance', 'records', params],
  allRecords: (params) => ['attendance', 'records-all', params],
  missed: (params) => ['attendance', 'missed-checkout', params],
  record: (id) => ['attendance', 'record', String(id)],
  history: (employeeId, page) => ['attendance', 'history', String(employeeId), page],
  day: (employeeId, date) => ['attendance', 'day', String(employeeId), date],
  daily: (employeeId, date) => ['attendance', 'daily', String(employeeId), date],
  monthly: (employeeId, month) => ['attendance', 'monthly', String(employeeId), month],
  dashboard: (params) => ['attendance', 'dashboard', params],
};

const byTimeAsc = (a, b) => new Date(a.attendanceTime) - new Date(b.attendanceTime);

/** One page of GET /attendance/records (10.1–10.20) — backend filters, sorts and pages */
export function useAttendanceRecords(params, options = {}) {
  const size = params.size ?? PAGE_SIZE;
  return useQuery({
    queryKey: attendanceKeys.records(params),
    queryFn: () => attendanceApi.records({ ...params, size }),
    select: (data) => toAttendancePage(data, { page: params.page ?? 0, size }),
    placeholderData: keepPreviousData,
    ...options,
  });
}

/** Every matching record (all pages, 100 per request) — dashboard charts */
export function useAllAttendanceRecords(params, options = {}) {
  return useQuery({
    queryKey: attendanceKeys.allRecords(params),
    queryFn: () => fetchAllPages((p) => attendanceApi.records({ ...params, ...p })),
    select: (items) => items.map(normalizeAttendance),
    ...options,
  });
}

/**
 * Every counted record (VALID + EDITED) in the range, oldest first — input for the "Missed check-out" tab.
 * Pass the range already widened by a day so next-morning check-outs are visible.
 * Refreshes every minute so today's list appears once the cutoff passes.
 */
export function useValidRecordsInRange({ fromDate, toDate, companyId, departmentId, keyword }, options = {}) {
  const params = { fromDate, toDate, companyId, departmentId, keyword };
  return useQuery({
    queryKey: attendanceKeys.missed(params),
    queryFn: () =>
      fetchAllPages((p) => attendanceApi.records({ ...params, sortBy: 'attendanceTime', sortDirection: 'ASC', ...p })),
    select: (items) => items.map(normalizeAttendance).filter(isCountedRecord),
    refetchInterval: 60_000,
    placeholderData: keepPreviousData,
    ...options,
  });
}

/** GET /attendance/records/{id} (10.3) — fresh record for the detail drawer and ?record= links */
export function useAttendanceRecord(id, options = {}) {
  return useQuery({
    queryKey: attendanceKeys.record(id),
    queryFn: () => attendanceApi.record(id),
    select: normalizeAttendance,
    enabled: id != null && id !== '',
    retry: false,
    ...options,
  });
}

/** GET /attendance/employees/{id}/history (11.1) */
export function useAttendanceHistory(employeeId, page) {
  return useQuery({
    queryKey: attendanceKeys.history(employeeId, page),
    queryFn: () => attendanceApi.history(employeeId, { page, size: PAGE_SIZE }),
    select: (data) => toAttendancePage(data, { page, size: PAGE_SIZE }),
    enabled: !!employeeId,
    placeholderData: keepPreviousData,
  });
}

/**
 * All records for one employee on one day (map + day story).
 * The records API has no employeeId filter, so it searches by employee code (10.8) for that date (10.10)
 * and keeps only exact employeeId + attendanceDate matches.
 */
export function useEmployeeDayRecords(employeeId, employeeCodeValue, date) {
  return useQuery({
    queryKey: attendanceKeys.day(employeeId, date),
    queryFn: () =>
      fetchAllPages((p) =>
        attendanceApi.records({
          keyword: employeeCodeValue,
          fromDate: date,
          toDate: date,
          sortBy: 'attendanceTime',
          sortDirection: 'ASC',
          ...p,
        }),
      ),
    select: (items) =>
      items
        .map(normalizeAttendance)
        .filter((r) => String(r.employeeId) === String(employeeId))
        .filter((r) => !r.attendanceDate || r.attendanceDate === date)
        .sort(byTimeAsc),
    enabled: !!employeeId && !!employeeCodeValue && !!date,
  });
}

/** GET /attendance/employees/{id}/daily-summary (11.2) */
export function useDailySummary(employeeId, date) {
  return useQuery({
    queryKey: attendanceKeys.daily(employeeId, date),
    queryFn: () => attendanceApi.dailySummary(employeeId, date),
    enabled: !!employeeId && !!date,
  });
}

/** GET /attendance/employees/{id}/monthly-summary (11.3) */
export function useMonthlySummary(employeeId, month) {
  return useQuery({
    queryKey: attendanceKeys.monthly(employeeId, month),
    queryFn: () => attendanceApi.monthlySummary(employeeId, month),
    enabled: !!employeeId && !!month,
  });
}

/** GET /attendance/dashboard (12.1–12.4) */
export function useAttendanceDashboard(params) {
  return useQuery({
    queryKey: attendanceKeys.dashboard(params),
    queryFn: () => attendanceApi.dashboard(params),
    refetchInterval: 60_000,
  });
}

/** POST /attendance/manual (13.1 / 13.2) */
export function useCreateManualAttendance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: attendanceApi.manual,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: attendanceKeys.all });
      toast.success('Manual attendance recorded');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** PATCH /attendance/records/{id}/cancel (13.3) */
/** PATCH /records/{id}/time — fix a punch time (e.g. a next-morning check-out moved back to the missed day) */
export function useEditAttendanceTime() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, attendanceTime, reason }) => attendanceApi.editTime(id, { attendanceTime, reason }),
    onSuccess: () => {
      // Records, summaries, history, heatmap and dashboard all live under ['attendance']
      qc.invalidateQueries({ queryKey: attendanceKeys.all });
      toast.success('Attendance time updated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useCancelAttendance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }) => attendanceApi.cancel(id, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: attendanceKeys.all });
      toast.success('Attendance record cancelled');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}
