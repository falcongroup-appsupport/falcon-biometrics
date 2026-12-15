import {
  Building2,
  CalendarCheck,
  ClipboardCheck,
  LayoutDashboard,
  Network,
  ShieldCheck,
  Stethoscope,
  UserRound,
  Users,
} from 'lucide-react';

/** Sidebar navigation. `permission` keys map to ACCESS in shared/auth/roles.js */
export const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [{ to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard' }],
  },
  {
    label: 'Attendance',
    items: [
      { to: '/attendance', label: 'Attendance records', icon: CalendarCheck, permission: 'attendance' },
      { to: '/my-attendance', label: 'My attendance', icon: UserRound, permission: 'myAttendance' },
    ],
  },
  {
    label: 'People',
    items: [
      { to: '/employees', label: 'Employees', icon: Users, permission: 'employees' },
      { to: '/approvals', label: 'Approvals', icon: ClipboardCheck, permission: 'approvals', badge: 'pending' },
    ],
  },
  {
    label: 'Organization',
    items: [
      { to: '/companies', label: 'Companies', icon: Building2, permission: 'organization' },
      { to: '/departments', label: 'Departments', icon: Network, permission: 'organization' },
    ],
  },
  {
    label: 'Administration',
    items: [
      { to: '/users', label: 'Users', icon: ShieldCheck, permission: 'users' },
      { to: '/system/api-check', label: 'API check', icon: Stethoscope, permission: 'system' },
    ],
  },
];
