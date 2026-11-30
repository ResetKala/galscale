import React from 'react';
import { BookOpen, CheckSquare, Scale, ShieldAlert } from 'lucide-react';
import { ACTIVE_TEMPLATE } from '../engine/scoring';
import {
  getCapRuleLabel,
  getCategoryLabel,
  getItemLabel,
  getRubricGradeLabel,
  getTierLabel,
  getTierSummary,
  useI18n,
} from '../i18n';

export const TemplateGuideView: React.FC = () => {
  const { locale } = useI18n();

  return (
    <div className="space-y-4 pb-12">
      {/* Intro */}
      <section className="acg-panel border-l-4 border-l-[#e04868] p-5">
        <div className="flex items-center gap-2 font-score text-xs font-bold tracking-wider text-[#e04868] uppercase">
          <Scale className="h-4 w-4" />
          GalScale Standard v{ACTIVE_TEMPLATE.version}
        </div>
        <h1 className="mt-1 text-lg font-bold text-[#1c2434]">{ACTIVE_TEMPLATE.name}</h1>
        <p className="mt-1.5 text-xs leading-relaxed text-[#536078]">
          {ACTIVE_TEMPLATE.description}
        </p>
        <div className="mt-3 rounded border border-[#dfe4ec] bg-[#f8f9fc] p-3 font-score text-xs leading-relaxed text-[#1c2434]">
          核心六维固定权重合计 100（剧本 35 · 角色 20 · 作画 15 · 音乐 10 · 演出 10 · 系统 10）
          <br />
          条件模块：玩法 H（辅助 +10 / 核心 +25）、实用性 S（+8），按实际激活权重自动归一
          <br />
          最终分 = min(加权原始分, 触发的封顶上限)，同步换算 100 分制对应批评空间中央值
        </div>
      </section>

      {/* 6-tier Rubric Scale */}
      <section className="acg-panel p-5">
        <div className="mb-2.5 flex items-center gap-2">
          <CheckSquare className="h-4 w-4 text-[#1c2434]" />
          <h2 className="text-sm font-bold text-[#1c2434]">子项六档判据刻度（S–F）</h2>
        </div>
        <p className="mb-3 text-xs text-[#536078]">
          每个评价子项均内置 6 档具体场景判据，评分时直接按实际体验选定档位，并支持 ±0.2 细调。
        </p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {ACTIVE_TEMPLATE.rubricScale.map((item) => {
            const gText = getRubricGradeLabel(item.grade, locale);
            return (
              <div
                key={item.grade}
                className="flex items-center justify-between rounded border border-[#dfe4ec] bg-[#f8f9fc] px-3 py-2"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] font-score text-xs font-bold text-white"
                    style={{ backgroundColor: item.color }}
                  >
                    {item.grade}
                  </span>
                  <div>
                    <div className="text-xs font-bold text-[#1c2434]">{gText.label}</div>
                    <div className="text-[11px] text-[#536078]">{gText.shortDesc}</div>
                  </div>
                </div>
                <span className="font-score text-sm font-bold text-[#1c2434]">
                  {item.score.toFixed(1)}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3-Platform Calibrated Thresholds */}
      <section className="acg-panel p-5">
        <div className="mb-2.5 flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-[#1c2434]" />
          <h2 className="text-sm font-bold text-[#1c2434]">
            分数段对照（批评空间 / Bangumi / VNDB）
          </h2>
        </div>
        <p className="mb-3 text-xs text-[#536078]">
          <strong>6.8–7.4（68–74 分）</strong>对应商业平均及格线，<strong>8.0+</strong>进入佳作/名作区间，
          <strong>9.0+</strong>为极少数代表作级神作。
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dfe4ec] text-[#8490a6]">
                <th className="py-2 pr-3 font-semibold">定级</th>
                <th className="py-2 pr-3 font-semibold">GalScale 分段</th>
                <th className="py-2 pr-3 font-semibold">批评空间 (ES)</th>
                <th className="py-2 pr-3 font-semibold">Bangumi</th>
                <th className="py-2 pr-3 font-semibold">VNDB</th>
                <th className="py-2 font-semibold">说明</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf0f5]">
              {ACTIVE_TEMPLATE.tiers.map((tier) => (
                <tr key={tier.rank}>
                  <td className="py-2 pr-3">
                    <span
                      className="inline-block rounded-[3px] px-2 py-0.5 font-score font-bold text-white"
                      style={{ backgroundColor: tier.color }}
                    >
                      {tier.rank} · {getTierLabel(tier.rank, locale)}
                    </span>
                  </td>
                  <td className="py-2 pr-3 font-score font-bold text-[#1c2434]">
                    {tier.min.toFixed(1)}–{tier.max.toFixed(1)} ({Math.round(tier.min * 10)}–
                    {Math.round(tier.max * 10)})
                  </td>
                  <td className="py-2 pr-3 font-score font-medium text-[#1c2434]">
                    {tier.benchmarks.erogamescape}
                  </td>
                  <td className="py-2 pr-3 font-score font-medium text-[#1c2434]">
                    {tier.benchmarks.bangumi}
                  </td>
                  <td className="py-2 pr-3 font-score font-medium text-[#1c2434]">
                    {tier.benchmarks.vndb}
                  </td>
                  <td className="py-2 text-[#536078]">{getTierSummary(tier.rank, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Fixed Weight Table */}
      <section className="acg-panel p-5">
        <h2 className="mb-3 text-sm font-bold text-[#1c2434]">评价部门与固定权重</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dfe4ec] text-[#8490a6]">
                <th className="py-2 font-semibold">部门</th>
                <th className="py-2 font-semibold">权重</th>
                <th className="py-2 font-semibold">激活条件</th>
                <th className="py-2 font-semibold">
                  子项（共 {ACTIVE_TEMPLATE.categories.reduce((acc, c) => acc + c.items.length, 0)} 项）
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf0f5]">
              {ACTIVE_TEMPLATE.categories.map((cat) => (
                <tr key={cat.id} className="align-top">
                  <td className="py-2.5 pr-3 font-bold text-[#1c2434]">
                    {cat.code} {getCategoryLabel(cat.id, locale)}
                  </td>
                  <td className="py-2.5 pr-3 font-score font-bold text-[#e04868]">
                    {cat.weightByFlag
                      ? `aux ${cat.weightByFlag.values.aux} / core ${cat.weightByFlag.values.core}`
                      : `${cat.weight}%`}
                  </td>
                  <td className="py-2.5 pr-3 text-[#536078]">
                    {cat.applicableIf
                      ? `${cat.applicableIf.flag} ${
                          cat.applicableIf.equals !== undefined
                            ? `= ${String(cat.applicableIf.equals)}`
                            : `≠ ${String(cat.applicableIf.notEquals)}`
                        }`
                      : '核心常驻'}
                  </td>
                  <td className="py-2.5 leading-relaxed text-[#536078]">
                    {cat.items
                      .map((it) =>
                        it.applicableIf
                          ? `${it.id} ${getItemLabel(it.id, locale)} (${it.applicableIf.flag})`
                          : `${it.id} ${getItemLabel(it.id, locale)}`
                      )
                      .join('、')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Cap Rules */}
      <section className="acg-panel p-5">
        <div className="mb-3 flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-[#e04868]" />
          <h2 className="text-sm font-bold text-[#1c2434]">自动封顶规则</h2>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {ACTIVE_TEMPLATE.capRules.map((rule) => (
            <div key={rule.id} className="rounded border border-[#dfe4ec] bg-[#f8f9fc] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#1c2434]">
                  {getCapRuleLabel(rule.id, locale)}
                </span>
                <span className="rounded bg-[#fdf0f3] px-1.5 py-0.5 font-score text-[11px] font-bold text-[#c82348]">
                  {rule.kind === 'total_cap'
                    ? `总分 ≤ ${rule.maxScore.toFixed(1)}`
                    : `${rule.targetItemId} ≤ ${rule.maxScore.toFixed(1)}`}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[#536078]">{rule.description}</p>
            </div>
          ))}
          <div className="rounded border border-[#dfe4ec] bg-[#f8f9fc] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#1c2434]">
                任一大项低于 {ACTIVE_TEMPLATE.lowCategoryThreshold.toFixed(1)}（自动触发）
              </span>
              <span className="rounded bg-[#fdf0f3] px-1.5 py-0.5 font-score text-[11px] font-bold text-[#c82348]">
                大项分 + 2.8（H +2.3）
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[#536078]">
              防止存在严重短板的作品在加权平均下虚高；任意大项平均跌破 5.0 时自动生效。
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
