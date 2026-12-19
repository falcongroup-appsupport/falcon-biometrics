import { useMemo } from 'react';
import { useAllAttendanceRecords } from '@/modules/attendance/hooks/useAttendance';
import { useApprovedEmployees, usePendingEmployees } from '@/modules/employees/hooks/useEmployees';
import { useCompanyOptions, useDepartmentOptions } from '@/modules/organization/hooks/useOrganization';
import { attendanceTimeOf, companyIdOf, companyNameOf, departmentIdOf, departmentNameOf, locationOf } from '@/shared/utils/entity';
import { todayISO } from '@/shared/utils/format';
import { isCountedRecord } from '@/shared/utils/enums';

const time = (r) => new Date(attendanceTimeOf(r)).getTime();
const inScope = (x, companyId, departmentId) =>
  (!companyId || String(companyIdOf(x)) === String(companyId)) &&
  (!departmentId || String(departmentIdOf(x)) === String(departmentId));

/**
 * Everything the dashboard shows, computed from confirmed endpoints:
 *  - GET /attendance/records (all pages, the selected day + filters; VALID + EDITED count, CANCELLED dropped)
 *  - GET /employees/approved (all pages) — the expected workforce
 *  - GET /employees/pending  (all pages)
 *
 * Per employee: first check-in, last event and current state
 * ('in' = last valid record is a check-in, 'out' = last is a check-out).
 */
export function useDashboardData({ date, companyId, departmentId }) {
  const isToday = date === todayISO();
  const live = { refetchInterval: isToday ? 60_000 : false };

  const recordsQ = useAllAttendanceRecords(
    { fromDate: date, toDate: date, companyId, departmentId, sortBy: 'attendanceTime', sortDirection: 'ASC' },
    live,
  );
  const approvedQ = useApprovedEmployees();
  const pendingQ = usePendingEmployees();
  const companies = useCompanyOptions();
  const departments = useDepartmentOptions(companyId);

  const model = useMemo(() => {
    const records = (recordsQ.data ?? []).filter(isCountedRecord).sort((a, b) => time(a) - time(b));
    const workforce = (approvedQ.data ?? []).filter((e) => e.attendanceEnabled !== false && inScope(e, companyId, departmentId));

    // Group the day's records per employee
    const people = new Map();
    records.forEach((r) => {
      const key = String(r.employeeId);
      if (!people.has(key)) {
        people.set(key, {
          employeeId: r.employeeId,
          name: r.employeeName,
          code: r.employeeCode,
          companyId: r.companyId,
          companyName: r.companyName,
          departmentId: r.departmentId,
          departmentName: r.departmentName,
          records: [],
        });
      }
      people.get(key).records.push(r);
    });

    const present = [...people.values()].map((p) => {
      const firstIn = p.records.find((r) => r.attendanceType === 'CHECK_IN') ?? p.records[0];
      const last = p.records[p.records.length - 1];
      const lastIn = [...p.records].reverse().find((r) => r.attendanceType === 'CHECK_IN');
      return {
        ...p,
        firstIn,
        last,
        lastIn,
        state: last.attendanceType === 'CHECK_IN' ? 'in' : 'out',
        checkIns: p.records.filter((r) => r.attendanceType === 'CHECK_IN').length,
      };
    });

    const presentIds = new Set(present.map((p) => String(p.employeeId)));
    const notIn = workforce
      .filter((e) => !presentIds.has(String(e.id)))
      .sort((a, b) => String(a.fullName ?? '').localeCompare(String(b.fullName ?? '')));

    const working = present.filter((p) => p.state === 'in').sort((a, b) => time(a.lastIn ?? a.last) - time(b.lastIn ?? b.last));
    const checkedOut = present.filter((p) => p.state === 'out').sort((a, b) => time(b.last) - time(a.last));
    const expected = workforce.length + present.filter((p) => !workforce.some((e) => String(e.id) === String(p.employeeId))).length;
    const rate = expected ? Math.round((present.length / expected) * 100) : 0;

    // Breakdown by company (or by department when a company is selected)
    const groupBy = companyId ? 'department' : 'company';
    const groups = new Map();
    const groupKey = (x) => String(groupBy === 'company' ? companyIdOf(x) : departmentIdOf(x));
    const groupName = (x) => (groupBy === 'company' ? companyNameOf(x) : departmentNameOf(x));
    const ensure = (key, name) => {
      if (!groups.has(key)) groups.set(key, { key, name: name || '—', expected: 0, present: 0, working: 0 });
      const g = groups.get(key);
      if (!g.name || g.name === '—') g.name = name || '—';
      return g;
    };
    workforce.forEach((e) => {
      ensure(groupKey(e), groupName(e)).expected += 1;
    });
    present.forEach((p) => {
      const g = ensure(groupKey(p), groupName(p));
      g.present += 1;
      if (p.state === 'in') g.working += 1;
      if (!workforce.some((e) => String(e.id) === String(p.employeeId))) g.expected += 1;
    });
    const optionName = Object.fromEntries((groupBy === 'company' ? companies.options : departments.options).map((o) => [o.value, o.label]));
    const breakdown = [...groups.values()]
      .map((g) => ({ ...g, name: g.name !== '—' ? g.name : optionName[g.key] || 'Unassigned', rate: g.expected ? Math.round((g.present / g.expected) * 100) : 0 }))
      .sort((a, b) => b.expected - a.expected);

    const faces = records.filter((r) => r.faceSimilarity != null);
    const avgFace = faces.length ? faces.reduce((s, r) => s + r.faceSimilarity, 0) / faces.length : null;

    return {
      records,
      latest: records.slice().reverse(),
      present,
      working,
      checkedOut,
      notIn,
      expected,
      rate,
      breakdown,
      groupBy,
      checkIns: records.filter((r) => r.attendanceType === 'CHECK_IN').length,
      checkOuts: records.filter((r) => r.attendanceType === 'CHECK_OUT').length,
      manual: records.filter((r) => r.attendanceSource === 'HR_MANUAL'),
      noPhoto: records.filter((r) => r.attendanceSource !== 'HR_MANUAL' && r.imageAvailable === false),
      mocked: records.filter((r) => locationOf(r)?.isMocked),
      mockReported: records.some((r) => locationOf(r)?.isMocked != null),
      avgFace,
      lowestFaces: faces.slice().sort((a, b) => a.faceSimilarity - b.faceSimilarity).slice(0, 5),
      earliest: present.slice().sort((a, b) => time(a.firstIn) - time(b.firstIn)).slice(0, 5),
    };
  }, [recordsQ.data, approvedQ.data, companyId, departmentId, companies.options, departments.options]);

  return {
    ...model,
    isToday,
    pending: pendingQ.data ?? [],
    loading: recordsQ.isLoading || approvedQ.isLoading,
    fetching: recordsQ.isFetching || approvedQ.isFetching || pendingQ.isFetching,
    error: recordsQ.error || approvedQ.error,
    companies,
    departments,
    refetch: () => {
      recordsQ.refetch();
      approvedQ.refetch();
      pendingQ.refetch();
    },
  };
}
