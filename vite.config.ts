import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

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

/**
 * Dev-only `/api/egs` middleware so `npm run dev` supports live ErogameScape queries
 * when the host environment can reach ErogameScape (directly or via NODE_USE_ENV_PROXY=1).
 * Zero effect on production static builds (`vite build`).
 */
function egsDevProxyPlugin(): Plugin {
  return {
    name: 'galscale-egs-dev-proxy',
    configureServer(server) {
      server.middlewares.use('/api/egs', async (rawReq, rawRes) => {
        const req = rawReq as { url?: string; method?: string };
        const res = rawRes as unknown as {
          statusCode: number;
          setHeader: (name: string, value: string) => void;
          end: (body?: string) => void;
        };
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        if (req.method && req.method !== 'GET') {
          res.statusCode = 405;
          res.end(JSON.stringify({ results: [], error: 'Method Not Allowed' }));
          return;
        }

        const reqUrl = new URL(req.url ?? '/', 'http://localhost');
        const q = (reqUrl.searchParams.get('q') ?? '').trim();
        const idParam = reqUrl.searchParams.get('id');
        const targetId = extractNumericId(idParam, q);

        if (!q && targetId === null) {
          res.statusCode = 200;
          res.end(JSON.stringify({ results: [] }));
          return;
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
            // try next endpoint
          }
        }

        if (html === null) {
          res.statusCode = 502;
          res.end(JSON.stringify({ results: [], error: 'Upstream unavailable' }));
          return;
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

        res.statusCode = 200;
        res.end(JSON.stringify({ results }));
      });
    },
  };
}

export default defineConfig({
  // Relative base ensures seamless deployment on GitHub Pages (/galscale/),
  // Cloudflare Pages (/), or custom domains without changing config.
  base: './',
  plugins: [react(), tailwindcss(), egsDevProxyPlugin()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
