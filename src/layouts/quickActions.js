import { Building2, ClipboardPen, MapPinned, MonitorSmartphone, Network, UserPlus } from 'lucide-react';

/**
 * "Quick Add" actions (top bar menu + search palette).
 * `action: 'manual'` opens the manual attendance form in place; `to` navigates — the target page
 * opens its create form when it sees ?new=1.
 */
export const QUICK_ACTIONS = [
  { id: 'manual', label: 'Manual attendance', hint: 'Add a check-in or check-out', icon: ClipboardPen, permission: 'manualAttendance', action: 'manual' },
  { id: 'company', label: 'New company', hint: 'Add a Falcon Group company', icon: Building2, permission: 'organizationWrite', to: '/companies?new=1' },
  { id: 'department', label: 'New department', hint: 'Add a department to a company', icon: Network, permission: 'organizationWrite', to: '/departments?new=1' },
  { id: 'block', label: 'New block', hint: 'Add a site or division with a GPS radius', icon: MapPinned, permission: 'accessWrite', to: '/blocks?new=1' },
  { id: 'device', label: 'New device', hint: 'Add an attendance tablet', icon: MonitorSmartphone, permission: 'accessWrite', to: '/devices?new=1' },
  { id: 'user', label: 'New user', hint: 'Create a dashboard account', icon: UserPlus, permission: 'users', to: '/users?new=1' },
];
