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
import {
  getCategoryLabel,
  getCategoryShort,
  getCompletionLabel,
  getItemLabel,
  getTierLabel,
  getTierSummary,
  getWorkTitle,
  useI18n,
} from '../i18n';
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
  const { locale, t } = useI18n();
  const { work, rating } = record;
  const standardWeights = useMemo(() => getStandardWeights(work.flags), [work.flags]);
  const [showPersonal, setShowPersonal] = useState(false);
  const [customWeights, setCustomWeights] = useState<Record<string, number>>(standardWeights);
  const [copiedShare, setCopiedShare] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [radarMode, setRadarMode] = useState<'absolute' | 'deviation'>('absolute');

  const displayTitle = getWorkTitle(work, locale);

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
    label: getCategoryShort(c.id, locale),
    value: c.score,
  }));

  const handleCopyShare = async () => {
    try {
      const link = encodeShareLink(record);
      await navigator.clipboard.writeText(link);
      setCopiedShare(true);
      onToast(t.copiedBtn);
      setTimeout(() => setCopiedShare(false), 2500);
    } catch {
      onToast('复制失败，请检查剪贴板权限');
    }
  };

  const handleExportPng = async () => {
    try {
      setExporting(true);
      await exportRatingCardPng(record, locale);
      onToast('PNG 评测卡已开始下载');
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
    work.flags.multiRoute ? '多线攻略' : '单线',
    work.flags.extras ? '含特典/鉴赏' : null,
    work.flags.gameplay === 'core'
      ? `${t.coreGameplay} (H×25)`
      : work.flags.gameplay === 'aux'
        ? `${t.auxGameplay} (H×10)`
        : t.pureNovel,
    work.flags.adult ? `${t.adultTag} (S×8)` : t.allAgesTag,
  ].filter(Boolean) as string[];

  const hasExternalScores = Boolean(
    work.externalScores?.erogamescapeMedian ||
      work.externalScores?.bangumiRating ||
      work.externalScores?.vndbRating
  );

  return (
    <div className="space-y-4 pb-12">
      {/* Shared Preview Banner */}
      {isSharedPreview && (
        <div className="acg-panel flex flex-wrap items-center justify-between gap-3 border-[#2f66b0]/40 bg-[#eef3fa] px-4 py-3 text-xs text-[#1c2434]">
          <div>
            <span className="font-bold text-[#2f66b0]">{t.sharedBannerTitle}</span>
            <p className="mt-0.5 text-[#536078]">{t.sharedBannerDesc}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {onSaveSharedToLibrary && (
              <button
                type="button"
                onClick={onSaveSharedToLibrary}
                className="inline-flex items-center gap-1.5 rounded border border-[#2f66b0] bg-white px-3 py-1.5 text-xs font-semibold text-[#2f66b0] transition hover:bg-[#2f66b0] hover:text-white"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                {t.saveToLibBtn}
              </button>
            )}
            {onRateSameWorkFromShared && (
              <button
                type="button"
                onClick={onRateSameWorkFromShared}
                className="inline-flex items-center gap-1.5 rounded bg-[#e04868] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#c43252]"
              >
                <Edit3 className="h-3.5 w-3.5" />
                {t.rateSameBtn}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded border border-[#dfe4ec] bg-white px-3 py-1.5 text-xs font-medium text-[#536078] transition hover:border-[#192236] hover:text-[#1c2434]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t.backLibrary}
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportPng}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 rounded border border-[#dfe4ec] bg-white px-3 py-1.5 text-xs font-semibold text-[#1c2434] transition hover:border-[#192236]"
          >
            <Download className="h-3.5 w-3.5" />
            {exporting ? t.exportingBtn : t.exportPngBtn}
          </button>
          <button
            type="button"
            onClick={handleCopyShare}
            className="inline-flex items-center gap-1.5 rounded border border-[#dfe4ec] bg-white px-3 py-1.5 text-xs font-semibold text-[#1c2434] transition hover:border-[#192236]"
          >
            {copiedShare ? (
              <Check className="h-3.5 w-3.5 text-[#1a7f74]" />
            ) : (
              <Share2 className="h-3.5 w-3.5" />
            )}
            {copiedShare ? t.copiedBtn : t.copyShareBtn}
          </button>
          {!isSharedPreview && onCompareWith && (
            <button
              type="button"
              onClick={onCompareWith}
              className="inline-flex items-center gap-1.5 rounded border border-[#dfe4ec] bg-white px-3 py-1.5 text-xs font-semibold text-[#2f66b0] transition hover:border-[#2f66b0]"
            >
              <GitCompareArrows className="h-3.5 w-3.5" />
              {t.compareBtn}
            </button>
          )}
          {!isSharedPreview && onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex items-center gap-1.5 rounded bg-[#192236] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#e04868]"
            >
              <Edit3 className="h-3.5 w-3.5" />
              {t.editScoreBtn}
            </button>
          )}
        </div>
      </div>

      {/* Magazine Masthead Card */}
      <section className="acg-panel overflow-hidden border-l-4 border-l-[#e04868]">
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            {work.coverUrl ? (
              <img
                src={work.coverUrl}
                alt={displayTitle}
                className="h-32 w-[90px] shrink-0 rounded-[4px] border border-[#dfe4ec] object-cover"
              />
            ) : (
              <div className="flex h-32 w-[90px] shrink-0 flex-col justify-between rounded-[4px] border border-[#111827] bg-[#192236] p-2 text-white">
                <span className="h-[3px] w-full bg-[#e04868]" />
                <span className="line-clamp-3 text-xs leading-snug font-bold text-white/90">
                  {displayTitle}
                </span>
                <span className="font-score text-[10px] text-white/50">
                  {work.released?.slice(0, 4) ?? 'GAL'}
                </span>
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#8490a6]">
                <span className="font-score font-semibold text-[#e04868]">
                  GALSCALE v{standardCalc.templateVersion}
                </span>
                <span>·</span>
                <span className="font-medium text-[#536078]">
                  {getCompletionLabel(rating.completion, locale)}
                </span>
                {work.released && (
                  <>
                    <span>·</span>
                    <span className="font-score">{work.released}</span>
                  </>
                )}
              </div>
              <h1 className="mt-1 text-xl font-bold tracking-tight text-[#1c2434] sm:text-2xl">
                {displayTitle}
              </h1>
              {work.originalTitle && work.originalTitle !== displayTitle && (
                <p className="mt-0.5 text-xs text-[#536078]">{work.originalTitle}</p>
              )}
              {work.developer && (
                <p className="mt-1 text-xs text-[#536078]">
                  <strong className="text-[#1c2434]">{work.developer}</strong>
                </p>
              )}

              {/* External links */}
              <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                {work.externalIds.vndbId && (
                  <a
                    href={`https://vndb.org/${work.externalIds.vndbId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded border border-[#dfe4ec] bg-[#f8f9fc] px-2 py-0.5 font-score text-[#1c2434] transition hover:border-[#2f66b0] hover:text-[#2f66b0]"
                  >
                    VNDB {work.externalIds.vndbId}
                    <ExternalLink className="h-3 w-3 opacity-60" />
                  </a>
                )}
                {work.externalIds.bangumiId && (
                  <a
                    href={`https://bgm.tv/subject/${work.externalIds.bangumiId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded border border-[#dfe4ec] bg-[#f8f9fc] px-2 py-0.5 font-score text-[#1c2434] transition hover:border-[#e04868] hover:text-[#e04868]"
                  >
                    Bangumi #{work.externalIds.bangumiId}
                    <ExternalLink className="h-3 w-3 opacity-60" />
                  </a>
                )}
                {work.externalIds.erogamescapeId && (
                  <a
                    href={buildErogameScapeUrl(work.externalIds.erogamescapeId)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded border border-[#dfe4ec] bg-[#f8f9fc] px-2 py-0.5 font-score text-[#1c2434] transition hover:border-[#192236]"
                  >
                    ES #{work.externalIds.erogamescapeId}
                    <ExternalLink className="h-3 w-3 opacity-60" />
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Score Stamp Box */}
          <div className="flex shrink-0 flex-row items-center justify-between gap-4 rounded border border-[#dfe4ec] bg-[#192236] px-5 py-4 text-white sm:flex-col sm:items-end">
            <div className="text-left sm:text-right">
              <div className="font-score text-[10px] tracking-wider text-white/60 uppercase">
                {t.totalScoreLabel}
              </div>
              <div className="mt-0.5 flex items-baseline gap-1.5 sm:justify-end">
                <span className="font-score text-5xl font-bold leading-none">
                  {standardCalc.score100 !== null ? standardCalc.score100 : '--'}
                </span>
                <span className="font-score text-sm text-white/65">
                  {t.ptsUnit} /{' '}
                  {standardCalc.finalScore !== null ? standardCalc.finalScore.toFixed(1) : '--'}
                </span>
              </div>
              {standardCalc.baseScore !== null && (
                <div className="mt-1 font-score text-[11px] text-white/65">
                  {t.baseAvgLabel} {standardCalc.baseScore.toFixed(2)}
                  {standardCalc.peakBonus > 0 && ` + ${t.peakBonusLabel} ${standardCalc.peakBonus.toFixed(2)}`}
                </div>
              )}
            </div>
            {standardCalc.tier && (
              <div className="text-right">
                <span
                  className="inline-block rounded px-2.5 py-0.5 font-score text-xs font-bold text-white"
                  style={{ backgroundColor: standardCalc.tier.color }}
                >
                  {standardCalc.tier.rank} · {getTierLabel(standardCalc.tier.rank, locale)}
                </span>
                <p className="mt-1 text-[11px] text-white/70">
                  {getTierSummary(standardCalc.tier.rank, locale)}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Independent External Community Reference Strip */}
        {hasExternalScores && (
          <div className="border-t border-[#dfe4ec] bg-[#f8f9fc] px-5 py-2.5 text-xs">
            <div className="mb-1.5 text-[10.5px] font-medium text-[#8490a6]">
              {t.externalRefLabel}
            </div>
            <div className="flex flex-wrap gap-3">
              {work.externalScores?.erogamescapeMedian && (
                <span className="inline-flex items-center gap-1.5 rounded border border-[#dfe4ec] bg-white px-2.5 py-1">
                  <span className="text-[#536078]">{t.esMedianLabel}</span>
                  <strong className="font-score text-[#1c2434]">
                    {work.externalScores.erogamescapeMedian}
                  </strong>
                  {work.externalScores.erogamescapeCount && (
                    <span className="font-score text-[10px] text-[#8490a6]">
                      (n={work.externalScores.erogamescapeCount})
                    </span>
                  )}
                </span>
              )}
              {work.externalScores?.bangumiRating && (
                <span className="inline-flex items-center gap-1.5 rounded border border-[#dfe4ec] bg-white px-2.5 py-1">
                  <span className="text-[#536078]">{t.bgmScoreLabel}</span>
                  <strong className="font-score text-[#1c2434]">
                    {work.externalScores.bangumiRating.toFixed(1)}
                  </strong>
                </span>
              )}
              {work.externalScores?.vndbRating && (
                <span className="inline-flex items-center gap-1.5 rounded border border-[#dfe4ec] bg-white px-2.5 py-1">
                  <span className="text-[#536078]">{t.vndbRatingLabel}</span>
                  <strong className="font-score text-[#1c2434]">
                    {work.externalScores.vndbRating.toFixed(1)}
                  </strong>
                </span>
              )}
            </div>
          </div>
        )}

        {/* Flags Strip */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-[#edf0f5] bg-white px-5 py-2 text-[11px] text-[#536078]">
          <span className="mr-1 font-semibold text-[#8490a6]">{t.flagsPrefix}</span>
          {flagBadges.map((badge) => (
            <span
              key={badge}
              className="rounded-[3px] border border-[#dfe4ec] bg-[#f8f9fc] px-2 py-0.5"
            >
              {badge}
            </span>
          ))}
        </div>
      </section>

      {/* Cap Warning */}
      {standardCalc.appliedTotalCap && (
        <div className="acg-panel flex items-start gap-2 border-[#f2cbd4] bg-[#fdf0f3] px-4 py-2.5 text-xs text-[#c82348]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <strong>{t.capTriggeredLabel}</strong>
            {standardCalc.appliedTotalCap.reason}（{t.rawPrefix} {standardCalc.rawScore?.toFixed(2)} →{' '}
            {standardCalc.finalScore?.toFixed(1)}）
          </div>
        </div>
      )}

      {/* Overall Comment */}
      {rating.overallComment.trim() && (
        <section className="acg-panel p-4">
          <h2 className="font-score text-[11px] font-bold tracking-wider text-[#8490a6] uppercase">
            {t.reviewCommentHeading}
          </h2>
          <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-[#1c2434]">
            {rating.overallComment.trim()}
          </p>
        </section>
      )}

      {/* 2-Column Breakdown */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Dual-Mode Radar + Strengths/Weaknesses + Personal Weights */}
        <div className="space-y-4 lg:col-span-5">
          <section className="acg-panel p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold tracking-wider text-[#536078] uppercase">
                {t.radarHeading}
              </h2>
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

            <RadarChart axes={radarAxes} primaryLabel={displayTitle} mode={radarMode} />

            {/* Strengths & Weaknesses */}
            {(standardCalc.strengths.length > 0 || standardCalc.weaknesses.length > 0) && (
              <div className="mt-3 space-y-1.5 border-t border-[#edf0f5] pt-3 text-[11px]">
                {standardCalc.strengths.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-[#c82348]">{t.strengthsLabel}:</span>
                    {standardCalc.strengths.map((s) => (
                      <span
                        key={s.id}
                        className="rounded border border-[#f2cbd4] bg-[#fdf0f3] px-1.5 py-0.5 font-score font-semibold text-[#c82348]"
                      >
                        {getCategoryShort(s.id, locale)} {s.score.toFixed(1)} (+{s.delta.toFixed(1)})
                      </span>
                    ))}
                  </div>
                )}
                {standardCalc.weaknesses.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-[#2f66b0]">{t.weaknessesLabel}:</span>
                    {standardCalc.weaknesses.map((w) => (
                      <span
                        key={w.id}
                        className="rounded border border-[#cbd9ee] bg-[#eef3fa] px-1.5 py-0.5 font-score font-semibold text-[#2f66b0]"
                      >
                        {getCategoryShort(w.id, locale)} {w.score.toFixed(1)} ({w.delta.toFixed(1)})
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          <section className="acg-panel p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-[#2f66b0]" />
                <div>
                  <h2 className="text-xs font-bold text-[#1c2434]">{t.personalWeightTitle}</h2>
                  <p className="text-[11px] text-[#8490a6]">{t.personalWeightDesc}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPersonal((v) => !v)}
                className="rounded border border-[#dfe4ec] bg-[#f8f9fc] px-2.5 py-1 text-[11px] font-semibold text-[#1c2434] hover:border-[#192236]"
              >
                {showPersonal ? t.personalCollapse : t.personalExpand}
              </button>
            </div>

            {showPersonal && (
              <div className="mt-3 space-y-3 border-t border-[#edf0f5] pt-3">
                <div className="flex items-center justify-between rounded border border-[#d6e0f0] bg-[#eef3fa] px-3 py-2">
                  <div>
                    <div className="text-[11px] font-semibold text-[#2f66b0]">
                      {t.personalResultLabel}
                    </div>
                    <div className="text-[11px] text-[#536078]">
                      {t.standardScorePrefix} {standardCalc.finalScore?.toFixed(1) ?? '--'}
                      {isWeightsCustomized &&
                        personalCalc.finalScore !== null &&
                        standardCalc.finalScore !== null && (
                          <span className="ml-1.5 font-score font-semibold text-[#2f66b0]">
                            ({personalCalc.finalScore - standardCalc.finalScore >= 0 ? '+' : ''}
                            {(personalCalc.finalScore - standardCalc.finalScore).toFixed(1)})
                          </span>
                        )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-score text-2xl font-bold text-[#2f66b0]">
                      {personalCalc.finalScore !== null ? personalCalc.finalScore.toFixed(1) : '--'}
                    </span>
                    {isWeightsCustomized && (
                      <button
                        type="button"
                        onClick={resetPersonalWeights}
                        className="rounded p-1 text-[#2f66b0] hover:bg-white"
                        title={t.resetWeightsTitle}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  {activeCategories.map((cat) => {
                    const currentW = customWeights[cat.id] ?? cat.weight;
                    return (
                      <div key={cat.id} className="flex items-center gap-3 text-xs">
                        <span className="w-20 shrink-0 font-medium text-[#1c2434]">
                          {cat.code} {getCategoryShort(cat.id, locale)}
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
                        <span className="w-10 text-right font-score font-bold text-[#2f66b0]">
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

        {/* Right: Category Table & Sub-item Breakdown */}
        <div className="space-y-3 lg:col-span-7">
          {activeCategories.map((cat) => (
            <section key={cat.id} className="acg-panel overflow-hidden">
              <div className="flex items-center justify-between gap-2 border-b border-[#edf0f5] bg-[#f8f9fc] px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-[3px] bg-[#192236] font-score text-[11px] font-bold text-white">
                    {cat.code}
                  </span>
                  <h3 className="text-sm font-bold text-[#1c2434]">
                    {getCategoryLabel(cat.id, locale)}
                  </h3>
                  <span className="rounded border border-[#dfe4ec] bg-white px-1.5 py-0.5 font-score text-[10px] font-semibold text-[#536078]">
                    {t.weightLabel} {cat.weight}
                  </span>
                </div>
                <span
                  className={`font-score text-lg font-bold ${
                    cat.triggersLowCap ? 'text-[#c82348]' : 'text-[#1c2434]'
                  }`}
                >
                  {cat.score !== null ? cat.score.toFixed(1) : 'N/A'}
                </span>
              </div>

              <div className="px-4 py-3">
                <div className="mb-3 h-1.5 w-full overflow-hidden rounded-[2px] bg-[#edf0f5]">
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

                <div className="divide-y divide-[#edf0f5]">
                  {cat.itemResults
                    .filter((it) => it.applicable)
                    .map((it) => {
                      const note = rating.notes[it.id]?.trim();
                      const grade = matchRubricGrade(it.effectiveScore);
                      return (
                        <div key={it.id} className="py-2 first:pt-0 last:pb-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#1c2434]">
                              <span className="mr-1.5 font-score text-[#8490a6]">{it.id}</span>
                              {getItemLabel(it.id, locale)}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {it.cappedBy && (
                                <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                                  ≤ {it.effectiveScore?.toFixed(1)}
                                </span>
                              )}
                              {grade && (
                                <span
                                  className="inline-flex h-4 w-4 items-center justify-center rounded-[3px] font-score text-[10px] font-bold text-white"
                                  style={{ backgroundColor: grade.color }}
                                >
                                  {grade.grade}
                                </span>
                              )}
                              <span className="w-8 text-right font-score text-xs font-bold text-[#1c2434]">
                                {it.effectiveScore !== null ? it.effectiveScore.toFixed(1) : 'N/A'}
                              </span>
                            </div>
                          </div>
                          {note && (
                            <p className="mt-1 text-[11px] leading-relaxed text-[#536078]">
                              {note}
                            </p>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};
