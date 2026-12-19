import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronsUpDown, LogOut, Moon, ScanFace, Sun, UserRound, X } from 'lucide-react';
import { NAV_GROUPS } from './navConfig';
import { useAuth } from '@/shared/auth/AuthContext';
import { can } from '@/shared/auth/roles';
import { useTheme } from '@/shared/theme/ThemeContext';
import { Avatar } from '@/shared/ui/Avatar';
import { Menu, MenuDivider, MenuItem } from '@/shared/ui/Menu';
import { cn } from '@/shared/utils/cn';
import { formatDate, humanize } from '@/shared/utils/format';
import { offsetLabel, timeZoneInfo, useTimeZone } from '@/shared/time/timezone';
import { authApi } from '@/modules/auth/api/authApi';
import { usePendingEmployees } from '@/modules/employees/hooks/useEmployees';

const GROUPS_KEY = 'fb-nav-closed-groups';
const readClosed = () => {
  try {
    return new Set(JSON.parse(localStorage.getItem(GROUPS_KEY) ?? '[]'));
  } catch {
    return new Set();
  }
};

function PendingBadge({ collapsed }) {
  const { data } = usePendingEmployees();
  const count = data?.length ?? 0;
  if (!count) return null;
  return collapsed ? (
    <span className="tabular absolute -top-1.5 -right-2 grid min-w-4 place-items-center rounded-full bg-lime-signal px-1 font-mono text-[9px] leading-4 font-bold text-sidebar ring-2 ring-sidebar">
      {count}
    </span>
  ) : (
    <span className="tabular ml-auto rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-white/80">{count}</span>
  );
}

/** "● API online · 09:42:18" — GET /api/health every minute + a live clock */
function StatusStrip({ collapsed }) {
  const { isSuccess, isError, isPending } = useQuery({ queryKey: ['health'], queryFn: authApi.health, refetchInterval: 60_000, retry: false });
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const tz = useTimeZone();
  const label = isPending ? 'Checking API' : isSuccess ? 'API online' : 'API offline';
  const dot = cn('size-2 shrink-0 rounded-full', isPending && 'animate-pulse bg-white/40', isSuccess && 'bg-lime-signal', isError && 'bg-red-400');

  if (collapsed) {
    return (
      <div className="flex h-10 shrink-0 items-center justify-center border-b border-sidebar-line" title={`${label} (GET /api/health)`}>
        <span className={dot} aria-label={label} />
      </div>
    );
  }
  return (
    <div className="flex h-10 shrink-0 items-center justify-between border-b border-sidebar-line px-5 font-mono text-[11px] tracking-[0.14em] text-white/70" title="GET /api/health">
      <span className="flex items-center gap-2">
        <span className={dot} aria-hidden="true" />
        {label}
      </span>
      <time className="tabular text-white/50" dateTime={now.toISOString()} title={`${timeZoneInfo(tz).country} · ${offsetLabel(tz)}`}>
        {formatDate(now, 'HH:mm:ss')}
      </time>
    </div>
  );
}

function UserCard({ collapsed }) {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const name = user?.fullName || user?.username;
  const role = humanize(user?.role ?? '');

  return (
    <Menu
      side="top"
      align="start"
      className="w-full"
      panelClassName={collapsed ? 'left-2 w-60' : 'w-full'}
      trigger={({ toggle: open, props }) => (
        <button
          type="button"
          onClick={open}
          {...props}
          className={cn(
            'flex w-full items-center gap-3 text-left transition-colors hover:bg-white/5 focus-visible:bg-white/5 focus-visible:outline-none',
            collapsed ? 'justify-center py-4' : 'px-5 py-4',
          )}
          aria-label={`Account menu for ${name}`}
        >
          <Avatar name={name} className="size-9 ring-white/10" />
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-sm font-semibold text-white">{name}</span>
                <span className="block truncate font-mono text-[11px] text-white/50">
                  {role}
                  {user?.username && user?.fullName ? ` · ${user.username}` : ''}
                </span>
              </span>
              <ChevronsUpDown className="size-4 text-white/40" aria-hidden="true" />
            </>
          )}
        </button>
      )}
    >
      {(close) => (
        <>
          {can(user, 'myAttendance') && (
            <Link to="/my-attendance" onClick={close} className="flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium hover:bg-surface-2">
              <UserRound className="size-4 text-ink-muted" aria-hidden="true" /> My attendance
            </Link>
          )}
          <MenuItem icon={theme === 'dark' ? Sun : Moon} onSelect={toggle} close={close}>
            {theme === 'dark' ? 'Light theme' : 'Dark theme'}
          </MenuItem>
          <MenuDivider />
          <MenuItem icon={LogOut} onSelect={logout} close={close} danger>
            Sign out
          </MenuItem>
        </>
      )}
    </Menu>
  );
}

