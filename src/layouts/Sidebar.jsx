import { NavLink } from 'react-router';
import { AnimatePresence, motion } from 'framer-motion';
import { ScanFace, X } from 'lucide-react';
import { NAV_GROUPS } from './navConfig';
import { useAuth } from '@/shared/auth/AuthContext';
import { can } from '@/shared/auth/roles';
import { cn } from '@/shared/utils/cn';
import { usePendingEmployees } from '@/modules/employees/hooks/useEmployees';

function PendingBadge() {
  const { data } = usePendingEmployees();
  const count = data?.length ?? 0;
  if (!count) return null;
  return (
    <span className="tabular ml-auto rounded-md bg-brand-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
      {count}
    </span>
  );
}

function SidebarContent({ onNavigate }) {
  const { user } = useAuth();

  return (
    <div className="flex h-full flex-col bg-sidebar text-zinc-300">
      <div className="flex h-16 items-center gap-3 border-b border-sidebar-line px-5">
        <span className="grid size-9 place-items-center rounded-xl bg-brand-600 text-white shadow-lg shadow-brand-600/30">
          <ScanFace className="size-5" aria-hidden="true" />
        </span>
        <div className="leading-tight">
          <p className="font-display text-sm font-semibold text-white">Falcon Biometrics</p>
          <p className="font-mono text-[10px] tracking-widest text-zinc-500 uppercase">Attendance</p>
        </div>
      </div>

      <nav className="scrollbar-thin flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Main">
        {NAV_GROUPS.map((group) => {
          const items = group.items.filter((i) => can(user, i.permission));
          if (!items.length) return null;
          return (
            <div key={group.label}>
              <p className="mb-2 px-3 font-mono text-[10px] tracking-widest text-zinc-600 uppercase">{group.label}</p>
              <ul className="space-y-0.5">
                {items.map(({ to, label, icon: Icon, badge }) => (
                  <li key={to}>
                    <NavLink
                      to={to}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        cn(
                          'group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                          'focus-visible:ring-2 focus-visible:ring-brand-500/50 focus-visible:outline-none',
                          isActive ? 'bg-white/[0.06] text-white' : 'text-zinc-400 hover:bg-white/[0.04] hover:text-white',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <motion.span
                              layoutId="sidebar-active"
                              className="absolute top-1.5 bottom-1.5 left-0 w-0.5 rounded-full bg-brand-600"
                            />
                          )}
                          <Icon
                            className={cn('size-4', isActive ? 'text-brand-500' : 'text-zinc-500 group-hover:text-zinc-300')}
                            aria-hidden="true"
                          />
                          {label}
                          {badge === 'pending' && <PendingBadge />}
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-sidebar-line px-5 py-4">
        <p className="truncate text-sm font-medium text-white">{user?.fullName || user?.username}</p>
        <p className="font-mono text-[11px] text-zinc-500">{user?.role}</p>
      </div>
    </div>
  );
}

export function Sidebar({ mobileOpen, onClose }) {
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        <SidebarContent />
      </aside>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <motion.div
              className="absolute inset-0 bg-black/60"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onClose}
            />
            <motion.aside
              className="relative h-full w-72"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
            >
              <button
                type="button"
                onClick={onClose}
                className="absolute top-4 -right-12 rounded-lg bg-sidebar p-2 text-white"
                aria-label="Close menu"
              >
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
