import React, { useMemo, useState } from 'react';
import { GitCompareArrows } from 'lucide-react';
import { ACTIVE_TEMPLATE, calculateScore } from '../engine/scoring';
import type { RatedWorkRecord } from '../types/rating';
import { RadarChart } from './RadarChart';

interface CompareViewProps {
  records: RatedWorkRecord[];
  initialLeftId?: string;
}

export const CompareView: React.FC<CompareViewProps> = ({ records, initialLeftId }) => {
  const [leftId, setLeftId] = useState<string>(initialLeftId ?? records[0]?.work.id ?? '');
  const [rightId, setRightId] = useState<string>(
    records.find((r) => r.work.id !== (initialLeftId ?? records[0]?.work.id))?.work.id ??
      records[0]?.work.id ??
      ''
  );

  const leftRecord = records.find((r) => r.work.id === leftId);
  const rightRecord = records.find((r) => r.work.id === rightId);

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

  if (records.length < 2) {
    return (
      <div className="rounded-2xl border border-dashed border-[#d8d3c8] bg-white px-6 py-16 text-center">
        <GitCompareArrows className="mx-auto h-10 w-10 text-[#a39d90]" />
        <h2 className="mt-3 text-base font-bold text-[#1c212b]">至少需要 2 部已评分作品</h2>
        <p className="mt-1 text-xs text-[#5b6475]">
          新建并保存两部作品的评分后，即可在此叠加双雷达图并逐项对比差异。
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
      label: cat.shortLabel,
      value: l?.applicable ? l.score : null,
      compareValue: r?.applicable ? r.score : null,
    };
  });

  return (
    <div className="space-y-5 pb-12">
      {/* Selector Bar */}
      <section className="grid gap-4 rounded-2xl border border-[#e3dfd6] bg-white p-5 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#d94e3b]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#d94e3b]" />
            作品 A（朱红线）
          </label>
          <select
            value={leftId}
            onChange={(e) => setLeftId(e.target.value)}
            className="w-full rounded-xl border border-[#d8d3c8] bg-[#faf8f4] px-3 py-2.5 text-sm font-semibold text-[#1c212b] outline-none focus:border-[#d94e3b]"
          >
            {records.map((r) => (
              <option key={r.work.id} value={r.work.id}>
                {r.work.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#334680]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#334680]" />
            作品 B（靛蓝线）
          </label>
          <select
            value={rightId}
            onChange={(e) => setRightId(e.target.value)}
            className="w-full rounded-xl border border-[#d8d3c8] bg-[#faf8f4] px-3 py-2.5 text-sm font-semibold text-[#1c212b] outline-none focus:border-[#334680]"
          >
            {records.map((r) => (
              <option key={r.work.id} value={r.work.id}>
                {r.work.title}
              </option>
            ))}
          </select>
        </div>
      </section>

      {leftRecord && rightRecord && leftCalc && rightCalc && (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Overlaid Radar */}
          <section className="rounded-2xl border border-[#e3dfd6] bg-white p-5 lg:col-span-5">
            <div className="mb-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[#f5d3ce] bg-[#fdebe8]/50 p-3">
                <div className="truncate text-xs font-bold text-[#d94e3b]">
                  {leftRecord.work.title}
                </div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-3xl font-black text-[#1c212b] tabular-nums">
                    {leftCalc.finalScore?.toFixed(1) ?? '--'}
                  </span>
                  <span className="text-xs font-semibold text-[#5b6475]">
                    {leftCalc.tier ? `${leftCalc.tier.rank} · ${leftCalc.tier.label}` : ''}
                  </span>
                </div>
              </div>
              <div className="rounded-xl border border-[#cfd9ee] bg-[#eef2fa]/70 p-3">
                <div className="truncate text-xs font-bold text-[#334680]">
                  {rightRecord.work.title}
                </div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-3xl font-black text-[#1c212b] tabular-nums">
                    {rightCalc.finalScore?.toFixed(1) ?? '--'}
                  </span>
                  <span className="text-xs font-semibold text-[#5b6475]">
                    {rightCalc.tier ? `${rightCalc.tier.rank} · ${rightCalc.tier.label}` : ''}
                  </span>
                </div>
              </div>
            </div>

            <RadarChart
              axes={radarAxes}
              primaryLabel={leftRecord.work.title}
              compareLabel={rightRecord.work.title}
            />
          </section>

          {/* Category Delta Table */}
          <section className="rounded-2xl border border-[#e3dfd6] bg-white p-5 lg:col-span-7">
            <h3 className="mb-3 text-sm font-bold text-[#1c212b]">各大项分数对比</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#efece5] text-xs text-[#8b92a1]">
                    <th className="py-2 font-semibold">维度</th>
                    <th className="py-2 text-right font-semibold text-[#d94e3b]">作品 A</th>
                    <th className="py-2 text-right font-semibold text-[#334680]">作品 B</th>
                    <th className="py-2 text-right font-semibold">差值 (A - B)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f2efe8] tabular-nums">
                  {unionCategories.map((cat) => {
                    const l = leftCalc.categories.find((c) => c.id === cat.id);
                    const r = rightCalc.categories.find((c) => c.id === cat.id);
                    const ls = l?.applicable ? l.score : null;
                    const rs = r?.applicable ? r.score : null;
                    const delta = ls !== null && rs !== null ? ls - rs : null;

                    return (
                      <tr key={cat.id}>
                        <td className="py-2.5 font-semibold text-[#1c212b]">
                          <span className="mr-1.5 font-mono text-xs text-[#8b92a1]">
                            {cat.code}
                          </span>
                          {cat.label}
                        </td>
                        <td className="py-2.5 text-right font-bold text-[#1c212b]">
                          {l?.applicable ? (ls !== null ? ls.toFixed(1) : '--') : '未开启'}
                        </td>
                        <td className="py-2.5 text-right font-bold text-[#1c212b]">
                          {r?.applicable ? (rs !== null ? rs.toFixed(1) : '--') : '未开启'}
                        </td>
                        <td className="py-2.5 text-right font-mono text-xs font-bold">
                          {delta !== null ? (
                            <span
                              className={
                                delta > 0.05
                                  ? 'text-[#d94e3b]'
                                  : delta < -0.05
                                    ? 'text-[#334680]'
                                    : 'text-[#8b92a1]'
                              }
                            >
                              {delta > 0 ? '+' : ''}
                              {delta.toFixed(1)}
                            </span>
                          ) : (
                            <span className="text-[#a39d90]">—</span>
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
