import { PUBLIC_SITE_URL } from './build-config';
import { readVerseLink, verseLinkUrl } from './verse-request';
import type { TranslationKey } from './translation-config';

/** Build the replay URL on the public website. */
export function passageShareUrl(passageId: string, translation: TranslationKey): string {
  const query = new URLSearchParams({ passage: passageId.replace(/^youversion-/, ''), translation });
  const passage = readVerseLink(`?${query}`);
  return passage ? verseLinkUrl(passage, PUBLIC_SITE_URL) : PUBLIC_SITE_URL;
}
