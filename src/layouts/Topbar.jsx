import { useQuery } from '@tanstack/react-query';
import { LogOut, Menu, Moon, PanelLeftClose, PanelLeftOpen, Sun } from 'lucide-react';
import { useAuth } from '@/shared/auth/AuthContext';
import { useTheme } from '@/shared/theme/ThemeContext';
import { authApi } from '@/modules/auth/api/authApi';
import { Avatar } from '@/shared/ui/Avatar';
import { cn } from '@/shared/utils/cn';

function HealthIndicator() {
  const { isSuccess, isError, isPending } = useQuery({
    queryKey: ['health'],
    queryFn: authApi.health,
    refetchInterval: 60_000,
    retry: false,
  });

  const label = isPending ? 'Checking API' : isSuccess ? 'API online' : 'API offline';
  return (
    <span
      className="hidden items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs text-ink-muted sm:inline-flex"
      title="GET /api/health"
    >
      <span
        className={cn(
          'size-2 rounded-full',
          isPending && 'animate-pulse bg-zinc-400',
          isSuccess && 'bg-emerald-500',
          isError && 'bg-red-500',
        )}
        aria-hidden="true"
      />
      {label}
    </span>
  );
}

export function Topbar({ onMenu, collapsed, onToggleSidebar }) {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-canvas/80 px-4 backdrop-blur-md sm:px-6">
      <button
        type="button"
        onClick={onMenu}
        className="rounded-lg p-2 text-ink-muted hover:bg-surface-2 lg:hidden"
        aria-label="Open menu"
      >
        <Menu className="size-5" />
      </button>

      {/* Desktop: collapse / expand the sidebar (also Ctrl/⌘ + B) */}
      <button
        type="button"
        onClick={onToggleSidebar}
        className="hidden rounded-lg p-2 text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink lg:inline-flex"
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        aria-expanded={!collapsed}
        title={`${collapsed ? 'Expand' : 'Collapse'} sidebar (Ctrl/⌘ + B)`}
      >
        {collapsed ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}
      </button>

      <div className="ml-auto flex items-center gap-2">
        <HealthIndicator />
        <button
          type="button"
          onClick={toggle}
          className="rounded-lg p-2 text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink"
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        >
          {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </button>
        <div className="mx-1 h-6 w-px bg-line" aria-hidden="true" />
        <div className="flex items-center gap-2.5">
          <Avatar name={user?.fullName || user?.username} />
          <div className="hidden leading-tight md:block">
            <p className="text-sm font-medium text-ink">{user?.fullName || user?.username}</p>
            <p className="font-mono text-[11px] text-ink-faint">{user?.role}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="rounded-lg p-2 text-ink-muted transition-colors hover:bg-red-500/10 hover:text-red-600"
          aria-label="Sign out"
          title="Sign out"
        >
          <LogOut className="size-4" />
        </button>
      </div>
    </header>
  );
}
