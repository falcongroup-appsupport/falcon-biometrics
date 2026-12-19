/**
 * Shared Excel / PDF export.
 * exceljs and jspdf are loaded on demand, so they never weigh on the first page load.
 *
 * A report is described once and rendered to either format:
 * {
 *   fileName: 'Attendance_Sharaafath_2026-12',     // no extension
 *   title: 'Monthly attendance',
 *   subtitle: 'Sharaafath · FAL-EMP-42 · December 2026',
 *   meta:  [['Company', 'FALCON …'], …],            // key facts under the title
 *   stats: [['Attendance', '41.2%'], …],            // headline numbers (PDF boxes / Excel summary)
 *   tables: [{
 *     name: 'Days',                                   // Excel sheet name / PDF section heading
 *     columns: [{ header, key, type, width, align, tone, pdfWidth, pdfMaxChars, excelOnly }],
 *       // type: text | number | date | time | datetime | duration | percent; tone: colour this cell by rowTone
 *     rows: [{ … }],
 *     rowTone: (row) => 'success' | 'danger' | 'warning' | 'muted' | 'info' | null,
 *     totals: { key: value },                         // optional bold footer row
 *   }],
 *   orientation: 'landscape' | 'portrait',           // PDF
 * }
 *
 * Values: date/time/datetime take an ISO string or Date; duration takes SECONDS.
 */

const BRAND = 'E11D2A';
const INK = '18181B';
const MUTED = '71717A';
const LINE = 'E4E4E7';
const TONES = {
  success: { fill: 'ECFDF5', text: '047857' },
  danger: { fill: 'FEF2F2', text: 'B91C1C' },
  warning: { fill: 'FFFBEB', text: 'B45309' },
  info: { fill: 'F0F9FF', text: '0369A1' },
  violet: { fill: 'F5F3FF', text: '6D28D9' },
  muted: { fill: 'F4F4F5', text: '71717A' },
};

/** Letters, digits, dot, dash and underscore only — safe on every OS */
export const safeFileName = (name) =>
  String(name)
    .normalize('NFKD')
    .replace(/[^\w.-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 120) || 'export';

export function saveBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/* ───────────────────────── value formatting ───────────────────────── */

const toDate = (v) => {
  if (v == null || v === '') return null;
  const d = v instanceof Date ? v : new Date(/^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v}T00:00:00` : v);
  return Number.isNaN(d.getTime()) ? null : d;
};
const pad = (n) => String(n).padStart(2, '0');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const fmtDate = (d) => `${pad(d.getDate())} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
const fmtTime = (d) => {
  const h = d.getHours() % 12 || 12;
  return `${pad(h)}:${pad(d.getMinutes())} ${d.getHours() < 12 ? 'AM' : 'PM'}`;
};
export const fmtDuration = (sec) => {
  if (sec == null || Number.isNaN(Number(sec))) return '';
  const s = Math.max(0, Math.round(Number(sec)));
  if (s > 0 && s < 60) return `${s}s`;
  return `${Math.floor(s / 3600)}h ${pad(Math.floor((s % 3600) / 60))}m`;
};

/** Display text for the PDF (and for text-typed Excel cells) */
export function displayCell(value, type) {
  if (value == null || value === '') return '';
  switch (type) {
    case 'date': {
      const d = toDate(value);
      return d ? fmtDate(d) : String(value);
    }
    case 'time': {
      const d = toDate(value);
      return d ? fmtTime(d) : String(value);
    }
    case 'datetime': {
      const d = toDate(value);
      return d ? `${fmtDate(d)}, ${fmtTime(d)}` : String(value);
    }
    case 'duration':
      return fmtDuration(value);
    case 'percent':
      return `${Math.round(Number(value) * 10) / 10}%`;
    case 'number':
      return String(value);
    default:
      return String(value);
  }
}

/**
 * Excel has no time zones — a Date is stored as UTC. Shift so the sheet shows the
 * viewer's local wall-clock time (what they see in the app).
 */
const excelDate = (d) => new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()));

const EXCEL_FORMATS = {
  date: 'dd mmm yyyy',
  time: 'hh:mm AM/PM',
  datetime: 'dd mmm yyyy hh:mm AM/PM',
  duration: '[h]:mm', // stored as a fraction of a day, so SUM() works in Excel
  percent: '0.0"%"',
  number: '#,##0.##',
};

function excelValue(value, type) {
  if (value == null || value === '') return null;
  if (type === 'date' || type === 'time' || type === 'datetime') {
    const d = toDate(value);
    return d ? excelDate(d) : String(value);
  }
  if (type === 'duration') return Number(value) / 86400;
  if (type === 'number' || type === 'percent') return Number(value);
  return String(value);
}

/* ───────────────────────── Excel ───────────────────────── */

