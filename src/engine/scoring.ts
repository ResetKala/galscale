import templateV3Raw from '../data/template.v3.json';
import type {
  ActiveCapInfo,
  CategoryResult,
  CategoryTemplate,
  DimensionDeviation,
  FlagCondition,
  RatingTemplate,
  RubricGrade,
  RubricScaleDef,
  ScoreCalculationResult,
  ScoreTier,
  WorkFlags,
} from '../types/rating';

export const ACTIVE_TEMPLATE: RatingTemplate = templateV3Raw as RatingTemplate;
export const TEMPLATE_V3: RatingTemplate = ACTIVE_TEMPLATE;

export const DEFAULT_WORK_FLAGS: WorkFlags = {
  voice: true,
  songs: true,
  multiRoute: true,
  extras: true,
  gameplay: 'none',
  adult: true,
};

export function clampScore(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.min(10, Math.max(0, Math.round(value * 10) / 10));
}

export function roundToOneDecimal(value: number): number {
  return Math.round((value + Number.EPSILON) * 10) / 10;
}

export function roundToTwoDecimals(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function evaluateFlagCondition(
  condition: FlagCondition | undefined,
  flags: WorkFlags
): boolean {
  if (!condition) return true;
  const current = flags[condition.flag];

  if (condition.equals !== undefined && current !== condition.equals) {
    return false;
  }
  if (condition.notEquals !== undefined && current === condition.notEquals) {
    return false;
  }
  if (condition.in !== undefined && !condition.in.includes(current)) {
    return false;
  }
  return true;
}

export function resolveCategoryWeight(
  category: CategoryTemplate,
  flags: WorkFlags,
  customWeights?: Partial<Record<string, number>>
): number {
  if (customWeights && typeof customWeights[category.id] === 'number') {
    return Math.max(0, customWeights[category.id]!);
  }
  if (category.weightByFlag) {
    const flagVal = String(flags[category.weightByFlag.flag]);
    return category.weightByFlag.values[flagVal] ?? 0;
  }
  return category.weight ?? 0;
}

export function getScoreTier(
  score: number | null,
  tiers: ScoreTier[] = ACTIVE_TEMPLATE.tiers
): ScoreTier | null {
  if (score === null) return null;
  const rounded = roundToOneDecimal(score);
  for (const tier of tiers) {
    if (rounded >= tier.min && rounded <= tier.max) {
      return tier;
    }
  }
  return tiers[tiers.length - 1] ?? null;
}

export function matchRubricGrade(
  score: number | null,
  scale: RubricScaleDef[] = ACTIVE_TEMPLATE.rubricScale
): RubricScaleDef | null {
  if (score === null) return null;
  let best = scale[0];
  let minDiff = Infinity;
  for (const entry of scale) {
    const diff = Math.abs(score - entry.score);
    if (diff < minDiff) {
      minDiff = diff;
      best = entry;
    }
  }
  return best ?? null;
}

export function scoreForRubricGrade(
  grade: RubricGrade,
  scale: RubricScaleDef[] = ACTIVE_TEMPLATE.rubricScale
): number {
  return scale.find((s) => s.grade === grade)?.score ?? ACTIVE_TEMPLATE.passLine;
}

export interface CalculateScoreInput {
  template?: RatingTemplate;
  flags: WorkFlags;
  scores: Record<string, number | null | undefined>;
  caps?: string[];
  /** Optional custom weights for "个人视角（我的分）", never mutates standard score */
  customWeights?: Partial<Record<string, number>>;
}

/**
 * Pure scoring engine for GalScale v3.0.
 *
 * Rules:
 * 1. Apply item-level caps first (e.g. A2 <= 4.2, A4 <= 4.0, H3 <= 4.2).
 * 2. Category score = average of active, scored (non-null) sub-items.
 * 3. Base score = Σ(categoryScore * weight) / Σ(weight of active & scored categories).
 * 4. Peak Bonus (Mechanism #2): dimensions scoring above threshold (7.5) earn a convex
 *    weighted bonus (capped at maxBonus 0.8), so honest low scores on minor dimensions
 *    never unfairly drag down a masterpiece.
 * 5. Raw score = min(10, baseScore + peakBonus).
 * 6. Apply total-score caps (checked rules + dynamic low-category cap: cat < 4.2 => cat + offset).
 * 7. Extract category mean, relative strengths (delta >= +0.3), and weaknesses (delta <= -0.3).
 */
export function calculateScore(input: CalculateScoreInput): ScoreCalculationResult {
  const template = input.template ?? ACTIVE_TEMPLATE;
  const { flags, scores, customWeights } = input;
  const checkedCapSet = new Set(input.caps ?? []);

  const activeCaps: ActiveCapInfo[] = [];
  const itemCapMap = new Map<string, { limit: number; ruleId: string; label: string }>();

  // 1. Inspect explicit cap rules
  for (const rule of template.capRules) {
    if (!checkedCapSet.has(rule.id)) continue;
    if (!evaluateFlagCondition(rule.applicableIf, flags)) continue;

    if (rule.kind === 'item_cap' && rule.targetItemId) {
      const existing = itemCapMap.get(rule.targetItemId);
      if (!existing || rule.maxScore < existing.limit) {
        itemCapMap.set(rule.targetItemId, {
          limit: rule.maxScore,
          ruleId: rule.id,
          label: rule.label,
        });
      }
      const rawVal = scores[rule.targetItemId];
      const triggered = typeof rawVal === 'number' && rawVal > rule.maxScore;
      activeCaps.push({
        id: rule.id,
        label: rule.label,
        kind: 'item_cap',
        limit: rule.maxScore,
        targetId: rule.targetItemId,
        triggered,
        reason: `${rule.label}：${rule.targetItemId} 上限 ${rule.maxScore.toFixed(1)}`,
      });
    } else if (rule.kind === 'total_cap') {
      activeCaps.push({
        id: rule.id,
        label: rule.label,
        kind: 'total_cap',
        limit: rule.maxScore,
        triggered: false,
        reason: `${rule.label}：总分上限 ${rule.maxScore.toFixed(1)}`,
      });
    }
  }

  // 2. Compute each category
  let activeWeightSum = 0;
  let scoredWeightSum = 0;
  let weightedTotal = 0;
  let totalActiveItems = 0;
  let totalScoredItems = 0;

  const categories: CategoryResult[] = template.categories.map((cat) => {
    const catApplicable = evaluateFlagCondition(cat.applicableIf, flags);
    const weight = catApplicable ? resolveCategoryWeight(cat, flags, customWeights) : 0;

    if (catApplicable) {
      activeWeightSum += weight;
    }

    let sum = 0;
    let scoredCount = 0;
    let activeItemCount = 0;

    const itemResults = cat.items.map((item) => {
      const itemApplicable = catApplicable && evaluateFlagCondition(item.applicableIf, flags);
      const rawValue = scores[item.id];
      const hasNumericScore = typeof rawValue === 'number' && !Number.isNaN(rawValue);
      const normalizedRaw = hasNumericScore ? clampScore(rawValue) : null;

      let effectiveScore = normalizedRaw;
      let cappedBy: string | undefined;

      if (itemApplicable) {
        activeItemCount += 1;
        totalActiveItems += 1;

        if (effectiveScore !== null) {
          const itemCap = itemCapMap.get(item.id);
          if (itemCap && effectiveScore > itemCap.limit) {
            effectiveScore = itemCap.limit;
            cappedBy = itemCap.label;
          }
          sum += effectiveScore;
          scoredCount += 1;
          totalScoredItems += 1;
        }
      }

      return {
        id: item.id,
        label: item.label,
        applicable: itemApplicable,
        rawScore: normalizedRaw,
        effectiveScore: itemApplicable ? effectiveScore : null,
        cappedBy,
      };
    });

    const catScore = catApplicable && scoredCount > 0 ? sum / scoredCount : null;

    if (catApplicable && catScore !== null && weight > 0) {
      weightedTotal += catScore * weight;
      scoredWeightSum += weight;
    }

    const triggersLowCap =
      catApplicable && catScore !== null && catScore < template.lowCategoryThreshold;
    const lowCapLimit = triggersLowCap
      ? roundToOneDecimal(catScore + cat.lowScoreCapOffset)
      : null;

    if (triggersLowCap && lowCapLimit !== null && catScore !== null) {
      activeCaps.push({
        id: `low_cat_${cat.id}`,
        label: `${cat.code} ${cat.shortLabel}短板封顶`,
        kind: 'low_category_cap',
        limit: lowCapLimit,
        targetId: cat.id,
        triggered: false,
        reason: `${cat.code} ${cat.label} (${catScore.toFixed(1)}) < ${template.lowCategoryThreshold.toFixed(1)} → 总分上限 ${lowCapLimit.toFixed(1)}`,
      });
    }

    return {
      id: cat.id,
      code: cat.code,
      label: cat.label,
      shortLabel: cat.shortLabel,
      weight,
      applicable: catApplicable,
      score: catScore,
      scoredCount,
      activeItemCount,
      triggersLowCap,
      lowCapLimit,
      itemResults,
    };
  });

  // 3. Base weighted score & Peak Bonus (convex standout reward)
  const baseScore = scoredWeightSum > 0 ? weightedTotal / scoredWeightSum : null;
  let peakBonus = 0;

  if (baseScore !== null && template.peakBonusConfig && scoredWeightSum > 0) {
    const { threshold, exponent, factor, maxBonus } = template.peakBonusConfig;
    const span = Math.max(0.1, 10 - threshold);
    let bonusSum = 0;

    for (const cat of categories) {
      if (!cat.applicable || cat.score === null || cat.weight <= 0) continue;
      if (cat.score > threshold) {
        const share = cat.weight / scoredWeightSum;
        const normalizedPeak = Math.min(1, (cat.score - threshold) / span);
        bonusSum += share * Math.pow(normalizedPeak, exponent) * factor;
      }
    }
    peakBonus = roundToTwoDecimals(Math.min(maxBonus, bonusSum));
  }

  const rawScore = baseScore !== null ? Math.min(10, baseScore + peakBonus) : null;

  // 4. Total caps
  let finalNumeric = rawScore;
  let appliedTotalCap: ActiveCapInfo | null = null;

  if (rawScore !== null) {
    for (const cap of activeCaps) {
      if (cap.kind === 'item_cap') continue;
      if (rawScore > cap.limit) {
        cap.triggered = true;
        if (finalNumeric !== null && cap.limit < finalNumeric) {
          finalNumeric = cap.limit;
          appliedTotalCap = cap;
        }
      }
    }
  }

  const finalScore = finalNumeric !== null ? roundToOneDecimal(finalNumeric) : null;
  const score100 = finalScore !== null ? Math.round(finalScore * 10) : null;
  const tier = getScoreTier(finalScore, template.tiers);

  // 5. Strength & Weakness Profile (relative to category unweighted mean)
  const scoredCats = categories.filter((c) => c.applicable && c.score !== null);
  const categoryMean =
    scoredCats.length >= 2
      ? scoredCats.reduce((acc, c) => acc + c.score!, 0) / scoredCats.length
      : null;

  const deviations: DimensionDeviation[] =
    categoryMean !== null
      ? scoredCats.map((c) => ({
          id: c.id,
          code: c.code,
          label: c.shortLabel,
          score: roundToOneDecimal(c.score!),
          delta: roundToOneDecimal(c.score! - categoryMean),
        }))
      : [];

  const strengths = deviations
    .filter((d) => d.delta >= 0.3)
    .sort((a, b) => b.delta - a.delta)
    .slice(0, 2);

  const weaknesses = deviations
    .filter((d) => d.delta <= -0.3)
    .sort((a, b) => a.delta - b.delta)
    .slice(0, 2);

  return {
    templateVersion: template.version,
    categories,
    activeWeightSum,
    scoredWeightSum,
    baseScore,
    peakBonus,
    rawScore,
    finalScore,
    score100,
    tier,
    activeCaps,
    appliedTotalCap,
    categoryMean,
    strengths,
    weaknesses,
    totalActiveItems,
    totalScoredItems,
    isComplete: totalActiveItems > 0 && totalScoredItems === totalActiveItems,
  };
}

export function getStandardWeights(
  flags: WorkFlags,
  template: RatingTemplate = ACTIVE_TEMPLATE
): Record<string, number> {
  const weights: Record<string, number> = {};
  for (const cat of template.categories) {
    if (evaluateFlagCondition(cat.applicableIf, flags)) {
      weights[cat.id] = resolveCategoryWeight(cat, flags);
    }
  }
  return weights;
}
