import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Eye,
  ListChecks,
  MessageSquarePlus,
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
import {
  getCapRuleLabel,
  getCategoryLabel,
  getCategoryShort,
  getCompletionLabel,
  getItemLabel,
  getRubricGradeLabel,
  getTierLabel,
  getWorkTitle,
  useI18n,
} from '../i18n';
import type {
  CompletionLevel,
  RatedWorkRecord,
  RatingEntry,
  RubricGrade,
  SubItemTemplate,
} from '../types/rating';
import { RadarChart } from './RadarChart';

interface RatingWorkbenchProps {
  record: RatedWorkRecord;
  onUpdateRating: (nextRating: RatingEntry) => void;
  onEditWorkMeta: () => void;
  onOpenDetail: () => void;
  onBack: () => void;
}

const COMPLETION_LEVELS: CompletionLevel[] = ['all_routes', 'main_route', 'partial'];

export const RatingWorkbench: React.FC<RatingWorkbenchProps> = ({
  record,
  onUpdateRating,
  onEditWorkMeta,
  onOpenDetail,
  onBack,
}) => {
  const { locale, t } = useI18n();
  const { work, rating } = record;
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [hoveredGrade, setHoveredGrade] = useState<Record<string, RubricGrade | null>>({});
  const [expandedRubrics, setExpandedRubrics] = useState<Record<string, boolean>>({});
  const [expandAllRubrics, setExpandAllRubrics] = useState(false);
  const [openNotes, setOpenNotes] = useState<Record<string, boolean>>({});
  const [radarMode, setRadarMode] = useState<'absolute' | 'deviation'>('absolute');

  const displayTitle = getWorkTitle(work, locale);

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
    if (!window.confirm('确定清空当前所有评价项分数与封顶勾选？作品信息与事实开关保留。')) {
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

  const activeCategories = calc.categories.filter((c) => c.applicable);
  const radarAxes = activeCategories.map((c) => ({
    id: c.id,
    label: getCategoryShort(c.id, locale),
    value: c.score,
  }));

  return (
    <div className="pb-14">
      {/* Compact Editorial Toolbar */}
      <div className="acg-panel mb-4 flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#dfe4ec] bg-[#f8f9fc] text-[#536078] transition hover:border-[#192236] hover:text-[#1c2434]"
            title={t.backLibrary}
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-base font-bold text-[#1c2434]">{displayTitle}</h1>
              {work.developer && (
                <span className="rounded bg-[#f3f5f8] px-1.5 py-0.5 text-[11px] text-[#536078]">
                  {work.developer}
                </span>
              )}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
              <div className="inline-flex rounded border border-[#dfe4ec] bg-[#f8f9fc] p-0.5">
                {COMPLETION_LEVELS.map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() =>
                      onUpdateRating({
                        ...rating,
                        completion: level,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className={`rounded-[3px] px-2 py-0.5 text-[11px] font-medium transition ${
                      rating.completion === level
                        ? 'bg-[#192236] text-white'
                        : 'text-[#536078] hover:text-[#1c2434]'
                    }`}
                  >
                    {getCompletionLabel(level, locale)}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={onEditWorkMeta}
                className="inline-flex items-center gap-1 rounded border border-[#dfe4ec] bg-white px-2 py-0.5 text-[11px] font-medium text-[#2f66b0] transition hover:border-[#2f66b0]"
              >
                <Settings2 className="h-3 w-3" />
                {t.flagsBtn}
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setExpandAllRubrics((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-medium transition ${
              expandAllRubrics
                ? 'border-[#192236] bg-[#192236] text-white'
                : 'border-[#dfe4ec] bg-[#f8f9fc] text-[#536078] hover:border-[#192236] hover:text-[#1c2434]'
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" />
            {expandAllRubrics ? t.collapseRubrics : t.expandRubrics}
          </button>

          <button
            type="button"
            onClick={onOpenDetail}
            className="inline-flex items-center gap-1.5 rounded bg-[#e04868] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#c43252]"
          >
            <Eye className="h-3.5 w-3.5" />
            {t.viewDetailBtn}
          </button>
        </div>
      </div>

      {/* 2-Column Console Layout */}
      <div className="grid items-start gap-5 lg:grid-cols-12">
        {/* Left: Compact Rubric Console */}
        <div className="space-y-4 lg:col-span-8">
          <div className="acg-panel flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-[11px]">
            <span className="font-semibold text-[#536078]">{t.hoverPrompt}</span>
            <div className="flex flex-wrap items-center gap-2.5">
              {ACTIVE_TEMPLATE.rubricScale.map((r) => {
                const gText = getRubricGradeLabel(r.grade, locale);
                return (
                  <span key={r.grade} className="inline-flex items-center gap-1 text-[#536078]">
                    <span
                      className="inline-flex h-4 w-4 items-center justify-center rounded-[3px] text-[10px] font-bold text-white"
                      style={{ backgroundColor: r.color }}
                    >
                      {r.grade}
                    </span>
                    <span>{gText.label}</span>
                    <span className="font-score text-[#8490a6]">{r.score.toFixed(1)}</span>
                  </span>
                );
              })}
            </div>
          </div>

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
                className={`acg-panel overflow-hidden ${
                  catResult.triggersLowCap ? 'border-[#c82348]/60' : ''
                }`}
              >
                {/* Category Header */}
                <button
                  type="button"
                  onClick={() =>
                    setCollapsed((prev) => ({
                      ...prev,
                      [catTemplate.id]: !prev[catTemplate.id],
                    }))
                  }
                  className="flex w-full items-center justify-between gap-3 border-b border-[#dfe4ec] bg-[#f8f9fc] px-4 py-2.5 text-left transition hover:bg-[#f0f3f8]"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    {isCollapsed ? (
                      <ChevronRight className="h-4 w-4 text-[#8490a6]" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-[#8490a6]" />
                    )}
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-[3px] bg-[#192236] font-score text-xs font-bold text-white">
                      {catTemplate.code}
                    </span>
                    <span className="text-sm font-bold text-[#1c2434]">
                      {getCategoryLabel(catTemplate.id, locale)}
                    </span>
                    <span className="rounded border border-[#dfe4ec] bg-white px-1.5 py-0.5 font-score text-[11px] font-semibold text-[#536078]">
                      {t.weightLabel} {catResult.weight}
                    </span>
                    <span className="font-score text-[11px] text-[#8490a6]">
                      {catResult.scoredCount}/{catResult.activeItemCount}
                    </span>
                    {catResult.triggersLowCap && catResult.lowCapLimit !== null && (
                      <span className="inline-flex items-center gap-1 rounded bg-[#fdf0f3] px-1.5 py-0.5 text-[11px] font-semibold text-[#c82348]">
                        <AlertTriangle className="h-3 w-3" />
                        {t.lowCapPrefix} {catResult.lowCapLimit.toFixed(1)}
                      </span>
                    )}
                  </div>

                  <span
                    className={`font-score text-lg font-bold ${
                      catResult.triggersLowCap ? 'text-[#c82348]' : 'text-[#1c2434]'
                    }`}
                  >
                    {catResult.score !== null ? catResult.score.toFixed(1) : '--'}
                  </span>
                </button>

                {/* Sub-item Rows */}
                {!isCollapsed && (
                  <div className="divide-y divide-[#edf0f5]">
                    {activeSubItems.map((item: SubItemTemplate) => {
                      const itemResult = catResult.itemResults.find((r) => r.id === item.id);
                      const rawScore = itemResult?.rawScore ?? null;
                      const effectiveScore = itemResult?.effectiveScore ?? null;
                      const cappedBy = itemResult?.cappedBy;
                      const matched = matchRubricGrade(rawScore);
                      const hoverGrade = hoveredGrade[item.id] ?? null;
                      const previewGrade = hoverGrade ?? matched?.grade ?? null;
                      const previewDef = previewGrade
                        ? ACTIVE_TEMPLATE.rubricScale.find((s) => s.grade === previewGrade)
                        : null;
                      const showMatrix = expandAllRubrics || Boolean(expandedRubrics[item.id]);
                      const noteValue = rating.notes[item.id] ?? '';
                      const showNoteInput = Boolean(openNotes[item.id] || noteValue.trim());

                      return (
                        <div key={item.id} className="px-4 py-3">
                          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-score text-xs font-bold text-[#8490a6]">
                                  {item.id}
                                </span>
                                <h3 className="text-sm font-bold text-[#1c2434]">
                                  {getItemLabel(item.id, locale)}
                                </h3>
                                {cappedBy && (
                                  <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-200">
                                    ≤ {effectiveScore?.toFixed(1)}
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-[11px] text-[#536078]">{item.description}</p>
                            </div>

                            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                              <div className="inline-flex overflow-hidden rounded border border-[#c8d1df] bg-[#f8f9fc]">
                                {ACTIVE_TEMPLATE.rubricScale.map((scaleDef) => {
                                  const selected = matched?.grade === scaleDef.grade;
                                  const gText = getRubricGradeLabel(scaleDef.grade, locale);
                                  return (
                                    <button
                                      key={scaleDef.grade}
                                      type="button"
                                      onMouseEnter={() =>
                                        setHoveredGrade((prev) => ({
                                          ...prev,
                                          [item.id]: scaleDef.grade,
                                        }))
                                      }
                                      onMouseLeave={() =>
                                        setHoveredGrade((prev) => ({
                                          ...prev,
                                          [item.id]: null,
                                        }))
                                      }
                                      onClick={() => setItemScore(item.id, scaleDef.score)}
                                      className={`h-7 w-7 border-r border-[#dfe4ec] font-score text-xs font-bold transition last:border-r-0 ${
                                        selected
                                          ? 'text-white'
                                          : 'text-[#536078] hover:bg-white hover:text-[#1c2434]'
                                      }`}
                                      style={
                                        selected ? { backgroundColor: scaleDef.color } : undefined
                                      }
                                      title={`${scaleDef.grade} ${gText.label} (${scaleDef.score.toFixed(1)})`}
                                    >
                                      {scaleDef.grade}
                                    </button>
                                  );
                                })}
                                <button
                                  type="button"
                                  onClick={() => setItemScore(item.id, null)}
                                  className={`h-7 px-2 text-[10px] font-semibold transition ${
                                    rawScore === null
                                      ? 'bg-[#192236] text-white'
                                      : 'text-[#8490a6] hover:bg-white hover:text-[#1c2434]'
                                  }`}
                                >
                                  N/A
                                </button>
                              </div>

                              {rawScore !== null && (
                                <div className="inline-flex items-center gap-0.5">
                                  <button
                                    type="button"
                                    onClick={() => nudgeItemScore(item.id, rawScore, -0.2)}
                                    className="flex h-7 w-6 items-center justify-center rounded border border-[#dfe4ec] bg-white text-[#536078] hover:border-[#192236] hover:text-[#1c2434]"
                                    title="-0.2"
                                  >
                                    <Minus className="h-3 w-3" />
                                  </button>
                                  <span
                                    className="inline-flex h-7 min-w-[42px] items-center justify-center rounded px-1.5 font-score text-xs font-bold text-white"
                                    style={{
                                      backgroundColor: cappedBy
                                        ? '#d47321'
                                        : matched?.color ?? '#192236',
                                    }}
                                  >
                                    {effectiveScore?.toFixed(1)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => nudgeItemScore(item.id, rawScore, 0.2)}
                                    className="flex h-7 w-6 items-center justify-center rounded border border-[#dfe4ec] bg-white text-[#536078] hover:border-[#192236] hover:text-[#1c2434]"
                                    title="+0.2"
                                  >
                                    <Plus className="h-3 w-3" />
                                  </button>
                                </div>
                              )}

                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedRubrics((prev) => ({
                                    ...prev,
                                    [item.id]: !prev[item.id],
                                  }))
                                }
                                className={`h-7 rounded border px-2 text-[11px] font-medium transition ${
                                  showMatrix
                                    ? 'border-[#192236] bg-[#192236] text-white'
                                    : 'border-[#dfe4ec] bg-white text-[#536078] hover:border-[#192236]'
                                }`}
                              >
                                {t.rubricToggle}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenNotes((prev) => ({
                                    ...prev,
                                    [item.id]: !prev[item.id],
                                  }))
                                }
                                className={`flex h-7 w-7 items-center justify-center rounded border transition ${
                                  showNoteInput
                                    ? 'border-[#2f66b0] bg-[#eef3fa] text-[#2f66b0]'
                                    : 'border-[#dfe4ec] bg-white text-[#8490a6] hover:border-[#192236] hover:text-[#1c2434]'
                                }`}
                                title={t.noteToggleTitle}
                              >
                                <MessageSquarePlus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Criterion Strip */}
                          <div
                            className={`mt-2 flex items-center gap-2 rounded border px-2.5 py-1.5 text-[11.5px] leading-snug ${
                              previewDef
                                ? 'border-[#dfe4ec] bg-[#f8f9fc] text-[#1c2434]'
                                : 'border-dashed border-[#e4e8f0] bg-[#fafbfd] text-[#8490a6]'
                            }`}
                          >
                            {previewDef && previewGrade ? (
                              <>
                                <span
                                  className="inline-flex h-4 shrink-0 items-center rounded-[3px] px-1.5 font-score text-[10px] font-bold text-white"
                                  style={{ backgroundColor: previewDef.color }}
                                >
                                  {previewDef.grade} {getRubricGradeLabel(previewDef.grade, locale).label}
                                </span>
                                <span className="flex-1">{item.rubric[previewGrade]}</span>
                                {hoverGrade && hoverGrade !== matched?.grade && (
                                  <span className="shrink-0 text-[10px] text-[#8490a6]">
                                    {t.previewTag}
                                  </span>
                                )}
                              </>
                            ) : (
                              <span>{t.hoverEmptyHint}</span>
                            )}
                          </div>

                          {/* Full 6-Tier Rubric Matrix */}
                          {showMatrix && (
                            <div className="mt-2 grid gap-1 rounded border border-[#dfe4ec] bg-[#f8f9fc] p-2 sm:grid-cols-2">
                              {ACTIVE_TEMPLATE.rubricScale.map((scaleDef) => {
                                const active = matched?.grade === scaleDef.grade;
                                return (
                                  <button
                                    key={scaleDef.grade}
                                    type="button"
                                    onClick={() => setItemScore(item.id, scaleDef.score)}
                                    className={`flex items-start gap-2 rounded border px-2 py-1.5 text-left text-[11px] transition ${
                                      active
                                        ? 'border-[#192236] bg-white'
                                        : 'border-transparent hover:border-[#c8d1df] hover:bg-white'
                                    }`}
                                  >
                                    <span
                                      className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] font-score text-[10px] font-bold text-white"
                                      style={{ backgroundColor: scaleDef.color }}
                                    >
                                      {scaleDef.grade}
                                    </span>
                                    <span className="leading-relaxed text-[#3c4659]">
                                      {item.rubric[scaleDef.grade]}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {/* Optional Note */}
                          {showNoteInput && (
                            <input
                              type="text"
                              value={noteValue}
                              onChange={(e) => setItemNote(item.id, e.target.value)}
                              placeholder={t.notePlaceholder}
                              className="mt-2 w-full rounded border border-[#dfe4ec] bg-white px-2.5 py-1.5 text-xs text-[#1c2434] placeholder-[#94a0b4] outline-none focus:border-[#2f66b0]"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}

          {/* Cap Rules & Overall Comment */}
          <section className="acg-panel p-4">
            <div className="mb-3 flex items-center gap-2 border-b border-[#edf0f5] pb-2.5">
              <ShieldAlert className="h-4 w-4 text-[#e04868]" />
              <div>
                <h2 className="text-sm font-bold text-[#1c2434]">{t.capSectionTitle}</h2>
                <p className="text-[11px] text-[#536078]">{t.capSectionDesc}</p>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {applicableCapRules.map((rule) => {
                const checked = rating.caps.includes(rule.id);
                return (
                  <label
                    key={rule.id}
                    className={`flex cursor-pointer items-start gap-2.5 rounded border p-2.5 transition ${
                      checked
                        ? 'border-[#c82348]/50 bg-[#fdf0f3]'
                        : 'border-[#dfe4ec] bg-[#f8f9fc] hover:border-[#c8d1df]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCap(rule.id)}
                      className="mt-0.5 h-3.5 w-3.5 accent-[#e04868]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-[#1c2434]">
                          {getCapRuleLabel(rule.id, locale)}
                        </span>
                        <span className="rounded bg-white px-1.5 py-0.5 font-score text-[10px] font-bold text-[#c82348] ring-1 ring-[#f2cbd4]">
                          {rule.kind === 'total_cap'
                            ? `≤ ${rule.maxScore.toFixed(1)}`
                            : `${rule.targetItemId} ≤ ${rule.maxScore.toFixed(1)}`}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#536078]">{rule.description}</p>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="mt-4 border-t border-[#edf0f5] pt-3">
              <label className="mb-1.5 block text-xs font-bold text-[#1c2434]">
                {t.overallCommentLabel}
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
                placeholder={t.overallCommentPlaceholder}
                className="w-full rounded border border-[#dfe4ec] bg-[#f8f9fc] p-2.5 text-xs leading-relaxed text-[#1c2434] outline-none transition focus:border-[#192236] focus:bg-white"
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleResetScores}
                className="inline-flex items-center gap-1.5 rounded border border-[#dfe4ec] px-3 py-1.5 text-xs font-medium text-[#536078] transition hover:border-[#c82348] hover:text-[#c82348]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t.clearScoresBtn}
              </button>
              <button
                type="button"
                onClick={onOpenDetail}
                className="inline-flex items-center gap-1.5 rounded bg-[#e04868] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#c43252]"
              >
                <Eye className="h-3.5 w-3.5" />
                {t.finishBtn}
              </button>
            </div>
          </section>
        </div>

        {/* Right: Sticky Live Aggregation Sidebar */}
        <aside className="space-y-4 lg:sticky lg:top-[72px] lg:col-span-4">
          <div className="acg-panel overflow-hidden">
            {/* Navy Header */}
            <div className="border-b border-[#dfe4ec] bg-[#192236] px-4 py-3 text-white">
              <div className="flex items-center justify-between text-[11px] text-white/65">
                <span className="font-semibold tracking-wider uppercase">{t.liveSummaryTitle}</span>
                <span className="font-score">
                  {calc.totalScoredItems}/{calc.totalActiveItems}
                </span>
              </div>

              <div className="mt-2 flex items-end justify-between gap-3">
                <div className="flex items-baseline gap-2">
                  <span className="font-score text-5xl font-bold leading-none tracking-tight text-white">
                    {calc.score100 !== null ? calc.score100 : '--'}
                  </span>
                  <div className="text-xs text-white/70">
                    <div className="font-score text-sm font-bold text-white">
                      {calc.finalScore !== null ? `${calc.finalScore.toFixed(1)} / 10` : '-- / 10'}
                    </div>
                    <div>{t.ptsLabel}</div>
                  </div>
                </div>

                {calc.tier && (
                  <span
                    className="rounded px-2.5 py-1 font-score text-xs font-bold text-white"
                    style={{ backgroundColor: calc.tier.color }}
                  >
                    {calc.tier.rank} · {getTierLabel(calc.tier.rank, locale)}
                  </span>
                )}
              </div>

              {/* Base Avg + Peak Bonus breakdown */}
              {calc.baseScore !== null && (
                <div className="mt-2 flex flex-wrap items-center gap-2 font-score text-[11px] text-white/70">
                  <span>
                    {t.baseAvgLabel} {calc.baseScore.toFixed(2)}
                  </span>
                  {calc.peakBonus > 0 && (
                    <span className="rounded bg-white/10 px-1.5 py-0.5 text-[#f3a6b6]">
                      + {t.peakBonusLabel} {calc.peakBonus.toFixed(2)}
                    </span>
                  )}
                </div>
              )}

              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full bg-[#e04868] transition-all"
                  style={{
                    width:
                      calc.totalActiveItems > 0
                        ? `${(calc.totalScoredItems / calc.totalActiveItems) * 100}%`
                        : '0%',
                  }}
                />
              </div>
            </div>

            {/* Active Cap Alert */}
            {calc.appliedTotalCap && (
              <div className="flex items-start gap-2 border-b border-[#f2cbd4] bg-[#fdf0f3] px-4 py-2.5 text-[11px] text-[#c82348]">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  {t.capTriggeredLabel}
                  <strong>{calc.appliedTotalCap.reason}</strong>
                  （{t.rawPrefix} {calc.rawScore?.toFixed(2)}）
                </span>
              </div>
            )}

            {/* Radar Mode Switch + Live Radar */}
            <div className="border-b border-[#edf0f5] px-3 py-3">
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-[11px] font-semibold text-[#536078]">{t.radarHeading}</span>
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
              <RadarChart
                axes={radarAxes}
                primaryLabel={displayTitle}
                mode={radarMode}
                compact
              />
            </div>

            {/* Strengths & Weaknesses Auto Profile */}
            {(calc.strengths.length > 0 || calc.weaknesses.length > 0) && (
              <div className="space-y-1.5 border-b border-[#edf0f5] bg-[#f8f9fc] px-4 py-2.5 text-[11px]">
                {calc.strengths.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-[#c82348]">{t.strengthsLabel}:</span>
                    {calc.strengths.map((s) => (
                      <span
                        key={s.id}
                        className="rounded border border-[#f2cbd4] bg-[#fdf0f3] px-1.5 py-0.5 font-score font-semibold text-[#c82348]"
                      >
                        {getCategoryShort(s.id, locale)} +{s.delta.toFixed(1)}
                      </span>
                    ))}
                  </div>
                )}
                {calc.weaknesses.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-[#2f66b0]">{t.weaknessesLabel}:</span>
                    {calc.weaknesses.map((w) => (
                      <span
                        key={w.id}
                        className="rounded border border-[#cbd9ee] bg-[#eef3fa] px-1.5 py-0.5 font-score font-semibold text-[#2f66b0]"
                      >
                        {getCategoryShort(w.id, locale)} {w.delta.toFixed(1)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Category Live Bars */}
            <div className="space-y-2 px-4 py-3">
              {activeCategories.map((cat) => (
                <div key={cat.id} className="text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-[#1c2434]">
                      <span className="mr-1 font-score text-[#8490a6]">{cat.code}</span>
                      {getCategoryShort(cat.id, locale)}
                      <span className="ml-1 font-score text-[10px] text-[#8490a6]">
                        ({cat.weight})
                      </span>
                    </span>
                    <span
                      className={`font-score font-bold ${
                        cat.triggersLowCap ? 'text-[#c82348]' : 'text-[#1c2434]'
                      }`}
                    >
                      {cat.score !== null ? cat.score.toFixed(1) : '--'}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-[2px] bg-[#edf0f5]">
                    <div
                      className="h-full transition-all"
                      style={{
                        width: `${((cat.score ?? 0) / 10) * 100}%`,
                        backgroundColor: cat.triggersLowCap
                          ? '#c82348'
                          : (cat.score ?? 0) >= 8.2
                            ? '#e04868'
                            : '#2f66b0',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
