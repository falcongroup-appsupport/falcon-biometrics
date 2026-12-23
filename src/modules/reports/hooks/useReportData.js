import { useMemo } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchAllPages } from '@/shared/api/apiUtils';
import { isCountedRecord } from '@/shared/utils/enums';
import { todayISO } from '@/shared/utils/format';
import { attendanceApi } from '@/modules/attendance/api/attendanceApi';
import { normalizeAttendance } from '@/modules/attendance/utils/normalizeAttendance';
import { useApprovedEmployees } from '@/modules/employees/hooks/useEmployees';
import { buildEmployeeDays } from '../utils/buildReport';

/**
 * Everything a report needs for a period:
 *  - approved employees (filtered to the company / department)
 *  - every VALID + EDITED record in the period: GET /attendance/records?fromDate&toDate[&companyId&departmentId] (all pages)
 * Future days are never fetched or counted.
 */
export function useReportData({ from, to, companyId, departmentId, enabled = true }) {
  const today = todayISO();
  const end = to && to > today ? today : to;
  const ready = enabled && !!from && !!end && from <= end;

  const employees = useApprovedEmployees();
  const params = { fromDate: from, toDate: end, companyId: companyId || undefined, departmentId: departmentId || undefined };
  const records = useQuery({
    queryKey: ['attendance', 'report', params],
    queryFn: () => fetchAllPages((p) => attendanceApi.records({ ...params, sortBy: 'attendanceTime', sortDirection: 'ASC', ...p })),
    select: (items) => items.map(normalizeAttendance).filter(isCountedRecord),
    enabled: ready,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });

  // The report still works from the records alone if the employee list can't be loaded
  const built = useMemo(() => {
    if (!ready || !records.data || (employees.isLoading && !employees.data)) return null;
    return buildEmployeeDays({ employees: employees.data ?? [], records: records.data, from, to: end, companyId, departmentId });
  }, [ready, employees.data, employees.isLoading, records.data, companyId, departmentId, from, end]);

  return {
    employeeDays: built?.employeeDays ?? null,
    info: built?.info ?? null,
    isLoading: ready && (employees.isLoading || records.isLoading),
    isFetching: employees.isFetching || records.isFetching,
    error: records.error,
    employeesError: employees.error,
    refetch: () => {
      employees.refetch();
      records.refetch();
    },
    futureOnly: !!from && from > today,
    capped: !!to && to > today,
  };
}
