import { addDays, format, parseISO } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { todayISO } from '@/shared/utils/format';
import { Input } from './Fields';

/** ‹ date › stepper with a "Today" shortcut; future dates are blocked */
export function DateNavigator({ date, onChange, className }) {
  const today = todayISO();
  const shift = (n) => onChange(format(addDays(parseISO(date), n), 'yyyy-MM-dd'));
  return (
    <div className={`flex items-center gap-1.5 ${className ?? ''}`}>
      <Button size="icon" variant="secondary" aria-label="Previous day" onClick={() => shift(-1)}>
        <ChevronLeft className="size-4" />
      </Button>
      <Input type="date" aria-label="Date" value={date} max={today} onChange={(e) => e.target.value && onChange(e.target.value)} wrapperClassName="w-40" />
      <Button size="icon" variant="secondary" aria-label="Next day" disabled={date >= today} onClick={() => shift(1)}>
        <ChevronRight className="size-4" />
      </Button>
      {date !== today && (
        <Button variant="ghost" size="sm" onClick={() => onChange(today)}>
          Today
        </Button>
      )}
    </div>
  );
}
