import { DEFAULT_WORK_FLAGS } from '../engine/scoring';
import type { SearchCandidate } from './vndb';

export const EGS_GAME_URL_BASE =
  'https://erogamescape.dyndns.org/~ap2/ero/toukei_kaiseki/game.php?game=';

export const EGS_PROXY_STORAGE_KEY = 'galscale:egs_proxy_url';

export function buildErogameScapeUrl(gameId: number): string {
  return `${EGS_GAME_URL_BASE}${gameId}`;
}

export function buildErogameScapeSearchUrl(keyword: string): string {
  return `https://erogamescape.dyndns.org/~ap2/ero/toukei_kaiseki/kensaku.php?category=game&word_category=name&word=${encodeURIComponent(keyword)}`;
}

/**
 * Normalizes a custom ErogameScape proxy endpoint URL.
 * Accepts http://, https://, or relative paths starting with '/', strips trailing slashes (except bare '/').
 */
export function normalizeEgsProxyEndpoint(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (!/^(?:https?:\/\/|\/)/i.test(trimmed)) return '';
  if (trimmed === '/') return '/';
  return trimmed.replace(/\/+$/, '');
}

export function getEgsProxyUrl(): string {
  try {
    return (localStorage.getItem(EGS_PROXY_STORAGE_KEY) ?? '').trim();
  } catch {
    return '';
  }
}

export function setEgsProxyUrl(url: string): void {
  try {
    const normalized = normalizeEgsProxyEndpoint(url);
    if (normalized) {
      localStorage.setItem(EGS_PROXY_STORAGE_KEY, normalized);
    } else {
      localStorage.removeItem(EGS_PROXY_STORAGE_KEY);
    }
  } catch {
    // ignore storage failures
  }
}

export function hasEgsProxyUrl(): boolean {
  return normalizeEgsProxyEndpoint(getEgsProxyUrl()).length > 0;
}

/**
 * Extracts ErogameScape game ID from a full URL, "egs:12345", or pure integer IDs.
 */
export function parseErogameScapeInput(input: string): number | null {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/game=(\d+)/i);
  if (urlMatch) {
    const n = Number(urlMatch[1]);
    return n > 0 ? n : null;
  }
  const prefixMatch = trimmed.match(/^(?:egs|erogamescape)[:#/\s]+(\d+)$/i);
  if (prefixMatch) {
    const n = Number(prefixMatch[1]);
    return n > 0 ? n : null;
  }
  if (/^\d{1,7}$/.test(trimmed)) {
    const n = Number(trimmed);
    return n > 0 ? n : null;
  }
  return null;
}

function buildDirectIdFallbackCandidate(directId: number): SearchCandidate {
  return {
    key: `egs:${directId}`,
    source: 'erogamescape',
    title: `批评空间作品 #${directId}`,
    aliases: [],
    externalIds: { erogamescapeId: directId },
    suggestedFlags: { ...DEFAULT_WORK_FLAGS },
    flagHints: {
      adult: '已绑定批评空间 ID，请手动补充作品标题、中央值与事实开关',
    },
  };
}

/**
 * Queries either the user-configured CORS proxy URL or default same-origin `/api/egs`
 * (Cloudflare Pages Function / local Vite dev middleware), falling back gracefully
 * to URL/ID parsing in pure static hosting (e.g. GitHub Pages).
 */
export async function searchErogameScape(query: string): Promise<{
  candidates: SearchCandidate[];
  proxyAvailable: boolean;
  notice?: string;
}> {
  const trimmed = query.trim();
  const directId = parseErogameScapeInput(trimmed);
  const customEndpoint = normalizeEgsProxyEndpoint(getEgsProxyUrl());
  const endpoint = customEndpoint || '/api/egs';

  const requestUrl =
    directId !== null
      ? `${endpoint}?id=${directId}&q=${encodeURIComponent(trimmed)}`
      : `${endpoint}?q=${encodeURIComponent(trimmed)}`;

  try {
    const res = await fetch(requestUrl, {
      headers: { Accept: 'application/json' },
    });
    const contentType = res.headers.get('content-type') ?? '';
    if (res.ok && contentType.includes('application/json')) {
      const payload = (await res.json()) as { results?: SearchCandidate[] };
      const list = payload.results ?? [];
      return {
        candidates: list,
        proxyAvailable: true,
        notice:
          list.length > 0
            ? undefined
            : '批评空间未找到匹配条目，可尝试日文原名或直接粘贴 game.php?game=ID 链接。',
      };
    }
  } catch {
    // Expected on GitHub Pages without CF Pages Functions / unreachable custom proxy
  }

  if (customEndpoint) {
    return {
      proxyAvailable: false,
      candidates: directId !== null ? [buildDirectIdFallbackCandidate(directId)] : [],
      notice:
        '自定义代理请求失败：请确认地址正确（如 https://你的域名/api/egs）且服务端已返回 CORS 响应头。注意：本地 Clash/V2Ray 端口（如 127.0.0.1:7897）无法直接在浏览器 fetch 中作为代理地址使用。',
    };
  }

  if (directId !== null) {
    return {
      proxyAvailable: false,
      candidates: [buildDirectIdFallbackCandidate(directId)],
      notice:
        '已识别批评空间 ID！因批评空间未开放浏览器跨域（CORS），纯静态站无法直连抓取网页，建档后可一键跳转原页对照中央值；也可配置自建代理地址实时抓取。',
    };
  }

  return {
    proxyAvailable: false,
    candidates: [],
    notice:
      '批评空间（ErogameScape）未开放浏览器 CORS 接口。推荐先用 VNDB 检索（会自动提取关联的批评空间 ID），或直接粘贴批评空间链接（game.php?game=数字），或在下方配置自建的 Cloudflare Pages/Worker 代理地址。',
  };
}

export async function testEgsProxyUrl(rawUrl: string): Promise<{
  ok: boolean;
  message: string;
}> {
  const endpoint = normalizeEgsProxyEndpoint(rawUrl);
  if (!endpoint) {
    return {
      ok: false,
      message: '代理地址格式无效，请输入以 http://、https:// 或 / 开头的接口地址（例如 https://your-site.pages.dev/api/egs）。',
    };
  }

  try {
    const res = await fetch(`${endpoint}?id=13255`, {
      headers: { Accept: 'application/json' },
    });
    const contentType = res.headers.get('content-type') ?? '';
    if (!res.ok || !contentType.includes('application/json')) {
      return {
        ok: false,
        message: `代理返回异常（HTTP ${res.status}），请检查目标是否为有效的 /api/egs JSON 接口。`,
      };
    }
    const payload = (await res.json()) as { results?: SearchCandidate[] };
    if (!Array.isArray(payload.results)) {
      return {
        ok: false,
        message: '接口响应缺少 results 数组，请确认其兼容 GalScale 的 /api/egs 格式。',
      };
    }
    const sample = payload.results[0];
    if (sample?.title) {
      const medianText = sample.externalScores?.erogamescapeMedian
        ? ` · 中央值 ${sample.externalScores.erogamescapeMedian}`
        : '';
      return {
        ok: true,
        message: `连通正常！已成功返回《${sample.title}》${medianText}。`,
      };
    }
    return {
      ok: true,
      message: '接口连通正常，返回了合法的 JSON 响应结构。',
    };
  } catch {
    return {
      ok: false,
      message:
        '无法连接到该代理地址（可能被 CORS 拦截或网络不可达）。注意：本地 HTTP 代理端口（如 127.0.0.1:7897）不能直接作为浏览器 fetch 接口使用。',
    };
  }
}
