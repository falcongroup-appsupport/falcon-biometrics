import {
  Building2,
  CalendarCheck,
  FileBarChart,
  MapPinned,
  MonitorSmartphone,
  ClipboardCheck,
  LayoutDashboard,
  Network,
  ShieldCheck,
  Stethoscope,
  UserRound,
  Users,
} from 'lucide-react';

/**
 * Sidebar navigation (collapsible groups). `permission` keys map to ACCESS in shared/auth/roles.js.
 * `description` feeds the search palette; `badge: 'pending'` shows the pending-approvals count.
 * Items the role can't open are still listed (with a lock) unless `hideWhenLocked`.
 */
export const NAV_GROUPS = [
  {
    label: 'Main',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard', description: 'Today at a glance' },
    ],
  },
  {
    label: 'Attendance',
    items: [
      { to: '/attendance', label: 'Attendance Records', icon: CalendarCheck, permission: 'attendance', description: 'Check-ins, check-outs and missed check-outs' },
      { to: '/my-attendance', label: 'My Attendance', icon: UserRound, permission: 'myAttendance', description: 'Your hours and history', hideWhenLocked: true },
    ],
  },
  {
    label: 'Reports',
    items: [
      { to: '/reports', label: 'Reports', icon: FileBarChart, permission: 'reports', description: 'Daily, monthly and custom reports — Excel and PDF' },
    ],
  },
  {
    label: 'People',
    items: [
      { to: '/employees', label: 'Employees', icon: Users, permission: 'employees', description: 'Profiles, Face ID and attendance' },
      { to: '/approvals', label: 'Approvals', icon: ClipboardCheck, permission: 'approvals', badge: 'pending', description: 'Registrations waiting for review' },
    ],
  },
  {
    label: 'Organization',
    items: [
      { to: '/companies', label: 'Companies', icon: Building2, permission: 'organization', description: 'Falcon Group companies' },
      { to: '/departments', label: 'Departments', icon: Network, permission: 'organization', description: 'Departments per company' },
      { to: '/blocks', label: 'Blocks', icon: MapPinned, permission: 'access', description: 'Sites and divisions with a GPS radius' },
      { to: '/devices', label: 'Devices', icon: MonitorSmartphone, permission: 'access', description: 'Attendance tablets and pairing codes' },
    ],
  },
  {
    label: 'Administration',
    items: [
      { to: '/users', label: 'Users', icon: ShieldCheck, permission: 'users', description: 'Dashboard accounts and roles' },
      { to: '/system/api-check', label: 'API Check', icon: Stethoscope, permission: 'system', description: 'Test every backend endpoint' },
    ],
  },
];

/** The nav item (and its group) for a path — longest matching prefix wins, so /employees/12 → Employees */
export function findNav(pathname) {
  let best = null;
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      if (pathname === item.to || pathname.startsWith(`${item.to}/`)) {
        if (!best || item.to.length > best.item.to.length) best = { group, item };
      }
    }
  }
  return best;
}
