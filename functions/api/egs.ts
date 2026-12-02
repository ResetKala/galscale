/**
 * Optional Cloudflare Pages Function: read-only CORS bridge for ErogameScape (批评空间).
 *
 * Queries ErogameScape's authoritative statistical columns:
 * - median: 中央值 (Primary ranking metric, robust against extreme troll/fan votes)
 * - average2: 截尾修正均值 (Upper/lower outliers trimmed)
 * - stdev: 标准差 (Measures rating dispersion / controversy)
 * - count2: 有效评价样本数
 */

interface CfContext {
  request: Request;
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept',
};

const EGS_ENDPOINTS = [
  'https://erogamescape.dyndns.org/~ap2/ero/toukei_kaiseki/sql_for_erogamer_form.php',
  'https://erogamescape.org/~ap2/ero/toukei_kaiseki/sql_for_erogamer_form.php',
];

function extractNumericId(idParam: string | null, q: string): number | null {
  if (idParam && /^\d+$/.test(idParam.trim())) {
    const n = Number(idParam.trim());
    return n > 0 ? n : null;
  }
  const urlMatch = q.match(/game=(\d+)/i);
  if (urlMatch) return Number(urlMatch[1]);
  const prefixMatch = q.match(/^(?:egs|erogamescape)[:#/\s]+(\d+)$/i);
  if (prefixMatch) return Number(prefixMatch[1]);
  if (/^\d{1,7}$/.test(q)) {
    const n = Number(q);
    return n > 0 ? n : null;
  }
  return null;
}

export const onRequestOptions = async (): Promise<Response> => {
  return new Response(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
};

export const onRequestGet = async (context: CfContext): Promise<Response> => {
  const url = new URL(context.request.url);
  const q = (url.searchParams.get('q') ?? '').trim();
  const idParam = url.searchParams.get('id');
  const targetId = extractNumericId(idParam, q);

  if (!q && targetId === null) {
    return new Response(JSON.stringify({ results: [] }), {
      headers: {
        ...CORS_HEADERS,
        'Content-Type': 'application/json',
      },
    });
  }

  const sql =
    targetId !== null
      ? `SELECT g.id, g.gamename, b.brandname, g.sellday, g.median, g.average2, g.stdev, g.count2 FROM gamelist g LEFT JOIN brandlist b ON g.brandname = b.id WHERE g.id = ${targetId} LIMIT 1`
      : `SELECT g.id, g.gamename, b.brandname, g.sellday, g.median, g.average2, g.stdev, g.count2 FROM gamelist g LEFT JOIN brandlist b ON g.brandname = b.id WHERE g.gamename ILIKE '%${q.replace(/'/g, "''").slice(0, 60)}%' ORDER BY g.count2 DESC NULLS LAST LIMIT 10`;

  const body = new URLSearchParams({ sql }).toString();

  let html: string | null = null;
  for (const endpoint of EGS_ENDPOINTS) {
    try {
      const upstream = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });
      if (upstream.ok) {
        html = await upstream.text();
        break;
      }
    } catch {
      // Try next mirror host
    }
  }

  if (html === null) {
    return new Response(JSON.stringify({ results: [], error: 'Upstream unavailable' }), {
      status: 502,
      headers: {
        ...CORS_HEADERS,
        'Content-Type': 'application/json',
      },
    });
  }

  const rows = [
    ...html.matchAll(
      /<tr>\s*<td>(\d+)<\/td>\s*<td>(.*?)<\/td>\s*<td>(.*?)<\/td>\s*<td>(.*?)<\/td>\s*<td>(.*?)<\/td>\s*<td>(.*?)<\/td>\s*<td>(.*?)<\/td>\s*<td>(.*?)<\/td>\s*<\/tr>/gi
    ),
  ];

  const clean = (s: string) => s.replace(/<[^>]+>/g, '').trim();
  const toNum = (s: string) => {
    const n = Number(clean(s));
    return Number.isFinite(n) && n > 0 ? n : undefined;
  };

  const results = rows.map((m) => {
    const id = Number(m[1]);
    const median = toNum(m[5]);
    const average2 = toNum(m[6]);
    const stdev = toNum(m[7]);
    const count2 = toNum(m[8]);
    return {
      key: `egs:${id}`,
      source: 'erogamescape',
      title: clean(m[2]),
      aliases: [],
      developer: clean(m[3]) || undefined,
      released: clean(m[4]) || undefined,
      externalIds: { erogamescapeId: id },
      externalScores:
        median || average2
          ? {
              erogamescapeMedian: median,
              erogamescapeAverage2: average2,
              erogamescapeStdev: stdev,
              erogamescapeCount: count2,
            }
          : undefined,
    };
  });

  return new Response(JSON.stringify({ results }), {
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=300',
    },
  });
};