export async function exportExcel(report) {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Falcon Biometrics';
  wb.created = new Date();

  const generated = `Generated ${displayCell(new Date(), 'datetime')}`;
  const sheetNames = new Set();
  const uniqueName = (name) => {
    let base = String(name).replace(/[\\/?*[\]:]/g, ' ').slice(0, 28) || 'Sheet';
    let n = base;
    let i = 2;
    while (sheetNames.has(n)) n = `${base} ${i++}`;
    sheetNames.add(n);
    return n;
  };

  /* Summary sheet: title, meta and headline numbers */
  if (report.meta?.length || report.stats?.length) {
    const ws = wb.addWorksheet(uniqueName('Summary'), { views: [{ showGridLines: false }] });
    ws.columns = [{ width: 28 }, { width: 44 }];
    ws.addRow([report.title]).font = { bold: true, size: 16, color: { argb: INK } };
    if (report.subtitle) ws.addRow([report.subtitle]).font = { size: 11, color: { argb: MUTED } };
    ws.addRow([generated]).font = { size: 9, italic: true, color: { argb: MUTED } };
    ws.addRow([]);
    const block = (title, pairs) => {
      if (!pairs?.length) return;
      const h = ws.addRow([title]);
      h.font = { bold: true, color: { argb: 'FFFFFF' } };
      h.eachCell((c) => (c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND } }));
      ws.mergeCells(h.number, 1, h.number, 2);
      pairs.forEach(([k, v]) => {
        const r = ws.addRow([k, v ?? '']);
        r.getCell(1).font = { color: { argb: MUTED } };
        r.getCell(2).font = { bold: true, color: { argb: INK } };
        r.eachCell((c) => (c.border = { bottom: { style: 'thin', color: { argb: LINE } } }));
      });
      ws.addRow([]);
    };
    block('Details', report.meta);
    block('Totals', report.stats);
  }

  /* One sheet per table */
  for (const table of report.tables ?? []) {
    const ws = wb.addWorksheet(uniqueName(table.name), { views: [{ state: 'frozen', ySplit: 3 }] });
    const cols = table.columns;
    ws.columns = cols.map((c) => ({ key: c.key, width: c.width ?? Math.max(12, c.header.length + 4) }));

    const t = ws.addRow([`${report.title} — ${table.name}`]);
    t.font = { bold: true, size: 13, color: { argb: INK } };
    ws.addRow([[report.subtitle, generated].filter(Boolean).join('   ·   ')]).font = { size: 9, color: { argb: MUTED } };

    const head = ws.addRow(cols.map((c) => c.header));
    head.height = 20;
    head.eachCell((c) => {
      c.font = { bold: true, color: { argb: 'FFFFFF' } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND } };
      c.alignment = { vertical: 'middle' };
    });

    table.rows.forEach((row) => {
      const r = ws.addRow(cols.map((c) => excelValue(row[c.key], c.type)));
      const tone = TONES[table.rowTone?.(row)];
      cols.forEach((c, i) => {
        const cell = r.getCell(i + 1);
        if (EXCEL_FORMATS[c.type]) cell.numFmt = EXCEL_FORMATS[c.type];
        if (c.align) cell.alignment = { horizontal: c.align };
        cell.border = { bottom: { style: 'thin', color: { argb: LINE } } };
        if (tone && c.tone) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: tone.fill } };
          cell.font = { color: { argb: tone.text }, bold: true };
        }
      });
    });

    if (table.totals) {
      const r = ws.addRow(cols.map((c, i) => (i === 0 ? 'Total' : excelValue(table.totals[c.key], c.type))));
      r.font = { bold: true };
      cols.forEach((c, i) => {
        const cell = r.getCell(i + 1);
        if (EXCEL_FORMATS[c.type]) cell.numFmt = EXCEL_FORMATS[c.type];
        cell.border = { top: { style: 'medium', color: { argb: INK } } };
      });
    }

    if (table.rows.length) {
      ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3 + table.rows.length, column: cols.length } };
    }
  }

  const buffer = await wb.xlsx.writeBuffer();
  saveBlob(
    new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    `${safeFileName(report.fileName)}.xlsx`,
  );
}

/* ───────────────────────── PDF ───────────────────────── */

const rgb = (hex) => [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];

