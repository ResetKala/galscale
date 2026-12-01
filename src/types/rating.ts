export type GameplayLevel = 'none' | 'aux' | 'core';

export type CompletionLevel = 'all_routes' | 'main_route' | 'partial';

export type DataSourceType = 'vndb' | 'bangumi' | 'erogamescape' | 'manual';

export type RubricGrade = 'S' | 'A' | 'B' | 'C' | 'D' | 'F';

export interface WorkFlags {
  voice: boolean;
  songs: boolean;
  multiRoute: boolean;
  extras: boolean;
  gameplay: GameplayLevel;
  adult: boolean;
}

export interface FlagCondition {
  flag: keyof WorkFlags;
  equals?: boolean | GameplayLevel;
  notEquals?: boolean | GameplayLevel;
  in?: Array<boolean | GameplayLevel>;
}

export interface SubItemTemplate {
  id: string;
  label: string;
  description: string;
  applicableIf?: FlagCondition;
  /** Explicit 6-tier behavior-anchored choices (S/A/B/C/D/F) */
  rubric: Record<RubricGrade, string>;
}

export interface CategoryWeightByFlag {
  flag: keyof WorkFlags;
  values: Record<string, number>;
}

export interface CategoryTemplate {
  id: string;
  code: string;
  label: string;
  shortLabel: string;
  weight?: number;
  weightByFlag?: CategoryWeightByFlag;
  applicableIf?: FlagCondition;
  /** Category average below lowCategoryThreshold triggers cap = catScore + lowScoreCapOffset */
  lowScoreCapOffset: number;
  items: SubItemTemplate[];
}

export interface CapRuleTemplate {
  id: string;
  label: string;
  description: string;
  kind: 'total_cap' | 'item_cap';
  maxScore: number;
  targetItemId?: string;
  applicableIf?: FlagCondition;
}

export interface PlatformBenchmark {
  erogamescape: string;
  bangumi: string;
  vndb: string;
}

export interface ScoreTier {
  rank: string;
  min: number;
  max: number;
  label: string;
  summary: string;
  color: string;
  benchmarks?: PlatformBenchmark;
}

export interface RubricScaleDef {
  grade: RubricGrade;
  score: number;
  label: string;
  shortDesc: string;
  color: string;
}

export interface PeakBonusConfig {
  threshold: number;
  exponent: number;
  factor: number;
  maxBonus: number;
}

export interface RatingTemplate {
  version: string;
  name: string;
  description: string;
  updatedAt: string;
  passLine: number;
  lowCategoryThreshold: number;
  peakBonusConfig?: PeakBonusConfig;
  rubricScale: RubricScaleDef[];
  tiers: ScoreTier[];
  categories: CategoryTemplate[];
  capRules: CapRuleTemplate[];
}

export interface ExternalIds {
  vndbId?: string;
  bangumiId?: number;
  erogamescapeId?: number;
}

export interface ExternalScores {
  vndbRating?: number; // 0-10 Bayesian rating
  vndbVotes?: number;
  bangumiRating?: number; // 0-10 mean rating
  bangumiVotes?: number;
  bangumiRank?: number; // Bangumi weighted rank (#1, #2, ...)
  erogamescapeMedian?: number; // 0-100 median (authoritative headline)
  erogamescapeAverage2?: number; // 0-100 trimmed average
  erogamescapeCount?: number; // valid sample count (count2)
  erogamescapeStdev?: number; // dispersion (stdev)
}

export interface WorkMeta {
  id: string;
  title: string;
  originalTitle?: string;
  localizedTitles?: {
    zh?: string;
    ja?: string;
    en?: string;
  };
  aliases: string[];
  developer?: string;
  released?: string;
  coverUrl?: string;
  summary?: string;
  source: DataSourceType;
  externalIds: ExternalIds;
  externalScores?: ExternalScores;
  flags: WorkFlags;
  flagHints?: Partial<Record<keyof WorkFlags, string>>;
  createdAt: string;
  updatedAt: string;
}

export interface RatingEntry {
  id: string;
  workId: string;
  templateVersion: string;
  completion: CompletionLevel;
  scores: Record<string, number | null>;
  notes: Record<string, string>;
  caps: string[];
  overallComment: string;
  ratedAt: string;
  updatedAt: string;
}

export interface RatedWorkRecord {
  work: WorkMeta;
  rating: RatingEntry;
}

export interface ActiveCapInfo {
  id: string;
  label: string;
  kind: 'total_cap' | 'item_cap' | 'low_category_cap';
  limit: number;
  targetId?: string;
  triggered: boolean;
  reason: string;
}

export interface CategoryResult {
  id: string;
  code: string;
  label: string;
  shortLabel: string;
  weight: number;
  applicable: boolean;
  score: number | null;
  scoredCount: number;
  activeItemCount: number;
  triggersLowCap: boolean;
  lowCapLimit: number | null;
  itemResults: Array<{
    id: string;
    label: string;
    applicable: boolean;
    rawScore: number | null;
    effectiveScore: number | null;
    cappedBy?: string;
  }>;
}

export interface DimensionDeviation {
  id: string;
  code: string;
  label: string;
  score: number;
  delta: number;
}

export interface ScoreCalculationResult {
  templateVersion: string;
  categories: CategoryResult[];
  activeWeightSum: number;
  scoredWeightSum: number;
  baseScore: number | null;
  peakBonus: number;
  rawScore: number | null;
  finalScore: number | null;
  /** 0-100 equivalent score */
  score100: number | null;
  tier: ScoreTier | null;
  activeCaps: ActiveCapInfo[];
  appliedTotalCap: ActiveCapInfo | null;
  categoryMean: number | null;
  strengths: DimensionDeviation[];
  weaknesses: DimensionDeviation[];
  totalActiveItems: number;
  totalScoredItems: number;
  isComplete: boolean;
}
