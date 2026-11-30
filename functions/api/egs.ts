/**
 * Optional Cloudflare Pages Function: read-only CORS bridge for ErogameScape (批评空间).
 *
 * - Ignored automatically when deployed to GitHub Pages (pure static).
 * - Automatically active at `/api/egs?q=...` when deployed to Cloudflare Pages.
 */

interface CfContext {
  request: Request;
}

export const onRequestGet = async (context: CfContext): Promise<Response> => {
  const url = new URL(context.request.url);
  const q = (url.searchParams.get('q') ?? '').trim();

  if (!q) {
    return new Response(JSON.stringify({ results: [] }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const safeQuery = q.replace(/'/g, "''").slice(0, 60);
  const sql = `SELECT g.id, g.gamename, b.brandname, g.sellday, g.median, g.count2 FROM gamelist g LEFT JOIN brandlist b ON g.brandname = b.id WHERE g.gamename ILIKE '%${safeQuery}%' ORDER BY g.count2 DESC NULLS LAST LIMIT 10`;

  const body = new URLSearchParams({ sql });
  const upstream = await fetch(
    'https://erogamescape.dyndns.org/~ap2/ero/toukei_kaiseki/sql_for_erogamer_form.php',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    }
  );

  if (!upstream.ok) {
    return new Response(JSON.stringify({ results: [], error: 'Upstream unavailable' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const html = await upstream.text();
  const rows = [...html.matchAll(/<tr>\s*<td>(\d+)<\/td>\s*<td>(.*?)<\/td>\s*<td>(.*?)<\/td>\s*<td>(.*?)<\/td>\s*<td>(.*?)<\/td>\s*<td>(.*?)<\/td>\s*<\/tr>/gi)];

  const results = rows.map((m) => {
    const id = Number(m[1]);
    const clean = (s: string) => s.replace(/<[^>]+>/g, '').trim();
    const medianNum = Number(clean(m[5]));
    return {
      key: `egs:${id}`,
      source: 'erogamescape',
      title: clean(m[2]),
      aliases: [],
      developer: clean(m[3]) || undefined,
      released: clean(m[4]) || undefined,
      externalIds: { erogamescapeId: id },
      externalScores: Number.isFinite(medianNum) && medianNum > 0
        ? { erogamescapeMedian: medianNum }
        : undefined,
    };
  });

  return new Response(JSON.stringify({ results }), {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=300',
    },
  });
};
