import { useState } from 'react';
import { Card, CardBody } from '@/shared/ui/Card';
import { Tabs } from '@/shared/ui/Tabs';
import { Input } from '@/shared/forms/Fields';
import { DataTable, Pagination } from '@/shared/tables/DataTable';
import { currentMonthISO, todayISO } from '@/shared/utils/format';
import { useAttendanceHistory } from '../hooks/useAttendance';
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
 */
export function EmployeeAttendanceTabs({ employeeId, canCancel = false, onCancelRecord, dayHref, name }) {
  const [tab, setTab] = useState('daily');
  const [date, setDate] = useState(todayISO);
  const [month, setMonth] = useState(currentMonthISO);

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
        <Tabs tabs={TABS} value={tab} onChange={setTab} />
        {tab === 'daily' && (
          <Input type="date" aria-label="Date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value || todayISO())} wrapperClassName="w-44" />
        )}
        {tab === 'monthly' && (
          <Input type="month" aria-label="Month" value={month} max={currentMonthISO()} onChange={(e) => setMonth(e.target.value || currentMonthISO())} wrapperClassName="w-44" />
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
