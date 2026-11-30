import { DEFAULT_WORK_FLAGS } from '../engine/scoring';
import type { WorkFlags } from '../types/rating';
import type { SearchCandidate } from './vndb';

interface BangumiInfoboxItem {
  key: string;
  value: string | Array<{ k?: string; v: string }>;
}

interface BangumiSubject {
  id: number;
  name: string;
  name_cn?: string;
  date?: string;
  summary?: string;
  nsfw?: boolean;
  images?: {
    large?: string;
    common?: string;
    medium?: string;
  };
  rating?: {
    score?: number;
    total?: number;
  };
  tags?: Array<{ name: string; count: number }>;
  infobox?: BangumiInfoboxItem[];
}

interface BangumiSearchResponse {
  data?: BangumiSubject[];
}

function extractDeveloper(infobox?: BangumiInfoboxItem[]): string | undefined {
  if (!infobox) return undefined;
  const devItem = infobox.find((item) =>
    ['开发', '开发商', '制作', '品牌', '游戏厂商'].includes(item.key)
  );
  if (!devItem) return undefined;
  if (typeof devItem.value === 'string') return devItem.value;
  if (Array.isArray(devItem.value)) {
    return devItem.value.map((x) => x.v).filter(Boolean).join(' / ');
  }
  return undefined;
}

function inferFlagsFromBangumi(subject: BangumiSubject): {
  flags: WorkFlags;
  hints: Partial<Record<keyof WorkFlags, string>>;
} {
  const flags: WorkFlags = { ...DEFAULT_WORK_FLAGS };
  const hints: Partial<Record<keyof WorkFlags, string>> = {};
  const tagText = (subject.tags ?? []).map((t) => t.name.toLowerCase());

  if (subject.nsfw || tagText.some((t) => t.includes('r18') || t.includes('黄油') || t.includes('拔作'))) {
    flags.adult = true;
    hints.adult = 'Bangumi 标记或标签提示含成人内容';
  } else if (tagText.some((t) => t.includes('全年龄'))) {
    flags.adult = false;
    hints.adult = 'Bangumi 标签提示为全年龄作品';
  }

  if (tagText.some((t) => ['rpg', 'slg', 'srpg', '战棋', '养成', '解谜', '推理'].some((k) => t.includes(k)))) {
    flags.gameplay = 'core';
    hints.gameplay = 'Bangumi 标签提示含核心玩法机制，请按实际确认';
  }

  return { flags, hints };
}

function mapBangumiSubject(subject: BangumiSubject): SearchCandidate {
  const title = subject.name_cn?.trim() || subject.name;
  const originalTitle =
    subject.name_cn?.trim() && subject.name !== subject.name_cn.trim()
      ? subject.name
      : undefined;
  const { flags, hints } = inferFlagsFromBangumi(subject);

  return {
    key: `bangumi:${subject.id}`,
    source: 'bangumi',
    title,
    originalTitle,
    aliases: [],
    developer: extractDeveloper(subject.infobox),
    released: subject.date || undefined,
    coverUrl: subject.images?.large || subject.images?.common || subject.images?.medium,
    summary: subject.summary?.replace(/\s+/g, ' ').trim().slice(0, 280) || undefined,
    externalIds: {
      bangumiId: subject.id,
    },
    externalScores:
      subject.rating?.score && subject.rating.score > 0
        ? {
            bangumiRating: Math.round(subject.rating.score * 10) / 10,
            bangumiVotes: subject.rating.total,
          }
        : undefined,
    suggestedFlags: flags,
    flagHints: hints,
    tags: (subject.tags ?? []).slice(0, 6).map((t) => t.name),
  };
}

export async function searchBangumi(query: string): Promise<SearchCandidate[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  // Support direct Bangumi subject URL or ID (e.g. "https://bgm.tv/subject/12345")
  const urlMatch = trimmed.match(/(?:bgm\.tv|bangumi\.tv|chii\.in)\/subject\/(\d+)/i);
  if (urlMatch) {
    const id = Number(urlMatch[1]);
    const res = await fetch(`https://api.bgm.tv/v0/subjects/${id}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`Bangumi 条目获取失败 (HTTP ${res.status})`);
    }
    const subject = (await res.json()) as BangumiSubject;
    return [mapBangumiSubject(subject)];
  }

  const response = await fetch('https://api.bgm.tv/v0/search/subjects?limit=10&offset=0', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      keyword: trimmed,
      sort: 'match',
      filter: {
        type: [4], // 4 = Games
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Bangumi 搜索失败 (HTTP ${response.status})`);
  }

  const data = (await response.json()) as BangumiSearchResponse;
  return (data.data ?? []).map(mapBangumiSubject);
}
