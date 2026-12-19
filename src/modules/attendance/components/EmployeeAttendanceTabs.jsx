import { useState } from 'react';
import { usePersistentState } from '@/shared/hooks/usePersistentState';
import { useQueryClient } from '@tanstack/react-query';
import { Card, CardBody } from '@/shared/ui/Card';
import { Tabs } from '@/shared/ui/Tabs';
import { DateNavigator, MonthNavigator } from '@/shared/forms/DateNavigator';
import { DataTable, Pagination } from '@/shared/tables/DataTable';
import { currentMonthISO, todayISO } from '@/shared/utils/format';
import { fetchAllPages } from '@/shared/api/apiUtils';
import { ExportButtons } from '@/shared/export/ExportButtons';
import { attendanceKeys, useAttendanceHistory } from '../hooks/useAttendance';
import { attendanceApi } from '../api/attendanceApi';
import { normalizeAttendance } from '../utils/normalizeAttendance';
import { dailyReport, employeeInfo, monthlyReport } from '../utils/reports';
import { DailySummaryPanel } from './DailySummaryPanel';
import { MonthlySummaryPanel } from './MonthlySummaryPanel';
import { AttendanceDetailDrawer } from './AttendanceDetailDrawer';
import { faceMatchColumn, locationColumn, photoColumn, sourceColumn, statusColumn, timeColumn, typeColumn } from './attendanceColumns';

const TABS = [
  { value: 'daily', label: 'Daily summary' },
  { value: 'monthly', label: 'Monthly summary' },
  { value: 'history', label: 'History' },
];

function HistoryTable({ employeeId, canCancel, onCancelRecord }) {
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState(null);
  const { data, isLoading, error, refetch } = useAttendanceHistory(employeeId, page);

  return (
    <>
      <DataTable
        columns={[photoColumn, timeColumn, typeColumn, sourceColumn, faceMatchColumn, locationColumn, statusColumn].map((c) => ({ ...c, sortable: false }))}
        rows={data?.items ?? []}
        loading={isLoading}
        error={error}
        onRetry={refetch}
        onRowClick={setSelected}
        highlightKey={selected?.id}
      />
      <Pagination page={data?.page ?? page} totalPages={data?.totalPages} total={data?.total} size={data?.size ?? 10} onChange={setPage} />
      <AttendanceDetailDrawer
        record={selected}
        onClose={() => setSelected(null)}
        canCancel={canCancel}
        onCancelRecord={(r) => {
          setSelected(null);
          onCancelRecord?.(r);
        }}
      />
    </>
  );
}

/**
 * Daily / monthly / history views shared by the employee detail page and "My attendance".
 * dayHref(date) → link to the full day page (omit where the viewer can't open it).
 * `employee` (optional) adds code / company / department to exports and lets the daily export include punches.
 */
export function EmployeeAttendanceTabs({ employeeId, canCancel = false, onCancelRecord, dayHref, name, employee }) {
  const qc = useQueryClient();
  // Kept per employee while you move around the app
  const [tab, setTab] = usePersistentState(`employee.${employeeId}.tab`, 'daily');
  const [date, setDate] = usePersistentState(`employee.${employeeId}.date`, todayISO);
  const [month, setMonth] = usePersistentState(`employee.${employeeId}.month`, currentMonthISO);
  const info = employeeInfo(employee, name);

  // Reuses the cached summary the tab is already showing (fetchQuery only hits the API when it's stale)
  const buildReport = async () => {
    if (tab === 'monthly') {
      const data = await qc.fetchQuery({
        queryKey: attendanceKeys.monthly(employeeId, month),
        queryFn: () => attendanceApi.monthlySummary(employeeId, month),
        staleTime: 30_000,
      });
      return monthlyReport(data, month, info);
    }
    const summary = await qc.fetchQuery({
      queryKey: attendanceKeys.daily(employeeId, date),
      queryFn: () => attendanceApi.dailySummary(employeeId, date),
      staleTime: 30_000,
    });
    // Individual punches (location, face match, reason) — needs the employee code and records access
    let punches = [];
    if (info.code) {
      try {
        const items = await fetchAllPages((p) =>
          attendanceApi.records({ keyword: info.code, fromDate: date, toDate: date, sortBy: 'attendanceTime', sortDirection: 'ASC', ...p }),
        );
        punches = items.map(normalizeAttendance).filter((r) => String(r.employeeId) === String(employeeId));
      } catch {
        punches = []; // summary-only export
      }
    }
    return dailyReport(summary, punches, date, info);
  };

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
        <Tabs tabs={TABS} value={tab} onChange={setTab} />
        {tab !== 'history' && (
          <div className="flex flex-wrap items-center gap-2">
            {tab === 'daily' ? <DateNavigator date={date} onChange={setDate} /> : <MonthNavigator month={month} onChange={setMonth} />}
            <ExportButtons getReport={buildReport} />
          </div>
        )}
      </div>
      {tab === 'history' ? (
        <HistoryTable employeeId={employeeId} canCancel={canCancel} onCancelRecord={onCancelRecord} />
      ) : (
        <CardBody>
          {tab === 'daily' ? (
            <DailySummaryPanel employeeId={employeeId} date={date} dayHref={dayHref?.(date)} name={name} />
          ) : (
            <MonthlySummaryPanel
              employeeId={employeeId}
              month={month}
              onOpenDay={(d) => {
                setDate(d);
                setTab('daily');
              }}
            />
          )}
        </CardBody>
      )}
    </Card>
  );
}
