/**
 * LICENSED TRANSLATION HOOK
 *
 * Do not paste copyrighted verse text into this repository.
 * NIV, ESV, NLT, NASB, CSB, and other modern copyrighted translations
 * are intentionally absent.
 *
 * To add one later, implement fetchLicensedPassage on the server against a
 * licensed API such as API.Bible (https://scripture.api.bible/). Keep the key
 * server-side. The reader shipped here loads only local public-domain files:
 * Berean Standard Bible (BSB), World English Bible, American Standard Version (1901), and KJV.
 */

export interface LicensedPassageRequest {
  translationId: string;
  book: string;
  chapter: number;
  verseStart?: number;
  verseEnd?: number;
}

export async function fetchLicensedPassage(
  _request: LicensedPassageRequest,
): Promise<null> {
  return null;
}
