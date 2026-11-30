import React from 'react';
import { ACTIVE_TEMPLATE } from '../engine/scoring';

export interface RadarAxis {
  id: string;
  label: string;
  value: number | null;
  compareValue?: number | null;
}

interface RadarChartProps {
  axes: RadarAxis[];
  primaryLabel?: string;
  compareLabel?: string;
  size?: number;
}

export const RadarChart: React.FC<RadarChartProps> = ({
  axes,
  primaryLabel = '标准分',
  compareLabel,
  size = 320,
}) => {
  const count = axes.length;
  if (count < 3) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-[#5b6475]">
        至少需要 3 个有效维度才可绘制雷达图
      </div>
    );
  }

  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.34;
  const passLine = ACTIVE_TEMPLATE.passLine;
  const lowThreshold = ACTIVE_TEMPLATE.lowCategoryThreshold;
  const angleFor = (index: number) => -Math.PI / 2 + (Math.PI * 2 * index) / count;

  const polygonPoints = (values: Array<number | null | undefined>) =>
    values
      .map((val, idx) => {
        const safeVal = Math.max(0, Math.min(10, val ?? 0));
        const r = (radius * safeVal) / 10;
        const a = angleFor(idx);
        return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
      })
      .join(' ');

  const ringPoints = (level: number) =>
    axes
      .map((_, idx) => {
        const r = (radius * level) / 10;
        const a = angleFor(idx);
        return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
      })
      .join(' ');

  const hasCompare = axes.some((a) => a.compareValue !== undefined);

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="w-full max-w-[340px] select-none overflow-visible"
        role="img"
        aria-label="多维评分雷达图"
      >
        {/* Concentric grid polygons */}
        {[2, 4, 6, 8, 10].map((level) => (
          <polygon
            key={level}
            points={ringPoints(level)}
            fill="none"
            stroke="#e2ddd2"
            strokeWidth={level === 10 ? 1.4 : 0.9}
          />
        ))}

        {/* Commercial pass line highlight (6.8) */}
        <polygon
          points={ringPoints(passLine)}
          fill="none"
          stroke="#2563eb"
          strokeOpacity={0.4}
          strokeDasharray="4 3"
          strokeWidth={1.1}
        />

        {/* Axis lines */}
        {axes.map((axis, idx) => {
          const a = angleFor(idx);
          const x2 = cx + radius * Math.cos(a);
          const y2 = cy + radius * Math.sin(a);
          return (
            <line
              key={axis.id}
              x1={cx}
              y1={cy}
              x2={x2}
              y2={y2}
              stroke="#e6e2d9"
              strokeWidth={1}
            />
          );
        })}

        {/* Scale numbers on top axis */}
        <text
          x={cx + 5}
          y={cy - (radius * passLine) / 10 + 4}
          fontSize="9"
          fill="#2563eb"
          opacity={0.85}
        >
          {passLine.toFixed(1)}
        </text>
        <text x={cx + 5} y={cy - radius + 4} fontSize="9.5" fill="#8b92a1" opacity={0.85}>
          10
        </text>

        {/* Compare polygon (optional) */}
        {hasCompare && (
          <polygon
            points={polygonPoints(axes.map((a) => a.compareValue))}
            fill="rgba(51, 70, 128, 0.16)"
            stroke="#334680"
            strokeWidth={2}
            strokeLinejoin="round"
          />
        )}

        {/* Primary polygon */}
        <polygon
          points={polygonPoints(axes.map((a) => a.value))}
          fill="rgba(217, 78, 59, 0.22)"
          stroke="#d94e3b"
          strokeWidth={2.2}
          strokeLinejoin="round"
        />

        {/* Data dots */}
        {axes.map((axis, idx) => {
          const a = angleFor(idx);
          const r1 = (radius * Math.max(0, Math.min(10, axis.value ?? 0))) / 10;
          const x1 = cx + r1 * Math.cos(a);
          const y1 = cy + r1 * Math.sin(a);

          const r2 =
            axis.compareValue !== undefined
              ? (radius * Math.max(0, Math.min(10, axis.compareValue ?? 0))) / 10
              : null;

          return (
            <g key={`dot-${axis.id}`}>
              {r2 !== null && (
                <circle
                  cx={cx + r2 * Math.cos(a)}
                  cy={cy + r2 * Math.sin(a)}
                  r={3.2}
                  fill="#334680"
                  stroke="#ffffff"
                  strokeWidth={1.2}
                />
              )}
              <circle
                cx={x1}
                cy={y1}
                r={3.8}
                fill={axis.value !== null && axis.value < lowThreshold ? '#dc2626' : '#d94e3b'}
                stroke="#ffffff"
                strokeWidth={1.5}
              />
            </g>
          );
        })}

        {/* Axis Labels */}
        {axes.map((axis, idx) => {
          const a = angleFor(idx);
          const labelR = radius + 28;
          const lx = cx + labelR * Math.cos(a);
          const ly = cy + labelR * Math.sin(a);
          const scoreStr = axis.value !== null ? axis.value.toFixed(1) : '--';

          return (
            <g key={`label-${axis.id}`}>
              <text
                x={lx}
                y={ly - 4}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="12"
                fontWeight="600"
                fill="#1c212b"
              >
                {axis.label}
              </text>
              <text
                x={lx}
                y={ly + 11}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="10.5"
                fontWeight="700"
                fill={axis.value !== null && axis.value < lowThreshold ? '#dc2626' : '#5b6475'}
                className="tabular-nums"
              >
                {hasCompare && axis.compareValue !== undefined
                  ? `${scoreStr} / ${axis.compareValue !== null ? axis.compareValue.toFixed(1) : '--'}`
                  : scoreStr}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Legend */}
      <div className="mt-1 flex flex-wrap items-center justify-center gap-4 text-xs text-[#5b6475]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#d94e3b]" />
          {primaryLabel}
        </span>
        {hasCompare && compareLabel && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#334680]" />
            {compareLabel}
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0 w-3 border-t border-dashed border-[#2563eb]" />
          {passLine.toFixed(1)} 商业及格线
        </span>
      </div>
    </div>
  );
};
