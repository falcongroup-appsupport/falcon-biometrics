import { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import { motion } from 'framer-motion';
import { cn } from '@/shared/utils/cn';
import { ManualAttendanceModal } from '@/modules/attendance/components/ManualAttendanceModal';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { CommandPalette } from './CommandPalette';
import { useTimeZone } from '@/shared/time/timezone';

const COLLAPSE_KEY = 'fb-sidebar-collapsed';

const readCollapsed = () => {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === '1';
  } catch {
    return false;
  }
};

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [searchOpen, setSearchOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const location = useLocation();
  // Changing the time zone remounts the page so every date, "today" and filter is recomputed in the new zone
  const tz = useTimeZone();

  const toggleCollapsed = useCallback(() => {
    setCollapsed((c) => {
      const next = !c;
      try {
        localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  }, []);

  const runQuickAction = useCallback((action) => {
    if (action === 'manual') setManualOpen(true);
  }, []);

  // Ctrl/⌘ + B toggles the sidebar, Ctrl/⌘ + K opens search
  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 'b') {
        e.preventDefault();
        toggleCollapsed();
      } else if (key === 'k') {
        e.preventDefault();
        setSearchOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleCollapsed]);

  return (
    <div className="min-h-full">
      <Sidebar collapsed={collapsed} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className={cn('transition-[padding] duration-300 ease-out', collapsed ? 'lg:pl-[76px]' : 'lg:pl-[264px]')}>
        <Topbar
          onMenu={() => setMobileOpen(true)}
          onSearch={() => setSearchOpen(true)}
          onQuickAction={runQuickAction}
          collapsed={collapsed}
          onToggleSidebar={toggleCollapsed}
        />
        {/* Full width: pages use all the space next to the sidebar */}
        <motion.main
          key={`${location.pathname}|${tz}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="w-full px-4 py-6 sm:px-6 lg:px-8"
        >
          <Outlet />
        </motion.main>
      </div>

      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} onQuickAction={runQuickAction} />
      <ManualAttendanceModal open={manualOpen} onClose={() => setManualOpen(false)} />
    </div>
  );
}
