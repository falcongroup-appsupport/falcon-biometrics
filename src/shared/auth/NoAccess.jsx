import { useLocation, useNavigate } from 'react-router';
import { motion } from 'framer-motion';
import { ArrowLeft, Home, Lock, ShieldCheck } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { PageHeader } from '@/shared/ui/PageHeader';
import { findNav, NAV_GROUPS } from '@/layouts/navConfig';
import { useAuth } from './AuthContext';
import { ACCESS, ROLE_LABELS, homePathFor } from './roles';

/** Grey blocks standing in for a page — drawn locally, so no restricted data is ever requested */
function GhostPage() {
  const block = 'rounded-md bg-ink/10';
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-2xl border border-line bg-surface p-5">
            <div className={`size-9 rounded-lg ${i % 2 ? 'bg-sky-500/20' : 'bg-brand-600/20'}`} />
            <div className={`${block} mt-4 h-7 w-16`} />
            <div className={`${block} mt-2 h-3.5 w-24`} />
            <div className={`${block} mt-4 h-3 w-32`} />
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-line bg-surface p-4">
        <div className="flex flex-wrap gap-3">
          <div className={`${block} h-10 w-72`} />
          <div className={`${block} h-10 w-44`} />
          <div className={`${block} h-10 w-44`} />
        </div>
      </div>
      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="flex items-center gap-3 border-b border-line px-5 py-4">
          <div className="size-10 rounded-xl bg-brand-600/15" />
          <div className="space-y-2">
            <div className={`${block} h-4 w-40`} />
            <div className={`${block} h-3 w-64`} />
          </div>
        </div>
        {Array.from({ length: 7 }).map((_, i) => (
          <div key={i} className="flex items-center gap-6 border-b border-line px-5 py-4 last:border-0">
            <div className="flex items-center gap-3">
              <div className="size-9 rounded-full bg-ink/10" />
              <div className="space-y-1.5">
                <div className={`${block} h-3.5 w-32`} />
                <div className={`${block} h-3 w-20`} />
              </div>
            </div>
            <div className={`${block} h-3.5 w-24`} />
            <div className={`${block} hidden h-5 w-20 rounded-full md:block`} />
            <div className={`${block} hidden h-3.5 w-40 lg:block`} />
            <div className={`${block} ml-auto h-3.5 w-16`} />
          </div>
        ))}
      </div>
    </div>
  );
}

const joinRoles = (roles) => {
  const names = roles.map((r) => ROLE_LABELS[r] ?? r);
  return names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
};

/**
 * Shown instead of a page the signed-in role can't open: the page is drawn as blurred placeholders
 * behind a card that says who can open it.
 */
export function NoAccess({ permission }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const nav = findNav(pathname);
  const title = nav?.item.label ?? 'This page';
  const allowed = ACCESS[permission] ?? [];
  const home = homePathFor(user);
  const homeLabel = NAV_GROUPS.flatMap((g) => g.items).find((i) => i.to === home)?.label ?? 'home';
  const canGoBack = typeof window !== 'undefined' && window.history.length > 1;

  return (
    <div className="relative">
      {/* Blurred stand-in for the page */}
      <div aria-hidden="true" inert className="pointer-events-none select-none [filter:blur(5px)] opacity-80">
        <PageHeader title={title} description="Restricted page" />
        <GhostPage />
      </div>

      {/* Lock card */}
      <div className="absolute inset-0 flex items-start justify-center bg-canvas/30 px-4 pt-[12vh]">
        <motion.section
          role="alert"
          initial={{ opacity: 0, y: 12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.25 }}
          className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 text-center shadow-2xl shadow-black/10"
        >
          <span className="relative mx-auto grid size-16 place-items-center rounded-2xl bg-amber-500/12 text-amber-600 ring-8 ring-amber-500/5 dark:text-amber-300">
            <Lock className="size-7" aria-hidden="true" />
          </span>
          <p className="mt-5 font-mono text-[11px] font-semibold tracking-widest text-ink-faint uppercase">No access</p>
          <h1 className="mt-1 font-display text-xl font-bold text-ink">You can't open {title}</h1>
          <p className="mt-2 text-sm text-ink-muted">
            {title} is for <span className="font-semibold text-ink">{joinRoles(allowed)}</span> accounts. You're signed in as{' '}
            <span className="font-semibold text-ink">{ROLE_LABELS[user?.role] ?? user?.role}</span>.
          </p>

          <div className="mt-4 flex flex-wrap justify-center gap-1.5">
            {allowed.map((r) => (
              <span key={r} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-2.5 py-1 text-xs font-semibold text-ink">
                <ShieldCheck className="size-3.5 text-brand-600 dark:text-brand-400" aria-hidden="true" />
                {ROLE_LABELS[r] ?? r}
              </span>
            ))}
          </div>

          <p className="mt-4 rounded-xl bg-surface-2/70 px-3 py-2.5 text-xs text-ink-muted">
            Need it? Ask an administrator to change your role.
          </p>

          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {canGoBack && (
              <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate(-1)}>
                Go back
              </Button>
            )}
            <Button icon={Home} onClick={() => navigate(home)}>
              Go to {homeLabel}
            </Button>
          </div>
        </motion.section>
      </div>
    </div>
  );
}
