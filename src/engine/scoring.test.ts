import { describe, expect, it } from 'vitest';
import {
  ACTIVE_TEMPLATE,
  calculateScore,
  DEFAULT_WORK_FLAGS,
  matchRubricGrade,
  scoreForRubricGrade,
} from './scoring';
import type { WorkFlags } from '../types/rating';

describe('GalScale v2.0 scoring engine (ErogameScape / Bangumi / VNDB aligned)', () => {
  it('sums core category weights to exactly 100 and aligns standard commercial average to 6.8–7.4 (70台)', () => {
    const flags: WorkFlags = {
      voice: true,
      songs: true,
      multiRoute: true,
      extras: true,
      gameplay: 'none',
      adult: false,
    };

    const cScore = scoreForRubricGrade('C'); // 6.8
    const bScore = scoreForRubricGrade('B'); // 7.6
    const scores: Record<string, number> = {};
    for (const cat of ACTIVE_TEMPLATE.categories) {
      if (cat.id === 'H' || cat.id === 'S') continue;
      for (const item of cat.items) {
        scores[item.id] = cat.id === 'C' || cat.id === 'D' ? bScore : cScore;
      }
    }

    const res = calculateScore({ flags, scores });
    expect(res.activeWeightSum).toBe(100);
    // (6.8*75 + 7.6*25) / 100 = 7.0
    expect(res.finalScore).toBe(7.0);
    expect(res.score100).toBe(70);
    expect(res.tier?.rank).toBe('70台');
    expect(res.tier?.label).toBe('及格');
    expect(res.tier?.benchmarks.erogamescape).toContain('70–74');
  });

  it('calibrates top masterpieces to 9.0+ (90+ 神作 / ErogameScape 90台)', () => {
    const flags: WorkFlags = {
      voice: true,
      songs: true,
      multiRoute: true,
      extras: true,
      gameplay: 'core',
      adult: true,
    };

    const sScore = scoreForRubricGrade('S'); // 9.4
    const aScore = scoreForRubricGrade('A'); // 8.5
    const scores: Record<string, number> = {};
    for (const cat of ACTIVE_TEMPLATE.categories) {
      for (const item of cat.items) {
        scores[item.id] = cat.id === 'A' || cat.id === 'B' || cat.id === 'H' ? sScore : aScore;
      }
    }

    const res = calculateScore({ flags, scores });
    expect(res.activeWeightSum).toBe(133); // 100 + 25 + 8
    expect(res.finalScore).toBeGreaterThanOrEqual(9.0);
    expect(res.tier?.rank).toBe('90+');
    expect(res.tier?.label).toBe('神作');
  });

  it('normalizes cleanly when optional modules and flag-gated sub-items are off', () => {
    const flags: WorkFlags = {
      voice: false,
      songs: false,
      multiRoute: false,
      extras: false,
      gameplay: 'none',
      adult: false,
    };

    const res = calculateScore({
      flags,
      scores: {
        A1: 8.5,
        A2: 8.5,
        A3: 8.5,
        A4: 8.5,
        B1: 8.5,
        B2: 8.5,
        B3: 8.5,
        B4: 3.5, // ignored (multiRoute=false)
        D2: 3.5, // ignored (songs=false)
        D3: 3.5, // ignored (voice=false)
        F3: 3.5, // ignored (extras=false)
        H1: 3.5, // ignored (gameplay=none)
        S1: 3.5, // ignored (adult=false)
      },
    });

    expect(res.activeWeightSum).toBe(100);
    expect(res.finalScore).toBe(8.5);
    expect(res.categories.find((c) => c.id === 'B')?.activeItemCount).toBe(3);
    expect(res.categories.find((c) => c.id === 'D')?.activeItemCount).toBe(1);
    expect(res.categories.find((c) => c.id === 'H')?.applicable).toBe(false);
    expect(res.categories.find((c) => c.id === 'S')?.applicable).toBe(false);
  });

  it('applies calibrated v2.0 total-score caps (bad_ending=7.8, severe_tech=7.4)', () => {
    const flags: WorkFlags = { ...DEFAULT_WORK_FLAGS, gameplay: 'none', adult: false };
    const badEnding = calculateScore({
      flags,
      scores: { A1: 9.4, B1: 9.4, C1: 8.5 },
      caps: ['bad_ending'],
    });
    expect(badEnding.finalScore).toBe(7.8);
    expect(badEnding.tier?.rank).toBe('75+'); // Cannot reach 8.0+ 佳作档

    const techIssue = calculateScore({
      flags,
      scores: { A1: 9.4, B1: 9.4, C1: 8.5 },
      caps: ['bad_ending', 'severe_tech_issues'],
    });
    expect(techIssue.finalScore).toBe(7.4);
    expect(techIssue.appliedTotalCap?.id).toBe('severe_tech_issues');
  });

  it('applies calibrated item-level caps before averaging categories', () => {
    const flags: WorkFlags = { ...DEFAULT_WORK_FLAGS, gameplay: 'core', adult: false };
    const res = calculateScore({
      flags,
      scores: {
        A1: 8.5,
        A2: 8.5, // capped to 5.5 by excessive_filler
        A4: 9.4, // capped to 5.0 by plagiarism_patchwork
        H1: 8.5,
        H3: 8.5, // capped to 5.0 by gameplay_story_disconnect
      },
      caps: ['excessive_filler', 'plagiarism_patchwork', 'gameplay_story_disconnect'],
    });

    const catA = res.categories.find((c) => c.id === 'A');
    const catH = res.categories.find((c) => c.id === 'H');
    expect(catA?.score).toBeCloseTo((8.5 + 5.5 + 5.0) / 3, 5);
    expect(catH?.score).toBeCloseTo((8.5 + 5.0) / 2, 5);
  });

  it('triggers dynamic low-category cap when a category falls below 5.0 (+2.8 normal, +2.3 gameplay)', () => {
    const normalLow = calculateScore({
      flags: { ...DEFAULT_WORK_FLAGS, gameplay: 'none', adult: false },
      scores: { A1: 9.4, B1: 9.4, F1: 4.5 }, // F < 5.0 => 4.5 + 2.8 = 7.3
    });
    expect(normalLow.finalScore).toBe(7.3);
    expect(normalLow.appliedTotalCap?.kind).toBe('low_category_cap');

    const gameplayLow = calculateScore({
      flags: { ...DEFAULT_WORK_FLAGS, gameplay: 'aux', adult: false },
      scores: { A1: 9.4, B1: 9.4, H1: 4.0 }, // H < 5.0 => 4.0 + 2.3 = 6.3
    });
    expect(gameplayLow.finalScore).toBe(6.3);
  });

  it('matches rubric grades accurately and supports personal custom weights', () => {
    expect(matchRubricGrade(9.4)?.grade).toBe('S');
    expect(matchRubricGrade(6.8)?.grade).toBe('C');
    expect(matchRubricGrade(3.5)?.grade).toBe('F');

    const flags: WorkFlags = { ...DEFAULT_WORK_FLAGS, gameplay: 'none', adult: false };
    const standard = calculateScore({ flags, scores: { A1: 6.8, C1: 9.4 } });
    const artLover = calculateScore({
      flags,
      scores: { A1: 6.8, C1: 9.4 },
      customWeights: { A: 10, C: 40 },
    });
    // Standard: (6.8*35 + 9.4*15) / 50 = 7.58 -> 7.6
    expect(standard.finalScore).toBe(7.6);
    // Art lover: (6.8*10 + 9.4*40) / 50 = 8.88 -> 8.9
    expect(artLover.finalScore).toBe(8.9);
  });
});
