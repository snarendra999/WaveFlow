/**
 * Lightweight, zero-dependency, responsive SVG chart primitives crafted for Weave's grand dashboards.
 * Crisp in both high-contrast light mode and glowing midnight-indigo dark mode.
 */
import { useState } from 'react';
import { formatINR } from '../../lib/format';

export interface DonutSegment {
  id: string;
  label: string;
  value: number;
  color: string;
}

interface DonutChartProps {
  segments: DonutSegment[];
  centerLabel: string;
  centerValue: string;
  size?: number;
  thickness?: number;
  emptyText?: string;
}

export function DonutChart({
  segments,
  centerLabel,
  centerValue,
  size = 210,
  thickness = 28,
  emptyText = 'No data',
}: DonutChartProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const positive = segments.filter((s) => s.value > 0);
  const total = positive.reduce((s, x) => s + x.value, 0);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const cx = size / 2;
  const cy = size / 2;

  const activeSeg = positive.find((s) => s.id === activeId) ?? null;

  let offset = 0;
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-6">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg
          viewBox={`0 0 ${size} ${size}`}
          className="h-full w-full -rotate-90 drop-shadow-sm"
          role="img"
          aria-label={centerLabel}
        >
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={thickness}
            className="text-slate-200 dark:text-indigo-950"
          />
          {total > 0 &&
            positive.map((seg) => {
              const frac = seg.value / total;
              const dash = frac * circumference;
              const gap = positive.length > 1 ? Math.min(3, dash * 0.15) : 0;
              const strokeDasharray = `${Math.max(0.5, dash - gap)} ${circumference}`;
              const dashOffset = -offset;
              offset += dash;
              const isActive = activeId === seg.id;

              return (
                <circle
                  key={seg.id}
                  cx={cx}
                  cy={cy}
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={isActive ? thickness + 6 : thickness}
                  strokeLinecap={positive.length === 1 ? 'butt' : 'round'}
                  strokeDasharray={strokeDasharray}
                  strokeDashoffset={dashOffset}
                  className="cursor-pointer transition-all duration-300"
                  onMouseEnter={() => setActiveId(seg.id)}
                  onMouseLeave={() => setActiveId(null)}
                  onClick={() => setActiveId(activeId === seg.id ? null : seg.id)}
                  opacity={activeId && !isActive ? 0.45 : 1}
                />
              );
            })}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--weave-text-muted)]">
            {activeSeg ? activeSeg.label : centerLabel}
          </span>
          <span className="mt-0.5 text-lg font-extrabold leading-tight text-[var(--weave-text)]">
            {activeSeg ? formatINR(activeSeg.value) : total > 0 ? centerValue : '₹0'}
          </span>
          {activeSeg && total > 0 && (
            <span className="text-[11px] font-bold" style={{ color: activeSeg.color }}>
              {Math.round((activeSeg.value / total) * 1000) / 10}%
            </span>
          )}
        </div>
      </div>

      <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
        {positive.length === 0 ? (
          <p className="col-span-full text-center text-sm text-[var(--weave-text-muted)]">
            {emptyText}
          </p>
        ) : (
          segments.map((seg) => {
            const pct = total > 0 ? Math.round((seg.value / total) * 1000) / 10 : 0;
            const isActive = activeId === seg.id;
            return (
              <button
                key={seg.id}
                type="button"
                onClick={() => setActiveId(isActive ? null : seg.id)}
                className={`flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
                  isActive
                    ? 'border-indigo-500 bg-indigo-50/70 dark:border-amber-400 dark:bg-indigo-900/50'
                    : 'border-[var(--weave-border)] bg-[var(--weave-bg)]/60 hover:border-slate-400'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full shadow-sm"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="truncate text-xs font-semibold">{seg.label}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-xs font-extrabold">{formatINR(seg.value)}</span>
                  <span className="block text-[10px] font-medium text-[var(--weave-text-muted)]">
                    {pct}%
                  </span>
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

export interface GroupedBarSeries {
  id: string;
  label: string;
  color: string;
  values: number[];
}

interface GroupedBarChartProps {
  labels: string[];
  series: GroupedBarSeries[];
  height?: number;
  formatValue?: (val: number) => string;
}

export function GroupedBarChart({
  labels,
  series,
  height = 190,
  formatValue = formatINR,
}: GroupedBarChartProps) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const allVals = series.flatMap((s) => s.values);
  const maxVal = Math.max(1, ...allVals);
  const chartHeight = height - 34;

  const activeIdx = selectedIdx !== null && selectedIdx < labels.length ? selectedIdx : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 text-xs">
        {series.map((s) => (
          <span key={s.id} className="inline-flex items-center gap-1.5 font-semibold">
            <span
              className="h-2.5 w-2.5 rounded-sm"
              style={{ backgroundColor: s.color }}
            />
            {s.label}
          </span>
        ))}
      </div>

      {activeIdx !== null && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold dark:border-indigo-700 dark:bg-indigo-950/70">
          <span className="font-extrabold text-indigo-900 dark:text-amber-300">
            {labels[activeIdx]}
          </span>
          {series.map((s) => (
            <span key={s.id} style={{ color: s.color }}>
              {s.label}: <strong className="text-[var(--weave-text)]">{formatValue(s.values[activeIdx] ?? 0)}</strong>
            </span>
          ))}
        </div>
      )}

      <div
        className="flex items-end justify-between gap-2 px-1"
        style={{ height }}
      >
        {labels.map((label, idx) => {
          const isSelected = activeIdx === idx;
          return (
            <button
              key={`${label}-${idx}`}
              type="button"
              onClick={() => setSelectedIdx(isSelected ? null : idx)}
              className={`group flex flex-1 flex-col items-center justify-end gap-1.5 rounded-xl px-1 pt-1 transition ${
                isSelected ? 'bg-indigo-50/80 dark:bg-white/5' : 'hover:bg-slate-100/70 dark:hover:bg-white/5'
              }`}
              style={{ height: '100%' }}
            >
              <div
                className="flex w-full items-end justify-center gap-1"
                style={{ height: chartHeight }}
              >
                {series.map((s) => {
                  const val = s.values[idx] ?? 0;
                  const pct = val > 0 ? Math.max(4, Math.round((val / maxVal) * 100)) : 2;
                  return (
                    <div
                      key={s.id}
                      className="w-full max-w-[18px] rounded-t-md transition-all duration-500"
                      style={{
                        height: `${pct}%`,
                        backgroundColor: s.color,
                        opacity: val > 0 ? 1 : 0.2,
                      }}
                    />
                  );
                })}
              </div>
              <span className="text-[11px] font-bold text-[var(--weave-text-muted)]">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface StackedBarChartProps {
  labels: string[];
  series: GroupedBarSeries[];
  height?: number;
  formatValue?: (val: number) => string;
}

export function StackedBarChart({
  labels,
  series,
  height = 190,
  formatValue = formatINR,
}: StackedBarChartProps) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const totals = labels.map((_, i) => series.reduce((sum, s) => sum + (s.values[i] ?? 0), 0));
  const maxTotal = Math.max(1, ...totals);
  const chartHeight = height - 34;
  const activeIdx = selectedIdx !== null && selectedIdx < labels.length ? selectedIdx : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 text-xs">
        {series.map((s) => (
          <span key={s.id} className="inline-flex items-center gap-1.5 font-semibold">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: s.color }} />
            {s.label}
          </span>
        ))}
      </div>

      {activeIdx !== null && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold dark:border-indigo-700 dark:bg-indigo-950/70">
          <span className="font-extrabold text-indigo-900 dark:text-amber-300">
            {labels[activeIdx]}: {formatValue(totals[activeIdx] ?? 0)}
          </span>
          {series.map((s) => (
            <span key={s.id} className="text-[var(--weave-text-muted)]">
              <span
                className="mr-1 inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: s.color }}
              />
              {s.label}: <strong className="text-[var(--weave-text)]">{formatValue(s.values[activeIdx] ?? 0)}</strong>
            </span>
          ))}
        </div>
      )}

      <div className="flex items-end justify-between gap-2 px-1" style={{ height }}>
        {labels.map((label, idx) => {
          const total = totals[idx] ?? 0;
          const totalPct = total > 0 ? Math.max(6, Math.round((total / maxTotal) * 100)) : 2;
          const isSelected = activeIdx === idx;
          return (
            <button
              key={`${label}-${idx}`}
              type="button"
              onClick={() => setSelectedIdx(isSelected ? null : idx)}
              className={`flex flex-1 flex-col items-center justify-end gap-1.5 rounded-xl px-1 pt-1 transition ${
                isSelected ? 'bg-indigo-50/80 dark:bg-white/5' : 'hover:bg-slate-100/70 dark:hover:bg-white/5'
              }`}
              style={{ height: '100%' }}
            >
              <div className="flex w-full items-end justify-center" style={{ height: chartHeight }}>
                <div
                  className="flex w-full max-w-[34px] flex-col-reverse overflow-hidden rounded-t-lg transition-all duration-500"
                  style={{
                    height: `${totalPct}%`,
                    backgroundColor: total === 0 ? 'rgba(148,163,184,0.22)' : 'transparent',
                  }}
                >
                  {series.map((s) => {
                    const v = s.values[idx] ?? 0;
                    if (v <= 0 || total <= 0) return null;
                    return (
                      <div
                        key={s.id}
                        style={{
                          height: `${(v / total) * 100}%`,
                          backgroundColor: s.color,
                        }}
                      />
                    );
                  })}
                </div>
              </div>
              <span className="text-[11px] font-bold text-[var(--weave-text-muted)]">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface AreaSparkChartProps {
  labels: string[];
  valuesA: number[];
  labelA: string;
  colorA: string;
  valuesB?: number[];
  labelB?: string;
  colorB?: string;
  height?: number;
}

export function AreaTrendChart({
  labels,
  valuesA,
  labelA,
  colorA,
  valuesB,
  labelB,
  colorB,
  height = 175,
}: AreaSparkChartProps) {
  const width = 360;
  const padX = 16;
  const padTop = 18;
  const padBottom = 28;
  const innerW = width - padX * 2;
  const innerH = height - padTop - padBottom;
  const maxVal = Math.max(1, ...valuesA, ...(valuesB ?? []));
  const gradId = `grad-${labelA.replace(/\W+/g, '')}`;

  const toPoints = (arr: number[]) =>
    arr.map((v, i) => {
      const x = arr.length > 1 ? padX + (i / (arr.length - 1)) * innerW : width / 2;
      const y = padTop + innerH - (v / maxVal) * innerH;
      return { x, y, v };
    });

  const ptsA = toPoints(valuesA);
  const lineA = ptsA.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaA = `${lineA} L ${ptsA[ptsA.length - 1]?.x ?? padX} ${(padTop + innerH).toFixed(1)} L ${ptsA[0]?.x ?? padX} ${(padTop + innerH).toFixed(1)} Z`;

  const ptsB = valuesB ? toPoints(valuesB) : [];
  const lineB = ptsB.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colorA }} />
          {labelA}
        </span>
        {labelB && colorB && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colorB }} />
            {labelB}
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full overflow-visible"
        role="img"
        aria-label={labelA}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={colorA} stopOpacity="0.38" />
            <stop offset="100%" stopColor={colorA} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0.25, 0.5, 0.75, 1].map((frac) => {
          const y = padTop + innerH * (1 - frac);
          return (
            <line
              key={frac}
              x1={padX}
              y1={y}
              x2={width - padX}
              y2={y}
              stroke="currentColor"
              strokeDasharray="3 4"
              className="text-slate-200 dark:text-slate-700/70"
            />
          );
        })}

        <path d={areaA} fill={`url(#${gradId})`} />
        <path d={lineA} fill="none" stroke={colorA} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

        {ptsB.length > 0 && colorB && (
          <path
            d={lineB}
            fill="none"
            stroke={colorB}
            strokeWidth="2.5"
            strokeDasharray="5 4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {ptsA.map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r="4" fill={colorA} stroke="#fff" strokeWidth="1.5" />
            <text
              x={p.x}
              y={height - 6}
              textAnchor="middle"
              className="fill-slate-500 text-[10px] font-bold dark:fill-slate-300"
            >
              {labels[i]}
            </text>
          </g>
        ))}
        {ptsB.map((p, i) => (
          <circle key={`b-${i}`} cx={p.x} cy={p.y} r="3.2" fill={colorB} stroke="#fff" strokeWidth="1.2" />
        ))}
      </svg>
    </div>
  );
}

interface ProgressRingProps {
  pct: number;
  label: string;
  sublabel?: string;
  color: string;
  size?: number;
}

export function ProgressRing({
  pct,
  label,
  sublabel,
  color,
  size = 82,
}: ProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, pct));
  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const offset = circ * (1 - clamped / 100);

  return (
    <div className="flex flex-col items-center text-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full -rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={stroke}
            className="text-slate-200 dark:text-indigo-950"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            className="transition-all duration-700"
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-sm font-extrabold">
          {Math.round(clamped)}%
        </span>
      </div>
      <span className="mt-1.5 text-xs font-bold leading-tight">{label}</span>
      {sublabel && (
        <span className="text-[10px] text-[var(--weave-text-muted)]">{sublabel}</span>
      )}
    </div>
  );
}
