import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate } from 'react-router';
import { AppLayout } from '@/layouts/AppLayout';
import { HomeRedirect, ProtectedRoute, PublicOnlyRoute, RequirePermission } from '@/shared/auth/RouteGuards';
import { FullPageLoader } from '@/shared/ui/Spinner';

const LoginPage = lazy(() => import('@/modules/auth/pages/LoginPage'));
const DashboardPage = lazy(() => import('@/modules/dashboard/pages/DashboardPage'));
const AttendanceRecordsPage = lazy(() => import('@/modules/attendance/pages/AttendanceRecordsPage'));
const EmployeesPage = lazy(() => import('@/modules/employees/pages/EmployeesPage'));
const EmployeeDetailPage = lazy(() => import('@/modules/employees/pages/EmployeeDetailPage'));
const EmployeeDayPage = lazy(() => import('@/modules/attendance/pages/EmployeeDayPage'));
const ApprovalsPage = lazy(() => import('@/modules/employees/pages/ApprovalsPage'));
const CompaniesPage = lazy(() => import('@/modules/organization/pages/CompaniesPage'));
const DepartmentsPage = lazy(() => import('@/modules/organization/pages/DepartmentsPage'));
const UsersPage = lazy(() => import('@/modules/users/pages/UsersPage'));
const MyAttendancePage = lazy(() => import('@/modules/self/pages/MyAttendancePage'));
const ApiCheckPage = lazy(() => import('@/modules/system/pages/ApiCheckPage'));
const ReportsPage = lazy(() => import('@/modules/reports/pages/ReportsPage'));
const BlocksPage = lazy(() => import('@/modules/access/pages/BlocksPage'));
const DevicesPage = lazy(() => import('@/modules/access/pages/DevicesPage'));

const withSuspense = (el) => <Suspense fallback={<FullPageLoader />}>{el}</Suspense>;

const guarded = (permission, path, element) => ({
  element: <RequirePermission permission={permission} />,
  children: [{ path, element: withSuspense(element) }],
});

export const router = createBrowserRouter([
  {
    element: <PublicOnlyRoute />,
    children: [{ path: '/login', element: withSuspense(<LoginPage />) }],
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <HomeRedirect /> },
          guarded('dashboard', '/dashboard', <DashboardPage />),
          guarded('attendance', '/attendance', <AttendanceRecordsPage />),
          guarded('reports', '/reports', <ReportsPage />),
          guarded('access', '/blocks', <BlocksPage />),
          guarded('access', '/devices', <DevicesPage />),
          guarded('employees', '/employees', <EmployeesPage />),
          guarded('employees', '/employees/:id', <EmployeeDetailPage />),
          guarded('employees', '/employees/:id/day', <EmployeeDayPage />),
          guarded('approvals', '/approvals', <ApprovalsPage />),
          guarded('organization', '/companies', <CompaniesPage />),
          guarded('organization', '/departments', <DepartmentsPage />),
          guarded('users', '/users', <UsersPage />),
          guarded('myAttendance', '/my-attendance', <MyAttendancePage />),
          guarded('system', '/system/api-check', <ApiCheckPage />),
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);
