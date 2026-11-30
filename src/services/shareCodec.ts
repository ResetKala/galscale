import LZString from 'lz-string';
import type { RatedWorkRecord } from '../types/rating';

interface CompactSharePayload {
  v: 1;
  w: RatedWorkRecord['work'];
  r: RatedWorkRecord['rating'];
}

const HASH_PREFIX = '#share=';

export function encodeShareLink(record: RatedWorkRecord): string {
  const compact: CompactSharePayload = {
    v: 1,
    w: {
      ...record.work,
      // Keep URL lean by trimming long summaries
      summary: record.work.summary?.slice(0, 140),
    },
    r: record.rating,
  };

  const compressed = LZString.compressToEncodedURIComponent(JSON.stringify(compact));
  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  return `${baseUrl}${HASH_PREFIX}${compressed}`;
}

export function decodeShareFromHash(hash: string): RatedWorkRecord | null {
  if (!hash.startsWith(HASH_PREFIX)) return null;
  const encoded = hash.slice(HASH_PREFIX.length);
  if (!encoded) return null;

  try {
    const json = LZString.decompressFromEncodedURIComponent(encoded);
    if (!json) return null;
    const parsed = JSON.parse(json) as Partial<CompactSharePayload>;
    if (parsed.v !== 1 || !parsed.w || !parsed.r) return null;
    return {
      work: parsed.w,
      rating: parsed.r,
    };
  } catch {
    return null;
  }
}
