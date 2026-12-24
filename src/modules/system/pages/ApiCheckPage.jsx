import { useMemo, useState } from 'react';
import { CheckCircle2, CircleSlash, ClipboardCopy, Eye, Gauge, Hourglass, Loader2, Play, Sigma, Smartphone, Timer, TriangleAlert, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/shared/api/axiosInstance';
import { PageHeader } from '@/shared/ui/PageHeader';
import { Card, CardHeader } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { Badge } from '@/shared/ui/Badge';
import { Drawer } from '@/shared/ui/Modal';
import { cn } from '@/shared/utils/cn';
import { API_CHECKS } from '../apiChecks';

/* ── response analysis ─────────────────────────────────── */

const unwrapBody = (body) =>
  body && typeof body === 'object' && !Array.isArray(body) && 'success' in body && 'data' in body ? body.data : body;

const listOf = (data) => (Array.isArray(data) ? data : Array.isArray(data?.content) ? data.content : null);

/** First row (flattening { attendance: {...} } wrappers) or the object itself */
const firstItem = (data) => {
  const list = listOf(data);
  const item = list ? list[0] : data;
  if (item && typeof item === 'object' && item.attendance && typeof item.attendance === 'object') {
    return { ...item, ...item.attendance };
  }
  return item;
};

const hasField = (item, field) =>
  item && typeof item === 'object' && (field in item || (/Id$/.test(field) && item[field.slice(0, -2)]?.id != null));

const describe = (body) => {
  const envelope = body && typeof body === 'object' && !Array.isArray(body) && 'success' in body;
  const data = unwrapBody(body);
  const list = listOf(data);
  let shape;
  if (Array.isArray(data)) shape = `List · ${data.length}`;
  else if (list) shape = `Page · ${list.length} of ${data.totalElements ?? '?'} (size ${data.size ?? '?'})`;
  else if (data && typeof data === 'object') shape = 'Object';
  else shape = data == null ? 'Empty' : typeof data;
  const item = firstItem(data);
  const fields = item && typeof item === 'object' ? Object.keys(item) : [];
  return { envelope, shape, fields, empty: list ? list.length === 0 : data == null };
};

/** Trim a response for the copyable report: 2 items per array, depth 5, long strings cut */
const trim = (value, depth = 0) => {
  if (depth > 5) return '…';
  if (Array.isArray(value)) {
    const head = value.slice(0, 2).map((v) => trim(v, depth + 1));
    return value.length > 2 ? [...head, `… ${value.length - 2} more`] : head;
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, trim(v, depth + 1)]));
  }
  if (typeof value === 'string' && value.length > 160) return `${value.slice(0, 160)}…`;
  return value;
};

const resolve = (v, ctx) => (typeof v === 'function' ? v(ctx) : v);

/** Marks endpoints added with the access-control API update */
function NewTag() {
  return <span className="ml-2 rounded-full bg-lime-signal/30 px-1.5 py-0.5 align-middle font-mono text-[10px] font-semibold text-brand-800 dark:bg-lime-signal/20 dark:text-lime-signal">NEW</span>;
}

/* ── timing ────────────────────────────────────────────── */

