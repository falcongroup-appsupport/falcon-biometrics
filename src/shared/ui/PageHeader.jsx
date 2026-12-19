import { Fragment } from 'react';
import { Link, useLocation } from 'react-router';
import { Home } from 'lucide-react';
import { findNav } from '@/layouts/navConfig';
import { cn } from '@/shared/utils/cn';

/**
 * Page title block: breadcrumb · icon tile + title + chip · description · actions on the right.
 *
 * breadcrumbs: [{ label, to? }] — defaults to Home / <nav group> / <page> from the sidebar config.
 *   Pages below a list (employee detail, day page) pass their own trail.
 * icon: defaults to the sidebar icon of the current section.
 * badge: small chip next to the title (string or node), e.g. "Live · 12 offices".
 * eyebrow / backTo: still accepted (older call sites) — eyebrow becomes the middle crumb.
 */
export function PageHeader({ title, description, actions, breadcrumbs, icon, badge, eyebrow, backTo, backLabel, className }) {
  const { pathname } = useLocation();
  const nav = findNav(pathname);
  const Icon = icon ?? nav?.item.icon;

  const crumbs =
    breadcrumbs ??
    [
      nav?.group && { label: eyebrow ?? nav.group.label },
      backTo && { label: backLabel ?? 'Back', to: backTo },
      { label: title },
    ].filter(Boolean);

  return (
    <div className={cn('mb-6 flex flex-wrap items-start justify-between gap-x-6 gap-y-4', className)}>
      <div className="min-w-0">
        <Breadcrumbs crumbs={crumbs} className="mb-3" />

        <div className="flex flex-wrap items-center gap-3">
          {Icon && (
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-600/10 text-brand-700 ring-1 ring-brand-600/15 dark:text-brand-300">
              <Icon className="size-5" aria-hidden="true" />
            </span>
          )}
          <h1 className="font-display text-[28px] leading-tight font-bold tracking-tight text-ink sm:text-[32px]">{title}</h1>
          {badge &&
            (typeof badge === 'string' ? (
              <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 font-mono text-[11px] font-semibold tracking-widest text-ink uppercase">
                <span className="size-1.5 rounded-full bg-brand-500" aria-hidden="true" />
                {badge}
              </span>
            ) : (
              badge
            ))}
        </div>
        {description && <p className="mt-2 max-w-3xl text-[15px] text-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 sm:pt-7">{actions}</div>}
    </div>
  );
}

/** Section title row above a group of cards: "⚡ Today's snapshot ............ Live sync" */
export function SectionHeading({ icon: Icon, title, aside, className }) {
  return (
    <div className={cn('mb-3 flex items-center justify-between gap-3', className)}>
      <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
        {Icon && <Icon className="size-4 text-brand-600 dark:text-brand-400" aria-hidden="true" />}
        {title}
      </h2>
      {aside && <span className="font-mono text-xs tracking-wide text-ink-faint">{aside}</span>}
    </div>
  );
}

/** Home / … / current — `crumbs` is [{ label, to? }], the last one is the current page */
export function Breadcrumbs({ crumbs, className }) {
  return (
    <nav aria-label="Breadcrumb" className={cn('flex flex-wrap items-center gap-1.5 text-sm text-ink-muted', className)}>
      <Link to="/" className="inline-flex items-center gap-1.5 transition-colors hover:text-brand-700 dark:hover:text-brand-300">
        <Home className="size-3.5" aria-hidden="true" />
        Home
      </Link>
      {crumbs.map((c, i) => {
        const last = i === crumbs.length - 1;
        return (
          <Fragment key={`${c.label}-${i}`}>
            <span className="text-ink-faint" aria-hidden="true">
              /
            </span>
            {c.to && !last ? (
              <Link to={c.to} className="transition-colors hover:text-brand-700 dark:hover:text-brand-300">
                {c.label}
              </Link>
            ) : (
              <span className={cn('max-w-[40ch] truncate', last && 'font-medium text-ink')} aria-current={last ? 'page' : undefined}>
                {c.label}
              </span>
            )}
          </Fragment>
        );
      })}
    </nav>
  );
}
