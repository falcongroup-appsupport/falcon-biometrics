import { useState } from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/shared/ui/Button';
import { getErrorMessage } from '@/shared/api/apiUtils';
import { cn } from '@/shared/utils/cn';
import { exportReport } from './exporters';

/**
 * "Excel" + "PDF" buttons. `getReport(format)` returns (or resolves) the report object
 * described in exporters.js — or null when there's nothing to export.
 */
export function ExportButtons({ getReport, disabled = false, size = 'sm', className, label = true }) {
  const [busy, setBusy] = useState(null);

  const run = async (format) => {
    setBusy(format);
    try {
      const report = await getReport(format);
      if (!report) {
        toast.info('Nothing to export for this selection');
        return;
      }
      await exportReport(format, report);
      toast.success(`${format === 'pdf' ? 'PDF' : 'Excel file'} downloaded`);
    } catch (err) {
      console.error(err);
      toast.error(getErrorMessage(err, 'Export failed. Please try again.'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={cn('flex items-center gap-2', className)} role="group" aria-label="Export">
      <Button
        size={size}
        variant="secondary"
        icon={FileSpreadsheet}
        loading={busy === 'xlsx'}
        disabled={disabled || !!busy}
        onClick={() => run('xlsx')}
        aria-label="Export to Excel"
        title="Export to Excel (.xlsx)"
        className="[&_svg]:text-emerald-600"
      >
        {label && 'Excel'}
      </Button>
      <Button
        size={size}
        variant="secondary"
        icon={FileText}
        loading={busy === 'pdf'}
        disabled={disabled || !!busy}
        onClick={() => run('pdf')}
        aria-label="Export to PDF"
        title="Export to PDF"
        className="[&_svg]:text-red-600"
      >
        {label && 'PDF'}
      </Button>
    </div>
  );
}
