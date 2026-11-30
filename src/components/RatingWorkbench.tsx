import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Eye,
  Minus,
  Plus,
  RotateCcw,
  Settings2,
  ShieldAlert,
} from 'lucide-react';
import {
  ACTIVE_TEMPLATE,
  calculateScore,
  clampScore,
  evaluateFlagCondition,
  matchRubricGrade,
} from '../engine/scoring';
import type {
  CompletionLevel,
  RatedWorkRecord,
  RatingEntry,
  SubItemTemplate,
} from '../types/rating';

interface RatingWorkbenchProps {
  record: RatedWorkRecord;
  onUpdateRating: (nextRating: RatingEntry) => void;
  onEditWorkMeta: () => void;
  onOpenDetail: () => void;
  onBack: () => void;
}

const COMPLETION_OPTIONS: Array<{ value: CompletionLevel; label: string; hint: string }> = [
  { value: 'all_routes', label: '全线通关', hint: '已通全部主要/隐藏线' },
  { value: 'main_route', label: '主线通关', hint: '已打通核心主线或 TE' },
  { value: 'partial', label: '部分体验', hint: '玩了部分路线或中途弃坑' },
];

export const RatingWorkbench: React.FC<RatingWorkbenchProps> = ({
  record,
  onUpdateRating,
  onEditWorkMeta,
  onOpenDetail,
  onBack,
}) => {
  const { work, rating } = record;
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const calc = useMemo(
    () =>
      calculateScore({
        flags: work.flags,
        scores: rating.scores,
        caps: rating.caps,
      }),
    [work.flags, rating.scores, rating.caps]
  );

  const setItemScore = (itemId: string, val: number | null) => {
    onUpdateRating({
      ...rating,
      scores: {
        ...rating.scores,
        [itemId]: val === null ? null : clampScore(val),
      },
      updatedAt: new Date().toISOString(),
    });
  };

  const nudgeItemScore = (itemId: string, current: number | null, delta: number) => {
    const base = current ?? ACTIVE_TEMPLATE.passLine;
    setItemScore(itemId, clampScore(base + delta));
  };

  const setItemNote = (itemId: string, note: string) => {
    onUpdateRating({
      ...rating,
      notes: {
        ...rating.notes,
        [itemId]: note,
      },
      updatedAt: new Date().toISOString(),
    });
  };

  const toggleCap = (capId: string) => {
    const exists = rating.caps.includes(capId);
    const nextCaps = exists
      ? rating.caps.filter((c) => c !== capId)
      : [...rating.caps, capId];
    onUpdateRating({
      ...rating,
      caps: nextCaps,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleResetScores = () => {
    if (!window.confirm('确定清空当前所有小项评分与封顶勾选？作品信息与事实开关会保留。')) {
      return;
    }
    onUpdateRating({
      ...rating,
      scores: {},
      notes: {},
      caps: [],
      overallComment: '',
      updatedAt: new Date().toISOString(),
    });
  };

  const applicableCapRules = ACTIVE_TEMPLATE.capRules.filter((rule) =>
    evaluateFlagCondition(rule.applicableIf, work.flags)
  );

  const toggleCollapse = (catId: string) => {
    setCollapsed((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  return (
    <div className="space-y-5 pb-14">
      {/* Sticky Live Score Bar */}
      <div className="sticky top-[60px] z-30 rounded-2xl border border-[#dfd9ce] bg-white/95 p-4 shadow-sm backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="rounded-xl border border-[#e3dfd6] p-2 text-[#5b6475] transition hover:border-[#1c212b] hover:text-[#1c212b]"
              title="返回评分库"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-base font-bold text-[#1c212b] sm:text-lg">
                  {work.title}
                </h1>
                <span className="rounded-md bg-[#efece5] px-2 py-0.5 text-[11px] font-semibold text-[#5b6475] tabular-nums">
                  进度 {calc.totalScoredItems}/{calc.totalActiveItems}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#5b6475]">
                <div className="inline-flex items-center gap-1 rounded-lg bg-[#f6f4ef] p-0.5">
                  {COMPLETION_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        onUpdateRating({
                          ...rating,
                          completion: opt.value,
                          updatedAt: new Date().toISOString(),
                        })
                      }
                      title={opt.hint}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition ${
                        rating.completion === opt.value
                          ? 'bg-[#1c212b] text-white'
                          : 'text-[#5b6475] hover:text-[#1c212b]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={onEditWorkMeta}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-medium text-[#334680] hover:bg-[#eef2fa]"
                >
                  <Settings2 className="h-3.5 w-3.5" />
                  调整事实开关
                </button>
              </div>
            </div>
          </div>

          {/* Right: Live Score + 100-pt ES Equivalent + CTA */}
          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="flex items-baseline justify-end gap-2">
                <span
                  className="text-3xl font-extrabold tracking-tight tabular-nums sm:text-4xl"
                  style={{ color: calc.tier?.color ?? '#1c212b' }}
                >
                  {calc.finalScore !== null ? calc.finalScore.toFixed(1) : '--'}
                </span>
                {calc.score100 !== null && (
                  <span className="font-mono text-xs font-bold text-[#737c8c] tabular-nums">
                    ({calc.score100}分)
                  </span>
                )}
                {calc.tier && (
                  <span
                    className="rounded-full px-2.5 py-0.5 text-xs font-bold text-white"
                    style={{ backgroundColor: calc.tier.color }}
                  >
                    {calc.tier.rank} · {calc.tier.label}
                  </span>
                )}
              </div>
              <div className="mt-0.5 text-[11px] text-[#5b6475] tabular-nums">
                {calc.tier
                  ? `参考：ES ${calc.tier.benchmarks.erogamescape} · BGM ${calc.tier.benchmarks.bangumi} · VNDB ${calc.tier.benchmarks.vndb}`
                  : '点选下方 S/A/B/C/D/F 明确档位卡片即可打分 · 自动保存'}
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenDetail}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1c212b] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#d94e3b] sm:text-sm"
            >
              <Eye className="h-4 w-4" />
              雷达图与分享
            </button>
          </div>
        </div>

        {/* Active Cap Alert Strip */}
        {calc.appliedTotalCap && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              当前触发总分封顶：{calc.appliedTotalCap.reason}（加权原始分{' '}
              {calc.rawScore?.toFixed(2)} → 最终分 {calc.finalScore?.toFixed(1)}）
            </span>
          </div>
        )}
      </div>

      {/* Rubric Legend Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e3dfd6] bg-white px-4 py-3 text-xs">
        <span className="font-bold text-[#1c212b]">六档明确判定说明（点击卡片即选中，支持微调）：</span>
        <div className="flex flex-wrap items-center gap-2">
          {ACTIVE_TEMPLATE.rubricScale.map((r) => (
            <span
              key={r.grade}
              className="inline-flex items-center gap-1 rounded-lg bg-[#f6f4ef] px-2 py-0.5 text-[11px] font-medium text-[#3c4454]"
            >
              <strong
                className="inline-flex h-4 w-4 items-center justify-center rounded text-[10px] font-black text-white"
                style={{ backgroundColor: r.color }}
              >
                {r.grade}
              </strong>
              <span>{r.label}</span>
              <span className="font-mono text-[#737c8c] tabular-nums">{r.score.toFixed(1)}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Category Accordions */}
      <div className="space-y-4">
        {ACTIVE_TEMPLATE.categories.map((catTemplate) => {
          const catResult = calc.categories.find((c) => c.id === catTemplate.id);
          if (!catResult || !catResult.applicable) return null;

          const isCollapsed = Boolean(collapsed[catTemplate.id]);
          const activeSubItems = catTemplate.items.filter((item) =>
            evaluateFlagCondition(item.applicableIf, work.flags)
          );

          return (
            <section
              key={catTemplate.id}
              className={`overflow-hidden rounded-2xl border bg-white transition ${
                catResult.triggersLowCap
                  ? 'border-red-300 ring-1 ring-red-100'
                  : 'border-[#e3dfd6]'
              }`}
            >
              {/* Category Header */}
              <button
                type="button"
                onClick={() => toggleCollapse(catTemplate.id)}
                className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition hover:bg-[#faf8f4]"
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  {isCollapsed ? (
                    <ChevronRight className="h-4 w-4 text-[#8b92a1]" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-[#8b92a1]" />
                  )}
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1c212b] text-xs font-bold text-white">
                    {catTemplate.code}
                  </span>
                  <span className="text-base font-bold text-[#1c212b]">{catTemplate.label}</span>
                  <span className="rounded-md bg-[#efece5] px-2 py-0.5 text-xs font-semibold text-[#5b6475] tabular-nums">
                    固定权重 {catResult.weight}
                  </span>
                  <span className="text-xs text-[#8b92a1] tabular-nums">
                    {catResult.scoredCount}/{catResult.activeItemCount} 项
                  </span>
                  {catResult.triggersLowCap && catResult.lowCapLimit !== null && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      大项低于 {ACTIVE_TEMPLATE.lowCategoryThreshold.toFixed(1)}，将触发封顶 ≤{' '}
                      {catResult.lowCapLimit.toFixed(1)}
                    </span>
                  )}
                </div>

                <div className="text-right tabular-nums">
                  <span
                    className={`text-xl font-extrabold ${
                      catResult.triggersLowCap ? 'text-red-600' : 'text-[#1c212b]'
                    }`}
                  >
                    {catResult.score !== null ? catResult.score.toFixed(1) : '--'}
                  </span>
                </div>
              </button>

              {/* Sub-items */}
              {!isCollapsed && (
                <div className="divide-y divide-[#efece5] border-t border-[#efece5]">
                  {activeSubItems.map((item: SubItemTemplate) => {
                    const itemResult = catResult.itemResults.find((r) => r.id === item.id);
                    const rawScore = itemResult?.rawScore ?? null;
                    const effectiveScore = itemResult?.effectiveScore ?? null;
                    const cappedBy = itemResult?.cappedBy;
                    const matched = matchRubricGrade(rawScore);
                    const noteValue = rating.notes[item.id] ?? '';

                    return (
                      <div key={item.id} className="p-4 sm:px-5 sm:py-5">
                        {/* Item Title + Fine-tune / N/A Controls */}
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-bold text-[#8b92a1]">
                                {item.id}
                              </span>
                              <h3 className="text-sm font-bold text-[#1c212b] sm:text-[15px]">
                                {item.label}
                              </h3>
                              {cappedBy && (
                                <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                                  已按「{cappedBy}」限至 {effectiveScore?.toFixed(1)}
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-[#5b6475]">{item.description}</p>
                          </div>

                          {/* Current Score & Fine-tune Controls */}
                          <div className="flex items-center gap-1.5">
                            {rawScore !== null && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => nudgeItemScore(item.id, rawScore, -0.2)}
                                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#e3dfd6] bg-[#faf8f4] text-[#5b6475] transition hover:border-[#1c212b] hover:text-[#1c212b]"
                                  title="微调 -0.2"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                                <span
                                  className="inline-flex h-7 min-w-[56px] items-center justify-center rounded-lg px-2 font-mono text-sm font-black text-white tabular-nums"
                                  style={{
                                    backgroundColor: cappedBy
                                      ? '#d97706'
                                      : matched?.color ?? '#1c212b',
                                  }}
                                >
                                  {effectiveScore?.toFixed(1)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => nudgeItemScore(item.id, rawScore, 0.2)}
                                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#e3dfd6] bg-[#faf8f4] text-[#5b6475] transition hover:border-[#1c212b] hover:text-[#1c212b]"
                                  title="微调 +0.2"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => setItemScore(item.id, null)}
                              className={`h-7 rounded-lg px-2.5 text-[11px] font-semibold transition ${
                                rawScore === null
                                  ? 'bg-[#1c212b] text-white'
                                  : 'bg-[#f6f4ef] text-[#737c8c] hover:bg-[#e5e0d5]'
                              }`}
                              title="不适用 / 暂不计分 (N/A)"
                            >
                              N/A
                            </button>
                          </div>
                        </div>

                        {/* 6-Tier Explicit Rubric Choice Cards */}
                        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {ACTIVE_TEMPLATE.rubricScale.map((scaleDef) => {
                            const isSelected = matched?.grade === scaleDef.grade;
                            const isExactPreset =
                              rawScore !== null && Math.abs(rawScore - scaleDef.score) < 0.05;
                            return (
                              <button
                                key={scaleDef.grade}
                                type="button"
                                onClick={() => setItemScore(item.id, scaleDef.score)}
                                className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition ${
                                  isSelected
                                    ? 'bg-white shadow-xs ring-2'
                                    : 'border-[#ebe7de] bg-[#faf8f4] hover:border-[#c9c3b6] hover:bg-white'
                                }`}
                                style={
                                  isSelected
                                    ? {
                                        borderColor: scaleDef.color,
                                        boxShadow: `0 0 0 1px ${scaleDef.color}`,
                                      }
                                    : undefined
                                }
                              >
                                <div className="flex w-full items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className="inline-flex h-5 w-5 items-center justify-center rounded-md text-[11px] font-black text-white"
                                      style={{ backgroundColor: scaleDef.color }}
                                    >
                                      {scaleDef.grade}
                                    </span>
                                    <span className="text-xs font-bold text-[#1c212b]">
                                      {scaleDef.label}
                                    </span>
                                  </div>
                                  <span
                                    className="font-mono text-[11px] font-bold tabular-nums"
                                    style={{
                                      color: isSelected ? scaleDef.color : '#8b92a1',
                                    }}
                                  >
                                    {isSelected && !isExactPreset && rawScore !== null
                                      ? `${rawScore.toFixed(1)} (微调)`
                                      : scaleDef.score.toFixed(1)}
                                  </span>
                                </div>
                                <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#454d5c]">
                                  {item.rubric[scaleDef.grade]}
                                </p>
                              </button>
                            );
                          })}
                        </div>

                        {/* Optional one-line note */}
                        <input
                          type="text"
                          value={noteValue}
                          onChange={(e) => setItemNote(item.id, e.target.value)}
                          placeholder="可选：补充一句具体理由或印象最深的桥段..."
                          className="mt-2.5 w-full rounded-lg border border-transparent bg-[#f8f6f1] px-3 py-1.5 text-xs text-[#1c212b] placeholder-[#9aa0ad] outline-none transition focus:border-[#d8d3c8] focus:bg-white"
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Cap Rules & Overall Comment */}
      <section className="rounded-2xl border border-[#e3dfd6] bg-white p-5">
        <div className="mb-3 flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-[#d94e3b]" />
          <div>
            <h2 className="text-base font-bold text-[#1c212b]">硬伤封顶规则（勾选即自动执行）</h2>
            <p className="text-xs text-[#5b6475]">
              仅当作品存在以下明确客观硬伤时勾选；任一大项平均分低于{' '}
              {ACTIVE_TEMPLATE.lowCategoryThreshold.toFixed(1)} 也会自动触发短板封顶。
            </p>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {applicableCapRules.map((rule) => {
            const checked = rating.caps.includes(rule.id);
            return (
              <label
                key={rule.id}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                  checked
                    ? 'border-red-300 bg-red-50/70'
                    : 'border-[#e3dfd6] bg-[#faf8f4] hover:border-[#c9c3b6]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleCap(rule.id)}
                  className="mt-0.5 h-4 w-4 accent-[#d94e3b]"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#1c212b]">{rule.label}</span>
                    <span className="rounded bg-white px-1.5 py-0.5 text-[11px] font-semibold text-red-700 tabular-nums">
                      {rule.kind === 'total_cap'
                        ? `总分 ≤ ${rule.maxScore.toFixed(1)}`
                        : `${rule.targetItemId} ≤ ${rule.maxScore.toFixed(1)}`}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#5b6475]">{rule.description}</p>
                </div>
              </label>
            );
          })}
        </div>

        {/* Overall Comment */}
        <div className="mt-5 border-t border-[#efece5] pt-4">
          <label className="mb-1.5 block text-sm font-bold text-[#1c212b]">
            总评 / 一句话锐评（导出评分卡片时会展示）
          </label>
          <textarea
            rows={3}
            value={rating.overallComment}
            onChange={(e) =>
              onUpdateRating({
                ...rating,
                overallComment: e.target.value,
                updatedAt: new Date().toISOString(),
              })
            }
            placeholder="写下你的综合感受、核心亮点或劝退点..."
            className="w-full rounded-xl border border-[#d8d3c8] bg-[#faf8f4] p-3 text-sm text-[#1c212b] outline-none transition focus:border-[#1c212b] focus:bg-white"
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleResetScores}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e3dfd6] px-3.5 py-2 text-xs font-semibold text-[#5b6475] transition hover:border-red-300 hover:text-red-600"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            清空各项分数
          </button>

          <button
            type="button"
            onClick={onOpenDetail}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#d94e3b] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#c2402e]"
          >
            <Eye className="h-4 w-4" />
            完成并查看雷达图 / 导出卡片
          </button>
        </div>
      </section>
    </div>
  );
};
