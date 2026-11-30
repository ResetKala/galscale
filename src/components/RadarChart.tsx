import React from 'react';
import { ACTIVE_TEMPLATE } from '../engine/scoring';
import { useI18n } from '../i18n';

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
  compact?: boolean;
}

export const RadarChart: React.FC<RadarChartProps> = ({
  axes,
  primaryLabel,
  compareLabel,
  size = 300,
  compact = false,
}) => {
  const { t } = useI18n();
  const count = axes.length;
  if (count < 3) {
    return (
      <div className="flex h-48 items-center justify-center text-xs text-[#8490a6]">
        {t.radarMinAxes}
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
        className={`w-full select-none overflow-visible ${compact ? 'max-w-[260px]' : 'max-w-[320px]'}`}
        role="img"
        aria-label={t.radarHeading}
      >
        {[2, 4, 6, 8, 10].map((level) => (
          <polygon
            key={level}
            points={ringPoints(level)}
            fill="none"
            stroke="#d5dce7"
            strokeWidth={level === 10 ? 1.3 : 0.85}
          />
        ))}

        <polygon
          points={ringPoints(passLine)}
          fill="none"
          stroke="#2f66b0"
          strokeOpacity={0.45}
          strokeDasharray="3 3"
          strokeWidth={1.1}
        />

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
              stroke="#dfe4ec"
              strokeWidth={1}
            />
          );
        })}

        <text
          x={cx + 4}
          y={cy - (radius * passLine) / 10 + 3}
          fontSize="8.5"
          fill="#2f66b0"
          opacity={0.9}
          className="font-score"
        >
          {passLine.toFixed(1)}
        </text>
        <text
          x={cx + 4}
          y={cy - radius + 4}
          fontSize="9"
          fill="#8490a6"
          className="font-score"
        >
          10
        </text>

        {hasCompare && (
          <polygon
            points={polygonPoints(axes.map((a) => a.compareValue))}
            fill="rgba(47, 102, 176, 0.16)"
            stroke="#2f66b0"
            strokeWidth={1.8}
            strokeLinejoin="round"
          />
        )}

        <polygon
          points={polygonPoints(axes.map((a) => a.value))}
          fill="rgba(224, 72, 104, 0.2)"
          stroke="#e04868"
          strokeWidth={2}
          strokeLinejoin="round"
        />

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
                  r={3}
                  fill="#2f66b0"
                  stroke="#ffffff"
                  strokeWidth={1.2}
                />
              )}
              <circle
                cx={x1}
                cy={y1}
                r={3.4}
                fill={axis.value !== null && axis.value < lowThreshold ? '#c82348' : '#e04868'}
                stroke="#ffffff"
                strokeWidth={1.4}
              />
            </g>
          );
        })}

        {axes.map((axis, idx) => {
          const a = angleFor(idx);
          const labelR = radius + 25;
          const lx = cx + labelR * Math.cos(a);
          const ly = cy + labelR * Math.sin(a);
          const scoreStr = axis.value !== null ? axis.value.toFixed(1) : '--';

          return (
            <g key={`label-${axis.id}`}>
              <text
                x={lx}
                y={ly - 5}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="11"
                fontWeight="600"
                fill="#1c2434"
              >
                {axis.label}
              </text>
              <text
                x={lx}
                y={ly + 9}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="10.5"
                fontWeight="700"
                fill={axis.value !== null && axis.value < lowThreshold ? '#c82348' : '#536078'}
                className="font-score"
              >
                {hasCompare && axis.compareValue !== undefined
                  ? `${scoreStr} / ${axis.compareValue !== null ? axis.compareValue.toFixed(1) : '--'}`
                  : scoreStr}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="mt-1 flex flex-wrap items-center justify-center gap-3 text-[11px] text-[#536078]">
        {primaryLabel && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-xs bg-[#e04868]" />
            {primaryLabel}
          </span>
        )}
        {hasCompare && compareLabel && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-xs bg-[#2f66b0]" />
            {compareLabel}
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0 w-3 border-t border-dashed border-[#2f66b0]" />
          {passLine.toFixed(1)} {t.radarPassLine}
        </span>
      </div>
    </div>
  );
};