export async function exportPdf(report) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ orientation: report.orientation ?? 'portrait', unit: 'pt', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const M = 36;
  let y = M;

  /* Header band */
  doc.setFillColor(...rgb(BRAND));
  doc.rect(0, 0, W, 5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...rgb(BRAND));
  doc.text('FALCON BIOMETRICS', M, y + 6);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...rgb(MUTED));
  doc.text(`Generated ${displayCell(new Date(), 'datetime')}`, W - M, y + 6, { align: 'right' });
  y += 28;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(...rgb(INK));
  doc.text(report.title, M, y);
  y += 16;
  if (report.subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...rgb(MUTED));
    doc.text(report.subtitle, M, y);
    y += 14;
  }

  /* Meta line(s) */
  if (report.meta?.length) {
    doc.setFontSize(9);
    const parts = report.meta.filter(([, v]) => v != null && v !== '').map(([k, v]) => `${k}: ${v}`);
    const lines = doc.splitTextToSize(parts.join('     '), W - M * 2);
    doc.setTextColor(...rgb(INK));
    doc.text(lines, M, y + 4);
    y += lines.length * 11 + 6;
  }

  /* Stat boxes */
  if (report.stats?.length) {
    const perRow = report.orientation === 'landscape' ? 6 : 4;
    const gap = 8;
    const bw = (W - M * 2 - gap * (perRow - 1)) / perRow;
    const bh = 42;
    report.stats.forEach(([label, value], i) => {
      const col = i % perRow;
      const row = Math.floor(i / perRow);
      const x = M + col * (bw + gap);
      const by = y + row * (bh + gap);
      doc.setDrawColor(...rgb(LINE));
      doc.setFillColor(250, 250, 250);
      doc.roundedRect(x, by, bw, bh, 4, 4, 'FD');
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...rgb(MUTED));
      doc.text(String(label).toUpperCase(), x + 8, by + 14, { maxWidth: bw - 16 });
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...rgb(INK));
      doc.text(String(value ?? '—'), x + 8, by + 32, { maxWidth: bw - 16 });
    });
    y += Math.ceil(report.stats.length / perRow) * (bh + gap) + 6;
  }

  /* Tables */
  for (const table of report.tables ?? []) {
    if (y > doc.internal.pageSize.getHeight() - 90) {
      doc.addPage();
      y = M;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...rgb(INK));
    doc.text(`${table.name}${table.rows.length ? ` (${table.rows.length})` : ''}`, M, y + 4);
    y += 12;

    const cols = table.columns.filter((c) => !c.excelOnly);
    const clip = (text, max) => (max && text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);
    const body = table.rows.map((row) => cols.map((c) => clip(displayCell(row[c.key], c.type), c.pdfMaxChars)));
    const alignOf = (c) => c.align ?? (['number', 'duration', 'percent'].includes(c.type) ? 'right' : 'left');
    const foot = table.totals ? [cols.map((c, i) => (i === 0 ? 'Total' : displayCell(table.totals[c.key], c.type)))] : undefined;

    autoTable(doc, {
      startY: y,
      margin: { left: M, right: M, top: M + 6, bottom: 34 },
      head: [cols.map((c) => c.header)],
      body: body.length ? body : [[{ content: 'No rows', colSpan: cols.length, styles: { halign: 'center', textColor: rgb(MUTED) } }]],
      foot,
      showFoot: 'lastPage',
      theme: 'plain',
      styles: { font: 'helvetica', fontSize: 8, cellPadding: { top: 4, bottom: 4, left: 5, right: 5 }, textColor: rgb(INK), lineColor: rgb(LINE), lineWidth: { bottom: 0.5 } },
      headStyles: { fillColor: rgb(BRAND), textColor: [255, 255, 255], fontStyle: 'bold', lineWidth: 0 },
      footStyles: { fontStyle: 'bold', fillColor: [244, 244, 245], textColor: rgb(INK) },
      columnStyles: Object.fromEntries(
        cols.map((c, i) => [i, { halign: alignOf(c), cellWidth: c.pdfWidth ?? 'auto' }]),
      ),
      didParseCell: (hook) => {
        // Headers and totals line up with their column
        if (hook.section !== 'body') {
          const c = cols[hook.column.index];
          if (c) hook.cell.styles.halign = alignOf(c);
          return;
        }
        if (!table.rows.length) return;
        const col = cols[hook.column.index];
        const tone = TONES[table.rowTone?.(table.rows[hook.row.index])];
        if (tone && col?.tone) {
          hook.cell.styles.fillColor = rgb(tone.fill);
          hook.cell.styles.textColor = rgb(tone.text);
          hook.cell.styles.fontStyle = 'bold';
        }
      },
    });
    y = doc.lastAutoTable.finalY + 22;
  }

  /* Footer on every page */
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    const H = doc.internal.pageSize.getHeight();
    doc.setDrawColor(...rgb(LINE));
    doc.line(M, H - 24, W - M, H - 24);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...rgb(MUTED));
    doc.text(report.subtitle ? `${report.title} · ${report.subtitle}` : report.title, M, H - 12, { maxWidth: W - M * 2 - 70 });
    doc.text(`Page ${i} of ${pages}`, W - M, H - 12, { align: 'right' });
  }

  doc.save(`${safeFileName(report.fileName)}.pdf`);
}

export const exportReport = (format, report) => (format === 'pdf' ? exportPdf(report) : exportExcel(report));
