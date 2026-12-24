import { todayISO, currentMonthISO } from '@/shared/utils/format';

/**
 * Every endpoint in the Falcon Biometrics API spec, grouped by section.
 *
 * kind:
 *  - 'read'   → safe GET, run by the API check page
 *  - 'write'  → changes data; never run automatically, listed with where the UI uses it
 *  - 'mobile' → called by the mobile app (needs face embeddings); not used by the dashboard
 *
 * path may be a function of the context resolved from earlier responses
 * (first company / department / employee / record), so checks use real IDs.
 *
 * expect: fields the dashboard reads from the first item / object; missing ones are flagged.
 * isNew:  added with the access-control API update (blocks, devices, permissions, GPS, suspensions, tracking).
 * html:   the endpoint returns an HTML page instead of JSON.
 */

const EMPLOYEE_FIELDS = ['id', 'employeeCode', 'fullName', 'registrationStatus'];
const COMPANY_FIELDS = ['id', 'companyCode', 'companyName'];
const DEPARTMENT_FIELDS = ['id', 'departmentName', 'companyId'];
const RECORD_FIELDS = ['id', 'employeeId', 'employeeCode', 'employeeName', 'attendanceType', 'attendanceSource', 'recordStatus', 'attendanceTime', 'imageAvailable'];
// firstCheckIn / lastCheckOut may be absent on a day with no attendance, so they aren't required
const DAILY_FIELDS = ['totalWorkingSeconds', 'totalBreakSeconds', 'totalElapsedSeconds', 'totalCheckIns', 'totalCheckOuts', 'timeline'];

const id = (key) => (ctx) => ctx[key] ?? 1;
const monthStart = () => `${currentMonthISO()}-01`;
const ACCESS = '/api/attendance/access';
const BLOCK_FIELDS = ['id', 'code', 'name', 'latitude', 'longitude', 'radiusM', 'active'];
const DEVICE_FIELDS = ['id', 'code', 'name', 'locationId', 'active'];