/**
 * collapsed: icon-only rail (desktop). Labels move into a hover tooltip, group titles become dividers.
 * onHover(label, rect | null): shows the floating tooltip (rendered outside the scroll area so it isn't clipped).
 */
function SidebarContent({ collapsed = false, onNavigate, onHover, onToggleCollapse, mobile = false }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [closed, setClosed] = useState(readClosed);
  const groups = NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => can(user, i.permission)) })).filter((g) => g.items.length);

  const toggleGroup = (label) =>
    setClosed((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      try {
        localStorage.setItem(GROUPS_KEY, JSON.stringify([...next]));
      } catch {
        /* storage unavailable */
      }
      return next;
    });

  return (
    <div className="flex h-full flex-col bg-sidebar text-white/80">
      {/* Brand */}
      <div className={cn('flex h-[72px] shrink-0 items-center border-b border-sidebar-line', collapsed ? 'justify-center px-0' : 'gap-3 px-5')}>
        <Link to="/" onClick={onNavigate} className="flex min-w-0 items-center gap-3" aria-label="Falcon Biometrics home">
          <span className="relative grid size-10 shrink-0 place-items-center rounded-full bg-brand-600 text-lime-signal ring-4 ring-white/5">
            <ScanFace className="size-5" aria-hidden="true" />
          </span>
          {!collapsed && (
            <span className="min-w-0 leading-none">
              <span className="block font-display text-xl font-bold tracking-tight text-white">Falcon</span>
              <span className="mt-1 block font-mono text-[10px] font-semibold tracking-[0.22em] text-lime-signal uppercase">Biometrics</span>
            </span>
          )}
        </Link>
        {!collapsed && !mobile && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="ml-auto rounded-lg p-1.5 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Collapse sidebar"
            title="Collapse sidebar (Ctrl/⌘ + B)"
          >
            <ChevronLeft className="size-4" />
          </button>
        )}
      </div>

      <StatusStrip collapsed={collapsed} />

      {/* Nav */}
      <nav className={cn('scrollbar-thin flex-1 overflow-x-hidden overflow-y-auto py-4', collapsed ? 'space-y-3 px-3' : 'space-y-4 px-3')} aria-label="Main">
        {collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="mx-auto mb-2 grid size-9 place-items-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white"
            aria-label="Expand sidebar"
            title="Expand sidebar (Ctrl/⌘ + B)"
          >
            <ChevronRight className="size-4" />
          </button>
        )}
        {groups.map((group, gi) => {
          const containsActive = group.items.some((i) => pathname === i.to || pathname.startsWith(`${i.to}/`));
          const open = collapsed || containsActive || !closed.has(group.label);
          return (
            <div key={group.label}>
              {collapsed ? (
                gi > 0 && <div className="mx-2 mb-3 h-px bg-sidebar-line" aria-hidden="true" />
              ) : (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.label)}
                  aria-expanded={open}
                  className="mb-1 flex w-full items-center justify-between rounded-md px-3 py-1.5 font-mono text-[11px] tracking-[0.08em] text-white/55 transition-colors hover:text-white/80"
                >
                  {group.label}
                  <ChevronDown className={cn('size-3.5 transition-transform', !open && '-rotate-90')} aria-hidden="true" />
                </button>
              )}
              <AnimatePresence initial={false}>
                {open && (
                  <motion.ul
                    className="space-y-0.5 overflow-hidden"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.18 }}
                  >
                    {group.items.map(({ to, label, icon: Icon, badge }) => (
                      <li key={to}>
                        <NavLink
                          to={to}
                          onClick={onNavigate}
                          aria-label={collapsed ? label : undefined}
                          onMouseEnter={collapsed ? (e) => onHover?.(label, e.currentTarget.getBoundingClientRect()) : undefined}
                          onMouseLeave={collapsed ? () => onHover?.(null) : undefined}
                          onFocus={collapsed ? (e) => onHover?.(label, e.currentTarget.getBoundingClientRect()) : undefined}
                          onBlur={collapsed ? () => onHover?.(null) : undefined}
                          className={({ isActive }) =>
                            cn(
                              'group relative flex items-center rounded-lg text-[14px] transition-colors',
                              'focus-visible:ring-2 focus-visible:ring-lime-signal/60 focus-visible:outline-none',
                              collapsed ? 'h-10 justify-center' : 'gap-3 px-3 py-2.5',
                              isActive ? 'bg-brand-600 font-medium text-white shadow-sm shadow-black/20' : 'text-white/75 hover:bg-white/[0.06] hover:text-white',
                            )
                          }
                        >
                          {({ isActive }) => (
                            <>
                              {isActive && (
                                <motion.span
                                  layoutId="sidebar-active"
                                  className="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-r-full bg-lime-signal"
                                />
                              )}
                              <span className="relative">
                                <Icon className={cn(collapsed ? 'size-5' : 'size-4', isActive ? 'text-white' : 'text-white/60 group-hover:text-white/90')} aria-hidden="true" />
                                {collapsed && badge === 'pending' && <PendingBadge collapsed />}
                              </span>
                              {!collapsed && <span className="truncate">{label}</span>}
                              {!collapsed && badge === 'pending' && <PendingBadge />}
                            </>
                          )}
                        </NavLink>
                      </li>
                    ))}
                  </motion.ul>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </nav>

      {/* User */}
      <div className="shrink-0 border-t border-sidebar-line">
        <UserCard collapsed={collapsed} />
      </div>
    </div>
  );
}

