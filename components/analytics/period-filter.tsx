'use client';

import { useState } from 'react';
import { Calendar, TrendingUp } from 'lucide-react';

export type PeriodType = 'day' | 'week';

interface PeriodFilterProps {
  value: PeriodType;
  onChange: (period: PeriodType) => void;
}

export function PeriodFilter({ value, onChange }: PeriodFilterProps) {
  return (
    <div className="flex items-center gap-2 bg-white rounded-lg border border-slate-200 p-1">
      <button
        onClick={() => onChange('day')}
        className={`flex items-center gap-2 px-3 py-2 rounded-md transition-colors ${
          value === 'day'
            ? 'bg-blue-100 text-blue-700 font-medium'
            : 'text-slate-600 hover:bg-slate-100'
        }`}
        title="View by last 24 hours (hourly)"
      >
        <Calendar className="h-4 w-4" />
        <span className="text-sm">24 Hours</span>
      </button>
      
      <button
        onClick={() => onChange('week')}
        className={`flex items-center gap-2 px-3 py-2 rounded-md transition-colors ${
          value === 'week'
            ? 'bg-blue-100 text-blue-700 font-medium'
            : 'text-slate-600 hover:bg-slate-100'
        }`}
        title="View by last 7 days"
      >
        <TrendingUp className="h-4 w-4" />
        <span className="text-sm">7 Days</span>
      </button>
    </div>
  );
}
