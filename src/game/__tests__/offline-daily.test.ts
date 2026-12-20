import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  fetchOfflineDailyVerse, localDailyDate, offlineDailyPassageId, OFFLINE_DAILY_PASSAGES,
} from '../../offline-daily';
import { LOCAL_BOOK_CACHE_FOR_TESTS } from '../../local-bible';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
  LOCAL_BOOK_CACHE_FOR_TESTS.clear();
});

function bundledFetch() {
  const calls: string[] = [];
  vi.stubGlobal('fetch', async (input: unknown) => {
    const url = String(input);
    calls.push(url);
    if (!/^\/(web|cuv)\/[A-Z0-9]{3}\.json$/.test(url)) throw new Error(`Unexpected network request: ${url}`);
    return Response.json(JSON.parse(readFileSync(resolve('public', url.slice(1)), 'utf8')));
  });
  return calls;
}

describe('offline Daily Verse', () => {
  it('rotates complete verses by date, across midnight, leap day and year boundaries', () => {
    expect(OFFLINE_DAILY_PASSAGES.length).toBeGreaterThan(30);
    expect(new Set(OFFLINE_DAILY_PASSAGES).size).toBe(OFFLINE_DAILY_PASSAGES.length);
    for (const [before, after] of [['2026-12-11', '2026-12-12'], ['2028-02-28', '2028-02-29'], ['2028-02-29', '2028-03-01'], ['2026-12-31', '2027-01-01']]) {
      expect(offlineDailyPassageId(before)).toBe(offlineDailyPassageId(before));
      expect(offlineDailyPassageId(before)).not.toBe(offlineDailyPassageId(after));
    }
    expect(() => offlineDailyPassageId('2026-02-29')).toThrow();
    expect(() => offlineDailyPassageId('2026-13-01')).toThrow();
    expect(localDailyDate(new Date(2026, 11, 11, 23, 59))).toBe('2026-12-11');
    expect(localDailyDate(new Date(2026, 11, 12, 0, 0))).toBe('2026-12-12');
  });

  it('every rotating reference exists in both bundled editions without shortening text', () => {
    for (const id of OFFLINE_DAILY_PASSAGES) {
      const [book, chapter, verse] = id.split('.');
      for (const edition of ['web', 'cuv']) {
        const data = JSON.parse(readFileSync(resolve('public', edition, `${book}.json`), 'utf8'));
        expect(data.chapters[chapter]?.[verse], `${edition} ${id}`).toEqual(expect.any(String));
      }
    }
  });

  it('loads the same daily reference in English and Chinese using only bundled files', async () => {
    const calls = bundledFetch();
    const now = new Date(2026, 11, 11, 12);
    const english = await fetchOfflineDailyVerse('WEB', undefined, now);
    const chinese = await fetchOfflineDailyVerse('CUV', undefined, now);
    expect(english.passageId).toBe(chinese.passageId);
    expect(english.date).toBe('2026-12-11');
    expect(english.dayOfYear).toBe(345);
    expect(english.translation.source).toBe('bundled');
    expect(chinese.translation.key).toBe('CUV');
    expect(chinese.text).toMatch(/[\u4e00-\u9fff]/);
    expect(calls).toHaveLength(2);
    expect(calls.every((url) => !url.includes('/api/'))).toBe(true);
    for (const [edition, result] of [['web', english], ['cuv', chinese]] as const) {
      const [book, chapter, verse] = result.passageId.split('.');
      const data = JSON.parse(readFileSync(resolve('public', edition, `${book}.json`), 'utf8'));
      expect(result.text).toBe(data.chapters[chapter][verse]);
    }
  });

  it('routes the native daily loader away from the Worker and keeps public-domain credit', async () => {
    vi.stubEnv('VITE_DIST_TARGET', 'ios');
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 11, 12));
    vi.resetModules();
    const calls = bundledFetch();
    const { fetchDailyVerse, buildDailyVerse } = await import('../../daily');
    const verse = await fetchDailyVerse('WEB');
    expect(calls.every((url) => url.startsWith('/web/'))).toBe(true);
    expect(buildDailyVerse(verse, 42).attribution?.sourceLabel).toBe('eBible.org');
    await expect(fetchDailyVerse('NIV')).rejects.toThrow('not available offline');
  });
});
