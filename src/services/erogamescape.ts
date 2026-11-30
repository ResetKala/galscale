import { DEFAULT_WORK_FLAGS } from '../engine/scoring';
import type { SearchCandidate } from './vndb';

export const EGS_GAME_URL_BASE =
  'https://erogamescape.dyndns.org/~ap2/ero/toukei_kaiseki/game.php?game=';

export function buildErogameScapeUrl(gameId: number): string {
  return `${EGS_GAME_URL_BASE}${gameId}`;
}

export function buildErogameScapeSearchUrl(keyword: string): string {
  return `https://erogamescape.dyndns.org/~ap2/ero/toukei_kaiseki/kensaku.php?category=game&word_category=name&word=${encodeURIComponent(keyword)}`;
}

/**
 * Extracts ErogameScape game ID from a full URL or numeric ID like "egs:12345" or "game=12345".
 */
export function parseErogameScapeInput(input: string): number | null {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/game=(\d+)/i);
  if (urlMatch) return Number(urlMatch[1]);
  const prefixMatch = trimmed.match(/^(?:egs|erogamescape)[:#/\s]+(\d+)$/i);
  if (prefixMatch) return Number(prefixMatch[1]);
  return null;
}

/**
 * Attempts to query the optional Cloudflare Pages Function proxy (`/api/egs`).
 * On pure GitHub Pages static hosting, gracefully falls back to URL/ID parsing or guidance.
 */
export async function searchErogameScape(query: string): Promise<{
  candidates: SearchCandidate[];
  proxyAvailable: boolean;
  notice?: string;
}> {
  const directId = parseErogameScapeInput(query);

  try {
    const res = await fetch(`/api/egs?q=${encodeURIComponent(query.trim())}`, {
      headers: { Accept: 'application/json' },
    });
    const contentType = res.headers.get('content-type') ?? '';
    if (res.ok && contentType.includes('application/json')) {
      const payload = (await res.json()) as { results?: SearchCandidate[] };
      return {
        candidates: payload.results ?? [],
        proxyAvailable: true,
      };
    }
  } catch {
    // Expected on GitHub Pages / local static dev without CF Pages Functions
  }

  if (directId !== null) {
    return {
      proxyAvailable: false,
      candidates: [
        {
          key: `egs:${directId}`,
          source: 'erogamescape',
          title: `批评空间作品 #${directId}`,
          aliases: [],
          externalIds: { erogamescapeId: directId },
          suggestedFlags: { ...DEFAULT_WORK_FLAGS },
          flagHints: {
            adult: '已绑定批评空间 ID，请手动补充作品标题、中央值与事实开关',
          },
        },
      ],
      notice:
        '已识别批评空间 ID！因批评空间未开放浏览器跨域（CORS），纯静态站无法直连抓取网页，建档后可一键跳转原页对照中央值。',
    };
  }

  return {
    proxyAvailable: false,
    candidates: [],
    notice:
      '批评空间（ErogameScape）未开放浏览器 CORS 接口。推荐先用 VNDB 检索（会自动提取关联的批评空间 ID），或直接粘贴批评空间链接（game.php?game=数字），或在 Cloudflare Pages 启用内置的 functions/api/egs.ts。',
  };
}
