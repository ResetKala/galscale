import React from 'react';
import { BookOpen, CheckSquare, Scale, ShieldAlert } from 'lucide-react';
import { ACTIVE_TEMPLATE } from '../engine/scoring';

export const TemplateGuideView: React.FC = () => {
  return (
    <div className="space-y-6 pb-12">
      {/* Intro */}
      <section className="rounded-2xl border border-[#e3dfd6] bg-white p-6">
        <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-[#d94e3b] uppercase">
          <Scale className="h-4 w-4" />
          GalScale Standard v{ACTIVE_TEMPLATE.version} · 三站对齐标尺
        </div>
        <h1 className="mt-1.5 text-xl font-extrabold text-[#1c212b]">{ACTIVE_TEMPLATE.name}</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5b6475]">
          {ACTIVE_TEMPLATE.description}
        </p>
        <div className="mt-4 rounded-xl bg-[#f6f4ef] p-4 font-mono text-xs leading-relaxed text-[#1c212b]">
          六大核心维固定权重合计 100（剧本 35 · 角色 20 · 作画 15 · 音乐 10 · 演出 10 · 系统 10）
          <br />
          条件模块：玩法 H（辅助 +10 / 核心 +25）、成人场景 S（+8），按已开启权重自动归一
          <br />
          最终分 = min(加权原始分, 所有触发的封顶值)，同步换算为 100 分制（对齐批评空间口径）
        </div>
      </section>

      {/* 6-tier Rubric Scale */}
      <section className="rounded-2xl border border-[#e3dfd6] bg-white p-6">
        <div className="mb-3 flex items-center gap-2">
          <CheckSquare className="h-4 w-4 text-[#1c212b]" />
          <h2 className="text-base font-bold text-[#1c212b]">
            子项六档明确判定（S / A / B / C / D / F）
          </h2>
        </div>
        <p className="mb-3 text-xs text-[#5b6475]">
          每个子项均配有专属行为锚定描述，打分时只需直接选最符合体验的一档（并支持 ±0.2 微调），避免盲拖滑块纠结小数。
        </p>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {ACTIVE_TEMPLATE.rubricScale.map((item) => (
            <div
              key={item.grade}
              className="flex items-center justify-between rounded-xl border border-[#efece5] bg-[#faf8f4] p-3"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-sm font-black text-white"
                  style={{ backgroundColor: item.color }}
                >
                  {item.grade}
                </span>
                <div>
                  <div className="text-sm font-bold text-[#1c212b]">{item.label}</div>
                  <div className="text-[11px] text-[#5b6475]">{item.shortDesc}</div>
                </div>
              </div>
              <span className="font-mono text-sm font-extrabold text-[#1c212b] tabular-nums">
                {item.score.toFixed(1)}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* 3-Platform Calibrated Thresholds */}
      <section className="rounded-2xl border border-[#e3dfd6] bg-white p-6">
        <div className="mb-3 flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-[#1c212b]" />
          <h2 className="text-base font-bold text-[#1c212b]">
            分数阈值与三大社区对照（批评空间 / Bangumi / VNDB）
          </h2>
        </div>
        <p className="mb-3 text-xs text-[#5b6475]">
          以三大 Galgame 社区的真实中位数与口碑分界线为基准：<strong>6.8–7.4（68–74分）</strong>对应商业平均及格线，
          <strong>8.0+</strong>进入名作门槛，<strong>9.0+</strong>为极罕见的传世神作。
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#efece5] text-xs text-[#8b92a1]">
                <th className="py-2 pr-3 font-semibold">定级</th>
                <th className="py-2 pr-3 font-semibold">GalScale 分段</th>
                <th className="py-2 pr-3 font-semibold">批评空间 (ES)</th>
                <th className="py-2 pr-3 font-semibold">Bangumi</th>
                <th className="py-2 pr-3 font-semibold">VNDB</th>
                <th className="py-2 font-semibold">档位定义</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f2efe8] text-xs">
              {ACTIVE_TEMPLATE.tiers.map((tier) => (
                <tr key={tier.rank}>
                  <td className="py-2.5 pr-3">
                    <span
                      className="inline-block rounded-full px-2.5 py-0.5 font-bold text-white"
                      style={{ backgroundColor: tier.color }}
                    >
                      {tier.rank} · {tier.label}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 font-mono font-bold text-[#1c212b] tabular-nums">
                    {tier.min.toFixed(1)}–{tier.max.toFixed(1)} ({Math.round(tier.min * 10)}–
                    {Math.round(tier.max * 10)})
                  </td>
                  <td className="py-2.5 pr-3 font-medium text-[#1c212b]">
                    {tier.benchmarks.erogamescape}
                  </td>
                  <td className="py-2.5 pr-3 font-medium text-[#1c212b]">
                    {tier.benchmarks.bangumi}
                  </td>
                  <td className="py-2.5 pr-3 font-medium text-[#1c212b]">
                    {tier.benchmarks.vndb}
                  </td>
                  <td className="py-2.5 text-[#5b6475]">{tier.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Fixed Weight Table */}
      <section className="rounded-2xl border border-[#e3dfd6] bg-white p-6">
        <h2 className="mb-3 text-base font-bold text-[#1c212b]">Galgame 评价维度与固定权重</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#efece5] text-xs text-[#8b92a1]">
                <th className="py-2 font-semibold">大项</th>
                <th className="py-2 font-semibold">固定权重</th>
                <th className="py-2 font-semibold">激活条件</th>
                <th className="py-2 font-semibold">包含子项（共 {ACTIVE_TEMPLATE.categories.reduce((acc, c) => acc + c.items.length, 0)} 项）</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f2efe8]">
              {ACTIVE_TEMPLATE.categories.map((cat) => (
                <tr key={cat.id} className="align-top">
                  <td className="py-3 pr-3 font-bold text-[#1c212b]">
                    {cat.code} {cat.label}
                  </td>
                  <td className="py-3 pr-3 font-mono text-xs font-bold text-[#d94e3b] tabular-nums">
                    {cat.weightByFlag
                      ? `aux: ${cat.weightByFlag.values.aux} / core: ${cat.weightByFlag.values.core}`
                      : `${cat.weight}%`}
                  </td>
                  <td className="py-3 pr-3 text-xs text-[#5b6475]">
                    {cat.applicableIf
                      ? `${cat.applicableIf.flag} ${
                          cat.applicableIf.equals !== undefined
                            ? `= ${String(cat.applicableIf.equals)}`
                            : `≠ ${String(cat.applicableIf.notEquals)}`
                        }`
                      : '核心维度（常驻）'}
                  </td>
                  <td className="py-3 text-xs leading-relaxed text-[#5b6475]">
                    {cat.items
                      .map((it) =>
                        it.applicableIf
                          ? `${it.id} ${it.label} (${it.applicableIf.flag})`
                          : `${it.id} ${it.label}`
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
      <section className="rounded-2xl border border-[#e3dfd6] bg-white p-6">
        <div className="mb-3 flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-[#d94e3b]" />
          <h2 className="text-base font-bold text-[#1c212b]">自动封顶规则</h2>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {ACTIVE_TEMPLATE.capRules.map((rule) => (
            <div key={rule.id} className="rounded-xl border border-[#efece5] bg-[#faf8f4] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-[#1c212b]">{rule.label}</span>
                <span className="rounded bg-red-50 px-2 py-0.5 font-mono text-xs font-bold text-red-700">
                  {rule.kind === 'total_cap'
                    ? `总分 ≤ ${rule.maxScore.toFixed(1)}`
                    : `${rule.targetItemId} ≤ ${rule.maxScore.toFixed(1)}`}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#5b6475]">{rule.description}</p>
            </div>
          ))}
          <div className="rounded-xl border border-[#efece5] bg-[#faf8f4] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-[#1c212b]">
                任一大项低于 {ACTIVE_TEMPLATE.lowCategoryThreshold.toFixed(1)}（自动触发）
              </span>
              <span className="rounded bg-red-50 px-2 py-0.5 font-mono text-xs font-bold text-red-700">
                大项分 + 2.8（H 为 +2.3）
              </span>
            </div>
            <p className="mt-1 text-xs text-[#5b6475]">
              防止存在灾难性短板的作品在加权平均下虚高；当任意大项平均分跌破 5.0 时自动封顶。
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
