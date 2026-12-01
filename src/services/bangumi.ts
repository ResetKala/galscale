import { DEFAULT_WORK_FLAGS } from '../engine/scoring';
import type { WorkFlags } from '../types/rating';
import type { SearchCandidate } from './vndb';

export const BGM_TOKEN_STORAGE_KEY = 'galscale:bgm_token';
export const BGM_TOKEN_HELP_URL = 'https://next.bgm.tv/demo/access-token';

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
    rank?: number;
    score?: number;
    total?: number;
  };
  tags?: Array<{ name: string; count: number }>;
  infobox?: BangumiInfoboxItem[];
}

interface BangumiSearchResponse {
  data?: BangumiSubject[];
}

export function getBangumiToken(): string {
  try {
    return (localStorage.getItem(BGM_TOKEN_STORAGE_KEY) ?? '').trim();
  } catch {
    return '';
  }
}

export function setBangumiToken(token: string): void {
  try {
    const trimmed = token.trim();
    if (trimmed) {
      localStorage.setItem(BGM_TOKEN_STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(BGM_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage failures
  }
}

export function hasBangumiToken(): boolean {
  return getBangumiToken().length > 0;
}

function buildBangumiHeaders(withJsonBody = false): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (withJsonBody) {
    headers['Content-Type'] = 'application/json';
  }
  const token = getBangumiToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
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

function extractExternalLinks(infobox?: BangumiInfoboxItem[]): {
  vndbId?: string;
  erogamescapeId?: number;
} {
  if (!infobox) return {};
  const linkItem = infobox.find((item) => item.key === '链接');
  if (!linkItem || !Array.isArray(linkItem.value)) return {};
  let vndbId: string | undefined;
  let erogamescapeId: number | undefined;
  for (const entry of linkItem.value) {
    const url = entry.v ?? '';
    const vMatch = url.match(/vndb\.org\/(v\d+)/i);
    if (vMatch && !vndbId) vndbId = vMatch[1].toLowerCase();
    const egsMatch = url.match(/erogamescape.*?game=(\d+)/i);
    if (egsMatch && !erogamescapeId) erogamescapeId = Number(egsMatch[1]);
  }
  return { vndbId, erogamescapeId };
}

function inferFlagsFromBangumi(subject: BangumiSubject): {
  flags: WorkFlags;
  hints: Partial<Record<keyof WorkFlags, string>>;
} {
  const flags: WorkFlags = { ...DEFAULT_WORK_FLAGS };
  const hints: Partial<Record<keyof WorkFlags, string>> = {};
  const tagText = (subject.tags ?? []).map((t) => t.name.toLowerCase());

  if (
    subject.nsfw ||
    tagText.some((t) => t.includes('r18') || t.includes('黄油') || t.includes('拔作'))
  ) {
    flags.adult = true;
    hints.adult = 'Bangumi 标记或标签提示含成人内容';
  } else if (tagText.some((t) => t.includes('全年龄'))) {
    flags.adult = false;
    hints.adult = 'Bangumi 标签提示为全年龄作品';
  }

  if (
    tagText.some((t) =>
      ['rpg', 'slg', 'srpg', '战棋', '养成', '解谜', '推理'].some((k) => t.includes(k))
    )
  ) {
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
  const extLinks = extractExternalLinks(subject.infobox);

  return {
    key: `bangumi:${subject.id}`,
    source: 'bangumi',
    title,
    originalTitle,
    localizedTitles: {
      zh: subject.name_cn?.trim() || undefined,
      ja: subject.name,
    },
    aliases: [],
    developer: extractDeveloper(subject.infobox),
    released: subject.date || undefined,
    coverUrl: subject.images?.large || subject.images?.common || subject.images?.medium,
    summary: subject.summary?.replace(/\s+/g, ' ').trim().slice(0, 280) || undefined,
    externalIds: {
      bangumiId: subject.id,
      vndbId: extLinks.vndbId,
      erogamescapeId: extLinks.erogamescapeId,
    },
    externalScores:
      subject.rating?.score && subject.rating.score > 0
        ? {
            bangumiRating: Math.round(subject.rating.score * 10) / 10,
            bangumiVotes: subject.rating.total,
            bangumiRank:
              subject.rating.rank && subject.rating.rank > 0
                ? subject.rating.rank
                : undefined,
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
      headers: buildBangumiHeaders(false),
    });
    if (res.status === 404 && !hasBangumiToken()) {
      throw new Error(
        'Bangumi 返回 404：未登录匿名 API 无法访问 R18 / 敏感内容条目。请在下方填入 Bangumi Personal Access Token（需已在账号设置中开启敏感内容）后重试。'
      );
    }
    if (res.status === 401) {
      throw new Error('Bangumi Access Token 无效或已过期，请重新生成后再试。');
    }
    if (!res.ok) {
      throw new Error(`Bangumi 条目获取失败 (HTTP ${res.status})`);
    }
    const subject = (await res.json()) as BangumiSubject;
    return [mapBangumiSubject(subject)];
  }

  const filter: Record<string, unknown> = {
    type: [4], // 4 = Games
  };
  // When authenticated with a user token, explicitly include both SFW and R18 (nsfw: null)
  if (hasBangumiToken()) {
    filter.nsfw = null;
  }

  const response = await fetch('https://api.bgm.tv/v0/search/subjects?limit=12&offset=0', {
    method: 'POST',
    headers: buildBangumiHeaders(true),
    body: JSON.stringify({
      keyword: trimmed,
      sort: 'match',
      filter,
    }),
  });

  if (response.status === 401) {
    throw new Error('Bangumi Access Token 无效或已过期，请清除或重新粘贴后再搜索。');
  }
  if (!response.ok) {
    throw new Error(`Bangumi 搜索失败 (HTTP ${response.status})`);
  }

  const data = (await response.json()) as BangumiSearchResponse;
  return (data.data ?? []).map(mapBangumiSubject);
}

export interface BangumiHydrationEntry {
  bangumiId: number;
  bangumiRating?: number;
  bangumiVotes?: number;
  bangumiRank?: number;
  nsfw?: boolean;
}

/**
 * Politely hydrates live Bangumi scores for a list of subject IDs (concurrency = 3).
 * Automatically includes R18 subjects when the user has configured a Bangumi Access Token.
 */
export async function fetchBangumiBatchByIds(
  ids: number[]
): Promise<Record<number, BangumiHydrationEntry>> {
  const uniqueIds = Array.from(new Set(ids.filter((id) => Number.isFinite(id) && id > 0)));
  if (uniqueIds.length === 0) return {};

  const map: Record<number, BangumiHydrationEntry> = {};
  const headers = buildBangumiHeaders(false);

  for (let i = 0; i < uniqueIds.length; i += 3) {
    const chunk = uniqueIds.slice(i, i + 3);
    const settled = await Promise.all(
      chunk.map(async (id) => {
        try {
          const res = await fetch(`https://api.bgm.tv/v0/subjects/${id}`, { headers });
          if (!res.ok) return null;
          const s = (await res.json()) as BangumiSubject;
          return {
            bangumiId: s.id,
            bangumiRating:
              s.rating?.score && s.rating.score > 0
                ? Math.round(s.rating.score * 10) / 10
                : undefined,
            bangumiVotes: s.rating?.total,
            bangumiRank: s.rating?.rank && s.rating.rank > 0 ? s.rating.rank : undefined,
            nsfw: s.nsfw,
          } satisfies BangumiHydrationEntry;
        } catch {
          return null;
        }
      })
    );
    for (const item of settled) {
      if (item) map[item.bangumiId] = item;
    }
  }

  return map;
}
