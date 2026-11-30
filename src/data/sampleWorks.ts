import { ACTIVE_TEMPLATE } from '../engine/scoring';
import type { RatedWorkRecord } from '../types/rating';

/**
 * Sample pre-populated v2.0 records calibrated with the 6-tier rubric (S/A/B/C/D/F)
 * and aligned with ErogameScape / Bangumi / VNDB reference benchmarks.
 */
export const SAMPLE_RECORDS: RatedWorkRecord[] = [
  {
    work: {
      id: 'sample-wa2-v2',
      title: '白色相簿2（v2 示例）',
      originalTitle: 'WHITE ALBUM2',
      aliases: ['WA2', '白学'],
      developer: 'Leaf / AQUAPLUS',
      released: '2011-12-22',
      summary:
        '纯视觉小说（无玩法、全语音）标杆示例：使用 S/A/B/C/D/F 六档清晰判定，标准分精准落入 9.0 传世神作档（对齐批评空间 90台 / Bangumi 9.1 / VNDB 9.0）。',
      source: 'manual',
      externalIds: {
        vndbId: 'v7771',
        bangumiId: 22290,
        erogamescapeId: 15106,
      },
      externalScores: {
        vndbRating: 9.0,
        bangumiRating: 9.1,
        erogamescapeMedian: 92,
      },
      flags: {
        voice: true,
        songs: true,
        multiRoute: true,
        extras: true,
        gameplay: 'none',
        adult: true,
      },
      createdAt: '2026-11-30T00:00:00.000Z',
      updatedAt: '2026-11-30T00:00:00.000Z',
    },
    rating: {
      id: 'rating-sample-wa2-v2',
      workId: 'sample-wa2-v2',
      templateVersion: ACTIVE_TEMPLATE.version,
      completion: 'all_routes',
      scores: {
        A1: 9.4, // S
        A2: 9.4, // S
        A3: 8.5, // A
        A4: 9.4, // S
        B1: 9.4, // S
        B2: 9.4, // S
        B3: 8.5, // A
        B4: 8.5, // A
        C1: 8.5, // A
        C2: 8.5, // A
        C3: 8.5, // A
        D1: 9.4, // S
        D2: 9.4, // S
        D3: 9.4, // S
        E1: 8.5, // A
        E2: 9.4, // S
        F1: 7.6, // B
        F2: 8.5, // A
        F3: 8.5, // A
        S1: 8.5, // A
        S2: 9.4, // S
        S3: 8.5, // A
      },
      notes: {
        B2: '三角关系心理拉扯的教科书级刻画，情感张力无可替代',
        D2: '届かない恋与時の魔法响起即杀伤力拉满',
        E2: '冬日氛围与寂寥空气感独步业界',
      },
      caps: [],
      overallComment:
        'v2.0 标尺演示：纯阅读向天花板之一，在核心维度多拿 S/A 档，最终稳定落在 9.0（90分 · SSS 传世神作），与批评空间 92 / BGM 9.1 / VNDB 9.0 高度一致。',
      ratedAt: '2026-11-30T00:00:00.000Z',
      updatedAt: '2026-11-30T00:00:00.000Z',
    },
  },
  {
    work: {
      id: 'sample-r10-v2',
      title: '兰斯 10 -决战-（v2 示例）',
      originalTitle: 'ランス10 -決戦-',
      aliases: ['Rance X', '兰斯X'],
      developer: 'ALICESOFT',
      released: '2018-02-23',
      summary:
        '核心玩法（H 权重 25）+ 无语音（自动隐藏 D3）演示样本：展示高权重玩法模块与六档选择体系如何协同工作。',
      source: 'manual',
      externalIds: {
        vndbId: 'v20802',
        bangumiId: 226254,
        erogamescapeId: 25624,
      },
      externalScores: {
        vndbRating: 9.1,
        bangumiRating: 9.2,
        erogamescapeMedian: 95,
      },
      flags: {
        voice: false,
        songs: true,
        multiRoute: true,
        extras: true,
        gameplay: 'core',
        adult: true,
      },
      createdAt: '2026-11-30T00:00:00.000Z',
      updatedAt: '2026-11-30T00:00:00.000Z',
    },
    rating: {
      id: 'rating-sample-r10-v2',
      workId: 'sample-r10-v2',
      templateVersion: ACTIVE_TEMPLATE.version,
      completion: 'all_routes',
      scores: {
        A1: 9.4, // S
        A2: 8.5, // A
        A3: 8.5, // A
        A4: 9.4, // S
        B1: 9.4, // S
        B2: 8.5, // A
        B3: 9.4, // S
        B4: 8.5, // A
        C1: 8.5, // A
        C2: 8.5, // A
        C3: 7.6, // B
        D1: 8.5, // A
        D2: 8.5, // A
        E1: 8.5, // A
        E2: 8.5, // A
        F1: 8.5, // A
        F2: 8.5, // A
        F3: 9.4, // S
        H1: 9.4, // S
        H2: 8.5, // A
        H3: 9.4, // S
        H4: 7.6, // B
        S1: 7.6, // B
        S2: 7.6, // B
        S3: 7.6, // B
      },
      notes: {
        A1: '系列三十余年收官集大成，多结局收束极为扎实',
        H1: '卡牌构筑与世界线救援机制极其上头',
        H4: '多周目刷 CP 略肝，但继承机制很良心',
      },
      caps: [],
      overallComment:
        'v2.0 标尺演示：核心玩法（权重 25）+ 无语音（自动关闭 D3）示例，最终得分 8.7（87分 · SS 顶尖名作）。',
      ratedAt: '2026-11-30T00:00:00.000Z',
      updatedAt: '2026-11-30T00:00:00.000Z',
    },
  },
];
