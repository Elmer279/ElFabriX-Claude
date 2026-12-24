import { useEffect, useId, useMemo, useState } from 'react';
import { TrendingUp } from 'lucide-react';
import { PerformancePoint, TimeRange } from '../types';

interface OverallPerformanceChartProps {
  range: TimeRange;
  onRangeChange: (range: TimeRange) => void;
  growthPct: number;
  headlineNote: string;
  points: PerformancePoint[];
}

const RANGES: TimeRange[] = ['Y', 'M', 'D', 'H'];

export function OverallPerformanceChart({
  range,
  onRangeChange,
  growthPct,
  headlineNote,
  points,
}: OverallPerformanceChartProps) {
  const uid = useId().replace(/:/g, '');
  const [activeIdx, setActiveIdx] = useState(Math.min(5, points.length - 1));
  const [windowOffset, setWindowOffset] = useState(1); // visual scrubber position (0..2)

  useEffect(() => {
    const peakIndex = points.reduce(
      (best, p, i) => (p.deltaPct > points[best].deltaPct ? i : best),
      0
    );
    setActiveIdx(peakIndex);
  }, [range, points]);

  const width = 680;
  const height = 250;
  const padTop = 36;
  const padBottom = 10;
  const chartHeight = height - padTop - padBottom;
  const stepWidth = width / points.length;

  const yForValue = (val: number) =>
    padTop + chartHeight - (Math.max(0, Math.min(100, val)) / 100) * chartHeight;

  // Build crisp stepped path matching reference (with slight rounded-like vertical transitions)
  const { strokePath, areaPath } = useMemo(() => {
    let d = '';
    points.forEach((p, idx) => {
      const xStart = idx * stepWidth;
      const xEnd = (idx + 1) * stepWidth;
      const y = yForValue(p.value);
      if (idx === 0) {
        d += `M ${xStart} ${y} L ${xEnd} ${y}`;
      } else {
        const prevY = yForValue(points[idx - 1].value);
        d += ` L ${xStart} ${prevY} L ${xStart} ${y} L ${xEnd} ${y}`;
      }
    });
    const area = `${d} L ${width} ${height} L 0 ${height} Z`;
    return { strokePath: d, areaPath: area };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points, stepWidth]);

  // Mini scrubber overview path
  const scrubberPath = useMemo(() => {
    const sw = 680 / points.length;
    let d = '';
    points.forEach((p, idx) => {
      const x0 = idx * sw;
      const x1 = (idx + 1) * sw;
      const y = 32 - (p.value / 100) * 20;
      if (idx === 0) {
        d += `M ${x0} ${y} L ${x1} ${y}`;
      } else {
        d += ` L ${x0} ${y} L ${x1} ${y}`;
      }
    });
    return d;
  }, [points]);

  const activePoint = points[activeIdx] ?? points[0];
  const activeBarX = activeIdx * stepWidth;
  const activeBarY = yForValue(activePoint.value);
  const activeBarW = Math.min(62, stepWidth * 0.64);
  const activeBarOffsetX = activeBarX + (stepWidth - activeBarW) / 2;

  // Callout floats to the left of active bar unless activeIdx is near the left edge
  const calloutOnLeft = activeIdx >= 2;
  const calloutLeftPct = calloutOnLeft
    ? ((activeBarOffsetX - 18) / width) * 100
    : ((activeBarOffsetX + activeBarW + 18) / width) * 100;

  return (
    <section
      className="flex flex-col"
      aria-label="Overall Performance"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4 mb-3">
        <div>
          <h2 className="font-display text-[19px] font-medium text-white tracking-tight">
            Overall Performance
          </h2>
          <div className="mt-1 flex items-center gap-2 text-[13px] text-slate-400">
            <span>{headlineNote}</span>
            <TrendingUp className="w-3.5 h-3.5 text-[#18f0ea]" aria-hidden="true" />
            <span className="font-mono-tabular font-medium text-slate-100">
              {growthPct}%
            </span>
          </div>
        </div>

        {/* Timeframe Segmented Switcher */}
        <div
          className="inline-flex items-center rounded-lg bg-[#141722] border border-white/[0.06] p-0.5"
          role="tablist"
          aria-label="Performance timeframe"
        >
          {RANGES.map((r) => {
            const isActive = r === range;
            return (
              <button
                key={r}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onRangeChange(r)}
                className={`px-3.5 py-1.5 text-[12px] font-mono-tabular font-medium rounded-md transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18f0ea]/60 ${
                  isActive
                    ? 'bg-[#28243c] text-white border border-[#8576f5]/55 shadow-[0_0_12px_rgba(133,118,245,0.28)]'
                    : 'text-slate-400 hover:text-slate-100 border border-transparent'
                }`}
              >
                {r}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Stepped Area SVG Chart */}
      <div className="relative w-full h-[250px] sm:h-[268px] mt-1">
        {/* Contextual Floating Callout */}
        <div
          className="hidden sm:flex flex-col pointer-events-none absolute top-[18px] z-20 transition-all duration-200"
          style={{
            left: `${calloutLeftPct}%`,
            transform: calloutOnLeft ? 'translateX(-100%)' : 'translateX(0%)',
            textAlign: calloutOnLeft ? 'right' : 'left',
          }}
        >
          <div className="flex items-center gap-1.5 justify-end">
            <span className="font-display text-[32px] font-light leading-none tracking-tight text-slate-100 font-mono-tabular">
              {activePoint.deltaPct > 0 ? `${activePoint.deltaPct}%` : `${activePoint.deltaPct}%`}
            </span>
            <span
              className={`w-0 h-0 border-y-[4px] border-y-transparent ${
                calloutOnLeft
                  ? 'border-l-[5px] border-l-slate-200'
                  : 'order-first border-r-[5px] border-r-slate-200'
              }`}
              aria-hidden="true"
            />
          </div>
          <span className="text-[11.5px] text-slate-400 max-w-[140px] leading-snug mt-1">
            {activePoint.note}
          </span>
          <span className="text-[11px] font-mono-tabular text-[#18f0ea]/90 mt-0.5">
            {activePoint.runs} runs · {activePoint.successRate}% ok
          </span>
        </div>

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-full overflow-visible"
          preserveAspectRatio="none"
          role="img"
          aria-label={`Stepped performance chart for ${range} timeframe`}
        >
          <defs>
            {/* Vertical scanline hatch fill matching the reference */}
            <pattern
              id={`hatch-${uid}`}
              width="4"
              height="8"
              patternUnits="userSpaceOnUse"
            >
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="8"
                stroke="rgba(180, 200, 220, 0.22)"
                strokeWidth="1"
              />
            </pattern>

            <linearGradient id={`fade-mask-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="white" stopOpacity="1" />
              <stop offset="68%" stopColor="white" stopOpacity="0.35" />
              <stop offset="100%" stopColor="white" stopOpacity="0" />
            </linearGradient>

            <mask id={`area-fade-${uid}`}>
              <rect x="0" y="0" width={width} height={height} fill={`url(#fade-mask-${uid})`} />
            </mask>

            <linearGradient id={`cyan-bar-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1dfff7" stopOpacity="1" />
              <stop offset="28%" stopColor="#08cfd0" stopOpacity="0.9" />
              <stop offset="72%" stopColor="#065f66" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#080b0f" stopOpacity="0" />
            </linearGradient>

            <linearGradient id={`cap-bar-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0f2a30" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#125059" stopOpacity="0.9" />
            </linearGradient>

            <radialGradient id={`halo-${uid}`} cx="50%" cy="35%" r="55%">
              <stop offset="0%" stopColor="#18f0ea" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#18f0ea" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Subtle vertical reference hairlines */}
          {points.map((p, idx) => (
            <line
              key={`grid-${p.label}`}
              x1={idx * stepWidth}
              y1={padTop}
              x2={idx * stepWidth}
              y2={height}
              stroke="rgba(255,255,255,0.03)"
              strokeWidth="1"
            />
          ))}

          {/* Ambient glow behind active bar */}
          <ellipse
            cx={activeBarOffsetX + activeBarW / 2}
            cy={activeBarY + 34}
            rx={95}
            ry={110}
            fill={`url(#halo-${uid})`}
          />

          {/* Hatched stepped area fill */}
          <path
            d={areaPath}
            fill={`url(#hatch-${uid})`}
            mask={`url(#area-fade-${uid})`}
          />

          {/* Stepped crisp top stroke */}
          <path
            d={strokePath}
            fill="none"
            stroke="rgba(226, 232, 240, 0.55)"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />

          {/* Active Highlight Column (cap + glowing cyan body + hollow ring marker) */}
          <g className="transition-all duration-200">
            <rect
              x={activeBarOffsetX}
              y={Math.max(4, activeBarY - 38)}
              width={activeBarW}
              height={38}
              rx="6"
              fill={`url(#cap-bar-${uid})`}
              stroke="rgba(24, 240, 234, 0.35)"
              strokeWidth="1"
            />
            <rect
              x={activeBarOffsetX}
              y={activeBarY}
              width={activeBarW}
              height={height - activeBarY}
              rx="6"
              fill={`url(#cyan-bar-${uid})`}
            />
            {/* Top bright lip */}
            <rect
              x={activeBarOffsetX + 2}
              y={activeBarY}
              width={activeBarW - 4}
              height="3"
              rx="1.5"
              fill="#bafffc"
            />
            {/* Hollow ring indicator above step */}
            <circle
              cx={activeBarOffsetX + activeBarW / 2}
              cy={Math.max(18, activeBarY - 19)}
              r="5.5"
              fill="#0b1f24"
              stroke="#eefcf9"
              strokeWidth="2.4"
            />
          </g>

          {/* Transparent interactive hit columns */}
          {points.map((p, idx) => (
            <rect
              key={`hit-${p.label}`}
              x={idx * stepWidth}
              y={0}
              width={stepWidth}
              height={height}
              fill="transparent"
              className="cursor-pointer"
              onMouseEnter={() => setActiveIdx(idx)}
              onClick={() => setActiveIdx(idx)}
            />
          ))}
        </svg>
      </div>

      {/* Mini Timeline Scrubber Bar */}
      <div className="mt-2">
        <div
          className="relative h-9 rounded-lg bg-[#14151e] border border-white/[0.06] overflow-hidden cursor-pointer select-none"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = (e.clientX - rect.left) / rect.width;
            const nextIdx = Math.min(
              points.length - 1,
              Math.max(0, Math.floor(ratio * points.length))
            );
            setActiveIdx(nextIdx);
            setWindowOffset(Math.min(2, Math.max(0, ratio * 2)));
          }}
          role="slider"
          aria-label="Timeline scrubber window"
          aria-valuemin={0}
          aria-valuemax={points.length - 1}
          aria-valuenow={activeIdx}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') {
              setActiveIdx((i) => Math.min(points.length - 1, i + 1));
            } else if (e.key === 'ArrowLeft') {
              setActiveIdx((i) => Math.max(0, i - 1));
            }
          }}
        >
          <svg
            viewBox="0 0 680 36"
            className="w-full h-full"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d={`${scrubberPath} L 680 36 L 0 36 Z`}
              fill="rgba(148, 163, 184, 0.08)"
            />
            <path
              d={scrubberPath}
              fill="none"
              stroke="rgba(148, 163, 184, 0.3)"
              strokeWidth="1.2"
            />
          </svg>

          {/* Highlighted Bracket Selection Window */}
          <div
            className="absolute top-0.5 bottom-0.5 rounded-md border border-[#8576f5]/60 bg-[#8576f5]/[0.12] flex items-center justify-between px-1.5 transition-all duration-200 pointer-events-none"
            style={{
              width: '44%',
              left: `${Math.min(54, Math.max(2, windowOffset * 26))}%`,
            }}
          >
            <span className="w-[1.5px] h-4 bg-white/80 rounded-full" />
            <span className="w-[1.5px] h-4 bg-white/80 rounded-full" />
          </div>
        </div>

        {/* Axis Labels */}
        <div className="grid grid-cols-7 mt-2.5 px-1">
          {points.map((p, idx) => {
            const isActive = idx === activeIdx;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={`text-center text-[12px] font-mono-tabular transition-colors cursor-pointer ${
                  isActive ? 'text-white font-medium' : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact summary on small screens where floating callout is hidden */}
      <div className="sm:hidden mt-3 flex items-center justify-between text-[12px] text-slate-400 px-1">
        <span>{activePoint.note}</span>
        <span className="font-mono-tabular text-[#18f0ea]">
          {activePoint.deltaPct > 0 ? `+${activePoint.deltaPct}%` : `${activePoint.deltaPct}%`}
        </span>
      </div>
    </section>
  );
}
