import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '@/shared/utils/cn';

/**
 * Small dropdown: `trigger` is a render function ({ open, toggle, props }) → element,
 * children is the panel (a function receiving close(), or nodes).
 * Closes on outside click, Escape and item click (MenuItem calls close).
 */
export function Menu({ trigger, children, align = 'end', side = 'bottom', className, panelClassName }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const id = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div ref={ref} className={cn('relative', className)}>
      {trigger({
        open,
        toggle: () => setOpen((o) => !o),
        props: { 'aria-haspopup': 'menu', 'aria-expanded': open, 'aria-controls': id },
      })}
      <AnimatePresence>
        {open && (
          <motion.div
            id={id}
            role="menu"
            initial={{ opacity: 0, y: side === 'top' ? 6 : -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: side === 'top' ? 6 : -6, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className={cn(
              'absolute z-50 min-w-56 overflow-hidden rounded-xl border border-line bg-surface p-1.5 text-ink shadow-xl shadow-black/10',
              side === 'top' ? 'bottom-full mb-2' : 'top-full mt-2',
              align === 'end' ? 'right-0' : 'left-0',
              panelClassName,
            )}
          >
            {typeof children === 'function' ? children(close) : children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function MenuItem({ icon: Icon, children, hint, onSelect, close, danger = false, disabled = false }) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={() => {
        onSelect?.();
        close?.();
      }}
      className={cn(
        'flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        danger ? 'text-red-600 hover:bg-red-500/10 dark:text-red-400' : 'text-ink hover:bg-surface-2',
      )}
    >
      {Icon && (
        <span
          className={cn(
            'grid size-8 shrink-0 place-items-center rounded-lg',
            danger ? 'bg-red-500/10' : 'bg-brand-600/10 text-brand-700 dark:text-brand-300',
          )}
        >
          <Icon className="size-4" aria-hidden="true" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{children}</span>
        {hint && <span className="block truncate text-xs text-ink-faint">{hint}</span>}
      </span>
    </button>
  );
}

export const MenuLabel = ({ children }) => (
  <p className="px-2.5 pt-1.5 pb-1 font-mono text-[10px] tracking-widest text-ink-faint uppercase">{children}</p>
);

export const MenuDivider = () => <div className="my-1.5 h-px bg-line" aria-hidden="true" />;
