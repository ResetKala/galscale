import { describe, expect, it } from 'vitest';
import {
  ACTIVE_TEMPLATE,
  calculateScore,
  DEFAULT_WORK_FLAGS,
  matchRubricGrade,
  scoreForRubricGrade,
} from './scoring';
import type { WorkFlags } from '../types/rating';

describe('GalScale v3.0 scoring engine (wide scale + peak bonus + deviation profile)', () => {
  it('places standard commercial baseline (all C = 5.8) at 5.8 with zero peak bonus', () => {
    const flags: WorkFlags = {
      voice: true,
      songs: true,
      multiRoute: true,
      extras: true,
      gameplay: 'none',
      adult: false,
    };

    const cScore = scoreForRubricGrade('C'); // 5.8
    const scores: Record<string, number> = {};
    for (const cat of ACTIVE_TEMPLATE.categories) {
      if (cat.id === 'H' || cat.id === 'S') continue;
      for (const item of cat.items) {
        scores[item.id] = cScore;
      }
    }

    const res = calculateScore({ flags, scores });
    expect(res.activeWeightSum).toBe(100);
    expect(res.baseScore).toBeCloseTo(5.8, 5);
    expect(res.peakBonus).toBe(0);
    expect(res.finalScore).toBe(5.8);
    expect(res.tier?.rank).toBe('5.5+');
    expect(res.tier?.label).toBe('合格');
    expect(res.strengths).toHaveLength(0);
    expect(res.weaknesses).toHaveLength(0);
  });

  it('rewards standout specialist masterpieces over bland all-rounders via peak bonus and detects strengths/weaknesses', () => {
    const flags: WorkFlags = {
      voice: true,
      songs: true,
      multiRoute: true,
      extras: true,
      gameplay: 'none',
      adult: false,
    };

    // Bland all-rounder: all B (7.0) -> no standout peak
    const blandScores: Record<string, number> = {};
    for (const cat of ACTIVE_TEMPLATE.categories) {
      if (cat.id === 'H' || cat.id === 'S') continue;
      for (const item of cat.items) {
        blandScores[item.id] = scoreForRubricGrade('B'); // 7.0
      }
    }
    const bland = calculateScore({ flags, scores: blandScores });
    expect(bland.peakBonus).toBe(0);
    expect(bland.finalScore).toBe(7.0);

    // Specialist classic: standout Scenario (9.5) + Cast (8.8) + Music (9.2), honest low C (5.8) & F (5.0)
    const specialist = calculateScore({
      flags,
      scores: {
        A1: 9.5,
        A2: 9.5,
        A3: 9.5,
        A4: 9.5,
        B1: 8.8,
        B2: 8.8,
        B3: 8.8,
        B4: 8.8,
        C1: 5.8,
        C2: 5.8,
        C3: 5.8,
        D1: 9.2,
        D2: 9.2,
        D3: 9.2,
        E1: 6.5,
        E2: 6.5,
        F1: 5.0,
        F2: 5.0,
        F3: 5.0,
      },
    });

    // Base weighted: 9.5*0.35 + 8.8*0.20 + 5.8*0.15 + 9.2*0.10 + 6.5*0.10 + 5.0*0.10 = 8.025
    expect(specialist.baseScore).toBeCloseTo(8.025, 3);
    expect(specialist.peakBonus).toBeGreaterThan(0.4);
    expect(specialist.finalScore).toBeGreaterThanOrEqual(8.4);
    expect(specialist.tier?.rank).toBe('8.2+');
    expect(specialist.strengths.map((s) => s.id)).toContain('A');
    expect(specialist.weaknesses.map((w) => w.id)).toContain('F');
    expect(specialist.weaknesses.map((w) => w.id)).toContain('C');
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
        A1: 7.0,
        A2: 7.0,
        A3: 7.0,
        A4: 7.0,
        B1: 7.0,
        B2: 7.0,
        B3: 7.0,
        B4: 2.0, // ignored (multiRoute=false)
        D2: 2.0, // ignored (songs=false)
        D3: 2.0, // ignored (voice=false)
        F3: 2.0, // ignored (extras=false)
        H1: 2.0, // ignored (gameplay=none)
        S1: 2.0, // ignored (adult=false)
      },
    });

    expect(res.activeWeightSum).toBe(100);
    expect(res.finalScore).toBe(7.0);
    expect(res.categories.find((c) => c.id === 'B')?.activeItemCount).toBe(3);
    expect(res.categories.find((c) => c.id === 'D')?.activeItemCount).toBe(1);
    expect(res.categories.find((c) => c.id === 'H')?.applicable).toBe(false);
    expect(res.categories.find((c) => c.id === 'S')?.applicable).toBe(false);
  });

  it('applies calibrated v3.0 total-score caps (bad_ending=7.2, severe_tech=6.4)', () => {
    const flags: WorkFlags = { ...DEFAULT_WORK_FLAGS, gameplay: 'none', adult: false };
    const badEnding = calculateScore({
      flags,
      scores: { A1: 9.5, B1: 9.5, C1: 8.2 },
      caps: ['bad_ending'],
    });
    expect(badEnding.finalScore).toBe(7.2);
    expect(badEnding.tier?.rank).toBe('6.5+');

    const techIssue = calculateScore({
      flags,
      scores: { A1: 9.5, B1: 9.5, C1: 8.2 },
      caps: ['bad_ending', 'severe_tech_issues'],
    });
    expect(techIssue.finalScore).toBe(6.4);
    expect(techIssue.appliedTotalCap?.id).toBe('severe_tech_issues');
  });

  it('applies calibrated item-level caps before averaging categories', () => {
    const flags: WorkFlags = { ...DEFAULT_WORK_FLAGS, gameplay: 'core', adult: false };
    const res = calculateScore({
      flags,
      scores: {
        A1: 8.2,
        A2: 8.2, // capped to 4.2 by excessive_filler
        A4: 9.5, // capped to 4.0 by plagiarism_patchwork
        H1: 8.2,
        H3: 8.2, // capped to 4.2 by gameplay_story_disconnect
      },
      caps: ['excessive_filler', 'plagiarism_patchwork', 'gameplay_story_disconnect'],
    });

    const catA = res.categories.find((c) => c.id === 'A');
    const catH = res.categories.find((c) => c.id === 'H');
    expect(catA?.score).toBeCloseTo((8.2 + 4.2 + 4.0) / 3, 5);
    expect(catH?.score).toBeCloseTo((8.2 + 4.2) / 2, 5);
  });

  it('triggers dynamic low-category cap when a category falls below 4.2 (+3.0 normal, +2.5 gameplay)', () => {
    const normalLow = calculateScore({
      flags: { ...DEFAULT_WORK_FLAGS, gameplay: 'none', adult: false },
      scores: { A1: 9.5, B1: 9.5, F1: 3.5 }, // F < 4.2 => 3.5 + 3.0 = 6.5
    });
    expect(normalLow.finalScore).toBe(6.5);
    expect(normalLow.appliedTotalCap?.kind).toBe('low_category_cap');

    const gameplayLow = calculateScore({
      flags: { ...DEFAULT_WORK_FLAGS, gameplay: 'aux', adult: false },
      scores: { A1: 9.5, B1: 9.5, H1: 3.5 }, // H < 4.2 => 3.5 + 2.5 = 6.0
    });
    expect(gameplayLow.finalScore).toBe(6.0);
  });

  it('matches wide rubric grades accurately and supports personal custom weights', () => {
    expect(matchRubricGrade(9.5)?.grade).toBe('S');
    expect(matchRubricGrade(5.8)?.grade).toBe('C');
    expect(matchRubricGrade(2.0)?.grade).toBe('F');

    const flags: WorkFlags = { ...DEFAULT_WORK_FLAGS, gameplay: 'none', adult: false };
    const standard = calculateScore({ flags, scores: { A1: 5.8, C1: 9.5 } });
    const artLover = calculateScore({
      flags,
      scores: { A1: 5.8, C1: 9.5 },
      customWeights: { A: 10, C: 40 },
    });
    expect(standard.finalScore).toBeLessThan(artLover.finalScore!);
  });
});
