import { forwardRef, useId } from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '@/shared/utils/cn';

const control =
  'w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-faint transition-colors ' +
  'focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 focus:outline-none ' +
  'disabled:cursor-not-allowed disabled:bg-surface-2 disabled:opacity-70';

export function Field({ id, label, required, hint, error, children, className }) {
  return (
    <div className={cn('min-w-0', className)}>
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-ink-muted">
          {label}
          {required && <span className="ml-0.5 text-brand-600">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1 text-xs text-ink-faint">{hint}</p>
      )}
    </div>
  );
}

export const Input = forwardRef(function Input({ label, required, hint, error, className, wrapperClassName, ...props }, ref) {
  const id = useId();
  return (
    <Field id={id} label={label} required={required} hint={hint} error={error} className={wrapperClassName}>
      <input
        ref={ref}
        id={id}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn(control, 'h-10', error && 'border-red-500', className)}
        {...props}
      />
    </Field>
  );
});

/**
 * Multi-line input. Pass `count` (current text) with `minChars` / `maxChars` to show a live
 * "12 / 255" counter that turns amber below the minimum and red over the maximum.
 */
export const Textarea = forwardRef(function Textarea(
  { label, required, hint, error, className, wrapperClassName, count, minChars, maxChars, ...props },
  ref,
) {
  const id = useId();
  const showCounter = count != null && (minChars || maxChars);
  const len = String(count ?? '').trim().length;
  const tooShort = minChars && len > 0 && len < minChars;
  const tooLong = maxChars && len > maxChars;
  return (
    <Field id={id} label={label} required={required} hint={showCounter ? undefined : hint} error={showCounter ? undefined : error} className={wrapperClassName}>
      <textarea
        ref={ref}
        id={id}
        aria-invalid={!!error}
        aria-describedby={[error && `${id}-error`, showCounter && `${id}-count`].filter(Boolean).join(' ') || undefined}
        className={cn(control, 'min-h-20 resize-y py-2', error && 'border-red-500 focus:border-red-500 focus:ring-red-500/15', className)}
        {...props}
      />
      {showCounter && (
        <div className="mt-1 flex items-start justify-between gap-3 text-xs">
          {error ? (
            <p id={`${id}-error`} className="text-red-600 dark:text-red-400" role="alert">
              {error}
            </p>
          ) : (
            <p className="text-ink-faint">{hint ?? (minChars ? `At least ${minChars} characters` : null)}</p>
          )}
          <p
            id={`${id}-count`}
            className={cn(
              'tabular shrink-0 font-mono',
              tooLong ? 'text-red-600 dark:text-red-400' : tooShort ? 'text-amber-600 dark:text-amber-400' : len ? 'text-emerald-600 dark:text-emerald-400' : 'text-ink-faint',
            )}
            aria-live="polite"
          >
            {len}
            {maxChars ? ` / ${maxChars}` : ''}
          </p>
        </div>
      )}
    </Field>
  );
});

export const Select = forwardRef(function Select(
  { label, required, hint, error, options = [], placeholder, className, wrapperClassName, ...props },
  ref,
) {
  const id = useId();
  return (
    <Field id={id} label={label} required={required} hint={hint} error={error} className={wrapperClassName}>
      <select
        ref={ref}
        id={id}
        aria-invalid={!!error}
        className={cn(control, 'h-10 pr-8', error && 'border-red-500', className)}
        {...props}
      >
        {placeholder != null && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
});

export const Checkbox = forwardRef(function Checkbox({ label, description, error, className, ...props }, ref) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="flex cursor-pointer items-start gap-3">
        <input
          ref={ref}
          id={id}
          type="checkbox"
          className="mt-0.5 size-4 shrink-0 rounded border-line accent-brand-600"
          {...props}
        />
        <span>
          <span className="block text-sm font-medium text-ink">{label}</span>
          {description && <span className="block text-xs text-ink-muted">{description}</span>}
        </span>
      </label>
      {error && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
});

export function SearchInput({ value, onChange, placeholder = 'Search…', className }) {
  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={cn(control, 'h-10 pr-9 pl-9 [&::-webkit-search-cancel-button]:hidden')}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-ink-faint hover:text-ink"
          aria-label="Clear search"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

/** Segmented control for small enums (e.g. CHECK_IN / CHECK_OUT) */
export function Segmented({ label, options, value, onChange, required }) {
  const id = useId();
  return (
    <Field id={id} label={label} required={required}>
      <div role="radiogroup" aria-labelledby={id} className="grid auto-cols-fr grid-flow-col gap-1 rounded-lg border border-line bg-surface-2 p-1">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            onClick={() => onChange(o.value)}
            className={cn(
              'rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:outline-none',
              value === o.value ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink',
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </Field>
  );
}
