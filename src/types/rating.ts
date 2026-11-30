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

export interface RubricOption {
  grade: RubricGrade;
  score: number;
  label: string;
  criteria: string;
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
  /** Category average below lowScoreThreshold triggers cap = catScore + lowScoreCapOffset */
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
  benchmarks: PlatformBenchmark;
}

export interface RubricScaleDef {
  grade: RubricGrade;
  score: number;
  label: string;
  shortDesc: string;
  color: string;
}

export interface RatingTemplate {
  version: string;
  name: string;
  description: string;
  updatedAt: string;
  passLine: number;
  lowCategoryThreshold: number;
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
  vndbRating?: number; // 0-10 scale
  vndbVotes?: number;
  bangumiRating?: number;
  bangumiVotes?: number;
  erogamescapeMedian?: number; // 0-100 scale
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
  /** itemId -> 0..10 (selected via S/A/B/C/D/F rubric or fine-tuned), or null for N/A */
  scores: Record<string, number | null>;
  notes: Record<string, string>;
  /** Checked cap rule ids */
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

export interface ScoreCalculationResult {
  templateVersion: string;
  categories: CategoryResult[];
  activeWeightSum: number;
  scoredWeightSum: number;
  rawScore: number | null;
  finalScore: number | null;
  /** 0-100 equivalent score aligned with ErogameScape (批评空间) */
  score100: number | null;
  tier: ScoreTier | null;
  activeCaps: ActiveCapInfo[];
  appliedTotalCap: ActiveCapInfo | null;
  totalActiveItems: number;
  totalScoredItems: number;
  isComplete: boolean;
}
