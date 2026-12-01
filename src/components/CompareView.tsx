import React, { useMemo, useState } from 'react';
import { GitCompareArrows } from 'lucide-react';
import { ACTIVE_TEMPLATE, calculateScore } from '../engine/scoring';
import {
  getCategoryLabel,
  getCategoryShort,
  getWorkTitle,
  useI18n,
} from '../i18n';
import type { RatedWorkRecord } from '../types/rating';
import { RadarChart } from './RadarChart';

interface CompareViewProps {
  records: RatedWorkRecord[];
  initialLeftId?: string;
}

export const CompareView: React.FC<CompareViewProps> = ({ records, initialLeftId }) => {
  const { locale, t } = useI18n();
  const [radarMode, setRadarMode] = useState<'absolute' | 'deviation'>('absolute');

  const ratedRecords = useMemo(
    () =>
      records.filter(
        (r) =>
          calculateScore({
            flags: r.work.flags,
            scores: r.rating.scores,
            caps: r.rating.caps,
          }).finalScore !== null
      ),
    [records]
  );

  const [leftId, setLeftId] = useState<string>(
    initialLeftId ?? ratedRecords[0]?.work.id ?? ''
  );
  const [rightId, setRightId] = useState<string>(
    ratedRecords.find((r) => r.work.id !== (initialLeftId ?? ratedRecords[0]?.work.id))?.work.id ??
      ratedRecords[0]?.work.id ??
      ''
  );

  const leftRecord = ratedRecords.find((r) => r.work.id === leftId) ?? ratedRecords[0];
  const rightRecord =
    ratedRecords.find((r) => r.work.id === rightId) ?? ratedRecords[1] ?? ratedRecords[0];

  const leftCalc = useMemo(
    () =>
      leftRecord
        ? calculateScore({
            flags: leftRecord.work.flags,
            scores: leftRecord.rating.scores,
            caps: leftRecord.rating.caps,
          })
        : null,
    [leftRecord]
  );

  const rightCalc = useMemo(
    () =>
      rightRecord
        ? calculateScore({
            flags: rightRecord.work.flags,
            scores: rightRecord.rating.scores,
            caps: rightRecord.rating.caps,
          })
        : null,
    [rightRecord]
  );

  if (ratedRecords.length < 2) {
    return (
      <div className="acg-panel border-dashed px-6 py-16 text-center">
        <GitCompareArrows className="mx-auto h-9 w-9 text-[#8490a6]" />
        <h2 className="mt-3 text-sm font-bold text-[#1c2434]">{t.compareNeedTwoTitle}</h2>
        <p className="mt-1 text-xs text-[#536078]">
          {t.compareNeedTwoDesc.replace('{count}', String(ratedRecords.length))}
        </p>
      </div>
    );
  }

  const unionCategories = ACTIVE_TEMPLATE.categories.filter((cat) => {
    const l = leftCalc?.categories.find((c) => c.id === cat.id);
    const r = rightCalc?.categories.find((c) => c.id === cat.id);
    return Boolean(l?.applicable || r?.applicable);
  });

  const radarAxes = unionCategories.map((cat) => {
    const l = leftCalc?.categories.find((c) => c.id === cat.id);
    const r = rightCalc?.categories.find((c) => c.id === cat.id);
    return {
      id: cat.id,
      label: getCategoryShort(cat.id, locale),
      value: l?.applicable ? l.score : null,
      compareValue: r?.applicable ? r.score : null,
    };
  });

  const leftTitle = leftRecord ? getWorkTitle(leftRecord.work, locale) : '';
  const rightTitle = rightRecord ? getWorkTitle(rightRecord.work, locale) : '';

  return (
    <div className="space-y-4 pb-12">
      {/* Selector Bar */}
      <section className="acg-panel grid gap-4 p-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#e04868]">
            <span className="h-2.5 w-2.5 rounded-[2px] bg-[#e04868]" />
            {t.compareWorkA}
          </label>
          <select
            value={leftRecord?.work.id ?? ''}
            onChange={(e) => setLeftId(e.target.value)}
            className="w-full rounded border border-[#dfe4ec] bg-[#f8f9fc] px-3 py-2 text-xs font-semibold text-[#1c2434] outline-none focus:border-[#e04868]"
          >
            {ratedRecords.map((r) => (
              <option key={r.work.id} value={r.work.id}>
                {getWorkTitle(r.work, locale)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#2f66b0]">
            <span className="h-2.5 w-2.5 rounded-[2px] bg-[#2f66b0]" />
            {t.compareWorkB}
          </label>
          <select
            value={rightRecord?.work.id ?? ''}
            onChange={(e) => setRightId(e.target.value)}
            className="w-full rounded border border-[#dfe4ec] bg-[#f8f9fc] px-3 py-2 text-xs font-semibold text-[#1c2434] outline-none focus:border-[#2f66b0]"
          >
            {ratedRecords.map((r) => (
              <option key={r.work.id} value={r.work.id}>
                {getWorkTitle(r.work, locale)}
              </option>
            ))}
          </select>
        </div>
      </section>

      {leftRecord && rightRecord && leftCalc && rightCalc && (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Overlaid Radar */}
          <section className="acg-panel p-4 lg:col-span-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-bold text-[#536078]">{t.radarHeading}</span>
              <div className="inline-flex rounded border border-[#dfe4ec] bg-[#f8f9fc] p-0.5">
                <button
                  type="button"
                  onClick={() => setRadarMode('absolute')}
                  className={`rounded-[3px] px-2 py-0.5 text-[10.5px] font-medium transition ${
                    radarMode === 'absolute'
                      ? 'bg-[#192236] text-white'
                      : 'text-[#536078] hover:text-[#1c2434]'
                  }`}
                >
                  {t.radarAbsolute}
                </button>
                <button
                  type="button"
                  onClick={() => setRadarMode('deviation')}
                  className={`rounded-[3px] px-2 py-0.5 text-[10.5px] font-medium transition ${
                    radarMode === 'deviation'
                      ? 'bg-[#e04868] text-white'
                      : 'text-[#536078] hover:text-[#1c2434]'
                  }`}
                >
                  {t.radarDeviation}
                </button>
              </div>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-2.5">
              <div className="rounded border border-[#f2cbd4] bg-[#fdf0f3] p-2.5">
                <div className="truncate text-[11px] font-bold text-[#e04868]">{leftTitle}</div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="font-score text-2xl font-bold text-[#1c2434]">
                    {leftCalc.score100 ?? '--'}
                    <span className="ml-0.5 text-xs font-normal text-[#8490a6]">
                      {t.ptsUnit}
                    </span>
                  </span>
                  <span className="font-score text-xs font-semibold text-[#536078]">
                    {leftCalc.finalScore?.toFixed(1) ?? '--'}
                  </span>
                </div>
              </div>
              <div className="rounded border border-[#cbd9ee] bg-[#eef3fa] p-2.5">
                <div className="truncate text-[11px] font-bold text-[#2f66b0]">{rightTitle}</div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="font-score text-2xl font-bold text-[#1c2434]">
                    {rightCalc.score100 ?? '--'}
                    <span className="ml-0.5 text-xs font-normal text-[#8490a6]">
                      {t.ptsUnit}
                    </span>
                  </span>
                  <span className="font-score text-xs font-semibold text-[#536078]">
                    {rightCalc.finalScore?.toFixed(1) ?? '--'}
                  </span>
                </div>
              </div>
            </div>

            <RadarChart
              axes={radarAxes}
              primaryLabel={leftTitle}
              compareLabel={rightTitle}
              mode={radarMode}
            />
          </section>

          {/* Category Delta Table */}
          <section className="acg-panel p-4 lg:col-span-7">
            <h3 className="mb-3 text-xs font-bold tracking-wider text-[#536078] uppercase">
              {t.compareTableTitle}
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#dfe4ec] text-[#8490a6]">
                    <th className="py-2 font-semibold">{t.compareColDim}</th>
                    <th className="py-2 text-right font-semibold text-[#e04868]">{leftTitle}</th>
                    <th className="py-2 text-right font-semibold text-[#2f66b0]">{rightTitle}</th>
                    <th className="py-2 text-right font-semibold">{t.compareColDelta}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#edf0f5] font-score">
                  {unionCategories.map((cat) => {
                    const l = leftCalc.categories.find((c) => c.id === cat.id);
                    const r = rightCalc.categories.find((c) => c.id === cat.id);
                    const ls = l?.applicable ? l.score : null;
                    const rs = r?.applicable ? r.score : null;
                    const delta = ls !== null && rs !== null ? ls - rs : null;

                    return (
                      <tr key={cat.id}>
                        <td className="py-2.5 font-sans font-semibold text-[#1c2434]">
                          <span className="mr-1.5 font-score text-[#8490a6]">{cat.code}</span>
                          {getCategoryLabel(cat.id, locale)}
                        </td>
                        <td className="py-2.5 text-right font-bold text-[#1c2434]">
                          {l?.applicable ? (ls !== null ? ls.toFixed(1) : '--') : t.compareOff}
                        </td>
                        <td className="py-2.5 text-right font-bold text-[#1c2434]">
                          {r?.applicable ? (rs !== null ? rs.toFixed(1) : '--') : t.compareOff}
                        </td>
                        <td className="py-2.5 text-right font-bold">
                          {delta !== null ? (
                            <span
                              className={
                                delta > 0.05
                                  ? 'text-[#e04868]'
                                  : delta < -0.05
                                    ? 'text-[#2f66b0]'
                                    : 'text-[#8490a6]'
                              }
                            >
                              {delta > 0 ? '+' : ''}
                              {delta.toFixed(1)}
                            </span>
                          ) : (
                            <span className="text-[#8490a6]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
