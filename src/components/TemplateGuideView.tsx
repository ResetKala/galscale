import React from 'react';
import { BookOpen, CheckSquare, Database, Scale, ShieldAlert, TrendingUp } from 'lucide-react';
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
          基础均分 = Σ(大项分 × 权重) ÷ Σ(已激活大项权重)（核心六维固定合计 100）
          <br />
          长板加成 = min(0.8, Σ 权重占比 × ((大项分 − 7.5) ÷ 2.5)^1.6 × 1.15)（仅对 &gt;7.5 的优势项生效）
          <br />
          最终分 = min(基础均分 + 长板加成, 触发的封顶上限)
        </div>
      </section>

      {/* Peak Bonus & Wide Scale Explanation */}
      <section className="acg-panel p-5">
        <div className="mb-2.5 flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-[#e04868]" />
          <h2 className="text-sm font-bold text-[#1c2434]">
            为什么 v3.0 能拉开区分度与长短板？
          </h2>
        </div>
        <div className="grid gap-3 text-xs leading-relaxed text-[#536078] sm:grid-cols-3">
          <div className="rounded border border-[#dfe4ec] bg-[#f8f9fc] p-3">
            <div className="font-bold text-[#1c2434]">1. 宽刻度 + 5.8 合格线</div>
            <p className="mt-1">
              将商业平均合格线定在 <strong>5.8 (C)</strong>，非主打项如实给 4.2–5.8，只有真正出彩的维度才会拉升到 8.2–9.5，告别全员 8–9 分扎堆。
            </p>
          </div>
          <div className="rounded border border-[#dfe4ec] bg-[#f8f9fc] p-3">
            <div className="font-bold text-[#1c2434]">2. 长板加成机制</div>
            <p className="mt-1">
              超过 <strong>7.5</strong> 的突出强项会提供最高 <strong>+0.8</strong> 的长板溢价。你可以放心给古董 UI/普通作画打 5.0–5.8，神作总分依然会高于全项 7.0 的平庸水桶作。
            </p>
          </div>
          <div className="rounded border border-[#dfe4ec] bg-[#f8f9fc] p-3">
            <div className="font-bold text-[#1c2434]">3. 客观检查点 + 相对视图</div>
            <p className="mt-1">
              在作画、演出、系统判据中加入现代 QoL 与动态演出客观标尺，并在雷达图提供「<strong>长短板视图</strong>」（以本作均分为中心圆），一眼看清强弱差异。
            </p>
          </div>
        </div>
      </section>

      {/* 6-tier Rubric Scale */}
      <section className="acg-panel p-5">
        <div className="mb-2.5 flex items-center gap-2">
          <CheckSquare className="h-4 w-4 text-[#1c2434]" />
          <h2 className="text-sm font-bold text-[#1c2434]">子项六档判据刻度（2.0–9.5）</h2>
        </div>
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

      {/* Independent GalScale Tiers + External Metric Explanation */}
      <section className="acg-panel p-5">
        <div className="mb-2.5 flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-[#1c2434]" />
          <h2 className="text-sm font-bold text-[#1c2434]">GalScale 独立定级区间</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dfe4ec] text-[#8490a6]">
                <th className="py-2 pr-3 font-semibold">定级</th>
                <th className="py-2 pr-3 font-semibold">分值区间</th>
                <th className="py-2 font-semibold">定位说明</th>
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
                    {Math.round(tier.max * 10)} 分)
                  </td>
                  <td className="py-2 text-[#536078]">{getTierSummary(tier.rank, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3-Site Authoritative Metrics Note */}
      <section className="acg-panel p-5">
        <div className="mb-2.5 flex items-center gap-2">
          <Database className="h-4 w-4 text-[#2f66b0]" />
          <h2 className="text-sm font-bold text-[#1c2434]">
            外站数据参考口径说明（不与 GalScale 做强制换算）
          </h2>
        </div>
        <div className="grid gap-2.5 text-xs text-[#536078] sm:grid-cols-3">
          <div className="rounded border border-[#dfe4ec] bg-[#f8f9fc] p-3">
            <div className="font-bold text-[#1c2434]">批评空间 (ErogameScape)</div>
            <p className="mt-1 leading-relaxed">
              最权威排名指标为 <strong>中央值（median）</strong> + 有效样本数{' '}
              <strong>count2</strong>（抗极端厨黑刷分）；另有截尾修正均值{' '}
              <code className="font-score">average2</code> 与离散度{' '}
              <code className="font-score">stdev</code> 辅助参考。
            </p>
          </div>
          <div className="rounded border border-[#dfe4ec] bg-[#f8f9fc] p-3">
            <div className="font-bold text-[#1c2434]">Bangumi (番组计划)</div>
            <p className="mt-1 leading-relaxed">
              采用 1–10 分加权均值（<code className="font-score">rating.score</code>）与全站排名（<code className="font-score">rank</code>）。注意：Bangumi 匿名 API 默认屏蔽 R18（NSFW）条目，需在「录入作品 → Bangumi」中填入个人 Access Token 方可检索 R18 条目。
            </p>
          </div>
          <div className="rounded border border-[#dfe4ec] bg-[#f8f9fc] p-3">
            <div className="font-bold text-[#1c2434]">VNDB</div>
            <p className="mt-1 leading-relaxed">
              采用贝叶斯加权分（<code className="font-score">rating</code>），消除冷门低票数偏差，偏向国际/英化视觉小说玩家口径。
            </p>
          </div>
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
                大项分 + 3.0（H +2.5）
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[#536078]">
              防止存在严重短板的作品虚高；任意大项平均低于 4.2 时自动触发总分封顶。
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
