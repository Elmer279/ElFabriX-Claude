import { useState, useEffect } from 'react';
import { DualRateColumn, TimeRange } from '../types';

interface SuccessErrorChartProps {
  columns: DualRateColumn[];
  range: TimeRange;
}

export function SuccessErrorChart({ columns, range }: SuccessErrorChartProps) {
  const [selectedIdx, setSelectedIdx] = useState(columns.length - 1);

  useEffect(() => {
    setSelectedIdx(columns.length - 1);
  }, [range, columns.length]);

  const active = columns[selectedIdx] ?? columns[columns.length - 1];

  return (
    <section
      className="pt-2 pb-1"
      aria-label="Success and Error Rates"
    >
      <div className="flex items-baseline justify-between gap-3 mb-5">
        <h2 className="font-display text-[17.5px] font-medium text-white tracking-tight">
          Success/Error Rates
        </h2>
        <div className="text-[12px] font-mono-tabular text-slate-400 whitespace-nowrap">
          <span>{active.label}</span>
          <span className="mx-1.5 text-slate-600">·</span>
          <span>{active.calls.toLocaleString()} calls</span>
          <span className="mx-1.5 text-slate-600">·</span>
          <span>{active.latencyMs}ms</span>
        </div>
      </div>

      {/* Dual Stacked Columns with Midline Separator */}
      <div className="grid grid-cols-6 gap-2.5 sm:gap-3 items-stretch select-none">
        {columns.map((col, idx) => {
          const isSelected = idx === selectedIdx;
          const successHeight = Math.max(38, Math.round((col.success / 100) * 108));
          const errorHeight = Math.max(38, Math.round((col.error / 100) * 108));

          return (
            <button
              key={col.label}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              className="group flex flex-col items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18f0ea]/60 rounded-lg py-0.5 cursor-pointer"
              aria-label={`${col.label}: ${col.success}% success, ${col.error}% error`}
              aria-pressed={isSelected}
            >
              {/* Top Success Block */}
              <div className="w-full h-[112px] flex items-end justify-center">
                <div
                  style={{ height: `${successHeight}px` }}
                  className={`w-full rounded-[6px] flex items-center justify-center font-mono-tabular text-[16px] font-medium transition-all duration-200 ${
                    isSelected
                      ? 'bg-gradient-to-b from-[#21fff8] to-[#0de0dc] text-[#052325] font-semibold active-cyan-glow'
                      : 'bg-[#123d42]/90 border border-[#18f0ea]/12 text-[#23e4de] group-hover:bg-[#175158]'
                  }`}
                >
                  {col.success}
                </div>
              </div>

              {/* Crisp Midline Tick */}
              <div className="w-full flex items-center justify-center py-2">
                <span
                  className={`h-[1.5px] rounded-full transition-all duration-200 ${
                    isSelected ? 'w-[62%] bg-slate-200' : 'w-[42%] bg-slate-500/70 group-hover:bg-slate-300'
                  }`}
                />
              </div>

              {/* Bottom Error Block */}
              <div className="w-full h-[112px] flex items-start justify-center">
                <div
                  style={{ height: `${errorHeight}px` }}
                  className={`w-full rounded-[6px] flex items-center justify-center font-mono-tabular text-[16px] font-medium transition-all duration-200 ${
                    isSelected
                      ? 'bg-gradient-to-b from-[#ff865c] to-[#f4683b] text-[#290d05] font-semibold active-coral-glow'
                      : 'bg-[#101319]/60 border border-dashed border-white/[0.14] text-[#ef7b57] group-hover:border-[#ff7c52]/40'
                  }`}
                >
                  {col.error}
                </div>
              </div>

              <span
                className={`mt-2 text-[11px] font-mono-tabular transition-colors ${
                  isSelected ? 'text-white' : 'text-slate-500 group-hover:text-slate-300'
                }`}
              >
                {col.label}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
