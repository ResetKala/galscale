import { describe, expect, it } from 'vitest';
import {
  normalizeEgsProxyEndpoint,
  parseErogameScapeInput,
} from './erogamescape';

describe('ErogameScape input & proxy helpers', () => {
  it('parses full URLs, prefixes, and pure numeric game IDs', () => {
    expect(
      parseErogameScapeInput(
        'https://erogamescape.dyndns.org/~ap2/ero/toukei_kaiseki/game.php?game=13255'
      )
    ).toBe(13255);
    expect(parseErogameScapeInput('egs:13255')).toBe(13255);
    expect(parseErogameScapeInput('erogamescape/20764')).toBe(20764);
    expect(parseErogameScapeInput('15106')).toBe(15106);
  });

  it('returns null for non-ID keywords or zero/invalid values', () => {
    expect(parseErogameScapeInput('WHITE ALBUM2')).toBeNull();
    expect(parseErogameScapeInput('0')).toBeNull();
    expect(parseErogameScapeInput('egs:0')).toBeNull();
    expect(parseErogameScapeInput('12345678')).toBeNull();
  });

  it('normalizes valid custom proxy URLs and rejects invalid schemes', () => {
    expect(normalizeEgsProxyEndpoint(' https://example.pages.dev/api/egs/ ')).toBe(
      'https://example.pages.dev/api/egs'
    );
    expect(normalizeEgsProxyEndpoint('http://localhost:8788/api/egs///')).toBe(
      'http://localhost:8788/api/egs'
    );
    expect(normalizeEgsProxyEndpoint('/api/egs/')).toBe('/api/egs');
    expect(normalizeEgsProxyEndpoint('/')).toBe('/');
    expect(normalizeEgsProxyEndpoint('')).toBe('');
    expect(normalizeEgsProxyEndpoint('127.0.0.1:7897')).toBe('');
    expect(normalizeEgsProxyEndpoint('javascript:alert(1)')).toBe('');
  });
});
