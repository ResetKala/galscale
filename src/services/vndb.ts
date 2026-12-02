import { DEFAULT_WORK_FLAGS } from '../engine/scoring';
import type { GameplayLevel, WorkFlags } from '../types/rating';

export interface SearchCandidate {
  key: string;
  source: 'vndb' | 'bangumi' | 'erogamescape';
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
  externalIds: {
    vndbId?: string;
    bangumiId?: number;
    erogamescapeId?: number;
  };
  externalScores?: {
    vndbRating?: number;
    vndbVotes?: number;
    bangumiRating?: number;
    bangumiVotes?: number;
    bangumiRank?: number;
    erogamescapeMedian?: number;
    erogamescapeAverage2?: number;
    erogamescapeCount?: number;
    erogamescapeStdev?: number;
  };
  suggestedFlags?: WorkFlags;
  flagHints?: Partial<Record<keyof WorkFlags, string>>;
  tags?: string[];
}

interface VndbTitleEntry {
  lang: string;
  title: string;
  official?: boolean;
  main?: boolean;
}

interface VndbTagEntry {
  id: string;
  name: string;
  rating: number;
  spoiler: number;
}

interface VndbExtLink {
  url: string;
  label?: string;
  name?: string;
  id?: string;
}

interface VndbVnItem {
  id: string;
  title: string;
  alttitle?: string | null;
  titles?: VndbTitleEntry[];
  released?: string | null;
  rating?: number | null;
  votecount?: number | null;
  description?: string | null;
  image?: {
    url: string;
    sexual?: number;
    violence?: number;
  } | null;
  developers?: Array<{ id: string; name: string; original?: string | null }>;
  tags?: VndbTagEntry[];
  extlinks?: VndbExtLink[];
}

interface VndbResponse {
  results: VndbVnItem[];
  more: boolean;
}

const VNDB_ENDPOINT = 'https://api.vndb.org/kana/vn';
const VNDB_FIELDS =
  'id,title,alttitle,titles.lang,titles.title,titles.official,titles.main,released,rating,votecount,description,image.url,image.sexual,developers.name,developers.original,tags.id,tags.name,tags.rating,tags.spoiler,extlinks.url,extlinks.name,extlinks.id';

function stripVndbMarkup(text?: string | null): string | undefined {
  if (!text) return undefined;
  return text
    .replace(/\[url=[^\]]+\](.*?)\[\/url\]/gi, '$1')
    .replace(/\[\/?(?:b|i|u|s|spoiler|quote|code|raw)\]/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 280);
}

function pickPreferredTitles(item: VndbVnItem): {
  title: string;
  originalTitle?: string;
  localizedTitles: { zh?: string; ja?: string; en?: string };
  aliases: string[];
} {
  const titles = item.titles ?? [];
  const zhHans = titles.find((t) => t.lang === 'zh-Hans')?.title;
  const zhHant = titles.find((t) => t.lang === 'zh-Hant')?.title;
  const ja = titles.find((t) => t.lang === 'ja')?.title || item.alttitle || undefined;
  const en = titles.find((t) => t.lang === 'en')?.title || item.title;

  const zh = zhHans || zhHant;
  const primary = zh || ja || item.title;
  const originalTitle = ja && ja !== primary ? ja : item.title !== primary ? item.title : undefined;

  const aliasSet = new Set<string>();
  for (const candidate of [item.title, item.alttitle, ...titles.map((t) => t.title)]) {
    if (candidate && candidate !== primary && candidate !== originalTitle) {
      aliasSet.add(candidate);
    }
  }

  return {
    title: primary,
    originalTitle,
    localizedTitles: {
      zh: zh || undefined,
      ja: ja || item.title,
      en: en || item.title,
    },
    aliases: Array.from(aliasSet).slice(0, 5),
  };
}

function extractEgsIdFromExtlinks(extlinks?: VndbExtLink[]): number | undefined {
  if (!extlinks) return undefined;
  for (const link of extlinks) {
    if (
      link.name === 'egs' ||
      link.name === 'erogamescape' ||
      link.url?.includes('erogamescape')
    ) {
      const idMatch = link.id?.match(/\d+/) || link.url?.match(/game=(\d+)/);
      if (idMatch) return Number(idMatch[1] ?? idMatch[0]);
    }
  }
  return undefined;
}