/** 845 ms · 3.42 s · 1 m 04 s */
const fmtMs = (ms) => {
  if (ms == null || Number.isNaN(ms)) return '—';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(2)} s`;
  const m = Math.floor(ms / 60_000);
  return `${m} m ${String(Math.round((ms % 60_000) / 1000)).padStart(2, '0')} s`;
};

/** Slow responses stand out in the Time column */
const msTone = (ms) => (ms >= 3000 ? 'text-red-600 dark:text-red-400' : ms >= 1000 ? 'text-amber-700 dark:text-amber-400' : 'text-ink-muted');

function TimeTile({ icon: Icon, label, value, hint, tone = 'brand' }) {
  const tones = {
    brand: 'bg-brand-600/10 text-brand-700 dark:text-brand-300',
    sky: 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
    amber: 'bg-amber-500/12 text-amber-700 dark:text-amber-300',
    ink: 'bg-ink/[0.06] text-ink-muted',
  };
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-4">
      <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', tones[tone])}>
        <Icon className="size-[18px]" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="font-mono text-[10px] font-semibold tracking-widest text-ink-faint uppercase">{label}</p>
        <p className="tabular mt-0.5 font-display text-xl font-bold text-ink">{value}</p>
        {hint && <p className="mt-0.5 truncate text-xs text-ink-muted" title={hint}>{hint}</p>}
      </div>
    </div>
  );
}

/* ── page ──────────────────────────────────────────────── */

const STATUS_ICON = {
  pass: <CheckCircle2 className="size-4 text-emerald-500" aria-label="Passed" />,
  warn: <TriangleAlert className="size-4 text-amber-500" aria-label="Passed with warnings" />,
  fail: <XCircle className="size-4 text-red-500" aria-label="Failed" />,
  skip: <CircleSlash className="size-4 text-ink-faint" aria-label="Skipped" />,
};

export default function ApiCheckPage() {
  const reads = useMemo(() => API_CHECKS.filter((c) => c.kind === 'read'), []);
  const others = useMemo(() => API_CHECKS.filter((c) => c.kind !== 'read'), []);
  const [results, setResults] = useState({});
  const [running, setRunning] = useState(false);
  const [viewing, setViewing] = useState(null);
  const [wallMs, setWallMs] = useState(null);

  const run = async () => {
    setRunning(true);
    setResults({});
    setWallMs(null);
    const runStarted = performance.now();
    const ctx = {};
    for (let i = 0; i < reads.length; i += 1) {
      const check = reads[i];
      const skipReason = check.skipIf?.(ctx);
      const url = resolve(check.path, ctx);
      const params = resolve(check.params, ctx);
      if (skipReason) {
        setResults((r) => ({ ...r, [i]: { state: 'skip', url, note: skipReason } }));
        continue;
      }
      setResults((r) => ({ ...r, [i]: { state: 'running', url } }));
      const started = performance.now();
      try {
        const res = await api.request({
          method: 'GET',
          url,
          params,
          validateStatus: () => true,
          timeout: 20000,
          ...(check.binary ? { responseType: 'blob', headers: { Accept: 'image/jpeg' } } : {}),
          ...(check.html ? { responseType: 'text', headers: { Accept: 'text/html' } } : {}),
        });
        const ms = Math.round(performance.now() - started);

        // Printable pages come back as HTML, not the JSON envelope
        if (check.html) {
          const text = typeof res.data === 'string' ? res.data : '';
          const isHtml = /<\s*(html|!doctype|body|table|div)/i.test(text);
          const ok = res.status >= 200 && res.status < 300 && isHtml;
          let message;
          if (!isHtml) {
            try {
              message = JSON.parse(text)?.message;
            } catch {
              /* not JSON */
            }
          }
          setResults((r) => ({
            ...r,
            [i]: { state: ok ? 'pass' : 'fail', status: res.status, ms, url, params, shape: isHtml ? `HTML · ${(text.length / 1024).toFixed(1)} KB` : 'Not HTML', fields: [], message, body: text.slice(0, 4000) },
          }));
          continue;
        }

        if (check.binary) {
          const blob = res.data;
          const isImage = blob?.type?.startsWith('image/');
          const ok = res.status >= 200 && res.status < 300 && isImage;
          let message;
          if (!isImage && blob?.text) {
            try {
              message = JSON.parse(await blob.text())?.message;
            } catch {
              /* not JSON */
            }
          }
          setResults((r) => ({
            ...r,
            [i]: {
              state: ok ? 'pass' : res.status === 404 ? 'skip' : 'fail',
              status: res.status,
              ms,
              url,
              params,
              shape: isImage ? `${blob.type} · ${(blob.size / 1024).toFixed(1)} KB` : 'Not an image',
              fields: [],
              note: res.status === 404 ? 'This record has no photo' : undefined,
              message,
            },
          }));
          continue;
        }
        const body = res.data;
        const info = describe(body);
        const data = unwrapBody(body);
        const item = firstItem(data);
        const ok = res.status >= 200 && res.status < 300 && body?.success !== false;
        const missing = ok && !info.empty ? (check.expect ?? []).filter((f) => !hasField(item, f)) : [];

        if (ok && check.captures && item) {
          Object.entries(check.captures).forEach(([key, field]) => {
            if (item[field] != null) ctx[key] = item[field];
          });
        }

        setResults((r) => ({
          ...r,
          [i]: {
            state: !ok ? 'fail' : missing.length ? 'warn' : 'pass',
            status: res.status,
            ms,
            url,
            params,
            ...info,
            missing,
            message: body?.message,
            body,
          },
        }));
      } catch (err) {
        setResults((r) => ({
          ...r,
          [i]: { state: 'fail', status: 'ERR', ms: Math.round(performance.now() - started), url, params, message: err.message },
        }));
      }
    }
    setWallMs(Math.round(performance.now() - runStarted));
    setRunning(false);
  };

  const counts = Object.values(results).reduce((acc, r) => ({ ...acc, [r.state]: (acc[r.state] ?? 0) + 1 }), {});
  const done = Object.values(results).filter((r) => r.state !== 'running').length;

  // Sum of all response times — overall and per section
  const timing = useMemo(() => {
    const timed = reads.map((c, i) => ({ check: c, r: results[i] })).filter(({ r }) => typeof r?.ms === 'number');
    const total = timed.reduce((sum, { r }) => sum + r.ms, 0);
    const slowest = timed.reduce((top, t) => (!top || t.r.ms > top.r.ms ? t : top), null);
    const fastest = timed.reduce((low, t) => (!low || t.r.ms < low.r.ms ? t : low), null);
    const bySection = {};
    for (const { check, r } of timed) {
      const sec = (bySection[check.section] ??= { ms: 0, count: 0 });
      sec.ms += r.ms;
      sec.count += 1;
    }
    return { count: timed.length, total, avg: timed.length ? total / timed.length : null, slowest, fastest, bySection };
  }, [reads, results]);

  const copyReport = async () => {
    const report = {
      baseURL: import.meta.env.VITE_API_BASE_URL || window.location.origin,
      ranAt: new Date().toISOString(),
      summary: {
        ...counts,
        timedRequests: timing.count,
        totalMs: timing.total,
        averageMs: timing.avg != null ? Math.round(timing.avg) : undefined,
        slowest: timing.slowest ? { endpoint: timing.slowest.check.name, ms: timing.slowest.r.ms } : undefined,
        runMs: wallMs ?? undefined,
        bySectionMs: Object.fromEntries(Object.entries(timing.bySection).map(([k, v]) => [k, v.ms])),
      },
      results: reads.map((c, i) => {
        const r = results[i] ?? {};
        return {
          endpoint: `${c.method} ${r.url ?? resolve(c.path, {})}`,
          params: r.params,
          state: r.state ?? 'not run',
          status: r.status,
          ms: r.ms,
          shape: r.shape,
          missingFields: r.missing?.length ? r.missing : undefined,
          message: r.message,
          sample: r.body !== undefined ? trim(r.body) : undefined,
        };
      }),
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(report, null, 2));
      toast.success('Report copied — paste it to share the results');
    } catch {
      toast.error('Clipboard is not available in this browser');
    }
  };

  let lastSection = null;

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="API check"
        badge={`${API_CHECKS.filter((c) => c.isNew).length} new endpoints`}
        description={`Runs every read endpoint in the API spec against ${import.meta.env.VITE_API_BASE_URL || window.location.origin} and checks the fields this dashboard uses. Nothing is changed.`}
        actions={
          <>
            <Button variant="secondary" icon={ClipboardCopy} onClick={copyReport} disabled={!done || running}>
              Copy report
            </Button>
            <Button icon={Play} onClick={run} loading={running}>
              {done ? 'Run again' : 'Run checks'}
            </Button>
          </>
        }
      />

      {done > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Badge tone="success" dot>
            {counts.pass ?? 0} passed
          </Badge>
          <Badge tone="warning" dot>
            {counts.warn ?? 0} missing fields
          </Badge>
          <Badge tone="danger" dot>
            {counts.fail ?? 0} failed
          </Badge>
          {counts.skip ? <Badge dot>{counts.skip} skipped</Badge> : null}
          <span className="tabular text-xs text-ink-faint">
            {done} / {reads.length}
          </span>
        </div>
      )}

      {timing.count > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
          <TimeTile
            icon={Sigma}
            label="Total time"
            value={fmtMs(timing.total)}
            hint={`Sum of ${timing.count} response${timing.count === 1 ? '' : 's'}${running ? ' · running…' : ''}`}
          />
          <TimeTile icon={Gauge} tone="sky" label="Average" value={fmtMs(timing.avg)} hint={timing.fastest && `Fastest ${fmtMs(timing.fastest.r.ms)} · ${timing.fastest.check.name}`} />
          <TimeTile icon={Hourglass} tone="amber" label="Slowest" value={fmtMs(timing.slowest?.r.ms)} hint={timing.slowest?.check.name} />
          <TimeTile
            icon={Timer}
            tone="ink"
            label="Run time"
            value={wallMs != null ? fmtMs(wallMs) : running ? 'Running…' : '—'}
            hint="Start to finish of the run"
          />
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-sm">
            <thead>
              <tr className="text-xs text-ink-muted">
                {['', 'Endpoint', 'Status', 'Time', 'Response', 'Notes', ''].map((h, i) => (
                  <th key={i} className="border-b border-line bg-surface-2/60 px-4 py-2.5 font-medium whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {reads.map((check, i) => {
                const r = results[i];
                const sectionRow =
                  check.section !== lastSection ? (
                    <tr key={`s-${check.section}`}>
                      <td colSpan={3} className="border-b border-line bg-surface-2/30 px-4 py-2 font-display text-xs font-semibold text-ink">
                        {check.section}
                      </td>
                      <td colSpan={4} className="tabular border-b border-line bg-surface-2/30 px-4 py-2 font-mono text-[11px] whitespace-nowrap text-ink-muted">
                        {timing.bySection[check.section] && (
                          <span title={`Sum of ${timing.bySection[check.section].count} response times in ${check.section}`}>
                            Σ <span className="font-semibold text-ink">{fmtMs(timing.bySection[check.section].ms)}</span> · {timing.bySection[check.section].count} call
                            {timing.bySection[check.section].count === 1 ? '' : 's'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ) : null;
                lastSection = check.section;
                return [
                  sectionRow,
                  <tr key={i} className="align-top">
                    <td className="w-8 border-b border-line py-3 pl-4">
                      {r?.state === 'running' ? <Loader2 className="size-4 animate-spin text-brand-600" /> : r ? STATUS_ICON[r.state] : <span className="block size-4 rounded-full border border-dashed border-line" />}
                    </td>
                    <td className="border-b border-line px-4 py-3">
                      <p className="font-medium text-ink">
                        {check.name}
                        {check.isNew && <NewTag />}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] break-all text-ink-faint">
                        GET {r?.url ?? resolve(check.path, {})}
                        {r?.params && Object.keys(r.params).length > 0 && `?${new URLSearchParams(r.params)}`}
                      </p>
                      <p className="mt-0.5 text-[11px] text-ink-faint">Used in: {check.usedIn}</p>
                    </td>
                    <td className="tabular border-b border-line px-4 py-3 font-mono text-xs whitespace-nowrap">
                      {r?.status != null && (
                        <span className={cn(r.state === 'fail' ? 'text-red-600 dark:text-red-400' : 'text-ink')}>{r.status}</span>
                      )}
                    </td>
                    <td className={cn('tabular border-b border-line px-4 py-3 font-mono text-xs whitespace-nowrap', msTone(r?.ms))}>
                      {r?.ms != null && (
                        <>
                          {fmtMs(r.ms)}
                          {timing.total > 0 && (
                            <span className="mt-1 block h-1 w-16 overflow-hidden rounded-full bg-ink/[0.06]" title={`${Math.round((r.ms / timing.total) * 100)}% of total time`}>
                              <span className="block h-full rounded-full bg-brand-500" style={{ width: `${Math.max(3, (r.ms / timing.total) * 100)}%` }} />
                            </span>
                          )}
                        </>
                      )}
                    </td>
                    <td className="border-b border-line px-4 py-3 text-xs">
                      {r?.shape && (
                        <>
                          <p className="text-ink">
                            {r.shape}
                            {r.envelope && <span className="text-ink-faint"> · envelope</span>}
                          </p>
                          {r.fields?.length > 0 && (
                            <p className="mt-0.5 line-clamp-2 max-w-72 font-mono text-[11px] text-ink-faint" title={r.fields.join(', ')}>
                              {r.fields.join(', ')}
                            </p>
                          )}
                        </>
                      )}
                    </td>
                    <td className="border-b border-line px-4 py-3 text-xs">
                      {r?.missing?.length > 0 && (
                        <p className="text-amber-700 dark:text-amber-400">Missing: {r.missing.join(', ')}</p>
                      )}
                      {r?.state === 'fail' && r.message && <p className="text-red-600 dark:text-red-400">{r.message}</p>}
                      {r?.state === 'skip' && <p className="text-ink-faint">{r.note}</p>}
                      {r?.state === 'pass' && r.empty && <p className="text-ink-faint">No rows returned</p>}
                    </td>
                    <td className="border-b border-line px-4 py-3 text-right">
                      {r?.body !== undefined && (
                        <Button size="icon" variant="ghost" aria-label="View response" onClick={() => setViewing({ check, result: r })}>
                          <Eye className="size-4" />
                        </Button>
                      )}
                    </td>
                  </tr>,
                ];
              })}
            </tbody>
            {timing.count > 0 && (
              <tfoot>
                <tr className="bg-surface-2/60">
                  <td />
                  <td className="px-4 py-3 text-sm font-semibold text-ink">
                    Total
                    <span className="ml-2 text-xs font-normal text-ink-muted">
                      {timing.count} timed request{timing.count === 1 ? '' : 's'}
                    </span>
                  </td>
                  <td />
                  <td className="tabular px-4 py-3 font-mono text-sm font-bold whitespace-nowrap text-ink">{fmtMs(timing.total)}</td>
                  <td colSpan={3} className="px-4 py-3 text-xs text-ink-muted">
                    Average {fmtMs(timing.avg)}
                    {wallMs != null && <> · run took {fmtMs(wallMs)}</>}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </Card>

      <Card className="mt-6">
        <CardHeader
          title="Not run automatically"
          description="These endpoints change data or are only called by the mobile app."
        />
        <ul className="divide-y divide-line">
          {others.map((c) => (
            <li key={`${c.section}-${c.name}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-sm">
              {c.kind === 'mobile' ? (
                <Smartphone className="size-4 text-ink-faint" aria-hidden="true" />
              ) : (
                <CircleSlash className="size-4 text-ink-faint" aria-hidden="true" />
              )}
              <span className="font-medium text-ink">
                {c.name}
                {c.isNew && <NewTag />}
              </span>
              <span className="font-mono text-[11px] text-ink-faint">
                {c.method} {c.path}
              </span>
              <span className="ml-auto text-xs text-ink-muted">{c.kind === 'mobile' ? 'Mobile app only' : `Used in: ${c.usedIn}`}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Drawer
        open={!!viewing}
        onClose={() => setViewing(null)}
        title={viewing?.check.name ?? ''}
        description={viewing ? `${viewing.result.status} · ${viewing.result.ms} ms` : undefined}
        footer={
          viewing && (
            <Button
              variant="secondary"
              icon={ClipboardCopy}
              onClick={() =>
                navigator.clipboard
                  ?.writeText(JSON.stringify(viewing.result.body, null, 2))
                  .then(() => toast.success('Response copied'), () => toast.error('Clipboard is not available'))
              }
            >
              Copy response
            </Button>
          )
        }
      >
        {viewing && (
          <pre className="scrollbar-thin overflow-x-auto rounded-xl bg-surface-2 p-4 font-mono text-[11px] leading-relaxed text-ink">
            {JSON.stringify(trim(viewing.result.body), null, 2)}
          </pre>
        )}
      </Drawer>
    </>
  );
}
