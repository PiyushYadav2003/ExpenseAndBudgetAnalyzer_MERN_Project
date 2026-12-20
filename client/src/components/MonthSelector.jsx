import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatMonthLabel, shiftMonthKey } from '../utils/format.js';

export function MonthSelector({ value, onChange }) {
  return (
    <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
      <button
        type="button"
        onClick={() => onChange(shiftMonthKey(value, -1))}
        className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
        aria-label="Previous month"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <div className="flex min-w-[148px] items-center justify-center gap-2 px-3 text-sm font-semibold text-slate-800">
        <Calendar className="h-4 w-4 text-brand-600" />
        <span>{formatMonthLabel(value)}</span>
      </div>
      <button
        type="button"
        onClick={() => onChange(shiftMonthKey(value, 1))}
        className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
        aria-label="Next month"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
