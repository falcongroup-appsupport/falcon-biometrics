/** Recharts tooltip styled with the app's text tokens (values never take the series colour) */
export function ChartTooltip({ active, payload, label, labelKey, format = (v) => v }) {
  if (!active || !payload?.length) return null;
  const title = labelKey ? payload[0]?.payload?.[labelKey] : label;
  return (
    <div className="min-w-36 rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-xl">
      <p className="mb-1.5 font-medium text-ink">{title}</p>
      <ul className="space-y-1">
        {payload.map((p) => (
          <li key={p.dataKey} className="flex items-center gap-2 text-ink-muted">
            <span className="size-2 rounded-sm" style={{ background: p.color ?? p.fill }} aria-hidden="true" />
            {p.name}
            <span className="tabular ml-auto pl-3 font-medium text-ink">{format(p.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
