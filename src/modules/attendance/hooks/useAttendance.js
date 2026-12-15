import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getErrorMessage } from '@/shared/api/apiUtils';
import { PAGE_SIZE } from '@/shared/utils/enums';
import { attendanceApi } from '../api/attendanceApi';
import { toAttendancePage } from '../utils/normalizeAttendance';

export const attendanceKeys = {
  all: ['attendance'],
  records: (params) => ['attendance', 'records', params],
  history: (employeeId, page) => ['attendance', 'history', String(employeeId), page],
  daily: (employeeId, date) => ['attendance', 'daily', String(employeeId), date],
  monthly: (employeeId, month) => ['attendance', 'monthly', String(employeeId), month],
  dashboard: (params) => ['attendance', 'dashboard', params],
};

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
 * All records for one employee on one day (map + event list).
 * The records API has no employeeId filter, so it searches by employee code
 * and keeps only exact employeeId matches (and the requested attendanceDate, when present).
 */
export function useEmployeeDayRecords(employeeId, employeeCodeValue, date) {
  const params = {
    keyword: employeeCodeValue,
    fromDate: date,
    toDate: date,
    page: 0,
    size: 200,
    sortBy: 'attendanceTime',
    sortDirection: 'ASC',
  };
  return useQuery({
    queryKey: ['attendance', 'day', String(employeeId), date],
    queryFn: () => attendanceApi.records(params),
    select: (data) => {
      const page = toAttendancePage(data, { page: 0, size: 200 });
      return page.items
        .filter((r) => String(r.employeeId) === String(employeeId))
        .filter((r) => !r.attendanceDate || r.attendanceDate === date)
        .sort((a, b) => new Date(a.attendanceTime) - new Date(b.attendanceTime));
    },
    enabled: !!employeeId && !!employeeCodeValue && !!date,
  });
}

export function useDailySummary(employeeId, date) {
  return useQuery({
    queryKey: attendanceKeys.daily(employeeId, date),
    queryFn: () => attendanceApi.dailySummary(employeeId, date),
    enabled: !!employeeId && !!date,
  });
}

export function useMonthlySummary(employeeId, month) {
  return useQuery({
    queryKey: attendanceKeys.monthly(employeeId, month),
    queryFn: () => attendanceApi.monthlySummary(employeeId, month),
    enabled: !!employeeId && !!month,
  });
}

export function useAttendanceDashboard(params) {
  return useQuery({
    queryKey: attendanceKeys.dashboard(params),
    queryFn: () => attendanceApi.dashboard(params),
    refetchInterval: 60_000,
  });
}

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