function inferFlagsFromVndb(item: VndbVnItem): {
  flags: WorkFlags;
  hints: Partial<Record<keyof WorkFlags, string>>;
} {
  const flags: WorkFlags = { ...DEFAULT_WORK_FLAGS };
  const hints: Partial<Record<keyof WorkFlags, string>> = {};
  const tags = (item.tags ?? []).filter((t) => t.rating >= 1.5 && t.spoiler <= 1);
  const tagNames = tags.map((t) => t.name.toLowerCase());

  const hasTag = (patterns: string[]) =>
    tagNames.some((name) => patterns.some((p) => name.includes(p)));

  if (hasTag(['all ages', 'no sexual content'])) {
    flags.adult = false;
    hints.adult = 'VNDB 标签显示为全年龄 / 无成人内容';
  } else if (
    (item.image?.sexual ?? 0) >= 1 ||
    hasTag(['sexual content', 'eroge', 'nukige', 'hentai'])
  ) {
    flags.adult = true;
    hints.adult = 'VNDB 标签/分级提示含成人内容';
  }

  let gameplay: GameplayLevel = 'none';
  if (
    hasTag([
      'rpg',
      'strategy',
      'tactical',
      'simulation',
      'dungeon',
      'card game',
      'action',
      'turn-based',
      'management',
      'puzzle',
      'adventure gameplay',
      'gameplay',
    ])
  ) {
    gameplay = hasTag(['minigame', 'mini-game', 'optional gameplay']) ? 'aux' : 'core';
    hints.gameplay =
      gameplay === 'core'
        ? 'VNDB 标签包含核心玩法机制（RPG/策略/解谜等），请按实际确认'
        : 'VNDB 标签包含小游戏/辅助玩法';
  } else if (hasTag(['minigame', 'mini-game'])) {
    gameplay = 'aux';
    hints.gameplay = 'VNDB 标签提示含小游戏/辅助玩法';
  } else if (hasTag(['kinetic novel', 'no choices'])) {
    gameplay = 'none';
    hints.gameplay = 'VNDB 标签显示为纯阅读/视觉小说';
  }
  flags.gameplay = gameplay;

  if (hasTag(['linear plot', 'kinetic novel', 'single ending', 'no choices'])) {
    flags.multiRoute = false;
    hints.multiRoute = 'VNDB 标签提示为单线/视觉小说结构';
  } else if (hasTag(['multiple endings', 'heroine routes', 'branching plot', 'true route'])) {
    flags.multiRoute = true;
    hints.multiRoute = 'VNDB 标签提示含多结局/多攻略线路';
  }

  hints.voice = '默认开启，若为无配音独立作品请手动关闭';

  return { flags, hints };
}

function mapVndbItem(item: VndbVnItem): SearchCandidate {
  const { title, originalTitle, localizedTitles, aliases } = pickPreferredTitles(item);
  const dev = item.developers?.[0];
  const developer = dev ? dev.original || dev.name : undefined;
  const egsId = extractEgsIdFromExtlinks(item.extlinks);
  const { flags, hints } = inferFlagsFromVndb(item);

  return {
    key: `vndb:${item.id}`,
    source: 'vndb',
    title,
    originalTitle,
    localizedTitles,
    aliases,
    developer,
    released: item.released ?? undefined,
    coverUrl: item.image?.url,
    summary: stripVndbMarkup(item.description),
    externalIds: {
      vndbId: item.id,
      erogamescapeId: egsId,
    },
    externalScores:
      typeof item.rating === 'number'
        ? {
            vndbRating: Math.round(item.rating) / 10,
            vndbVotes: item.votecount ?? undefined,
          }
        : undefined,
    suggestedFlags: flags,
    flagHints: hints,
    tags: (item.tags ?? [])
      .filter((t) => t.spoiler === 0 && t.rating >= 2)
      .sort((a, b) => b.rating - a.rating)
      .slice(0, 6)
      .map((t) => t.name),
  };
}

export async function searchVndb(query: string): Promise<SearchCandidate[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const idMatch = trimmed.match(/(?:vndb\.org\/)?(v\d+)/i);
  const filters = idMatch
    ? ['id', '=', idMatch[1].toLowerCase()]
    : ['search', '=', trimmed];

  const response = await fetch(VNDB_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      filters,
      fields: VNDB_FIELDS,
      sort: idMatch ? 'id' : 'searchrank',
      results: 10,
    }),
  });

  if (!response.ok) {
    throw new Error(`VNDB 查询失败 (HTTP ${response.status})`);
  }

  const data = (await response.json()) as VndbResponse;
  return (data.results ?? []).map(mapVndbItem);
}

export interface VndbHydrationEntry {
  vndbId: string;
  coverUrl?: string;
  vndbRating?: number;
  vndbVotes?: number;
  erogamescapeId?: number;
}

/**
 * Fetches cover art, live VNDB score/votes, and ErogameScape extlinks in a single batch query.
 */
export async function fetchVndbBatchByIds(
  ids: string[]
): Promise<Record<string, VndbHydrationEntry>> {
  const uniqueIds = Array.from(new Set(ids.filter((id) => /^v\d+$/i.test(id))));
  if (uniqueIds.length === 0) return {};

  const filters =
    uniqueIds.length === 1
      ? ['id', '=', uniqueIds[0]]
      : ['or', ...uniqueIds.map((id) => ['id', '=', id])];

  const response = await fetch(VNDB_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      filters,
      fields: 'id,rating,votecount,image.url,extlinks.url,extlinks.name,extlinks.id',
      results: Math.min(uniqueIds.length, 25),
    }),
  });

  if (!response.ok) return {};
  const data = (await response.json()) as VndbResponse;
  const map: Record<string, VndbHydrationEntry> = {};

  for (const item of data.results ?? []) {
    map[item.id] = {
      vndbId: item.id,
      coverUrl: item.image?.url,
      vndbRating: typeof item.rating === 'number' ? Math.round(item.rating) / 10 : undefined,
      vndbVotes: item.votecount ?? undefined,
      erogamescapeId: extractEgsIdFromExtlinks(item.extlinks),
    };
  }
  return map;
}
