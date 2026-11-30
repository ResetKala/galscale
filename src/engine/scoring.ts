import templateV2Raw from '../data/template.v2.json';
import type {
  ActiveCapInfo,
  CategoryResult,
  CategoryTemplate,
  FlagCondition,
  RatingTemplate,
  RubricGrade,
  RubricScaleDef,
  ScoreCalculationResult,
  ScoreTier,
  WorkFlags,
} from '../types/rating';

export const ACTIVE_TEMPLATE: RatingTemplate = templateV2Raw as RatingTemplate;
// Backward-friendly alias
export const TEMPLATE_V2: RatingTemplate = ACTIVE_TEMPLATE;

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

/**
 * Finds the closest rubric grade (S/A/B/C/D/F) for a numeric score.
 */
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
  return scale.find((s) => s.grade === grade)?.score ?? 6.8;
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
 * Pure scoring engine for GalScale v2.0.
 *
 * Rules:
 * 1. Apply item-level caps first (e.g. A2 <= 5.5, A4 <= 5.0, H3 <= 5.0).
 * 2. Category score = average of active, scored (non-null) sub-items.
 * 3. Raw score = Σ(categoryScore * weight) / Σ(weight of active & scored categories).
 * 4. Apply total-score caps (checked rules + dynamic low-category cap: cat < lowCategoryThreshold => cat + offset).
 * 5. Final score = min(rawScore, all triggered total caps), rounded to 1 decimal place.
 * 6. Also outputs score100 = Math.round(finalScore * 10) for ErogameScape (批评空间) parity.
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

  // 3. Raw score and total caps
  const rawScore = scoredWeightSum > 0 ? weightedTotal / scoredWeightSum : null;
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

  return {
    templateVersion: template.version,
    categories,
    activeWeightSum,
    scoredWeightSum,
    rawScore,
    finalScore,
    score100,
    tier,
    activeCaps,
    appliedTotalCap,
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
