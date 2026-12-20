import { allPassages } from './data/scripture';
import { BOOK_CODES } from './data/bundled-web';
import { fetchLocalPassage, type LocalTranslationKey } from './local-bible';
import type { DailyVerse } from './daily';

// Short, complete verses already present in the approved bilingual collection.
// The same reference is used in both languages. Never shorten Scripture to fit.
export const OFFLINE_DAILY_PASSAGES = [...new Set(allPassages.flatMap((passage) => {
  const book = BOOK_CODES[passage.book];
  if (!book) return [];
  return passage.verses.filter((verse) =>
    verse.text.trim().split(/\s+/).length <= 30 &&
    !!verse.textZh && verse.textZh.length <= 65,
  ).map((verse) => `${book}.${passage.chapter}.${verse.verse}`);
}))].sort();

/** Device calendar date, so a traveler's daily verse changes at local midnight. */
export function localDailyDate(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function offlineDailyPassageId(date: string): string {
  const time = Date.parse(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== date) {
    throw new Error('Invalid daily verse date.');
  }
  const day = Math.floor(time / 86_400_000);
  return OFFLINE_DAILY_PASSAGES[((day % OFFLINE_DAILY_PASSAGES.length) + OFFLINE_DAILY_PASSAGES.length) % OFFLINE_DAILY_PASSAGES.length];
}

export async function fetchOfflineDailyVerse(
  translation: LocalTranslationKey,
  signal?: AbortSignal,
  now = new Date(),
): Promise<DailyVerse> {
  const date = localDailyDate(now);
  const passage = await fetchLocalPassage(translation, offlineDailyPassageId(date), signal);
  const dayOfYear = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.UTC(now.getFullYear(), 0, 0)) / 86_400_000);
  return { ...passage, date, dayOfYear, cache: 'HIT' };
}
