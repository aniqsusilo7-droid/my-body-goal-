import React, { useState } from 'react';
import { WeightLogPoint, sortWeightLogsChronologically } from '../utils/fitnessMath';

interface WeightGoalChartProps {
  entries: WeightLogPoint[];
  targetWeightKg: number;
  startWeightKg: number;
}

export const WeightGoalChart: React.FC<WeightGoalChartProps> = ({
  entries,
  targetWeightKg,
  startWeightKg,
}) => {
  const sorted = sortWeightLogsChronologically(entries);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  if (sorted.length === 0) {
    return (
      <div className="h-64 rounded-2xl border border-dashed border-indigo-200 dark:border-slate-800 bg-indigo-50/30 dark:bg-slate-900/40 flex flex-col items-center justify-center p-6 text-center">
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
          Belum Ada Data Grafik Berat Badan
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
          Catat berat badan harian Anda pada formulir di samping untuk melihat kurva progres menuju berat badan ideal ({targetWeightKg} kg).
        </p>
      </div>
    );
  }

  const allValues = [
    ...sorted.map((d) => d.weightKg),
    targetWeightKg,
    startWeightKg,
  ];
  const minVal = Math.floor(Math.min(...allValues) - 2);
  const maxVal = Math.ceil(Math.max(...allValues) + 2);
  const valueSpan = Math.max(4, maxVal - minVal);

  const width = 680;
  const height = 270;
  const padLeft = 48;
  const padRight = 28;
  const padTop = 26;
  const padBottom = 40;

  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const getX = (index: number) => {
    if (sorted.length === 1) return padLeft + plotW / 2;
    return padLeft + (index / (sorted.length - 1)) * plotW;
  };

  const getY = (val: number) => {
    const ratio = (val - minVal) / valueSpan;
    return padTop + plotH - ratio * plotH;
  };

  const points = sorted.map((entry, idx) => ({
    x: getX(idx),
    y: getY(entry.weightKg),
    entry,
    idx,
  }));

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const targetY = getY(targetWeightKg);
  const startY = getY(startWeightKg);
  const gridSteps = 4;
  const yTicks = Array.from({ length: gridSteps + 1 }, (_, i) => {
    const val = minVal + (valueSpan / gridSteps) * i;
    return Math.round(val * 10) / 10;
  });

  const activePoint =
    selectedIdx !== null && points[selectedIdx]
      ? points[selectedIdx]
      : points[points.length - 1];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs rounded-xl bg-gradient-to-r from-indigo-50 via-teal-50 to-emerald-50 dark:from-slate-800 dark:via-slate-800 dark:to-slate-800 border border-indigo-100 dark:border-slate-700/80 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-indigo-950 dark:text-slate-100">
            Titik Terpilih:{' '}
            <strong className="font-mono tabular-nums text-indigo-700 dark:text-indigo-300">
              {activePoint.entry.weightKg} kg
            </strong>{' '}
            ({activePoint.entry.dateStr})
          </span>
          {activePoint.entry.note && (
            <span className="text-slate-600 dark:text-slate-300">· {activePoint.entry.note}</span>
          )}
        </div>
        <div className="flex items-center gap-4 font-mono tabular-nums text-[11px] font-semibold">
          <span className="text-amber-700 dark:text-amber-400">
            Awal: {startWeightKg} kg
          </span>
          <span className="text-slate-400">·</span>
          <span className="text-emerald-700 dark:text-emerald-400">
            Target Ideal: {targetWeightKg} kg
          </span>
        </div>
      </div>

      <div className="w-full overflow-x-auto rounded-xl bg-gradient-to-b from-slate-50 to-white dark:from-slate-900 dark:to-slate-950 border border-slate-100 dark:border-slate-800/80 p-2">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none"
          role="img"
          aria-label={`Grafik progres berat badan dari ${sorted[0].weightKg} kg menuju target ${targetWeightKg} kg`}
        >
          <defs>
            <linearGradient id="weightAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.26" />
              <stop offset="55%" stopColor="#0d9488" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
            </linearGradient>
            <linearGradient id="weightLineGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#4f46e5" />
              <stop offset="50%" stopColor="#0d9488" />
              <stop offset="100%" stopColor="#059669" />
            </linearGradient>
          </defs>

          {/* Horizontal Y grid lines */}
          {yTicks.map((tickVal) => {
            const y = getY(tickVal);
            return (
              <g key={tickVal}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="currentColor"
                  className="text-slate-200/80 dark:text-slate-800"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 dark:fill-slate-400 text-[11px] font-mono tabular-nums"
                >
                  {tickVal}
                </text>
              </g>
            );
          })}

          {/* Starting Weight Reference Line */}
          <line
            x1={padLeft}
            y1={startY}
            x2={width - padRight}
            y2={startY}
            stroke="#f59e0b"
            strokeWidth="1.25"
            strokeDasharray="3 4"
            opacity="0.65"
          />

          {/* Ideal Goal Weight Target Line */}
          <line
            x1={padLeft}
            y1={targetY}
            x2={width - padRight}
            y2={targetY}
            stroke="#059669"
            strokeWidth="2"
            strokeDasharray="6 4"
          />
          <text
            x={width - padRight - 4}
            y={targetY - 7}
            textAnchor="end"
            className="fill-emerald-700 dark:fill-emerald-400 text-[11px] font-bold font-mono"
          >
            Target Ideal {targetWeightKg} kg
          </text>

          {/* Area fill under weight curve */}
          {areaPath && <path d={areaPath} fill="url(#weightAreaGrad)" />}

          {/* Weight Curve Path with Multi-Color Indigo-Teal-Emerald Gradient */}
          <path
            d={linePath}
            fill="none"
            stroke="url(#weightLineGrad)"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Interactive Data Nodes */}
          {points.map((pt) => {
            const isSelected = activePoint.idx === pt.idx;
            return (
              <g
                key={pt.entry.id}
                onClick={() => setSelectedIdx(pt.idx)}
                className="cursor-pointer"
              >
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={15}
                  fill="transparent"
                />
                {isSelected && (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={10}
                    fill="#0d9488"
                    opacity="0.2"
                  />
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSelected ? 6.5 : 5}
                  fill={isSelected ? '#059669' : '#ffffff'}
                  stroke={isSelected ? '#ffffff' : '#4f46e5'}
                  strokeWidth="2.75"
                />
                <text
                  x={pt.x}
                  y={pt.y - 11}
                  textAnchor="middle"
                  className={`text-[10px] font-mono tabular-nums font-bold ${
                    isSelected
                      ? 'fill-teal-800 dark:fill-teal-300'
                      : 'fill-slate-500 dark:fill-slate-400'
                  }`}
                >
                  {pt.entry.weightKg}
                </text>
                <text
                  x={pt.x}
                  y={height - 12}
                  textAnchor="middle"
                  className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono tabular-nums font-medium"
                >
                  {pt.entry.dateStr.slice(5)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
