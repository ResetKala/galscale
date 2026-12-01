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
  mode?: 'absolute' | 'deviation';
}

function meanOf(values: Array<number | null | undefined>): number | null {
  const valid = values.filter((v): v is number => typeof v === 'number' && !Number.isNaN(v));
  if (valid.length === 0) return null;
  return valid.reduce((a, b) => a + b, 0) / valid.length;
}

function deviationRatio(delta: number): number {
  const clamped = Math.max(-2.5, Math.min(2.5, delta));
  // Center baseline (±0.0) sits at 0.54 of radius; [-2.5, +2.5] spans [0.08, 1.0]
  return 0.54 + (clamped / 2.5) * 0.46;
}

export const RadarChart: React.FC<RadarChartProps> = ({
  axes,
  primaryLabel,
  compareLabel,
  size = 300,
  compact = false,
  mode = 'absolute',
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

  const isDeviation = mode === 'deviation';
  const primaryMean = meanOf(axes.map((a) => a.value));
  const compareMean = meanOf(axes.map((a) => a.compareValue));

  const radiusForRatio = (ratio: number) => radius * Math.max(0.05, Math.min(1, ratio));

  const ringPoints = (ratio: number) =>
    axes
      .map((_, idx) => {
        const r = radius * ratio;
        const a = angleFor(idx);
        return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
      })
      .join(' ');

  const getValueRatio = (val: number | null | undefined, mean: number | null) => {
    if (val === null || val === undefined) {
      return isDeviation ? 0.54 : 0;
    }
    if (isDeviation && mean !== null) {
      return deviationRatio(val - mean);
    }
    return Math.max(0, Math.min(10, val)) / 10;
  };

  const polygonPoints = (
    values: Array<number | null | undefined>,
    mean: number | null
  ) =>
    values
      .map((val, idx) => {
        const r = radiusForRatio(getValueRatio(val, mean));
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
        {/* Grid rings */}
        {isDeviation
          ? [0.172, 0.356, 0.54, 0.724, 1.0].map((ratio, idx) => (
              <polygon
                key={idx}
                points={ringPoints(ratio)}
                fill="none"
                stroke={idx === 2 ? '#2f66b0' : '#d5dce7'}
                strokeOpacity={idx === 2 ? 0.7 : 1}
                strokeDasharray={idx === 2 ? '4 3' : undefined}
                strokeWidth={idx === 2 ? 1.3 : idx === 4 ? 1.2 : 0.85}
              />
            ))
          : [2, 4, 6, 8, 10].map((level) => (
              <polygon
                key={level}
                points={ringPoints(level / 10)}
                fill="none"
                stroke="#d5dce7"
                strokeWidth={level === 10 ? 1.3 : 0.85}
              />
            ))}

        {/* Absolute pass line */}
        {!isDeviation && (
          <polygon
            points={ringPoints(passLine / 10)}
            fill="none"
            stroke="#2f66b0"
            strokeOpacity={0.5}
            strokeDasharray="3 3"
            strokeWidth={1.1}
          />
        )}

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
              stroke="#dfe4ec"
              strokeWidth={1}
            />
          );
        })}

        {/* Scale Reference Text */}
        {isDeviation ? (
          <>
            <text
              x={cx + 4}
              y={cy - radius * 0.54 + 3}
              fontSize="8.5"
              fill="#2f66b0"
              className="font-score"
            >
              ±0.0
            </text>
            <text
              x={cx + 4}
              y={cy - radius + 4}
              fontSize="8.5"
              fill="#8490a6"
              className="font-score"
            >
              +2.5
            </text>
          </>
        ) : (
          <>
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
          </>
        )}

        {/* Compare polygon */}
        {hasCompare && (
          <polygon
            points={polygonPoints(
              axes.map((a) => a.compareValue),
              compareMean
            )}
            fill="rgba(47, 102, 176, 0.16)"
            stroke="#2f66b0"
            strokeWidth={1.8}
            strokeLinejoin="round"
          />
        )}

        {/* Primary polygon */}
        <polygon
          points={polygonPoints(
            axes.map((a) => a.value),
            primaryMean
          )}
          fill="rgba(224, 72, 104, 0.2)"
          stroke="#e04868"
          strokeWidth={2}
          strokeLinejoin="round"
        />

        {/* Data dots */}
        {axes.map((axis, idx) => {
          const a = angleFor(idx);
          const r1 = radiusForRatio(getValueRatio(axis.value, primaryMean));
          const x1 = cx + r1 * Math.cos(a);
          const y1 = cy + r1 * Math.sin(a);

          const r2 =
            axis.compareValue !== undefined
              ? radiusForRatio(getValueRatio(axis.compareValue, compareMean))
              : null;

          const primaryDelta =
            isDeviation && axis.value !== null && primaryMean !== null
              ? axis.value - primaryMean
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
                fill={
                  isDeviation
                    ? primaryDelta !== null && primaryDelta < -0.3
                      ? '#2f66b0'
                      : '#e04868'
                    : axis.value !== null && axis.value < lowThreshold
                      ? '#c82348'
                      : '#e04868'
                }
                stroke="#ffffff"
                strokeWidth={1.4}
              />
            </g>
          );
        })}

        {/* Axis Labels */}
        {axes.map((axis, idx) => {
          const a = angleFor(idx);
          const labelR = radius + 25;
          const lx = cx + labelR * Math.cos(a);
          const ly = cy + labelR * Math.sin(a);

          const formatValue = (val: number | null | undefined, mean: number | null) => {
            if (val === null || val === undefined) return '--';
            if (isDeviation && mean !== null) {
              const d = val - mean;
              return `${d >= 0 ? '+' : ''}${d.toFixed(1)}`;
            }
            return val.toFixed(1);
          };

          const primaryStr = formatValue(axis.value, primaryMean);
          const primaryDelta =
            isDeviation && axis.value !== null && primaryMean !== null
              ? axis.value - primaryMean
              : null;

          const valueColor = isDeviation
            ? primaryDelta === null
              ? '#8490a6'
              : primaryDelta >= 0.3
                ? '#c82348'
                : primaryDelta <= -0.3
                  ? '#2f66b0'
                  : '#536078'
            : axis.value !== null && axis.value < lowThreshold
              ? '#c82348'
              : '#536078';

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
                fill={valueColor}
                className="font-score"
              >
                {hasCompare && axis.compareValue !== undefined
                  ? `${primaryStr} / ${formatValue(axis.compareValue, compareMean)}`
                  : primaryStr}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Legend */}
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
          {isDeviation
            ? t.radarMeanBaseline
            : `${passLine.toFixed(1)} ${t.radarPassLine}`}
        </span>
      </div>
    </div>
  );
};
