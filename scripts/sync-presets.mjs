/**
 * Reproducible CLI tool to inspect live Top 30 PC Galgame rankings & scores from:
 *   1. VNDB API v2 (https://api.vndb.org/kana/vn)
 *   2. Bangumi API v0 (https://api.bgm.tv/v0/...) — set BGM_TOKEN env var to include R18 subjects
 *   3. ErogameScape SQL (https://erogamescape.dyndns.org/~ap2/ero/toukei_kaiseki/sql_for_erogamer_form.php)
 *
 * Usage:
 *   node scripts/sync-presets.mjs
 *   BGM_TOKEN=your_token node scripts/sync-presets.mjs
 */

const BGM_TOKEN = (process.env.BGM_TOKEN ?? '').trim();

async function fetchJson(url, options = {}) {
  const res = await fetch(url, { ...options, signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} (${url})`);
  return res.json();
}

async function fetchVndbTop30() {
  const data = await fetchJson('https://api.vndb.org/kana/vn', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      filters: ['and', ['votecount', '>=', 500], ['platform', '=', 'win'], ['olang', '=', 'ja']],
      fields: 'id,title,alttitle,released,rating,votecount,image.url,developers.original,developers.name',
      sort: 'rating',
      reverse: true,
      results: 30,
    }),
  });
  return data.results ?? [];
}

async function fetchBangumiTop30() {
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'User-Agent': 'GalScale/3.0 (https://github.com/ResetKala/galscale)',
  };
  if (BGM_TOKEN) headers.Authorization = `Bearer ${BGM_TOKEN}`;

  const filter = {
    type: [4],
    tag: ['GALGAME'],
    rank: ['>0', '<=500'],
  };
  if (BGM_TOKEN) filter.nsfw = null;

  const list = [];
  for (const offset of [0, 15]) {
    const page = await fetchJson(`https://api.bgm.tv/v0/search/subjects?limit=15&offset=${offset}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ sort: 'rank', filter }),
    });
    list.push(...(page.data ?? []));
  }
  return list;
}

async function fetchEgsByIds(ids) {
  const sql = `SELECT id, gamename, median, average2, stdev, count2, sellday FROM gamelist WHERE id IN (${ids.join(',')}) ORDER BY median DESC, average2 DESC`;
  const res = await fetch(
    'https://erogamescape.dyndns.org/~ap2/ero/toukei_kaiseki/sql_for_erogamer_form.php',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ sql }).toString(),
      signal: AbortSignal.timeout(12000),
    }
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const html = await res.text();
  const rows = [
    ...html.matchAll(
      /<tr>\s*<td>(\d+)<\/td>\s*<td>(.*?)<\/td>\s*<td>(.*?)<\/td>\s*<td>(.*?)<\/td>\s*<td>(.*?)<\/td>\s*<td>(.*?)<\/td>\s*<td>(.*?)<\/td>\s*<\/tr>/gi
    ),
  ];
  const clean = (s) => s.replace(/<[^>]+>/g, '').trim();
  return rows.map((m) => ({
    id: Number(m[1]),
    gamename: clean(m[2]),
    median: Number(clean(m[3])) || undefined,
    average2: Number(clean(m[4])) || undefined,
    stdev: Number(clean(m[5])) || undefined,
    count2: Number(clean(m[6])) || undefined,
    sellday: clean(m[7]),
  }));
}

const PRESET_EGS_IDS = [
  20764, 13255, 10469, 13842, 4286, 12639, 4527, 18111, 3454, 5124,
  4529, 25169, 12591, 12082, 31550, 7062, 3254, 10935, 10917, 13640,
];

console.log('=== GalScale 3-Site Sync Check ===');
console.log(`Bangumi Auth: ${BGM_TOKEN ? 'Token configured (SFW + R18)' : 'Anonymous (SFW only)'}`);

try {
  const vndb = await fetchVndbTop30();
  console.log(`\n[VNDB PC Top 30] Fetched ${vndb.length} entries. Top 5:`);
  for (const item of vndb.slice(0, 5)) {
    console.log(`  ${item.id} | ${(item.rating / 10).toFixed(1)} (${item.votecount}) | ${item.alttitle || item.title}`);
  }
} catch (err) {
  console.error(`[VNDB] Failed: ${err.message}`);
}

try {
  const bgm = await fetchBangumiTop30();
  console.log(`\n[Bangumi Galgame Top 30] Fetched ${bgm.length} entries. Top 5:`);
  for (const item of bgm.slice(0, 5)) {
    console.log(`  #${item.rating?.rank} bgm:${item.id} | ${item.rating?.score} (${item.rating?.total}) | ${item.name_cn || item.name}`);
  }
} catch (err) {
  console.error(`[Bangumi] Failed: ${err.message}`);
}

try {
  const egs = await fetchEgsByIds(PRESET_EGS_IDS);
  console.log(`\n[ErogameScape] Fetched ${egs.length} preset entries:`);
  for (const row of egs) {
    console.log(`  egs:${row.id} | median=${row.median} avg2=${row.average2} stdev=${row.stdev} n=${row.count2} | ${row.gamename}`);
  }
} catch (err) {
  console.error(`[ErogameScape] Unreachable from current network: ${err.message}`);
}
