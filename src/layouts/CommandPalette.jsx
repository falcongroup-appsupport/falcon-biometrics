import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, CornerDownLeft, Search, Users } from 'lucide-react';
import { useAuth } from '@/shared/auth/AuthContext';
import { can } from '@/shared/auth/roles';
import { cn } from '@/shared/utils/cn';
import { NAV_GROUPS } from './navConfig';
import { QUICK_ACTIONS } from './quickActions';

/**
 * Ctrl/⌘ + K search: jump to any page, run a Quick Add action, or search employees by name/code.
 * Arrow keys move, Enter opens, Escape closes.
 */
export function CommandPalette({ open, onClose, onQuickAction }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQ('');
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items = useMemo(() => {
    const term = q.trim().toLowerCase();
    const match = (...xs) => !term || xs.some((x) => String(x ?? '').toLowerCase().includes(term));
    const pages = NAV_GROUPS.flatMap((g) =>
      g.items
        .filter((i) => can(user, i.permission) && match(i.label, i.description, g.label))
        .map((i) => ({ id: `page:${i.to}`, section: 'Pages', label: i.label, hint: i.description ?? g.label, icon: i.icon, run: () => navigate(i.to) })),
    );
    const actions = QUICK_ACTIONS.filter((a) => can(user, a.permission) && match(a.label, a.hint)).map((a) => ({
      id: `action:${a.id}`,
      section: 'Quick add',
      label: a.label,
      hint: a.hint,
      icon: a.icon,
      run: () => (a.to ? navigate(a.to) : onQuickAction?.(a.action)),
    }));
    const people =
      term.length >= 2 && can(user, 'employees')
        ? [{ id: 'search:employees', section: 'Employees', label: `Search employees for “${q.trim()}”`, hint: 'Name, employee code or registration ID', icon: Users, run: () => navigate(`/employees?q=${encodeURIComponent(q.trim())}`) }]
        : [];
    return [...people, ...pages, ...actions];
  }, [q, user, navigate, onQuickAction]);

  useEffect(() => setActive(0), [q]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const run = (item) => {
    if (!item) return;
    onClose();
    item.run();
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(items.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      run(items[active]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  let lastSection = null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center p-4 pt-[12vh]">
          <motion.div className="absolute inset-0 bg-black/50 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Search"
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search className="size-5 text-ink-faint" aria-hidden="true" />
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Search pages, actions or employees…"
                className="h-14 min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-faint"
                role="combobox"
                aria-expanded="true"
                aria-controls="palette-list"
                aria-activedescendant={items[active] ? `palette-${active}` : undefined}
              />
              <kbd className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-ink-faint">Esc</kbd>
            </div>

            <ul id="palette-list" ref={listRef} role="listbox" className="scrollbar-thin max-h-[52vh] overflow-y-auto p-2">
              {items.length === 0 && <li className="px-3 py-10 text-center text-sm text-ink-muted">No matches for “{q}”.</li>}
              {items.map((item, i) => {
                const header = item.section !== lastSection ? item.section : null;
                lastSection = item.section;
                const Icon = item.icon;
                return (
                  <li key={item.id} role="presentation">
                    {header && <p className="px-3 pt-2 pb-1 font-mono text-[10px] tracking-widest text-ink-faint uppercase">{header}</p>}
                    <button
                      type="button"
                      id={`palette-${i}`}
                      data-index={i}
                      role="option"
                      aria-selected={i === active}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => run(item)}
                      className={cn('flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors', i === active ? 'bg-brand-600/10' : 'hover:bg-surface-2')}
                    >
                      <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg', i === active ? 'bg-brand-600 text-white' : 'bg-surface-2 text-ink-muted')}>
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-ink">{item.label}</span>
                        {item.hint && <span className="block truncate text-xs text-ink-faint">{item.hint}</span>}
                      </span>
                      {i === active ? <CornerDownLeft className="size-4 text-brand-600" aria-hidden="true" /> : <ArrowRight className="size-4 text-ink-faint/50" aria-hidden="true" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