export function Sidebar({ collapsed, mobileOpen, onClose, onToggleCollapse }) {
  const [hover, setHover] = useState(null);

  return (
    <>
      {/* Desktop: full (264px) or icon rail (76px) */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-30 hidden transition-[width] duration-300 ease-out lg:block',
          collapsed ? 'w-[76px]' : 'w-[264px]',
        )}
        aria-label="Sidebar"
      >
        <SidebarContent
          collapsed={collapsed}
          onToggleCollapse={onToggleCollapse}
          onHover={(label, rect) => setHover(label ? { label, top: rect.top + rect.height / 2 } : null)}
        />
      </aside>

      {/* Tooltip for the collapsed rail — fixed, so the nav's scroll area can't clip it */}
      <AnimatePresence>
        {collapsed && hover && (
          <motion.div
            key={hover.label}
            initial={{ opacity: 0, x: -4 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="pointer-events-none fixed left-[84px] z-50 hidden -translate-y-1/2 rounded-lg bg-sidebar px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-white shadow-lg ring-1 ring-white/10 lg:block"
            style={{ top: hover.top }}
            role="tooltip"
          >
            {hover.label}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile drawer — always full width */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <motion.div className="absolute inset-0 bg-black/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
            <motion.aside
              className="relative h-full w-[280px]"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
            >
              <button type="button" onClick={onClose} className="absolute top-5 -right-12 rounded-lg bg-sidebar p-2 text-white" aria-label="Close menu">
                <X className="size-4" />
              </button>
              <SidebarContent onNavigate={onClose} mobile />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
