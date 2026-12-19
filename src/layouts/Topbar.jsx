import { Link, useLocation, useNavigate } from 'react-router';
import { Bell, ChevronDown, ClipboardCheck, LogOut, Menu as MenuIcon, Moon, PanelLeftClose, PanelLeftOpen, Plus, Search, Sun, UserRound } from 'lucide-react';
import { useAuth } from '@/shared/auth/AuthContext';
import { can } from '@/shared/auth/roles';
import { useTheme } from '@/shared/theme/ThemeContext';
import { Avatar } from '@/shared/ui/Avatar';
import { Menu, MenuDivider, MenuItem, MenuLabel } from '@/shared/ui/Menu';
import { cn } from '@/shared/utils/cn';
import { formatDate, humanize } from '@/shared/utils/format';
import { useTimeZone } from '@/shared/time/timezone';
import { TimeZonePicker } from './TimeZonePicker';
import { employeeCode, employeeName } from '@/shared/utils/entity';
import { usePendingEmployees } from '@/modules/employees/hooks/useEmployees';
import { findNav } from './navConfig';
import { QUICK_ACTIONS } from './quickActions';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

const iconBtn =
  'relative grid size-10 place-items-center rounded-xl text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:outline-none';

function Notifications() {
  const navigate = useNavigate();
  const { data } = usePendingEmployees();
  const pending = data ?? [];

  return (
    <Menu
      panelClassName="w-80"
      trigger={({ toggle, props }) => (
        <button type="button" onClick={toggle} {...props} className={iconBtn} aria-label={`Notifications${pending.length ? `, ${pending.length} pending approvals` : ''}`}>
          <Bell className="size-[18px]" />
          {pending.length > 0 && <span className="absolute top-2 right-2.5 size-2 rounded-full bg-red-500 ring-2 ring-canvas" aria-hidden="true" />}
        </button>
      )}
    >
      {(close) => (
        <>
          <MenuLabel>Notifications</MenuLabel>
          {pending.length === 0 ? (
            <p className="px-2.5 py-6 text-center text-sm text-ink-muted">You're all caught up.</p>
          ) : (
            <>
              {pending.slice(0, 5).map((e) => (
                <MenuItem
                  key={e.id ?? e.registrationId}
                  icon={ClipboardCheck}
                  hint={`${employeeCode(e) || 'New registration'} · waiting for approval`}
                  onSelect={() => navigate('/approvals')}
                  close={close}
                >
                  {employeeName(e) || 'New employee'}
                </MenuItem>
              ))}
              <MenuDivider />
              <Link to="/approvals" onClick={close} className="block rounded-lg px-2.5 py-2 text-center text-sm font-medium text-brand-700 hover:bg-surface-2 dark:text-brand-300">
                Review {pending.length} pending {pending.length === 1 ? 'approval' : 'approvals'}
              </Link>
            </>
          )}
        </>
      )}
    </Menu>
  );
}

