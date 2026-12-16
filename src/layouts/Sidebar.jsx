import { useState } from 'react';
import { NavLink } from 'react-router';
import { AnimatePresence, motion } from 'framer-motion';
import { ScanFace, X } from 'lucide-react';
import { NAV_GROUPS } from './navConfig';
import { useAuth } from '@/shared/auth/AuthContext';
import { can } from '@/shared/auth/roles';
import { cn } from '@/shared/utils/cn';
import { initials } from '@/shared/utils/format';
import { usePendingEmployees } from '@/modules/employees/hooks/useEmployees';

function PendingBadge({ collapsed }) {
  const { data } = usePendingEmployees();
  const count = data?.length ?? 0;
  if (!count) return null;
  return collapsed ? (
    <span className="tabular absolute -top-1 -right-1.5 grid min-w-4 place-items-center rounded-full bg-brand-600 px-1 text-[9px] leading-4 font-semibold text-white ring-2 ring-sidebar">
      {count}
    </span>
  ) : (
    <span className="tabular ml-auto rounded-md bg-brand-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">{count}</span>
  );
}

/**
 * collapsed: icon-only rail (desktop). Labels move into a hover tooltip, group titles become dividers.
 * onHover(label, rect | null): shows the floating tooltip (rendered outside the scroll area so it isn't clipped).
 */
function SidebarContent({ collapsed = false, onNavigate, onHover }) {
  const { user } = useAuth();
  const groups = NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => can(user, i.permission)) })).filter((g) => g.items.length);
  const name = user?.fullName || user?.username;

  return (
    <div className="flex h-full flex-col bg-sidebar text-zinc-300">
      {/* Brand */}
      <div className={cn('flex h-16 shrink-0 items-center gap-3 border-b border-sidebar-line', collapsed ? 'justify-center px-0' : 'px-5')}>
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-600 text-white shadow-lg shadow-brand-600/30">
          <ScanFace className="size-5" aria-hidden="true" />
        </span>
        {!collapsed && (
          <div className="min-w-0 leading-tight">
            <p className="truncate font-display text-sm font-semibold text-white">Falcon Biometrics</p>
            <p className="font-mono text-[10px] tracking-widest text-zinc-500 uppercase">Attendance</p>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className={cn('scrollbar-thin flex-1 overflow-x-hidden overflow-y-auto py-5', collapsed ? 'space-y-3 px-3' : 'space-y-6 px-3')} aria-label="Main">
        {groups.map((group, gi) => (
          <div key={group.label}>
            {collapsed ? (
              gi > 0 && <div className="mx-2 mb-3 h-px bg-sidebar-line" aria-hidden="true" />
            ) : (
              <p className="mb-2 px-3 font-mono text-[10px] tracking-widest text-zinc-600 uppercase">{group.label}</p>
            )}
            <ul className="space-y-0.5">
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
                        'group relative flex items-center rounded-lg text-sm font-medium transition-colors',
                        'focus-visible:ring-2 focus-visible:ring-brand-500/50 focus-visible:outline-none',
                        collapsed ? 'h-10 justify-center' : 'gap-3 px-3 py-2',
                        isActive ? 'bg-white/[0.06] text-white' : 'text-zinc-400 hover:bg-white/[0.04] hover:text-white',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <motion.span
                            layoutId="sidebar-active"
                            className={cn('absolute rounded-full bg-brand-600', collapsed ? 'top-2 bottom-2 -left-3 w-1' : 'top-1.5 bottom-1.5 left-0 w-0.5')}
                          />
                        )}
                        <span className="relative">
                          <Icon
                            className={cn(collapsed ? 'size-5' : 'size-4', isActive ? 'text-brand-500' : 'text-zinc-500 group-hover:text-zinc-300')}
                            aria-hidden="true"
                          />
                          {collapsed && badge === 'pending' && <PendingBadge collapsed />}
                        </span>
                        {!collapsed && label}
                        {!collapsed && badge === 'pending' && <PendingBadge />}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      {/* User */}
      <div className={cn('shrink-0 border-t border-sidebar-line py-4', collapsed ? 'flex justify-center' : 'px-5')}>
        {collapsed ? (
          <span
            className="grid size-9 place-items-center rounded-full bg-zinc-800 font-display text-xs font-semibold text-white"
            title={`${name} · ${user?.role}`}
          >
            {initials(name)}
          </span>
        ) : (
          <>
            <p className="truncate text-sm font-medium text-white">{name}</p>
            <p className="font-mono text-[11px] text-zinc-500">{user?.role}</p>
          </>
        )}
      </div>
    </div>
  );
}

export function Sidebar({ collapsed, mobileOpen, onClose }) {
  const [hover, setHover] = useState(null);

  return (
    <>
      {/* Desktop: full (256px) or icon rail (72px) */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-30 hidden overflow-hidden transition-[width] duration-300 ease-out lg:block',
          collapsed ? 'w-[72px]' : 'w-64',
        )}
        aria-label="Sidebar"
      >
        <SidebarContent collapsed={collapsed} onHover={(label, rect) => setHover(label ? { label, top: rect.top + rect.height / 2 } : null)} />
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
            className="pointer-events-none fixed left-[80px] z-50 hidden -translate-y-1/2 rounded-lg bg-zinc-900 px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-white shadow-lg ring-1 ring-white/10 lg:block"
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
              className="relative h-full w-72"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
            >
              <button type="button" onClick={onClose} className="absolute top-4 -right-12 rounded-lg bg-sidebar p-2 text-white" aria-label="Close menu">
                <X className="size-4" />
              </button>
              <SidebarContent onNavigate={onClose} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
