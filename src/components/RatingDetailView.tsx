import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookmarkPlus,
  Check,
  Download,
  Edit3,
  ExternalLink,
  GitCompareArrows,
  RotateCcw,
  Share2,
  Sliders,
} from 'lucide-react';
import {
  calculateScore,
  getStandardWeights,
  matchRubricGrade,
} from '../engine/scoring';
import { exportRatingCardPng } from '../services/cardExporter';
import { buildErogameScapeUrl } from '../services/erogamescape';
import { encodeShareLink } from '../services/shareCodec';
import type { RatedWorkRecord } from '../types/rating';
import { RadarChart } from './RadarChart';

interface RatingDetailViewProps {
  record: RatedWorkRecord;
  isSharedPreview?: boolean;
  onBack: () => void;
  onEdit?: () => void;
  onCompareWith?: () => void;
  onSaveSharedToLibrary?: () => void;
  onRateSameWorkFromShared?: () => void;
  onToast: (message: string) => void;
}

const COMPLETION_LABEL: Record<string, string> = {
  all_routes: '全线通关',
  main_route: '主线通关',
  partial: '部分体验',
};

export const RatingDetailView: React.FC<RatingDetailViewProps> = ({
  record,
  isSharedPreview = false,
  onBack,
  onEdit,
  onCompareWith,
  onSaveSharedToLibrary,
  onRateSameWorkFromShared,
  onToast,
}) => {
  const { work, rating } = record;
  const standardWeights = useMemo(() => getStandardWeights(work.flags), [work.flags]);
  const [showPersonal, setShowPersonal] = useState(false);
  const [customWeights, setCustomWeights] = useState<Record<string, number>>(standardWeights);
  const [copiedShare, setCopiedShare] = useState(false);
  const [exporting, setExporting] = useState(false);

  const standardCalc = useMemo(
    () =>
      calculateScore({
        flags: work.flags,
        scores: rating.scores,
        caps: rating.caps,
      }),
    [work.flags, rating.scores, rating.caps]
  );

  const personalCalc = useMemo(
    () =>
      calculateScore({
        flags: work.flags,
        scores: rating.scores,
        caps: rating.caps,
        customWeights,
      }),
    [work.flags, rating.scores, rating.caps, customWeights]
  );

  const activeCategories = standardCalc.categories.filter((c) => c.applicable);

  const radarAxes = activeCategories.map((c) => ({
    id: c.id,
    label: c.shortLabel,
    value: c.score,
  }));

  const handleCopyShare = async () => {
    try {
      const link = encodeShareLink(record);
      await navigator.clipboard.writeText(link);
      setCopiedShare(true);
      onToast('已复制无后端分享链接！发给同好打开即可查看完整雷达图与明细');
      setTimeout(() => setCopiedShare(false), 2500);
    } catch {
      onToast('复制失败，请检查浏览器剪贴板权限');
    }
  };

  const handleExportPng = async () => {
    try {
      setExporting(true);
      await exportRatingCardPng(record);
      onToast('评分卡片 PNG 已开始下载');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '导出 PNG 失败');
    } finally {
      setExporting(false);
    }
  };

  const resetPersonalWeights = () => {
    setCustomWeights(getStandardWeights(work.flags));
  };

  const isWeightsCustomized = activeCategories.some(
    (c) => (customWeights[c.id] ?? c.weight) !== c.weight
  );

  const flagBadges = [
    work.flags.voice ? '有语音' : '无语音',
    work.flags.songs ? '含歌曲' : '无歌曲',
    work.flags.multiRoute ? '多线攻略' : '单线叙事',
    work.flags.extras ? '含额外内容' : null,
    work.flags.gameplay === 'core'
      ? '核心玩法 (H×25)'
      : work.flags.gameplay === 'aux'
        ? '辅助玩法 (H×10)'
        : '纯阅读 (无玩法)',
    work.flags.adult ? '含成人场景 (S×8)' : '全年龄',
  ].filter(Boolean) as string[];

  return (
    <div className="space-y-5 pb-12">
      {/* Shared Preview Banner */}
      {isSharedPreview && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#c9d4ec] bg-[#eef2fa] px-4 py-3.5 text-sm text-[#1c212b]">
          <div>
            <span className="font-bold text-[#334680]">来自链接分享的评分视图</span>
            <p className="text-xs text-[#4a5a80]">
              当前数据通过 URL 离线解码，未上传至任何服务器。你可以直接收藏或使用同一模板自己打分对比。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {onSaveSharedToLibrary && (
              <button
                type="button"
                onClick={onSaveSharedToLibrary}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#334680] bg-white px-3.5 py-2 text-xs font-semibold text-[#334680] transition hover:bg-[#334680] hover:text-white"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                保存到我的评分库
              </button>
            )}
            {onRateSameWorkFromShared && (
              <button
                type="button"
                onClick={onRateSameWorkFromShared}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#d94e3b] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#c2402e]"
              >
                <Edit3 className="h-3.5 w-3.5" />
                我来给这部作品打分
              </button>
            )}
          </div>
        </div>
      )}

      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#e3dfd6] bg-white px-3.5 py-2 text-xs font-semibold text-[#5b6475] transition hover:border-[#1c212b] hover:text-[#1c212b]"
        >
          <ArrowLeft className="h-4 w-4" />
          返回评分库
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportPng}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#d8d3c8] bg-white px-3.5 py-2 text-xs font-semibold text-[#1c212b] transition hover:border-[#1c212b]"
          >
            <Download className="h-3.5 w-3.5" />
            {exporting ? '生成中...' : '导出 PNG 评分卡'}
          </button>
          <button
            type="button"
            onClick={handleCopyShare}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#d8d3c8] bg-white px-3.5 py-2 text-xs font-semibold text-[#1c212b] transition hover:border-[#1c212b]"
          >
            {copiedShare ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Share2 className="h-3.5 w-3.5" />
            )}
            {copiedShare ? '链接已复制' : '复制分享链接'}
          </button>
          {!isSharedPreview && onCompareWith && (
            <button
              type="button"
              onClick={onCompareWith}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#d8d3c8] bg-white px-3.5 py-2 text-xs font-semibold text-[#334680] transition hover:border-[#334680]"
            >
              <GitCompareArrows className="h-3.5 w-3.5" />
              双作对比
            </button>
          )}
          {!isSharedPreview && onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1c212b] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#d94e3b]"
            >
              <Edit3 className="h-3.5 w-3.5" />
              继续编辑评分
            </button>
          )}
        </div>
      </div>

      {/* Hero Banner */}
      <section className="overflow-hidden rounded-2xl border border-[#e3dfd6] bg-[#1c212b] text-white shadow-sm">
        <div className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            {work.coverUrl ? (
              <img
                src={work.coverUrl}
                alt={work.title}
                className="h-28 w-20 shrink-0 rounded-xl border border-white/15 object-cover"
              />
            ) : (
              <div className="flex h-28 w-20 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-xl font-extrabold text-white/40">
                {work.title.slice(0, 1)}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-white/60">
                <span className="font-mono text-[#f3a69b]">
                  GALSCALE v{standardCalc.templateVersion}
                </span>
                <span>·</span>
                <span>{COMPLETION_LABEL[rating.completion]}</span>
                {work.released && (
                  <>
                    <span>·</span>
                    <span>{work.released}</span>
                  </>
                )}
              </div>
              <h1 className="mt-1 text-xl font-extrabold tracking-tight sm:text-2xl">
                {work.title}
              </h1>
              {work.originalTitle && (
                <p className="mt-0.5 text-xs text-white/65">{work.originalTitle}</p>
              )}
              {work.developer && (
                <p className="mt-1 text-xs text-white/75">社团 / 开发：{work.developer}</p>
              )}

              {/* External links */}
              <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                {work.externalIds.vndbId && (
                  <a
                    href={`https://vndb.org/${work.externalIds.vndbId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-white/90 transition hover:bg-white/20"
                  >
                    VNDB {work.externalIds.vndbId}
                    {work.externalScores?.vndbRating && (
                      <strong className="tabular-nums">
                        · {work.externalScores.vndbRating.toFixed(1)}
                      </strong>
                    )}
                    <ExternalLink className="h-3 w-3 opacity-70" />
                  </a>
                )}
                {work.externalIds.bangumiId && (
                  <a
                    href={`https://bgm.tv/subject/${work.externalIds.bangumiId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-white/90 transition hover:bg-white/20"
                  >
                    Bangumi #{work.externalIds.bangumiId}
                    {work.externalScores?.bangumiRating && (
                      <strong className="tabular-nums">
                        · {work.externalScores.bangumiRating.toFixed(1)}
                      </strong>
                    )}
                    <ExternalLink className="h-3 w-3 opacity-70" />
                  </a>
                )}
                {work.externalIds.erogamescapeId && (
                  <a
                    href={buildErogameScapeUrl(work.externalIds.erogamescapeId)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-white/90 transition hover:bg-white/20"
                  >
                    批评空间 #{work.externalIds.erogamescapeId}
                    {work.externalScores?.erogamescapeMedian && (
                      <strong className="tabular-nums">
                        · 中央值 {work.externalScores.erogamescapeMedian}
                      </strong>
                    )}
                    <ExternalLink className="h-3 w-3 opacity-70" />
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Standard Score Box */}
          <div className="flex shrink-0 flex-row items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/5 px-5 py-4 sm:flex-col sm:items-end">
            <div className="text-left sm:text-right">
              <div className="text-[11px] font-semibold tracking-wider text-white/60 uppercase">
                GalScale 标准分
              </div>
              <div className="mt-0.5 flex items-baseline gap-2 sm:justify-end">
                <span className="text-5xl font-black tracking-tight tabular-nums">
                  {standardCalc.finalScore !== null ? standardCalc.finalScore.toFixed(1) : '--'}
                </span>
                {standardCalc.score100 !== null && (
                  <span className="font-mono text-base font-bold text-white/60 tabular-nums">
                    / {standardCalc.score100}分
                  </span>
                )}
              </div>
            </div>
            {standardCalc.tier && (
              <div className="text-right">
                <span
                  className="inline-block rounded-full px-3 py-0.5 text-xs font-bold text-white"
                  style={{ backgroundColor: standardCalc.tier.color }}
                >
                  {standardCalc.tier.rank} · {standardCalc.tier.label}
                </span>
                <p className="mt-1 text-[11px] text-white/65">{standardCalc.tier.summary}</p>
              </div>
            )}
          </div>
        </div>

        {/* 3-Platform Calibration Strip */}
        {standardCalc.tier && (
          <div className="grid gap-2 border-t border-white/10 bg-white/[0.04] px-6 py-3 text-xs sm:grid-cols-3">
            <div className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-1.5">
              <span className="text-white/60">批评空间同档</span>
              <span className="font-semibold text-white tabular-nums">
                {standardCalc.tier.benchmarks.erogamescape}
                {work.externalScores?.erogamescapeMedian && (
                  <span className="ml-1.5 text-[#f3a69b]">
                    (实测 {work.externalScores.erogamescapeMedian})
                  </span>
                )}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-1.5">
              <span className="text-white/60">Bangumi 同档</span>
              <span className="font-semibold text-white tabular-nums">
                {standardCalc.tier.benchmarks.bangumi}
                {work.externalScores?.bangumiRating && (
                  <span className="ml-1.5 text-[#f3a69b]">
                    (实测 {work.externalScores.bangumiRating.toFixed(1)})
                  </span>
                )}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-1.5">
              <span className="text-white/60">VNDB 同档</span>
              <span className="font-semibold text-white tabular-nums">
                {standardCalc.tier.benchmarks.vndb}
                {work.externalScores?.vndbRating && (
                  <span className="ml-1.5 text-[#f3a69b]">
                    (实测 {work.externalScores.vndbRating.toFixed(1)})
                  </span>
                )}
              </span>
            </div>
          </div>
        )}

        {/* Flags footer strip */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-white/10 bg-black/20 px-6 py-2.5 text-[11px] text-white/75">
          <span className="mr-1 font-semibold text-white/50">作品事实开关：</span>
          {flagBadges.map((badge) => (
            <span key={badge} className="rounded-md bg-white/10 px-2 py-0.5">
              {badge}
            </span>
          ))}
        </div>
      </section>

      {/* Cap Warning if triggered */}
      {standardCalc.appliedTotalCap && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <div>
            <span className="font-bold">总分已触发封顶：</span>
            {standardCalc.appliedTotalCap.reason}（加权原始分 {standardCalc.rawScore?.toFixed(2)}{' '}
            → 最终分 {standardCalc.finalScore?.toFixed(1)}）
          </div>
        </div>
      )}

      {/* Overall Comment */}
      {rating.overallComment.trim() && (
        <section className="rounded-2xl border border-[#e3dfd6] bg-white p-5">
          <h2 className="text-xs font-bold tracking-wider text-[#8b92a1] uppercase">综合评价</h2>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#1c212b]">
            {rating.overallComment.trim()}
          </p>
        </section>
      )}

      {/* Main Dashboard: Radar + Personal Perspective | Category Breakdown */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left column: Radar + Personal Perspective */}
        <div className="space-y-5 lg:col-span-5">
          <section className="rounded-2xl border border-[#e3dfd6] bg-white p-5">
            <h2 className="mb-2 text-sm font-bold text-[#1c212b]">多维表现雷达图</h2>
            <RadarChart axes={radarAxes} primaryLabel={work.title} />
          </section>

          {/* Personal Perspective ("我的分") */}
          <section className="rounded-2xl border border-[#e3dfd6] bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-[#334680]" />
                <div>
                  <h2 className="text-sm font-bold text-[#1c212b]">个人视角（「我的分」）</h2>
                  <p className="text-[11px] text-[#5b6475]">
                    拖动权重试算你更看重的维度，不影响官方标准分
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPersonal((v) => !v)}
                className="rounded-lg border border-[#d8d3c8] px-2.5 py-1 text-xs font-semibold text-[#1c212b] hover:bg-[#f6f4ef]"
              >
                {showPersonal ? '收起调权' : '自定义权重'}
              </button>
            </div>

            {showPersonal && (
              <div className="mt-4 space-y-3 border-t border-[#efece5] pt-4">
                <div className="flex items-center justify-between rounded-xl bg-[#eef2fa] px-3.5 py-2.5">
                  <div>
                    <div className="text-[11px] font-semibold text-[#4a5a80]">按个人权重重算</div>
                    <div className="text-xs text-[#5b6475]">
                      标准分 {standardCalc.finalScore?.toFixed(1) ?? '--'}
                      {isWeightsCustomized &&
                        personalCalc.finalScore !== null &&
                        standardCalc.finalScore !== null && (
                          <span className="ml-1.5 font-semibold text-[#334680] tabular-nums">
                            (差值{' '}
                            {personalCalc.finalScore - standardCalc.finalScore >= 0 ? '+' : ''}
                            {(personalCalc.finalScore - standardCalc.finalScore).toFixed(1)})
                          </span>
                        )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-black text-[#334680] tabular-nums">
                      {personalCalc.finalScore !== null ? personalCalc.finalScore.toFixed(1) : '--'}
                    </span>
                    {isWeightsCustomized && (
                      <button
                        type="button"
                        onClick={resetPersonalWeights}
                        className="rounded-lg p-1.5 text-[#334680] hover:bg-white"
                        title="恢复标准权重"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-2.5">
                  {activeCategories.map((cat) => {
                    const currentW = customWeights[cat.id] ?? cat.weight;
                    return (
                      <div key={cat.id} className="flex items-center gap-3 text-xs">
                        <span className="w-20 shrink-0 font-semibold text-[#1c212b]">
                          {cat.code} {cat.shortLabel}
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={50}
                          step={1}
                          value={currentW}
                          onChange={(e) =>
                            setCustomWeights((prev) => ({
                              ...prev,
                              [cat.id]: Number(e.target.value),
                            }))
                          }
                          className="scale-slider flex-1"
                        />
                        <span className="w-12 text-right font-mono font-bold text-[#334680] tabular-nums">
                          {currentW}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right column: Category Breakdown + Sub-item Details */}
        <div className="space-y-3 lg:col-span-7">
          {activeCategories.map((cat) => (
            <section
              key={cat.id}
              className="rounded-2xl border border-[#e3dfd6] bg-white p-4 sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#1c212b] text-[11px] font-bold text-white">
                    {cat.code}
                  </span>
                  <h3 className="text-sm font-bold text-[#1c212b]">{cat.label}</h3>
                  <span className="rounded bg-[#efece5] px-1.5 py-0.5 text-[11px] font-medium text-[#5b6475] tabular-nums">
                    权重 {cat.weight}
                  </span>
                </div>
                <span
                  className={`text-lg font-extrabold tabular-nums ${cat.triggersLowCap ? 'text-red-600' : 'text-[#1c212b]'
                    }`}
                >
                  {cat.score !== null ? cat.score.toFixed(1) : 'N/A'}
                </span>
              </div>

              {/* Progress Bar */}
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#efece5]">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${((cat.score ?? 0) / 10) * 100}%`,
                    backgroundColor: cat.triggersLowCap
                      ? '#dc2626'
                      : (cat.score ?? 0) >= 8.5
                        ? '#d94e3b'
                        : (cat.score ?? 0) >= 7.5
                          ? '#0f766e'
                          : '#334680',
                  }}
                />
              </div>

              {/* Sub-items compact grid */}
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {cat.itemResults
                  .filter((it) => it.applicable)
                  .map((it) => {
                    const note = rating.notes[it.id]?.trim();
                    const grade = matchRubricGrade(it.effectiveScore);
                    return (
                      <div
                        key={it.id}
                        className="rounded-xl border border-[#efece5] bg-[#faf8f4] px-3 py-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#1c212b]">
                            <span className="mr-1 font-mono text-[#8b92a1]">{it.id}</span>
                            {it.label}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {grade && (
                              <span
                                className="inline-flex h-4 w-4 items-center justify-center rounded text-[10px] font-black text-white"
                                style={{ backgroundColor: grade.color }}
                              >
                                {grade.grade}
                              </span>
                            )}
                            <span className="font-mono text-xs font-bold text-[#1c212b] tabular-nums">
                              {it.effectiveScore !== null ? it.effectiveScore.toFixed(1) : 'N/A'}
                            </span>
                          </div>
                        </div>
                        {it.cappedBy && (
                          <div className="mt-0.5 text-[10px] font-semibold text-amber-700">
                            受「{it.cappedBy}」限至 {it.effectiveScore?.toFixed(1)}
                          </div>
                        )}
                        {note && (
                          <p className="mt-1 text-[11px] leading-relaxed text-[#5b6475]">{note}</p>
                        )}
                      </div>
                    );
                  })}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};