export const API_CHECKS = [
  // 1 · Auth
  { section: '1 · Authentication', name: 'Logged-in user', method: 'GET', path: '/api/auth/me', kind: 'read', expect: ['id', 'username', 'fullName', 'role'], usedIn: 'Session restore, top bar, role access' },
  { section: '1 · Authentication', name: 'Server & database health', method: 'GET', path: '/api/health', kind: 'read', usedIn: 'Top bar status dot' },
  { section: '1 · Authentication', name: 'Login', method: 'POST', path: '/api/auth/login', kind: 'write', usedIn: 'Login page' },

  // 2 · Users
  { section: '2 · Users', name: 'All users', method: 'GET', path: '/api/users', kind: 'read', expect: ['id', 'username', 'fullName', 'role'], usedIn: 'Users page' },
  { section: '2 · Users', name: 'Create HR / employee user', method: 'POST', path: '/api/users', kind: 'write', usedIn: 'Users → New user' },

  // 3 · Companies
  { section: '3 · Companies', name: 'All companies', method: 'GET', path: '/api/companies', kind: 'read', expect: COMPANY_FIELDS, captures: { companyId: 'id' }, usedIn: 'Companies page, company filters' },
  { section: '3 · Companies', name: 'Active companies', method: 'GET', path: '/api/companies/active', kind: 'read', expect: COMPANY_FIELDS, usedIn: 'Approve employee, new department' },
  { section: '3 · Companies', name: 'Company by ID', method: 'GET', path: (c) => `/api/companies/${id('companyId')(c)}`, kind: 'read', expect: COMPANY_FIELDS, usedIn: 'Edit company form' },
  { section: '3 · Companies', name: 'Search companies', method: 'GET', path: '/api/companies/search', params: { keyword: 'Falcon' }, kind: 'read', usedIn: 'Companies search' },
  { section: '3 · Companies', name: 'Create / update / activate / deactivate', method: 'POST · PUT · PATCH', path: '/api/companies…', kind: 'write', usedIn: 'Companies page actions' },

  // 4 · Departments
  { section: '4 · Departments', name: 'All departments', method: 'GET', path: '/api/departments', kind: 'read', expect: DEPARTMENT_FIELDS, captures: { departmentId: 'id' }, usedIn: 'Departments page, filters' },
  { section: '4 · Departments', name: 'Active departments', method: 'GET', path: '/api/departments/active', kind: 'read', expect: DEPARTMENT_FIELDS, usedIn: 'Assignment pickers' },
  { section: '4 · Departments', name: 'Department by ID', method: 'GET', path: (c) => `/api/departments/${id('departmentId')(c)}`, kind: 'read', expect: DEPARTMENT_FIELDS, usedIn: 'Edit department form' },
  { section: '4 · Departments', name: 'Departments by company', method: 'GET', path: (c) => `/api/companies/${id('companyId')(c)}/departments`, kind: 'read', expect: DEPARTMENT_FIELDS, usedIn: 'Department dropdown after picking a company' },
  { section: '4 · Departments', name: 'Search departments', method: 'GET', path: '/api/departments/search', params: { keyword: 'IT' }, kind: 'read', usedIn: 'Departments search' },
  { section: '4 · Departments', name: 'Create / update / activate / deactivate', method: 'POST · PUT · PATCH', path: '/api/departments…', kind: 'write', usedIn: 'Departments page actions' },

  // 5 · Employees
  { section: '5 · Employees', name: 'All employees', method: 'GET', path: '/api/employees', params: { page: 0, size: 10 }, kind: 'read', expect: EMPLOYEE_FIELDS, captures: { employeeId: 'id', employeeCode: 'employeeCode', registrationId: 'registrationId' }, usedIn: 'Employees page (All tab)' },
  { section: '5 · Employees', name: 'Approved employees', method: 'GET', path: '/api/employees/approved', kind: 'read', expect: EMPLOYEE_FIELDS, captures: { employeeId: 'id', employeeCode: 'employeeCode', registrationId: 'registrationId' }, usedIn: 'Employee pickers' },
  { section: '5 · Employees', name: 'Employee by ID', method: 'GET', path: (c) => `/api/employees/${id('employeeId')(c)}`, kind: 'read', expect: [...EMPLOYEE_FIELDS, 'companyId', 'departmentId', 'designation', 'attendanceEnabled'], usedIn: 'Employee page' },
  { section: '5 · Employees', name: 'Employee by code', method: 'GET', path: (c) => `/api/employees/code/${encodeURIComponent(c.employeeCode ?? 'FAL-EMP-1')}`, kind: 'read', expect: EMPLOYEE_FIELDS, usedIn: 'Employee search (exact code)' },
  { section: '5 · Employees', name: 'Pending employees', method: 'GET', path: '/api/employees/pending', kind: 'read', usedIn: 'Approvals page, sidebar badge' },
  { section: '5 · Employees', name: 'Status · PENDING_APPROVAL', method: 'GET', path: '/api/employees/status', params: { status: 'PENDING_APPROVAL' }, kind: 'read', usedIn: 'Employees → Pending tab' },
  { section: '5 · Employees', name: 'Status · APPROVED', method: 'GET', path: '/api/employees/status', params: { status: 'APPROVED' }, kind: 'read', usedIn: 'Employees → Approved tab' },
  { section: '5 · Employees', name: 'Status · REJECTED', method: 'GET', path: '/api/employees/status', params: { status: 'REJECTED' }, kind: 'read', usedIn: 'Employees → Rejected tab' },
  { section: '5 · Employees', name: 'Status · INACTIVE', method: 'GET', path: '/api/employees/status', params: { status: 'INACTIVE' }, kind: 'read', usedIn: 'Employees → Inactive tab' },
  { section: '5 · Employees', name: 'Employees by company', method: 'GET', path: (c) => `/api/employees/company/${id('companyId')(c)}`, kind: 'read', usedIn: 'Employees company filter' },
  { section: '5 · Employees', name: 'Employees by department', method: 'GET', path: (c) => `/api/employees/department/${id('departmentId')(c)}`, kind: 'read', usedIn: 'Employees department filter' },
  { section: '5 · Employees', name: 'Search by name', method: 'GET', path: '/api/employees/search', params: { keyword: 'a' }, kind: 'read', usedIn: 'Employees search' },
  { section: '5 · Employees', name: 'Search by code', method: 'GET', path: '/api/employees/search', params: (c) => ({ keyword: c.employeeCode ?? 'FAL-EMP' }), kind: 'read', usedIn: 'Employees search' },
  { section: '5 · Employees', name: 'Employee by registration ID', method: 'GET', path: (c) => `/api/employees/registration/${c.registrationId ?? '00000000-0000-0000-0000-000000000000'}`, kind: 'read', skipIf: (c) => !c.registrationId && 'No registrationId on employees', usedIn: 'Employee search (paste registration ID)' },

  // 6 · Registration (mobile)
  { section: '6 · Registration', name: 'Register employee information', method: 'POST', path: '/api/employees/register', kind: 'mobile' },
  { section: '6 · Registration', name: 'Combined employee + biometric registration', method: 'POST', path: '/api/registrations/employee', kind: 'mobile' },

  // 7 · Approval
  { section: '7 · HR approval', name: 'Approval details', method: 'GET', path: (c) => `/api/employees/${id('employeeId')(c)}/approval-details`, kind: 'read', usedIn: 'Employee page → Approval details' },
  { section: '7 · HR approval', name: 'Approve / reject employee', method: 'PATCH', path: '/api/employees/{id}/approve · /reject', kind: 'write', usedIn: 'Approvals page, employee page' },
  { section: '7 · HR approval', name: 'Approve with staff ID, block & shift', method: 'PATCH', path: '/api/employees/{id}/approve  (+ employeeId, divisionId, shiftType)', kind: 'write', isNew: true, usedIn: 'Approve dialog — new fields' },

  // 8 · Biometrics
  { section: '8 · Biometrics', name: 'Biometric status', method: 'GET', path: (c) => `/api/biometrics/employees/${id('employeeId')(c)}/status`, kind: 'read', expect: ['totalTemplates', 'embeddingDimension', 'modelVersion', 'registeredPoses', 'biometricCompleted', 'attendanceEnabled'], usedIn: 'Employee page, approve dialog' },
  { section: '8 · Biometrics', name: 'Reset biometrics', method: 'POST', path: '/api/biometrics/employees/{id}/reset', kind: 'write', usedIn: 'Employee page → Reset templates' },
  { section: '8 · Biometrics', name: 'Register biometrics', method: 'POST', path: '/api/biometrics/employees/{id}/register', kind: 'mobile' },
  { section: '8 · Biometrics', name: 'Recognize employee', method: 'POST', path: '/api/biometrics/recognize', kind: 'mobile' },

  // 9 · Attendance capture (mobile)
  { section: '9 · Attendance capture', name: 'Check-in / check-out', method: 'POST', path: '/api/attendance/record', kind: 'mobile' },
  { section: '9 · Attendance capture', name: 'Check-in / check-out with photo (multipart)', method: 'POST', path: '/api/attendance/record  (request + image + imageCapturedAt)', kind: 'mobile', isNew: true },

  // 10 · Records
  { section: '10 · Attendance records', name: 'Records (paged)', method: 'GET', path: '/api/attendance/records', params: { page: 0, size: 5, sortBy: 'attendanceTime', sortDirection: 'DESC' }, kind: 'read', expect: RECORD_FIELDS, captures: { recordId: 'id' }, usedIn: 'Attendance records page, dashboard' },
  { section: '10 · Attendance records', name: 'Record by ID', method: 'GET', path: (c) => `/api/attendance/records/${id('recordId')(c)}`, kind: 'read', expect: RECORD_FIELDS, usedIn: 'Record detail panel, ?record= links' },
  { section: '10 · Attendance records', name: 'Capture photo status', method: 'GET', path: (c) => `/api/attendance/records/${id('recordId')(c)}/image/status`, kind: 'read', usedIn: 'Capture photo (when a record has no imageAvailable flag)' },
  { section: '10 · Attendance records', name: 'Capture photo (JPEG)', method: 'GET', path: (c) => `/api/attendance/records/${id('recordId')(c)}/image`, kind: 'read', binary: true, usedIn: 'Record panel, records table, day page, dashboard activity' },
  { section: '10 · Attendance records', name: 'Filter · company + department', method: 'GET', path: '/api/attendance/records', params: (c) => ({ companyId: id('companyId')(c), departmentId: id('departmentId')(c), size: 5 }), kind: 'read', usedIn: 'Records filters' },
  { section: '10 · Attendance records', name: 'Filter · today', method: 'GET', path: '/api/attendance/records', params: () => ({ fromDate: todayISO(), toDate: todayISO(), size: 5 }), kind: 'read', usedIn: 'Records default view, dashboard' },
  { section: '10 · Attendance records', name: 'Filter · type, source, status', method: 'GET', path: '/api/attendance/records', params: { attendanceType: 'CHECK_IN', attendanceSource: 'MOBILE_FACE', recordStatus: 'VALID', size: 5 }, kind: 'read', usedIn: 'Records filters & tabs' },
  { section: '10 · Attendance records', name: 'Search by employee code', method: 'GET', path: '/api/attendance/records', params: (c) => ({ keyword: c.employeeCode ?? 'FAL-EMP', size: 5 }), kind: 'read', usedIn: 'Records search, full day page' },
  { section: '10 · Attendance records', name: 'Filter · employee ID', method: 'GET', path: '/api/attendance/records', params: (c) => ({ employeeId: id('employeeId')(c), size: 5 }), kind: 'read', isNew: true, expect: RECORD_FIELDS, usedIn: 'Employee history, reports (exact employee instead of keyword search)' },
  { section: '10 · Attendance records', name: 'Max page size (100)', method: 'GET', path: '/api/attendance/records', params: { page: 0, size: 100 }, kind: 'read', usedIn: 'Dashboard & day page load all pages at 100 per request' },

  // 11 · History & summaries
  { section: '11 · Employee attendance', name: 'Attendance history', method: 'GET', path: (c) => `/api/attendance/employees/${id('employeeId')(c)}/history`, params: { page: 0, size: 5 }, kind: 'read', expect: RECORD_FIELDS, usedIn: 'Employee page → History' },
  { section: '11 · Employee attendance', name: 'Daily summary', method: 'GET', path: (c) => `/api/attendance/employees/${id('employeeId')(c)}/daily-summary`, params: () => ({ date: todayISO() }), kind: 'read', expect: DAILY_FIELDS, usedIn: 'Daily summary tab, full day page' },
  { section: '11 · Employee attendance', name: 'Monthly summary', method: 'GET', path: (c) => `/api/attendance/employees/${id('employeeId')(c)}/monthly-summary`, params: () => ({ month: currentMonthISO() }), kind: 'read', usedIn: 'Monthly summary tab' },

  // 12 · Dashboard
  { section: '12 · Dashboard', name: 'All companies', method: 'GET', path: '/api/attendance/dashboard', params: () => ({ date: todayISO() }), kind: 'read', usedIn: 'Dashboard tiles' },
  { section: '12 · Dashboard', name: 'Company + department', method: 'GET', path: '/api/attendance/dashboard', params: (c) => ({ date: todayISO(), companyId: id('companyId')(c), departmentId: id('departmentId')(c) }), kind: 'read', usedIn: 'Dashboard filters' },

  // 13 · Manual attendance
  { section: '13 · Manual attendance', name: 'Manual check-in / check-out', method: 'POST', path: '/api/attendance/manual', kind: 'write', usedIn: 'Records → Manual entry, employee & day pages' },
  { section: '13 · Manual attendance', name: 'Edit record time', method: 'PATCH', path: '/api/attendance/records/{id}/time', kind: 'write', usedIn: 'Records table, record panel, Missed check-out → Move check-out' },
  { section: '13 · Manual attendance', name: 'Cancel record', method: 'PATCH', path: '/api/attendance/records/{id}/cancel', kind: 'write', usedIn: 'Record detail panel, records table' },

  // 14 · Blocks / divisions (new)
  { section: '14 · Blocks', name: 'All blocks', method: 'GET', path: `${ACCESS}/locations`, kind: 'read', isNew: true, expect: BLOCK_FIELDS, captures: { locationId: 'id' }, usedIn: 'Blocks page, block pickers' },
  { section: '14 · Blocks', name: 'Create / update / disable block', method: 'POST · PUT', path: `${ACCESS}/locations[/{id}]`, kind: 'write', isNew: true, usedIn: 'Blocks page' },
  { section: '14 · Blocks', name: 'Assign many employees to a block', method: 'POST', path: `${ACCESS}/locations/{id}/employees`, kind: 'write', isNew: true, usedIn: 'Blocks page → Assign employees' },

  // 15 · Employee access (new)
  { section: '15 · Employee access', name: 'Employee permissions', method: 'GET', path: (c) => `${ACCESS}/employees/${id('employeeId')(c)}`, kind: 'read', isNew: true, usedIn: 'Employee page → Access' },
  { section: '15 · Employee access', name: 'Replace blocks, devices & tracking', method: 'PUT', path: `${ACCESS}/employees/{id}`, kind: 'write', isNew: true, usedIn: 'Employee page → Access' },
  { section: '15 · Employee access', name: 'Attendance profile (staff ID, block, shift)', method: 'PATCH', path: `${ACCESS}/employees/{id}/profile`, kind: 'write', isNew: true, usedIn: 'Employee page → Access' },

  // 16 · Individual GPS locations (new)
  { section: '16 · Individual GPS', name: 'Employee GPS locations', method: 'GET', path: (c) => `${ACCESS}/employees/${id('employeeId')(c)}/direct-locations`, kind: 'read', isNew: true, usedIn: 'Employee page → Access' },
  { section: '16 · Individual GPS', name: 'Create / update / disable location', method: 'POST · PUT · DELETE', path: `${ACCESS}/employees/{id}/direct-locations[/{id}]`, kind: 'write', isNew: true, usedIn: 'Employee page → Access' },

  // 17 · Devices (new)
  { section: '17 · Devices', name: 'All devices', method: 'GET', path: `${ACCESS}/devices`, kind: 'read', isNew: true, expect: DEVICE_FIELDS, captures: { deviceId: 'id' }, usedIn: 'Devices page, device pickers' },
  { section: '17 · Devices', name: 'Create / update / disable device', method: 'POST · PUT', path: `${ACCESS}/devices[/{id}]`, kind: 'write', isNew: true, usedIn: 'Devices page' },
  { section: '17 · Devices', name: 'Generate activation code', method: 'POST', path: `${ACCESS}/devices/{id}/activation`, kind: 'write', isNew: true, usedIn: 'Devices page → Pair tablet (10 min, single use)' },
  { section: '17 · Devices', name: 'Pair device', method: 'POST', path: `${ACCESS}/pair`, kind: 'mobile', isNew: true },
  { section: '17 · Devices', name: 'Registered device details', method: 'POST', path: `${ACCESS}/devices/me`, kind: 'mobile', isNew: true },

  // 18 · Vacation / suspension (new)
  { section: '18 · Suspensions', name: 'Suspension report · all', method: 'GET', path: `${ACCESS}/suspensions/report`, params: () => ({ from: monthStart(), to: todayISO() }), kind: 'read', isNew: true, usedIn: 'Suspensions page, Reports' },
  { section: '18 · Suspensions', name: 'Suspension report · one employee', method: 'GET', path: `${ACCESS}/suspensions/report`, params: (c) => ({ employeeId: id('employeeId')(c), from: monthStart(), to: todayISO() }), kind: 'read', isNew: true, usedIn: 'Employee page → Vacations' },
  { section: '18 · Suspensions', name: 'Employee suspension history', method: 'GET', path: (c) => `${ACCESS}/employees/${id('employeeId')(c)}/suspensions`, params: () => ({ from: monthStart(), to: todayISO() }), kind: 'read', isNew: true, usedIn: 'Employee page → Vacations' },
  { section: '18 · Suspensions', name: 'Printable report (HTML)', method: 'GET', path: `${ACCESS}/suspensions/print`, params: () => ({ from: monthStart(), to: todayISO() }), kind: 'read', html: true, isNew: true, usedIn: 'Suspensions page → Print' },
  { section: '18 · Suspensions', name: 'Suspend / resume attendance', method: 'POST · PATCH', path: `${ACCESS}/employees/{id}/suspensions[/{id}/resume]`, kind: 'write', isNew: true, usedIn: 'Employee page → Vacations' },

  // 19 · Location tracking (new)
  { section: '19 · Tracking', name: 'Latest employee locations', method: 'GET', path: `${ACCESS}/tracking/latest`, kind: 'read', isNew: true, usedIn: 'Live map' },
  {
    section: '19 · Tracking',
    name: 'Employee location history',
    method: 'GET',
    path: (c) => `${ACCESS}/tracking/employees/${id('employeeId')(c)}/history`,
    params: () => ({ from: `${todayISO()}T00:00:00Z`, to: `${todayISO()}T23:59:59Z` }),
    kind: 'read',
    isNew: true,
    usedIn: 'Live map → employee trail',
  },
  { section: '19 · Tracking', name: 'Current tracking session', method: 'GET', path: `${ACCESS}/tracking/me`, kind: 'mobile', isNew: true },
  { section: '19 · Tracking', name: 'Submit GPS point', method: 'POST', path: `${ACCESS}/tracking/sessions/{id}/points`, kind: 'mobile', isNew: true },
];