export function Topbar({ onMenu, onSearch, onQuickAction, collapsed, onToggleSidebar }) {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const nav = findNav(pathname);
  const name = user?.fullName || user?.username;
  const actions = QUICK_ACTIONS.filter((a) => can(user, a.permission));
  useTimeZone(); // re-render the date chip when the zone changes

  return (
    <header className="sticky top-0 z-20 flex h-[72px] items-center gap-3 border-b border-line bg-canvas/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <button type="button" onClick={onMenu} className={cn(iconBtn, 'lg:hidden')} aria-label="Open menu">
        <MenuIcon className="size-5" />
      </button>

      {/* Desktop: collapse / expand the sidebar (also Ctrl/⌘ + B) */}
      <button
        type="button"
        onClick={onToggleSidebar}
        className={cn(iconBtn, 'hidden border border-line bg-surface lg:grid')}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        aria-expanded={!collapsed}
        title={`${collapsed ? 'Expand' : 'Collapse'} sidebar (Ctrl/⌘ + B)`}
      >
        {collapsed ? <PanelLeftOpen className="size-[18px]" /> : <PanelLeftClose className="size-[18px]" />}
      </button>

      {/* Where am I */}
      <div className="flex min-w-0 items-center gap-4">
        <div className="min-w-0 leading-tight">
          <p className="truncate text-[15px] font-semibold text-ink">{nav?.item.label ?? 'Falcon Biometrics'}</p>
          <p className="truncate text-xs text-ink-muted">{nav?.group.label ?? 'Attendance'}</p>
        </div>
        <span className="hidden items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 font-mono text-[11px] tracking-wider text-ink-muted xl:inline-flex">
          <span className="size-1.5 rounded-full bg-brand-500" aria-hidden="true" />
          {formatDate(new Date(), 'EEE, dd MMM yyyy')}
        </span>
      </div>

      <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
        {/* Search */}
        <button
          type="button"
          onClick={onSearch}
          className="hidden h-10 w-56 items-center gap-2.5 rounded-xl border border-line bg-surface px-3 text-sm text-ink-faint transition-colors hover:border-brand-500/40 hover:text-ink-muted md:flex xl:w-64"
          aria-label="Search pages and employees"
        >
          <Search className="size-4" aria-hidden="true" />
          <span className="flex-1 truncate text-left whitespace-nowrap">Search workspace</span>
          <kbd className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-ink-faint">{isMac ? '⌘ K' : 'Ctrl K'}</kbd>
        </button>
        <button type="button" onClick={onSearch} className={cn(iconBtn, 'md:hidden')} aria-label="Search">
          <Search className="size-[18px]" />
        </button>

        {/* Quick add */}
        {actions.length > 0 && (
          <Menu
            panelClassName="w-72"
            trigger={({ toggle: open, props }) => (
              <button
                type="button"
                onClick={open}
                {...props}
                className="flex h-10 items-center gap-2 rounded-xl bg-brand-600 px-3 text-sm font-semibold text-white shadow-sm shadow-brand-900/20 transition-colors hover:bg-brand-700 focus-visible:ring-4 focus-visible:ring-brand-500/30 focus-visible:outline-none sm:px-4"
              >
                <Plus className="size-4" aria-hidden="true" />
                <span className="hidden whitespace-nowrap sm:inline">Quick Add</span>
              </button>
            )}
          >
            {(close) => (
              <>
                <MenuLabel>Create</MenuLabel>
                {actions.map((a) => (
                  <MenuItem key={a.id} icon={a.icon} hint={a.hint} close={close} onSelect={() => (a.to ? navigate(a.to) : onQuickAction?.(a.action))}>
                    {a.label}
                  </MenuItem>
                ))}
              </>
            )}
          </Menu>
        )}

        <TimeZonePicker />

        {can(user, 'approvals') && <Notifications />}

        {/* On phones the theme switch lives in the profile menu */}
        <button type="button" onClick={toggle} className={cn(iconBtn, 'max-sm:hidden')} aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
          {theme === 'dark' ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
        </button>

        {/* Profile */}
        <Menu
          panelClassName="w-64"
          trigger={({ toggle: open, props }) => (
            <button type="button" onClick={open} {...props} className="flex items-center gap-2 rounded-xl py-1 pr-1.5 pl-1 transition-colors hover:bg-surface-2" aria-label="Open profile menu">
              <Avatar name={name} className="size-9" />
              <span className="hidden text-sm font-semibold text-ink md:block">{String(name ?? '').split(' ')[0]}</span>
              <ChevronDown className="hidden size-4 text-ink-faint md:block" aria-hidden="true" />
            </button>
          )}
        >
          {(close) => (
            <>
              <div className="flex items-center gap-3 px-2.5 py-2">
                <Avatar name={name} className="size-10" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{name}</p>
                  <p className="truncate font-mono text-[11px] text-ink-faint">
                    {humanize(user?.role ?? '')}
                    {user?.username ? ` · ${user.username}` : ''}
                  </p>
                </div>
              </div>
              <MenuDivider />
              {can(user, 'myAttendance') && (
                <MenuItem icon={UserRound} close={close} onSelect={() => navigate('/my-attendance')}>
                  My attendance
                </MenuItem>
              )}
              <MenuItem icon={theme === 'dark' ? Sun : Moon} close={close} onSelect={toggle}>
                {theme === 'dark' ? 'Light theme' : 'Dark theme'}
              </MenuItem>
              <MenuItem icon={LogOut} close={close} onSelect={logout} danger>
                Sign out
              </MenuItem>
            </>
          )}
        </Menu>
      </div>
    </header>
  );
}
